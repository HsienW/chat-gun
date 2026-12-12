# Qwen Read-only Result Capture

## Purpose

本規格定義 qwen-readonly-result-capture 能力的正式需求，涵蓋其資料契約、狀態邊界、角色責任、失敗處理與驗證情境，作為實作、審查及後續演進的主要行為依據。
## Requirements
### Requirement: Qwen 唯讀邊界保留

Qwen 的唯讀邊界 MUST 保持不變：Qwen 不得寫入任何檔案。

#### Scenario: Qwen 不直接寫入 Runtime Artifact

GIVEN Qwen 完成 review-plan 審查
WHEN Qwen 需要產出 review_result
THEN Qwen MUST NOT 呼叫 Write 或 Edit Tool
AND Qwen MUST NOT 直接寫入 `.agent-runtime/` 下的任何檔案
AND Qwen MUST 只輸出到 stdout 或聊天回應

#### Scenario: Qwen 唯讀設定不變

GIVEN `.qwen/settings.json` 的權限設定
WHEN 檢查 `permissions.deny`
THEN MUST 包含 `"Edit"`、`"Write"`、`"Bash"`
AND 本 Change MUST NOT 放寬這些限制

---

### Requirement: Qwen 輸出 Agent Result JSON

Qwen MUST 輸出符合 `agent-result.schema.json` 的 review_result，於標準 markdown 輸出之外提供結構化 JSON。

#### Scenario: review_result JSON 輸出

GIVEN Qwen 完成 review-plan 審查
WHEN Qwen 輸出結果
THEN 除了標準 markdown 格式（依 QWEN.md §11）
AND Qwen MUST 同時輸出一個符合 `agent-result.schema.json` 的 JSON 物件（可包在 markdown code fence 中）
AND JSON 的 `kind` MUST 為 `"review_result"`
AND JSON 的 `producer` MUST 為 `"Qwen"`

#### Scenario: JSON 與 markdown 一致性

GIVEN Qwen 輸出的 review_result JSON 與 markdown Finding
WHEN 人工核對
THEN JSON 中的 `payload.verdict` MUST 與 markdown 中的 Verdict 一致
AND JSON 中的 `payload.findings` MUST 與 markdown 中的 Findings 對應

---

### Requirement: Verdict 驅動的 CurrentState Transition

Adapter MUST 依 review_result payload.verdict 執行 phase、owner、gate 與 blocker 轉換。

#### Scenario: APPROVE transition

GIVEN review_result 的 `payload.verdict` 為 `APPROVE`
WHEN adapter 寫入 `current-state.json`
THEN `currentPhase` MUST 設為 `READY_FOR_READINESS_CHECK`
AND `currentOwner` MUST 設為 `CCR`
AND `gateStatus.reviewPassed` MUST 為 `true`
AND `latestHandoff.status` MUST 設為 `COMPLETED`
AND `nextActions` MUST 包含「CCR 執行 readiness check」

#### Scenario: REQUEST_CHANGES transition

GIVEN review_result 的 `payload.verdict` 為 `REQUEST_CHANGES`
WHEN adapter 寫入 `current-state.json`
THEN `currentPhase` MUST 設為 `CHANGES_REQUESTED`
AND `currentOwner` MUST 設為 `Codex`
AND `gateStatus.reviewPassed` MUST 為 `false`
AND `blockers` MUST 包含所有 blocker 和 major findings（severity: Blocker, status: unresolved）
AND `nextActions` MUST 包含修正指示

#### Scenario: INCOMPLETE transition

GIVEN review_result 的 `payload.verdict` 為 `INCOMPLETE`
WHEN adapter 寫入 `current-state.json`
THEN `currentPhase` MUST 設為 `INCOMPLETE`
AND `currentOwner` MUST 設為 `CCR`
AND `gateStatus.reviewPassed` MUST 為 `false`
AND `latestHandoff.status` MUST 設為 `FAILED`

#### Scenario: COMMENT_ONLY transition

GIVEN review_result 的 `payload.verdict` 為 `COMMENT_ONLY`
AND findings 無 blocker 或 major
WHEN adapter 寫入 `current-state.json`
THEN `currentPhase` MUST 設為 `READY_FOR_READINESS_CHECK`
AND `currentOwner` MUST 設為 `CCR`
AND `gateStatus.reviewPassed` MUST 為 `true`
AND `latestHandoff.status` MUST 設為 `COMPLETED`

---

### Requirement: Canonical CurrentState Schema Validation

