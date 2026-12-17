## MODIFIED Requirements

### Requirement: BFF MUST propagate downstream disconnect to upstream

BFF MUST detect client disconnect during request body reading and upstream response streaming, then release resources and abort upstream work. A request body that exceeds the configured size limit MUST NOT by itself be treated as a client disconnect.

#### Scenario: Client disconnects while request body is being read

- **GIVEN** the request body has not exceeded `BFF_MAX_BODY_BYTES`
- **WHEN** the request emits `close` before the incoming message is complete
- **THEN** BFF MUST classify the request as `client_disconnected`
- **AND** BFF MUST NOT proxy a partial request body upstream

#### Scenario: Client disconnects while upstream stream is being proxied

- **WHEN** the response emits `close` before normal stream completion
- **THEN** BFF MUST abort the upstream stream with abort reason code `client_disconnected`
- **AND** BFF MUST stop writing chunks to the downstream response

#### Scenario: Frontend deliberate cancel uses existing stream stop path

- **WHEN** frontend calls the existing stream stop behavior and BFF observes only a closed downstream connection
- **THEN** BFF MUST classify the transport event as `client_disconnected`
- **AND** BFF MUST NOT emit `client_cancelled` unless a future explicit cancel API exists

#### Scenario: Incomplete body caused only by the size limit

- **GIVEN** BFF stopped reading the body because the accumulated size exceeded `BFF_MAX_BODY_BYTES`
- **AND** no `close` event from the client was observed before that point
- **WHEN** BFF classifies the failure
- **THEN** BFF MUST NOT classify it as `client_disconnected`
- **AND** BFF MUST NOT record HTTP status 499 for that request

## ADDED Requirements

### Requirement: BFF MUST reject oversized request bodies with 413

當 request body 超過 `BFF_MAX_BODY_BYTES` 時，BFF MUST 在不轉送任何內容至 upstream 的情況下，以 HTTP `413` 與結構化錯誤回應結束該請求，且 client MUST 能收到這個回應。

#### Scenario: LangGraph proxy request body exceeds the limit

- **GIVEN** `BFF_MAX_BODY_BYTES` 設為 N
- **WHEN** client 對 `/api/langgraph/*` 送出大於 N bytes 的 POST body
- **THEN** BFF MUST 回應 HTTP `413`
- **AND** 回應 body MUST 是 JSON 物件 `{ "error": { "code": "PAYLOAD_TOO_LARGE", "message": <safe message> } }`，可另含 `source`、`stage`、`requestId` 等既有 envelope 欄位
- **AND** 回應 MUST 帶有同一個 `x-request-id`
- **AND** BFF MUST NOT 對 LangGraph upstream 發出任何請求
- **AND** 結構化 log MUST 記錄 status `413` 與可區分超量的錯誤碼，不得記錄為 `client_disconnected`

#### Scenario: Body within the limit is unaffected

- **WHEN** client 送出不超過 N bytes 的 body
- **THEN** BFF MUST 照常讀取並轉送，行為與本次變更前相同

#### Scenario: Client receives the 413 before the connection ends

- **WHEN** BFF 因超量停止讀取並回應 413
- **THEN** client MUST 在連線結束前收到完整的 413 status line、headers 與 body
- **AND** BFF MUST 在回應中表明連線將關閉（例如 `Connection: close`），或在丟棄剩餘 body 後才結束連線
- **AND** BFF MUST NOT 讓請求停在無回應狀態

#### Scenario: Client disconnects after exceeding the limit

- **GIVEN** body 已超過上限且 BFF 已決定回應 413
- **WHEN** client 在 BFF 寫出回應前關閉連線
- **THEN** BFF MUST 安全結束、不得拋出未處理例外
- **AND** BFF MUST NOT 對 upstream 發出任何請求

#### Scenario: Anonymous migration request body exceeds the limit

- **WHEN** client 對 `/api/identity/anonymous-migrate` 送出超過上限的 body
- **THEN** BFF MUST 回應 HTTP `413` 與 code `PAYLOAD_TOO_LARGE`
- **AND** BFF MUST NOT 回應 `503 IDENTITY_MIGRATION_UNAVAILABLE`

### Requirement: Deployment default body limit MUST accommodate the image upload limits

各部署預設的 `BFF_MAX_BODY_BYTES` MUST 足以容納 Frontend 與 BFF 圖片上限所允許的最大合法圖片請求，三層限制 MUST 由單一文件來源說明。

#### Scenario: Docker Compose default

- **GIVEN** 啟動 Docker Compose 時未設定 `BFF_MAX_BODY_BYTES`
- **WHEN** BFF 容器啟動
- **THEN** 生效的 `BFF_MAX_BODY_BYTES` MUST 等於 BFF 程式預設值與 `bff/.env.example` 的值
- **AND** 該值 MUST 不小於 `BFF_IMAGE_UPLOAD_MAX_FILES × ceil(BFF_IMAGE_UPLOAD_MAX_BYTES × 4 / 3)` 加上 1 MiB 的 JSON overhead 預留

#### Scenario: Operator overrides the limit

- **WHEN** 部署者明確設定 `BFF_MAX_BODY_BYTES`
- **THEN** BFF MUST 使用該值
- **AND** 超過該值的請求 MUST 依「BFF MUST reject oversized request bodies with 413」回應
