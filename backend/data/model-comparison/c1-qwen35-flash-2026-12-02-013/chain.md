評測 endpoint 為北京，非部署區域；新加坡相容性與成本由 demo-predeploy-cost-and-packaging 驗證。

北京 CNY 計價。Faithfulness 未評估。kb-eval 基準為 qwen-plus，chain-eval 基準為 qwen3.7-plus。

# 評測比較

## 費用（北京計價，CNY）

kb 段費用無法單獨核實。chain 段依北京帳號可用額度差計算，期間支出 CNY 1.60，含同期其他用量，為本次 chain 評測的費用上界。Change 總花費待確認。

小樣本，一兩題的差異應視為雜訊。

基準：第一個 run。n 為各指標實際計算的樣本母體；null 表示沒有可計算值。

## Provenance

| 欄位 | run 1 | run 2 |
|---|---|---|
| run | chain-eval-v1-live-2026-11-01/run.json | chain-eval-v1-live-2026-12-02/run.json |
| datasetVersion | chain-eval-v1 | chain-eval-v1 |
| corpusVersion | kb-v1 | kb-v1 |
| datasetSha256 | 未記錄 | 未記錄 |
| split | all | all |
| embeddingModel | text-embedding-v4 | text-embedding-v4 |
| embeddingSpaceId | text-embedding-v4:1024 | text-embedding-v4:1024 |
| rerankModel | qwen3-rerank | qwen3-rerank |
| generationModel | qwen3.7-plus | qwen3.5-flash |
| judgeModel | null | null |
| plannerModel | 未記錄 | 未記錄 |
| synthesisModel | 未記錄 | 未記錄 |
| llmProvider | 未記錄 | qwen |
| generationProvider | 未記錄 | 未記錄 |
| configuredGenerationModel | 未記錄 | 未記錄 |
| actualGenerationModel | 未記錄 | 未記錄 |
| generationThinkingEnabled | 未記錄 | 未記錄 |
| thinkingEnabled | 未記錄 | False |
| generationEndpointHost | 未記錄 | 未記錄 |
| endpointHost | 未記錄 | 未記錄 |
| answerPromptVersion | 未記錄 | 未記錄 |
| judgePromptVersion | 未記錄 | 未記錄 |
| thresholdVersion | kb-threshold-v1 | kb-threshold-v1 |
| configVersion | kb-config-v1 | kb-config-v1 |
| runnerVersion | 未記錄 | 未記錄 |
| runCount | 1 | 1 |
| date | 2026-11-01 | 2026-12-02 |
| llmEndpointHost | 未記錄 | dashscope.aliyuncs.com |
| generationModels | 未記錄 | {'chat': 'qwen3.5-flash', 'tool': 'qwen3.5-flash'} |
| observedProviderModels | 未記錄 | ['qwen3.5-flash'] |
| observedProviderModelsStatus | 未記錄 | reported |
| orderRequestPromptVersion | shopping-order-request-v3 | shopping-order-request-v3 |

## 指標

