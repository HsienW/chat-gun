# Design：kb-eval 切片配對報告

## 背景與現況

程式基準為 `origin/master_next`（a79c43e）。CCR 規劃時，D8 的程式從 D8 worktree（分支 `feat/4.8.11-feat/add-hybrid-retrieval-offline`，a2d7d13）唯讀取得；兩者是否在 evaluation-py 上完全一致，留給 Implementer 在施工前確認（見 Tasks 1.1）。

evaluation-py 現有的統計流程：

- `reader`／`groups.load_groups`：讀 run、依策略分組，同組內檢查執行身分與題目／split 一致。
- `units.extract`：把每題轉成「可加貢獻」`(分子, 分母)`，比率指標的分母決定該題是否屬於指標母體（例如拒答正確率只有拒答題有分母）。
- `units.Units.ids(path)`：依 path 的 split 取題目；D8 另加 `<split>.hand_authored[.<tag>].recallAt5` 路徑，只服務 D8 gate。
- `statistics.measure`：對共同題目做多 run 平均，再以 `bootstrap.bootstrap` 用同一組重抽索引算兩側與差異的 percentile 區間；`n < minimum`（預設 30）時加註「區間僅供參考」。
- `groups.map_groups`：D8 的跨策略 mapping，只允許 `vector_only:hybrid`、`vector_rerank:hybrid_rerank`、`vector_only:bm25_only`，並檢查執行身分、凍結資料集雜湊、baseline 指紋、題目母體與分層一致。
- `statistics.statistics`（`stats`／`paired` 指令）：使用 mapping 時只輸出 `hand_authored.recallAt5`。

缺口：沒有任何路徑能對任意切片、全部指標計算配對區間。

## 方案

### 新增獨立的切片報告指令

新增 `chat-gun-eval slices` 子指令與一個新模組（暫名 `slices.py`），不擴充 `paired`：

```text
chat-gun-eval slices --baseline <run...> --candidate <run...> [--mapping B:C ...]
                     --output <新目錄> [--seed N] [--draws 10000] [--min-n 30]
```

理由：`paired` 的輸出格式與 D8 的 mapping 行為已被 D8 規格固定；擴充它等於修改 D8 剛加的行為。獨立指令讓 D8 的 `paired`／`gate` 輸出逐位元不變。

### 資料流

```text
run 檔 ──load_groups──▶ 依策略分組（既有）
        ──map_groups──▶ 跨策略對應與全部 D8 檢查（既有，原樣呼叫）
        ──align───────▶ 共同題目、雜湊檢查（既有）
        ──屬性一致檢查─▶ 每題 (split, expectedKind, origin, tags) 在兩側全部 run 相同（新增）
        ──切片列舉────▶ 依 split × {整體, origin, tag, origin×tag} 由資料列舉（新增）
        ──逐片 bootstrap▶ 對切片題目集合，沿用 combine／bootstrap／interval（既有函式）
        ──報告────────▶ slices.json + slices.md，原子寫入（既有機制）
```

### 切片定義

- 切片鍵：`<split>/overall`、`<split>/origin:<v>`、`<split>/tag:<t>`、`<split>/origin:<v>+tag:<t>`；split 只取 `dev` 與 `test`。
- `<v>`、`<t>` 由共同題目的屬性列舉、排序後產生；不寫死清單。缺少 origin 的題目以 `unclassified` 呈現（與 TS 報表一致）。
- 只列出至少有 1 題的切片。
- 輸出順序固定：split 依 `dev`、`test`；同一 split 內依家族 `overall` → `origin` → `tag` → `origin+tag`；家族內依值的字典序，組合鍵依 `(origin, tag)` 字典序；指標依名稱字典序。同輸入兩次產生的報告因此逐位元相同。
- 指標：兩側已記錄摘要中的共同比率指標（沿用 `paired` 未使用 mapping 時的集合）。
- 樣本數：每格兩側各自計算，等於切片內該側「分母 > 0」的題數。母體沿用 `kb.summarize` 的既有計分定義：Recall@5、MRR、誤拒答率只計可回答題；拒答正確率只計拒答題；引用正確率只計可回答且未拒答的題目；faithfulness 另需有分數；執行失敗的題目不進任何分母。所以切片的**題目集合**只由設計屬性決定，但引用正確率與 faithfulness 的**兩側樣本數可能不同**。
- 不使用 `retrievalMode`、`abstained`、分數、延遲等 run 結果欄位定義切片，避免兩側同名切片含不同題目而破壞配對。

### 重用而不修改

為了不碰 D8 的檔案，新模組只**呼叫**既有公開函式：`load_groups`、`map_groups`、`align`、`identity`、`Group.info`、`combine`、`estimate`、`bootstrap`、`interval`、`Sampling.for_metric`、`encode`、`safe_report` 與既有原子寫入。

