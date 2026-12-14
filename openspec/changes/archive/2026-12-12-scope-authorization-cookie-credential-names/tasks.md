## 0. 前置確認

- [x] 0.1 確認 `git status --porcelain -- tools/qwen-capture-adapter.mjs tools/qwen-capture-adapter.test.mjs` 為空；不為空就停止並交回 CCR。

## 1. 規則修正

- [x] 1.1 修改 `credential_assignment`：`authorization` 與 `cookie` 加前置字界（design D-1），其他憑證詞與值的排除規則不變；處理 stream-json 轉義序列（`\n`、`\r`、`\t`）之後的名稱。對應 Requirement：authorization 與 cookie 只比對獨立的欄位名稱。驗證：`node --test tools/qwen-capture-adapter.test.mjs` 全部通過。

## 2. 回歸測試

- [x] 2.1 為 spec 每個 Scenario 新增案例：
  - 駝峰式 `Authorization` 結尾配泛型函式呼叫值。
  - 駝峰式 `Cookie` 結尾配字面值。
  - 以獨立 `Authorization` 為名的 Bearer 標頭。
  - `Proxy-Authorization` 與 `SESSION_COOKIE`。
  - 加引號的 `"authorization"`。
  - 駝峰式 `Password` 結尾。
  - 同一行駝峰式 Cookie 加上 `api_key`。
  - JSON 轉義形式（含轉義換行之後的獨立名稱）。
  - adapter capture 讀到含 `pendingAuthorization` 的工具結果時，evidence gate 不回報 `raw_output_contains_secret`。
  - 獨立 authorization 憑證仍 fail-closed。

  測試字串沿用重組寫法，讓測試檔本身不觸發掃描（design D-2）。既有案例全部保留，不修改其預期值。對應 Requirement：authorization 與 cookie 只比對獨立的欄位名稱。驗證：`node --test tools/qwen-capture-adapter.test.mjs`。
- [x] 2.2 確認 `Basic` 認證形式由哪個類別涵蓋，把結論寫入 implementation_result；未涵蓋則記為已知限制（design D-3）。

## 3. 實測與整體驗證

- [x] 3.1 `review-plan-01` 的原始 stdout 已被抑制、沒有保存，無法重播。改以單元測試重現該工具結果：stream-json `tool_result` 事件，內容為 `backend/src/agents/shopping-assistant/state.ts` 的 `pendingAuthorization` 宣告行（以重組寫法建構），確認 `secretCategories` 不回報任何類別。不得讀取或改寫其他 Change 的 runtime 檔案。
- [x] 3.2 `node --test tools/` 全部通過；`openspec validate scope-authorization-cookie-credential-names --strict` 通過；`git diff --stat` 只含 adapter、其測試與本 Change 文件。
