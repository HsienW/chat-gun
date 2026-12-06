## Retrieval comparison — kb-eval-v2 (test split)

> **Not publishable:** vector_rerank has 1 failed case(s). Incomplete runs are never scored on the successful subset.


### Improvement — hand_authored only

- vector_rerank: comparison refused — incomplete run.

### Origin strata

template scores are diagnostic only. hand_authored records the actual author; unclassified is never inferred to mean human.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / origin:hand_authored | 15 | 5 | 0.394 | 0.506 | 0.880 | n/a | 1.000 | 0.667 | 504 | 2855 |
| vector_only / origin:template | 34 | 6 | 0.256 | 0.346 | 1.000 | n/a | 1.000 | 0.912 | 476 | 2717 |
| vector_only / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| vector_rerank / origin:hand_authored | 15 | 5 | 0.811 | 0.933 | 0.945 | n/a | 1.000 | 0.267 | 2669 | 5424 |
| vector_rerank / origin:template | 34 | 6 | 0.671 | 0.750 | 1.000 | n/a | 1.000 | 0.382 | 2540 | 3794 |
| vector_rerank / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

Authors: [{"strategy":"vector_only","authors":{"agent:codex":20}},{"strategy":"vector_rerank","authors":{"agent:codex":20}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 455 | 455 |
| vector_only / tag:cross_lingual | 11 | 1 | 0.136 | 0.208 | 1.000 | n/a | 1.000 | 0.909 | 463 | 2239 |
| vector_only / tag:cross_source | 10 | 0 | 0.500 | 0.825 | n/a | n/a | n/a | 1.000 | 499 | 4080 |
| vector_only / tag:multi_answer | 11 | 0 | 0.238 | 0.429 | 0.900 | n/a | n/a | 0.455 | 2497 | 4903 |
| vector_only / tag:near_miss | 0 | 11 | n/a | n/a | n/a | n/a | 1.000 | n/a | 452 | 618 |
| vector_only / tag:same_series | 14 | 0 | 0.214 | 0.239 | 1.000 | n/a | n/a | 0.857 | 460 | 2823 |
| vector_only / tag:sku_lookup | 38 | 0 | 0.316 | 0.385 | 1.000 | n/a | n/a | 0.947 | 469 | 2823 |
| vector_rerank / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 913 | 913 |
| vector_rerank / tag:cross_lingual | 11 | 1 | 0.818 | 0.818 | 1.000 | n/a | 1.000 | 0.182 | 2470 | 2938 |
| vector_rerank / tag:cross_source | 10 | 0 | 0.600 | 0.950 | 1.000 | n/a | n/a | 0.800 | 2938 | 4102 |
| vector_rerank / tag:multi_answer | 11 | 0 | 0.906 | 1.000 | 0.945 | n/a | n/a | 0.000 | 3723 | 5426 |
| vector_rerank / tag:near_miss | 0 | 11 | n/a | n/a | n/a | n/a | 1.000 | n/a | 905 | 2669 |
| vector_rerank / tag:same_series | 14 | 0 | 0.786 | 0.786 | 1.000 | n/a | n/a | 0.214 | 2470 | 2862 |
| vector_rerank / tag:sku_lookup | 38 | 0 | 0.658 | 0.750 | 1.000 | n/a | n/a | 0.447 | 2545 | 3794 |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| vector_only | 49 | 11 | 0.298 | 0.395 | 0.925 | n/a | 1.000 | 0.837 | 480 | 2855 |
| vector_rerank | 49 | 11 | 0.714 | 0.806 | 0.981 | n/a | 1.000 | 0.347 | 2545 | 4225 |

### Stage latency

Not publishable: incomplete runs.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| vector_only / embedding | 60 | 0 | 0 | 0 | 412 | 524 |
| vector_only / recall | 60 | 0 | 0 | 0 | 52 | 65 |
| vector_only / rerank (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| vector_only / generation | 16 | 0 | 44 | 0 | 2024 | 4680 |
| vector_only / judge (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| vector_only / retrieval total | 60 | — | — | — | 467 | 576 |
| vector_rerank / embedding | 60 | 0 | 0 | 0 | 403 | 485 |
| vector_rerank / recall | 60 | 0 | 0 | 0 | 50 | 57 |
| vector_rerank / rerank | 60 | 0 | 0 | 0 | 444 | 526 |
| vector_rerank / generation | 47 | 0 | 13 | 0 | 1813 | 4107 |
| vector_rerank / judge (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| vector_rerank / retrieval total | 60 | — | — | — | 895 | 1024 |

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
