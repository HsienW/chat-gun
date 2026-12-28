# Chat Gun 離線評測分析

Python 3.12 + uv；import 套件為 `chat_gun_eval`。在此目錄執行：

```sh
uv sync --locked
uv run --locked chat-gun-eval --help
uv run --locked chat-gun-eval parity ../backend/data/knowledge-eval/results ../backend/data/research-eval/results ../backend/data/commerce-eval/results
uv run --locked chat-gun-eval compare ../backend/data/knowledge-eval/results/kb-eval-v1-2026-10-27-r2/run-vector_only.json ../backend/data/knowledge-eval/results/kb-eval-v1-2026-10-27-r2/run-vector_rerank.json --output examples/kb-comparison.md
```

`parity` 與 `compare` 接受明確指定的 run 檔或目錄。目錄只尋找其本身及下一層的 `run-*.json`（kb-eval、research-eval）與 chain-eval 的 `run.json`，每份 run 讀取同層 `provenance.json`，不搜尋 repo。輸入必要欄位／型別／封閉集合錯誤會回報檔名與欄位路徑；未知新增欄位容許。讀取模型版本為 `evaluation-analysis@1`，不要求歷史 TS 檔案補寫欄位。

比較至少兩份同類型 run，第一份是基準。datasetVersion 不同（kb 另檢查 corpusVersion）會拒絕；只有明確使用 `--allow-cross-version` 才允許，標題會標示「跨資料集版本」。報告包含 summary 全部葉節點、差異、各指標樣本數及已知 provenance 欄位；缺少欄位顯示「未記錄」，不推測模型或設定。時間只取自 provenance，沒有執行時間戳。報告不含逐題 question、answer 或 evidence。範例為同一 kb 資料集的 retrieval 策略比較，不代表統計顯著或線上產品品質。

## 重複執行的波動

[評測總覽](../docs/evaluation.md)整理了資料集、歷史判定與實驗限制。以下用三次同設定的有效執行重建 [KB v2 波動報告](../backend/data/knowledge-eval/repeatability/kb-eval-v2-2026-12-06/report.json)，輸出到新的目錄。r2 的 `vector_rerank` 有一題未完成，因此整組比較採 r1、r3、r4。

```sh
root=../backend/data/knowledge-eval/results
uv run --locked chat-gun-eval repeatability \
  "$root/kb-eval-v2-2026-12-06-r1" "$root/kb-eval-v2-2026-12-06-r3" "$root/kb-eval-v2-2026-12-06-r4" \
  --thresholds src/chat_gun_eval/c1-threshold-v1.json --output ./kb-repeatability
```

`kb-repeatability/report.json` 列出各策略的指標範圍與不穩定題目。三次執行只反映觀察到的波動，不能推定未來變異上限。

## Pareto 前沿

`pareto` **只報告不判定**。合法輸入一律回傳 0，不依前沿結果決定是否上線。以下指令用兩筆已錄的舊 run 重現 [Markdown](examples/kb-pareto/pareto.md) 與 [JSON](examples/kb-pareto/pareto.json) 範例。

```sh
uv run --locked chat-gun-eval pareto --definition examples/kb-pareto-v1.json --config vector ../backend/data/knowledge-eval/results/kb-eval-v2-2026-12-06-r1/run-vector_only.json --config rerank ../backend/data/knowledge-eval/results/kb-eval-v2-2026-12-06-r1/run-vector_rerank.json --output examples/kb-pareto --seed 42
```

每個 `--config` 後接唯一標籤和一個以上的 run 檔或目錄。至少提供兩個配置，同一筆 run 只能使用一次。每組的重複 run 必須有相同的執行身分。各配置必須使用相同評測類型、資料集版本、內容雜湊與題目分組，且所有 run 都須可發布並通過 `parity`。輸入錯誤會以非零結束碼退出，保留原有輸出。

[前沿定義範例](examples/kb-pareto-v1.json) 遵循 [JSON Schema](src/chat_gun_eval/pareto-v1.schema.json)。所有欄位必填，不接受其他鍵。

| 欄位 | 意義 |
|---|---|
| `version` | 固定為 `pareto@1` |
| `evaluation` | `kb`、`chain` 或 `research` |
| `split` | `dev`、`test` 或 `all`。research 只支援 `all` |
| `quality` | `stats` 可計算信賴區間的比率路徑，如 `test.recallAt5` 或 research 的 `citation.answerPassRate.rate` |
| `direction` | `higher_is_better` 或 `lower_is_better`，由定義明示 |

品質沿用 `stats` 的重複 run 點估計與 95% bootstrap 區間。可用 `--seed` 固定種子。延遲先計算各 run 已完成題目的 P95，成本先計算各 run 每題平均受測系統費用。這兩維都取各次結果的 nearest-rank 中位數，越低越好。區間或範圍不重疊才標示超出雜訊。N 小於 3 時提醒重複不足，任一側只有一次時不評估延遲與成本雜訊。

