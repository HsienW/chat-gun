## Context

`tools/qwen-capture-adapter.mjs` 的 `SECRET_PATTERNS.credential_assignment` 以單一正規表示式比對憑證欄位名稱：名稱選擇為 api key、access token、refresh token、password、client secret、authorization、cookie 七個詞，可帶引號，之後接冒號或等號，再接值的排除規則（bare null、布林、純插值）與至少 4 個字元的值。名稱前面沒有任何字界，所以所有以這些詞結尾的識別字都會命中。2026-12-07 `align-chain-citation-metric` review-plan-01 因 `pendingAuthorization` 的 state 宣告被判為憑證而 INCOMPLETE（proposal「Why」）。

Master 2026-12-09 決定：只對 `authorization` 與 `cookie` 加前置字界；由 Codex 實作。

## Goals / Non-Goals

同 proposal。

## 各層變更

- **frontend／bff／backend**：無變更。
- **tools**：`qwen-capture-adapter.mjs` 的一條正規表示式與其測試。

## Decisions

### D-1 前置字界只套用於 authorization 與 cookie

- 把名稱選擇拆成兩組：
  - 維持原樣：`api[_-]?key|access[_-]?token|refresh[_-]?token|password|client[_-]?secret`。
  - 加上前置限制：`(?<![A-Za-z0-9])(?:authorization|cookie)`。
- 前置限制只排除 ASCII 英文字母與數字。底線、連字號、引號、空白與行首都允許，所以 `SESSION_COOKIE`、`Proxy-Authorization`、`"authorization"` 仍命中。
- regex 帶 `i` 旗標：`[A-Za-z0-9]` 在 lookbehind 中已涵蓋大小寫。
- stream-json 轉義形式：轉義只影響引號、反斜線與換行。名稱前若是 `\"`（轉義引號），前一字元是 `"`，仍允許；若是 `\n` 這類轉義換行，前一字元是字母 `n`，會被排除。
  - 實作 MUST 讓 `\n`、`\r`、`\t` 這類轉義序列之後的名稱仍視為獨立名稱，例如以 `(?<![A-Za-z0-9])|(?<=\\[nrt])` 的組合。
  - 這一點以 JSON 轉義 Scenario 驗證。
- 替代方案：
  - 豁免泛型型別形式的值。否決原因：未加引號、含 `<` 的密碼會漏掃，且 authorization 欄位的型別標註（名稱後接冒號與型別名稱）仍會誤判（Master 決定）。
  - 依檔名或路徑略過掃描。否決原因：違反既有規格。

### D-2 回歸案例

- 新增 spec 每個 Scenario 對應的案例，原始文字與 stream-json 兩種形式都要有。
- 既有回歸案例全部保留，結果不得改變。
- 測試字串 MUST 沿用既有的重組寫法（例如以樣板字串拼接憑證詞），讓測試檔本身被 reviewer 讀取時不會觸發 Secret 掃描。

### D-3 Basic 認證的覆蓋確認

- 實作者確認 `bearer_token` 或其他類別是否涵蓋 `Basic <base64>` 形式，並在 implementation_result 記錄結論。
- 若未涵蓋，記為已知限制（駝峰式 `proxyAuthorization` 欄位指派 Basic 認證字串會漏掃），不在本 Change 擴大規則。

## 安全與權限

- 本 Change 縮小一條 Secret 掃描規則的命中範圍。殘餘風險見 proposal「Risks」，已由 Master 接受。
- 抑制、evidence gate、讀取稽核與 fail-closed 行為不變。
- 不新增 Tool、權限或外部呼叫。

## Risks / Trade-offs

- 駝峰式 `xxxAuthorization`／`xxxCookie` 中的真實憑證漏掃。緩解：其他格式類別作第二層，並記錄 D-3 結論。
- lookbehind 與轉義序列的交互。緩解：JSON 轉義 Scenario 與 D-1 的轉義序列處理。

## Migration / Rollback

- 無資料遷移。回滾為還原 commit。
