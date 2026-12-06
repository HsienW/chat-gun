## Retrieval comparison — kb-eval-v2 (dev split)

> All cases completed.


### Improvement — hand_authored only

- vector_rerank vs vector_only / hand_authored / recallAt5 (n=7/7): improved; delta=0.214, resolution=0.143.
- vector_rerank vs vector_only / hand_authored / mrr (n=7/7): improved; delta=0.315, resolution=0.143.
- vector_rerank vs vector_only / hand_authored / citationAccuracy (n=4/7): insufficient sample.
- vector_rerank vs vector_only / hand_authored / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / abstentionAccuracy (n=3/3): insufficient sample.
- vector_rerank vs vector_only / hand_authored / falseAbstentionRate (n=7/7): improved; delta=-0.429, resolution=0.143.
- vector_rerank vs vector_only / hand_authored / tag:adversarial / recallAt5 (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:adversarial / mrr (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:adversarial / citationAccuracy (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:adversarial / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:adversarial / abstentionAccuracy (n=1/1): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:adversarial / falseAbstentionRate (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_lingual / recallAt5 (n=3/3): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_lingual / mrr (n=3/3): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_lingual / citationAccuracy (n=3/3): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_lingual / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_lingual / abstentionAccuracy (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_lingual / falseAbstentionRate (n=3/3): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_source / recallAt5 (n=3/3): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_source / mrr (n=3/3): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_source / citationAccuracy (n=2/3): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_source / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_source / abstentionAccuracy (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:cross_source / falseAbstentionRate (n=3/3): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:multi_answer / recallAt5 (n=2/2): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:multi_answer / mrr (n=2/2): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:multi_answer / citationAccuracy (n=0/2): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:multi_answer / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:multi_answer / abstentionAccuracy (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:multi_answer / falseAbstentionRate (n=2/2): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:near_miss / recallAt5 (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:near_miss / mrr (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:near_miss / citationAccuracy (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:near_miss / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:near_miss / abstentionAccuracy (n=3/3): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:near_miss / falseAbstentionRate (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:same_series / recallAt5 (n=2/2): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:same_series / mrr (n=2/2): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:same_series / citationAccuracy (n=2/2): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:same_series / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:same_series / abstentionAccuracy (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:same_series / falseAbstentionRate (n=2/2): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:sku_lookup / recallAt5 (n=5/5): within one-case resolution; delta=0.100, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:sku_lookup / mrr (n=5/5): within one-case resolution; delta=0.133, resolution=0.200.
- vector_rerank vs vector_only / hand_authored / tag:sku_lookup / citationAccuracy (n=4/5): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:sku_lookup / faithfulness (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:sku_lookup / abstentionAccuracy (n=0/0): insufficient sample.
- vector_rerank vs vector_only / hand_authored / tag:sku_lookup / falseAbstentionRate (n=5/5): improved; delta=-0.200, resolution=0.200.

### Origin strata

template scores are diagnostic only. hand_authored records the actual author; unclassified is never inferred to mean human.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / origin:hand_authored | 7 | 3 | 0.571 | 0.613 | 0.750 | n/a | 1.000 | 0.429 | 1750 | 2773 |
| vector_only / origin:template | 18 | 2 | 0.333 | 0.287 | 1.000 | n/a | 1.000 | 0.944 | 458 | 1860 |
| vector_only / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:hand_authored | 7 | 3 | 0.786 | 0.929 | 0.814 | n/a | 1.000 | 0.000 | 2591 | 4778 |
| vector_rerank / origin:template | 18 | 2 | 0.750 | 0.778 | 1.000 | n/a | 0.500 | 0.278 | 2771 | 4129 |
| vector_rerank / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

Authors: [{"strategy":"vector_only","authors":{"agent:codex":10}},{"strategy":"vector_rerank","authors":{"agent:codex":10}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 476 | 476 |
| vector_only / tag:cross_lingual | 5 | 0 | 0.700 | 0.667 | 1.000 | n/a | n/a | 0.400 | 2189 | 2696 |
| vector_only / tag:cross_source | 5 | 0 | 0.500 | 0.800 | 0.500 | n/a | n/a | 0.600 | 1320 | 2773 |
| vector_only / tag:multi_answer | 4 | 0 | 0.375 | 0.205 | 1.000 | n/a | n/a | 0.750 | 1860 | 3462 |
| vector_only / tag:near_miss | 0 | 5 | n/a | n/a | n/a | n/a | 1.000 | n/a | 463 | 575 |
| vector_only / tag:same_series | 5 | 0 | 0.600 | 0.467 | 1.000 | n/a | n/a | 0.600 | 552 | 2306 |
| vector_only / tag:sku_lookup | 21 | 0 | 0.405 | 0.411 | 0.750 | n/a | n/a | 0.810 | 467 | 2696 |
| vector_rerank / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 924 | 924 |
| vector_rerank / tag:cross_lingual | 5 | 0 | 0.800 | 0.800 | 1.000 | n/a | n/a | 0.200 | 2727 | 3214 |
| vector_rerank / tag:cross_source | 5 | 0 | 0.700 | 0.900 | 0.875 | n/a | n/a | 0.200 | 3108 | 3942 |
| vector_rerank / tag:multi_answer | 4 | 0 | 0.875 | 1.000 | 0.800 | n/a | n/a | 0.000 | 4129 | 4778 |
| vector_rerank / tag:near_miss | 0 | 5 | n/a | n/a | n/a | n/a | 0.800 | n/a | 924 | 2330 |
| vector_rerank / tag:same_series | 5 | 0 | 0.600 | 0.600 | 1.000 | n/a | n/a | 0.400 | 2591 | 2909 |
| vector_rerank / tag:sku_lookup | 21 | 0 | 0.738 | 0.786 | 0.969 | n/a | n/a | 0.238 | 2771 | 3942 |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only | 25 | 5 | 0.400 | 0.378 | 0.800 | n/a | 1.000 | 0.800 | 472 | 2773 |
| vector_rerank | 25 | 5 | 0.760 | 0.820 | 0.935 | n/a | 0.800 | 0.200 | 2727 | 4778 |

### Stage latency

Completed runs: stage measurements may be published.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| vector_only / embedding | 30 | 0 | 0 | 0 | 397 | 604 |
| vector_only / recall | 30 | 0 | 0 | 0 | 50 | 57 |
| vector_only / rerank (not run) | 0 | 0 | 30 | 0 | n/a | n/a |
| vector_only / generation | 9 | 0 | 21 | 0 | 1771 | 3044 |
| vector_only / judge (not run) | 0 | 0 | 30 | 0 | n/a | n/a |
| vector_only / retrieval total | 30 | — | — | — | 449 | 654 |
| vector_rerank / embedding | 30 | 0 | 0 | 0 | 414 | 898 |
| vector_rerank / recall | 30 | 0 | 0 | 0 | 50 | 55 |
| vector_rerank / rerank | 30 | 0 | 0 | 0 | 439 | 581 |
| vector_rerank / generation | 25 | 0 | 5 | 0 | 1918 | 3401 |
| vector_rerank / judge (not run) | 0 | 0 | 30 | 0 | n/a | n/a |
| vector_rerank / retrieval total | 30 | — | — | — | 907 | 1574 |

Rerank P50/P95 use completed rerank calls only; failed rerank waiting time remains in retrieval total. Embedding/recall failures are excluded from retrieval total. Unmeasured and not-run stages are never inferred as zero.
Sequential runs include connection cold starts and local network conditions; these are evaluation-environment timings, not production latency.

**Definitions.** Recall@5 and MRR rank unique sources before the evidence threshold (answerable cases).
Citation accuracy is the share of answer citations that resolve to returned evidence and belong to a relevant source (answered, answerable cases).
Faithfulness is model-assisted (share of supported claims) and is published only with a manual inspection of at least 10 cases.
Abstention accuracy counts abstain cases where the system declined; false abstention counts answerable cases where it declined.

**Provenance.**
- 生成模型：{"chat":"qwen3.7-plus"}；thinking=false；endpoint=dashscope.aliyuncs.com
dataset SHA-256 d5bbc21529c931dd6536dc0cbc842448b564bc31e3f3873e56e141c71f05af6d; queryMode raw_question;
dataset kb-eval-v2, corpus kb-v1 (**synthetic**), split dev;
embedding text-embedding-v4 (text-embedding-v4:1024), rerank qwen3-rerank, generation qwen3.7-plus, judge none;
prompts kb-answer-v1; threshold kb-threshold-v1; config kb-config-v1;
runs 1; date 2026-12-06;
manual inspection 0/10.
Figures show method efficacy on a synthetic, controlled dataset, not production performance.
Evaluation sends the raw_question unchanged with default topK and no source-type filter. Online kb_search uses a model-assembled query and parameters, with a different answer prompt. These scores are not online end-to-end quality and do not measure query construction or tool parameter selection.
cross_lingual scores use untranslated original questions against English sources; they do not establish online multilingual quality. Offline scores imply no fixed direction of online bias.
