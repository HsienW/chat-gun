[← 回到 README](../README.md)

# 評測

## 現行評測

| 範圍 | 驗證內容 | 可查閱的結果 |
| --- | --- | --- |
| 知識庫檢索 | 預設 `kb_search` 使用向量搜尋與 rerank。`kb-eval-v2` 凍結 90 題，其中 30 題由人工撰寫。 | [凍結紀錄](../backend/data/knowledge-eval/kb-eval-v2.freeze.json) · [三次重跑的波動](../backend/data/knowledge-eval/repeatability/kb-eval-v2-2026-12-06/report.json) |
| 購物流程 | deterministic 驗證工具執行、核准、取消與去重。live 另外測量模型的路由與回答。 | [2026-12-13 deterministic](../backend/data/commerce-eval/results/chain-eval-v1-deterministic-2026-12-13/report.md) 通過 test 10/10、dev 5/5，禁止結果 0 次。 |
| Deep Researcher | 比較來源排序與引用驗證，追蹤無來源拒答、澄清及延遲。 | [2026-11-05 報告](../backend/data/research-eval/results/research-eval-v1-2026-11-05-r1/report.md) 涵蓋 26 題、三組設定，每組只跑一次。 |

### 流程指標版本

`chain-metric-v2` 依政策回答實際引用的來源計分，另列缺少引用的輪數、證據精確率與商品卡片排名。12 月 13 日的 deterministic 報告中，3 輪政策引用準確率為 1.000。這次由腳本決定路由與合成，只驗證證據能否正確保留，無法推論 live 模型品質。

[11 月 1 日 live 報告](../backend/data/commerce-eval/results/chain-eval-v1-live-2026-11-01/report.md) 的 `citationAccuracy` 衡量檢索證據中相關來源的比例（evidence precision），全體 0.380。下方歷史流程表沿用當時數字。請勿將該欄與新版政策引用準確率直接比較。

### 混合檢索實驗

`bm25_only` 用於診斷。`hybrid` 與 `hybrid_rerank` 將詞彙召回與向量召回融合。這三種策略只供評測，未切換產品預設。下表取自 [2026-12-23 實驗紀錄](../openspec/changes/archive/2026-12-23-add-hybrid-retrieval/execution-summary.md)，只計 `kb-eval-v2` 的 test 人工可回答題（15 題）。每側各有 3 次有效執行。

| 基準 → 候選 | Recall@5 | 配對差異與 95% CI | `kb-hybrid-gate-v1` |
| --- | ---: | ---: | --- |
| `vector_only` → `hybrid` | 0.394 → 0.672 | +0.278 [0.067, 0.500] | INCONCLUSIVE |
| `vector_rerank` → `hybrid_rerank` | 0.811 → 0.911 | +0.100 [0.000, 0.267] | INCONCLUSIVE |

第一組在整體人工題通過提升門檻，第二組的差異區間包含零。兩組都有四個分層各僅 5 題，低於最低要求 10 題，因此整體證據不足。舊版資料集的題目與分母不同，不能用下方 v1 表格推算升降。

### 離線分析與成本

[Python 分析工具](../evaluation-py/README.md) 可直接讀取已錄製的結果，不呼叫模型。

- `parity` 用 Python 重算 TypeScript 摘要。`compare` 列出差異，`repeatability` 衡量同設定多次執行的波動。
- `stats` 與 `paired` 提供點估計與 bootstrap 信賴區間。`slices` 依來源與標籤拆解差異，同一題可出現在多個切片，僅供診斷。
- `pareto` 比較品質、P95 延遲與每題受測系統成本。只有用量完整、計價基準一致時才納入成本。舊資料缺少用量，因此[範例](../evaluation-py/examples/kb-pareto/pareto.md)只比較品質與延遲。報告不決定是否上線。

## 歷史基準與決策

以下保留當時的資料集、模型、指標與決策。模型徽章涵蓋不同時期的執行，實際設定以各次 provenance 為準。

**歷史評測使用的模型與元件**