只有全部 run 都記錄用量、該分組每題受測系統成本完整，且單價表 SHA-256 相同，才納入成本。若指定 `--price-table prices.json`，檔案內容須為與 `USAGE_PRICE_TABLE_JSON` 同格式的單價陣列，所有 run 會用它重新計價。缺少 token 不採用估算值。任一配置不完整時，整份報告改用品質與延遲，並列出涉及的配置與 run。沒有呼叫的題目計為零，舊 run 未記錄用量則不補零。

費用來自 run 內計量（provider 回報 token × 單價表），金額以單一幣別的百萬分之一表示。評分 judge 與準備用量各自列在 run 摘要，不計入前沿成本。thinking、快取、折扣和免費額度都可能造成帳單差異，請以 console 實際費用為準。

## 混合檢索配對

跨策略分析使用 `paired` 或 `gate`，每組策略都要明確指定 `--mapping 基準:候選`。
支援 `vector_only:hybrid`、`vector_rerank:hybrid_rerank`，以及只供診斷的 `vector_only:bm25_only`。
基準只使用既有 r1、r3、r4 的對應 run 檔。指定單一策略時請傳入檔名，避免載入同目錄其他策略。
兩側的模型、題目、分層與資料集身分必須相符。校準、未完成或 lexical 降級的結果不能發布。

以下命令只分析已有的結果。A1、A3、A4 代表基準檔，B1、B2、B3 代表三次獨立候選 run 的檔案路徑。

```sh
uv run --locked chat-gun-eval paired --baseline "$A1" "$A3" "$A4" --candidate "$B1" "$B2" "$B3" --mapping vector_only:hybrid --output paired.json
uv run --locked chat-gun-eval gate "$A1" "$B1" --extra-baseline "$A3" --extra-baseline "$A4" --extra-candidate "$B2" --extra-candidate "$B3" --mapping vector_only:hybrid --thresholds src/chat_gun_eval/kb-hybrid-gate-v1.json --output hybrid-verdict
```

gate 只以 test 人工可回答題整體的 Recall@5 檢驗提升。標籤分層只檢驗非劣性。
雜湊以 UTF-8、LF 計算。既有 parity 例外仍採原始檔案位元組，Windows 驗證環境需保留 Git 的 LF。

## 切片配對報告

`slices` 用既有 kb-eval run 檢查哪些題型的指標變動較大。以下以同策略重複執行的結果為例，請指定尚不存在的輸出目錄。

```sh
root=../backend/data/knowledge-eval/results
uv run --locked chat-gun-eval slices \
  --baseline "$root/kb-eval-v2-2026-12-06-r1/run-vector_only.json" \
             "$root/kb-eval-v2-2026-12-06-r3/run-vector_only.json" \
             "$root/kb-eval-v2-2026-12-06-r4/run-vector_only.json" \
  --candidate "$root/kb-eval-v2-2026-12-06-r2/run-vector_only.json" \
  --output ./slices-report
```

`slices.json` 和 `slices.md` 分別列出 dev、test 的整體、來源、標籤和來源與標籤的交集。一題可能落在多個切片。每格列出兩側有效題數、點估計、95% 區間與配對差異（候選減基準）。任一側沒有適用題目時，仍列出另一側可估計的結果。預設逐題重抽 10,000 次，可用 `--draws` 調整，或用 `--seed` 指定種子。樣本數低於 `--min-n`（預設 30）時，區間僅供參考。兩個計數參數都須為正整數。

開頭的比較次數只計入有差異區間的格子，包含標記「不穩定」的格子。未做多重比較校正，切片結果僅供診斷，不構成門檻判定或提升判定。成功產生報告時結束碼固定為 0。

跨策略須明列 `--mapping`，只支援 `vector_only:hybrid`、`vector_rerank:hybrid_rerank` 和 `vector_only:bm25_only`，沿用上節的基準與身分檢查。`cross_lingual` 使用未翻譯的原始問題，結果不代表線上跨語言品質。

## 指標與 parity

kb-eval 的計分以 `backend/src/knowledge/evaluation/{runner,scorers,stage-latency}.ts` 為準，research-eval 與 commerce 的 chain-eval 則分別以 [research/scoring.ts](../backend/src/evaluation/research/scoring.ts) 與 [commerce/chain-scoring.ts](../backend/src/evaluation/commerce/chain-scoring.ts) 為準。Python 原始碼註明對應函式；不修改 TS 或評測結果。Research 會由 observations 重算 citation／refusal／clarify，再重算 summary；沒有執行 rerank／citation guard 時省略相應摘要。