Adapter MUST 驗證 current-state.json 符合 `current-state.schema.json` 根層 schema。

#### Scenario: 拒絕非 canonical current-state.json

GIVEN current-state.json 缺少根層 required field（如 `currentPhase`, `currentOwner`, `gateStatus`）
OR 使用舊 coordinator_result wrapper 形狀
WHEN adapter 讀取 current-state.json
THEN adapter MUST 拋出明確的 schema validation error
AND MUST 指出缺少的欄位名稱
AND MUST NOT 寫入任何檔案

---

### Requirement: review_result 保存方式

Qwen review workflow MUST 由 `qwen-capture-adapter.mjs` wrapper 啟動，確保 review_result 自動保存與 CurrentState 轉換。

#### Scenario: CLIHost adapter wrapper 強制保存

GIVEN Qwen review 需要執行
AND CurrentState 的 `currentPhase` 為 `REVIEWING`
AND CurrentState 符合 `current-state.schema.json` 根層 schema
WHEN CLIHost 透過 `node tools/qwen-capture-adapter.mjs --change-id <change-id> --run-id <run-id> -- qwen <args...>` 啟動 Qwen
AND Qwen 輸出包含符合 `agent-result.schema.json` 的 review_result JSON
THEN adapter MUST 從 stdout 提取並驗證 JSON
AND adapter MUST 寫入 `.agent-runtime/<change-id>/artifacts/review-result.json`
AND adapter MUST 依 verdict 更新 `current-state.json`：
  - `APPROVE` → `currentPhase: "READY_FOR_READINESS_CHECK"`, `currentOwner: "CCR"`, `gateStatus.reviewPassed: true`
  - `COMMENT_ONLY` → `currentPhase: "READY_FOR_READINESS_CHECK"`, `currentOwner: "CCR"`, `gateStatus.reviewPassed: true`
  - `REQUEST_CHANGES` → `currentPhase: "CHANGES_REQUESTED"`, `currentOwner: "Codex"`, `gateStatus.reviewPassed: false`, blockers 來自 findings
  - `INCOMPLETE` → `currentPhase: "INCOMPLETE"`, `currentOwner: "CCR"`, `gateStatus.reviewPassed: false`, `latestHandoff.status: "FAILED"`
AND adapter MUST 更新 `latestHandoff.status` 與 `latestArtifactRefs.reviewResult`
AND adapter MUST 原子寫入（atomic write）所有檔案

#### Scenario: 直接啟動 Qwen 不可保存

GIVEN Qwen 被直接啟動（不經由 adapter wrapper）
WHEN Qwen 完成 review 並輸出 review_result JSON
THEN Qwen MUST NOT 自行寫入 `.agent-runtime/`
AND 人工 MUST 手動執行 adapter 或手動複製 JSON 到 artifact 路徑
AND 人工 MUST 手動更新 `current-state.json` 的 phase、owner、gateStatus

#### Scenario: CLIHost adapter wrapper 保存（legacy fallback）

GIVEN current-state.json 不符合 canonical 根層 schema（缺少 required field）
WHEN adapter 嘗試讀取
THEN adapter MUST 拒絕並回報 schema validation error
AND 不得寫入任何檔案

#### Scenario: 人工複製保存

GIVEN Qwen 輸出 review_result JSON
WHEN 人工從 Qwen 輸出複製 JSON 內容
AND 手動寫入 `.agent-runtime/<change-id>/artifacts/review-result.json`
THEN 寫入後 `current-state.json` 的 `latestArtifactRefs.reviewResult` MUST 更新為指向該檔案

#### Scenario: 輸出格式不合法

GIVEN Qwen 輸出內容不包含有效的 review_result JSON
WHEN CLIHost 或人工嘗試提取或驗證
THEN MUST 拒絕保存
AND MUST 回報格式不合法
AND 不得將不合法內容寫入 artifact 路徑

---

### Requirement: INCOMPLETE 條件

Qwen MUST 在無法完成可靠審查時輸出 INCOMPLETE。

#### Scenario: 缺少 Base/Diff/關鍵驗證

GIVEN Qwen 被指派 review-plan 或 review-result
WHEN Coordinator 沒有提供 Base Ref、Diff 或關鍵驗證證據
THEN Qwen MUST 在 Verdict 中輸出 `INCOMPLETE`
AND MUST 列出所有缺失的輸入

#### Scenario: 百煉認證或模型無法確認

