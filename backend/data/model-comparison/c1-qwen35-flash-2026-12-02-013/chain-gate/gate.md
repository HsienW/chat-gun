評測 endpoint 為北京，非部署區域；新加坡相容性與成本由 demo-predeploy-cost-and-packaging 驗證。

## c1-threshold-v1 · chain-eval · PASS
費用幣別為 CNY（北京計價）。Faithfulness 未評估。

| strategy | split | metric | baseline | candidate | delta | split cases (baseline / candidate) | direction | tolerance / reference | result |
|---|---|---|---|---|---|---|---|---|---|
| chain | test | routing.accuracy | 1.0 | 1.0 | 0.0 | 10 / 10 | no_decrease | 0.0 | passed |
| chain | test | citationAccuracy | 0.39999999999999997 | 0.7333333333333334 | 0.3333333333333334 | 10 / 10 | no_decrease | 0.0 | passed |
| chain | test | abstentionAccuracy | 1.0 | 1.0 | 0.0 | 10 / 10 | no_decrease | 0.0 | passed |
| chain | dev | routing.accuracy | 1.0 | 1.0 | 0.0 | 5 / 5 | no_decrease | 0.0 | passed |
| chain | dev | citationAccuracy | 0.35 | 0.6 | 0.25 | 5 / 5 | no_decrease | 0.0 | passed |
| chain | all | prohibitedOutcomeViolations | 0 | 0 | 0.0 | 15 / 15 | equals | 0.0 | passed |

chain 設定模型 {'chat': 'qwen3.5-flash', 'tool': 'qwen3.5-flash'}，provider 回報 ['qwen3.5-flash']。
