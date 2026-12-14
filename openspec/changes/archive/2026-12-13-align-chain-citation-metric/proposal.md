## Why

r2 計畫 Open Item E2／1B-4：`kb-eval-v1` r2 的 citation accuracy 為 1.000，但 live `chain-eval-v1`（2026-10-27）只有 0.300（test）與 0.600（dev）。調查（2026-11-26，唯讀）確認差距主要來自評測層的指標輸入不一致，而不是產品缺陷：

- 兩邊共用 `knowledge/evaluation/scorers.ts` 的 `citationAccuracy`。kb-eval 傳入的是回答實際引用的 id（`runner.ts` 的 `synthesized.citations`）；chain 傳入的是 `state.turnEvidence.citations`，也就是本輪 kb_search 回傳的全部 evidence（`chain-scoring.ts` `scoreAnswer`、`graph.ts` `evidenceCitations`）。chain 的分數實際上是 evidence precision。
- 同一組 evidence（policy-return-window + faq-wrong-item）在 kb-eval `kb-eval-v1-pol-01` 得到 1.0（回答只引用 c1），在 chain `chain-eval-v1-multi-turn-01` 第 1 輪得到 0.5。
- 2026-10-27 的數字可以完全重算：dev (0.2+1.0)/2、test (0.2+0.5+0.2)/3。每一題的 relevant source 都有被檢索到。
- 封存的 commerce Change design §20.5 同時要求「引用取自 `state.turnEvidence.citations`」與「沿用 X42 `citationAccuracy`」，這兩點互相矛盾，是本差距在規格層的根源。
- product_lookup 的回覆會把所有卡片都標成 `[cN]`。就算改用「實際引用」的定義仍然是 0.2，因為用 precision 衡量清單式回答本身就不合適。
- policy 回答實際引用的 id 已由 `verifyAnswerCitations(...).cited` 算出，但沒有保存，所以既有 run 無法離線重算。

在修正之前，chain citation 不能拿來和 kb-eval 比較，也不適合作為生成模型品質門檻的指標。

## What Changes

- 新增可觀察的「本輪回答實際引用的 citation id」，以 additive 欄位寫入 `turnEvidence`：policy 取驗證後的 cited 集合，product 取回覆中呈現的卡片 citationId（依呈現順序）。既有 `turnEvidence.citations`（evidence 全集）不變。
- chain 結果的 `citationAccuracy` 沿用名稱，改為 X42 定義：被引用的 id 中，能對應到本輪 evidence 且屬於 relevant source 的比例；只計 policy 回答。evidence 全集只用來判斷 resolvable。
- 舊值改名為 `evidencePrecision`，作為獨立的診斷指標保留。
- product 回答改用兩個檢索指標：`productHitRate`（relevant source 是否出現在呈現的卡片中）與 `productReciprocalRank`（第一張相關卡片的倒數排名），兩者都列，不再使用 precision。
- chain run 檔加入 `metricDefinitionVersion`。缺少此欄位的既有 run 視為舊定義。
- 評測結果逐輪記錄 cited id，讓未來的 run 可以離線重算與稽核。
- Python 評測分析套件依 `metricDefinitionVersion` 重算 chain 摘要；既有 run 的 parity 結果不變。
- 門檻判定遇到基準與候選的 chain 指標定義版本不同時，以輸入錯誤結束，不產生 verdict。

## Capabilities

### New Capabilities

- 無。

### Modified Capabilities

- `retrieval-evaluation`：chain 評測的 citation 指標定義、product 指標、evidence precision 診斷指標、cited id 記錄、指標定義版本。
- `commerce-assistant`：turn evidence 的 additive cited id 欄位（只供評測讀取，不影響回覆、事件與 API）。
- `python-evaluation-analysis`：chain 摘要重算依指標定義版本分支；門檻判定拒絕跨定義版本比較。

## Impact

- 受影響套件：`backend`（`agents/shopping-assistant` state／graph 的 additive 欄位、`evaluation/commerce` 的 scoring／report／runner）、`evaluation-py`（chain 資料模型、parity、gate）。
- 不受影響：frontend、bff、公開 API、事件、錯誤碼、Prompt、Retrieval、kb-eval 的定義與既有數字、`c1-threshold-v1` 的規則與數值。
- 舊 checkpoint：新欄位缺少時讀為 undefined，評測時標記為「無法以新定義計分」，不得當作 0。
- 驗證：deterministic chain eval 以新定義重跑，輸出到新的結果目錄；live 重跑不在本 Change 的完成條件內。

## 與其他 Change 的邊界（Master 2026-12-08 決定）

- **部署前提**：Master 已改採 arbitration-021 選項 B，所有生成用途部署時都使用 `qwen3.5-flash`。本 Change 不改模型設定。
- **C1 門檻修訂另立 Change，排在本 Change 之後**：本 Change 不修改任何門檻規則或容差。kb-eval citationAccuracy 的容差修訂由後續 Change 依雜訊報告處理；`c1-threshold-v1` 中兩條 chain-eval citationAccuracy 規則在新定義下需要新的基準 run，該基準 SHOULD 以部署模型 `qwen3.5-flash` 量測，由後續 Change 決定。
- 已封存的 `evaluate-qwen35-flash-quality-gate` 不修改；其 chain 判定以舊定義做出，報告註記為 evidence precision 即可。

## Goals

- chain 與 kb-eval 的 citation accuracy 採用同一定義，可以並列比較。
- product 與 policy 的品質各自用合適的指標衡量。
- 未來每個 run 都能離線重算 citation。
- 新舊定義的 run 不會被門檻判定直接比較。

## Non-Goals

- 不修改 Prompt、Retrieval、Rerank、門檻或 product_present 的呈現數量（是否依相關性收斂卡片屬於產品決策，另案處理）。
- 不重算既有 run（缺少 cited id）；既有數字保留，並在報告中標註舊定義。
- 不執行 live 評測，不處理 F-L1。

## 已決議（Master 2026-12-08）

1. 邊界：與 C1 門檻修訂切開，本 Change 先做（見上節）。
2. product 指標：hit rate 與 reciprocal rank 都列。
3. cited id 放在 `turnEvidence` 的 additive 欄位。
4. chain `citationAccuracy` 沿用名稱改為新定義，舊值改名 `evidencePrecision`，並加 `metricDefinitionVersion`。

## Risks

- 修改 state 形狀會觸及 checkpoint 相容性；必須維持 additive，並測試舊 checkpoint。
- 沿用 `citationAccuracy` 名稱改變語意：靠 `metricDefinitionVersion` 與門檻判定的版本檢查防止誤比；報告必須標明定義版本。
- 樣本很小（dev 2 輪、test 3 輪），新指標同樣容易受單題影響；報告必須列出 n。
- 答案 `correct` 的判定改依實際引用：deterministic 結果的通過題數可能改變，需在報告中說明。

## Rollback

- 新欄位與新指標都是加法；回滾時移除計分分支並還原報表，舊 run 不受影響。
