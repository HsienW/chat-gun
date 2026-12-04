# Master 決策（2026-12-04）

評測 endpoint 為北京，非部署區域。部署設定變更由 `demo-predeploy-cost-and-packaging` 處理。

**kb-eval gate FAIL，Master 例外接受。** Master 選擇選項 A：kb-eval 涵蓋的生成用途採用 `qwen3.7-plus`，其他用途採用 `qwen3.5-flash`。chain-eval 使用 `qwen3.5-flash` 的 gate 判定為 PASS。

| 未通過的 dev 規則 | 基準 | fallback r2 | 容差 |
|---|---:|---:|---:|
| vector_only · citationAccuracy | 100% | 85.71% | 0 |
| vector_rerank · citationAccuracy | 100% | 93.75% | 0 |

**CCR 推論（coordinator-result-arbitration-021）**：兩條規則的差異均涉及 `kb-eval-v1-pol-01`。基準模型棄答，該題未計入引用分母。fallback 改為作答：vector_only 僅取得並引用 `faq-wrong-item`，該題引用得分為 0/1；vector_rerank 正確引用 `policy-return-window`，但額外引用 `faq-wrong-item`，得分為 1/2。CCR 推測，證據選取及引用指標對單題的敏感度較可能解釋這項差異。
