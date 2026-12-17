## Context

BFF 的 `readRequestBody` 同時負責兩件事：限制 body 大小，以及偵測 client 在讀取期間斷線。目前兩者共用 `!req.complete` 作為判斷依據，導致「因超量而停止讀取」被誤判為「client 斷線」。誤判後錯誤碼變成 `client_disconnected`（對應診斷 status 499），而 LangGraph proxy 對 `client_disconnected` 的處理是不寫回應，因此 client 永遠等不到結果。

部署面上，Docker Compose 把 `BFF_MAX_BODY_BYTES` 覆寫為 1 MiB，低於圖片上傳上限所需的 body 大小，使這個缺陷在一般圖片上傳時就會被觸發。

## 責任邊界

- **frontend**：不修改。收到 413 後由既有錯誤處理顯示失敗，不再卡在「回覆進行中」。
- **bff**：負責 body 大小驗證、錯誤分類、413 回應與連線收尾、結構化 log。本次所有程式修改都在這一層。
- **backend**：不修改。超量請求不會到達 LangGraph。
- **部署設定**：`docker-compose.yml` 的預設值與 `docs/bff.md` 說明。

## 資料流

```text
Browser ──POST body──▶ BFF readRequestBody
                          ├─ 累計 ≤ 上限，讀完 ──▶ 既有驗證 → 轉送 LangGraph
                          ├─ 累計 > 上限 ──▶ PayloadTooLarge（不轉送）
                          │                   └─ 413 + error envelope + Connection: close
                          └─ 上限內先收到 close ──▶ client_disconnected（不轉送、不回應，維持現狀）
```

## Decisions

### D1：超量與斷線以「先發生的事件」區分

`readRequestBody` 在超量時直接拋出 `PayloadTooLargeError`，不經過斷線包裝。只有在超量之前已經觀察到 `close`（`closedBeforeComplete === true`）時，才包成 `client_disconnected`。不再以 `!req.complete` 單獨作為斷線依據，因為在主動停止讀取時它必定成立。

替代方案：在 caller 端解開 `BffAbortError.cause` 再比對 `PayloadTooLargeError`。放棄原因：caller 有四處，每處都要重複判斷，且 abort reason 仍會被記錄成 `client_disconnected`，log 依舊誤導。

### D2：超量錯誤使用既有 code `PAYLOAD_TOO_LARGE`

匿名遷移路徑已使用 `{ error: { code: "PAYLOAD_TOO_LARGE", message } }`。LangGraph proxy 路徑改為同一形狀，不新增錯誤碼。若 `createBffErrorEnvelope` 能以不改變既有 code 語意的方式產出此 code，可使用它以帶上 `source`／`stage`／`requestId`；否則以 `sendJson` 寫出同一形狀。不得以錯誤訊息文字判斷分類，只能以錯誤 `name` 或型別判斷（符合「BFF error code classification MUST be structured」）。

### D3：回 413 時明確關閉連線

超量時 BFF 已停止消費 request stream，剩餘 body 仍在傳輸中。直接回應後若 socket 被 reset，client 可能收不到回應。採用：設定 `Connection: close` 並寫出完整回應後結束；必要時在 `res` finish 後才銷毀 request。替代方案「讀完並丟棄剩餘 body」會讓惡意大 body 持續占用頻寬，不採用為預設。

### D4：Compose 預設對齊 50 MiB

`52428800` 與 BFF 程式預設、`bff/.env.example`、`docs/bff.md` 表格一致。6 張 × ceil(5 MiB × 4/3) ≈ 40 MiB，加 1 MiB overhead 仍在範圍內。`docs/bff.md` 中「Compose 預設覆寫為 1 MiB」的段落同步改寫。

替代方案：Compose 改為 8 MiB（只夠單張圖）。放棄原因：多圖請求仍會觸發 413，且多出第二個需要維護的數值。

## Risks / Trade-offs

- **[Medium] 預設上限提高，記憶體使用上升**：BFF 會在記憶體中暫存最多 50 MiB 的 body。緩解：這與非 Compose 部署的既有預設相同；需要更嚴格限制的部署可明確設定環境變數，超量時現在會正確回 413。
- **[Low] `Connection: close` 對 keep-alive client 的影響**：只在 413 時關閉，正常請求不受影響。
- **[Low] 工作目錄衝突**：`docker-compose.yml` 目前有其他工作留下的未提交修改，實作者 MUST 只修改 `BFF_MAX_BODY_BYTES` 這一行，不得覆蓋其他變更。
- **[Low] 未驗證的瀏覽器差異**：Chromium 與 Firefox 編碼大小的差異只是推測；修正後兩者都不會再卡住，不影響驗收。

## Migration / Rollback

無資料遷移。回滾時還原 `bff/src/server.ts`、`docker-compose.yml` 與 `docs/bff.md` 的變更即可。

## 後續建議（不在本次範圍）

- Subject-rights 與 internal governed-store 路由把 body 讀取錯誤統一轉為 400 或忽略，超量時也應回 413。
- Frontend 收到 `PAYLOAD_TOO_LARGE` 時顯示「圖片過大」的專屬訊息。
