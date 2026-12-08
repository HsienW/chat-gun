## Retrieval comparison — kb-eval-v1 (test split)

> **Not publishable:** vector_only has 1 failed case(s). Incomplete runs are never scored on the successful subset.


### Improvement — hand_authored only

- vector_rerank: comparison refused — incomplete run.

### Origin strata

template scores are diagnostic only. hand_authored records the actual author; unclassified is never inferred to mean human.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / origin:hand_authored | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_only / origin:template | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_only / origin:unclassified | 20 | 7 | 0.863 | 0.796 | 1.000 | n/a | 1.000 | 0.300 | 2036 | 3281 |
| vector_rerank / origin:hand_authored | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:template | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:unclassified | 20 | 8 | 1.000 | 0.917 | 1.000 | n/a | 1.000 | 0.100 | 2802 | 3579 |

Authors: [{"strategy":"vector_only","authors":{}},{"strategy":"vector_rerank","authors":{}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / tag:abstain | 0 | 7 | n/a | n/a | n/a | n/a | 1.000 | n/a | 445 | 1983 |
| vector_only / tag:adversarial | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2392 | 2392 |
| vector_only / tag:cross_lingual | 3 | 1 | 1.000 | 0.733 | 1.000 | n/a | 1.000 | 0.667 | 444 | 3062 |
| vector_only / tag:faq | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 3626 | 3626 |
| vector_only / tag:multi_answer | 1 | 0 | 0.250 | 0.200 | 1.000 | n/a | n/a | 0.000 | 2771 | 2771 |
| vector_only / tag:near_miss | 0 | 4 | n/a | n/a | n/a | n/a | 1.000 | n/a | 462 | 1983 |
| vector_only / tag:order | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 3062 | 3062 |
| vector_only / tag:policy | 12 | 0 | 0.917 | 0.866 | 1.000 | n/a | n/a | 0.333 | 2092 | 3236 |
| vector_only / tag:product | 7 | 0 | 0.750 | 0.646 | 1.000 | n/a | n/a | 0.286 | 2659 | 3281 |
| vector_only / tag:refund | 1 | 0 | 1.000 | 1.000 | n/a | n/a | n/a | 1.000 | 444 | 444 |
| vector_only / tag:shipping | 3 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2092 | 2599 |
| vector_only / tag:sku_lookup | 2 | 0 | 0.500 | 0.163 | n/a | n/a | n/a | 1.000 | 2036 | 3049 |
| vector_rerank / tag:abstain | 0 | 8 | n/a | n/a | n/a | n/a | 1.000 | n/a | 872 | 958 |
| vector_rerank / tag:adversarial | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2960 | 2960 |
| vector_rerank / tag:cross_lingual | 3 | 2 | 1.000 | 1.000 | 1.000 | n/a | 1.000 | 0.000 | 2825 | 3117 |
| vector_rerank / tag:faq | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 3579 | 3579 |
| vector_rerank / tag:multi_answer | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 4488 | 4488 |
| vector_rerank / tag:near_miss | 0 | 4 | n/a | n/a | n/a | n/a | 1.000 | n/a | 870 | 910 |
| vector_rerank / tag:order | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2913 | 2913 |
| vector_rerank / tag:policy | 12 | 0 | 1.000 | 0.944 | 1.000 | n/a | n/a | 0.167 | 2825 | 3566 |
| vector_rerank / tag:product | 7 | 0 | 1.000 | 0.857 | 1.000 | n/a | n/a | 0.000 | 3117 | 4488 |
| vector_rerank / tag:refund | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2825 | 2825 |
| vector_rerank / tag:shipping | 3 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2542 | 3236 |
| vector_rerank / tag:sku_lookup | 2 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 3117 | 3140 |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only | 20 | 7 | 0.863 | 0.796 | 1.000 | n/a | 1.000 | 0.300 | 2036 | 3281 |
| vector_rerank | 20 | 8 | 1.000 | 0.917 | 1.000 | n/a | 1.000 | 0.100 | 2802 | 3579 |

### Stage latency

Not publishable: incomplete runs.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| vector_only / embedding | 27 | 1 | 0 | 0 | 405 | 562 |
| vector_only / recall | 27 | 0 | 1 | 0 | 50 | 62 |
| vector_only / rerank (not run) | 0 | 0 | 28 | 0 | n/a | n/a |
| vector_only / generation | 18 | 0 | 10 | 0 | 1957 | 3159 |
| vector_only / judge (not run) | 0 | 0 | 28 | 0 | n/a | n/a |
| vector_only / retrieval total | 27 | — | — | — | 453 | 625 |
| vector_rerank / embedding | 28 | 0 | 0 | 0 | 402 | 466 |
| vector_rerank / recall | 28 | 0 | 0 | 0 | 50 | 62 |
| vector_rerank / rerank | 28 | 0 | 0 | 0 | 437 | 476 |
| vector_rerank / generation | 18 | 0 | 10 | 0 | 2122 | 3772 |
| vector_rerank / judge (not run) | 0 | 0 | 28 | 0 | n/a | n/a |
| vector_rerank / retrieval total | 28 | — | — | — | 890 | 964 |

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
