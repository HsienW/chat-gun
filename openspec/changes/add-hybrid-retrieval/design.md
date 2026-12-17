# Design：add-hybrid-retrieval

## Context

- 現行檢索：embedding → pgvector cosine 召回 top `candidateCount`（預設 20）→（`auto`）qwen3-rerank → 依模式套用 kb-threshold-v1（vector 0.616 / rerank 0.62）→ 引用綁定。rerank 失敗時降級為 `vector_only_degraded` 並記錄原因。
- 評測：`EvaluationStrategy` 只有 `vector_only` 與 `vector_rerank`；evaluation-py `Strategy` Literal 同樣只有兩值。
- 凍結資料集：kb-eval-v2（sha `d5bbc21529c931dd6536dc0cbc842448b564bc31e3f3873e56e141c71f05af6d`，90 題，人工撰寫 30 題，Master 審閱於 2026-11-02）。
- 既有 Baseline：`results/kb-eval-v2-2026-12-06-r1..r4`；noise baseline `repeatability/kb-eval-v2-2026-12-06/report.json`。
- 部署：知識庫 Postgres 使用 `pgvector/pgvector:pg16`，D5 Singapore 部署不得新增 image 或 extension。

## Goals / Non-Goals

見 proposal。本 design 的核心約束：**不改 runtime 預設、不改凍結資料、不改 v1 門檻、不新增部署元件**。

## 套件別變更

### frontend
無變更。`kb_search_result@1` runtime 輸出不新增 mode 值，前端既有渲染不受影響。

### bff
無變更。BFF 不承擔檢索策略，也不轉發策略參數。

### backend
1. migration 002（lexical 索引）。
2. 斷詞器模組與 ICU probe。
3. ingestion 同交易寫入 postings / stats；backfill CLI。
4. retrieval 新增 lexical recall、RRF 融合與三種評測策略（runtime 預設路徑不變）。
5. evaluation runner / CLI / report：新策略、provenance 擴充、lexical 降級的可發布性判定、階段延遲擴充。
6. 門檻：新增 `kb-threshold-v2`（含 bm25_only 條目，原樣複製 v1 條目）。

### evaluation-py
1. `Strategy` Literal 擴充為五值。
2. 跨策略配對比較必須接受明確的 baseline ↔ candidate mapping。
3. 新增 `kb-hybrid-gate-v1` 定義與判定（重用 c1-threshold-v2 的規則狀態機）。

## Decisions

### D1. 斷詞器：應用層 `Intl.Segmenter`（ICU）— Master 已決定

- 以 `Intl.Segmenter(locale-neutral, { granularity: "word" })` 切分；只保留 `isWordLike` 片段。
- 正規化：Unicode NFKC + 小寫（locale-independent）。
- 英數 / SKU token 保持完整：ICU 可能把 `ABC-123` 之類切成多段，斷詞器在 ICU 輸出後，以 Unicode 字元類別（Letter / Number 與連字號、底線、點等連接字元）合併相鄰的 ASCII 英數片段，使 SKU 整體保留為一個 token。此規則以字元類別定義，不含任何詞表。
- 不使用固定詞表、停用詞表或同義詞表。
- **tokenizer version** = `kb-tokenizer-v1+icu-<process.versions.icu>+unicode-<process.versions.unicode>`。版本寫入每個 posting 所屬 stats 與 provenance。
- **啟動 ICU probe**：程序啟動時以內建固定 probe 字串（含繁中、簡中、日文、英數 SKU）執行斷詞，驗證 (a) `Intl.Segmenter` 存在、(b) 非 small-icu（CJK 能切出多於一個 word-like 片段）、(c) SKU 片段保持完整。probe 失敗時 lexical 能力標記為 unavailable（見 D5），不使程序崩潰。probe 字串是測試 fixture 性質的 Domain Constant，不承擔語意理解。
- 替代方案（列為後續）：character bigram。被拒絕：zhparser、pg_jieba、pgroonga、pg_bigm（需自訂 image 或受管 PG 不支援）、nodejieba（native addon）。

### D2. Lexical 索引：migration 002

- 新增兩張表（可回滾，down 只刪這兩張表）：
  - `kb_lexical_posting`：`(tenant_id, chunk_id, term, term_frequency)`，PK `(tenant_id, term, chunk_id)`，FK `(tenant_id, chunk_id)` → `kb_chunk` `ON DELETE CASCADE`。
  - `kb_lexical_chunk_stats`：`(tenant_id, chunk_id, token_count, tokenizer_version)`，PK `(tenant_id, chunk_id)`，同樣 FK cascade。
