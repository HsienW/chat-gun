# Tasks：kb-eval 切片配對報告

所有命令在 `evaluation-py/` 下執行。本 Change 沒有 live run，也沒有模型或 API 費用。

## 1. 施工前確認

- [x] 1.1 確認工作分支基於 `origin/master_next`（a79c43e），且 evaluation-py 中 `load_groups`、`map_groups`、`align`、`identity`、`Group.info`、`Units.contribution`、`combine`、`estimate`、`bootstrap`、`interval`、`Sampling.for_metric`、`encode`、`safe_report` 與原子寫入函式的簽章與 design 描述一致，且 `bootstrap` 仍是「任一側可估計即重抽、單側 None 只略過該側」的行為；不一致時停止並交回 CCR。
  - 驗證：`git merge-base --is-ancestor a79c43e HEAD`；在 implementation_result 記錄上述函式簽章的檢查結果。
- [x] 1.2 記錄施工前基準：`uv run --locked ruff format --check .`、`uv run --locked ruff check .`、`uv run --locked mypy`、`uv run --locked pytest` 的結果，作為回歸對照。

## 2. 切片列舉與題目屬性一致檢查（Requirement：切片只由題目設計屬性定義）

- [x] 2.1 新增模組：由共同題目的 split、origin、tags 列舉 `overall`、`origin:<v>`、`tag:<t>`、`origin:<v>+tag:<t>` 切片（只取 dev、test；只列有題目的切片；缺 origin 歸 `unclassified`；不寫死清單），並依 design 的固定順序排列切片與指標。
- [x] 2.2 檢查每題的 (split, expectedKind, origin, tags) 在兩側全部 run 相同，否則以 `InputError` 列出 caseId 與欄位。
- [x] 2.3 測試：由資料列舉切片、全部拒答題切片的 Recall@5 為不適用、屬性不一致時非零結束且不寫檔、缺 origin 歸未分類、只在一側出現的題目不進切片並計入 baselineOnly／candidateOnly。
  - 驗證：`uv run --locked pytest tests/test_slices.py -k "enumerate or attribute or unclassified or population"`

## 3. 逐片配對 bootstrap 與報告（Requirement：只報告、不判定）

- [x] 3.1 對每個切片 × 共同比率指標，以既有 `contribution`／`combine`／`estimate` 計算兩側點估計，並只呼叫一次 `bootstrap(base, candidate, seed, draws)` 取得兩側區間與差異區間；不呼叫 `statistics.measure`。種子由 `Sampling.for_metric(run 名稱, "<切片鍵>|<split>.<metric>", "kb-slice-report-v1")` 推導，或使用 `--seed`。
- [x] 3.2 標記：兩側各自計算 n；任一側 n < minN 為「區間僅供參考」；某側 n = 0 時該側為不適用、不輸出點估計與區間，另一側照常輸出，差異與差異區間不輸出；略過比例超過既有門檻為「不穩定」。`--min-n` 預設沿用既有統計報告預設值，並記錄於報告。
- [x] 3.3 輸出 `slices.json` 與 `slices.md`：開頭 notice 含比較次數（兩側 n 皆 > 0 而輸出差異區間的格數，含「不穩定」者）與「未做多重比較校正，切片結果僅供診斷，不構成門檻判定或提升判定」；含共用來源註記、run 數與「單次或重複不足」標示；`cross_lingual` 切片附未翻譯說明；不含 verdict／pass／fail／insufficient_sample；經 `safe_report`，不含題目、回答、證據、API Key 或完整 endpoint。
- [x] 3.4 測試：完整報告欄位、小樣本標記、單側 n = 0（例如 baseline 全部拒答使引用正確率 n = 0）時另一側仍有區間且無差異、不計入比較次數、明顯負差異仍結束碼 0 且無判定欄位、同輸入兩次輸出逐位元相同（含排列順序）、非 kb-eval 輸入被拒、輸出位置已存在時不覆寫、模擬中斷後無半成品且輸入檔未變、報告不含題目文字。
  - 驗證：`uv run --locked pytest tests/test_slices.py -k "report or sample or oneside or verdict or seed or order or chain or research or exists or interrupt or text"`

## 4. CLI 與跨策略 mapping（Requirement：跨策略比較沿用明確 mapping）

- [x] 4.1 CLI 新增 `slices` 子指令（`--baseline`、`--candidate`、`--mapping`、`--output`、`--seed`、`--draws`、`--min-n`）；兩側策略不同時原樣呼叫 `map_groups`，不新增允許的策略組合。
- [x] 4.2 測試：`vector_only → hybrid` 以 fixture 產生全部指標與切片、缺少 mapping 非零結束、`vector_only → vector_rerank` 被拒、生成模型不同被拒。
  - 驗證：`uv run --locked pytest tests/test_slices.py -k "mapping or identity"`

## 5. 文件

- [x] 5.1 README 新增「切片配對報告」段落：用途、指令範例、只報告不判定、比較次數與未校正說明、只支援既有 mapping 組合。
  - 驗證：人工檢視 diff；`uv run --locked chat-gun-eval slices --help` 可執行。

## 6. 真實資料 smoke 與回歸

- [x] 6.1 以既有 kb-eval-v2 同策略 run 做離線 smoke：baseline 為 r1、r3、r4 的 `run-vector_only.json`，candidate 為 r2 的 `run-vector_only.json`（同策略重複，不需 mapping）。確認報告產生、比較次數非 0、test 切片樣本數與 run 檔 `strata` 計數一致。輸出寫到 Git 忽略的暫存位置，不提交。
  - 驗證：`uv run --locked chat-gun-eval slices --baseline <r1> <r3> <r4> --candidate <r2> --output <tmp>/slices-smoke`，結束碼 0；在 implementation_result 記錄比較次數與 3 個切片的樣本數對照。
- [x] 6.2 完整回歸，D8 既有測試（含 `test_hybrid.py`、`test_statistics.py`、`test_statistical_gate.py`、`test_units.py`）必須全數通過，且 `paired`／`gate` 輸出不變。
  - 驗證：`uv run --locked ruff format --check .`、`uv run --locked ruff check .`、`uv run --locked mypy`、`uv run --locked pytest`。
- [x] 6.3 確認 diff 只包含：新模組、CLI 子指令、新測試檔、README 段落；不含 `units.py`、`groups.py`、`statistics.py`、`statistical_gate.py`、`gate.py`、`hybrid_gate.py`、`kb-hybrid-*.json` 的修改。若必須修改這些檔案，停止並交回 CCR。
  - 驗證：`git diff --stat origin/master_next -- evaluation-py`。

## 未驗證項目（預期）

- 不執行 live run；D8 hybrid 的真實切片報告要等 D8 live 結果產出後另行執行，不屬本 Change 的完成條件。