GIVEN Qwen 無法確認百煉認證或千問模型
WHEN Qwen 嘗試開始審查
THEN Qwen MUST 在 Verdict 中輸出 `INCOMPLETE`
AND MUST 在 Scope 中標示 model 為 `unverified`

#### Scenario: 唯讀邊界可能被覆蓋

GIVEN Qwen 的父工作階段權限設定可能覆蓋 Subagent 的 `plan` 邊界
WHEN Qwen 檢測到此情況
THEN Qwen MUST 停止審查並輸出 `INCOMPLETE`
AND MUST 說明權限衝突

---

### Requirement: 不新增 Qwen 的 Tool 或權限

本 Change MUST NOT 為 Qwen 新增任何 Write、Edit、Bash 或網路存取權限。

#### Scenario: 權限白名單不變

GIVEN `.qwen/settings.json` 和 `.qwen/agents/secondary-architecture-reviewer.md`
WHEN 本 Change 完成
THEN Qwen 的 Tool 白名單 MUST 僅限 read_file、grep_search、glob、list_directory、skill
AND MUST NOT 新增任何寫入類 Tool

### Requirement: 多調用方、互斥與讀取稽核
CCR 與 Codex MUST 只經 adapter 調用 Qwen，參數遵循相同 ADAPTER_LAUNCH_PATTERN；失敗不得改用直接 qwen。Qwen plan 隔離與唯讀邊界不變，不增加 Write／Edit／Shell 或 Pass 2。

#### Scenario: 同 change 並行啟動
- WHEN adapter 在讀取 CurrentState 前以 wx 取得 review.lock（pid/startedAt/runId/artifactId）
- THEN 第二個啟動 MUST 回報 review_lock_held，不寫 artifact、不刪另一個 lock
- AND 持鎖者 MUST 在 finally 釋放；stale lock 由人工確認清除

#### Scenario: 讀取違規
- WHEN stream-json 路徑指向 .env*、Master 授權容器、其他 change Runtime、workspace 外、node_modules／dist／build／coverage 或 Git ignored 檔案
- THEN evidence gate MUST 回報 read_scope_violation，effective verdict 為 INCOMPLETE
- AND 本 change Runtime 只可讀取自身 current-state.json 與 latestArtifactRefs／requiredInputRefs 明確引用者
- AND 其他 change 的 current-state.json MUST 維持 read_scope_violation
- AND current-state.json realpath MUST 位於 workspace 內
- AND capture MUST 以 observed.readScopeFindings 記錄每筆判定的 tool、規則與路徑，不保存檔案內容，含 secret 的路徑或篩選條件 MUST 遮蔽

#### Scenario: 讀取範圍不可證明
- WHEN 參數未知／型別錯誤、Git ignore 驗證失敗、路徑含 wildcard，或目錄搜尋未符合下列放行條件
- THEN MUST 回報 read_scope_not_proven，effective verdict 為 INCOMPLETE
- AND observed.readPaths 僅保存相對路徑，secret／外部路徑遮蔽，不保存內容

#### Scenario: 目錄搜尋放行
- GIVEN 所有 Qwen settings 層級都可解析，且沒有關閉 context.fileFiltering.respectGitIgnore 或 tools.useRipgrep
- WHEN grep_search 或 glob 搜尋 workspace 內未被禁止的目錄，或省略 path（視為 workspace 根目錄）
- THEN MUST NOT 僅因目標是目錄而回報 read_scope_not_proven
- AND 篩選條件指向 .env*、.agent-runtime、node_modules／dist／build／coverage／.git、`..` 或絕對路徑時 MUST 回報 read_scope_violation

#### Scenario: 唯讀工具清單
- WHEN 工具為 web_search、websearch、read_mcp_resource，或 Qwen 0.25.3 不提供的 read_many_files
- THEN MUST 回報 tool_readonly_not_proven，不通過 evidence gate

#### Scenario: Secret 掃描不把程式碼當憑證
- WHEN 憑證欄位的值只有變數插值（可含 scheme 字樣），例如 authorization 的 Bearer 模板，或 sk-test- 後只有英文字詞與數字區段的測試假值
- THEN MUST NOT 判為 secret
- WHEN 值含實際字面內容、shell 預設值，或 sk- 後為隨機或混合區段
- THEN MUST 繼續判為 secret，且 MUST NOT 依檔名或路徑略過掃描

#### Scenario: Qwen 版本
- GIVEN adapter 的 stream-json 解析與工具契約依 Qwen 0.25.3 查證
- WHEN stream-json 回報的版本不是 0.25.3
- THEN MUST 回報 qwen_version_unverified，effective verdict 為 INCOMPLETE