- 集合統計（N、avgdl、df）以查詢時對 tenant 範圍即時彙總（或交易內維護的彙總列；由 Implementer 擇一並以測試證明一致），不跨 tenant。
- ingestion 在寫入 chunk 的同一交易寫入 postings 與 stats；任一失敗則整筆交易回滾。
- 來源刪除或被取代時，經 FK cascade 一併刪除；subject 刪除流程不需新增列舉項目（仍屬知識庫衍生索引）。
- backfill 指令：對既有 chunk 以 chunk 內容產生 postings，不呼叫 embedding 或任何模型；可續跑、冪等；只處理指定 tenant。

### D3. BM25 參數與召回

- BM25 標準公式，`k1 = 1.2`、`b = 0.75`，寫入新設定版本 `kb-config-v2`（`kb-config-v1` 語意不變）。
- query 以同一斷詞器切分；query 無任何 token 時，lexical 結果為空（不是錯誤）。
- BM25 top-N：N = `candidateCount`（預設 20），與 vector 候選池相同大小。
- 召回只限 active source 的 chunk、目前 embedding space、tenant 與 sourceTypes 過濾條件，與 vector 召回一致。

### D4. 融合：RRF k=60

- `score_rrf(d) = Σ_{r ∈ {vector, bm25}} 1 / (60 + rank_r(d))`；只出現在單一列表的文件只計該列表。
- 同分以 chunkId 字典序決定，確保 deterministic。
- 融合設定（`k=60`、池大小、策略名）記錄於 `kb-config-v2` 與 provenance 的 `fusion` 欄位。
- `hybrid`：融合排序 → 對**每一個**融合候選取得 cosine similarity（BM25-only 候選以已儲存 embedding 對 query embedding 計算，不另呼叫模型）→ 以 vectorThreshold 0.616 判定。
- `hybrid_rerank`：對融合聯集（最多 2N）呼叫 qwen3-rerank → 依 rerank score 排序 → 以 rerankThreshold 0.62 判定。
- `bm25_only`：只用 BM25 排序，以 `kb-threshold-v2` 的 bm25 門檻判定（分數定義見 D6）。

### D5. 降級與錯誤語意

| 情況 | hybrid / hybrid_rerank | bm25_only |
|---|---|---|
| ICU probe 失敗、lexical 表不存在、lexical 查詢錯誤 | 退回 vector 路徑（hybrid→vector_only 判定；hybrid_rerank→vector_rerank），記錄 `LEXICAL_UNAVAILABLE` | typed error `KB_LEXICAL_UNAVAILABLE` |
| tokenizer version 不符或 coverage < 100% | 退回 vector 路徑，記錄 `LEXICAL_INDEX_STALE` | typed error `KB_LEXICAL_INDEX_STALE` |
| embedding 失敗 | 失敗（不降級為 BM25-only） | 不呼叫 embedding（不適用） |
| rerank 失敗（hybrid_rerank） | 依既有規則降級為不含 rerank 的 hybrid 判定，記錄既有 rerank 降級原因 | 不適用 |
| 逾時 / 取消 | typed timeout / cancelled，無部分成功 | 同左 |

- coverage = 該 tenant、該 embedding space 下有 stats 的 active chunk 數 / active chunk 數。
- 含任何 lexical 降級的評測 run **不得**發布為策略比較（報表標示不可發布，原因可辨識）。
- 降級原因與既有 `RERANK_*` 原因可同時存在，分別記錄。

### D6. 門檻 — Master 已決定（REUSE v1）

- `hybrid`：cosine similarity ≥ 0.616（kb-threshold-v1 vectorThreshold）。
- `hybrid_rerank`：rerank score ≥ 0.62（kb-threshold-v1 rerankThreshold）。
- 不重新校準上述兩值。
- `bm25_only`：分數採**正規化 BM25**（top 候選 BM25 / 該 query 理論最大值，落在 [0,1]），沿用 kb-threshold-v1 的校準方法（dev split only、最大化 balanced accuracy、以最大 margin 破同分），只使用 kb-eval-v2 dev split；結果發布於 `kb-threshold-v2`。v2 原樣複製 v1 的 `vectorOnly` 與 `vectorRerank` 條目並新增 `bm25Only`。kb-threshold-v1 檔案永不修改。
- Q3 已由 CCR 於 2026-12-17 的 readiness-check 仲裁關閉。採理論最大值正規化 `BM25 / Σ(IDF × (k1 + 1))`，分母包含 query 未命中詞。仲裁紀錄見 `.agent-runtime/add-hybrid-retrieval/artifacts/readiness-result.json`。

