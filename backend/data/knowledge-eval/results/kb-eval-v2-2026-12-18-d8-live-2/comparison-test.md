## Retrieval comparison — kb-eval-v2 (test split)

> **Not publishable:** hybrid has 90 failed case(s); hybrid_rerank has 90 failed case(s). Incomplete runs are never scored on the successful subset.

- bm25_only tokenizerVersion=kb-tokenizer-v1+icu-78.2+unicode-17.0, fusion={"strategy":"bm25_only","method":"none","k":60,"vectorPool":0,"lexicalPool":20}, coverage=1, lexical degradations=0 
- hybrid tokenizerVersion=kb-tokenizer-v1+icu-78.2+unicode-17.0, fusion={"strategy":"hybrid","method":"rrf","k":60,"vectorPool":20,"lexicalPool":20}, coverage=未量測, lexical degradations=0 
- hybrid_rerank tokenizerVersion=kb-tokenizer-v1+icu-78.2+unicode-17.0, fusion={"strategy":"hybrid_rerank","method":"rrf","k":60,"vectorPool":20,"lexicalPool":20}, coverage=未量測, lexical degradations=0 
> **Not publishable:** comparison refused.

### Improvement — hand_authored only

- hybrid: comparison refused — incomplete, degraded or unverifiable run.
- hybrid_rerank: comparison refused — incomplete, degraded or unverifiable run.

### Origin strata

template scores are diagnostic only. hand_authored records the actual author; unclassified is never inferred to mean human.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| bm25_only / origin:hand_authored | 15 | 5 | 0.594 | 0.746 | 0.625 | n/a | 1.000 | 0.867 | 41 | 2464 |
| bm25_only / origin:template | 34 | 6 | 0.379 | 0.547 | 1.000 | n/a | 1.000 | 0.824 | 1620 | 3130 |
| bm25_only / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid / origin:hand_authored | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid / origin:template | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid_rerank / origin:hand_authored | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid_rerank / origin:template | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid_rerank / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

Authors: [{"strategy":"bm25_only","authors":{"agent:codex":20}},{"strategy":"hybrid","authors":{"agent:codex":20}},{"strategy":"hybrid_rerank","authors":{"agent:codex":20}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| bm25_only / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 41 | 41 |
| bm25_only / tag:cross_lingual | 11 | 1 | 0.955 | 1.000 | n/a | n/a | 1.000 | 1.000 | 20 | 36 |
| bm25_only / tag:cross_source | 10 | 0 | 0.450 | 0.811 | n/a | n/a | n/a | 1.000 | 2461 | 3784 |
| bm25_only / tag:multi_answer | 11 | 0 | 0.574 | 0.780 | 0.906 | n/a | n/a | 0.273 | 2247 | 3309 |
| bm25_only / tag:near_miss | 0 | 11 | n/a | n/a | n/a | n/a | 1.000 | n/a | 1304 | 1505 |
| bm25_only / tag:same_series | 14 | 0 | 0.786 | 0.768 | n/a | n/a | n/a | 1.000 | 22 | 1531 |
| bm25_only / tag:sku_lookup | 38 | 0 | 0.408 | 0.558 | n/a | n/a | n/a | 1.000 | 1542 | 3784 |
| hybrid / tag:adversarial | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid / tag:cross_lingual | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid / tag:cross_source | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid / tag:multi_answer | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid / tag:near_miss | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid / tag:same_series | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid / tag:sku_lookup | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid_rerank / tag:adversarial | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid_rerank / tag:cross_lingual | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid_rerank / tag:cross_source | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid_rerank / tag:multi_answer | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid_rerank / tag:near_miss | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid_rerank / tag:same_series | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid_rerank / tag:sku_lookup | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| bm25_only | 49 | 11 | 0.445 | 0.608 | 0.906 | n/a | 1.000 | 0.837 | 1505 | 3130 |
| hybrid | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| hybrid_rerank | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

### Stage latency

Not publishable: incomplete or degraded runs.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| bm25_only / embedding (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| bm25_only / recall (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| bm25_only / lexical_recall | 60 | 0 | 0 | 0 | 22 | 50 |
| bm25_only / fusion (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| bm25_only / rerank (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| bm25_only / generation | 43 | 0 | 17 | 0 | 1741 | 3265 |
| bm25_only / judge (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| bm25_only / retrieval total | 60 | — | — | — | 22 | 50 |
| hybrid / embedding | 0 | 60 | 0 | 0 | n/a | n/a |
| hybrid / recall (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid / lexical_recall (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid / fusion (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid / rerank (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid / generation (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid / judge (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid / retrieval total | 0 | — | — | — | n/a | n/a |
| hybrid_rerank / embedding | 0 | 60 | 0 | 0 | n/a | n/a |
| hybrid_rerank / recall (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid_rerank / lexical_recall (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid_rerank / fusion (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid_rerank / rerank (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid_rerank / generation (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid_rerank / judge (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| hybrid_rerank / retrieval total | 0 | — | — | — | n/a | n/a |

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
prompts kb-answer-v1; threshold kb-threshold-v2; config kb-config-v2;
runs 1; date 2026-12-18;
manual inspection 0/10.
Figures show method efficacy on a synthetic, controlled dataset, not production performance.
Evaluation sends the raw_question unchanged with default topK and no source-type filter. Online kb_search uses a model-assembled query and parameters, with a different answer prompt. These scores are not online end-to-end quality and do not measure query construction or tool parameter selection.
cross_lingual scores use untranslated original questions against English sources; they do not establish online multilingual quality. Offline scores imply no fixed direction of online bias.
