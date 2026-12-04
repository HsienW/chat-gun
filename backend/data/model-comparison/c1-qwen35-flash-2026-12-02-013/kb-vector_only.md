評測 endpoint 為北京，非部署區域；新加坡相容性與成本由 demo-predeploy-cost-and-packaging 驗證。

北京 CNY 計價。Faithfulness 未評估。kb-eval 基準為 qwen-plus，chain-eval 基準為 qwen3.7-plus。

# 評測比較

## 費用（北京計價，CNY）

kb 段費用無法單獨核實。chain 段依北京帳號可用額度差計算，期間支出 CNY 1.60，含同期其他用量，為本次 chain 評測的費用上界。Change 總花費待確認。

## 檢索指標

基準 chunking 版本為「未記錄」。本策略的 dev、test 與整體 Recall@5、MRR 相對基準差異均為 0。各 split 的實際值見指標表。

小樣本，一兩題的差異應視為雜訊。

基準：第一個 run。n 為各指標實際計算的樣本母體；null 表示沒有可計算值。

## Provenance

| 欄位 | run 1 | run 2 |
|---|---|---|
| run | kb-eval-v1-2026-10-27-r2/run-vector_only.json | kb-eval-v1-2026-11-29-r2/run-vector_only.json |
| datasetVersion | kb-eval-v1 | kb-eval-v1 |
| corpusVersion | kb-v1 | kb-v1 |
| datasetSha256 | 未記錄 | 420c787fb612a60a6edd72a838c34dbfe2a4a3d4f1b328b989e326e563b3f88d |
| split | all | all |
| embeddingModel | text-embedding-v4 | text-embedding-v4 |
| embeddingSpaceId | text-embedding-v4:1024 | text-embedding-v4:1024 |
| rerankModel | qwen3-rerank | qwen3-rerank |
| generationModel | qwen-plus | qwen3.5-flash |
| judgeModel | qwen-max | null |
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
| answerPromptVersion | kb-answer-v1 | kb-answer-v1 |
| judgePromptVersion | kb-faithfulness-v1 | null |
| thresholdVersion | kb-threshold-v1 | kb-threshold-v1 |
| configVersion | kb-config-v1 | kb-config-v1 |
| runnerVersion | 未記錄 | 未記錄 |
| runCount | 1 | 1 |
| date | 2026-10-27 | 2026-11-30 |
| llmEndpointHost | 未記錄 | dashscope.aliyuncs.com |
| generationModels | 未記錄 | {'chat': 'qwen3.5-flash'} |
| observedProviderModels | 未記錄 | ['qwen3.5-flash'] |
| observedProviderModelsStatus | 未記錄 | reported |
| orderRequestPromptVersion | 未記錄 | 未記錄 |
| chunkingPolicyVersion | 未記錄 | 未記錄 |

## 指標

