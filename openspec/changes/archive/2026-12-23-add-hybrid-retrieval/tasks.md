# Tasks：add-hybrid-retrieval

Primary Implementer：Codex。Secondary Architecture Reviewer：Qwen。
backend 驗證命令：`cd backend && npm run lint && npm run test && npm run build`。
evaluation-py 驗證命令：`cd evaluation-py && uv run --locked ruff format --check . && uv run --locked ruff check . && uv run --locked mypy && uv run --locked pytest`。
括號內為對應 Requirement（G = governed-knowledge-retrieval，E = retrieval-evaluation，P = python-evaluation-analysis）。

## 1. Lexical 索引與斷詞器（backend）

- [x] 1.1 新增可回滾 migration 002：postings 與 lexical chunk stats 兩張表，FK cascade 至 `kb_chunk`、以 tenant 為鍵；測試 up/down 後既有 vector 檢索不受影響。（G：Lexical 索引 MUST 與 chunk 同交易維護並參與刪除）驗證：backend 驗證命令。
- [x] 1.2 實作斷詞器：ICU word segmentation、NFKC + 小寫、英數 / SKU 合併規則（以字元類別定義，不含詞表）、tokenizer version 含 ICU 與 Unicode 版本；單元測試覆蓋 SKU、繁中、簡中、日文、空 query。（G：斷詞器 MUST 版本化、以 ICU 為主且不依賴固定詞表）驗證：backend 驗證命令。
- [x] 1.3 實作啟動 ICU probe；probe 失敗時 lexical 標示不可用且程序繼續；測試以注入的 segmenter 替身模擬 small-icu。（G：斷詞器 MUST 版本化…）驗證：backend 驗證命令。
- [x] 1.4 ingestion 於 chunk 同交易寫入 postings 與 stats；測試 postings 寫入失敗時整筆回滾、來源刪除 / 取代後無 lexical 命中、跨 tenant 不召回。（G：Lexical 索引 MUST 與 chunk 同交易維護並參與刪除）驗證：backend 驗證命令。
- [x] 1.5 實作 backfill 指令：不呼叫模型（測試以會在被呼叫時失敗的 gateway 替身證明）、冪等、可續跑、指定 tenant、回報 coverage；取消時無半寫入。（G：Lexical backfill MUST 不呼叫模型且可續跑）驗證：backend 驗證命令。

## 2. 檢索策略與融合（backend）

- [x] 2.1 新增 `kb-config-v2`（BM25 k1=1.2、b=0.75、RRF k=60、池大小）；`kb-config-v1` 語意不變並有回歸測試。（G：融合 MUST 使用版本化 RRF 且門檻沿用既有版本）驗證：backend 驗證命令。
- [x] 2.2 實作 lexical 召回（參數化 SQL、tenant / sourceTypes / active / embedding space 過濾）與 RRF 融合（deterministic 同分處理）。（G：融合 MUST 使用版本化 RRF…）驗證：backend 驗證命令。
- [x] 2.3 實作三種評測策略；`hybrid` 對每個融合候選以已儲存 embedding 計算 cosine 並以 0.616 判定；`hybrid_rerank` 對融合聯集 rerank 並以 0.62 判定；測試 BM25-only 候選的 cosine 與 pgvector 距離一致。（G：融合 MUST 使用版本化 RRF…）驗證：backend 驗證命令。
- [x] 2.4 證明 runtime 預設不變：`kb_search` input schema 拒絕策略欄位、runtime mode 列舉不新增值、既有 retrieval 測試全數通過。（G：混合檢索策略 MUST 僅限評測且 runtime 預設不變）驗證：backend 驗證命令。
- [x] 2.5 實作 lexical 降級與錯誤語意：`LEXICAL_UNAVAILABLE`、`LEXICAL_INDEX_STALE`（tokenizer version 不符或 coverage < 100%）、`bm25_only` typed error、embedding 失敗不降級、逾時 / 取消 typed 結果、rerank 與 lexical 雙重降級同時記錄。（G：Lexical 降級 MUST 可觀測且 bm25_only 以 typed error 失敗）驗證：backend 驗證命令。

## 3. 評測（backend）

