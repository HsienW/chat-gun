## Why

2026-12-07 `align-chain-citation-metric` 的 review-plan（artifactId `review-plan-01`）中，Qwen 正常完成審查（exit 0），但 adapter 的 evidence gate 以 `raw_output_contains_secret`、`reviewer_provenance_not_observed`、`output_extraction_failed` 判為 INCOMPLETE，審查結果無法保存。

- 觸發點是 reviewer 讀取 `backend/src/agents/shopping-assistant/state.ts` 的工具結果。該檔含 LangGraph state 欄位 `pendingAuthorization` 的宣告，名稱後接冒號，值是 `Annotation` 泛型函式呼叫。
- Secret 掃描的 `credential_assignment` 規則以不分大小寫比對 `authorization`、`cookie` 等憑證詞，前面沒有字界限制。所以 `pendingAuthorization` 這種以憑證詞結尾的駝峰式識別字也被當成憑證欄位；其值又滿足「至少 4 個非分隔字元」，因而命中。
- 命中後 adapter 依 fail-closed 規則抑制整份 stdout，review_result 無法抽取。
- 在本專案中，`authorization` 與 `cookie` 是常見的領域詞（trusted tool authorization、`AuthorizationGraphState`、`pendingAuthorization`、`attachedCookie`、`responseCookie`）。只要審查涉及 shopping assistant 或授權流程的 state，就會重複觸發，阻斷所有相關 Change 的獨立審查。
- 既有規格要求「以憑證詞結尾的複合名稱」命中，例如 `dbPassword`。這對 password、api key、token、client secret 是合理的，但對 authorization 與 cookie 造成大量誤判。

## What Changes

- `credential_assignment` 對 `authorization` 與 `cookie` 兩個詞，改為只在該詞前面不是 ASCII 英文字母或數字時才視為憑證欄位名稱。因此：
  - 行首的 `Authorization`、加引號的 `"authorization"`、`Proxy-Authorization`、`x-cookie`、`SESSION_COOKIE` 後接冒號或等號時仍命中（前面是行首、引號、連字號或底線）。
  - `pendingAuthorization`、`attachedCookie`、`responseCookie` 後接冒號或等號時，不再被當成憑證欄位名稱。
- `api key`、`access token`、`refresh token`、`password`、`client secret` 的複合名稱比對維持不變。
- 其他 Secret 類別（provider key、cloud access key、private key、bearer token、JWT）不變。以 `Authorization` 為名、值為 Bearer 憑證的標頭仍由 bearer token 與 credential_assignment 兩條規則命中。
- 補原始文字與 stream-json 轉義形式的回歸案例。

## Capabilities

### New Capabilities

- 無。

### Modified Capabilities

- `qwen-readonly-result-capture`：Secret 掃描 `credential_assignment` 對 authorization 與 cookie 的欄位名稱比對範圍。

## Impact

- 受影響：`tools/qwen-capture-adapter.mjs` 的 Secret 掃描規則與其測試。
- 不受影響：frontend、bff、backend、evaluation-py、adapter 的抑制與 evidence gate 流程、CurrentState transition、讀取稽核、其他 Secret 類別。
- 下游：`align-chain-citation-metric` 的 review-plan 在本 Change 完成後以新 artifactId 重跑。

## Goals

- 讀取含 `pendingAuthorization` 等領域識別字的程式碼時，審查輸出不再被誤判為含憑證。
- 真實的 authorization／cookie 標頭與獨立欄位仍被攔截。

## Non-Goals

- 不改變其他憑證詞的複合名稱比對。
- 不改變值的排除規則（bare null、布林、純插值）。
- 不依檔名、路徑或欄位名稱略過掃描。
- 不放寬 fail-closed：任何仍命中的行照舊抑制整份輸出。

## Risks

- **漏掃駝峰式複合名稱的真實憑證**，例如駝峰式 `proxyAuthorization` 欄位指派一段 Basic 認證字串。緩解：
  - `Basic`／`Bearer` 形式仍由 bearer token 等規則判定（由實作確認 Basic 的覆蓋情況並記錄）。
  - 以 provider key、JWT 等格式規則作第二層。
  - 這是 Master 2026-12-09 接受的取捨。
- 規則變更可能影響既有回歸案例。緩解：既有案例全部重跑，結果必須與變更前相同，只有本 Change 明列的案例改變。

## Rollback

- 只改一條正規表示式與測試；回滾即還原該 commit，掃描回到較嚴格的行為。
