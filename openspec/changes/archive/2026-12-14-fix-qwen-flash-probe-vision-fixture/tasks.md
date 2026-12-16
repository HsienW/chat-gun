## 0. 前置

- [x] 0.1 在專案根目錄執行 `openspec validate fix-qwen-flash-probe-vision-fixture --strict`，必須通過。CCR 的 PreToolUse hook 禁止 CCR 執行 Bash，所以 plan-change 階段未執行此命令，由 Codex 在實作前補跑；失敗就停止，把 CurrentState 交回 CCR。

## 1. 合規測試圖（Requirement：新加坡國際 endpoint 相容性以手動 live probe 驗證／Scenario：影像輸入使用合規測試圖）

- [x] 1.1 以離線、可重現方式產生單色 64×64 PNG（8-bit、無 ancillary chunk、無 metadata），以 base64 data URL 常數取代 probe 現有的 1×1 圖，並更新註解說明尺寸理由與「合成、無個資、不連外部圖床」。產生方式寫在 implementation_result 中，不另存產生腳本。
- [x] 1.2 更新 probe 單元測試：解析 vision 請求中的 PNG，驗證 signature、所有 chunk CRC（沿用既有檢查），並讀取 IHDR 確認寬與高各至少 64；另確認 vision 請求本文不含 `http://` 或 `https://` 圖片網址。驗證：`cd backend && npx vitest run src/evaluation/qwen-flash-probe.test.ts`。

## 2. provider 錯誤碼（Requirement：同上／Scenario：失敗項目保存 provider 錯誤碼、provider 錯誤碼不可用時省略、單項失敗或逾時、probe 被取消）

- [x] 2.1 `ProbeResult` 新增選填 `providerErrorCode?: string`。非成功 HTTP 狀態時以同一 `signal` 串流讀取回應本文，上限 8 KiB；以 zod 解析 JSON，依序取 `error.code`、根層 `code`；只保存符合 `^[A-Za-z0-9_.-]{1,64}$` 的字串。穩定錯誤分類仍只依 HTTP 狀態決定。計時器在本文讀取結束後才清除。
- [x] 2.2 讀取本文期間使用者取消時，沿用既有 `not_executed`／`cancelled` 語意；讀取逾時、超過上限、非 JSON、缺少欄位或格式不合時，只記錄既有分類並省略 `providerErrorCode`。
- [x] 2.3 新增單元測試，至少涵蓋：
  - 400 + `{"error":{"code":"invalid_parameter_error","message":"<含假 secret 的訊息>"}}` → `unsupported` + `providerErrorCode: "invalid_parameter_error"`，evidence 不含訊息或假 secret。
  - 500 + 根層 `{"code":"InternalError","message":"..."}` → `provider_error` + `providerErrorCode: "InternalError"`。
  - 非 JSON 本文、缺少 code、code 非字串、code 含空白或超過 64 字元、本文超過 8 KiB → 省略 `providerErrorCode`，分類不變。
  - 讀取錯誤本文期間逾時 → 既有分類、無 `providerErrorCode`，後續項目繼續執行。
  - 讀取錯誤本文期間使用者取消 → 該項與後續項目 `not_executed`／`cancelled`，已完成項目保留。
  - 既有「continues after provider, unsupported, schema and timeout failures」等測試維持通過，且 `errorCode` 序列不變。
  驗證：`cd backend && npx vitest run src/evaluation/qwen-flash-probe.test.ts`。

## 3. 回歸與交付

- [x] 3.1 執行 backend 全部既有驗證：`cd backend && npm run lint && npm run test && npm run build`，全部通過。live probe（`RUN_QWEN_FLASH_PROBE=true`）不在本 Change 執行，須在 implementation_result 標示為未執行。
- [x] 3.2 確認 Git Diff 只包含 probe 模組、其單元測試與本 Change 的 `tasks.md` 勾選；不含 live test、其他 backend 模組或 evidence 檔。
- [x] 3.3 產出 implementation_result：列出修改檔案、PNG 產生方式、已執行命令與結果、未執行的 live 驗證與已知風險。
