# assistant-answer-language Specification

## Purpose
定義 chatbot、math 與 MCP agent 如何在系統指示中要求模型使用提問者的語言回答，並說明無法判斷語言時如何採用部署設定。系統指示中的日期也依設定的 locale 格式化。
## Requirements
### Requirement: chatbot、math 與 mcp agent MUST 依使用者訊息語言回答

chatbot、math 與 mcp agent 的系統指示 MUST 要求模型使用與使用者訊息相同的語言回答；語言無法判斷時，使用部署設定的 agent locale。系統 MUST NOT 以關鍵字、正規表示式或字元統計判斷使用者訊息的語言，也 MUST NOT 依模型名稱改變語言政策。

#### Scenario: 英文提問
- **GIVEN** agent locale 為 `zh-TW`
- **WHEN** 使用者以英文向 chatbot 提問
- **THEN** 系統指示要求依使用者訊息語言回答
- **AND** live 驗證時，回答為英文

#### Scenario: 簡體中文提問
- **GIVEN** agent locale 為 `zh-TW`
- **WHEN** 使用者以簡體中文向 chatbot 提問
- **THEN** live 驗證時，回答為簡體中文

#### Scenario: 語言無法判斷時使用設定 locale
- **GIVEN** agent locale 為 `en`
- **WHEN** 組裝 chatbot、math 或 mcp 的系統指示
- **THEN** 指示中的預設回答語言為英文

#### Scenario: 設定 locale 無效時退回既有預設
- **GIVEN** agent locale 設定為不支援的值
- **WHEN** 組裝系統指示
- **THEN** 預設回答語言為既有預設 `zh-TW`
- **AND** 組裝 MUST NOT 失敗

#### Scenario: 模型呼叫失敗、逾時或取消的行為不變
- **GIVEN** 模型呼叫失敗、逾時，或使用者取消執行
- **WHEN** chatbot、math 或 mcp agent 執行
- **THEN** 錯誤、逾時與取消的處理 MUST 與本變更前相同

#### Scenario: 其他 agent 的語言政策不變
- **GIVEN** deep research、shopping policy 回答與 knowledge synthesis
- **WHEN** 套用本變更
- **THEN** 它們既有的「依提問語言回答」政策 MUST 保持不變

### Requirement: 系統指示中的日期 MUST 依設定 locale 格式化

系統指示中提供給模型的今日日期 MUST 依部署設定的 agent locale 格式化，MUST NOT 寫死特定語言。

#### Scenario: 依設定格式化日期
- **GIVEN** agent locale 分別為 `en`、`zh-TW`、`zh-CN`
- **WHEN** 組裝含今日日期的系統指示
- **THEN** 日期以該 locale 的格式呈現

