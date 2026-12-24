# 執行摘要

## 實際完成內容與 Design 差異

`chat-gun-eval` 新增 `slices` 子指令，對兩組 kb-eval run 依題目設計屬性（split、來源、標籤、來源 × 標籤）逐片輸出配對 bootstrap 報告。報告只供診斷，不輸出任何判定；成功產生時結束碼固定為 0，與指標數值無關。

程式、測試與文件已由 PR #201 合併；本次提交只有 OpenSpec 歸檔與主規格同步。實作與 Design 一致，15 項 Tasks 全部完成。

執行過程與計畫的差異：

- 歸檔等 D8 `add-hybrid-retrieval` 先歸檔（PR #203）後才進行，因為兩者都修改 `python-evaluation-analysis`。
- 歸檔原定由 Codex 執行。Codex 額度不足，改由 CCR 依 Master 授權 `kb-eval-slices-archive-ccr-01` 執行。

## 主要修改檔案

由 PR #201 合併：

- `evaluation-py/src/chat_gun_eval/slices.py`：切片列舉、屬性一致檢查、配對計算與報告輸出。
- `evaluation-py/src/chat_gun_eval/cli.py`：`slices` 子指令。
- `evaluation-py/tests/test_slices.py`：15 項測試。
- `evaluation-py/README.md`：「切片配對報告」段落。

本次歸檔：

- `openspec/specs/python-evaluation-analysis/spec.md`：新增 3 項 Requirement。
- 本歸檔目錄。

## 驗證結果

- PR #201 的 Linux CI 通過：ruff、mypy、pytest 182 項、parity 34 項，以及 Backend CI。
- 以既有 `vector_only` run 做離線 smoke：46 個切片、151 次比較，test 切片樣本數與 run 檔的 `strata` 一致。
- D8 的 `paired` 與 `gate` 輸出與施工前逐位元一致。
- Qwen 結果審查為 APPROVE，沒有任何 Finding。
- 歸檔時：3 項新增 Requirement 與 delta 完全一致，主規格既有內容沒有改動，OpenSpec 嚴格驗證通過。
- **未執行**：歸檔沒有修改程式，因此沒有重跑 pytest。

## 接受的風險與理由

- 外部強制終止沒有直接測試，只以中斷訊號模擬。報告先寫入暫存目錄再改名，目標位置不會出現半成品。
- `--min-n` 的預設值 30 在 `cli.py` 另寫一次，沒有引用統計模組的預設值。目前數值一致，日後可能不同步。
- 切片多、樣本小，且沒有做多重比較校正。報告已在開頭標示，不能作為門檻或提升判定的依據。

## 未完成項目

- 人工 commit、push 與 PR 由 Master 處理。
- D8 `hybrid` 真實 run 的切片報告尚未產生，不屬於本 Change 的完成條件。
- `--min-n` 預設值改為單一來源。
- Windows 工作目錄的 CRLF 換行使 10 項既有測試失敗，施工前後清單相同，Linux 未重現。需另案固定換行設定。

## 重要決策與取捨

- 切片只能由題目設計屬性定義，不能使用 run 結果欄位，避免依結果挑選題目。
- 每個切片 × 指標只呼叫一次配對 bootstrap，兩側與差異共用同一組重抽索引。
- 單側樣本數為 0 時，另一側仍輸出區間，但不輸出差異，也不計入比較次數。
- 跨策略比較沿用 D8 的 mapping 規則，不新增允許的策略組合。

## Commit 建議

單一 commit：OpenSpec 歸檔與主規格同步。Runtime 交接檔保存在本機。
