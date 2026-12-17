## Why

在 Claude 內建瀏覽器（Chromium）上傳圖片並送出深度研究請求時，BFF 回報 `499 client_disconnected`，且完全不送出回應，前端一直卡在「回覆進行中」。

根因屬於 **BFF Validation／Proxy／Error Mapping** 層：

1. `readRequestBody` 在累計大小超過 `BFF_MAX_BODY_BYTES` 時，於讀取途中丟出 `PayloadTooLargeError`。
2. catch 區塊以 `closedBeforeComplete || !req.complete` 判斷斷線；body 尚未讀完時 `!req.complete` 必定成立，因此超量錯誤被改包成 `client_disconnected`（stage `request_body`）。
3. LangGraph proxy 的 413 分支以 `error.name === "PayloadTooLargeError"` 比對，永遠不會命中；錯誤碼對應到 499，且 `client_disconnected` 分支直接 return、不寫任何回應。
4. Docker Compose 將 `BFF_MAX_BODY_BYTES` 預設覆寫為 1 MiB，而 Frontend／BFF／Backend 的單張圖片上限都是 5 MiB、最多 6 張。圖片轉成 data URL 後約為原檔的 1.33 倍，遠低於圖片上限的檔案也會讓 body 超過 1 MiB。Chromium 重新編碼的 PNG 通常比 Firefox 大，因此只在內建瀏覽器觸發（推測，未驗證）。

證據：舊 session 以 Node 22 執行同一段讀取邏輯的獨立副本，1 MiB 上限下，900000 bytes 回 200；1100000 bytes 被歸類為 `client_disconnected`（inner `PayloadTooLargeError`，1ms），client 3 秒內無回應後 ECONNRESET。與原始 log（499、`streamStarted false`、數毫秒、未到達 langgraph-api）吻合。主 checkout 程式在 2026-12-14 唯讀確認仍相同。

`docs/bff.md` 已記載「body 超過 `BFF_MAX_BODY_BYTES` 時回傳 `413`」且「三層限制應保持一致」，目前實作與部署預設都違反這兩點。

## What Changes

- BFF 讀取 request body 超過上限時，MUST 以 `413` 與結構化錯誤回應（沿用匿名遷移路徑已使用的 code `PAYLOAD_TOO_LARGE`），不得歸類為 `client_disconnected`。
- 同一個根因也讓匿名遷移路徑（`/api/identity/anonymous-migrate`）的 413 分支失效，超量時落入 503；修正 body 讀取後該路徑恢復原本設計的 413。
- 只有在超量錯誤之前確實觀察到 client `close` 事件時，才歸類為 `client_disconnected`。
- 回 413 時 BFF MUST 讓 client 收得到回應（例如 `Connection: close`），不得在送出回應前 reset 連線。
- LangGraph proxy 路徑的 413 回應 body 改為與其他 BFF 錯誤相同的 `ErrorEnvelope` 形狀（目前是 `{ "error": "Request body too large" }` 字串）。
- Docker Compose 的 `BFF_MAX_BODY_BYTES` 預設值與 BFF 程式預設、`bff/.env.example`、`docs/bff.md` 對齊為 `52428800`（50 MiB），足以容納 6 張 5 MiB 圖片的 data URL 與 JSON overhead。
- 新增 BFF 自動化測試涵蓋超量 body、正常 body 與真正斷線三種情境。

### Non-goals

- Subject-rights 與 internal governed-store 路由目前以 catch-all 把 body 讀取錯誤轉為 400 或忽略；本次不改變它們的對外行為，列為後續建議。
- Frontend 專屬「圖片過大」文案、前端在送出前預估 body 大小。
- 「Chromium 編碼結果比 Firefox 大」的驗證只作為診斷紀錄，不是本次驗收條件。

## Capabilities

### New Capabilities

（無）

### Modified Capabilities

- `bff-stream-proxy`：新增「request body 超過上限」的分類與回應要求，並細化「讀取 body 期間斷線」的判定條件。

## Impact

- 套件：`bff`（`src/server.ts` 的 body 讀取與錯誤分類、測試）、根目錄 `docker-compose.yml`、`docs/bff.md`。
- Frontend：無程式修改。413 回應會讓既有錯誤處理顯示失敗訊息，而不是無限等待；專屬「圖片過大」文案不在本次範圍。
- Backend：無修改。
- 公開契約：LangGraph proxy 路徑的超量回應從「不回應（記錄 499）」變為 `413` + `ErrorEnvelope`。這是修正至 `docs/bff.md` 已記載的行為，不破壞其他錯誤碼語意；匿名遷移路徑已回 413，其 envelope 形狀需維持相容。
- 部署：Compose 預設上限提高。依賴 1 MiB 作為防護的部署需明確設定 `BFF_MAX_BODY_BYTES`。
- 回滾：還原 BFF 變更與 Compose 預設值即可，無資料遷移。
