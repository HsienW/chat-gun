## Context

研究基準為 `origin/master_next`（`a79c43e`）。

- **backend 模型解析**：`llm-gateway` 依 provider 與 purpose 解析模型。Qwen provider 下，呼叫端有傳 `model` 就直接採用；否則 chat 用途讀 `QWEN_CHAT_MODEL`，research 用途讀 `QWEN_RESEARCH_MODEL` → `QWEN_CHAT_MODEL`，再退到 legacy 設定與預設 `qwen3.5-flash`。各 graph 傳入的模型請求不同：
  - `chatbot`：chat 用途，`model` 為 `CHAT_MODEL`（未設定為 `undefined`）。
  - `deep_researcher`：研究規劃與最終回答都是 research 用途，不傳 `model`（前一個 Change 已改為忽略 `reasoning_model`）；圖片辨識另用 vision 用途。
  - `shopping_assistant`：回答是 chat 用途、工具呼叫是 tool 用途，兩者 `model` 都是 `SHOPPING_ASSISTANT_MODEL`（未設定為 `undefined`）。
- **既有查詢方式**：`enabledChatModels([...])` 回傳每個啟用 provider（主要 provider 加上啟用時的 fallback）的解析結果；深度研究圖片辨識節點與 Opik 評估都以「取主要 provider 那一筆」的方式取得實際模型。
- **backend operations HTTP app**：掛在 LangGraph server 的 `http.app`，已有 `/internal/usage-ledger/metadata`，BFF 在 demo 模式以 `langGraphApiUrl` 為基底呼叫它。
- **bff**：`GET /api/application-profile` 只回 `{ schemaVersion: "1", profile }`，由 BFF 自身設定推導，不呼叫 backend。沒有任何回報模型的端點。
- **frontend**：`InputForm` 已收到 `targetAgentId`（由入口與深度研究開關集中推導）；模型選單、模型清單與預設模型常數已在前一個 Change 移除，request 不含 `reasoning_model`。

## Goals / Non-Goals

**Goals:**

- 輸入區顯示模型選單，恰好一個選項，內容是目前目標 assistant 的回答生成模型 id。
- 模型 id 只來自 backend 實際解析；顯示用解析與 graph 實際呼叫共用同一組模型請求描述。
- 選單純顯示：不改變 request、不改變 backend 行為。
- 載入中、讀取失敗、回應不合法時都有明確且不誤導的顯示，且不阻擋送出。

**Non-Goals:**

- 不提供使用者切換模型，不恢復 `reasoning_model`。
- 不改任何 purpose 的解析優先序，不改 graph 的模型呼叫結果。
- 不顯示輔助用途模型與 fallback 模型，不做模型名稱美化或依模型名稱選圖示。
- 不即時推送模型變更；不改 `/api/application-profile`。

## Decisions

### D1 單一來源：assistant 回答模型請求描述（backend）

新增一個 backend 模組，集中定義三個 assistant 的「回答生成模型請求」：

| assistant | purpose | 呼叫端 model |
| --- | --- | --- |
| `chatbot` | `chat` | `CHAT_MODEL`（trim 後空字串視為未設定） |
| `deep_researcher` | `research` | 不傳 |
| `shopping_assistant` | `chat` | 既有 `readShoppingAssistantModelSettings().model` |

- `chatbot` 回答節點、深度研究研究規劃與最終回答、`shopping_assistant` 回答節點建立模型時，MUST 從這個模組取得 purpose 與 `model`，不得各自再讀環境變數。既有的 temperature、thinking、responseFormat 等其他參數不變。
- 這張表是 assistant 與其回答用途的穩定 Domain 對應（assistant id 是 Graph ID，屬封閉 Protocol 常數），不是模型名稱對照表；表中不得出現任何模型名稱。
- 顯示用解析：對每一筆描述呼叫既有 `enabledChatModels([描述])`，取 `provider` 等於目前設定主要 provider 的那一筆的 `model`（與圖片辨識節點取 vision 模型的方式相同）。不得自行重寫 purpose 解析或讀取 `QWEN_*` 變數。
- 輔助用途（vision、tool、embedding、rerank）不在表內。