| 指標／split | run | 值 | 相對基準差異 | n |
|---|---|---|---|---|
| all.abstainCases | run 1 | 11 | +0.000000000 | 40 |
| all.abstainCases | run 2 | 11 | +0.000000000 | 40 |
| all.abstentionAccuracy | run 1 | 1.000000000 | +0.000000000 | 11 |
| all.abstentionAccuracy | run 2 | 1.000000000 | +0.000000000 | 11 |
| all.answerableCases | run 1 | 29 | +0.000000000 | 40 |
| all.answerableCases | run 2 | 29 | +0.000000000 | 40 |
| all.cases | run 1 | 40 | +0.000000000 | 40 |
| all.cases | run 2 | 40 | +0.000000000 | 40 |
| all.citationAccuracy | run 1 | 1.000000000 | +0.000000000 | 20 |
| all.citationAccuracy | run 2 | 0.957894737 | -0.042105263 | 19 |
| all.degradedCases | run 1 | 未記錄 | — | 40 |
| all.degradedCases | run 2 | 0 | — | 40 |
| all.faithfulness | run 1 | 0.975000000 | +0.000000000 | 20 |
| all.faithfulness | run 2 | null | — | 0 |
| all.falseAbstentionRate | run 1 | 0.310344828 | +0.000000000 | 29 |
| all.falseAbstentionRate | run 2 | 0.344827586 | +0.034482759 | 29 |
| all.latencyP50Ms | run 1 | 1944.000000000 | +0.000000000 | 40 |
| all.latencyP50Ms | run 2 | 1460.000000000 | -484.000000000 | 40 |
| all.latencyP95Ms | run 1 | 3121.000000000 | +0.000000000 | 40 |
| all.latencyP95Ms | run 2 | 2060.000000000 | -1061.000000000 | 40 |
| all.mrr | run 1 | 0.780028736 | +0.000000000 | 29 |
| all.mrr | run 2 | 0.780028736 | +0.000000000 | 29 |
| all.recallAt5 | run 1 | 0.870689655 | +0.000000000 | 29 |
| all.recallAt5 | run 2 | 0.870689655 | +0.000000000 | 29 |
| all.retrievalP50Ms | run 1 | 未記錄 | — | 0 |
| all.retrievalP50Ms | run 2 | 493.000000000 | — | 40 |
| all.retrievalP95Ms | run 1 | 未記錄 | — | 0 |
| all.retrievalP95Ms | run 2 | 747.000000000 | — | 40 |
| all.stageLatency.embedding.completed | run 1 | 未記錄 | — | 40 |
| all.stageLatency.embedding.completed | run 2 | 40 | — | 40 |
| all.stageLatency.embedding.failed | run 1 | 未記錄 | — | 40 |
| all.stageLatency.embedding.failed | run 2 | 0 | — | 40 |
| all.stageLatency.embedding.notRun | run 1 | 未記錄 | — | 40 |
| all.stageLatency.embedding.notRun | run 2 | 0 | — | 40 |
| all.stageLatency.embedding.p50Ms | run 1 | 未記錄 | — | 0 |
| all.stageLatency.embedding.p50Ms | run 2 | 432.000000000 | — | 40 |
| all.stageLatency.embedding.p95Ms | run 1 | 未記錄 | — | 0 |
| all.stageLatency.embedding.p95Ms | run 2 | 696.000000000 | — | 40 |
| all.stageLatency.embedding.unmeasured | run 1 | 未記錄 | — | 40 |
| all.stageLatency.embedding.unmeasured | run 2 | 0 | — | 40 |
| all.stageLatency.generation.completed | run 1 | 未記錄 | — | 40 |
| all.stageLatency.generation.completed | run 2 | 27 | — | 40 |
| all.stageLatency.generation.failed | run 1 | 未記錄 | — | 40 |
| all.stageLatency.generation.failed | run 2 | 0 | — | 40 |
| all.stageLatency.generation.notRun | run 1 | 未記錄 | — | 40 |
| all.stageLatency.generation.notRun | run 2 | 13 | — | 40 |
| all.stageLatency.generation.p50Ms | run 1 | 未記錄 | — | 0 |
| all.stageLatency.generation.p50Ms | run 2 | 1145.000000000 | — | 27 |
| all.stageLatency.generation.p95Ms | run 1 | 未記錄 | — | 0 |
| all.stageLatency.generation.p95Ms | run 2 | 1702.000000000 | — | 27 |
| all.stageLatency.generation.unmeasured | run 1 | 未記錄 | — | 40 |
| all.stageLatency.generation.unmeasured | run 2 | 0 | — | 40 |
| all.stageLatency.judge.completed | run 1 | 未記錄 | — | 40 |
| all.stageLatency.judge.completed | run 2 | 0 | — | 40 |
| all.stageLatency.judge.failed | run 1 | 未記錄 | — | 40 |
| all.stageLatency.judge.failed | run 2 | 0 | — | 40 |
| all.stageLatency.judge.notRun | run 1 | 未記錄 | — | 40 |
| all.stageLatency.judge.notRun | run 2 | 40 | — | 40 |
| all.stageLatency.judge.p50Ms | run 1 | 未記錄 | — | 0 |
| all.stageLatency.judge.p50Ms | run 2 | null | — | 0 |
| all.stageLatency.judge.p95Ms | run 1 | 未記錄 | — | 0 |
| all.stageLatency.judge.p95Ms | run 2 | null | — | 0 |
| all.stageLatency.judge.unmeasured | run 1 | 未記錄 | — | 40 |
| all.stageLatency.judge.unmeasured | run 2 | 0 | — | 40 |
| all.stageLatency.recall.completed | run 1 | 未記錄 | — | 40 |
| all.stageLatency.recall.completed | run 2 | 40 | — | 40 |
| all.stageLatency.recall.failed | run 1 | 未記錄 | — | 40 |
| all.stageLatency.recall.failed | run 2 | 0 | — | 40 |
| all.stageLatency.recall.notRun | run 1 | 未記錄 | — | 40 |
| all.stageLatency.recall.notRun | run 2 | 0 | — | 40 |
| all.stageLatency.recall.p50Ms | run 1 | 未記錄 | — | 0 |
| all.stageLatency.recall.p50Ms | run 2 | 52.000000000 | — | 40 |
| all.stageLatency.recall.p95Ms | run 1 | 未記錄 | — | 0 |
| all.stageLatency.recall.p95Ms | run 2 | 71.000000000 | — | 40 |
| all.stageLatency.recall.unmeasured | run 1 | 未記錄 | — | 40 |
| all.stageLatency.recall.unmeasured | run 2 | 0 | — | 40 |
| all.stageLatency.rerank.completed | run 1 | 未記錄 | — | 40 |
| all.stageLatency.rerank.completed | run 2 | 0 | — | 40 |
| all.stageLatency.rerank.failed | run 1 | 未記錄 | — | 40 |
| all.stageLatency.rerank.failed | run 2 | 0 | — | 40 |
| all.stageLatency.rerank.notRun | run 1 | 未記錄 | — | 40 |
| all.stageLatency.rerank.notRun | run 2 | 40 | — | 40 |
| all.stageLatency.rerank.p50Ms | run 1 | 未記錄 | — | 0 |
| all.stageLatency.rerank.p50Ms | run 2 | null | — | 0 |
| all.stageLatency.rerank.p95Ms | run 1 | 未記錄 | — | 0 |
| all.stageLatency.rerank.p95Ms | run 2 | null | — | 0 |
| all.stageLatency.rerank.unmeasured | run 1 | 未記錄 | — | 40 |
| all.stageLatency.rerank.unmeasured | run 2 | 0 | — | 40 |
| dev.abstainCases | run 1 | 3 | +0.000000000 | 12 |
| dev.abstainCases | run 2 | 3 | +0.000000000 | 12 |
| dev.abstentionAccuracy | run 1 | 1.000000000 | +0.000000000 | 3 |
| dev.abstentionAccuracy | run 2 | 1.000000000 | +0.000000000 | 3 |
| dev.answerableCases | run 1 | 9 | +0.000000000 | 12 |
| dev.answerableCases | run 2 | 9 | +0.000000000 | 12 |
| dev.cases | run 1 | 12 | +0.000000000 | 12 |
| dev.cases | run 2 | 12 | +0.000000000 | 12 |
| dev.citationAccuracy | run 1 | 1.000000000 | +0.000000000 | 6 |
| dev.citationAccuracy | run 2 | 1.000000000 | +0.000000000 | 6 |
| dev.degradedCases | run 1 | 未記錄 | — | 12 |
| dev.degradedCases | run 2 | 0 | — | 12 |
| dev.faithfulness | run 1 | 0.916666667 | +0.000000000 | 6 |
| dev.faithfulness | run 2 | null | — | 0 |
| dev.falseAbstentionRate | run 1 | 0.333333333 | +0.000000000 | 9 |
| dev.falseAbstentionRate | run 2 | 0.333333333 | +0.000000000 | 9 |
| dev.latencyP50Ms | run 1 | 2014.000000000 | +0.000000000 | 12 |
| dev.latencyP50Ms | run 2 | 1511.000000000 | -503.000000000 | 12 |
| dev.latencyP95Ms | run 1 | 3121.000000000 | +0.000000000 | 12 |
| dev.latencyP95Ms | run 2 | 2186.000000000 | -935.000000000 | 12 |
| dev.mrr | run 1 | 0.744444444 | +0.000000000 | 9 |
| dev.mrr | run 2 | 0.744444444 | +0.000000000 | 9 |
| dev.recallAt5 | run 1 | 0.888888889 | +0.000000000 | 9 |
| dev.recallAt5 | run 2 | 0.888888889 | +0.000000000 | 9 |
| dev.retrievalP50Ms | run 1 | 未記錄 | — | 0 |
| dev.retrievalP50Ms | run 2 | 500.000000000 | — | 12 |
| dev.retrievalP95Ms | run 1 | 未記錄 | — | 0 |
| dev.retrievalP95Ms | run 2 | 916.000000000 | — | 12 |
| dev.stageLatency.embedding.completed | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.embedding.completed | run 2 | 12 | — | 12 |
| dev.stageLatency.embedding.failed | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.embedding.failed | run 2 | 0 | — | 12 |
| dev.stageLatency.embedding.notRun | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.embedding.notRun | run 2 | 0 | — | 12 |
| dev.stageLatency.embedding.p50Ms | run 1 | 未記錄 | — | 0 |
| dev.stageLatency.embedding.p50Ms | run 2 | 443.000000000 | — | 12 |
| dev.stageLatency.embedding.p95Ms | run 1 | 未記錄 | — | 0 |
| dev.stageLatency.embedding.p95Ms | run 2 | 864.000000000 | — | 12 |
| dev.stageLatency.embedding.unmeasured | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.embedding.unmeasured | run 2 | 0 | — | 12 |
| dev.stageLatency.generation.completed | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.generation.completed | run 2 | 9 | — | 12 |
| dev.stageLatency.generation.failed | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.generation.failed | run 2 | 0 | — | 12 |
| dev.stageLatency.generation.notRun | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.generation.notRun | run 2 | 3 | — | 12 |
| dev.stageLatency.generation.p50Ms | run 1 | 未記錄 | — | 0 |
| dev.stageLatency.generation.p50Ms | run 2 | 1141.000000000 | — | 9 |
| dev.stageLatency.generation.p95Ms | run 1 | 未記錄 | — | 0 |
| dev.stageLatency.generation.p95Ms | run 2 | 1702.000000000 | — | 9 |
| dev.stageLatency.generation.unmeasured | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.generation.unmeasured | run 2 | 0 | — | 12 |
| dev.stageLatency.judge.completed | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.judge.completed | run 2 | 0 | — | 12 |
| dev.stageLatency.judge.failed | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.judge.failed | run 2 | 0 | — | 12 |
| dev.stageLatency.judge.notRun | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.judge.notRun | run 2 | 12 | — | 12 |
| dev.stageLatency.judge.p50Ms | run 1 | 未記錄 | — | 0 |
| dev.stageLatency.judge.p50Ms | run 2 | null | — | 0 |
| dev.stageLatency.judge.p95Ms | run 1 | 未記錄 | — | 0 |
| dev.stageLatency.judge.p95Ms | run 2 | null | — | 0 |
| dev.stageLatency.judge.unmeasured | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.judge.unmeasured | run 2 | 0 | — | 12 |
| dev.stageLatency.recall.completed | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.recall.completed | run 2 | 12 | — | 12 |
| dev.stageLatency.recall.failed | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.recall.failed | run 2 | 0 | — | 12 |
| dev.stageLatency.recall.notRun | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.recall.notRun | run 2 | 0 | — | 12 |
| dev.stageLatency.recall.p50Ms | run 1 | 未記錄 | — | 0 |
| dev.stageLatency.recall.p50Ms | run 2 | 52.000000000 | — | 12 |
| dev.stageLatency.recall.p95Ms | run 1 | 未記錄 | — | 0 |
| dev.stageLatency.recall.p95Ms | run 2 | 75.000000000 | — | 12 |
| dev.stageLatency.recall.unmeasured | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.recall.unmeasured | run 2 | 0 | — | 12 |
| dev.stageLatency.rerank.completed | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.rerank.completed | run 2 | 0 | — | 12 |
| dev.stageLatency.rerank.failed | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.rerank.failed | run 2 | 0 | — | 12 |
| dev.stageLatency.rerank.notRun | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.rerank.notRun | run 2 | 12 | — | 12 |
| dev.stageLatency.rerank.p50Ms | run 1 | 未記錄 | — | 0 |
| dev.stageLatency.rerank.p50Ms | run 2 | null | — | 0 |
| dev.stageLatency.rerank.p95Ms | run 1 | 未記錄 | — | 0 |
| dev.stageLatency.rerank.p95Ms | run 2 | null | — | 0 |
| dev.stageLatency.rerank.unmeasured | run 1 | 未記錄 | — | 12 |
| dev.stageLatency.rerank.unmeasured | run 2 | 0 | — | 12 |
| test.abstainCases | run 1 | 8 | +0.000000000 | 28 |
| test.abstainCases | run 2 | 8 | +0.000000000 | 28 |
| test.abstentionAccuracy | run 1 | 1.000000000 | +0.000000000 | 8 |
| test.abstentionAccuracy | run 2 | 1.000000000 | +0.000000000 | 8 |
| test.answerableCases | run 1 | 20 | +0.000000000 | 28 |
| test.answerableCases | run 2 | 20 | +0.000000000 | 28 |
| test.cases | run 1 | 28 | +0.000000000 | 28 |
| test.cases | run 2 | 28 | +0.000000000 | 28 |
| test.citationAccuracy | run 1 | 1.000000000 | +0.000000000 | 14 |
| test.citationAccuracy | run 2 | 0.938461538 | -0.061538462 | 13 |
| test.degradedCases | run 1 | 未記錄 | — | 28 |
| test.degradedCases | run 2 | 0 | — | 28 |
| test.faithfulness | run 1 | 1.000000000 | +0.000000000 | 14 |
| test.faithfulness | run 2 | null | — | 0 |
| test.falseAbstentionRate | run 1 | 0.300000000 | +0.000000000 | 20 |
| test.falseAbstentionRate | run 2 | 0.350000000 | +0.050000000 | 20 |
| test.latencyP50Ms | run 1 | 1651.000000000 | +0.000000000 | 28 |
| test.latencyP50Ms | run 2 | 1372.000000000 | -279.000000000 | 28 |
| test.latencyP95Ms | run 1 | 3208.000000000 | +0.000000000 | 28 |
| test.latencyP95Ms | run 2 | 2014.000000000 | -1194.000000000 | 28 |
| test.mrr | run 1 | 0.796041667 | +0.000000000 | 20 |
| test.mrr | run 2 | 0.796041667 | +0.000000000 | 20 |
| test.recallAt5 | run 1 | 0.862500000 | +0.000000000 | 20 |
| test.recallAt5 | run 2 | 0.862500000 | +0.000000000 | 20 |
| test.retrievalP50Ms | run 1 | 未記錄 | — | 0 |
| test.retrievalP50Ms | run 2 | 464.000000000 | — | 28 |
| test.retrievalP95Ms | run 1 | 未記錄 | — | 0 |
| test.retrievalP95Ms | run 2 | 747.000000000 | — | 28 |
| test.stageLatency.embedding.completed | run 1 | 未記錄 | — | 28 |
| test.stageLatency.embedding.completed | run 2 | 28 | — | 28 |
| test.stageLatency.embedding.failed | run 1 | 未記錄 | — | 28 |
| test.stageLatency.embedding.failed | run 2 | 0 | — | 28 |
| test.stageLatency.embedding.notRun | run 1 | 未記錄 | — | 28 |
| test.stageLatency.embedding.notRun | run 2 | 0 | — | 28 |
| test.stageLatency.embedding.p50Ms | run 1 | 未記錄 | — | 0 |
| test.stageLatency.embedding.p50Ms | run 2 | 414.000000000 | — | 28 |
| test.stageLatency.embedding.p95Ms | run 1 | 未記錄 | — | 0 |
| test.stageLatency.embedding.p95Ms | run 2 | 696.000000000 | — | 28 |
| test.stageLatency.embedding.unmeasured | run 1 | 未記錄 | — | 28 |
| test.stageLatency.embedding.unmeasured | run 2 | 0 | — | 28 |
| test.stageLatency.generation.completed | run 1 | 未記錄 | — | 28 |
| test.stageLatency.generation.completed | run 2 | 18 | — | 28 |
| test.stageLatency.generation.failed | run 1 | 未記錄 | — | 28 |
| test.stageLatency.generation.failed | run 2 | 0 | — | 28 |
| test.stageLatency.generation.notRun | run 1 | 未記錄 | — | 28 |
| test.stageLatency.generation.notRun | run 2 | 10 | — | 28 |
| test.stageLatency.generation.p50Ms | run 1 | 未記錄 | — | 0 |
| test.stageLatency.generation.p50Ms | run 2 | 1145.000000000 | — | 18 |
| test.stageLatency.generation.p95Ms | run 1 | 未記錄 | — | 0 |
| test.stageLatency.generation.p95Ms | run 2 | 2653.000000000 | — | 18 |
| test.stageLatency.generation.unmeasured | run 1 | 未記錄 | — | 28 |
| test.stageLatency.generation.unmeasured | run 2 | 0 | — | 28 |
| test.stageLatency.judge.completed | run 1 | 未記錄 | — | 28 |
| test.stageLatency.judge.completed | run 2 | 0 | — | 28 |
| test.stageLatency.judge.failed | run 1 | 未記錄 | — | 28 |
| test.stageLatency.judge.failed | run 2 | 0 | — | 28 |
| test.stageLatency.judge.notRun | run 1 | 未記錄 | — | 28 |
| test.stageLatency.judge.notRun | run 2 | 28 | — | 28 |
| test.stageLatency.judge.p50Ms | run 1 | 未記錄 | — | 0 |
| test.stageLatency.judge.p50Ms | run 2 | null | — | 0 |
| test.stageLatency.judge.p95Ms | run 1 | 未記錄 | — | 0 |
| test.stageLatency.judge.p95Ms | run 2 | null | — | 0 |
| test.stageLatency.judge.unmeasured | run 1 | 未記錄 | — | 28 |
| test.stageLatency.judge.unmeasured | run 2 | 0 | — | 28 |
| test.stageLatency.recall.completed | run 1 | 未記錄 | — | 28 |
| test.stageLatency.recall.completed | run 2 | 28 | — | 28 |
| test.stageLatency.recall.failed | run 1 | 未記錄 | — | 28 |
| test.stageLatency.recall.failed | run 2 | 0 | — | 28 |
| test.stageLatency.recall.notRun | run 1 | 未記錄 | — | 28 |
| test.stageLatency.recall.notRun | run 2 | 0 | — | 28 |
| test.stageLatency.recall.p50Ms | run 1 | 未記錄 | — | 0 |
| test.stageLatency.recall.p50Ms | run 2 | 52.000000000 | — | 28 |
| test.stageLatency.recall.p95Ms | run 1 | 未記錄 | — | 0 |
| test.stageLatency.recall.p95Ms | run 2 | 70.000000000 | — | 28 |
| test.stageLatency.recall.unmeasured | run 1 | 未記錄 | — | 28 |
| test.stageLatency.recall.unmeasured | run 2 | 0 | — | 28 |
| test.stageLatency.rerank.completed | run 1 | 未記錄 | — | 28 |
| test.stageLatency.rerank.completed | run 2 | 0 | — | 28 |
| test.stageLatency.rerank.failed | run 1 | 未記錄 | — | 28 |
| test.stageLatency.rerank.failed | run 2 | 0 | — | 28 |
| test.stageLatency.rerank.notRun | run 1 | 未記錄 | — | 28 |
| test.stageLatency.rerank.notRun | run 2 | 28 | — | 28 |
| test.stageLatency.rerank.p50Ms | run 1 | 未記錄 | — | 0 |
| test.stageLatency.rerank.p50Ms | run 2 | null | — | 0 |
| test.stageLatency.rerank.p95Ms | run 1 | 未記錄 | — | 0 |
| test.stageLatency.rerank.p95Ms | run 2 | null | — | 0 |
| test.stageLatency.rerank.unmeasured | run 1 | 未記錄 | — | 28 |
| test.stageLatency.rerank.unmeasured | run 2 | 0 | — | 28 |
