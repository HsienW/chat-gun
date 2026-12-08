## Retrieval comparison — kb-eval-v1 (test split)

> All cases completed.


### Improvement — hand_authored only

- vector_rerank vs vector_only / hand_authored: no human stratum; n=0.

### Origin strata

template scores are diagnostic only. hand_authored records the actual author; unclassified is never inferred to mean human.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / origin:hand_authored | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_only / origin:template | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_only / origin:unclassified | 20 | 8 | 0.863 | 0.796 | 1.000 | n/a | 1.000 | 0.300 | 2063 | 2848 |
| vector_rerank / origin:hand_authored | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:template | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:unclassified | 20 | 8 | 1.000 | 0.917 | 1.000 | n/a | 1.000 | 0.100 | 2452 | 3540 |

Authors: [{"strategy":"vector_only","authors":{}},{"strategy":"vector_rerank","authors":{}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / tag:abstain | 0 | 8 | n/a | n/a | n/a | n/a | 1.000 | n/a | 450 | 1323 |
| vector_only / tag:adversarial | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2635 | 2635 |
| vector_only / tag:cross_lingual | 3 | 2 | 1.000 | 0.733 | 1.000 | n/a | 1.000 | 0.667 | 468 | 2492 |
| vector_only / tag:faq | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2627 | 2627 |
| vector_only / tag:multi_answer | 1 | 0 | 0.250 | 0.200 | 1.000 | n/a | n/a | 0.000 | 2848 | 2848 |
| vector_only / tag:near_miss | 0 | 4 | n/a | n/a | n/a | n/a | 1.000 | n/a | 439 | 1323 |
| vector_only / tag:order | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2353 | 2353 |
| vector_only / tag:policy | 12 | 0 | 0.917 | 0.866 | 1.000 | n/a | n/a | 0.333 | 2063 | 3567 |
| vector_only / tag:product | 7 | 0 | 0.750 | 0.646 | 1.000 | n/a | n/a | 0.286 | 2488 | 2848 |
| vector_only / tag:refund | 1 | 0 | 1.000 | 1.000 | n/a | n/a | n/a | 1.000 | 435 | 435 |
| vector_only / tag:shipping | 3 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2063 | 2459 |
| vector_only / tag:sku_lookup | 2 | 0 | 0.500 | 0.163 | n/a | n/a | n/a | 1.000 | 2492 | 2705 |
| vector_rerank / tag:abstain | 0 | 8 | n/a | n/a | n/a | n/a | 1.000 | n/a | 883 | 1001 |
| vector_rerank / tag:adversarial | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2990 | 2990 |
| vector_rerank / tag:cross_lingual | 3 | 2 | 1.000 | 1.000 | 1.000 | n/a | 1.000 | 0.000 | 2759 | 3540 |
| vector_rerank / tag:faq | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 3488 | 3488 |
| vector_rerank / tag:multi_answer | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 4797 | 4797 |
| vector_rerank / tag:near_miss | 0 | 4 | n/a | n/a | n/a | n/a | 1.000 | n/a | 883 | 894 |
| vector_rerank / tag:order | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2759 | 2759 |
| vector_rerank / tag:policy | 12 | 0 | 1.000 | 0.944 | 1.000 | n/a | n/a | 0.167 | 2452 | 3540 |
| vector_rerank / tag:product | 7 | 0 | 1.000 | 0.857 | 1.000 | n/a | n/a | 0.000 | 3024 | 4797 |
| vector_rerank / tag:refund | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 3540 | 3540 |
| vector_rerank / tag:shipping | 3 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2429 | 3053 |
| vector_rerank / tag:sku_lookup | 2 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2564 | 3024 |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only | 20 | 8 | 0.863 | 0.796 | 1.000 | n/a | 1.000 | 0.300 | 2063 | 2848 |
| vector_rerank | 20 | 8 | 1.000 | 0.917 | 1.000 | n/a | 1.000 | 0.100 | 2452 | 3540 |

### Stage latency

Completed runs: stage measurements may be published.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| vector_only / embedding | 28 | 0 | 0 | 0 | 410 | 505 |
| vector_only / recall | 28 | 0 | 0 | 0 | 50 | 67 |
| vector_only / rerank (not run) | 0 | 0 | 28 | 0 | n/a | n/a |
| vector_only / generation | 18 | 0 | 10 | 0 | 1943 | 3030 |
| vector_only / judge (not run) | 0 | 0 | 28 | 0 | n/a | n/a |
| vector_only / retrieval total | 28 | — | — | — | 460 | 576 |
| vector_rerank / embedding | 28 | 0 | 0 | 0 | 406 | 444 |
| vector_rerank / recall | 28 | 0 | 0 | 0 | 49 | 57 |
| vector_rerank / rerank | 28 | 0 | 0 | 0 | 427 | 493 |
| vector_rerank / generation | 18 | 0 | 10 | 0 | 1984 | 3872 |
| vector_rerank / judge (not run) | 0 | 0 | 28 | 0 | n/a | n/a |
| vector_rerank / retrieval total | 28 | — | — | — | 883 | 964 |

Rerank P50/P95 use completed rerank calls only; failed rerank waiting time remains in retrieval total. Embedding/recall failures are excluded from retrieval total. Unmeasured and not-run stages are never inferred as zero.
Sequential runs include connection cold starts and local network conditions; these are evaluation-environment timings, not production latency.

**Definitions.** Recall@5 and MRR rank unique sources before the evidence threshold (answerable cases).
Citation accuracy is the share of answer citations that resolve to returned evidence and belong to a relevant source (answered, answerable cases).
Faithfulness is model-assisted (share of supported claims) and is published only with a manual inspection of at least 10 cases.
Abstention accuracy counts abstain cases where the system declined; false abstention counts answerable cases where it declined.

**Provenance.**
- 生成模型：{"chat":"qwen3.7-plus"}；thinking=false；endpoint=dashscope.aliyuncs.com
dataset SHA-256 420c787fb612a60a6edd72a838c34dbfe2a4a3d4f1b328b989e326e563b3f88d; queryMode raw_question;
dataset kb-eval-v1, corpus kb-v1 (**synthetic**), split test;
embedding text-embedding-v4 (text-embedding-v4:1024), rerank qwen3-rerank, generation qwen3.7-plus, judge none;
prompts kb-answer-v1; threshold kb-threshold-v1; config kb-config-v1;
runs 1; date 2026-12-06;
manual inspection 0/10.
Figures show method efficacy on a synthetic, controlled dataset, not production performance.
Evaluation sends the raw_question unchanged with default topK and no source-type filter. Online kb_search uses a model-assembled query and parameters, with a different answer prompt. These scores are not online end-to-end quality and do not measure query construction or tool parameter selection.
cross_lingual scores use untranslated original questions against English sources; they do not establish online multilingual quality. Offline scores imply no fixed direction of online bias.