### D2 backend 內部端點

- operations HTTP app 新增 `GET /internal/model-profile`；其他 method 回 405。
- 成功回應 `200`，`cache-control: no-store`：

```json
{
  "schemaVersion": "1",
  "assistants": {
    "chatbot": { "model": "<model id>" },
    "deep_researcher": { "model": "<model id>" },
    "shopping_assistant": { "model": "<model id>" }
  }
}
```

- model id 約束（backend、BFF、frontend 三層一致）：字串，trim 後非空、長度 ≤ 128、不含控制字元。backend 解析出不符約束的值時不輸出該值。
- 每次請求即時解析（成本只有讀設定），不快取。
- 任何解析例外或約束不符：回 `503` `{ "code": "model_profile_unavailable" }`，不含例外訊息、環境變數名稱、provider URL 或憑證。
- 回應 MUST NOT 含 provider base URL、API key、環境變數名稱、fallback 設定或 provider 名稱（frontend 不需要，最小揭露）。

### D3 BFF 公開端點

- 新增 `GET /api/model-profile`；`HEAD` 回相同狀態碼不含 body；其他 method 回 `405`（與 `/api/application-profile` 相同形狀）。
- 路由位置：在 BFF 既有通用 request 限流之後、`/api/langgraph` passthrough 之前。超限時回既有 429 形狀；MUST NOT 經過 run admission，也 MUST NOT 消耗 demo 每日 run 配額。不需要 principal。
- 上游 URL 以既有 `langGraphApiUrl` 為基底組 `internal/model-profile`（與 `application-profile.ts` 組 usage metadata URL 的方式相同），`redirect: "error"`，轉送既有 `x-request-id`。不新增環境變數。
- 逾時：上游請求以 `min(3000ms, upstreamTimeoutMs)` 為上限（具名常數，與 readiness 檢查的上限一致）。
- 取消：瀏覽器在回應前斷線時，BFF MUST abort 上游請求且不再寫回應。
- Runtime Validation：解析 JSON，`schemaVersion` 必須為 `"1"`，三個 assistant 皆須存在且 model 符合 D2 約束。驗證通過後只重建已知欄位回傳（未知欄位丟棄），`cache-control: no-store`。
- 錯誤映射（沿用既有 `{ error: { source: "bff", stage, code, message } }` 形狀，`stage` 為 `model_profile`，附 requestId）：

| 情況 | HTTP | code |
| --- | --- | --- |
| 上游逾時 | 504 | `model_profile_timeout` |
| 網路錯誤、重新導向、上游非 2xx | 502 | `model_profile_unavailable` |
| 上游 2xx 但 JSON 或 Schema 不合法 | 502 | `model_profile_invalid` |

- 不記錄上游 body；log 只含 event、code 與 requestId。
- BFF 不快取（模型可能隨 backend 重新部署改變），也不解讀模型名稱。

### D4 frontend 資料取得

- 新增 `model-profile` 模組：`fetchModelProfile(fetchImpl, signal)` 呼叫 `/api/model-profile`（`GET`、`credentials: 'same-origin'`），以純函式 parser 做與 D2 相同的 Runtime Validation，回傳 Discriminated Union：

```ts
type ModelProfileState =
  | { status: 'loading' }
  | { status: 'ready'; models: Partial<Record<TargetAssistantId, string>> }
  | { status: 'unavailable' };
```

- 非 2xx、網路錯誤、JSON 錯誤、`schemaVersion` 不是 `"1"` → `unavailable`。個別 assistant 缺少或 model 不合法 → 該 assistant 不在 `models` 中（其他 assistant 仍可顯示）。未知 assistant key 與未知欄位忽略。
- 工作區掛載時讀取一次，`AbortController` 於 unmount 取消；被取消的請求不得更新狀態。Strict Mode 重複掛載只會產生被取消的重複 GET，不影響送出。
- 不重試、不輪詢；使用者重新載入頁面才會再讀。
- 不寫入 `localStorage`、`sessionStorage`、cookie 或 URL。

