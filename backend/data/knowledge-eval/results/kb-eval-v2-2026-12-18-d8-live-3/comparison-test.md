## Retrieval comparison — kb-eval-v2 (test split)

> All cases completed.

- bm25_only tokenizerVersion=kb-tokenizer-v1+icu-78.2+unicode-17.0, fusion={"strategy":"bm25_only","method":"none","k":60,"vectorPool":0,"lexicalPool":20}, coverage=1, lexical degradations=0 

### Improvement — hand_authored only

No configuration pair available.

### Origin strata

template scores are diagnostic only. hand_authored records the actual author; unclassified is never inferred to mean human.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| bm25_only / origin:hand_authored | 15 | 5 | 0.594 | 0.746 | 0.750 | n/a | 1.000 | 0.800 | 47 | 2448 |
| bm25_only / origin:template | 34 | 6 | 0.379 | 0.547 | 1.000 | n/a | 1.000 | 0.824 | 1584 | 3128 |
| bm25_only / origin:unclassified | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

Authors: [{"strategy":"bm25_only","authors":{"agent:codex":20}}]

### Tag strata

Tag strata overlap; their sample counts do not sum to the total.
| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| bm25_only / tag:adversarial | 0 | 1 | n/a | n/a | n/a | n/a | 1.000 | n/a | 47 | 47 |
| bm25_only / tag:cross_lingual | 11 | 1 | 0.955 | 1.000 | n/a | n/a | 1.000 | 1.000 | 21 | 49 |
| bm25_only / tag:cross_source | 10 | 0 | 0.450 | 0.811 | 1.000 | n/a | n/a | 0.900 | 2240 | 3752 |
| bm25_only / tag:multi_answer | 11 | 0 | 0.574 | 0.780 | 0.906 | n/a | n/a | 0.273 | 2230 | 3128 |
| bm25_only / tag:near_miss | 0 | 11 | n/a | n/a | n/a | n/a | 1.000 | n/a | 1487 | 1750 |
| bm25_only / tag:same_series | 14 | 0 | 0.786 | 0.768 | n/a | n/a | n/a | 1.000 | 25 | 1561 |
| bm25_only / tag:sku_lookup | 38 | 0 | 0.408 | 0.558 | 1.000 | n/a | n/a | 0.974 | 1497 | 3413 |

### Mixed aggregate — not a basis for improvement

| Configuration | Answerable n | Abstain n | Recall@5 | MRR | Citation accuracy | Faithfulness | Abstention accuracy | False abstention | Total P50 ms (generation + Judge) | Total P95 ms (generation + Judge) |
|---|---|---|---|---|---|---|---|---|---|---|
| bm25_only | 49 | 11 | 0.445 | 0.608 | 0.917 | n/a | 1.000 | 0.816 | 1544 | 2941 |

### Stage latency

Completed runs: stage measurements may be published.

| Configuration / stage | Completed n | Failed | Not run | Unmeasured | P50 ms | P95 ms |
|---|---|---|---|---|---|---|
| bm25_only / embedding (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| bm25_only / recall (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| bm25_only / lexical_recall | 60 | 0 | 0 | 0 | 23 | 59 |
| bm25_only / fusion (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| bm25_only / rerank (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| bm25_only / generation | 43 | 0 | 17 | 0 | 1666 | 3093 |
| bm25_only / judge (not run) | 0 | 0 | 60 | 0 | n/a | n/a |
| bm25_only / retrieval total | 60 | — | — | — | 23 | 59 |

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