切片題目集合不經過 `Units.ids`（它只懂 split 與 D8 的 hand_authored 路徑），改由新模組從 `item.run.results` 的設計屬性計算，再用 `Units.contribution(caseId, "<split>.<metric>")` 取得每題貢獻。

不呼叫 `statistics.measure`：它以 `Units.ids` 取題目集合，無法接受切片題目。新模組依 `measure` 相同的步驟自行組合：逐 run 取 `contribution` → `combine` 做多 run 平均 → `estimate` 算點估計 → `bootstrap` 算區間。

每個切片 × 指標只呼叫一次 `bootstrap(base, candidate, seed, draws)`。它用同一組重抽索引分別累積兩側邊際值與差異；只要任一側可估計就進入重抽，某次抽樣中某側估計值為 None 時只略過該側，另一側照常累積，差異只在兩側都可估計時累積。所以：

- 單側 n = 0：該側區間為空並標記不適用；另一側仍得到自己的區間；差異區間為空，不輸出。
- 兩側 n 皆為 0：三組區間皆為空，整格標記不適用。

不需要對兩側分別呼叫 bootstrap；那樣兩側會使用不同重抽索引，失去與既有 `paired` 一致的配對語意。

種子：`Sampling.for_metric(run 名稱, "<切片鍵>|<split>.<metric>", "kb-slice-report-v1")`，所以同輸入可重現，且不同切片不共用種子。

### 報告格式

`slices.json`（機器可讀）：

```text
notice            固定說明：比較次數、未做多重比較校正、僅供診斷
kbNote            共用來源題目相關註記
minN, B           實際使用的最小樣本數與 bootstrap 次數
comparisonCount   兩側 n 皆 > 0 而輸出差異區間的格數（含標記「不穩定」者）
reports.<候選策略>:
  baseline / candidate   Group.info()（run 數、「單次或重複不足」標示、資料集版本與雜湊）
  alignment              baselineOnly、candidateOnly 題數，共同題數，hashCheck
  mapping                使用 mapping 時的兩側策略
  slices.<切片鍵>:
    cases, answerableCases, abstainCases
    metrics.<metric>: baseline{point,n,interval}, candidate{...}, delta, difference, seed, note
```

`note` 只會是「不適用」「區間僅供參考」「不穩定」的組合，兩側各自標記；**不存在** verdict 或 pass/fail 欄位。某側 n = 0 時該側 `point`、`interval` 為 null，`delta`、`difference` 為 null，另一側照常輸出。`cross_lingual` 相關切片附「未翻譯原始問題」說明（依標籤值判斷，屬於既有規格要求的穩定 Domain 註記）。

`slices.md`：同內容的人類可讀投影，依 split → 切片家族分節，開頭重複 notice。

### 錯誤處理

| 情況 | 行為 |
|---|---|
| 非 kb-eval 輸入 | `InputError`，結束碼 2，不寫檔 |
| 題目屬性不一致 | `InputError` 列出 caseId 與欄位，結束碼 2 |
| 策略不同但無 mapping、mapping 不允許、身分不符、降級 | 由 `map_groups`／`align` 既有錯誤處理，結束碼 2 |
| 輸出位置已存在 | `InputError`，不覆寫 |
| 中斷或外部逾時 | 沿用 CLI 既有 `KeyboardInterrupt` 處理與原子寫入，不留下半成品 |

### 套件責任

- **frontend**：無變更。
- **bff**：無變更。
- **backend**：無程式變更；kb-eval run 檔格式不變。
- **evaluation-py**：新增模組、CLI 子指令、測試、README 段落。

本 Change 不涉及 Tool、MCP、Provider、Prompt、權限或網路存取；指令為本機離線計算。

## 考慮過的替代方案

1. **擴充 `paired` 輸出切片**：會改變 D8 規格固定的 `paired --mapping` 輸出，並修改 D8 剛改過的檔案。不採用。
2. **擴充 `Units.ids` 的 path 語法**：需要修改 D8 的 `units.py`，與 D8 live 並行時衝突風險高。不採用。
3. **在 backend TS 報表加區間**：TS 報表沒有多 run 配對能力，且會與 evaluation-py 產生兩套統計實作。不採用。
4. **切片 gate（多重比較校正後判定）**：v2 每片 n 不足，需要 kb-eval-v3。列為後續 Change。

## 風險與權衡

- 切片數多：v2 的 test 約 24 片 × 數個指標，比較次數上百。以 notice 揭露，不校正、不判定。
- 一題屬多個標籤：切片重疊，報告已說明。
- 不支援 `vector_only:vector_rerank`：v2 既有兩策略的回溯切片目前只能用同策略重複 run 做比較。需要時另開 Change（等 D8 歸檔後修改 mapping 白名單）。
- D8 介面若在 live 階段改變：本 Change 只依賴上述公開函式；施工前以 Tasks 1.1 確認。

## 回滾

刪除新模組、CLI 子指令、測試與 README 段落；既有指令與資料不受影響。