#### Scenario: Windows 啟動
- GIVEN 平台為 Windows，且啟動命令為 qwen
- WHEN adapter 啟動 Qwen
- THEN MUST 不經 shell，解析為 node 與 cli-entry.js
- AND QWEN_CLI_ENTRY 有設定時 MUST 為唯一候選
- AND 找不到可讀的 cli-entry.js 時 MUST 讓啟動失敗，並在 capture 記錄 spawnError

### Requirement: 憑證欄位的 bare null 值不視為 Secret

Secret 掃描的 `credential_assignment` 類別 MUST 把「憑證欄位名稱與冒號或等號之後，值是未加引號的 null 字面值（與欄位名稱一樣不分大小寫），且 null 之後緊接行尾、空白、引號、逗號、分號或右大括號」判為不含憑證。此排除 MUST 只套用於已符合憑證欄位名稱比對規則的值。`authorization` 與 `cookie` 的名稱依「authorization 與 cookie 只比對獨立的欄位名稱」判定。值帶有任何實際字面內容時，MUST 繼續判為 Secret。其他 Secret 類別（provider key、cloud access key、private key、bearer token、JWT）的判定 MUST NOT 受此規則影響。

掃描是同步、無 I/O 的純判定，沒有逾時、取消或重試語意；命中後的抑制與 evidence gate 行為沿用既有規則。

#### Scenario: 複合欄位名稱指派 bare null

- GIVEN 一行輸出含有以授權詞結尾的複合欄位名稱
- AND 該欄位以冒號指派未加引號的 null，其後緊接逗號
- WHEN 執行 Secret 掃描
- THEN 該行 MUST NOT 判為 `credential_assignment`
- AND 該行 MUST NOT 判為任何 Secret 類別

#### Scenario: 以等號指派 bare null

- GIVEN 一行程式碼以等號把未加引號的 null 指派給密碼欄位，其後緊接分號
- WHEN 執行 Secret 掃描
- THEN 該行 MUST NOT 判為任何 Secret 類別

#### Scenario: 大寫的 bare null

- GIVEN 密碼欄位以冒號指派全大寫、未加引號的 null，其後緊接逗號
- WHEN 執行 Secret 掃描
- THEN 該行 MUST NOT 判為任何 Secret 類別

#### Scenario: 加引號的 null 仍是字面值

- GIVEN 密碼欄位的值是以雙引號包住的 null 四個字元
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`

#### Scenario: 以 null 開頭並緊接其他字元的值

- GIVEN 密碼欄位的值以 null 開頭，其後直接接上其他英數字元
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`

#### Scenario: null 後接連字號的值

- GIVEN 密碼欄位的值以 null 開頭，其後接連字號與其他字元
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`

#### Scenario: 複合欄位名稱中的真實憑證

- GIVEN 一行輸出含有以密碼詞結尾的複合欄位名稱
- AND 該欄位以冒號指派一段未加引號的實際字面值
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`

#### Scenario: 同一行的 bare null 不遮蔽其他憑證

- GIVEN 同一行先有一個值為 bare null 的憑證欄位
- AND 之後另有一個憑證欄位指派實際字面值
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`

#### Scenario: 命中時沿用 fail-closed 行為

- GIVEN Qwen 的原始 stdout 含有任一行仍須命中的憑證值
- WHEN adapter 執行 capture
- THEN 原始 stdout MUST 被抑制，不得保存
- AND evidence gate MUST 回報 `raw_output_contains_secret`
- AND effective verdict MUST 為 `INCOMPLETE`

#### Scenario: 既有 Secret 掃描行為不回歸

- GIVEN 本規則生效
- WHEN 執行既有的 Secret 掃描回歸案例（變數插值樣板、測試假值、實際字面值、各 Secret 類別）
- THEN 每個案例的判定結果 MUST 與本規則生效前相同

### Requirement: 憑證欄位的布林值與純插值組合值不視為 Secret

Secret 掃描的 `credential_assignment` 類別 MUST 把下列兩種值判為不含憑證：

1. 未加引號的布林字面值 true 或 false（與欄位名稱一樣不分大小寫），且其後緊接行尾、空白、引號、逗號、分號、右大括號、右括號或右中括號。
2. 只由變數插值與分隔符號組成的值：每段插值的形式為 `${...}`，插值內可含識別字、成員存取與以識別字為引數的函式呼叫；插值之外只出現 `=`、`.`、`:`、`/`、`-`、`_`、`@`、`#`、`?`、`&`、`+`、`|` 與包住整個值的引號或反引號，不出現任何字面英數字。

