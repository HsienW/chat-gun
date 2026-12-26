## Retrieval comparison — kb-eval-v2 (test split)

> All cases completed.

- hybrid tokenizerVersion=kb-tokenizer-v1+icu-78.2+unicode-17.0, fusion={"strategy":"hybrid","method":"rrf","k":60,"vectorPool":20,"lexicalPool":20}, coverage=1, lexical degradations=0 
- hybrid_rerank tokenizerVersion=kb-tokenizer-v1+icu-78.2+unicode-17.0, fusion={"strategy":"hybrid_rerank","method":"rrf","k":60,"vectorPool":20,"lexicalPool":20}, coverage=1, lexical degradations=0 

### Improvement — hand_authored only

- hybrid_rerank requires explicit paired mapping and kb-hybrid-gate-v1. cross_lingual: non-inferiority only.

### Origin strata

template scores are diagnostic only. hand_authored records the actual author; unclassified is never inferred to mean human.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| hybrid / origin:hand_authored | 15 | 5 | 0.672 | 0.695 | 0.693 | n/a | 1.000 | 0.533 | 566 | 3667 |
| hybrid / origin:template | 34 | 6 | 0.589 | 0.677 | 1.000 | n/a | 1.000 | 0.882 | 527 | 3166 |
| hybrid / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid_rerank / origin:hand_authored | 15 | 5 | 0.911 | 1.000 | 0.836 | n/a | 1.000 | 0.267 | 2879 | 4755 |
| hybrid_rerank / origin:template | 34 | 6 | 0.979 | 0.985 | 1.000 | n/a | 1.000 | 0.059 | 2666 | 4114 |
| hybrid_rerank / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

Authors: [{"strategy":"hybrid","authors":{"agent:codex":20}},{"strategy":"hybrid_rerank","authors":{"agent:codex":20}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| hybrid / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 493 | 493 |
| hybrid / tag:cross_lingual | 11 | 1 | 0.955 | 0.776 | 1.000 | n/a | 1.000 | 0.818 | 526 | 2199 |
| hybrid / tag:cross_source | 10 | 0 | 0.550 | 0.795 | n/a | n/a | n/a | 1.000 | 498 | 3407 |
| hybrid / tag:multi_answer | 11 | 0 | 0.329 | 0.556 | 0.731 | n/a | n/a | 0.273 | 3166 | 4641 |
| hybrid / tag:near_miss | 0 | 11 | n/a | n/a | n/a | n/a | 1.000 | n/a | 510 | 640 |
| hybrid / tag:same_series | 14 | 0 | 0.929 | 0.777 | 1.000 | n/a | n/a | 0.786 | 558 | 2413 |
| hybrid / tag:sku_lookup | 38 | 0 | 0.697 | 0.720 | 1.000 | n/a | n/a | 0.921 | 518 | 2614 |
| hybrid_rerank / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 1061 | 1061 |
| hybrid_rerank / tag:cross_lingual | 11 | 1 | 1.000 | 1.000 | 1.000 | n/a | 1.000 | 0.091 | 2762 | 3621 |
| hybrid_rerank / tag:cross_source | 10 | 0 | 0.850 | 0.950 | 1.000 | n/a | n/a | 0.600 | 2979 | 4114 |
| hybrid_rerank / tag:multi_answer | 11 | 0 | 0.952 | 1.000 | 0.836 | n/a | n/a | 0.000 | 3750 | 4781 |
| hybrid_rerank / tag:near_miss | 0 | 11 | n/a | n/a | n/a | n/a | 1.000 | n/a | 994 | 2873 |
| hybrid_rerank / tag:same_series | 14 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2762 | 3621 |
| hybrid_rerank / tag:sku_lookup | 38 | 0 | 0.961 | 0.987 | 1.000 | n/a | n/a | 0.158 | 2782 | 4448 |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| hybrid | 49 | 11 | 0.615 | 0.683 | 0.805 | n/a | 1.000 | 0.776 | 545 | 3407 |
| hybrid_rerank | 49 | 11 | 0.959 | 0.990 | 0.958 | n/a | 1.000 | 0.122 | 2797 | 4697 |

### Stage latency

Completed runs: stage measurements may be published.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| hybrid / embedding | 60 | 0 | 0 | 0 | 392 | 552 |
| hybrid / recall | 60 | 0 | 0 | 0 | 50 | 61 |
| hybrid / lexical_recall | 60 | 0 | 0 | 0 | 57 | 90 |
| hybrid / fusion | 60 | 0 | 0 | 0 | 0 | 0 |
| hybrid / rerank (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid / generation | 16 | 0 | 44 | 0 | 2041 | 4148 |
| hybrid / judge (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid / retrieval total | 60 | — | — | — | 501 | 664 |
| hybrid_rerank / embedding | 60 | 0 | 0 | 0 | 389 | 575 |
| hybrid_rerank / recall | 60 | 0 | 0 | 0 | 51 | 67 |
| hybrid_rerank / lexical_recall | 60 | 0 | 0 | 0 | 60 | 95 |
| hybrid_rerank / fusion | 60 | 0 | 0 | 0 | 0 | 0 |
| hybrid_rerank / rerank | 60 | 0 | 0 | 0 | 428 | 484 |
| hybrid_rerank / generation | 51 | 0 | 9 | 0 | 1973 | 3870 |
| hybrid_rerank / judge (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid_rerank / retrieval total | 60 | — | — | — | 933 | 1086 |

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
