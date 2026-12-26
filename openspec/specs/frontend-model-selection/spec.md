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
Frontend MUST preserve the existing run submission shape, except that Deep Research requests MUST NOT include `reasoning_model`. 模型選單只供顯示，MUST NOT 讓任何 request 帶有模型 id。

#### Scenario: Deep Research request 不送模型
- **WHEN** a Deep Research request is submitted
- **THEN** frontend MUST send the existing run config fields
- **AND** the request MUST NOT contain `reasoning_model`
- **AND** no existing frontend/bff public API route MUST change

#### Scenario: 模型選單存在時 request 仍不含模型
- **GIVEN** 模型選單已顯示某個模型 id
- **WHEN** 使用者在 Gun Chat（深度研究開或關）或 Gun Shop 送出訊息，或在錯誤後重新送出
- **THEN** request MUST NOT 含 `reasoning_model` 或任何模型 id
- **AND** frontend MUST NOT 以替換模型作為降級策略

#### Scenario: Cancel remains independent of model selection
- **WHEN** a user cancels an in-flight request
- **THEN** cancellation behavior MUST remain unchanged
- **AND** a terminal cancelled state MUST NOT resume running

### Requirement: 輸入區 MUST 顯示唯讀的單一模型選單
Frontend MUST 在 Gun Chat 與 Gun Shop 的輸入區顯示模型選單。選單 MUST 恰好有一個選項，內容為目前目標 assistant（依 `frontend-entry-navigation` 由入口與深度研究開關推導）在 `assistant-model-profile` 中回報的模型 id。選單 MUST 只供顯示：選取該選項 MUST NOT 改變任何狀態或送出的 request。Frontend MUST NOT 持有模型 id 清單、預設模型常數或任何模型名稱，MUST NOT 依模型名稱決定圖示、顏色或文字。

#### Scenario: Gun Chat 顯示 chatbot 的模型
- **GIVEN** 模型資訊已載入，`chatbot` 的 model 為 `qwen3.5-flash`
- **WHEN** 使用者在 Gun Chat 且深度研究開關為關閉
- **THEN** 選單觸發器 MUST 顯示 `qwen3.5-flash`
- **AND** 展開選單後 MUST 恰好有一個選項 `qwen3.5-flash` 且為已選取

#### Scenario: 開啟深度研究時改顯示 deep_researcher 的模型
- **GIVEN** 模型資訊已載入，`chatbot` 為 `model-a`、`deep_researcher` 為 `model-b`
- **WHEN** 使用者在 Gun Chat 開啟深度研究開關
- **THEN** 選單 MUST 顯示 `model-b`，且展開後只有 `model-b` 一個選項
- **AND** 關閉開關後 MUST 回到顯示 `model-a`

#### Scenario: Gun Shop 顯示 shopping_assistant 的模型
- **GIVEN** 模型資訊已載入，`shopping_assistant` 的 model 為 `model-c`
- **WHEN** 使用者在 Gun Shop
- **THEN** 選單 MUST 顯示 `model-c`，且展開後只有一個選項

#### Scenario: 選取唯一選項不影響送出
- **GIVEN** 選單顯示 `model-b` 且使用者在 Gun Chat 開啟深度研究
- **WHEN** 使用者展開選單並選取 `model-b` 後送出訊息
- **THEN** request MUST NOT 含 `reasoning_model` 或任何模型 id
- **AND** request MUST 與未操作選單時相同

#### Scenario: 未知模型 id 原樣顯示
- **GIVEN** backend 回報 `deep_researcher` 的 model 為 frontend 從未見過的 `vendor-x-2027`
- **WHEN** 使用者開啟深度研究
- **THEN** 選單 MUST 以純文字原樣顯示 `vendor-x-2027`
- **AND** frontend MUST NOT 以任何本地清單驗證、替換或美化該值

#### Scenario: 載入中
- **GIVEN** 模型資訊請求尚未完成
- **WHEN** 輸入區顯示
- **THEN** 選單 MUST 為停用狀態並顯示載入中文字
- **AND** MUST NOT 顯示任何模型名稱
- **AND** 使用者 MUST 仍可送出訊息

#### Scenario: 讀取失敗
- **GIVEN** `/api/model-profile` 回傳非 2xx、網路錯誤、逾時或回應不合法
- **WHEN** 輸入區顯示
- **THEN** 選單 MUST 為停用狀態並顯示無法取得模型的文字
- **AND** MUST NOT 以任何本地模型名稱補值
- **AND** 使用者 MUST 仍可送出訊息，送出的 request MUST 與讀取成功時相同

#### Scenario: 單一 assistant 資料缺漏
- **GIVEN** 回應的 `schemaVersion` 為 `"1"`，但 `shopping_assistant` 缺少或 model 為空字串
- **WHEN** 使用者在 Gun Shop
- **THEN** 選單 MUST 顯示無法取得模型的停用狀態
- **AND** 使用者切到 Gun Chat 時，選單 MUST 仍正常顯示 `chatbot` 的模型

### Requirement: 模型資訊 MUST 只經 BFF 唯讀端點取得並安全降級
Frontend MUST 只透過 `GET /api/model-profile` 取得模型資訊，MUST 對回應執行 Runtime Validation（`schemaVersion` 為 `"1"`；model 為 trim 後非空、長度不超過 128、不含控制字元的字串），未知欄位與未知 assistant MUST 忽略。Frontend MUST 在工作區掛載時讀取一次，unmount 時取消請求，被取消的請求 MUST NOT 更新狀態。Frontend MUST NOT 重試、輪詢，或把結果保存到 `localStorage`、`sessionStorage`、cookie 或 URL。

#### Scenario: 掛載時讀取一次
- **GIVEN** 使用者從首頁進入 Gun Chat
- **WHEN** 工作區完成掛載
- **THEN** frontend MUST 對 `/api/model-profile` 送出一次 `GET`
- **AND** 切換深度研究開關 MUST NOT 再次請求

#### Scenario: 離開工作區時取消
- **GIVEN** 模型資訊請求進行中
- **WHEN** 使用者返回首頁使工作區 unmount
- **THEN** 該請求 MUST 被 abort
- **AND** 晚到的回應 MUST NOT 更新任何狀態或產生錯誤

#### Scenario: 不支援的 schemaVersion
- **GIVEN** 回應 `schemaVersion` 為 `"2"`
- **WHEN** frontend 解析回應
- **THEN** 模型資訊 MUST 視為無法取得

#### Scenario: 不直接呼叫 backend
- **WHEN** frontend 取得模型資訊
- **THEN** 請求 MUST 送往 BFF 的 `/api/model-profile`
- **AND** MUST NOT 經 `/api/langgraph/*` 或直接呼叫 backend `/internal/*`

