## Why

前一個 Change `remove-deep-research-model-selector`（已歸檔 `2026-12-17`）為了讓深度研究模型只由 backend 設定決定，把輸入區的生成模型選單整個移除。Master 現在要求輸入區要看得到模型選單，但選單中只能有一個模型，也就是目前後端實際使用的那個模型，讓使用者知道回答由哪個模型產生。

目前沒有任何管道讓 frontend 知道後端實際使用的模型：

- backend 的模型由 Gateway 依 purpose 設定解析（例如 chat 用途是 `CHAT_MODEL` → `QWEN_CHAT_MODEL` → legacy → 預設 `qwen3.5-flash`；research 用途是 `QWEN_RESEARCH_MODEL` → `QWEN_CHAT_MODEL` → legacy → 預設），不同 assistant 與用途可以解析出不同模型。
- BFF 既有的 `GET /api/application-profile` 只回報 `demo`／`full`，不含模型資訊。
- frontend 已不持有模型清單或預設模型常數，`frontend-model-selection` 也禁止再寫死。

若在 frontend 寫回固定的模型名稱（例如截圖中的「Qwen Plus」），會與後端實際設定不一致，並違反 `AGENTS.md` §6 與 `CLAUDE.md` §9 對模型白名單的禁止。

## What Changes

- **backend**：新增單一來源的「assistant 回答模型」解析，對 `chatbot`、`deep_researcher`、`shopping_assistant` 各回報一個主要 provider 的回答生成模型 id；graph 節點與此解析使用同一組模型請求描述，避免顯示與實際呼叫漂移。operations HTTP app 新增唯讀端點 `GET /internal/model-profile`，只回模型 id，不含 provider URL、憑證或環境變數名稱。
- **bff**：新增唯讀公開端點 `GET /api/model-profile`，向 backend 內部端點取得資料，執行 Runtime Validation、逾時、client 斷線取消與結構化錯誤映射，回應 `cache-control: no-store`。不新增環境變數。
- **frontend**：輸入區恢復「Model」選單。選單依目前目標 assistant（由入口與深度研究開關推導）顯示 BFF 回報的單一模型 id，展開後只有這一個選項且為已選取；選取不改變任何狀態，request 仍 MUST NOT 帶 `reasoning_model` 或任何模型 id。載入中與讀取失敗時顯示對應狀態，不以任何本地模型名稱補值。
- `chatbot`、`deep_researcher`、`shopping_assistant` 的 run request shape、backend 模型解析行為、Graph ID、既有 BFF Route、Runtime Event、錯誤碼與 Terminal State 都不變。

### Goals

- 使用者在 Gun Chat（含深度研究開關開啟時）與 Gun Shop 的輸入區都看得到模型選單，且選單恰好一個選項。
- 選單顯示的模型與該次送出目標 assistant 的回答生成模型一致，來源只有 backend 設定。
- 讀取失敗不影響送出。

### Non-Goals

- 不恢復使用者選擇模型的能力，不恢復送出 `reasoning_model`，不改 backend 任何 purpose 的解析優先序。
- 不顯示輔助用途模型（vision、tool、embedding、rerank）；圖片辨識模型仍由既有 Timeline 顯示。
- 不顯示 fallback provider 的模型；fallback 實際接手時選單不會即時反映（見 Risks）。
- 不做模型名稱美化（例如把 `qwen3.5-flash` 顯示成「Qwen 3.5 Flash」），因為那需要模型對照表。
- 不處理 BFF `/api/langgraph/*` passthrough 是否能觸及 backend `/internal/*` 的既有問題，另列後續建議。

## Capabilities

### New Capabilities

- `assistant-model-profile`：backend 單一來源的 assistant 回答模型解析、backend 內部唯讀端點與 BFF 公開唯讀端點的契約。

### Modified Capabilities

- `frontend-model-selection`：移除「Frontend MUST NOT 提供生成模型選擇」，新增唯讀單一模型選單與其資料來源、載入、失敗語意；修改 Request Shape Compatibility，明文規定選單存在時 request 仍不含模型 id。
- `frontend-entry-navigation`：修改「入口拆分 MUST 保留既有跨層契約」，明文允許本 Change 新增的唯讀 `GET /api/model-profile`，其餘既有 Route 與 request shape 不變。

`frontend-chat` 無 delta：其中唯一與模型相關的 Requirement（圖片辨識活動顯示 backend 回傳模型）不提及選單，語意不受影響。`backend-model-runtime` 與 `generation-model-profile` 無 delta：本 Change 不改任何 purpose 的解析行為，只讀取既有解析結果。

## Impact

- **受影響套件**：backend、bff、frontend。
- **公開契約**：新增 `GET /api/model-profile`（BFF）與 `GET /internal/model-profile`（backend operations HTTP app）。既有 Route、run input schema、Graph ID、Runtime Event、錯誤碼與 Terminal State 不變。
- **相容性**：純新增。舊 frontend 不呼叫新端點，不受影響；新 frontend 遇到舊 BFF（404）時選單顯示無法取得，送出不受影響。
- **安全**：回應只含模型 id；不含 provider base URL、API key、環境變數名稱或 fallback 設定。端點唯讀、不需新增權限。
- **i18n**：新增的選單狀態文字需依 `ui-localization` 補齊三種語言。

## Risks

- **顯示與實際呼叫漂移**：若顯示解析與 graph 節點各自讀設定，會出現顯示 A、實際呼叫 B。Design 要求兩者共用同一組模型請求描述，並以測試比對。
- **fallback 接手**：主要 provider 失敗而 fallback 接手時，實際模型與選單不同。選單語意定義為「主要設定模型」，在 design 中寫明；不即時反映。
- **Gun Shop 多用途**：`shopping_assistant` 的 tool 用途可能與回答用途解析出不同模型；選單只顯示回答（chat 用途）模型。此取捨列入規格疑問。
- **設定變更需重新載入**：frontend 每次進入工作區只讀一次；backend 重新部署改了模型後，已開啟的頁面要重新載入才會更新。

## Rollback

- 回退 frontend commit 即回到無選單狀態；BFF 與 backend 新端點是純新增，可保留或一併回退，無資料遷移。
- 回退順序建議 frontend → bff → backend；反向部署時新 frontend 遇到舊 BFF 只會顯示無法取得。

## 規格疑問（交 review-plan 確認）

1. **Gun Shop 是否顯示選單**：前一版選單在所有入口顯示；Master 截圖是 Gun Chat。本計畫在 Gun Chat 與 Gun Shop 都顯示，Gun Shop 顯示 `shopping_assistant` 回答用途（chat purpose，含 `SHOPPING_ASSISTANT_MODEL`）的模型，不顯示 tool 用途模型。
2. **新 BFF 端點是否計入通用 request 限流**：本計畫要求計入 BFF 既有通用 request 限流、不消耗 run admission 配額；`/api/application-profile` 目前不計入限流，兩者處理不同是因為新端點會呼叫 backend。
3. **單一選項時的互動**：本計畫選擇「可展開、只有一項且已選取」，讓 Master 要的「看得到選單」成立；載入中與失敗時才停用。
