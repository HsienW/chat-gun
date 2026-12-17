## Why

深度研究的研究規劃、澄清、天氣修復與重試、最終回答等 research 用途步驟，目前使用 frontend 模型選單送來的 `reasoning_model`（預設 `qwen-plus`），覆蓋了 backend 設定的預設生成模型 `qwen3.5-flash`。原因是兩份已核准規格互相衝突：`frontend-model-selection` 要求深度研究送出所選模型，`generation-model-profile` 的解析優先序又讓「呼叫端指定」優先於 purpose 設定。

只移除 frontend 選單不足以解決問題：

- BFF 把 `reasoning_model` 當一般 run input 放行，任何 client 都能指定任意模型字串。
- `reasoning_model` 是 LangGraph State 欄位，每輪不會重設；已有 checkpoint 的 thread 會繼續沿用舊值 `qwen-plus`。
- 推論（未經 live 驗證）：Demo 模式下每次呼叫都以實際解析出的模型做價格驗證；若營運價格表只涵蓋 `qwen3.5-flash`，深度研究可能在研究規劃步驟就失敗。

選單目前只對深度研究有效，其他入口不送模型，等於是一個會誤導使用者的控制項。前一個 Change `fix-deep-research-vision-model` 已讓圖片辨識改用 vision 用途設定；本 Change 處理其餘 research 用途步驟。

## What Changes

- **frontend**：移除生成模型選擇控制項、所選模型狀態與 frontend 端的模型 id 清單和預設模型常數。深度研究 request MUST NOT 附帶 `reasoning_model`；`chatbot` 與 `shopping_assistant` 的 request 不變。不新增任何寫死的模型清單。
- **backend**：深度研究所有 research 用途的模型呼叫只由 research 用途設定解析（research 專屬設定 → chat 設定 → legacy 設定 → 預設生成模型 `qwen3.5-flash`），一律忽略 run input 與 checkpoint 中的 `reasoning_model`。State 欄位保留並標示為 deprecated，送入時不得拒絕 run。Gateway 解析優先序不變，其他呼叫端不受影響。
- **評估**：Opik experiment 不再以 `reasoning_model` 指定 agent 模型；執行前比對 `agentConfig.model` 與 research 用途解析結果，不一致時在呼叫任何模型前以設定錯誤停止。比較不同模型改為分別以不同 research 用途設定啟動的程序各執行一次 experiment。
- **bff**：無程式變更。既有帶 `reasoning_model` 的測試 fixture 保留，作為舊 client 不被拒絕的相容證據。

### Goals

- 深度研究生成模型只有 backend 設定一個來源。
- 舊 client、腳本注入與舊 checkpoint 都無法覆蓋設定模型，且不會因此失敗。
- 評估記錄的 agent 模型與實際執行模型一致。

### Non-Goals

- 不做 backend 下發可選模型清單（原方案 A），如需保留使用者選模型能力應另案處理。
- 不改 `generation-model-profile` 的 Gateway 解析優先序。
- 不改 BFF 的 run input guard 或 reserved config 規則。
- 不改圖片辨識的 vision 用途解析。
- 不依模型名稱判斷任何行為。
- 不改研究規劃、天氣規劃重試與最終回答的錯誤處理：這些步驟目前會把失敗（含逾時與取消）轉成降級結果，本 Change 原樣保留，取消傳遞另開後續 Change。
- 不新增 Opik experiment 層級的取消入口，不改單筆 item 的逾時與失敗處理。

## Capabilities

### New Capabilities

（無）

### Modified Capabilities

- `frontend-model-selection`：移除模型選項與預設模型 Requirement，新增「不提供生成模型選擇」，修改 Request Shape Compatibility 讓深度研究不再送 `reasoning_model`。
- `frontend-entry-navigation`：深度研究 request 不再附帶 `reasoning_model`；入口拆分契約 Requirement 明文排除此欄位。
- `frontend-chat`：圖片辨識活動的模型 id 只來自 backend，不再提及模型選單。
- `backend-model-runtime`：新增深度研究 research 用途步驟只使用設定模型的 Requirement。
- `opik-evaluation`：Experiment 可重現性中「不同 model 可比較」改為以不同設定分別執行，並新增 agent 模型與解析結果一致的檢查。

## Impact

- **受影響套件**：frontend、backend（含 Opik 評估）。BFF 無程式變更，僅執行既有驗證作為回歸。
- **受影響能力域**：模型選擇、入口導覽、Chat Timeline、模型 Runtime 解析、Opik 評估。
- **公開契約**：Graph ID、BFF Route、Runtime Event、錯誤碼、Terminal State 不變。run input schema 不變（`reasoning_model` 仍可送入但被忽略）。
- **相容性**：舊 frontend 或腳本送入 `reasoning_model` 不會失敗；舊 checkpoint 的值被忽略。
- **評估**：同一程序內以兩個不同 `agentConfig.model` 比較的 live smoke 需改為兩次程序各自設定 research 用途模型。

## Risks

- `qwen3.5-flash` 在研究規劃的 JSON 結構化輸出與長篇 synthesis 品質尚未 live 驗證。
- 失去 UI 選模型能力，這是刻意的取捨。
- Demo 價格驗證風險屬推論，本 Change 消除其觸發條件但未 live 驗證。

## Rollback

- 回退本 Change 的 frontend 與 backend commit 即可，無資料遷移。
- 只需更換深度研究模型時，設定 research 用途模型即可，不必回退。

## 規格疑問（交 review-plan 確認）

- `frontend-entry-navigation` 的「入口拆分 MUST 保留既有跨層契約」要求 request payload shape 與該 Change 前相同；本 Change 一併 MODIFIED 該 Requirement，明文排除深度研究的 `reasoning_model`。
- `opik-evaluation` 的「不同 model 可比較」原要求同一程序內以兩個 agent config 各執行一次；Master 已決定改為以不同設定分別執行。
- `backend-model-runtime` 的 Vision Model Routing 文字仍提及「frontend 模型選單」；語意（忽略 `reasoning_model`）仍成立，本 Change 不修改。