- 分母、split、失敗排除、空集合 null 與 nearest-rank percentile 沿用 TS。
- 比率以絕對誤差 `1e-9` 比對，不使用相對誤差；計數、percentile 與其他數值要求完全相同。缺少欄位與 null 不同。
- 所有已錄 run 均納入 pytest 與 CI parity。`src/chat_gun_eval/exceptions.json` 是具名、綁定 SHA-256 的早期 run 例外：只允許經提交紀錄證明尚未存在的摘要欄位。舊指標仍全部比較，不能豁免整份 run、篡改的檔案或放寬誤差。新增例外必須附原因、來源提交與窄化欄位清單，經審查後才可加入。
- 比較報告展示已錄摘要；parity 是獨立的真偽檢查。發現不一致時應先調查，不應將比較報告當成已通過 parity 的證明。

## 生成模型品質 gate

`gate` 對 kb-eval 或 chain-eval 做純離線的確定性判定。第一個目錄是基準 run，第二個是同類型的候選 run。以下範例比較兩次已錄製的 chain-eval：

```sh
uv run --locked chat-gun-eval gate \
  ../backend/data/commerce-eval/results/chain-eval-v1-live-2026-11-01 \
  ../backend/data/commerce-eval/results/chain-eval-v1-live-2026-12-02 \
  --output ./chain-gate
```

`--thresholds` 預設使用套件內的版本化門檻定義 [c1-threshold-v1.json](src/chat_gun_eval/c1-threshold-v1.json)，其格式見 [JSON Schema](src/chat_gun_eval/c1-threshold.schema.json)。`--expected-model` 預設為 `qwen3.5-flash`；核對 kb fallback 時使用 `--expected-model qwen3.7-plus`。

`--output` 指定結果目錄，產出機器可讀的 `gate.json` 與逐條列出指標、容差和判定的 `gate.md`。結束碼為 `0`（PASS）、`1`（FAIL）、`2`（輸入錯誤）或 `3`（INCONCLUSIVE）。

## 統計摘要與事後重判

在 `evaluation-py` 執行。下列範例使用既有 chain-eval，請為重判選擇尚未存在的輸出目錄。

```sh
a=../backend/data/commerce-eval/results/chain-eval-v1-live-2026-11-01
b=../backend/data/commerce-eval/results/chain-eval-v1-live-2026-12-02
uv run --locked chat-gun-eval stats "$a" --output baseline.json
uv run --locked chat-gun-eval paired --baseline "$a" --candidate "$b" --output paired.json
uv run --locked chat-gun-eval gate "$a" "$b" --historical --thresholds src/chat_gun_eval/c1-threshold-v2.json --output rejudge
```

`stats` 和 `paired` 每側可指定多個檔案或目錄。KB 依策略分組，research 每側指定同臂的 run 檔。v2 gate 用可重複的 `--extra-baseline`、`--extra-candidate` 加入同設定重跑。單側題目與 split 須一致。每題先平均可計分的分子和分母，再以題目或完整案例為單位重抽。單次執行的 runRange 為 null。二元欄位按題採多數決，平手或含 null 時列入 skipped。b 是基準對而候選錯，c 反之。

預設 B=10000，取第 2.5 與 97.5 百分位。種子取排序後的 run 識別、指標路徑、門檻版本組成的緊湊 JSON 陣列之 SHA-256 前 8 bytes（大端序）。摘要與配對版本為 none，可用 `--seed` 指定種子或 `--draws 0` 只驗證點估計。區間略過超過 5% 時標記不穩定，不能據此通過 CI 門檻。

`--historical` 在報告開頭標明事後分析。早期 KB 基準缺少 datasetSha256，僅此模式允許單側缺雜湊，且須完整核對題號、split、預期類別與題文。兩側已記錄的雜湊不同時一律拒絕。歷史 chain 的 citationAccuracy 採 evidence precision。未記錄的雜湊不代表已證明資料集相同。

## 品質門檻

```sh
uv run --locked ruff format --check .
uv run --locked ruff check .
uv run --locked mypy
uv run --locked pytest
```

GitHub Actions 的 Python workflow 以 uv.lock 安裝相依，執行以上門檻及全部已錄 parity。測試包含網路封鎖、輸入雜湊／mtime、CLI 錯誤、具名例外、deterministic 報告與中斷時保留原檔。輸出先寫入同目錄暫存檔，再原子改名；正常失敗或 KeyboardInterrupt 會清理暫存檔，且禁止覆寫所選輸入檔。

本機結果目錄內的未追蹤 run 也會納入本機檢查；CI 只能檢查 checkout 中實際存在的結果。例外清單中未出現在 checkout 的具名檔案不會套用任何豁免，既有 run 的比對不受影響。

執行相依只有 pydantic；不 import 網路／模型 SDK、不連模型、資料庫或網路、不讀環境 secret 檔。安裝 Python 或依賴可能需要下載；完成安裝後分析可離線執行。
