## Retrieval comparison — kb-eval-v2 (dev split)

> All cases completed.

- hybrid_rerank tokenizerVersion=kb-tokenizer-v1+icu-78.2+unicode-17.0, fusion={"strategy":"hybrid_rerank","method":"rrf","k":60,"vectorPool":20,"lexicalPool":20}, coverage=1, lexical degradations=0 

### Improvement — hand_authored only

No configuration pair available.

### Origin strata

template scores are diagnostic only. hand_authored records the actual author; unclassified is never inferred to mean human.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| hybrid_rerank / origin:hand_authored | 7 | 3 | 0.857 | 0.929 | 0.929 | n/a | 1.000 | 0.000 | 2288 | 6057 |
| hybrid_rerank / origin:template | 18 | 2 | 0.972 | 1.000 | 1.000 | n/a | 0.500 | 0.056 | 3023 | 4232 |
| hybrid_rerank / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

Authors: [{"strategy":"hybrid_rerank","authors":{"agent:codex":10}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| hybrid_rerank / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 491 | 491 |
| hybrid_rerank / tag:cross_lingual | 5 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2751 | 3391 |
| hybrid_rerank / tag:cross_source | 5 | 0 | 0.700 | 0.900 | 0.875 | n/a | n/a | 0.200 | 2819 | 3651 |
| hybrid_rerank / tag:multi_answer | 4 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 3291 | 6057 |
| hybrid_rerank / tag:near_miss | 0 | 5 | n/a | n/a | n/a | n/a | 0.800 | n/a | 499 | 2912 |
| hybrid_rerank / tag:same_series | 5 | 0 | 1.000 | 1.000 | 1.000 | n/a | n/a | 0.000 | 2751 | 3592 |
| hybrid_rerank / tag:sku_lookup | 21 | 0 | 0.929 | 0.976 | 0.975 | n/a | n/a | 0.048 | 3023 | 3651 |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| hybrid_rerank | 25 | 5 | 0.940 | 0.980 | 0.979 | n/a | 0.800 | 0.040 | 2912 | 4877 |

### Stage latency

Completed runs: stage measurements may be published.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| hybrid_rerank / embedding | 30 | 0 | 0 | 0 | 389 | 567 |
| hybrid_rerank / recall | 30 | 0 | 0 | 0 | 50 | 67 |
| hybrid_rerank / lexical_recall | 30 | 0 | 0 | 0 | 60 | 77 |
| hybrid_rerank / fusion | 30 | 0 | 0 | 0 | 0 | 1 |
| hybrid_rerank / rerank | 30 | 0 | 0 | 0 | 444 | 627 |
| hybrid_rerank / generation | 26 | 0 | 4 | 0 | 2196 | 3692 |
| hybrid_rerank / judge (not run) | 0 | 0 | 30 | 0 | n/a | n/a |
| hybrid_rerank / retrieval total | 30 | — | — | — | 944 | 1183 |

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
prompts kb-answer-v1; threshold kb-threshold-v1; config kb-config-v2;
runs 1; date 2026-12-23;
manual inspection 0/10.
Figures show method efficacy on a synthetic, controlled dataset, not production performance.
Evaluation sends the raw_question unchanged with default topK and no source-type filter. Online kb_search uses a model-assembled query and parameters, with a different answer prompt. These scores are not online end-to-end quality and do not measure query construction or tool parameter selection.
cross_lingual scores use untranslated original questions against English sources; they do not establish online multilingual quality. Offline scores imply no fixed direction of online bias.
