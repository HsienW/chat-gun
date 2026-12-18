## MODIFIED Requirements

### Requirement: 目標 assistant MUST 只由入口與深度研究開關決定

前端 MUST 以單一集中定義的推導規則，從目前入口與深度研究開關決定送出的 `assistantId`；MUST NOT 使用模型輸出、訊息內容、關鍵字或任何規則自動分流。

#### Scenario: Gun Chat 預設送往 chatbot

- **GIVEN** 使用者剛從首頁進入 Gun Chat
- **WHEN** 使用者在深度研究開關為關閉（預設）時送出訊息
- **THEN** 該次 run 的 `assistantId` MUST 為 `chatbot`
- **AND** request MUST NOT 附帶深度研究專用的 run config 或 `reasoning_model`

#### Scenario: Gun Chat 開啟深度研究

- **GIVEN** 使用者在 Gun Chat 且沒有進行中的 run
- **WHEN** 使用者開啟深度研究開關後送出訊息
- **THEN** 該次 run 的 `assistantId` MUST 為 `deep_researcher`
- **AND** request MUST 沿用既有欄位附帶 run config
- **AND** request MUST NOT 附帶 `reasoning_model`

#### Scenario: Gun Chat 關閉深度研究

- **GIVEN** 使用者在 Gun Chat，上一則訊息以 `deep_researcher` 執行且已進入 Terminal State
- **WHEN** 使用者關閉深度研究開關後送出下一則訊息
- **THEN** 該次 run 的 `assistantId` MUST 為 `chatbot`

#### Scenario: 訊息內容不影響目標

- **GIVEN** 使用者在 Gun Chat 且深度研究開關為關閉
- **WHEN** 使用者送出含有「研究」「深入分析」或購物相關字詞的訊息
- **THEN** 該次 run 的 `assistantId` MUST 仍為 `chatbot`

#### Scenario: Gun Shop 送往 shopping_assistant

- **GIVEN** 使用者在 Gun Shop
- **WHEN** 使用者送出訊息
- **THEN** 該次 run 的 `assistantId` MUST 為 `shopping_assistant`
- **AND** Gun Shop MUST NOT 顯示深度研究開關或思考模式開關

#### Scenario: 無有效入口時不得送出

- **GIVEN** 推導規則收到 `home` 或未知的入口值
- **WHEN** 前端嘗試決定目標 assistant
- **THEN** 推導結果 MUST 表示沒有目標
- **AND** 前端 MUST NOT 送出 run，也 MUST NOT 退回任何預設 graph

### Requirement: 入口拆分 MUST 保留既有跨層契約

入口拆分 MUST NOT 改變 Graph ID、BFF Route、Runtime Event、錯誤碼、Terminal State 或 request payload shape，且入口拆分本身 MUST NOT 需要 backend 或 BFF 變更。唯一例外是深度研究 request 不再附帶 `reasoning_model`，此例外由 `frontend-model-selection` 規定，MUST NOT 延伸到其他欄位。

#### Scenario: 契約不變

- **GIVEN** 入口拆分已實作
- **WHEN** 比對相同目標 assistant 在入口拆分前後送出的 request
- **THEN** request 欄位 MUST 相同
- **AND** 深度研究 request MUST 只差在不附帶 `reasoning_model`
- **AND** Graph ID 與 BFF Route MUST 沒有變更

#### Scenario: BFF 結構化錯誤在入口工作區中呈現

- **GIVEN** 使用者在 Gun Chat 或 Gun Shop
- **WHEN** BFF 回傳既有 `ErrorEnvelope`（含未知錯誤碼）
- **THEN** 前端 MUST 依 `frontend-chat` 既有規則分類與顯示
- **AND** MUST NOT 以顯示文案推測狀態
