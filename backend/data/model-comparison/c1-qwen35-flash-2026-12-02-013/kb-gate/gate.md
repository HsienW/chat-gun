評測 endpoint 為北京，非部署區域；新加坡相容性與成本由 demo-predeploy-cost-and-packaging 驗證。

## c1-threshold-v1 · kb-eval · FAIL
費用幣別為 CNY（北京計價）。Faithfulness 未評估。

| strategy | split | metric | baseline | candidate | delta | split cases (baseline / candidate) | direction | tolerance / reference | result |
|---|---|---|---|---|---|---|---|---|---|
| vector_only | test | citationAccuracy | 1.0 | 0.9384615384615385 | -0.0615384615384615 | 28 / 28 | no_decrease | 0.0 | failed |
| vector_only | test | abstentionAccuracy | 1.0 | 1.0 | 0.0 | 28 / 28 | no_decrease | 0.0 | passed |
| vector_only | test | falseAbstentionRate | 0.3 | 0.35 | 0.05 | 28 / 28 | no_increase | 0.1 | passed |
| vector_only | test | recallAt5 | 0.8625 | 0.8625 | 0.0 | 28 / 28 | no_decrease | 0.1 | passed |
| vector_only | test | mrr | 0.7960416666666665 | 0.7960416666666665 | 0.0 | 28 / 28 | no_decrease | 0.1 | passed |
| vector_only | dev | citationAccuracy | 1.0 | 1.0 | 0.0 | 12 / 12 | no_decrease | 0.0 | passed |
| vector_only | dev | abstentionAccuracy | 1.0 | 1.0 | 0.0 | 12 / 12 | no_decrease | 0.0 | passed |
| vector_only | dev | falseAbstentionRate | 0.3333333333333333 | 0.3333333333333333 | 0.0 | 12 / 12 | no_increase | 0.1 | passed |
| vector_only | dev | recallAt5 | 0.8888888888888888 | 0.8888888888888888 | 0.0 | 12 / 12 | no_decrease | 0.1 | passed |
| vector_only | dev | mrr | 0.7444444444444445 | 0.7444444444444445 | 0.0 | 12 / 12 | no_decrease | 0.1 | passed |
| vector_rerank | test | citationAccuracy | 1.0 | 1.0 | 0.0 | 28 / 28 | no_decrease | 0.0 | passed |
| vector_rerank | test | abstentionAccuracy | 1.0 | 1.0 | 0.0 | 28 / 28 | no_decrease | 0.0 | passed |
| vector_rerank | test | falseAbstentionRate | 0.1 | 0.2 | 0.1 | 28 / 28 | no_increase | 0.1 | passed |
| vector_rerank | test | recallAt5 | 1.0 | 1.0 | 0.0 | 28 / 28 | no_decrease | 0.1 | passed |
| vector_rerank | test | mrr | 0.9166666666666666 | 0.9166666666666666 | 0.0 | 28 / 28 | no_decrease | 0.1 | passed |
| vector_rerank | dev | citationAccuracy | 1.0 | 1.0 | 0.0 | 12 / 12 | no_decrease | 0.0 | passed |
| vector_rerank | dev | abstentionAccuracy | 1.0 | 1.0 | 0.0 | 12 / 12 | no_decrease | 0.0 | passed |
| vector_rerank | dev | falseAbstentionRate | 0.1111111111111111 | 0.1111111111111111 | 0.0 | 12 / 12 | no_increase | 0.1 | passed |
| vector_rerank | dev | recallAt5 | 0.8888888888888888 | 0.8888888888888888 | 0.0 | 12 / 12 | no_decrease | 0.1 | passed |
| vector_rerank | dev | mrr | 0.8888888888888888 | 0.8888888888888888 | 0.0 | 12 / 12 | no_decrease | 0.1 | passed |

vector_only 設定模型 {'chat': 'qwen3.5-flash'}，provider 回報 ['qwen3.5-flash']。

vector_rerank 設定模型 {'chat': 'qwen3.5-flash'}，provider 回報 ['qwen3.5-flash']。