### D7. 評測

- 策略：`vector_only`、`vector_rerank`（既有）＋ `bm25_only`、`hybrid`、`hybrid_rerank`（新增，評測專用）。
- 只使用凍結 kb-eval-v2；不重跑 Baseline；不修改 v2。新題目需另開 kb-eval-v3 Change（本 Change 只在 design 列為後續）。
- 提升判定只來自同 split 的人工撰寫分層（沿用既有規則）。
- kb-v1 語料為英文，`cross_lingual` 只採非劣性規則，不作提升依據。
- provenance 新增：`tokenizerVersion`、`fusion`（k、池大小）、`lexicalCoverage`、lexical 降級計數。舊結果缺這些欄位時顯示「未量測」。
- 階段延遲新增 `lexical_recall` 與 `fusion` 兩階段（additive）；舊結果顯示「未量測」；不得由總延遲推算。
- 跨策略配對 mapping（明確提供，不推測）：
  - `hybrid` ↔ `vector_only`
  - `hybrid_rerank` ↔ `vector_rerank`
  - `bm25_only` ↔ `vector_only`（診斷用）
- live run 開始前需 Master 核定費用上限、重複次數與最多嘗試次數（既有規格），見「待 Master 核准事項」。

### D8. 統計門檻 `kb-hybrid-gate-v1` — **Master 已核准 2026-12-16**

格式沿用 c1-threshold-v2（`minN`、`minRuns`、`decision`），以配對 bootstrap 95% CI 判定。

| 參數 | 值 | 狀態 |
|---|---|---|
| `minN`（每個人工撰寫題分層） | **10** | Master 已核准 2026-12-16 |
| `minRuns`（每個策略、每側） | **3** | Master 已核准 2026-12-16 |
| cross_lingual 非劣性容差 | **max(1/n, 0.05)**，n 為該分層有效樣本數 | Master 已核准 2026-12-16 |

- 容差 MUST 在凍結時以實際 n 算成具體數值寫入定義檔（判定程式不得計算或寫死容差）。依目前凍結資料，test cross_lingual 可回答題 n=5 → 容差 0.2。
- 凍結流程：CCR 提案 → Qwen 審查 → Master 於 plan-review gate 核准（已完成數值核准）→ Codex 在**任何 live run 之前**凍結檔案（含內容雜湊）。凍結後任何修改須發布新版本。
- 規則狀態優先序、`insufficient_sample` 不使整體 FAIL、整體 verdict 規則與 c1-threshold-v2 相同。

#### 揭露 (1)：kb-eval-v2 人工撰寫題分層題數（依凍結資料實算）

來源：r1 comparison 報告（資料集 sha 與凍結紀錄一致）。人工撰寫 30 題 = test 20（可回答 15 / 拒答 5）+ dev 10（可回答 7 / 拒答 3）。標籤會重疊，加總不等於總題數。

| 分層 | test 可回答 | test 拒答 | dev 可回答 | dev 拒答 | test 是否 ≥ minN=10 |
|---|---|---|---|---|---|
| hand_authored（整體） | 15 | 5 | 7 | 3 | 可回答：是；拒答：否 |
| tag:sku_lookup | 10 | 0 | 5 | 0 | 是（剛好） |
| tag:cross_lingual | 5 | 1 | 3 | 0 | 否 |
| tag:cross_source | 5 | 0 | 3 | 0 | 否 |
| tag:multi_answer | 5 | 0 | 2 | 0 | 否 |
| tag:same_series | 5 | 0 | 2 | 0 | 否 |
| tag:near_miss | 0 | 5 | 0 | 3 | 否 |
| tag:adversarial | 0 | 1 | 0 | 1 | 否 |

