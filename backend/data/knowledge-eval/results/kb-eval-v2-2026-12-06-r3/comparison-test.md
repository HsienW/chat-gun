## Retrieval comparison — kb-eval-v2 (test split)

> All cases completed.


### Improvement — hand_authored only

- vector_rerank vs vector_only / hand_authored / recallAt5 (n=15/15): improved; delta=0.417, resolution=0.067.
- vector_rerank vs vector_only / hand_authored / mrr (n=15/15): improved; delta=0.427, resolution=0.067.
- vector_rerank vs vector_only / hand_authored / citationAccuracy (n=5/11): within one-case resolution; delta=0.116, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / abstentionAccuracy (n=5/5): no improvement; delta=0.000, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / falseAbstentionRate (n=15/15): improved; delta=-0.400, resolution=0.067.
- vector_rerank vs vector_only / hand_authored / tag:adversarial / recallAt5 (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:adversarial / mrr (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:adversarial / citationAccuracy (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:adversarial / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:adversarial / abstentionAccuracy (n=1/1): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:adversarial / falseAbstentionRate (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_lingual / recallAt5 (n=5/5): improved; delta=0.500, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:cross_lingual / mrr (n=5/5): improved; delta=0.456, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:cross_lingual / citationAccuracy (n=1/4): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_lingual / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_lingual / abstentionAccuracy (n=1/1): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_lingual / falseAbstentionRate (n=5/5): improved; delta=-0.600, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:cross_source / recallAt5 (n=5/5): improved; delta=0.200, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:cross_source / mrr (n=5/5): improved; delta=0.250, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:cross_source / citationAccuracy (n=0/2): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_source / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_source / abstentionAccuracy (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_source / falseAbstentionRate (n=5/5): improved; delta=-0.400, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:multi_answer / recallAt5 (n=5/5): improved; delta=0.650, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:multi_answer / mrr (n=5/5): improved; delta=0.575, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:multi_answer / citationAccuracy (n=3/5): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:multi_answer / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:multi_answer / abstentionAccuracy (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:multi_answer / falseAbstentionRate (n=5/5): improved; delta=-0.400, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:near_miss / recallAt5 (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:near_miss / mrr (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:near_miss / citationAccuracy (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:near_miss / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:near_miss / abstentionAccuracy (n=5/5): no improvement; delta=0.000, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:near_miss / falseAbstentionRate (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:same_series / recallAt5 (n=5/5): improved; delta=0.400, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:same_series / mrr (n=5/5): improved; delta=0.456, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:same_series / citationAccuracy (n=2/4): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:same_series / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:same_series / abstentionAccuracy (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:same_series / falseAbstentionRate (n=5/5): improved; delta=-0.400, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:sku_lookup / recallAt5 (n=10/10): improved; delta=0.300, resolution=0.100.
- vector_rerank vs vector_only / hand_authored / tag:sku_lookup / mrr (n=10/10): improved; delta=0.353, resolution=0.100.
- vector_rerank vs vector_only / hand_authored / tag:sku_lookup / citationAccuracy (n=2/6): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:sku_lookup / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:sku_lookup / abstentionAccuracy (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:sku_lookup / falseAbstentionRate (n=10/10): improved; delta=-0.400, resolution=0.100.

### Origin strata

template scores are diagnostic only. hand_authored records the actual author; unclassified is never inferred to mean human.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / origin:hand_authored | 15 | 5 | 0.394 | 0.506 | 0.720 | n/a | 1.000 | 0.667 | 482 | 4583 |
| vector_only / origin:template | 34 | 6 | 0.256 | 0.346 | 1.000 | n/a | 1.000 | 0.912 | 461 | 2180 |
| vector_only / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:hand_authored | 15 | 5 | 0.811 | 0.933 | 0.836 | n/a | 1.000 | 0.267 | 2720 | 5451 |
| vector_rerank / origin:template (degraded 1) | 34 | 6 | 0.671 | 0.735 | 1.000 | n/a | 1.000 | 0.412 | 2557 | 3767 |
| vector_rerank / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

Authors: [{"strategy":"vector_only","authors":{"agent:codex":20}},{"strategy":"vector_rerank","authors":{"agent:codex":20}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 452 | 452 |
| vector_only / tag:cross_lingual | 11 | 1 | 0.136 | 0.208 | 1.000 | n/a | 1.000 | 0.909 | 464 | 2268 |
| vector_only / tag:cross_source | 10 | 0 | 0.500 | 0.825 | n/a | n/a | n/a | 1.000 | 471 | 2788 |
| vector_only / tag:multi_answer | 11 | 0 | 0.238 | 0.429 | 0.767 | n/a | n/a | 0.455 | 2180 | 4979 |
| vector_only / tag:near_miss | 0 | 11 | n/a | n/a | n/a | n/a | 1.000 | n/a | 449 | 498 |
| vector_only / tag:same_series | 14 | 0 | 0.214 | 0.239 | 1.000 | n/a | n/a | 0.857 | 474 | 2494 |
| vector_only / tag:sku_lookup | 38 | 0 | 0.316 | 0.385 | 1.000 | n/a | n/a | 0.947 | 464 | 2494 |
| vector_rerank / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 864 | 864 |
| vector_rerank / tag:cross_lingual | 11 | 1 | 0.818 | 0.818 | 1.000 | n/a | 1.000 | 0.182 | 2572 | 3241 |
| vector_rerank / tag:cross_source | 10 | 0 | 0.600 | 0.950 | 1.000 | n/a | n/a | 0.800 | 2388 | 3645 |
| vector_rerank / tag:multi_answer | 11 | 0 | 0.906 | 1.000 | 0.836 | n/a | n/a | 0.000 | 3767 | 5652 |
| vector_rerank / tag:near_miss | 0 | 11 | n/a | n/a | n/a | n/a | 1.000 | n/a | 899 | 2807 |
| vector_rerank / tag:same_series | 14 | 0 | 0.786 | 0.786 | 1.000 | n/a | n/a | 0.214 | 2572 | 3084 |
| vector_rerank / tag:sku_lookup (degraded 1) | 38 | 0 | 0.658 | 0.737 | 1.000 | n/a | n/a | 0.474 | 2572 | 3645 |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only | 49 | 11 | 0.298 | 0.395 | 0.825 | n/a | 1.000 | 0.837 | 471 | 2755 |
| vector_rerank (degraded 1) | 49 | 11 | 0.714 | 0.796 | 0.942 | n/a | 1.000 | 0.367 | 2608 | 5406 |

### Stage latency

Completed runs: stage measurements may be published.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| vector_only / embedding | 60 | 0 | 0 | 0 | 402 | 467 |
| vector_only / recall | 60 | 0 | 0 | 0 | 50 | 58 |
| vector_only / rerank (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| vector_only / generation | 16 | 0 | 44 | 0 | 1726 | 4501 |
| vector_only / judge (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| vector_only / retrieval total | 60 | — | — | — | 455 | 515 |
| vector_rerank / embedding | 60 | 0 | 0 | 0 | 399 | 558 |
| vector_rerank / recall | 60 | 0 | 0 | 0 | 49 | 60 |
| vector_rerank / rerank | 59 | 1 | 0 | 0 | 439 | 502 |
| vector_rerank / generation | 46 | 0 | 14 | 0 | 1865 | 4583 |
| vector_rerank / judge (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| vector_rerank / retrieval total | 60 | — | — | — | 877 | 1116 |

Rerank P50/P95 use completed rerank calls only; failed rerank waiting time remains in retrieval total. Embedding/recall failures are excluded from retrieval total. Unmeasured and not-run stages are never inferred as zero.
Sequential runs include connection cold starts and local network conditions; these are evaluation-environment timings, not production latency.

**Definitions.** Recall@5 and MRR rank unique sources before the evidence threshold (answerable cases).
Citation accuracy is the share of answer citations that resolve to returned evidence and belong to a relevant source (answered, answerable cases).
Faithfulness is model-assisted (share of supported claims) and is published only with a manual inspection of at least 10 cases.
Abstention accuracy counts abstain cases where the system declined; false abstention counts answerable cases where it declined.

**Provenance.**
- 生成模型：{"chat":"qwen3.7-plus"}；thinking=false；endpoint=dashscope.aliyuncs.com
dataset SHA-256 d5bbc21529c931dd6536dc0cbc842448b564bc31e3f3873e56e141c71f05af6d; queryMode raw_question;
dataset kb-eval-v2, corpus kb-v1 (**synthetic**), split test;
embedding text-embedding-v4 (text-embedding-v4:1024), rerank qwen3-rerank, generation qwen3.7-plus, judge none;
prompts kb-answer-v1; threshold kb-threshold-v1; config kb-config-v1;
runs 1; date 2026-12-06;
manual inspection 0/10.
Figures show method efficacy on a synthetic, controlled dataset, not production performance.
Evaluation sends the raw_question unchanged with default topK and no source-type filter. Online kb_search uses a model-assembled query and parameters, with a different answer prompt. These scores are not online end-to-end quality and do not measure query construction or tool parameter selection.
cross_lingual scores use untranslated original questions against English sources; they do not establish online multilingual quality. Offline scores imply no fixed direction of online bias.