- [x] 3.1 評測 runner / CLI 支援五種策略；不支援的策略名稱在呼叫模型前失敗；provenance 新增 tokenizer version、融合設定、coverage、lexical 降級次數；舊結果顯示未量測。（E：評測 MUST 支援混合檢索策略並記錄 lexical provenance）驗證：backend 驗證命令。
- [x] 3.2 報表：含 lexical 降級的 run 標示不可發布為策略比較；`bm25_only` typed error 使 run 未完成。（E：含 lexical 降級的 run MUST NOT 發布為策略比較）驗證：backend 驗證命令。
- [x] 3.3 新增 lexical 召回與融合階段延遲；非 lexical 策略標示未執行；舊結果顯示未量測；逾時時後續階段未執行。（E：評測 MUST 量測 lexical 召回與融合階段延遲）驗證：backend 驗證命令。
- [x] 3.4 加入保護測試：kb-eval-v2、凍結紀錄、Baseline r1..r4、noise baseline 與 kb-threshold-v1 內容雜湊不變；比較拒絕雜湊不同的 run；`cross_lingual` 只以非劣性呈現。（E：混合檢索比較 MUST 只用凍結 kb-eval-v2 與既有 Baseline）驗證：backend 驗證命令。

## 4. Python 分析（evaluation-py）

- [x] 4.1 `Strategy` 擴充為五值；新增 provenance 與階段欄位；舊 run 通過驗證；parity 測試涵蓋 `hybrid` fixture。（P：kb-eval 模型 MUST 接受混合檢索策略）驗證：evaluation-py 驗證命令。
- [x] 4.2 跨策略配對比較要求明確 mapping；兩側只允許策略衍生欄位不同；拒絕含 lexical 降級的 run；原子寫入。（P：跨策略配對比較 MUST 使用明確 mapping）驗證：evaluation-py 驗證命令。
- [x] 4.3 gate 判定支援 `kb-hybrid-gate-v1`：重用既有狀態機、提升方向規則、`cross_lingual` 只允許非劣性、凍結雜湊驗證。（P：kb-hybrid-gate-v1 判定 MUST 沿用最小樣本數與 CI 狀態機）驗證：evaluation-py 驗證命令。

## 5. 凍結與校準（live 前置）

- [x] 5.1 建立並凍結 `kb-hybrid-gate-v1`（minN=10、minRuns=3、`cross_lingual` 容差依實際 n 算成具體值，test n=5 → 0.2），記錄內容雜湊；live run 啟動時驗證凍結紀錄。必須在任何新策略 live run 之前完成。（E：kb-hybrid-gate-v1 MUST 在第一次 live run 前凍結）驗證：backend 與 evaluation-py 驗證命令，以及凍結驗證失敗時不呼叫模型的測試。
- [x] 5.2 執行 `bm25_only` dev 校準並發布 `kb-threshold-v2`（原樣複製 v1 條目）；校準 run 未完成時不產生門檻。需 Master 核定費用上限後才能執行 live 校準 run。（E：bm25_only 門檻 MUST 只以 dev split 校準並以新版本發布）驗證：門檻檔內容測試與 backend 驗證命令。

## 6. Live 評測（需 Master 核定費用上限）

- [x] 6.1 對 dev 與 test 執行 migration 002 與 backfill，確認 coverage 100%。（G：Lexical backfill MUST 不呼叫模型且可續跑）驗證：backfill 輸出的 coverage 報告。
- [x] 6.2 依 Master 核定的費用上限與嘗試次數，`bm25_only`、`hybrid`、`hybrid_rerank` 各執行 3 輪（最多一次替補），寫入新的結果目錄。（E：評測 MUST 支援混合檢索策略並記錄 lexical provenance；E：含 lexical 降級的 run MUST NOT 發布為策略比較）驗證：各 run 的 provenance 與可發布性檢查。
- [x] 6.3 以明確 mapping 產生配對比較，以 `kb-hybrid-gate-v1` 判定並如實記錄 verdict（預期多數規則為 `insufficient_sample`）。（P：跨策略配對比較 MUST 使用明確 mapping；P：kb-hybrid-gate-v1 判定 MUST 沿用最小樣本數與 CI 狀態機）驗證：gate 輸出與 evaluation-py 驗證命令。
