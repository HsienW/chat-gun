# kb-eval 切片配對報告（只報告、不判定）

## 問題

kb-eval 的整體分數會掩蓋局部退化：某個策略的總 Recall@5 上升時，`sku_lookup` 或 `cross_lingual` 這類題型可能同時下降。目前的分層能力有三個缺口：

1. backend 的 TS 報表已依來源類別（origin）與標籤（tag）分層，但每片只有點估計與「一題解析度」規則，沒有信賴區間。
2. evaluation-py 的配對 bootstrap（`stats`／`paired`）只按 split 篩選題目，無法對任意切片計算配對差異區間。
3. D8（`add-hybrid-retrieval`）的 `kb-hybrid-gate-v1` 只對「test 人工可回答題 × 5 個標籤」的 Recall@5 做判定；`paired --mapping` 也只輸出人工題整體 Recall@5。其他指標（MRR、引用正確率、拒答正確率、誤拒答率等）與其他切片仍看不到區間。

kb-eval-v2 只有 90 題（dev 30、test 60），多數切片 n 在 10～15 之間。若直接把切片當 gate，誤判風險很高；而且切片數 × 指標數上百格，多重比較風險未處理。所以本 Change 只提供診斷用的切片報告。

## 解決方案

在 evaluation-py 新增一個**只報告、不判定**的 kb-eval 切片配對報告：

- 切片只由題目設計屬性定義：split、來源類別、標籤。不使用任何 run 結果（例如降級、拒答與否、延遲）來切。
- 每個指標的適用母體沿用既有計分定義：多數由 `expectedKind` 決定，但引用正確率與 faithfulness 只計已回答的題目，執行失敗的題目不進任何分母。因此同一切片兩側的指標樣本數可能不同。
- 每片每個指標輸出：兩側樣本數、點估計、各自 95% 區間、配對差異與差異 95% 區間。沿用既有 percentile bootstrap、逐題重抽、多次 run 平均。
- 樣本數低於最小樣本數時，標記「區間僅供參考」；某側樣本數為 0 時該側標記不適用、不輸出配對差異，另一側照常輸出自己的區間。
- 報告寫明比較次數，並註明「未做多重比較校正」。報告不產生 verdict，結束碼不隨數值改變。
- 兩側策略不同時，必須使用 D8 既有的明確 `--mapping` 規則與檢查；本 Change 不新增 mapping 組合。

## 受影響的套件與能力域

| 套件 | 影響 |
|---|---|
| evaluation-py | 新增切片報告指令與模組、測試、README 說明 |
| backend | 無程式變更；只讀取既有 kb-eval run 檔 |
| frontend、bff | 無 |

能力域：`python-evaluation-analysis`（只新增 Requirements，不修改 D8 新增的三條）。

## 目標

- 讓 kb-eval 每個切片在所有共同比率指標上都有配對差異區間，取代只看點估計的診斷方式。
- 讓 D8 hybrid 比較的切片結果可以在 gate 之外被完整檢視。
- 明確揭露小樣本與多重比較的限制。

## 非目標

- 不新增或修改任何 gate、門檻定義、verdict 或提升判定。D8 的 `kb-hybrid-gate-v1` 與 c1 門檻不變。
- 不修改 backend TS 報表或 `retrieval-evaluation` 規格中的「提升判定」規則。
- 不新增 mapping 組合（例如 `vector_only:vector_rerank`）；這需要修改 D8 的 mapping 白名單，必須等 D8 歸檔後另開 Change。
- 不支援 chain-eval 與 research-eval 切片（題數 15 與 26，切片後無判讀價值）。
- 不改 dataset schema，不凍結新資料集版本，不執行 live run，沒有模型或 API 費用。
- 不做多重比較校正與流量加權。

## 風險

| 風險 | 影響 | 緩解 |
|---|---|---|
| 讀者把切片區間當成判定 | 誤以為某切片「退化」或「提升」 | 報告無 verdict；標頭固定寫明比較次數與未校正；小樣本片標記「區間僅供參考」 |
| 與 D8 並行修改同一模組 | 合併衝突或改動 D8 行為 | 不修改 D8 新增或修改的分層、mapping、gate、統計模組；只在 CLI 新增一個子指令，並以 D8 既有測試做回歸 |
| 共用來源的題目彼此相關 | 逐題重抽可能低估變異 | 沿用既有註記 |
| 切片數多造成報告過長 | 可讀性差 | JSON 為完整機器可讀結果；Markdown 依 split 與切片家族分節 |

## 回滾策略

本 Change 只新增一個離線指令與模組，不改既有指令輸出、gate 或資料。回滾時移除新增的子指令、模組、測試與 README 段落即可；不需資料遷移，既有 run 檔與報告不受影響。

## 依賴與歸檔順序

- 程式基準：`origin/master_next`（a79c43e，含 D8 離線部分）。
- D8 `add-hybrid-retrieval` 的 delta spec 對 `python-evaluation-analysis` 新增三條 Requirement。本 Change 只新增 Requirement，不修改那三條。
- 歸檔順序：D8 先歸檔，本 Change 後歸檔。
