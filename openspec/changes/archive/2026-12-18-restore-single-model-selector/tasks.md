## 1. backend：回答模型單一來源

- [x] 1.1 新增 assistant 回答模型請求模組（`chatbot` → chat + `CHAT_MODEL`；`deep_researcher` → research、不帶 model；`shopping_assistant` → chat + 既有 Gun Shop 模型設定），以及以既有 `enabledChatModels` 取主要 provider 結果的顯示用解析函式。表中不得出現任何模型名稱，不得重寫 purpose 解析。（assistant-model-profile：單一來源）
- [x] 1.2 `chatbot` 回答節點、深度研究研究規劃與最終回答、`shopping_assistant` 回答節點改為從 1.1 取得 purpose 與 model；其他參數不變。（assistant-model-profile：解析行為不變）
- [x] 1.3 新增確定性測試：以 fake provider 在多組環境設定下（全部未設定、chat 與 research 不同、`CHAT_MODEL` 有設定、`SHOPPING_ASSISTANT_MODEL` 有設定、fallback 啟用），斷言顯示用解析結果等於各 graph 回答節點送給主要 provider 的 model。既有模型相關測試不得刪除或放寬。（assistant-model-profile：顯示與實際呼叫一致、預設、chat 與 research 不同、只回主要 provider、解析行為不變）

驗證：`cd backend && npm run lint && npm run test && npm run build`

## 2. backend：內部端點

- [x] 2.1 operations HTTP app 新增 `GET /internal/model-profile`：成功 `200` + `no-store` + D2 Schema；解析例外或 model 不符約束回 `503 { code: "model_profile_unavailable" }`；其他 method 回 `405`。
- [x] 2.2 新增端點測試：成功、解析例外、model 不符約束（空字串、超長、含控制字元）、`POST` 回 405、body 不含 API key／base URL／環境變數名稱。（assistant-model-profile：backend 內部端點全部 Scenario）

驗證：`cd backend && npm run lint && npm run test && npm run build`；`git diff -- backend/langgraph.json` 無變更

## 3. bff：公開端點

- [x] 3.1 新增 `GET|HEAD /api/model-profile`：位於通用限流之後、`/api/langgraph` 之前；上游 URL 以 `langGraphApiUrl` 為基底，`redirect: "error"`，轉送 `x-request-id`，逾時 `min(3000ms, upstreamTimeoutMs)`（具名常數），瀏覽器斷線 abort 上游；Runtime Validation 後重建已知欄位回傳並設 `no-store`；錯誤依 D3 表映射。不新增環境變數，不經 run admission。
- [x] 3.2 新增 BFF 自動化測試：成功並丟棄未知欄位、逾時 504、上游 503／連線失敗／重新導向 502 `model_profile_unavailable`、非 JSON／錯誤 schemaVersion／缺 assistant／model 不合法 502 `model_profile_invalid`、瀏覽器斷線 abort 上游、HEAD 無 body、POST 405、超限 429 且未呼叫上游、demo 模式下不消耗 run 配額、錯誤 body 不含上游內容或內部 URL。（assistant-model-profile：BFF 公開端點全部 Scenario）

驗證：`cd bff && npm run build && npm run test`

## 4. frontend：資料取得

- [x] 4.1 新增 `model-profile` 模組：`fetchModelProfile` 與純函式 parser，回傳 `loading`／`ready`／`unavailable` Discriminated Union；個別 assistant 不合法時只排除該 assistant；未知欄位與 assistant 忽略。
- [x] 4.2 工作區掛載時讀取一次，unmount 時 abort，被取消的回應不更新狀態；不重試、不輪詢、不寫入任何持久儲存。
- [x] 4.3 新增測試：parser 各種合法與不合法輸入（含 schemaVersion `"2"`、空 model、超長、控制字元、未知欄位）、非 2xx 與網路錯誤為 `unavailable`、掛載只請求一次且切換深度研究開關不再請求、unmount 後晚到回應不更新狀態、請求路徑為 `/api/model-profile`。（frontend-model-selection：模型資訊 MUST 只經 BFF 唯讀端點取得並安全降級）

驗證：`cd frontend && npm run lint && npm run test && npm run build`

## 5. frontend：選單呈現

- [x] 5.1 `InputForm` 依 `targetAgentId` 推導顯示狀態並渲染模型選單：`ready` 可展開且只有一個已選取選項，選取為 no-op；`loading` 與無法取得時停用並顯示對應文字；Gun Chat（深度研究開或關）與 Gun Shop 都顯示；固定圖示，不依模型名稱選圖示或文字；過長截斷並以 `title` 顯示完整值。`SubmitHandler` 簽章不變。
- [x] 5.2 依 `ui-localization` 新增選單文字（zh-TW、en，並依既有流程產生 zh-CN），通過既有 resource 完整性與漂移檢查。
- [x] 5.3 新增或更新測試：三個 assistant 各顯示對應 model；切換深度研究開關時跟著改變；展開後恰好一個選項；選取後送出的 request 與未操作時相同且不含 `reasoning_model` 或任何模型 id；未知模型 id 原樣顯示；載入中與失敗時停用、不顯示模型名稱且仍可送出；單一 assistant 缺漏時只該入口顯示無法取得；錯誤後重新送出不含模型 id；取消行為不變。原本斷言「輸入區沒有模型選單」的測試改為斷言本 Change 的新行為，不得只刪除。（frontend-model-selection：輸入區 MUST 顯示唯讀的單一模型選單、Request Shape Compatibility；frontend-entry-navigation：新增模型資訊端點不影響 run request）

驗證：`cd frontend && npm run lint && npm run test && npm run build`

## 6. 回歸與證據

- [x] 6.1 確認 Git Diff 只含本 Change 範圍的 backend、bff、frontend 檔案；`backend/langgraph.json`、既有 BFF Route、run input schema、Runtime Event 與錯誤碼無變更。
- [ ] 6.2 （選做，需本機啟動 backend 與 BFF）手動開啟 Gun Chat 與 Gun Shop，截圖記錄選單顯示的 model 與 backend 實際設定一致；未執行時在 implementation_result 標為未驗證。不得為此呼叫付費模型。

驗證：`git diff --stat origin/master_next...HEAD`
