## Retrieval comparison — kb-eval-v2 (test split)

> **Not publishable:** hybrid_rerank has 1 failed case(s). Incomplete runs are never scored on the successful subset.

- hybrid tokenizerVersion=kb-tokenizer-v1+icu-78.2+unicode-17.0, fusion={"strategy":"hybrid","method":"rrf","k":60,"vectorPool":20,"lexicalPool":20}, coverage=1, lexical degradations=0 
- hybrid_rerank tokenizerVersion=kb-tokenizer-v1+icu-78.2+unicode-17.0, fusion={"strategy":"hybrid_rerank","method":"rrf","k":60,"vectorPool":20,"lexicalPool":20}, coverage=未量測, lexical degradations=0 
> **Not publishable:** comparison refused.

### Improvement — hand_authored only

- hybrid_rerank: comparison refused — incomplete, degraded or unverifiable run.

### Origin strata

template scores are diagnostic only. hand_authored records the actual author; unclassified is never inferred to mean human.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| hybrid / origin:hand_authored | 15 | 5 | 0.672 | 0.695 | 0.693 | n/a | 1.000 | 0.533 | 562 | 4551 |
| hybrid / origin:template | 34 | 6 | 0.589 | 0.677 | 1.000 | n/a | 1.000 | 0.882 | 480 | 2867 |
| hybrid / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid_rerank / origin:hand_authored | 15 | 5 | 0.911 | 1.000 | 0.850 | n/a | 1.000 | 0.200 | 2700 | 4934 |
| hybrid_rerank / origin:template (degraded 1) | 33 | 6 | 0.979 | 0.985 | 1.000 | n/a | 1.000 | 0.091 | 2856 | 6118 |
| hybrid_rerank / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

Authors: [{"strategy":"hybrid","authors":{"agent:codex":20}},{"strategy":"hybrid_rerank","authors":{"agent:codex":20}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| hybrid / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 300 | 300 |
| hybrid / tag:cross_lingual | 11 | 1 | 0.955 | 0.776 | 1.000 | n/a | 1.000 | 0.818 | 518 | 2685 |
| hybrid / tag:cross_source | 10 | 0 | 0.550 | 0.795 | n/a | n/a | n/a | 1.000 | 492 | 3375 |
| hybrid / tag:multi_answer | 11 | 0 | 0.329 | 0.556 | 0.731 | n/a | n/a | 0.273 | 2867 | 5258 |
| hybrid / tag:near_miss | 0 | 11 | n/a | n/a | n/a | n/a | 1.000 | n/a | 512 | 586 |
| hybrid / tag:same_series | 14 | 0 | 0.929 | 0.777 | 1.000 | n/a | n/a | 0.786 | 546 | 2685 |
| hybrid / tag:sku_lookup | 38 | 0 | 0.697 | 0.720 | 1.000 | n/a | n/a | 0.921 | 336 | 2972 |
| hybrid_rerank / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 462 | 462 |
| hybrid_rerank / tag:cross_lingual | 10 | 1 | 1.000 | 1.000 | 1.000 | n/a | 1.000 | 0.000 | 2723 | 3419 |
| hybrid_rerank / tag:cross_source | 10 | 0 | 0.850 | 0.950 | 1.000 | n/a | n/a | 0.500 | 3543 | 5358 |
| hybrid_rerank / tag:multi_answer | 11 | 0 | 0.952 | 1.000 | 0.836 | n/a | n/a | 0.000 | 4642 | 5475 |
| hybrid_rerank / tag:near_miss | 0 | 11 | n/a | n/a | n/a | n/a | 1.000 | n/a | 943 | 2441 |
| hybrid_rerank / tag:same_series | 13 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2749 | 3419 |
| hybrid_rerank / tag:sku_lookup (degraded 1) | 37 | 0 | 0.959 | 0.986 | 1.000 | n/a | n/a | 0.162 | 2806 | 6118 |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| hybrid | 49 | 11 | 0.615 | 0.683 | 0.805 | n/a | 1.000 | 0.776 | 516 | 3587 |
| hybrid_rerank (degraded 1) | 48 | 11 | 0.958 | 0.990 | 0.957 | n/a | 1.000 | 0.125 | 2806 | 5642 |

### Stage latency

Not publishable: incomplete or degraded runs.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| hybrid / embedding | 60 | 0 | 0 | 0 | 386 | 501 |
| hybrid / recall | 60 | 0 | 0 | 0 | 50 | 59 |
| hybrid / lexical_recall | 60 | 0 | 0 | 0 | 60 | 87 |
| hybrid / fusion | 60 | 0 | 0 | 0 | 0 | 1 |
| hybrid / rerank (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid / generation | 16 | 0 | 44 | 0 | 2150 | 4474 |
| hybrid / judge (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid / retrieval total | 60 | — | — | — | 496 | 638 |
| hybrid_rerank / embedding | 59 | 1 | 0 | 0 | 387 | 515 |
| hybrid_rerank / recall | 59 | 0 | 1 | 0 | 50 | 70 |
| hybrid_rerank / lexical_recall | 59 | 0 | 1 | 0 | 60 | 88 |
| hybrid_rerank / fusion | 59 | 0 | 1 | 0 | 0 | 1 |
| hybrid_rerank / rerank | 58 | 1 | 1 | 0 | 436 | 475 |
| hybrid_rerank / generation | 49 | 0 | 11 | 0 | 2248 | 4548 |
| hybrid_rerank / judge (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid_rerank / retrieval total | 59 | — | — | — | 930 | 1197 |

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
prompts kb-answer-v1; threshold kb-threshold-v1; config kb-config-v2;
runs 1; date 2026-12-23;
manual inspection 0/10.
Figures show method efficacy on a synthetic, controlled dataset, not production performance.
Evaluation sends the raw_question unchanged with default topK and no source-type filter. Online kb_search uses a model-assembled query and parameters, with a different answer prompt. These scores are not online end-to-end quality and do not measure query construction or tool parameter selection.
cross_lingual scores use untranslated original questions against English sources; they do not establish online multilingual quality. Offline scores imply no fixed direction of online bias.
