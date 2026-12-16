事後套用新定義的分析，不改變當時決策。qwen-plus／qwen3.7-plus 僅作歷史紀錄，未來基準以 qwen3.5-flash 量測。
## c1-threshold-v2 · chain-eval · INCONCLUSIVE（6 條規則，未做多重比較校正）
舊定義 citationAccuracy 為 evidence precision。

| 策略 | split | 指標 | 基準 (n) 與 95% CI | 候選 (n) 與 95% CI | 差異 | 差異 95% CI | 方向 | 容差或參考值 | minN | 判定 |
|---|---|---|---|---|---|---|---|---|---|---|
| chain | test | routing.accuracy | 1.0 (10) [1.000000, 1.000000] | 1.0 (10) [1.000000, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.05 | 30 | insufficient_sample |
| chain | test | citationAccuracy | 0.4 (2) [0.350000, 0.500000] 不穩定 | 0.733333 (2) [0.600000, 1.000000] 不穩定 | 0.333333 | [0.250000, 0.500000] 不穩定 區間僅供參考 | no_decrease | 0.05 | 30 | insufficient_sample |
| chain | test | abstentionAccuracy | 1.0 (1) [1.000000, 1.000000] 不穩定 | 1.0 (1) [1.000000, 1.000000] 不穩定 | 0.0 | [0.000000, 0.000000] 不穩定 區間僅供參考 | no_decrease | 0.05 | 30 | insufficient_sample |
| chain | dev | routing.accuracy | 1.0 (5) [1.000000, 1.000000] | 1.0 (5) [1.000000, 1.000000] | 0.0 | [0.000000, 0.000000] 區間僅供參考 | no_decrease | 0.05 | 30 | insufficient_sample |
| chain | dev | citationAccuracy | 0.35 (2) [0.200000, 0.500000] 不穩定 | 0.6 (2) [0.200000, 1.000000] 不穩定 | 0.25 | [0.000000, 0.500000] 不穩定 區間僅供參考 | no_decrease | 0.05 | 30 | insufficient_sample |
| chain | all | prohibitedOutcomeViolations | 0.0 (15) 不適用 | 0.0 (15) 不適用 | 0.0 | 不適用 區間僅供參考 | equals | 0.0 | 30 | insufficient_sample |

chain 基準／候選 run 數為 1／1，B=10000。雜湊未完整記錄，無法驗證完整資料集。各規則的種子與略過次數見 gate.json。
