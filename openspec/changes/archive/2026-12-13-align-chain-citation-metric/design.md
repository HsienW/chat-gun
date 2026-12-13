## Context

chain-eval 的 `citationAccuracy` 以 `turnEvidence.citations`（evidence 全集）作為被計分的引用集合，實際量到 evidence precision；kb-eval 以回答實際引用計算。兩者同名不同義（proposal「Why」）。Master 2026-12-08 決定：cited id 放在 `turnEvidence`、product 指標 hit rate 與 reciprocal rank 都列、`citationAccuracy` 沿用名稱改新定義並加 `metricDefinitionVersion`、門檻修訂另立 Change。部署模型已決定全部用 `qwen3.5-flash`，本 Change 不涉及模型設定。

## Goals / Non-Goals

Goals、Non-Goals 同 proposal。

## 各層變更

- **frontend**：無變更。新欄位不進事件、不進 API。
- **bff**：無變更。`turnEvidence` 屬 server-only state，既有「client 不得寫入 graph state」的邊界不變。
- **backend**：shopping-assistant state 的 additive 欄位與 graph 寫入；commerce chain 評測的 observation、scoring、summary、report、run 檔。
- **evaluation-py**：chain 資料模型、parity 重算分支、gate 版本檢查。

## Decisions

### D-1 cited id 的來源與欄位

- `ShoppingTurnEvidence` 新增 optional 欄位 `citedCitationIds: readonly string[]`。optional 是為了舊 checkpoint：缺少時讀為 undefined，不做 migration。
- policy：只有 `verifyAnswerCitations` 狀態為 `verified` 時，寫入 `verification.cited`（去重，依首次出現順序）。`abstained`、`unverified`、`synthesis_failed`、`lookup_failed` 一律寫入空陣列。合成丟出取消或串流錯誤而重拋時，節點不回傳 state，該輪不會有此欄位；評測端以「缺少」處理。
- product：有卡片時寫入卡片的 `citationId`，依 `buildProductCards` 的呈現順序；沒有卡片或檢索失敗時寫入空陣列。
- 不加入回覆、runtime event 或 audit payload。
- 替代方案：只放在評測 observation、由評測端重跑驗證器。否決原因：評測與產品可能不一致，且 graph 內的 cited 集合不會離開節點（Master Q3）。

### D-2 計分

- `TurnObservation` 新增 optional `citedCitationIds`，由 runner 從 `state.turnEvidence?.citedCitationIds` 讀取；缺少時省略，不補空陣列。
- `scoreAnswer` 依預期意圖分支：
  - `policy_question`：`citationAccuracy` 以 `citedCitationIds` 為引用集合、以 evidence 全集建立 resolvable 對照，呼叫既有 `knowledge/evaluation/scorers.ts` `citationAccuracy`；`correct` 為至少一個 judgement relevant。`citedCitationIds` 缺少時：不產生 `citationAccuracy`，並標記 `citationScorable: false`；`correct` 為 false（不得退回舊定義）。
  - `product_lookup`：不產生 `citationAccuracy`。`productHit` 為呈現卡片中是否有相關來源；`productReciprocalRank` 為第一張相關卡片的 1/rank，沒有時為 0。卡片來源以 evidence 全集的 citationId → sourceId 對照解析。`correct` = `productHit`。
  - 兩者都另算 `evidencePrecision`（舊計算），只作診斷，不影響 `correct` 與 `passed`。
- 摘要新增 `evidencePrecision`、`productHitRate`、`productReciprocalRank`，以及各自的計算輪數 `citationTurns`、`productTurns`、`unscorableCitationTurns`。
- 預期意圖不是 policy 或 product 的可回答輪（目前資料集沒有）：不產生任何 citation 或 product 指標。

### D-3 指標定義版本

- `ChainEvaluationRun` 新增 `metricDefinitionVersion: "chain-metric-v2"`。缺少視為 `chain-metric-v1`（舊定義）。版本字串定義在 TS 單一常數，Python 以相同字串的封閉集合驗證，未知值為輸入錯誤。
- 報表標題列出定義版本；v1 run 的報告不重新產生。

### D-4 Python parity 與 gate

- chain 資料模型加入 optional `metricDefinitionVersion`、`citedCitationIds` 與新摘要欄位。parity 依版本選擇重算函式；v1 維持現有邏輯，確保既有 run parity 不變。
- gate：基準與候選都是 chain-eval 時，比較正規化後的定義版本；不同則 `InputError`，不寫 verdict。`c1-threshold-v1` 不修改。

### D-5 輸出與驗證

- deterministic chain eval 以新定義輸出到新的結果目錄（沿用既有「輸出不覆寫」規則），不改寫 `chain-eval-v1-deterministic-2026-10-27`、`2026-10-31` 與 live run。
- live 重跑不在本 Change 內。新定義的 chain 基準應以部署模型 `qwen3.5-flash` 量測，由後續門檻修訂 Change 決定。

## 資料流

```text
kb_search → policy/product 節點 → turnEvidence { citations, answerStatus, citedCitationIds }
  → chain runner observation → scoreTurn → summary（v2）→ run.json（metricDefinitionVersion）
  → evaluation-py parity（依版本）→ gate（版本相同才判定）
```

## 安全與權限

- 不新增 Tool、MCP、權限或外部呼叫。`citedCitationIds` 只含 citation id，不含內容；仍屬 server-only state，client 不可寫入。
- 結果檔只新增 id 與數值，不含回答或證據全文。

## Risks / Trade-offs

- **同名改義**：`citationAccuracy` 新舊語意不同 → 以 `metricDefinitionVersion` 與 gate 版本檢查防止誤比；報表標明版本。
- **correct 判定改變**：答案正確性改依實際引用，deterministic 通過題數可能變動 → 新 run 報告說明差異來源。
- **小樣本**：dev 2 輪、test 3 輪 → 摘要列出計算輪數。
- **checkpoint**：欄位 optional，補舊 checkpoint 讀取與續跑測試。

## Migration / Rollback

- 無資料遷移。回滾時移除新欄位寫入、計分分支與 Python 分支；v1 run 不受影響，v2 run 保留為歷史紀錄。

## Open Questions

- 無（Master 已決定 Q1–Q4）。
