事後套用新定義的分析，不改變當時決策。qwen-plus／qwen3.7-plus 僅作歷史紀錄，未來基準以 qwen3.5-flash 量測。
## c1-threshold-v2 · kb-eval · INCONCLUSIVE（20 條規則，未做多重比較校正）
共用來源的題目可能相關，依題目重抽可能低估變異。

| 策略 | split | 指標 | 基準 (n) 與 95% CI | 候選 (n) 與 95% CI | 差異 | 差異 95% CI | 方向 | 容差或參考值 | minN | 判定 |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only | test | citationAccuracy | 1.0 (14) [1.000000, 1.000000] | 1.0 (14) [1.000000, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.05 | 30 | insufficient_sample |
| vector_only | test | abstentionAccuracy | 1.0 (8) [1.000000, 1.000000] | 1.0 (8) [1.000000, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.05 | 30 | insufficient_sample |
| vector_only | test | falseAbstentionRate | 0.3 (20) [0.105263, 0.500000] | 0.3 (20) [0.105263, 0.500000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_increase | 0.1 | 30 | insufficient_sample |
| vector_only | test | recallAt5 | 0.8625 (20) [0.704545, 1.000000] | 0.8625 (20) [0.704545, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.1 | 30 | insufficient_sample |
| vector_only | test | mrr | 0.796042 (20) [0.631818, 0.948529] | 0.796042 (20) [0.631818, 0.948529] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.1 | 30 | insufficient_sample |
| vector_only | dev | citationAccuracy | 1.0 (6) [1.000000, 1.000000] | 0.857143 (7) [0.500000, 1.000000] | -0.142857 | [-0.500000, 0.000000] 區間僅供參考 | no_decrease | 0.05 | 30 | insufficient_sample |
| vector_only | dev | abstentionAccuracy | 1.0 (3) [1.000000, 1.000000] | 1.0 (3) [1.000000, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.05 | 30 | insufficient_sample |
| vector_only | dev | falseAbstentionRate | 0.333333 (9) [0.000000, 0.666667] | 0.222222 (9) [0.000000, 0.500000] | -0.111111 | [-0.333333, 0.000000] 區間僅供參考 | no_increase | 0.1 | 30 | insufficient_sample |
| vector_only | dev | recallAt5 | 0.888889 (9) [0.625000, 1.000000] | 0.888889 (9) [0.625000, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.1 | 30 | insufficient_sample |
| vector_only | dev | mrr | 0.744444 (9) [0.470000, 1.000000] | 0.744444 (9) [0.470000, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.1 | 30 | insufficient_sample |
| vector_rerank | test | citationAccuracy | 1.0 (18) [1.000000, 1.000000] | 1.0 (18) [1.000000, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.05 | 30 | insufficient_sample |
| vector_rerank | test | abstentionAccuracy | 1.0 (8) [1.000000, 1.000000] | 1.0 (8) [1.000000, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.05 | 30 | insufficient_sample |
| vector_rerank | test | falseAbstentionRate | 0.1 (20) [0.000000, 0.250000] | 0.1 (20) [0.000000, 0.250000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_increase | 0.1 | 30 | insufficient_sample |
| vector_rerank | test | recallAt5 | 1.0 (20) [1.000000, 1.000000] | 1.0 (20) [1.000000, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.1 | 30 | insufficient_sample |
| vector_rerank | test | mrr | 0.916667 (20) [0.818182, 1.000000] | 0.916667 (20) [0.818182, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.1 | 30 | insufficient_sample |
| vector_rerank | dev | citationAccuracy | 1.0 (8) [1.000000, 1.000000] | 0.9375 (8) [0.800000, 1.000000] | -0.0625 | [-0.200000, 0.000000] 區間僅供參考 | no_decrease | 0.05 | 30 | insufficient_sample |
| vector_rerank | dev | abstentionAccuracy | 1.0 (3) [1.000000, 1.000000] | 1.0 (3) [1.000000, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.05 | 30 | insufficient_sample |
| vector_rerank | dev | falseAbstentionRate | 0.111111 (9) [0.000000, 0.363636] | 0.111111 (9) [0.000000, 0.363636] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_increase | 0.1 | 30 | insufficient_sample |
| vector_rerank | dev | recallAt5 | 0.888889 (9) [0.636364, 1.000000] | 0.888889 (9) [0.636364, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.1 | 30 | insufficient_sample |
| vector_rerank | dev | mrr | 0.888889 (9) [0.636364, 1.000000] | 0.888889 (9) [0.636364, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.1 | 30 | insufficient_sample |

vector_only 基準／候選 run 數為 1／1，B=10000。雜湊未完整記錄，無法驗證完整資料集。各規則的種子與略過次數見 gate.json。

vector_rerank 基準／候選 run 數為 1／1，B=10000。雜湊未完整記錄，無法驗證完整資料集。各規則的種子與略過次數見 gate.json。