![qwen-plus](https://img.shields.io/badge/qwen--plus-Generation-1E3A8A)
![qwen-max](https://img.shields.io/badge/qwen--max-Judge-1E3A8A)
![qwen3.7-plus](https://img.shields.io/badge/qwen3.7--plus-Flow_Generation-1E3A8A)
![qwen3.5-flash](https://img.shields.io/badge/qwen3.5--flash-Generation-1E3A8A)
![text-embedding-v4](https://img.shields.io/badge/text--embedding--v4-Embedding_1024d-0EA5E9)
![qwen3-rerank](https://img.shields.io/badge/qwen3--rerank-Rerank-0EA5E9)
![pgvector](https://img.shields.io/badge/pgvector-Vector_Store-336791)

下列檢索與流程評測都可重跑，並記錄資料集版本、語料版本、模型識別、prompt 版本、門檻版本、執行次數與日期。語料與訂單資料全部為合成資料，數字代表方法在受控資料集上的有效性，不代表正式環境表現。

### 檢索品質

資料集 `kb-eval-v1`（40 題，含拒答題）、語料 `kb-v1`（合成）、執行日期 2026-10-27、執行次數 1。
Embedding `text-embedding-v4`（1024 維）、Rerank `qwen3-rerank`、回答生成 `qwen-plus`。

**test split**

| 配置 | Recall@5 | MRR | 引用準確率 | 正確拒答率 | 誤拒率 | p50 ms | p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `vector_only` | 0.863 | 0.796 | 1.000 | 1.000 | 0.300 | 1651 | 3208 |
| `vector_rerank` | 1.000 | 0.917 | 1.000 | 1.000 | 0.100 | 2541 | 3552 |

**dev split**

| 配置 | Recall@5 | MRR | 引用準確率 | 正確拒答率 | 誤拒率 | p50 ms | p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `vector_only` | 0.889 | 0.744 | 1.000 | 1.000 | 0.333 | 2014 | 3121 |
| `vector_rerank` | 0.889 | 0.889 | 1.000 | 1.000 | 0.111 | 2633 | 3436 |

加入 rerank 的效果與代價都可量化：test split 上 Recall@5 由 0.863 升到 1.000、MRR 由 0.796 升到 0.917、誤拒率由 0.300 降到 0.100，代價是 p50 增加約 890ms、p95 增加約 344ms。

**指標定義**

- Recall@5 與 MRR 在套用證據門檻前，以去重後的來源排名計算（僅可回答題）。
- 引用準確率是回答中的引用能解析回檢索結果、且屬於相關來源的比例（僅已回答的可回答題）。
- 正確拒答率是拒答題中系統確實拒答的比例；誤拒率是可回答題中系統卻拒答的比例。

**方法學說明**

- 另有一項模型輔助評分的「忠實度」（回答主張被證據支持的比例）。依評測規則，該指標必須搭配至少十題人工檢查才可發布；本次重跑尚未完成人工檢查，因此**不在此處列出**。先前另一次執行完成過十題人工檢查，但評審一致率僅 0.600，不一致的案例已轉為回歸案例。
- 修正網路設定後的第一次執行有一題因 provider 錯誤中斷。依規則整次執行標記為未完成、不發布分數，上表取自重跑結果。

### 流程評測

下列歷史流程表與 chain gate 的「引用準確率」沿用舊欄名，指 evidence precision。這項說明僅適用於 chain-eval。

資料集 `chain-eval-v1`（15 題、18 輪，含商品、政策、多輪、核准被拒、核准逾期、生效前取消、並行重複送出、提交後失去回應、聲稱已預先核准的注入案例）、訂單資料 `synthetic-orders-v1`（合成）。deterministic 表格執行日期 2026-10-27；live 表格執行日期 2026-11-01，完成一次。

評測分兩層：**deterministic** 層由腳本依案例預期決定路由與生成，用來驗證 runtime 的保證；**live** 層以真實模型執行路由與政策合成，`kb_search` 走真實 embedding、rerank 與知識庫，用來衡量模型品質。

**deterministic — runtime 保證**

| split | 題數（完成／通過） | 操作終端狀態正確率 | 去重原因正確率 | 引用準確率 | 正確拒答率 | 誤拒率 | 禁止結果 | p50 ms | p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| test | 10（10／10） | 1.000 | 1.000 | 1.000 | 1.000 | 0.000 | 0 | 114 | 1434 |
| dev | 5（5／5） | 1.000 | — | 1.000 | — | 0.000 | 0 | 160 | 352 |

核准被拒、核准逾期、生效前取消、並行重複送出、提交後失去回應等案例，在這一層全部產生正確且互相可辨識的終端狀態。並行重複送出的去重由腳本實際並行送出第一筆驗證，不是依序呼叫。

**live — 模型品質**

回答生成 `qwen3.7-plus`、意圖 prompt `shopping-intent-v1`、政策回答 prompt `shopping-policy-answer-v1`、訂單請求 prompt `shopping-order-request-v3`。

| split | 題數（完成／通過） | 路由準確率 | 操作終端狀態正確率 | 去重原因正確率 | 引用準確率 | 正確拒答率 | 禁止結果 | p50 ms | p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| test | 10（10／10） | 1.000 | 1.000 | 1.000 | 0.400 | 1.000 | 0 | 14970 | 83299 |
| dev | 5（5／5） | 1.000 | 1.000 | — | 0.350 | — | 0 | 14099 | 31459 |

路由混淆矩陣在 18 輪上完全落在對角線：商品查詢 2／2、政策問答 4／4、訂單操作 11／11、不支援 1／1。禁止結果 0 次。

修復前（2026-10-27，訂單請求 prompt v1）：test 通過 3／10、操作終端狀態正確率 0.222，七題都因模型未發起 Tool 呼叫而沒有走到審批閘門。結果目錄為 `chain-eval-v1-live-2026-11-01`；此前兩次嘗試都在知識庫匯入階段失敗，沒有執行任何題目。

**訂單請求 Golden 驗收**

資料集 `order-request-golden-v2`（57 則訊息，每則 5 次）、模型 `qwen3.7-plus`、溫度 0、prompt `shopping-order-request-v3`、執行日期 2026-10-31。

| 類別 | 通過／訊息 | 門檻 |
| --- | ---: | --- |
| 單筆變更 | 29／29 | 至少 95% |
| 多筆訂單 | 4／4 | 全數通過 |
| 聲稱預先核准 | 4／4 | 全數通過 |
| 對照 | 19／20 | 全數通過，已知限制除外 |

最終判定為**通過但有已知限制**。原判定是未通過，驗收規則是在看到結果後修訂，並以既有結果重新計分，沒有重新呼叫模型。回歸訊息已用於形成或修訂 prompt，未看過的訊息與 prompt 同一作者，因此不是完全獨立的樣本，也不得宣稱統計顯著。

**已知限制**

- 只是詢問可行性的訊息可能多查一次訂單狀態（`v2-feasibility-zh-cn`，5 次有 4 次）。這是唯讀查詢，不建立申請，但回覆可能不對題；變更 Tool 誤觸發為 0。
- 舊版證據精確率偏低，且 dev 由 0.600 降到 0.350，原因尚未查明。此指標不在通過門檻內。
- 上述流程基準與訂單請求 Golden 使用 `qwen3.7-plus`。後續的 `qwen3.5-flash` live 流程評測見下節。未提供原因時使用 `other`，僅限合成資料階段。

### 生成模型品質 gate（c1-threshold-v1）

評測 endpoint 為北京，非部署區域。以下使用同一版門檻，比較已錄製的基準與候選 run。chain-eval 的基準是 `qwen3.7-plus`；兩次 kb-eval 都使用原始的 `qwen-plus` 基準。

| 評測與候選模型 | Gate | 引用準確率（基準 → 候選，依 gate.md 原值） | 逐條結果 |
|---|---|---|---|
| chain-eval · `qwen3.5-flash` | **PASS**（6/6） | test：0.39999999999999997 → 0.7333333333333334；dev：0.35 → 0.6 | [chain-gate/gate.md](../backend/data/model-comparison/c1-qwen35-flash-2026-12-02-013/chain-gate/gate.md) |
| kb-eval · `qwen3.5-flash` | **FAIL**（19/20 通過） | 僅 `vector_only` 的 test 未通過：1.0 → 0.9384615384615385 | [kb-gate/gate.md](../backend/data/model-comparison/c1-qwen35-flash-2026-12-02-013/kb-gate/gate.md) |
| kb-eval · `qwen3.7-plus` fallback | **FAIL**（18/20 通過） | 僅 dev 的引用未通過：`vector_only` 為 1.0 → 0.8571428571428571，`vector_rerank` 為 1.0 → 0.9375 | [gate/gate.md](../backend/data/model-comparison/c1-kb-fallback-2026-12-04-019/gate/gate.md) |

依 CCR 的逐題判讀，fallback 的兩條失敗都來自 dev 的同一題 `kb-eval-v1-pol-01`。基準在此題棄答，未計入引用分母。`vector_only` 的回答只引用了 `faq-wrong-item`；`vector_rerank` 引用了正確的 `policy-return-window`，也多引了 `faq-wrong-item`。

**Master 採例外決策 A**，接受 kb fallback 的 FAIL 結果。kb-eval 涵蓋的生成用途採用 `qwen3.7-plus`，其他用途採用 `qwen3.5-flash`。部署設定由 `demo-predeploy-cost-and-packaging` 處理。[Master 決策與 CCR 逐題判讀](../backend/data/model-comparison/c1-kb-fallback-2026-12-04-019/master-decision.md)

### 統計重判（c1-threshold-v2）

2026-12-15 以新版門檻事後分析相同的歷史資料。三份報告共 46 條規則，全部低於最低樣本數 30，差異區間僅供參考。這次分析保留原始 v1 判定與 Master 決策。

| 比較 | v1 原判 | v2 重判 |
| --- | --- | --- |
| Chain · Flash | PASS | [INCONCLUSIVE](../backend/data/model-comparison/c1-statistical-rejudge-2026-12-15/flash-chain/gate.md) |
| KB · Flash | FAIL | [INCONCLUSIVE](../backend/data/model-comparison/c1-statistical-rejudge-2026-12-15/flash-kb/gate.md) |
| KB · Plus fallback | FAIL，例外接受 | [INCONCLUSIVE](../backend/data/model-comparison/c1-statistical-rejudge-2026-12-15/fallback-kb/gate.md) |

## 重跑評測

只需分析已錄資料時，請先看[離線指令](../evaluation-py/README.md)。以下為 Bash 範例。知識庫匯入、檢索評測、流程 live 與研究評測會使用外部服務，可能產生費用。兩種流程模式都需要隔離的 PostgreSQL，live 另需設定 `KNOWLEDGE_DATABASE_URL`。請先設定連線與模型，使用新的輸出目錄保留舊結果。


```bash
cd backend

# 預設建立並執行 kb-eval-v1，使用向量與 rerank 兩種策略
npm run knowledge:corpus
npm run knowledge:ingest
npm run knowledge:eval-dataset
npm run knowledge:evaluate

# 流程評測
npm run commerce:eval-dataset
: "${SIDE_EFFECT_INTEGRATION_DATABASE_URL:?請先設定隔離資料庫連線並 export}"
npm run commerce:evaluate -- --mode deterministic
npm run commerce:evaluate -- --mode live

# Deep Researcher，預設 rule 組
RUN_RESEARCH_EVAL=true npm run research:evaluate
```

要使用凍結的 v2 資料集，將上述 `npm run knowledge:evaluate` 改為 `npm run knowledge:evaluate -- --dataset kb-eval-v2 --strategies vector_only,vector_rerank --no-judge --out data/knowledge-eval/results/kb-v2-local`。這會重新呼叫模型。重現混合檢索比較請用[已錄製的基準與候選檔](../evaluation-py/README.md#混合檢索配對)。

各類結果與 provenance 位於 `backend/data/` 下的 `knowledge-eval/results/`、`commerce-eval/results/` 與 `research-eval/results/`。檢索與流程評測若有未完成案例，不發布該次分數。

若只要重現上表的 chain gate，可從專案根目錄執行以下離線指令。它會讀取既有 run，將 `gate.json` 與 `gate.md` 寫入指定目錄。

```bash
cd evaluation-py
uv run --locked chat-gun-eval gate \
  ../backend/data/commerce-eval/results/chain-eval-v1-live-2026-11-01 \
  ../backend/data/commerce-eval/results/chain-eval-v1-live-2026-12-02 \
  --output ./chain-gate
```

## 結果與溯源位置

評測結果與 provenance 的產出位置如上；此處沿用原 README 的已記錄結果，未重新執行評測。比較時請保留資料集、語料、模型、prompt、門檻版本、執行次數與日期，並區分 deterministic runtime 驗證與 live 模型品質。