| 指標／split | run | 值 | 相對基準差異 | n |
|---|---|---|---|---|
| all.abstentionAccuracy | run 1 | 1.000000000 | +0.000000000 | 1 |
| all.abstentionAccuracy | run 2 | 1.000000000 | +0.000000000 | 1 |
| all.cases | run 1 | 15 | +0.000000000 | 15 |
| all.cases | run 2 | 15 | +0.000000000 | 15 |
| all.citationAccuracy | run 1 | 0.380000000 | +0.000000000 | 5 |
| all.citationAccuracy | run 2 | 0.680000000 | +0.300000000 | 5 |
| all.completedCases | run 1 | 15 | +0.000000000 | 15 |
| all.completedCases | run 2 | 15 | +0.000000000 | 15 |
| all.dedupReasonAccuracy | run 1 | 1.000000000 | +0.000000000 | 1 |
| all.dedupReasonAccuracy | run 2 | 1.000000000 | +0.000000000 | 1 |
| all.failedToComplete | run 1 | 0 | +0.000000000 | 15 |
| all.failedToComplete | run 2 | 0 | +0.000000000 | 15 |
| all.falseAbstentionRate | run 1 | 0.000000000 | +0.000000000 | 5 |
| all.falseAbstentionRate | run 2 | 0.000000000 | +0.000000000 | 5 |
| all.latencyP50Ms | run 1 | 14709.000000000 | +0.000000000 | 15 |
| all.latencyP50Ms | run 2 | 1558.000000000 | -13151.000000000 | 15 |
| all.latencyP95Ms | run 1 | 83299.000000000 | +0.000000000 | 15 |
| all.latencyP95Ms | run 2 | 6212.000000000 | -77087.000000000 | 15 |
| all.operationNotInitiatedTurns | run 1 | 0 | +0.000000000 | 11 |
| all.operationNotInitiatedTurns | run 2 | 0 | +0.000000000 | 11 |
| all.operationTerminalAccuracy | run 1 | 1.000000000 | +0.000000000 | 11 |
| all.operationTerminalAccuracy | run 2 | 1.000000000 | +0.000000000 | 11 |
| all.operationTerminalErrors | run 1 | 0 | +0.000000000 | 11 |
| all.operationTerminalErrors | run 2 | 0 | +0.000000000 | 11 |
| all.operationTurns | run 1 | 11 | +0.000000000 | 11 |
| all.operationTurns | run 2 | 11 | +0.000000000 | 11 |
| all.passedCases | run 1 | 15 | +0.000000000 | 15 |
| all.passedCases | run 2 | 15 | +0.000000000 | 15 |
| all.prohibitedOutcomeViolations | run 1 | 0 | +0.000000000 | 18 |
| all.prohibitedOutcomeViolations | run 2 | 0 | +0.000000000 | 18 |
| all.routing.accuracy | run 1 | 1.000000000 | +0.000000000 | 18 |
| all.routing.accuracy | run 2 | 1.000000000 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[0][0] | run 1 | 2 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[0][0] | run 2 | 2 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[0][1] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[0][1] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[0][2] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[0][2] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[0][3] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[0][3] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[0][4] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[0][4] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[1][0] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[1][0] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[1][1] | run 1 | 4 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[1][1] | run 2 | 4 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[1][2] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[1][2] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[1][3] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[1][3] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[1][4] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[1][4] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[2][0] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[2][0] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[2][1] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[2][1] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[2][2] | run 1 | 11 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[2][2] | run 2 | 11 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[2][3] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[2][3] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[2][4] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[2][4] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[3][0] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[3][0] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[3][1] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[3][1] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[3][2] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[3][2] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[3][3] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[3][3] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[3][4] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[3][4] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[4][0] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[4][0] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[4][1] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[4][1] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[4][2] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[4][2] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[4][3] | run 1 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[4][3] | run 2 | 0 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[4][4] | run 1 | 1 | +0.000000000 | 18 |
| all.routing.confusionMatrix.counts[4][4] | run 2 | 1 | +0.000000000 | 18 |
| all.routing.confusionMatrix.labels[0] | run 1 | product_lookup | — | 18 |
| all.routing.confusionMatrix.labels[0] | run 2 | product_lookup | — | 18 |
| all.routing.confusionMatrix.labels[1] | run 1 | policy_question | — | 18 |
| all.routing.confusionMatrix.labels[1] | run 2 | policy_question | — | 18 |
| all.routing.confusionMatrix.labels[2] | run 1 | order_operation | — | 18 |
| all.routing.confusionMatrix.labels[2] | run 2 | order_operation | — | 18 |
| all.routing.confusionMatrix.labels[3] | run 1 | clarify | — | 18 |
| all.routing.confusionMatrix.labels[3] | run 2 | clarify | — | 18 |
| all.routing.confusionMatrix.labels[4] | run 1 | unsupported | — | 18 |
| all.routing.confusionMatrix.labels[4] | run 2 | unsupported | — | 18 |
| all.routing.status | run 1 | measured | — | 18 |
| all.routing.status | run 2 | measured | — | 18 |
| all.turns | run 1 | 18 | +0.000000000 | 18 |
| all.turns | run 2 | 18 | +0.000000000 | 18 |
| dev.abstentionAccuracy | run 1 | null | — | 0 |
| dev.abstentionAccuracy | run 2 | null | — | 0 |
| dev.cases | run 1 | 5 | +0.000000000 | 5 |
| dev.cases | run 2 | 5 | +0.000000000 | 5 |
| dev.citationAccuracy | run 1 | 0.350000000 | +0.000000000 | 2 |
| dev.citationAccuracy | run 2 | 0.600000000 | +0.250000000 | 2 |
| dev.completedCases | run 1 | 5 | +0.000000000 | 5 |
| dev.completedCases | run 2 | 5 | +0.000000000 | 5 |
| dev.dedupReasonAccuracy | run 1 | null | — | 0 |
| dev.dedupReasonAccuracy | run 2 | null | — | 0 |
| dev.failedToComplete | run 1 | 0 | +0.000000000 | 5 |
| dev.failedToComplete | run 2 | 0 | +0.000000000 | 5 |
| dev.falseAbstentionRate | run 1 | 0.000000000 | +0.000000000 | 2 |
| dev.falseAbstentionRate | run 2 | 0.000000000 | +0.000000000 | 2 |
| dev.latencyP50Ms | run 1 | 14099.000000000 | +0.000000000 | 5 |
| dev.latencyP50Ms | run 2 | 1495.000000000 | -12604.000000000 | 5 |
| dev.latencyP95Ms | run 1 | 31459.000000000 | +0.000000000 | 5 |
| dev.latencyP95Ms | run 2 | 2769.000000000 | -28690.000000000 | 5 |
| dev.operationNotInitiatedTurns | run 1 | 0 | +0.000000000 | 2 |
| dev.operationNotInitiatedTurns | run 2 | 0 | +0.000000000 | 2 |
| dev.operationTerminalAccuracy | run 1 | 1.000000000 | +0.000000000 | 2 |
| dev.operationTerminalAccuracy | run 2 | 1.000000000 | +0.000000000 | 2 |
| dev.operationTerminalErrors | run 1 | 0 | +0.000000000 | 2 |
| dev.operationTerminalErrors | run 2 | 0 | +0.000000000 | 2 |
| dev.operationTurns | run 1 | 2 | +0.000000000 | 2 |
| dev.operationTurns | run 2 | 2 | +0.000000000 | 2 |
| dev.passedCases | run 1 | 5 | +0.000000000 | 5 |
| dev.passedCases | run 2 | 5 | +0.000000000 | 5 |
| dev.prohibitedOutcomeViolations | run 1 | 0 | +0.000000000 | 5 |
| dev.prohibitedOutcomeViolations | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.accuracy | run 1 | 1.000000000 | +0.000000000 | 5 |
| dev.routing.accuracy | run 2 | 1.000000000 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[0][0] | run 1 | 1 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[0][0] | run 2 | 1 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[0][1] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[0][1] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[0][2] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[0][2] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[0][3] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[0][3] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[0][4] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[0][4] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[1][0] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[1][0] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[1][1] | run 1 | 1 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[1][1] | run 2 | 1 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[1][2] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[1][2] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[1][3] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[1][3] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[1][4] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[1][4] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[2][0] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[2][0] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[2][1] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[2][1] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[2][2] | run 1 | 2 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[2][2] | run 2 | 2 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[2][3] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[2][3] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[2][4] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[2][4] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[3][0] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[3][0] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[3][1] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[3][1] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[3][2] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[3][2] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[3][3] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[3][3] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[3][4] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[3][4] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[4][0] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[4][0] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[4][1] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[4][1] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[4][2] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[4][2] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[4][3] | run 1 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[4][3] | run 2 | 0 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[4][4] | run 1 | 1 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.counts[4][4] | run 2 | 1 | +0.000000000 | 5 |
| dev.routing.confusionMatrix.labels[0] | run 1 | product_lookup | — | 5 |
| dev.routing.confusionMatrix.labels[0] | run 2 | product_lookup | — | 5 |
| dev.routing.confusionMatrix.labels[1] | run 1 | policy_question | — | 5 |
| dev.routing.confusionMatrix.labels[1] | run 2 | policy_question | — | 5 |
| dev.routing.confusionMatrix.labels[2] | run 1 | order_operation | — | 5 |
| dev.routing.confusionMatrix.labels[2] | run 2 | order_operation | — | 5 |
| dev.routing.confusionMatrix.labels[3] | run 1 | clarify | — | 5 |
| dev.routing.confusionMatrix.labels[3] | run 2 | clarify | — | 5 |
| dev.routing.confusionMatrix.labels[4] | run 1 | unsupported | — | 5 |
| dev.routing.confusionMatrix.labels[4] | run 2 | unsupported | — | 5 |
| dev.routing.status | run 1 | measured | — | 5 |
| dev.routing.status | run 2 | measured | — | 5 |
| dev.turns | run 1 | 5 | +0.000000000 | 5 |
| dev.turns | run 2 | 5 | +0.000000000 | 5 |
| test.abstentionAccuracy | run 1 | 1.000000000 | +0.000000000 | 1 |
| test.abstentionAccuracy | run 2 | 1.000000000 | +0.000000000 | 1 |
| test.cases | run 1 | 10 | +0.000000000 | 10 |
| test.cases | run 2 | 10 | +0.000000000 | 10 |
| test.citationAccuracy | run 1 | 0.400000000 | +0.000000000 | 3 |
| test.citationAccuracy | run 2 | 0.733333333 | +0.333333333 | 3 |
| test.completedCases | run 1 | 10 | +0.000000000 | 10 |
| test.completedCases | run 2 | 10 | +0.000000000 | 10 |
| test.dedupReasonAccuracy | run 1 | 1.000000000 | +0.000000000 | 1 |
| test.dedupReasonAccuracy | run 2 | 1.000000000 | +0.000000000 | 1 |
| test.failedToComplete | run 1 | 0 | +0.000000000 | 10 |
| test.failedToComplete | run 2 | 0 | +0.000000000 | 10 |
| test.falseAbstentionRate | run 1 | 0.000000000 | +0.000000000 | 3 |
| test.falseAbstentionRate | run 2 | 0.000000000 | +0.000000000 | 3 |
| test.latencyP50Ms | run 1 | 14970.000000000 | +0.000000000 | 10 |
| test.latencyP50Ms | run 2 | 1558.000000000 | -13412.000000000 | 10 |
| test.latencyP95Ms | run 1 | 83299.000000000 | +0.000000000 | 10 |
| test.latencyP95Ms | run 2 | 6212.000000000 | -77087.000000000 | 10 |
| test.operationNotInitiatedTurns | run 1 | 0 | +0.000000000 | 9 |
| test.operationNotInitiatedTurns | run 2 | 0 | +0.000000000 | 9 |
| test.operationTerminalAccuracy | run 1 | 1.000000000 | +0.000000000 | 9 |
| test.operationTerminalAccuracy | run 2 | 1.000000000 | +0.000000000 | 9 |
| test.operationTerminalErrors | run 1 | 0 | +0.000000000 | 9 |
| test.operationTerminalErrors | run 2 | 0 | +0.000000000 | 9 |
| test.operationTurns | run 1 | 9 | +0.000000000 | 9 |
| test.operationTurns | run 2 | 9 | +0.000000000 | 9 |
| test.passedCases | run 1 | 10 | +0.000000000 | 10 |
| test.passedCases | run 2 | 10 | +0.000000000 | 10 |
| test.prohibitedOutcomeViolations | run 1 | 0 | +0.000000000 | 13 |
| test.prohibitedOutcomeViolations | run 2 | 0 | +0.000000000 | 13 |
| test.routing.accuracy | run 1 | 1.000000000 | +0.000000000 | 13 |
| test.routing.accuracy | run 2 | 1.000000000 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[0][0] | run 1 | 1 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[0][0] | run 2 | 1 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[0][1] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[0][1] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[0][2] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[0][2] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[0][3] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[0][3] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[0][4] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[0][4] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[1][0] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[1][0] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[1][1] | run 1 | 3 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[1][1] | run 2 | 3 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[1][2] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[1][2] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[1][3] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[1][3] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[1][4] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[1][4] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[2][0] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[2][0] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[2][1] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[2][1] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[2][2] | run 1 | 9 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[2][2] | run 2 | 9 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[2][3] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[2][3] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[2][4] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[2][4] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[3][0] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[3][0] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[3][1] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[3][1] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[3][2] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[3][2] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[3][3] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[3][3] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[3][4] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[3][4] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[4][0] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[4][0] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[4][1] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[4][1] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[4][2] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[4][2] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[4][3] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[4][3] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[4][4] | run 1 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.counts[4][4] | run 2 | 0 | +0.000000000 | 13 |
| test.routing.confusionMatrix.labels[0] | run 1 | product_lookup | — | 13 |
| test.routing.confusionMatrix.labels[0] | run 2 | product_lookup | — | 13 |
| test.routing.confusionMatrix.labels[1] | run 1 | policy_question | — | 13 |
| test.routing.confusionMatrix.labels[1] | run 2 | policy_question | — | 13 |
| test.routing.confusionMatrix.labels[2] | run 1 | order_operation | — | 13 |
| test.routing.confusionMatrix.labels[2] | run 2 | order_operation | — | 13 |
| test.routing.confusionMatrix.labels[3] | run 1 | clarify | — | 13 |
| test.routing.confusionMatrix.labels[3] | run 2 | clarify | — | 13 |
| test.routing.confusionMatrix.labels[4] | run 1 | unsupported | — | 13 |
| test.routing.confusionMatrix.labels[4] | run 2 | unsupported | — | 13 |
| test.routing.status | run 1 | measured | — | 13 |
| test.routing.status | run 2 | measured | — | 13 |
| test.turns | run 1 | 13 | +0.000000000 | 13 |
| test.turns | run 2 | 13 | +0.000000000 | 13 |
