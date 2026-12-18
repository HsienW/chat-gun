## ADDED Requirements

### Requirement: Experiment agent 模型 MUST 等於 research 用途解析結果
Experiment MUST NOT 以 run input 指定深度研究 agent 的生成模型。以預設深度研究 agent 執行 experiment 時，執行任何 evaluation item 前，Experiment MUST 比對 agent config 宣告的模型與目前程序 research 用途設定的解析結果；兩者不一致時 MUST 在呼叫任何模型前以設定錯誤停止，MUST NOT 產生部分結果或發布 hosted experiment。此檢查的適用範圍 MUST 與既有的預設 agent provider 檢查相同；呼叫端自行提供 agent 執行器時不適用。本 Change MUST NOT 新增 experiment 層級的取消入口，也 MUST NOT 改變既有單筆 item 的逾時與失敗處理。

#### Scenario: 模型一致時正常執行
- **GIVEN** 以預設深度研究 agent 執行
- **AND** research 用途設定解析結果為 `qwen3.5-flash`
- **AND** agent config 的 model 為 `qwen3.5-flash`
- **WHEN** 執行 experiment
- **THEN** Experiment MUST 正常執行並記錄 agent model 為 `qwen3.5-flash`

#### Scenario: 模型不一致時執行前停止
- **GIVEN** 以預設深度研究 agent 執行
- **AND** research 用途設定解析結果為 `qwen3.5-flash`
- **AND** agent config 的 model 為 `qwen-plus`
- **WHEN** 執行 experiment
- **THEN** Experiment MUST 在呼叫任何模型前以設定錯誤停止
- **AND** 錯誤 MUST 指出宣告模型與解析模型不一致，MUST NOT 包含 API Key 或憑證
- **AND** MUST NOT 發布 hosted experiment

#### Scenario: 自行提供 agent 執行器時不檢查
- **GIVEN** 呼叫端自行提供 agent 執行器
- **AND** agent config 的 model 與 research 用途設定解析結果不同
- **WHEN** 執行 experiment
- **THEN** Experiment MUST 照既有流程執行，MUST NOT 因模型不一致而停止

#### Scenario: 單筆逾時與失敗處理維持既有行為
- **GIVEN** 以預設深度研究 agent 執行且模型一致
- **AND** 某筆 evaluation item 逾時，或 agent 呼叫失敗（含被中止）
- **WHEN** Experiment 處理該筆 item
- **THEN** 逾時的 item MUST 記為 TIMEOUT，其他失敗 MUST 記為 FAILED，與本 Change 前相同
- **AND** Experiment MUST 繼續處理後續 item，MUST NOT 將該筆記為成功

## MODIFIED Requirements

### Requirement: Experiment 可重現性

Experiment MUST 在相同 dataset version + agent config 條件下產生可比較的結果。Deterministic metric（如 tool_call_correctness）MUST 在相同輸入下產生完全一致的 score；stochastic metric（如 LLM-as-judge response_quality）MUST 記錄 judge model 與溫度，其 score 為 single-run snapshot 而非絕對值。比較不同 agent 模型時，每次 experiment MUST 在 research 用途設定為該模型的程序中執行。

#### Scenario: Deterministic metric 必須完全一致

- **GIVEN** Dataset version `v1.0.0` + agent config `{ model: "gpt-4o-mini" }`
- **WHEN** 執行兩次 experiment
- **THEN** `tool_call_correctness` score 兩次完全一致（相同輸入 → 相同輸出）
- **AND** 若不一致，判定為 agent 行為變更而非 metric 誤差

#### Scenario: Stochastic metric 記錄為 single-run snapshot

- **GIVEN** Dataset version `v1.0.0` + agent config `{ model: "gpt-4o-mini" }` + judge config `{ temperature: 0 }`
- **WHEN** 執行兩次 experiment
- **THEN** `response_quality` score 記錄為 single-run snapshot
- **AND** Experiment result 標註此 metric 為 stochastic（LLM-as-judge），非絕對值
- **AND** 兩次 experiment 可分別在 Opik UI 中檢視比較

#### Scenario: 不同 model 可比較

- **GIVEN** Dataset version `v1.0.0`
- **WHEN** 在 research 用途設定為模型 A 的程序中，以 model 等於 A 的 agent config A 執行一次 experiment
- **AND** 在 research 用途設定為模型 B 的程序中，以 model 等於 B 的 agent config B 執行一次 experiment
- **THEN** 兩次 experiment 的 metric scores 可在 Opik UI 中並排比較
- **AND** 可比較 trace hierarchy、token 用量、latency 差異

#### Scenario: Experiment 記錄完整 config

- **GIVEN** 執行一次 experiment
- **WHEN** Experiment 完成
- **THEN** Experiment result 包含：
  - dataset name + version
  - agent model + provider
  - prompt version（若有）
  - judge model + temperature + prompt version
  - 每個 metric 的 score + reason
  - 所有關聯的 Opik trace IDs
  - timestamp