**影響**：在 minN=10 下，只有 test `hand_authored` 可回答題指標（n=15）與 test `sku_lookup`（n=10）可能得出 `pass`/`fail`；其餘分層規則必為 `insufficient_sample`，整體 verdict 很可能為 **INCONCLUSIVE**。cross_lingual 非劣性規則（n=5）同樣為 `insufficient_sample`，無法證明非劣。dev 所有人工分層皆不足 10。**本 Change 不調整任何數值**；若需要可判定的結果，須另開 kb-eval-v3 Change 增加人工題。

#### 揭露 (2)：既有 Baseline 輪數

- 結果目錄有 r1..r4 四輪；其中 **r2 標示為不可發布**（vector_rerank 有 1 題失敗）。
- noise baseline 只納入 r1、r3、r4（每個策略 runCount=3）。
- 因此每個 Baseline 策略可用輪數 = **3**，剛好達 minRuns=3，**沒有餘裕**。另 r1 dev 的 vector_rerank 有 1 題 rerank 降級（run 仍標示完成）。
- 見 Open Question Q1。

## Risks / Trade-offs

- **[樣本不足]** → 揭露 (1)；判定結果將如實標示 INCONCLUSIVE，不以混合總分或模板題替代。
- **[Baseline 無餘裕]** → 揭露 (2)；Q1 交 Master 決定。
- **[ICU 漂移]** → tokenizer version 含 ICU/Unicode 版本；不一致即 `LEXICAL_INDEX_STALE`，hybrid 退回 vector 並使 run 不可發布。
- **[BM25-only 候選的 cosine]** → 以已儲存 embedding 計算，不額外呼叫模型；需測試證明與 pgvector 距離一致。
- **[索引寫放大]** → postings 與 chunk 同交易；語料規模小（kb-v1），可接受；大型語料效能列為後續。
- **[多重比較]** → 判定結果列出規則總數（沿用 c1-threshold-v2）。

## Security / Permission（Tool 變更分析）

- `kb_search` tool input schema 不變，模型無法選擇策略；策略只經評測 CLI 的伺服器端參數設定。
- lexical 查詢一律以 execution context 的 tenant 過濾；需新增跨 tenant 測試證明 tenant B 的 postings 不會被 tenant A 召回。
- query term 以參數化 SQL 傳遞，不拼接字串。
- postings 只含 chunk 內容的 token，與 chunk 同等資料分級；不新增可觀測面中的內容或憑證。
- backfill 不呼叫外部服務，不需新憑證。

## Migration Plan

1. 部署 migration 002（up）；既有 runtime 行為不變。
2. 執行 backfill（每 tenant），確認 coverage = 100%。
3. 凍結 `kb-threshold-v2`（bm25_only dev 校準）與 `kb-hybrid-gate-v1`。
4. Master 核定費用上限後執行 live 評測（每個新策略 3 輪，最多一次替補）。
5. 回滾：down migration 002；刪除新門檻 / gate 檔不影響既有結果。

## Open Questions

- **Q1（需 Master 另行決定）**：Baseline 每策略只有 3 輪可發布（r1、r3、r4），剛好達 minRuns=3。若之後任一輪被判為不可用，是否補跑 Baseline？補跑會違反「不重跑 Baseline」的現行決定，需 Master 明示；依既有規格，每組最多一次替補。
- **Q2**：c1-threshold-v2 只有 `no_decrease` / `no_increase` 方向，沒有「必須提升」方向。本 design 提議在 `kb-hybrid-gate-v1` 新增 `increase` 方向（`ci`：配對差異 95% 區間下界 > 0 為 `pass`，上界 ≤ 0 為 `fail`，其餘 `inconclusive`），請 Qwen 審查是否應改為只用非劣性規則加描述性提升。此為結構問題，不涉及已核准數值。
- **Q3（已關閉，見 D6）**：`bm25_only` 分數正規化方式（top / 理論最大值）是否足以讓 v1 校準方法適用；替代方案為 min-max per query。
- **Q4**：lexical 集合統計採即時彙總或交易內維護彙總列，由 Implementer 擇一並以測試證明一致；Reviewer 可指出併發寫入風險。
- **Q5（後續）**：character bigram 斷詞作為替代 / 對照；kb-eval-v3 增加人工題以解決揭露 (1)。

## 待 Master 核准事項

- 已核准：`kb-hybrid-gate-v1` 數值（minN=10、minRuns=3、cross_lingual 容差 max(1/n, 0.05)），2026-12-16。
- 待核准：live 評測費用上限、每策略重複次數（建議 3）與最多嘗試次數（建議 4，含一次替補）。
- 待決定：Q1。
