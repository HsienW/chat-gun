## Context

研究基準為 `master_next`（a22b0a0）。

- **frontend**：輸入表單顯示生成模型選單（`qwen-plus`、`qwen-max`、`qwen-turbo`，預設 `qwen-plus`），選單對所有入口都顯示，但只有深度研究會把所選值以 `reasoning_model` 送出。模型清單與驗證集中在 frontend 的 models 型別與工具模組。
- **bff**：`reasoning_model` 被視為一般 run input 放行，不檢查也不改寫。
- **backend**：深度研究的 research JSON 模型建立（供研究規劃、澄清、天氣修復與重試節點）與最終回答節點，都把 `state.reasoning_model` 當成呼叫端指定模型傳給 Gateway。Gateway 收到非空的指定值就直接採用，依 `generation-model-profile` 優先序（呼叫端 → purpose 設定 → legacy → 預設）覆蓋 research 用途設定。圖片辨識已在前一個 Change 改為忽略此欄位。
- **State**：`reasoning_model` 是 LangGraph State 欄位，每輪不重設，舊 checkpoint 會沿用舊值。
- **評估**：Opik experiment 預設 runner 以 `reasoning_model: agentConfig.model` 指定模型；live smoke 在同一程序內以兩個不同 `agentConfig.model` 執行兩次 experiment 並斷言模型不同。

## Goals / Non-Goals

**Goals:**

- 深度研究 research 用途的生成模型只由 backend research 用途設定決定。
- 舊 client、腳本注入與舊 checkpoint 中的 `reasoning_model` 都被忽略且不造成失敗。
- 評估宣告的 agent 模型與實際執行模型一致，不一致時在呼叫模型前停止。

**Non-Goals:**

- 不做 backend 下發可選模型清單。
- 不改 Gateway 解析優先序，不改其他呼叫端（例如 Gun Shop、chatbot）的模型解析。
- 不改 BFF guard、reserved config 或任何 Route。
- 不改圖片辨識的 vision 用途解析。
- 不新增模型名稱判斷或模型對照表。

## Decisions

### frontend

- 移除輸入表單中的生成模型選擇控制項與所選模型狀態；移除 frontend 的模型 id 清單、預設模型常數與集中驗證模組，以及只服務它們的測試。
- 送出流程不再傳遞模型參數；深度研究 request 只展開既有 run config，不含 `reasoning_model`。`chatbot` 與 `shopping_assistant` request 不變。
- 圖片辨識 Timeline 只顯示 backend 回傳的模型 id；相關測試 fixture 中殘留的 `reasoning_model` 改為不依賴選單。
- 不新增任何寫死的模型清單或替代控制項。

### bff

- 無程式變更。`reasoning_model` 仍可作為 run input 放行，backend 負責忽略。
- 既有 guard 測試中帶 `reasoning_model` 的 fixture 保留，作為舊 client 不被拒絕的相容證據。
- 驗證：執行既有 build 與 guard 測試作為回歸。

### backend

- research JSON 模型建立與最終回答節點不再傳入呼叫端模型，改由 Gateway 既有 research 用途解析決定（research 專屬 → chat → legacy → 預設 `qwen3.5-flash`）。
- State 的 `reasoning_model` 欄位保留（含既有 reducer 與預設值），加 deprecated 註記，說明不再影響模型選擇。run input 帶入時不拒絕。
- 修復與重試路徑沿用同一解析，不得改用其他模型。
- 錯誤處理不在本 Change 範圍：研究規劃、天氣規劃重試與最終回答現有的 catch 會把呼叫失敗（含逾時與取消）轉成 fallback plan、`undefined` 或錯誤訊息 `AIMessage`。本 Change 只改模型解析來源，這些 catch 與降級路徑原樣保留，不新增或移除錯誤分類分支。
- 降級路徑若再次呼叫模型（例如研究規劃失敗後的天氣規劃重試），同樣走 research 用途解析，不得使用 `reasoning_model`。

### 評估

- 預設 runner 不再傳 `reasoning_model`；評估 graph input 型別移除該欄位。
- 執行 experiment 前，以 Gateway 已匯出的啟用模型查詢取得 research 用途解析結果（取目前設定 provider 的那一筆，與圖片辨識節點取 vision 模型的方式相同），與 `agentConfig.model` 比對；不一致時在呼叫任何模型前以設定錯誤停止，錯誤訊息不含憑證，且不發布 hosted experiment。比對只用字串相等，不依模型名稱分類。
- 檢查範圍與既有預設 provider 檢查相同：只在呼叫端未自行提供 agent 執行器時執行。既有測試注入假執行器並使用 `agent-a` 等模型值，不受影響。
- 既有錯誤處理不變：`runExperiment` 沒有呼叫端取消入口，只有單筆 item 逾時會中止該筆；逾時記為 TIMEOUT、其他失敗記為 FAILED，experiment 繼續處理後續 item。本 Change 不新增 experiment 層級取消。
- live smoke 改為：每次 experiment 在 research 用途設定為對應模型的程序中執行（例如分兩次以不同環境設定啟動），斷言同程序內模型不一致會在呼叫模型前停止。live smoke 仍須明確旗標才執行。

### 資料流

```text
Browser（不送模型）→ BFF（放行既有欄位）→ backend deep_researcher
  → research 用途呼叫 → Gateway purpose 解析（忽略 State.reasoning_model）→ Provider
```

### 替代方案

- **只改 frontend**：被舊 checkpoint 沿用與 client 注入兩個問題否決。
- **每輪重設 State 欄位**：仍允許每輪注入，且評估仍可經 run input 指定模型，未消除第二個來源。
- **可信任覆寫通道（graph config 保留欄位 + BFF reserved）**：保留同程序比較模型，但需改 BFF 並新增覆寫路徑；Master 選擇改評估規格，否決此方案。
- **backend 下發清單（方案 A）**：規模最大，另案處理。

## Risks / Trade-offs

- `qwen3.5-flash` 在研究規劃 JSON 結構化輸出與長篇 synthesis 上的品質未經 live 驗證；回滾方式為設定 research 用途模型。
- 失去 UI 選模型能力，為刻意取捨。
- 評估無法在同一程序內比較兩個模型，需分程序執行。
- 既有 backend 天氣測試大量以 `reasoning_model: "qwen-plus"` 作為 fixture，若有斷言請求模型等於該值，需改為斷言 research 用途解析結果；不得刪除或放寬其他斷言。
- Demo 價格驗證風險屬推論；本 Change 移除觸發條件但未 live 驗證。
- 安全：本 Change 不新增 Tool、MCP 或權限面；移除 client 可控的模型覆寫，縮小攻擊面。
- 已知限制（後續 Change）：研究規劃、天氣規劃重試與最終回答在 run 被取消時仍會產生降級結果，不像圖片辨識節點那樣向上傳遞取消。這是本 Change 前就存在的行為，既有規格也未要求；Master 決定另開後續 Change 定義這些節點的取消與逾時語意。
