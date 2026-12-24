# 執行摘要

## 實際完成內容與 Design 差異

知識庫新增 lexical 索引、ICU 斷詞器，以及 `bm25_only`、`hybrid`、`hybrid_rerank` 三種僅限評測的策略，並以預先凍結的 `kb-hybrid-gate-v1` 判定。程式與離線測試已由 PR #196 合併；本次提交的是 live 評測結果、`kb-threshold-v2` 與 OpenSpec 歸檔。

runtime 的 `kb_search` 預設檢索方式沒有改變。

兩組比較的判定都是 **INCONCLUSIVE，不是 PASS**：

| 比較（test 人工題） | 基準 Recall@5 | 候選 Recall@5 | 差異與 95% CI | 判定 |
|---|---|---|---|---|
| `vector_only` → `hybrid` | 0.394 | 0.672 | +0.278 [0.067, 0.500] | INCONCLUSIVE |
| `vector_rerank` → `hybrid_rerank` | 0.811 | 0.911 | +0.100 [0.000, 0.267] | INCONCLUSIVE |

各規則判定（題數 n，門檻 minN=10）：

| 規則 | n | `hybrid` | `hybrid_rerank` |
|---|---|---|---|
| 人工題整體 | 15 | pass | inconclusive |
| `sku_lookup` | 10 | pass | pass |
| `same_series` | 5 | insufficient_sample | insufficient_sample |
| `cross_lingual` | 5 | insufficient_sample | insufficient_sample |
| `multi_answer` | 5 | insufficient_sample | insufficient_sample |
| `cross_source` | 5 | insufficient_sample | insufficient_sample |

沒有任何規則判定為 fail。樣本不足是 proposal 已揭露的風險。

執行過程與計畫的差異：

- r4：Docker 未啟動，`hybrid` 與 `hybrid_rerank` 的 r1、r2 兩輪全部失敗，不納入比較。
- r7：PowerShell 與 npm 改變了參數，CLI 以預設值誤跑 `kb-eval-v1` 的 vector 策略並開啟 judge，不納入比較。r8 改用固定參數的啟動器。
- r8：`hybrid_rerank` 第 1 輪有一題 embedding 失敗，該輪作廢，以替補輪取代。
- 歸檔原定由 Codex 執行。Codex 額度不足，改由 CCR 依 Master 授權 `add-hybrid-retrieval-archive-ccr-01` 執行。

## 主要修改檔案

- `backend/data/knowledge-eval/thresholds/kb-threshold-v2.json`：新增 `bm25_only` 門檻，並原樣保留 v1 條目。
- `backend/data/knowledge-eval/results/`：dev 校準與 live 評測結果。
- `openspec/specs/` 下的 `governed-knowledge-retrieval`、`retrieval-evaluation`、`python-evaluation-analysis`：分別新增 6、6、3 項 Requirement。
- 本歸檔目錄。

## 驗證結果

有效輪數與判定所用的 run：

| 策略 | 有效輪數 | 結果目錄 |
|---|---|---|
| `bm25_only` | 3 | `2026-12-18-d8-live-2`、`-3`、`-4` |
| `hybrid` | 3（r8 嘗試 3 輪） | `2026-12-23-d8-hybrid-r8-1`、`-2`、`-3` |
| `hybrid_rerank` | 3（r8 嘗試 4 輪） | `2026-12-23-d8-hybrid-r8-2`、`-3`、`-replace-hybrid_rerank` |

- live 後通過：backend lint 與 build、ruff、mypy、OpenSpec 嚴格驗證。9 份有效 run 的跨語言重算一致。
- 歸檔時逐條比對：15 項新增 Requirement 與 delta 完全一致，既有 Requirement 沒有改動。
- Qwen 第三輪結果審查為 APPROVE，沒有 Blocker 或 Major。
- 本機 pytest 為 195 項通過、10 項失敗。失敗都來自 Windows 的 CRLF 換行，與新增的結果檔無關。
- **未執行**：live 之後沒有重跑 backend 完整測試，必須由 PR CI 驗證，CI 通過前不得合併。

## 接受的風險與理由

- 兩組判定都是 INCONCLUSIVE，不能作為切換 runtime 預設的依據。
- 累計費用上界為 CNY 2.65，核准上限為 CNY 6。此數字含同帳號同期的其他用量。
- backend 程式自離線審查後沒有變更，因此接受以 PR CI 補足完整測試。

## 未完成項目

- 人工 commit、push 與 PR 由 Master 處理。
- 評測 CLI 缺少參數時會以付費的預設值執行，應改為直接拒絕。另開 Change 處理。
- 歷史 fixture 需要以 `.gitattributes` 固定 LF 換行，消除 Windows 上的測試失敗。
- 若要得到明確判定，需另開 Change 增加人工題（`kb-eval-v3`）。

## 重要決策與取捨

- 門檻與 gate 在第一次 live run 前凍結，看到結果後沒有調整。
- 含作廢 run 的 `d8-live-2` 與 `r8-1` 目錄整份保留，讓失敗紀錄可追溯。
- 三個沒有可用比較資料的目錄只留在本機，不提交：
  - `kb-eval-v1-2026-12-22`
  - `kb-eval-v2-2026-12-19-d8-hybrid-r1`
  - `kb-eval-v2-2026-12-19-d8-hybrid-r2`

## Commit 建議

拆成三個 commit：`bm25_only` 門檻與校準結果、live 評測結果、OpenSpec 歸檔與主規格同步。Runtime 交接檔保存在本機。
