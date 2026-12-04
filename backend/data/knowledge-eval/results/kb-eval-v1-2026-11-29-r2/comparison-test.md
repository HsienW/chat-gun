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
| vector_only / origin:unclassified | 20 | 8 | 0.863 | 0.796 | 0.938 | n/a | 1.000 | 0.350 | 1372 | 2014 |
| vector_rerank / origin:hand_authored | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:template | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:unclassified | 20 | 8 | 1.000 | 0.917 | 1.000 | n/a | 1.000 | 0.200 | 1948 | 2742 |

Authors: [{"strategy":"vector_only","authors":{}},{"strategy":"vector_rerank","authors":{}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / tag:abstain | 0 | 8 | n/a | n/a | n/a | n/a | 1.000 | n/a | 448 | 1246 |
| vector_only / tag:adversarial | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 1746 | 1746 |
| vector_only / tag:cross_lingual | 3 | 2 | 1.000 | 0.733 | 1.000 | n/a | 1.000 | 0.667 | 453 | 1892 |
| vector_only / tag:faq | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 1977 | 1977 |
| vector_only / tag:multi_answer | 1 | 0 | 0.250 | 0.200 | 0.200 | n/a | n/a | 0.000 | 3222 | 3222 |
| vector_only / tag:near_miss | 0 | 4 | n/a | n/a | n/a | n/a | 1.000 | n/a | 448 | 1246 |
| vector_only / tag:order | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 1784 | 1784 |
| vector_only / tag:policy | 12 | 0 | 0.917 | 0.866 | 1.000 | n/a | n/a | 0.417 | 1412 | 2014 |
| vector_only / tag:product | 7 | 0 | 0.750 | 0.646 | 0.840 | n/a | n/a | 0.286 | 1850 | 3222 |
| vector_only / tag:refund | 1 | 0 | 1.000 | 1.000 | n/a | n/a | n/a | 1.000 | 444 | 444 |
| vector_only / tag:shipping | 3 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.333 | 1372 | 1604 |
| vector_only / tag:sku_lookup | 2 | 0 | 0.500 | 0.163 | n/a | n/a | n/a | 1.000 | 1226 | 1892 |
| vector_rerank / tag:abstain | 0 | 8 | n/a | n/a | n/a | n/a | 1.000 | n/a | 891 | 1173 |
| vector_rerank / tag:adversarial | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 1980 | 1980 |
| vector_rerank / tag:cross_lingual | 3 | 2 | 1.000 | 1.000 | 1.000 | n/a | 1.000 | 0.000 | 2234 | 2524 |
| vector_rerank / tag:faq | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2259 | 2259 |
| vector_rerank / tag:multi_answer | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2742 | 2742 |
| vector_rerank / tag:near_miss | 0 | 4 | n/a | n/a | n/a | n/a | 1.000 | n/a | 877 | 1007 |
| vector_rerank / tag:order | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2510 | 2510 |
| vector_rerank / tag:policy | 12 | 0 | 1.000 | 0.944 | 1.000 | n/a | n/a | 0.250 | 1980 | 2638 |
| vector_rerank / tag:product | 7 | 0 | 1.000 | 0.857 | 1.000 | n/a | n/a | 0.143 | 2136 | 2781 |
| vector_rerank / tag:refund | 1 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2524 | 2524 |
| vector_rerank / tag:shipping | 3 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.333 | 1772 | 1866 |
| vector_rerank / tag:sku_lookup | 2 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 1949 | 2234 |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only | 20 | 8 | 0.863 | 0.796 | 0.938 | n/a | 1.000 | 0.350 | 1372 | 2014 |
| vector_rerank | 20 | 8 | 1.000 | 0.917 | 1.000 | n/a | 1.000 | 0.200 | 1948 | 2742 |

### Stage latency

Completed runs: stage measurements may be published.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| vector_only / embedding | 28 | 0 | 0 | 0 | 414 | 696 |
| vector_only / recall | 28 | 0 | 0 | 0 | 52 | 70 |
| vector_only / rerank (not run) | 0 | 0 | 28 | 0 | n/a | n/a |
| vector_only / generation | 18 | 0 | 10 | 0 | 1145 | 2653 |
| vector_only / judge (not run) | 0 | 0 | 28 | 0 | n/a | n/a |
| vector_only / retrieval total | 28 | — | — | — | 464 | 747 |
| vector_rerank / embedding | 28 | 0 | 0 | 0 | 419 | 732 |
| vector_rerank / recall | 28 | 0 | 0 | 0 | 50 | 72 |
| vector_rerank / rerank | 28 | 0 | 0 | 0 | 447 | 504 |
| vector_rerank / generation | 18 | 0 | 10 | 0 | 1099 | 1908 |
| vector_rerank / judge (not run) | 0 | 0 | 28 | 0 | n/a | n/a |
| vector_rerank / retrieval total | 28 | — | — | — | 926 | 1239 |

Rerank P50/P95 use completed rerank calls only; failed rerank waiting time remains in retrieval total. Embedding/recall failures are excluded from retrieval total. Unmeasured and not-run stages are never inferred as zero.
Sequential runs include connection cold starts and local network conditions; these are evaluation-environment timings, not production latency.

**Definitions.** Recall@5 and MRR rank unique sources before the evidence threshold (answerable cases).
Citation accuracy is the share of answer citations that resolve to returned evidence and belong to a relevant source (answered, answerable cases).
Faithfulness is model-assisted (share of supported claims) and is published only with a manual inspection of at least 10 cases.
Abstention accuracy counts abstain cases where the system declined; false abstention counts answerable cases where it declined.

**Provenance.**
- 生成模型：{"chat":"qwen3.5-flash"}；thinking=false；endpoint=dashscope.aliyuncs.com
dataset SHA-256 420c787fb612a60a6edd72a838c34dbfe2a4a3d4f1b328b989e326e563b3f88d; queryMode raw_question;
dataset kb-eval-v1, corpus kb-v1 (**synthetic**), split test;
embedding text-embedding-v4 (text-embedding-v4:1024), rerank qwen3-rerank, generation qwen3.5-flash, judge none;
prompts kb-answer-v1; threshold kb-threshold-v1; config kb-config-v1;
runs 1; date 2026-11-30;
manual inspection 0/10.
Figures show method efficacy on a synthetic, controlled dataset, not production performance.
Evaluation sends the raw_question unchanged with default topK and no source-type filter. Online kb_search uses a model-assembled query and parameters, with a different answer prompt. These scores are not online end-to-end quality and do not measure query construction or tool parameter selection.
cross_lingual scores use untranslated original questions against English sources; they do not establish online multilingual quality. Offline scores imply no fixed direction of online bias.
