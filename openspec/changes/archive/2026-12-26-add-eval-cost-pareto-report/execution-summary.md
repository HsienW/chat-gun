# Execution Summary

## 實際完成內容與 Design 差異

`add-eval-cost-pareto-report` 的 24 項任務均已完成。kb-eval、chain-eval 與 research-eval 從帳本使用的同一筆 provider 事件記錄逐題用量，分開計算受測系統、judge 與準備階段的費用。research-eval 保留 P90，並依摘要版本提供 P95。Python 可獨立重算用量與成本，產生 Pareto 前沿報告。

實作與審查紀錄未指出尚未解決的設計差異。chain-eval 的 `scoreChainCase` 採規則評分，沒有呼叫模型時，judge 成本為零。這和 provider 未回報用量的情況不同。

## 主要修改檔案

- `backend/src/platform/usage/{runtime,observation}.ts` 與 `backend/src/evaluation/usage.ts` 負責觀測、單價快照與摘要。
- `backend/src/knowledge/evaluation/`、`backend/src/evaluation/commerce/` 及 `backend/src/evaluation/research/` 的 runner 與報表記錄各角色的用量。
- `evaluation-py/src/chat_gun_eval/{usage,parity,pareto,cli}.py`、`pareto-v1.schema.json`、相關測試及 `evaluation-py/examples/kb-pareto/` 涵蓋重算、比較與離線範例。
- `openspec/specs/evaluation-usage-cost/spec.md` 新增 7 項需求。`openspec/specs/python-evaluation-analysis/spec.md` 保留既有 23 項，追加用量驗證與 Pareto 報告兩項需求。

## 驗證結果

實作階段的 backend lint、build 通過。Vitest 使用 3 個 workers，2,657 項通過、122 項跳過。另以假模型執行 4 項 chain 整合測試，皆通過。Python 的 Ruff、mypy 及 194 項 pytest 通過。保留原始 LF 後，已錄 run 的 parity 為 34/34。舊資料產生的兩維範例可逐位元組重現。

同步後的 backend 首輪有 4 項失敗，完整重跑後為 0 項失敗。現有證據無法取得這 4 項的名稱，根因未確認。上述實作階段的測試數量不代表同步後的測試總數。

## 接受的風險與理由

run 內金額以 provider 回報用量和單價表換算。thinking、快取、折扣及免費額度都可能使金額與帳單不同，因此報告標示費用來源，實際費用仍以供應商帳單為準。完整重跑通過仍無法排除首輪失敗再次發生的可能。

## 未完成項目

沒有未勾選的任務。122 項 skipped 測試、live Provider、E2E、真實帳單及 Opik 未驗證。尚無真實 run 的成本資料可供比對。

## 重要決策與取捨

未量測或缺少單價的呼叫不以零元代替。成本資料不完整或無法在相同單價基準上比較時，報告只比較品質和 P95 延遲，並說明原因。報告不改變既有 gate。舊 run 可繼續依原摘要定義重算。

## Commit 建議

將本次歸檔目錄、原 Change 目錄的移除與兩份主規格一併交由人工審查及提交。
