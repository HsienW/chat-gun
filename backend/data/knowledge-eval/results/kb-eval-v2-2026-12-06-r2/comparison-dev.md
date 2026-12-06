## Retrieval comparison — kb-eval-v2 (dev split)

> **Not publishable:** vector_rerank has 1 failed case(s). Incomplete runs are never scored on the successful subset.


### Improvement — hand_authored only

- vector_rerank: comparison refused — incomplete run.

### Origin strata

template scores are diagnostic only. hand_authored records the actual author; unclassified is never inferred to mean human.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / origin:hand_authored | 7 | 3 | 0.571 | 0.613 | 0.800 | n/a | 1.000 | 0.286 | 2247 | 3312 |
| vector_only / origin:template | 18 | 2 | 0.333 | 0.287 | 1.000 | n/a | 1.000 | 0.944 | 480 | 2054 |
| vector_only / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:hand_authored (degraded 1) | 7 | 3 | 0.786 | 0.929 | 0.814 | n/a | 1.000 | 0.000 | 2732 | 10850 |
| vector_rerank / origin:template | 17 | 2 | 0.735 | 0.765 | 1.000 | n/a | 0.500 | 0.294 | 2933 | 7830 |
| vector_rerank / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

Authors: [{"strategy":"vector_only","authors":{"agent:codex":10}},{"strategy":"vector_rerank","authors":{"agent:codex":10}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 459 | 459 |
| vector_only / tag:cross_lingual | 5 | 0 | 0.700 | 0.667 | 1.000 | n/a | n/a | 0.400 | 2247 | 3312 |
| vector_only / tag:cross_source | 5 | 0 | 0.500 | 0.800 | 0.500 | n/a | n/a | 0.600 | 1812 | 3312 |
| vector_only / tag:multi_answer | 4 | 0 | 0.375 | 0.205 | 1.000 | n/a | n/a | 0.500 | 2434 | 3722 |
| vector_only / tag:near_miss | 0 | 5 | n/a | n/a | n/a | n/a | 1.000 | n/a | 484 | 710 |
| vector_only / tag:same_series | 5 | 0 | 0.600 | 0.467 | 1.000 | n/a | n/a | 0.600 | 587 | 2745 |
| vector_only / tag:sku_lookup | 21 | 0 | 0.405 | 0.411 | 0.750 | n/a | n/a | 0.810 | 481 | 2745 |
| vector_rerank / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 905 | 905 |
| vector_rerank / tag:cross_lingual | 5 | 0 | 0.800 | 0.800 | 1.000 | n/a | n/a | 0.200 | 2732 | 3558 |
| vector_rerank / tag:cross_source | 5 | 0 | 0.700 | 0.900 | 0.875 | n/a | n/a | 0.200 | 3011 | 3868 |
| vector_rerank / tag:multi_answer | 4 | 0 | 0.875 | 1.000 | 0.800 | n/a | n/a | 0.000 | 3598 | 4977 |
| vector_rerank / tag:near_miss (degraded 1) | 0 | 5 | n/a | n/a | n/a | n/a | 0.800 | n/a | 927 | 10850 |
| vector_rerank / tag:same_series | 5 | 0 | 0.600 | 0.600 | 1.000 | n/a | n/a | 0.400 | 2732 | 3258 |
| vector_rerank / tag:sku_lookup | 20 | 0 | 0.725 | 0.775 | 0.967 | n/a | n/a | 0.250 | 2871 | 3868 |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only | 25 | 5 | 0.400 | 0.378 | 0.833 | n/a | 1.000 | 0.760 | 484 | 3312 |
| vector_rerank (degraded 1) | 24 | 5 | 0.750 | 0.813 | 0.932 | n/a | 0.800 | 0.208 | 2933 | 7830 |

### Stage latency

Not publishable: incomplete runs.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| vector_only / embedding | 30 | 0 | 0 | 0 | 420 | 547 |
| vector_only / recall | 30 | 0 | 0 | 0 | 54 | 59 |
| vector_only / rerank (not run) | 0 | 0 | 30 | 0 | n/a | n/a |
| vector_only / generation | 9 | 0 | 21 | 0 | 2147 | 3274 |
| vector_only / judge (not run) | 0 | 0 | 30 | 0 | n/a | n/a |
| vector_only / retrieval total | 30 | — | — | — | 477 | 587 |
| vector_rerank / embedding | 29 | 1 | 0 | 0 | 412 | 646 |
| vector_rerank / recall | 29 | 0 | 1 | 0 | 50 | 73 |
| vector_rerank / rerank | 28 | 1 | 1 | 0 | 434 | 546 |
| vector_rerank / generation | 24 | 0 | 6 | 0 | 1998 | 4182 |
| vector_rerank / judge (not run) | 0 | 0 | 30 | 0 | n/a | n/a |
| vector_rerank / retrieval total | 29 | — | — | — | 908 | 1346 |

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