### D5 frontend 選單呈現與互動

- `InputForm` 依既有 `targetAgentId` 取得顯示狀態（純函式推導，不另存 state）：
  - `loading` → 停用的選單觸發器，顯示載入中文字。
  - `ready` 且有該 assistant 的 model → 可展開的選單，觸發器顯示 model id；展開後恰好一個選項（同一 model id）且為已選取。
  - 其他（`unavailable`，或 `ready` 但缺該 assistant）→ 停用的選單觸發器，顯示「無法取得模型」類文字。
- 選取唯一選項是 no-op：不改變任何 state、不送出任何請求、不影響 submit 參數。`SubmitHandler` 簽章不變，request 不含模型 id。
- 選單在 Gun Chat（深度研究開關開或關）與 Gun Shop 都顯示，切換深度研究開關時跟著改為對應 assistant 的 model。有歷史訊息與 run 進行中時都保持顯示。
- 視覺沿用前一版：`Cpu` 圖示加「Model」標籤，選項使用一個固定圖示；MUST NOT 依模型名稱選圖示、顏色或文字。model id 以純文字原樣顯示（React 預設跳脫），過長以 CSS 截斷並以 `title` 顯示完整值。
- 新增的「模型」「載入中」「無法取得模型」文字依 `ui-localization` 加入 zh-TW、en，並依既有流程產生 zh-CN。
- 讀取失敗不顯示錯誤 toast、不阻擋送出，也不影響既有錯誤顯示。

### 資料流

```text
Browser 工作區掛載
  → GET /api/model-profile（BFF：限流、逾時、取消、Schema 驗證、錯誤映射）
    → GET /internal/model-profile（backend operations app）
      → assistant 回答模型描述 → enabledChatModels → 主要 provider 的 model
  → frontend 依 targetAgentId 顯示單一選項

Browser 送出 run（不變，不含模型）→ BFF → graph 節點以同一描述 → Gateway → Provider
```

### 替代方案

- **擴充 `/api/application-profile`**：該端點只依 BFF 自身設定、不依賴 backend；加入模型會讓它在 backend 不可用時失敗，並改變既有封閉契約。否決。
- **frontend 經 `/api/langgraph/assistants/*` 讀 assistant config**：assistant config 不含環境變數解析後的模型，且會讓 frontend 依賴 LangGraph 內部結構。否決。
- **`VITE_*` 設定模型名稱**：成為第二個來源，必與 backend 漂移，違反禁止硬編碼規則。否決。
- **在 run event 中回報模型**：送出前看不到，且需改 Runtime Event 契約。否決。
- **停用、不可展開的單一選項**：無法滿足 Master「可以看到選單」的目標，只在載入中與失敗時使用。

## Risks / Trade-offs

- **fallback 接手時不一致**：選單語意是「主要 provider 的設定模型」；fallback 接手時實際模型不同。此為已知限制，不在本 Change 解決。
- **Gun Shop 只顯示回答模型**：tool 用途若設定成不同模型不會顯示。列入規格疑問。
- **重新部署後頁面不更新**：需重新載入頁面；端點與 BFF 都 `no-store`，重新載入即生效。
- **漂移防護依賴測試**：graph 節點必須改為讀同一描述；以「描述 → 端點輸出」與「描述 → fake provider 收到的 model」兩組測試共同鎖住。
- **既有問題（不在本 Change 範圍）**：BFF `/api/langgraph/*` passthrough 是否能觸及 backend `/internal/*` 未在本次確認。新端點只含非機密的模型 id，揭露風險低；建議另開 Change 檢查 passthrough 路徑白名單。
- **安全**：不新增 Tool、MCP、權限或憑證面；回應只含模型 id。
