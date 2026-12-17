## 1. 固化失敗案例

- [x] 1.1 新增 backend 確定性測試：以 fake provider 執行深度研究，run input `reasoning_model` 為 `qwen-plus`，research 專屬、chat 與 legacy 設定都未設定，斷言研究規劃與最終回答的請求模型皆為 `qwen3.5-flash`。修正前此測試 MUST 失敗，並在 implementation_result 記錄失敗輸出。（backend-model-runtime：未設定時使用預設生成模型）
- [x] 1.2 新增 backend 確定性測試：checkpoint 中 `reasoning_model` 為 `qwen-plus`，同一 thread 新一輪未帶該欄位，斷言請求模型等於 research 用途解析結果。修正前 MUST 失敗。（backend-model-runtime：舊 checkpoint 的值被忽略）

驗證：`cd backend && npx vitest run <新增測試檔>`（修正前失敗、修正後通過）

## 2. backend 深度研究模型解析

- [x] 2.1 research JSON 模型建立（研究規劃、澄清、天氣修復與重試）與最終回答節點不再傳入 `state.reasoning_model`，改由 Gateway research 用途解析；不得新增模型對照表或模型名稱判斷。
- [x] 2.2 State `reasoning_model` 欄位保留並加 deprecated 註記；run input 帶入任意字串時 run 不失敗。
- [x] 2.3 補齊測試：research 專屬設定優先、client 注入任意字串被忽略、結構化輸出修復與重試不改用其他模型；研究規劃與最終回答呼叫失敗時，降級結果與修改前相同，且降級路徑中的再次呼叫使用 research 用途解析結果。不得修改這些步驟的錯誤處理或新增錯誤分類分支；逾時與取消的既有行為以既有測試回歸確認。
- [x] 2.4 更新既有天氣與相關測試中依賴 `reasoning_model` 決定請求模型的斷言，改為斷言 research 用途解析結果；不得刪除或放寬其他斷言。

驗證：`cd backend && npm run lint && npm run test && npm run build`

## 3. 評估

- [x] 3.1 Opik 預設 runner 不再傳 `reasoning_model`，graph input 型別相應調整。
- [x] 3.2 以預設深度研究 agent 執行時（與既有預設 provider 檢查同範圍），experiment 執行前比對 `agentConfig.model` 與 research 用途解析結果；不一致時在呼叫任何模型前以設定錯誤停止，錯誤不含憑證，且不發布 hosted experiment。新增確定性測試涵蓋：一致、不一致、自行提供 agent 執行器時不檢查；單筆逾時記為 TIMEOUT、失敗（含中止）記為 FAILED 且繼續後續 item 的既有行為以測試回歸確認。不得新增 experiment 層級取消入口。
- [x] 3.3 調整 live smoke：不同模型比較改為分程序、各自設定 research 用途模型；同程序內模型不一致須在呼叫模型前停止。live smoke 仍須明確旗標才執行；未執行時在 implementation_result 標為未驗證。

驗證：`cd backend && npm run lint && npm run test && npm run build`

## 4. frontend

- [x] 4.1 移除生成模型選擇控制項、所選模型狀態、模型 id 清單、預設模型常數與集中驗證模組，以及只服務它們的測試；不得新增寫死的模型清單。
- [x] 4.2 深度研究 request MUST NOT 含 `reasoning_model`；`chatbot` 與 `shopping_assistant` request 不變；取消行為不變。更新入口測試的 request 斷言。
- [x] 4.3 新增測試：輸入區在 Gun Chat 與 Gun Shop 都沒有模型選擇控制項；錯誤後重新送出的 request 也不含模型 id。
- [x] 4.4 圖片辨識 Timeline 測試改為不依賴選單，斷言顯示 backend 回傳的模型 id（例如 `qwen-vl-plus`）。

驗證：`cd frontend && npm run lint && npm run test && npm run build`

## 5. 回歸

- [x] 5.1 BFF 無程式變更；執行既有驗證，確認帶 `reasoning_model` 的 guard fixture 仍通過。

驗證：`cd bff && npm run build && npm run test`

- [ ] 5.2 （選做，需明確 live 旗標）深度研究 live smoke，記錄研究規劃與最終回答的實際模型 id；未執行時標為未驗證。
- [x] 5.3 確認 Git Diff 只包含本 Change 範圍的 frontend 與 backend 檔案，`bff/` 與 `backend/langgraph.json` 無變更。

驗證：`git diff --stat <base>...HEAD`
