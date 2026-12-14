## ADDED Requirements

### Requirement: authorization 與 cookie 只比對獨立的欄位名稱

Secret 掃描的 `credential_assignment` 類別對 `authorization` 與 `cookie` 兩個憑證詞（不分大小寫），MUST 只在該詞前面緊接的字元不是 ASCII 英文字母或數字時，才視為憑證欄位名稱；行首、空白、引號、連字號、底線與其他標點都視為允許的前置字元。該詞前面緊接 ASCII 英文字母或數字時（例如駝峰式識別字的結尾），MUST NOT 因此判為 `credential_assignment`。

`api key`、`access token`、`refresh token`、`password`、`client secret` 的欄位名稱比對（包括以這些詞結尾的複合名稱）MUST 維持不變。既有的值排除規則（bare null、布林、純插值）MUST 不變。其他 Secret 類別（provider key、cloud access key、private key、bearer token、JWT）的判定 MUST NOT 受此規則影響。本規則 MUST 在原始文字與 stream-json 的 JSON 轉義形式下同樣成立，MUST NOT 依檔名、路徑或欄位名稱以外的條件略過掃描。

掃描是同步、無 I/O 的純判定，沒有逾時、取消或重試語意；命中後的抑制與 evidence gate 行為沿用既有規則。

#### Scenario: 駝峰式識別字以 Authorization 結尾

- GIVEN 一行 TypeScript 原始碼宣告以 `Authorization` 結尾的駝峰式 state 欄位，值為泛型型別的函式呼叫
- WHEN 執行 Secret 掃描
- THEN 該行 MUST NOT 判為任何 Secret 類別

#### Scenario: 駝峰式識別字以 Cookie 結尾並指派字面值

- GIVEN 一行輸出含有以 `Cookie` 結尾、前面緊接小寫字母的欄位名稱，以冒號指派一段至少 4 個字元的未加引號字面值
- WHEN 執行 Secret 掃描
- THEN 該行 MUST NOT 判為 `credential_assignment`

#### Scenario: 獨立的 Authorization 標頭

- GIVEN 一行輸出以 `Authorization` 開頭並後接冒號，其後是 Bearer 憑證
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`
- AND bearer token 類別的判定 MUST 與本規則生效前相同

#### Scenario: 連字號與底線前置的名稱

- GIVEN 兩行輸出，分別以 `Proxy-Authorization` 加冒號，以及以底線連接的常數名稱 `SESSION_COOKIE` 加等號，指派實際字面值
- WHEN 執行 Secret 掃描
- THEN 兩行都 MUST 判為 `credential_assignment`

#### Scenario: 加引號的獨立名稱

- GIVEN 一行 JSON 輸出含有以雙引號包住的 `authorization` 欄位與實際字面值
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`

#### Scenario: 其他憑證詞的複合名稱不受影響

- GIVEN 一行輸出含有以 `Password` 結尾、前面緊接小寫字母的欄位名稱，以冒號指派實際字面值
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`

#### Scenario: 同一行同時有駝峰式名稱與真實憑證

- GIVEN 同一行先有以 `Cookie` 結尾的駝峰式欄位，之後另有 `api_key` 欄位指派實際字面值
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`

#### Scenario: JSON 轉義形式

- GIVEN「駝峰式識別字以 Authorization 結尾」與「獨立的 Authorization 標頭」的原始行
- WHEN 兩行先以 JSON 字串轉義後，放進 stream-json 工具結果事件再執行 Secret 掃描
- THEN 前者 MUST NOT 判為任何 Secret 類別，後者 MUST 判為 `credential_assignment`

#### Scenario: 審查讀到含領域識別字的檔案

- GIVEN Qwen reviewer 以 read_file 讀取含 `pendingAuthorization` state 宣告、且沒有任何憑證的原始碼檔案
- WHEN adapter 執行 capture
- THEN evidence gate MUST NOT 因該工具結果回報 `raw_output_contains_secret`

#### Scenario: 命中時沿用 fail-closed

- GIVEN Qwen 的原始 stdout 含有一行仍須命中的獨立 authorization 憑證
- WHEN adapter 執行 capture
- THEN 原始 stdout MUST 被抑制，evidence gate MUST 回報 `raw_output_contains_secret`
- AND effective verdict MUST 為 `INCOMPLETE`

#### Scenario: 既有回歸不變

- GIVEN 本規則生效
- WHEN 執行既有的 Secret 掃描回歸案例
- THEN 每個案例的判定結果 MUST 與本規則生效前相同
