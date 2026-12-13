## 0. 前置確認

- [x] 0.1 確認 proposal「已決議」四項與 CurrentState／Handoff 一致；不一致就停止並交回 CCR。確認 `git status --porcelain -- backend/src/agents/shopping-assistant backend/src/evaluation/commerce evaluation-py/src` 為空，不得在未 commit 的他人變更上施工。

## 1. turn evidence 記錄實際引用（backend）

- [x] 1.1 `ShoppingTurnEvidence` 新增 optional `citedCitationIds`；policy 節點在驗證通過時寫入去重後的 cited 集合，其他結束狀態寫入空陣列；product 節點依卡片呈現順序寫入 citationId，無卡片時寫入空陣列（design D-1）。回覆、事件與 audit payload 不變。對應 Requirement：turn evidence MUST 記錄本輪實際引用。補測試：驗證通過只記 cited 子集、驗證失敗為空、合成失敗為空、取消時不寫入且錯誤照常傳遞、商品卡片順序、舊 checkpoint（無此欄位）讀取並續跑。驗證：`cd backend && npm run lint && npm run test && npm run build`。

## 2. chain 計分與摘要（backend）

- [x] 2.1 observation 讀取 `citedCitationIds`（缺少時省略）；`scoreAnswer` 依預期意圖分支計算 policy `citationAccuracy`、product `productHit`／`productReciprocalRank`、診斷 `evidencePrecision`，缺少實際引用時標記無法計分（design D-2）。對應 Requirement：鏈路評測的引用準確率 MUST 以實際引用計算；鏈路評測 MUST 以檢索指標衡量商品回答；evidence precision MUST 是具名的診斷指標。補測試：只引用相關來源為 1、引用無關來源 0.5、引用不在本輪 evidence 計錯、缺少實際引用不計 0 且 correct 為 false、相關商品排第二 RR 0.5、無相關商品 0、檢索失敗不產生指標、evidencePrecision 不影響 passed。驗證同 1.1。
- [x] 2.2 摘要新增 `evidencePrecision`、`productHitRate`、`productReciprocalRank` 與計算輪數；run 檔加入 `metricDefinitionVersion: "chain-metric-v2"`；報表標明定義版本與輪數（design D-2、D-3）。對應 Requirement：鏈路評測 MUST 記錄實際引用與指標定義版本。補測試：摘要可由逐輪資料重算、報表含版本、既有結果目錄存在時拒絕覆寫。驗證同 1.1。

## 3. Python 分析（evaluation-py）

- [x] 3.1 chain 資料模型加入 optional 新欄位；`metricDefinitionVersion` 以封閉集合驗證，未知值為輸入錯誤；parity 依版本選擇重算邏輯（design D-4）。對應 Requirement：chain-eval 摘要重算 MUST 依指標定義版本。補測試：全部已錄 v1 chain run parity 不變、v2 fixture 一致、未知版本失敗並指出欄位路徑、v2 缺少逐輪實際引用時不計入。驗證：`cd evaluation-py && uv run --locked ruff check && uv run --locked mypy && uv run --locked pytest`。
- [x] 3.2 gate 對 chain-eval 基準與候選比較定義版本，不同時以輸入錯誤結束且不寫 verdict；kb-eval 行為不變；`c1-threshold-v1` 不修改（design D-4）。對應 Requirement：門檻判定 MUST 拒絕跨指標定義版本比較。補測試：v1 基準對 v2 候選拒絕、同版本照常判定、kb-eval 既有測試不變。驗證同 3.1。

## 4. deterministic 重跑與紀錄

- [x] 4.1 以新定義執行 deterministic chain eval，輸出到新的結果目錄；確認既有 `chain-eval-v1-deterministic-*` 與 live run 檔案未變（`git diff --stat -- backend/data/commerce-eval/results` 只有新增目錄）。以 evaluation-py 對新 run 執行 parity 並通過。記錄新舊定義下 citation 相關數字與通過題數的差異及原因。對應 Requirement：鏈路評測 MUST 記錄實際引用與指標定義版本。
- [x] 4.2 全部驗證：`cd backend && npm run lint && npm run test && npm run build`；`cd evaluation-py && uv run --locked ruff check && uv run --locked mypy && uv run --locked pytest`；`openspec validate align-chain-citation-metric --strict`。如實列出未執行項目（live 重跑不在範圍內）。
