# bff-stream-proxy Specification

## Purpose
TBD - created by archiving change bff-stream-cancellation-error-contract. Update Purpose after archive.
## Requirements
### Requirement: BFF stream proxy MUST use Node 22 AbortSignal reason for transport aborts

BFF MUST target Node 22 and use structured abort reasons when aborting upstream LangGraph requests.

#### Scenario: BFF timeout aborts upstream

- **WHEN** upstream LangGraph request exceeds `BFF_UPSTREAM_TIMEOUT_MS`
- **THEN** BFF MUST abort the upstream request with an abort reason whose code is `bff_timeout`
- **AND** public error classification MUST use that structured reason rather than error message text

#### Scenario: Runtime baseline is enforced

- **WHEN** BFF package metadata is evaluated
- **THEN** it MUST declare Node runtime support compatible with Node 22 or newer
- **AND** implementation MAY rely on `AbortSignal.reason`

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

### Requirement: BFF stream errors MUST have terminal behavior after headers are sent

BFF MUST avoid pretending a partially streamed response can be replaced by JSON after headers or chunks have already been sent.

#### Scenario: Stream error occurs before headers are sent

- **WHEN** upstream fetch or stream setup fails before response headers are sent
- **THEN** BFF MUST return an HTTP error response with a structured `ErrorEnvelope`
- **AND** the envelope MUST contain a stable code and safe message

#### Scenario: Stream error occurs after SSE headers are sent

- **WHEN** a stream error occurs after headers are sent and the downstream response is SSE-compatible
- **THEN** BFF MUST send a trailing `event: error` frame when the response remains writable
- **AND** the frame data MUST contain a safe `ErrorEnvelope` with `source: "bff"` and `stage: "langgraph_stream_proxy"`

#### Scenario: Stream error occurs after non-SSE headers are sent

- **WHEN** a stream error occurs after headers are sent and the downstream response is not SSE-compatible
- **THEN** BFF MUST NOT inject JSON into the existing response body
- **AND** BFF MUST terminate the response safely and write structured audit information

### Requirement: BFF error code classification MUST be structured

BFF MUST classify public error codes from structured abort reason and Node/Undici cause metadata, not from broad natural-language message regex.

#### Scenario: AbortSignal reason contains a code

- **WHEN** an upstream request fails due to an AbortSignal with a structured reason code
- **THEN** BFF MUST use that reason code as the primary classification source

#### Scenario: Network error has a structured cause code

- **WHEN** upstream fetch fails with a cause code such as `ECONNREFUSED`, `ENOTFOUND`, or `ECONNRESET`
- **THEN** BFF MUST map it to a stable network-related error code
- **AND** BFF MUST preserve safe cause metadata for diagnostics

#### Scenario: Error message contains timeout-like text

- **WHEN** an unknown error message contains words such as `fetch failed`, `connect`, `network`, or `timeout`
- **THEN** BFF MUST NOT use those words as the primary public code classification
- **AND** BFF MAY record them only as an internal telemetry hint

### Requirement: BFF stream proxy MUST avoid new environment variables for this change

BFF MUST use existing timeout configuration for upstream fetch and stream lifetime.

#### Scenario: Upstream stream lifetime is configured

- **WHEN** BFF needs to bound upstream fetch or stream duration
- **THEN** it MUST use existing `BFF_UPSTREAM_TIMEOUT_MS`
- **AND** it MUST NOT introduce a new stream timeout environment variable in this Change

### Requirement: BFF MUST disable intermediary buffering for SSE passthrough

當上游回應為 SSE 串流時，BFF MUST 明確宣告中介層不得緩衝或轉換串流內容，且 BFF 自身 MUST NOT 以壓縮或聚合延後轉送。

#### Scenario: 上游為 SSE 串流

- GIVEN 上游回應媒體型別為 SSE 串流
- WHEN BFF 開始轉送
- THEN 下游回應 MUST 宣告停用代理緩衝（`X-Accel-Buffering: no`）
- AND MUST 宣告 `Cache-Control: no-cache, no-transform`

#### Scenario: 首框在上游暫停時已轉送

- GIVEN 上游送出第一框後暫停
- WHEN 下游讀取
- THEN 下游 MUST 已收到第一框
- AND MUST NOT 等待上游後續資料才轉送

#### Scenario: 非 SSE 回應不受影響

- GIVEN 上游回應不是 SSE 串流
- WHEN BFF 轉送
- THEN 既有 header 行為 MUST 不變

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

