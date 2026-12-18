# assistant-model-profile Specification

## Purpose
統一 chatbot、deep_researcher 與 shopping_assistant 的回答模型請求，讓前端透過 BFF 取得主要 provider 的回答模型 ID。查詢僅供顯示，不提供模型切換，也不公開憑證或供應商設定。

## Requirements
### Requirement: assistant 回答模型 MUST 有單一來源
Backend MUST 以單一模組定義 `chatbot`、`deep_researcher`、`shopping_assistant` 的回答生成模型請求（purpose 與呼叫端 model）：`chatbot` 為 chat 用途並帶 `CHAT_MODEL`，`deep_researcher` 為 research 用途且不帶 model，`shopping_assistant` 為 chat 用途並帶既有 Gun Shop 模型設定。這些 graph 的回答節點與 `GET /internal/model-profile` MUST 都從此模組取得模型請求，MUST NOT 各自讀取模型環境變數。顯示用解析 MUST 透過既有 Gateway 啟用模型查詢取主要 provider 的結果，MUST NOT 自行重寫 purpose 解析或依模型名稱分支。

#### Scenario: 顯示與實際呼叫一致
- **GIVEN** 以 fake provider 執行，`CHAT_MODEL`、`QWEN_CHAT_MODEL`、`QWEN_RESEARCH_MODEL`、`SHOPPING_ASSISTANT_MODEL` 以多種組合設定或不設定
- **WHEN** 分別取得端點回報的模型，並執行三個 graph 的回答節點
- **THEN** 每個 assistant 回報的 model MUST 等於該 graph 回答節點送給主要 provider 的 model

#### Scenario: 全部未設定時使用預設生成模型
- **GIVEN** provider 為 Qwen，所有模型相關設定都未設定
- **WHEN** 取得三個 assistant 的回答模型
- **THEN** 三者 MUST 都等於既有預設生成模型

#### Scenario: chat 與 research 設定不同
- **GIVEN** `QWEN_CHAT_MODEL` 為 `model-a`、`QWEN_RESEARCH_MODEL` 為 `model-b`，`CHAT_MODEL` 未設定
- **WHEN** 取得回答模型
- **THEN** `chatbot` MUST 為 `model-a`，`deep_researcher` MUST 為 `model-b`

#### Scenario: 啟用 fallback provider 時只回主要 provider
- **GIVEN** fallback 已啟用且 fallback provider 解析出不同模型
- **WHEN** 取得回答模型
- **THEN** 每個 assistant MUST 只回主要 provider 的 model

#### Scenario: 解析行為不變
- **GIVEN** 本 Change 前後相同的設定
- **WHEN** 執行三個 graph 的回答節點
- **THEN** 送給 provider 的 model 與其他參數 MUST 與本 Change 前相同

### Requirement: backend MUST 提供唯讀的內部模型資訊端點
Backend operations HTTP app MUST 提供 `GET /internal/model-profile`，成功時回 `200`、`cache-control: no-store` 與 `{ schemaVersion: "1", assistants: { chatbot: { model }, deep_researcher: { model }, shopping_assistant: { model } } }`。model MUST 為 trim 後非空、長度不超過 128、不含控制字元的字串。回應 MUST NOT 含 provider base URL、API key、環境變數名稱、provider 名稱或 fallback 設定。

#### Scenario: 成功回應
- **WHEN** 以 `GET` 呼叫 `/internal/model-profile`
- **THEN** 回應 MUST 為 `200` 且 body 符合上述 Schema
- **AND** `cache-control` MUST 為 `no-store`

#### Scenario: 解析失敗
- **GIVEN** 回答模型解析拋出例外，或解析出的 model 不符約束
- **WHEN** 呼叫 `/internal/model-profile`
- **THEN** 回應 MUST 為 `503` 且 body 為 `{ "code": "model_profile_unavailable" }`
- **AND** 回應 MUST NOT 含例外訊息、環境變數名稱、URL 或憑證

#### Scenario: 不支援的 method
- **WHEN** 以 `POST` 呼叫 `/internal/model-profile`
- **THEN** 回應 MUST 為 `405`

#### Scenario: 不洩漏設定
- **GIVEN** `QWEN_API_KEY` 與 `QWEN_BASE_URL` 已設定
- **WHEN** 呼叫 `/internal/model-profile`
- **THEN** 回應 body MUST NOT 含 API key、base URL 或任何環境變數名稱

### Requirement: BFF MUST 提供唯讀的公開模型資訊端點
BFF MUST 提供 `GET /api/model-profile`：向 backend `internal/model-profile`（以既有 `langGraphApiUrl` 為基底，`redirect: "error"`，轉送 `x-request-id`）取得資料，逾時上限為 `min(3000ms, upstreamTimeoutMs)`，瀏覽器斷線時 MUST abort 上游請求。BFF MUST 以與 backend 相同的 Schema 做 Runtime Validation，只回傳重建後的已知欄位並設 `cache-control: no-store`。此端點 MUST 經過既有通用 request 限流，MUST NOT 經過 run admission 或消耗 demo run 配額，MUST NOT 需要 principal，MUST NOT 新增環境變數，MUST NOT 依模型名稱做任何處理。錯誤 MUST 以既有 `{ error: { source: "bff", stage: "model_profile", code, message } }` 形狀回應並附 requestId。

#### Scenario: 成功轉送
- **GIVEN** backend 回傳合法 `200` 且含未知欄位 `extra`
- **WHEN** 瀏覽器呼叫 `GET /api/model-profile`
- **THEN** BFF MUST 回 `200`、`cache-control: no-store`
- **AND** body MUST 只含 `schemaVersion` 與三個 assistant 的 `model`，MUST NOT 含 `extra`

#### Scenario: 上游逾時
- **GIVEN** backend 超過逾時上限仍未回應
- **WHEN** 瀏覽器呼叫 `GET /api/model-profile`
- **THEN** BFF MUST abort 上游請求並回 `504`，code 為 `model_profile_timeout`

#### Scenario: 上游失敗
- **GIVEN** backend 回 `503`、連線失敗或回應重新導向
- **WHEN** 瀏覽器呼叫 `GET /api/model-profile`
- **THEN** BFF MUST 回 `502`，code 為 `model_profile_unavailable`
- **AND** MUST NOT 回傳上游 body、Stack Trace 或內部 URL

#### Scenario: 上游回應不合法
- **GIVEN** backend 回 `200` 但 body 不是 JSON、`schemaVersion` 不是 `"1"`、缺少任一 assistant，或 model 不符約束
- **WHEN** 瀏覽器呼叫 `GET /api/model-profile`
- **THEN** BFF MUST 回 `502`，code 為 `model_profile_invalid`

#### Scenario: 瀏覽器斷線
- **GIVEN** 上游請求進行中
- **WHEN** 瀏覽器關閉連線
- **THEN** BFF MUST abort 上游請求且不再寫入回應

#### Scenario: method 與 HEAD
- **WHEN** 以 `HEAD` 呼叫
- **THEN** BFF MUST 回與 `GET` 相同的狀態碼且不含 body
- **AND** 以 `POST` 呼叫時 MUST 回 `405`

#### Scenario: 限流
- **GIVEN** 該 client 已超過 BFF 通用 request 限流
- **WHEN** 呼叫 `GET /api/model-profile`
- **THEN** BFF MUST 回既有 `429` 形狀且 MUST NOT 呼叫 backend
- **AND** 此請求 MUST NOT 消耗 demo 每日 run 配額

