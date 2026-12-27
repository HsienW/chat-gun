# Pareto 前沿

只報告不判定。費用來源為 run 內計量（provider 回報 token × 單價表），不取代 console 實際費用。

品質比較 95% bootstrap 區間，P95 延遲與成本比較各次最小至最大值。區間不重疊才標示超出雜訊。任一側 N=1 時延遲與成本雜訊未評估。

幣別與單價表 SHA-256：未記錄

成本維度未納入，以下採品質與延遲兩維。
- vector / kb-eval-v2-2026-12-06-r1/run-vector_only.json 未記錄用量
- rerank / kb-eval-v2-2026-12-06-r1/run-vector_rerank.json 未記錄用量

品質指標為 test.recallAt5（越高越好）。延遲與成本越低越好。

| 配置 | N | 品質 [95% 區間] | P95 延遲 ms [範圍] | 每題平均成本 micro [範圍] | 結果 |
|---|---:|---|---|---|---|
| vector | 1（單次或重複不足） | 0.298299 [0.200355, 0.400347] | 3221 [3221, 3221] | 未納入 | 前沿 |
| rerank | 1（單次或重複不足） | 0.713605 [0.602041, 0.81844] | 5214 [5214, 5214] | 未納入 | 前沿 |

## vector

kb-eval-v2-2026-12-06-r1/run-vector_only.json

## rerank

kb-eval-v2-2026-12-06-r1/run-vector_rerank.json
