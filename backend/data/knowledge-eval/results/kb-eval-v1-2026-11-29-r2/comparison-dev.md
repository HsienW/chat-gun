## Retrieval comparison — kb-eval-v1 (dev split)

> All cases completed.


### Improvement — hand_authored only

- vector_rerank vs vector_only / hand_authored: no human stratum; n=0.

### Origin strata

template scores are diagnostic only. hand_authored records the actual author; unclassified is never inferred to mean human.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / origin:hand_authored | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_only / origin:template | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_only / origin:unclassified | 9 | 3 | 0.889 | 0.744 | 1.000 | n/a | 1.000 | 0.333 | 1511 | 2186 |
| vector_rerank / origin:hand_authored | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:template | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:unclassified | 9 | 3 | 0.889 | 0.889 | 1.000 | n/a | 1.000 | 0.111 | 2016 | 3677 |

Authors: [{"strategy":"vector_only","authors":{}},{"strategy":"vector_rerank","authors":{}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / tag:abstain | 0 | 3 | n/a | n/a | n/a | n/a | 1.000 | n/a | 494 | 654 |
| vector_only / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 654 | 654 |
| vector_only / tag:cross_lingual | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 1430 | 1430 |
| vector_only / tag:faq | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 1511 | 1511 |
| vector_only / tag:order | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2060 | 2060 |
| vector_only / tag:policy | 6 | 0 | 0.833 | 0.750 | 1.000 | n/a | n/a | 0.333 | 1662 | 2186 |
| vector_only / tag:product | 3 | 0 | 0.667 | 0.400 | 1.000 | n/a | n/a | 0.667 | 2032 | 2186 |
| vector_only / tag:refund | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 1662 | 1662 |
| vector_only / tag:sku_lookup | 2 | 0 | 0.500 | 0.100 | n/a | n/a | n/a | 1.000 | 2032 | 2186 |
| vector_only / tag:warranty | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 1460 | 1460 |
| vector_rerank / tag:abstain | 0 | 3 | n/a | n/a | n/a | n/a | 1.000 | n/a | 916 | 1293 |
| vector_rerank / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 893 | 893 |
| vector_rerank / tag:cross_lingual | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 3677 | 3677 |
| vector_rerank / tag:faq | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2016 | 2016 |
| vector_rerank / tag:order | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2332 | 2332 |
| vector_rerank / tag:policy | 6 | 0 | 0.833 | 0.833 | 1.000 | n/a | n/a | 0.167 | 2264 | 3677 |
| vector_rerank / tag:product | 3 | 0 | 0.667 | 0.667 | 1.000 | n/a | n/a | 0.333 | 2050 | 2512 |
| vector_rerank / tag:refund | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 1923 | 1923 |
| vector_rerank / tag:sku_lookup | 2 | 0 | 0.500 | 0.500 | 1.000 | n/a | n/a | 0.500 | 2050 | 2512 |
| vector_rerank / tag:warranty | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2264 | 2264 |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only | 9 | 3 | 0.889 | 0.744 | 1.000 | n/a | 1.000 | 0.333 | 1511 | 2186 |
| vector_rerank | 9 | 3 | 0.889 | 0.889 | 1.000 | n/a | 1.000 | 0.111 | 2016 | 3677 |

### Stage latency

Completed runs: stage measurements may be published.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| vector_only / embedding | 12 | 0 | 0 | 0 | 443 | 864 |
| vector_only / recall | 12 | 0 | 0 | 0 | 52 | 75 |
| vector_only / rerank (not run) | 0 | 0 | 12 | 0 | n/a | n/a |
| vector_only / generation | 9 | 0 | 3 | 0 | 1141 | 1702 |
| vector_only / judge (not run) | 0 | 0 | 12 | 0 | n/a | n/a |
| vector_only / retrieval total | 12 | — | — | — | 500 | 916 |
| vector_rerank / embedding | 12 | 0 | 0 | 0 | 427 | 810 |
| vector_rerank / recall | 12 | 0 | 0 | 0 | 52 | 74 |
| vector_rerank / rerank | 12 | 0 | 0 | 0 | 435 | 1309 |
| vector_rerank / generation | 9 | 0 | 3 | 0 | 1284 | 1720 |
| vector_rerank / judge (not run) | 0 | 0 | 12 | 0 | n/a | n/a |
| vector_rerank / retrieval total | 12 | — | — | — | 914 | 1956 |

Rerank P50/P95 use completed rerank calls only; failed rerank waiting time remains in retrieval total. Embedding/recall failures are excluded from retrieval total. Unmeasured and not-run stages are never inferred as zero.
Sequential runs include connection cold starts and local network conditions; these are evaluation-environment timings, not production latency.

**Definitions.** Recall@5 and MRR rank unique sources before the evidence threshold (answerable cases).
Citation accuracy is the share of answer citations that resolve to returned evidence and belong to a relevant source (answered, answerable cases).
Faithfulness is model-assisted (share of supported claims) and is published only with a manual inspection of at least 10 cases.
Abstention accuracy counts abstain cases where the system declined; false abstention counts answerable cases where it declined.

**Provenance.**
- 生成模型：{"chat":"qwen3.5-flash"}；thinking=false；endpoint=dashscope.aliyuncs.com
dataset SHA-256 420c787fb612a60a6edd72a838c34dbfe2a4a3d4f1b328b989e326e563b3f88d; queryMode raw_question;
dataset kb-eval-v1, corpus kb-v1 (**synthetic**), split dev;
embedding text-embedding-v4 (text-embedding-v4:1024), rerank qwen3-rerank, generation qwen3.5-flash, judge none;
prompts kb-answer-v1; threshold kb-threshold-v1; config kb-config-v1;
runs 1; date 2026-11-30;
manual inspection 0/10.
Figures show method efficacy on a synthetic, controlled dataset, not production performance.
Evaluation sends the raw_question unchanged with default topK and no source-type filter. Online kb_search uses a model-assembled query and parameters, with a different answer prompt. These scores are not online end-to-end quality and do not measure query construction or tool parameter selection.
cross_lingual scores use untranslated original questions against English sources; they do not establish online multilingual quality. Offline scores imply no fixed direction of online bias.
