## 1. 固化失敗案例

- [x] 1.1 在 `bff/test/` 新增測試：以小上限（例如 1024 bytes）啟動 BFF，對 `/api/langgraph/*` 送出超過上限的 POST body，斷言目前行為為無回應或連線被 reset（先證明問題，失敗紀錄寫入實作結果）。
  - 對應：Requirement「BFF MUST reject oversized request bodies with 413」／Scenario「LangGraph proxy request body exceeds the limit」
  - 驗證：`cd bff && npm run test:node` 中該案例在修改前失敗

## 2. 修正 body 讀取分類

- [x] 2.1 修改 `readRequestBody`：超量時直接拋出 `PayloadTooLargeError`；只有超量前已觀察到 client `close` 時才包成 `client_disconnected`。
  - 對應：Requirement「BFF MUST propagate downstream disconnect to upstream」／Scenario「Incomplete body caused only by the size limit」、「Client disconnects while request body is being read」
  - 驗證：2.4 的測試
- [x] 2.2 LangGraph proxy 路徑的超量回應改為 `413` + `{ error: { code: "PAYLOAD_TOO_LARGE", message } }`，帶 `x-request-id`，並設定 `Connection: close`；結構化 log 記錄 413 而非 499。
  - 對應：Scenario「LangGraph proxy request body exceeds the limit」、「Client receives the 413 before the connection ends」
  - 驗證：2.4 的測試
- [x] 2.3 確認匿名遷移路徑在超量時回 413 `PAYLOAD_TOO_LARGE`，不再落入 503。
  - 對應：Scenario「Anonymous migration request body exceeds the limit」
  - 驗證：2.4 的測試
- [x] 2.4 補齊 BFF 測試（真實 HTTP server，不 mock `readRequestBody`）：
  - 超量 body → 413、envelope 形狀、`x-request-id`、upstream 收到 0 個請求
  - 上限內 body → 照常轉送
  - 上限內途中 client 斷線 → 仍分類為 `client_disconnected`、不轉送
  - 超量後 client 先斷線 → 無未處理例外、不轉送
  - 匿名遷移路徑超量 → 413
  - 驗證：`cd bff && npm run test`

## 3. 部署預設與文件對齊

- [x] 3.1 `docker-compose.yml` 的 `BFF_MAX_BODY_BYTES` 預設改為 `52428800`。只修改這一行，保留工作目錄中其他未提交的修改。
  - 對應：Requirement「Deployment default body limit MUST accommodate the image upload limits」／Scenario「Docker Compose default」
  - 驗證：`docker compose config` 輸出中 BFF 的 `BFF_MAX_BODY_BYTES` 為 `52428800`（不需啟動容器）
- [x] 3.2 更新 `docs/bff.md`：刪除「Compose 預設覆寫為 1 MiB」的說明，改為三層上限的換算關係與 413 回應形狀。
  - 對應：同上／Scenario「Operator overrides the limit」
  - 驗證：人工檢閱 diff

## 4. 驗證

- [x] 4.1 執行 `cd bff && npm run build` 與 `cd bff && npm run test`，全部通過。
- [x] 4.2 Live 驗證（需 Master 啟動 Docker）：在 Claude 內建瀏覽器上傳原本會失敗的圖片，深度研究正常回覆；另以超過上限的 body 確認 client 收到 413 而非卡住。無法執行時 MUST 在實作結果中標為未驗證。
