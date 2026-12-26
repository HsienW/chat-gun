# Proposal：add-hybrid-retrieval（Roadmap D8：BM25 + CJK 斷詞 + vector 融合檢索）

## Why（問題）

目前知識庫檢索只有兩種設定：`vector_only` 與 `vector_rerank`（候選召回只靠 embedding cosine similarity）。kb-eval-v2 的既有 Baseline（`kb-eval-v2-2026-12-06-r1..r4`）顯示：

- `vector_only` 在 test 人工撰寫題的 Recall@5 僅約 0.39，`sku_lookup`、`same_series` 等需要精確字面比對（SKU、型號、品名）的分層表現最差。
- `vector_rerank` 雖大幅改善排序，但 rerank 只能重排 vector 已召回的候選；vector 召回漏掉的字面命中，rerank 無從補救。
- 系統沒有任何 lexical（字面）召回能力，也沒有可處理中日韓（CJK）文字的斷詞器。

在沒有 lexical 能力的情況下，以 Prompt、Regex 或固定詞表補救字面比對屬於 `AGENTS.md` 禁止的硬編碼。因此需要以正式能力新增 lexical 索引與融合策略，並在凍結資料集上以統計門檻驗證其效果，才能決定是否在後續 Change 中切換預設。

## What Changes（解決方案）

1. **Lexical 索引**：在知識庫 Postgres 以可回滾的 migration 002 新增 postings 與 lexical stats 兩張表，與 chunk 同交易寫入、經 `kb_chunk` 外鍵 cascade 刪除，並以 tenant 隔離。提供不呼叫任何模型的 backfill 指令。
2. **斷詞器**：以應用層 `Intl.Segmenter`（ICU）作為主要斷詞器；英數 / SKU token 保持完整；tokenizer version 含 ICU 版本；啟動時執行 ICU probe；不使用固定詞表。
3. **三種僅限評測的新策略**：`bm25_only`、`hybrid`（vector + BM25 以 RRF k=60 融合）、`hybrid_rerank`（融合後對融合聯集以 qwen3-rerank 重排）。runtime `kb_search` 預設（`auto`）不變，tool input 不得選擇策略。
4. **門檻**：`hybrid` 以 cosine similarity 對 kb-threshold-v1 vectorThreshold 0.616 判定；`hybrid_rerank` 以 rerank score 對 rerankThreshold 0.62 判定；`bm25_only` 只在 dev split 校準，發布於新版本 `kb-threshold-v2`（原樣複製 v1 條目）。kb-threshold-v1 永不修改。
5. **降級與錯誤語意**：hybrid / hybrid_rerank 在 lexical 不可用或過期時退回 vector 路徑並記錄 `LEXICAL_UNAVAILABLE` / `LEXICAL_INDEX_STALE`；`bm25_only` 以 typed error 失敗；含 lexical 降級的評測 run 不得發布為策略比較。
6. **評測與統計門檻**：只使用凍結的 kb-eval-v2 與既有 Baseline；新增版本化 `kb-hybrid-gate-v1`（c1-threshold-v2 風格：minN、minRuns、decision ci、配對 bootstrap CI），於第一次 live run 前凍結；evaluation-py `Strategy` 擴充，跨策略配對比較須提供明確 mapping。

## Capabilities

### New Capabilities
（無）

### Modified Capabilities
- `governed-knowledge-retrieval`：新增 lexical 索引、斷詞器、融合策略、門檻與降級語意（ADDED Requirements）。
- `retrieval-evaluation`：新增三種評測策略、凍結資料集約束、`kb-hybrid-gate-v1`、provenance 與階段延遲擴充（ADDED Requirements）。
- `python-evaluation-analysis`：新增 Strategy 擴充、跨策略配對比較 mapping 與 hybrid gate 判定（ADDED Requirements）。

## Impact（受影響套件與能力域）

| 套件 | 影響 |
|---|---|
| backend | 知識庫 store、migration 002、ingestion、retrieval、evaluation runner / CLI / report、threshold 檔 |
| evaluation-py | models `Strategy`、配對比較、門檻判定、`kb-hybrid-gate-v1` 定義 |
| frontend | 無變更 |
| bff | 無變更 |
| 部署 | 不新增 image 或 PG extension；`pgvector/pgvector:pg16` 與 docker-compose 不變；Node image 需 full-icu（官方 Node image 已內建） |

公開契約：`kb_search` tool input schema 不變；`kb_search_result@1` 的 `retrieval.mode` 列舉在 runtime 不新增值（新模式只出現在評測輸出）；評測 run 檔與 provenance 以向後相容欄位新增。

## Goals

- 在凍結 kb-eval-v2 上，以預先凍結的統計門檻，判定 hybrid 類策略相對既有 Baseline 是否有可信提升。
- lexical 能力以正式、可版本化、可回滾、可刪除的索引實作。
- 任何降級、過期或不可用都可觀測，沒有靜默降級。

## Non-Goals

- 不切換 runtime `kb_search` 預設策略（另開 Change）。
- 不修改 kb-eval-v2、既有 Baseline、noise baseline 或 kb-threshold-v1。
- 不重新校準 vector / rerank 門檻。
- 不新增評測題目（如需要，另開 kb-eval-v3 Change）。
- 不採用 zhparser、pg_jieba、pgroonga、pg_bigm（需自訂 image 或受管 PG 不支援）與 nodejieba（native addon）。
- frontend、bff 不變更。

## Risks

- **樣本不足**：Master 核准 minN=10，但 kb-eval-v2 人工撰寫題只有 30 題，test 分層多數不足 10 題，大部分規則將為 `insufficient_sample`，整體 verdict 很可能為 INCONCLUSIVE（詳見 design）。
- **Baseline 輪數無餘裕**：可發布 Baseline 只有 r1、r3、r4 三輪（r2 不可發布），剛好達到 minRuns=3。
- **ICU 版本漂移**：不同 Node / ICU 版本斷詞結果可能不同，故 tokenizer version 含 ICU 版本並以 stale 偵測處理。
- **語料為英文**：kb-v1 語料為英文，CJK 斷詞對 cross_lingual 召回幫助有限，因此 cross_lingual 只採非劣性規則。

## Rollback

- migration 002 提供 down migration，刪除 postings 與 lexical stats 兩張表，不影響 001 的任何表。
- 新策略僅限評測；runtime 預設不變，移除策略不影響線上行為。
- 新門檻版本與 gate 檔為新增檔案，回滾時刪除即可；kb-threshold-v1 與既有結果不受影響。
