## 0. 前置確認

- [x] 0.1 確認 `align-chain-citation-metric`（2026-12-13 已封存）的程式已在目前分支：gate 有跨指標定義版本檢查、chain 模型有 `metricDefinitionVersion`；不在就停止並交回 CCR。確認 design「待 Master 決定」第 1、2 項已有 Master 決定並記錄於 CurrentState／Handoff；未決定就停止。確認 `git status --porcelain -- evaluation-py backend/data/model-comparison` 為空，不得在未 commit 的他人變更上施工。驗證：在 implementation_result 中列出合併 commit 與 Master 決定來源。

## 1. 統計核心（evaluation-py）

- [x] 1.1 新增統計模組：percentile bootstrap（`random.Random(seed)`、預設 B=10000、95%）、種子推導、6 位小數輸出、分母為 0 的略過計數與 5% 不穩定標示（design D-2）。不新增相依。對應 Requirement：統計摘要 MUST 為比率指標提供 bootstrap 信賴區間。補測試：固定種子位元組相同、不同種子結果不同、n=0 為 null、略過比例超過 5% 標示不穩定、已知小資料的區間與手算結果一致。驗證：`cd evaluation-py && uv run --locked ruff check && uv run --locked mypy && uv run --locked pytest`。
- [x] 1.2 為 kb-eval、chain-eval、research-eval 定義逐題（chain 逐案例）的分子／分母抽取，彙總方式與 TS 摘要相同；計數與延遲類指標標示不適用（design D-1）。對應 Requirement：同 1.1。補測試：對全部已錄 run，B=0（不重抽）時重算的點估計等於 TS 摘要；chain 以案例重抽；有效 n 等於分母貢獻單位數。驗證同 1.1。

## 2. 報告指令

- [x] 2.1 新增統計摘要指令（單側 N≥1 run），含重複 run 組的身分檢查（kb／chain／research 三份身分欄位常數，依 design D-4 表）、逐題跨 run 彙總、run 間範圍、「含重複／單次或重複不足」標示、「區間僅供參考」標示、原子寫入（design D-2、D-4）。對應 Requirement：統計摘要 MUST 為比率指標提供 bootstrap 信賴區間；統計摘要與配對比較 MUST 支援重複 run 組。補測試：kb 單 run、chain 2 案例、分母為 0、計數類不適用、不可發布 run 拒絕、同側身分不同拒絕並列欄位、部分 run 不可計分的彙總、兩次產生位元組相同、寫入中斷不留殘檔、輸出不含題目／回答／URL。驗證同 1.1。
- [x] 2.2 新增同題配對比較指令：交集計算、差集列出、配對 bootstrap 差異區間、design D-3 表列二元欄位的 b／c 計數與識別清單（單一常數）、空交集／類型不同／版本或雜湊不同時拒絕（design D-3）。對應 Requirement：同題配對比較 MUST 以配對差異區間呈現。補測試：完全相同題目集、缺 2 題、空交集、雜湊不同、每側 N=3、research-eval 兩臂比較、chain 案例層級不一致與輪次層級計數、run 檔缺二元欄位時不列、兩次位元組相同、寫入中斷。驗證同 1.1。

## 3. 門檻判定

- [x] 3.1 門檻定義 schema 依版本分支：v1 禁止 `minN`／`minRuns`／`decision`；v2 規則必填 `minN`，`equals` 禁止 `decision: ci`（design D-5）。對應 Requirement：門檻定義 MUST 支援最小樣本數與非劣性判定。補測試：v1 帶 `minN` 拒絕、v2 缺 `minN` 拒絕、`equals` + `ci` 拒絕。驗證同 1.1。
- [x] 3.2 gate 支援 v2：每側可為 run 組、只在 v2 規則需要時讀逐題結果、狀態優先序 `not_evaluable` → `insufficient_sample` → 判定、`ci` 非劣性判定、不穩定區間為 `inconclusive`、整體 verdict 規則、輸出列出區間／n／run 數／規則總數（design D-5）。保留 `align-chain-citation-metric` 的跨定義版本檢查。對應 Requirement：門檻判定指令；門檻定義 MUST 支援最小樣本數與非劣性判定。補測試：spec 中每個 Scenario（樣本不足不判 FAIL、非劣性通過、明確退步、跨越邊界、run 數不足、null 優先、逐題結果缺失、v2 判定仍拒絕跨指標定義版本）；`c1-threshold-v1` 對既有 C1 run 的輸出與 repo 內既有 `gate.json`／`kb-gate`／`chain-gate` 位元組相同。驗證同 1.1。
- [x] 3.3 新增 `c1-threshold-v2` 定義檔，數值依 0.1 記錄的 Master 決定填入；`c1-threshold-v1` 檔案不變（`git diff --exit-code -- evaluation-py/src/chat_gun_eval/c1-threshold-v1.json`）。對應 Requirement：門檻定義 MUST 支援最小樣本數與非劣性判定。驗證同 1.1，另加上述 git diff 檢查。

## 4. 既有 C1 run 離線重判

- [x] 4.1 以 `c1-threshold-v2` 重判 `c1-qwen35-flash-2026-12-02-013`（kb、chain）與 `c1-kb-fallback-2026-12-04-019`，輸出到新的 `backend/data/model-comparison/c1-statistical-rejudge-<date>/`；同時以統計摘要與配對比較指令產生各 run 的區間與配對報告。報告開頭標明事後分析、不改變當時決策、舊基準只作歷史紀錄；chain 舊定義 citation 標註為 evidence precision（design D-7）。對應 Requirement：既有 C1 判定 MUST 能以新門檻定義離線重判且不改動原紀錄。驗證：`git status --porcelain -- backend/data` 只有新增目錄；`git diff --exit-code -- backend/data/model-comparison` 對既有檔案無差異；目標目錄已存在時指令拒絕（測試）。

## 5. 全部驗證

- [x] 5.1 `cd evaluation-py && uv run --locked ruff check && uv run --locked mypy && uv run --locked pytest`；全部已錄 kb-eval／chain-eval／research-eval run 的 parity 結果與本 Change 前相同；`openspec validate add-eval-statistical-gate --strict`。backend、frontend、bff 無程式變更，記錄 `git diff --stat -- backend/src frontend bff` 為空。如實列出未執行項目（本 Change 不含 live 評測）。
