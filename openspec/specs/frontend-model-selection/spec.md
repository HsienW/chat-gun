# frontend-model-selection Specification

## Purpose
TBD - created by archiving change migrate-frontend-models-to-qwen. Update Purpose after archive.
## Requirements
### Requirement: Frontend Credential Safety
Frontend MUST NOT store Qwen/Bailian provider credentials or call Qwen/Bailian provider endpoints directly.

#### Scenario: Frontend submits through existing runtime path
- **WHEN** the user submits a prompt with a selected Qwen model
- **THEN** frontend MUST continue submitting through the existing BFF/LangGraph runtime path
- **AND** frontend MUST NOT include Qwen API keys, authorization headers, or provider credentials in browser-exposed configuration

### Requirement: Request Shape Compatibility
Frontend MUST preserve the existing run submission shape, except that Deep Research requests MUST NOT include `reasoning_model`.

#### Scenario: Deep Research request 不送模型
- **WHEN** a Deep Research request is submitted
- **THEN** frontend MUST send the existing run config fields
- **AND** the request MUST NOT contain `reasoning_model`
- **AND** no frontend/bff public API route MUST change

#### Scenario: Cancel remains independent of model selection
- **WHEN** a user cancels an in-flight request
- **THEN** cancellation behavior MUST remain unchanged
- **AND** a terminal cancelled state MUST NOT resume running

### Requirement: Frontend MUST NOT 提供生成模型選擇
Frontend MUST NOT 顯示生成模型選擇控制項，MUST NOT 持有生成模型 id 清單或預設模型常數。生成模型 MUST 由 backend 設定決定。

#### Scenario: 輸入區沒有模型選單
- **GIVEN** 使用者在 Gun Chat 或 Gun Shop
- **WHEN** 輸入表單完成初始化
- **THEN** 畫面 MUST NOT 出現生成模型選擇控制項

#### Scenario: 送出不受先前版本的選擇影響
- **GIVEN** 使用者先前在舊版頁面選過模型
- **WHEN** 使用者在新版頁面送出深度研究
- **THEN** request MUST NOT 帶有任何生成模型 id

#### Scenario: 送出失敗時不以模型重試
- **GIVEN** 深度研究 run 因 BFF 結構化錯誤或逾時失敗
- **WHEN** frontend 顯示錯誤並允許使用者重新送出
- **THEN** 重新送出的 request MUST NOT 帶有生成模型 id
- **AND** frontend MUST NOT 以替換模型作為降級策略

