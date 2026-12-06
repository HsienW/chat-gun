## Retrieval comparison — kb-eval-v1 (dev split)

> **Not publishable:** vector_only has 1 failed case(s). Incomplete runs are never scored on the successful subset.


### Improvement — hand_authored only

- vector_rerank: comparison refused — incomplete run.

### Origin strata

template scores are diagnostic only. hand_authored records the actual author; unclassified is never inferred to mean human.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / origin:hand_authored | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_only / origin:template | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_only / origin:unclassified | 9 | 3 | 0.889 | 0.744 | 1.000 | n/a | 1.000 | 0.333 | 2187 | 3306 |
| vector_rerank / origin:hand_authored | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:template | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:unclassified | 9 | 3 | 0.889 | 0.889 | 0.938 | n/a | 1.000 | 0.111 | 2652 | 3961 |

Authors: [{"strategy":"vector_only","authors":{}},{"strategy":"vector_rerank","authors":{}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / tag:abstain | 0 | 3 | n/a | n/a | n/a | n/a | 1.000 | n/a | 422 | 482 |
| vector_only / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 422 | 422 |
| vector_only / tag:cross_lingual | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 3306 | 3306 |
| vector_only / tag:faq | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2548 | 2548 |
| vector_only / tag:order | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2715 | 2715 |
| vector_only / tag:policy | 6 | 0 | 0.833 | 0.750 | 1.000 | n/a | n/a | 0.333 | 2194 | 3306 |
| vector_only / tag:product | 3 | 0 | 0.667 | 0.400 | 1.000 | n/a | n/a | 0.667 | 2187 | 2563 |
| vector_only / tag:refund | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2445 | 2445 |
| vector_only / tag:sku_lookup | 2 | 0 | 0.500 | 0.100 | n/a | n/a | n/a | 1.000 | 2062 | 2187 |
| vector_only / tag:warranty | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 1861 | 1861 |
| vector_rerank / tag:abstain | 0 | 3 | n/a | n/a | n/a | n/a | 1.000 | n/a | 840 | 896 |
| vector_rerank / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 896 | 896 |
| vector_rerank / tag:cross_lingual | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 3387 | 3387 |
| vector_rerank / tag:faq | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2652 | 2652 |
| vector_rerank / tag:order | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 3019 | 3019 |
| vector_rerank / tag:policy | 6 | 0 | 0.833 | 0.833 | 0.900 | n/a | n/a | 0.167 | 2982 | 3961 |
| vector_rerank / tag:product | 3 | 0 | 0.667 | 0.667 | 1.000 | n/a | n/a | 0.333 | 2702 | 2767 |
| vector_rerank / tag:refund | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2591 | 2591 |
| vector_rerank / tag:sku_lookup | 2 | 0 | 0.500 | 0.500 | 1.000 | n/a | n/a | 0.500 | 2479 | 2767 |
| vector_rerank / tag:warranty | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2982 | 2982 |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only | 9 | 3 | 0.889 | 0.744 | 1.000 | n/a | 1.000 | 0.333 | 2187 | 3306 |
| vector_rerank | 9 | 3 | 0.889 | 0.889 | 0.938 | n/a | 1.000 | 0.111 | 2652 | 3961 |

### Stage latency

Not publishable: incomplete runs.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| vector_only / embedding | 12 | 0 | 0 | 0 | 406 | 677 |
| vector_only / recall | 12 | 0 | 0 | 0 | 49 | 51 |
| vector_only / rerank (not run) | 0 | 0 | 12 | 0 | n/a | n/a |
| vector_only / generation | 9 | 0 | 3 | 0 | 1731 | 2841 |
| vector_only / judge (not run) | 0 | 0 | 12 | 0 | n/a | n/a |
| vector_only / retrieval total | 12 | — | — | — | 455 | 727 |
| vector_rerank / embedding | 12 | 0 | 0 | 0 | 404 | 631 |
| vector_rerank / recall | 12 | 0 | 0 | 0 | 48 | 62 |
| vector_rerank / rerank | 12 | 0 | 0 | 0 | 435 | 463 |
| vector_rerank / generation | 9 | 0 | 3 | 0 | 1871 | 3050 |
| vector_rerank / judge (not run) | 0 | 0 | 12 | 0 | n/a | n/a |
| vector_rerank / retrieval total | 12 | — | — | — | 895 | 1012 |

Rerank P50/P95 use completed rerank calls only; failed rerank waiting time remains in retrieval total. Embedding/recall failures are excluded from retrieval total. Unmeasured and not-run stages are never inferred as zero.
Sequential runs include connection cold starts and local network conditions; these are evaluation-environment timings, not production latency.

**Definitions.** Recall@5 and MRR rank unique sources before the evidence threshold (answerable cases).
Citation accuracy is the share of answer citations that resolve to returned evidence and belong to a relevant source (answered, answerable cases).
Faithfulness is model-assisted (share of supported claims) and is published only with a manual inspection of at least 10 cases.
Abstention accuracy counts abstain cases where the system declined; false abstention counts answerable cases where it declined.

**Provenance.**
- 生成模型：{"chat":"qwen3.7-plus"}；thinking=false；endpoint=dashscope.aliyuncs.com
dataset SHA-256 420c787fb612a60a6edd72a838c34dbfe2a4a3d4f1b328b989e326e563b3f88d; queryMode raw_question;
dataset kb-eval-v1, corpus kb-v1 (**synthetic**), split dev;
embedding text-embedding-v4 (text-embedding-v4:1024), rerank qwen3-rerank, generation qwen3.7-plus, judge none;
prompts kb-answer-v1; threshold kb-threshold-v1; config kb-config-v1;
runs 1; date 2026-12-06;
manual inspection 0/10.
Figures show method efficacy on a synthetic, controlled dataset, not production performance.
Evaluation sends the raw_question unchanged with default topK and no source-type filter. Online kb_search uses a model-assembled query and parameters, with a different answer prompt. These scores are not online end-to-end quality and do not measure query construction or tool parameter selection.
cross_lingual scores use untranslated original questions against English sources; they do not establish online multilingual quality. Offline scores imply no fixed direction of online bias.