這兩種排除 MUST 在原始文字與 stream-json 的 JSON 轉義形式（引號、反斜線與換行被轉義）下同樣成立。本 Requirement 不改變既有規則對 JSON 轉義形式中其他值的判定。此排除 MUST 只套用於已符合憑證欄位名稱比對規則的值。`authorization` 與 `cookie` 的名稱依「authorization 與 cookie 只比對獨立的欄位名稱」判定。掃描 MUST NOT 依檔名、路徑或欄位名稱略過掃描。值帶有任何其他字面內容時，MUST 繼續判為 Secret。其他 Secret 類別（provider key、cloud access key、private key、bearer token、JWT）的判定 MUST NOT 受此規則影響。

掃描是同步、無 I/O 的純判定，沒有逾時、取消或重試語意；命中後的抑制與 evidence gate 行為沿用既有規則。

#### Scenario: 複合欄位名稱指派布林值

- GIVEN 一行輸出含有以 cookie 結尾的複合欄位名稱
- AND 該欄位以等號指派未加引號的 false，其後緊接逗號
- WHEN 執行 Secret 掃描
- THEN 該行 MUST NOT 判為任何 Secret 類別

#### Scenario: 大寫的布林值

- GIVEN 密碼欄位以冒號指派全大寫、未加引號的 TRUE，其後緊接右大括號
- WHEN 執行 Secret 掃描
- THEN 該行 MUST NOT 判為任何 Secret 類別

#### Scenario: 加引號的布林值仍是字面值

- GIVEN 密碼欄位的值是以雙引號包住的 false 五個字元
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`

#### Scenario: 以布林開頭並緊接其他字元的值

- GIVEN 密碼欄位的值以 false 開頭，其後直接接上其他英數字元
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`

#### Scenario: 多段插值組成的 cookie 標頭值

- GIVEN 一行程式碼把反引號樣板指派給以 cookie 結尾的欄位
- AND 樣板的值由三段變數插值與等號、句點組成，其中一段是以識別字為引數的成員函式呼叫
- AND 插值之外沒有字面英數字，值之後以分號接上 cookie 屬性
- WHEN 執行 Secret 掃描
- THEN 該行 MUST NOT 判為任何 Secret 類別

#### Scenario: 插值組合中夾帶字面值

- GIVEN 憑證欄位的值是一段變數插值、等號，之後接上一段至少 4 個字元的字面英數字
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`

#### Scenario: 插值內含字面引數

- GIVEN 憑證欄位的值是一段變數插值，插值內的函式呼叫以引號包住的字面字串為引數
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`

#### Scenario: JSON 轉義形式下的排除

- GIVEN「複合欄位名稱指派布林值」「大寫的布林值」或「多段插值組成的 cookie 標頭值」的原始行
- WHEN 該行先以 JSON 字串轉義後，放進 stream-json 工具結果事件再執行 Secret 掃描
- THEN 該事件行 MUST NOT 判為任何 Secret 類別

#### Scenario: JSON 轉義形式下的反例

- GIVEN「以布林開頭並緊接其他字元的值」或「插值組合中夾帶字面值」的原始行
- WHEN 該行先以 JSON 字串轉義後，放進 stream-json 工具結果事件再執行 Secret 掃描
- THEN 該事件行 MUST 判為 `credential_assignment`

#### Scenario: 已知限制維持命中

- GIVEN 未轉義的原始文字中，以憑證詞結尾的常數以引號指派一段一般字串字面值
- WHEN 執行 Secret 掃描
- THEN 該行 MUST 判為 `credential_assignment`

#### Scenario: 命中時沿用 fail-closed 行為

- GIVEN Qwen 的原始 stdout 含有任一行仍須命中的憑證值
- WHEN adapter 執行 capture
- THEN 原始 stdout MUST 被抑制，不得保存
- AND evidence gate MUST 回報 `raw_output_contains_secret`
- AND effective verdict MUST 為 `INCOMPLETE`

#### Scenario: 既有 Secret 掃描行為不回歸

- GIVEN 本規則生效
- WHEN 執行既有的 Secret 掃描回歸案例（變數插值樣板、測試假值、bare null、實際字面值、各 Secret 類別）
- THEN 每個案例的判定結果 MUST 與本規則生效前相同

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

