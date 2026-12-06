## Context

- `kb-eval-v2`：90 題，2026-11-02 凍結，人工題經 Master 審閱，綁定語料 `kb-v1`。評測 CLI 已支援以資料集名稱指定 v2，並在啟動時驗證凍結雜湊。從未執行過。
- kb-eval CLI 每次執行產生一個輸出目錄，內含每個設定的 run 檔、provenance、比較 Markdown 與人工抽查範本。預設目錄名稱為「資料集版本加日期」，同一天執行第二次會覆寫前一次的結果。CLI 會在執行前讀取該目錄中既有的人工抽查檔，用於產生報表。
- run 摘要只包含 test 與 dev 兩個 split。來源類別與標籤的分層只出現在 Markdown 報表，沒有 JSON 形式，因此 Python parity 無法比對分層。逐題結果帶有 `origin` 與 `tags`。
- Python 套件已有 parity、compare，以及 flash Change 新增的 `gate` 與版本化門檻定義 `c1-threshold-v1`（flash Change 已歸檔，實作在 commit `b2c8650`）。
- flash Change 的 kb-eval 結果：`qwen3.5-flash` FAIL（`vector_only` test citation accuracy）；回退到 `qwen3.7-plus` 的 `kb-eval-v1-2026-12-04-fallback-r2` 也是 FAIL（兩個檢索設定的 dev citation accuracy，皆來自 `kb-eval-v1-pol-01`）。Master 例外決定 kb-eval 涵蓋的生成用途採用 `qwen3.7-plus`。
- fallback-r2 使用 `qwen3.7-plus`（以 kb-eval 生成用途的專屬設定指定）、thinking 關閉、北京 endpoint，以及由北京 endpoint 建立的 `kb-v1` 索引。兩次 fallback 的實際花費依帳號可用額度差分別為 CNY 0.10 與 0.11（每次 80 題次，含 embedding 與 rerank）。

## Goals / Non-Goals

見 proposal。本設計只處理：如何取得 N 次可比較的重複執行、如何避免覆寫、如何計算與呈現雜訊，以及如何對照容差。

## 各套件變更

### frontend

無變更。

### bff

無變更。

### backend

只修改 kb-eval CLI 的輸出目錄檢查（D-2），不修改 runtime、LangGraph、Prompt、Retrieval、scorer 或資料集。

### evaluation-py

新增重複執行雜訊報告與容差對照（D-4、D-5）。既有 parity、compare、gate 的行為不變。

## Decisions

### D-1 執行身分與重複組

一組重複執行必須共用同一個「執行身分」。執行身分由下列 provenance 欄位組成：

- 資料集版本與內容雜湊
- 查詢模式
- 語料版本、embedding 模型與 embedding space
- rerank 模型（只對 `vector_rerank`）
- 每個生成用途的設定模型，以及 provider 回報的模型
- thinking 設定
- LLM provider 與 endpoint 主機
- 回答 prompt 版本
- 門檻版本與設定版本
- 檢索設定（strategy）

judge 在本 Change 一律關閉。執行身分不包含日期、執行時間、run id 與延遲。

**理由**：比較的目的是量測「其他條件都相同時」的波動，所以必須明確列出哪些欄位必須相同，而不是只比對模型名稱。

**替代方案**：只比對資料集雜湊與生成模型。不採用，因為 endpoint、索引或 prompt 版本不同時，差異不是雜訊。

### D-2 輸出目錄不得覆寫既有結果

CLI 必須在建立任何模型、取得任何憑證之前檢查輸出目錄。只要目錄中已有 run 檔或 provenance 檔，就以可辨識的錯誤結束。目錄不存在、為空，或只含人工抽查檔時，可以繼續執行。

**理由**：重複執行最容易發生的錯誤是忘記指定新目錄，覆寫前一次結果。把檢查放在模型呼叫之前，也可以避免產生費用。保留「只含人工抽查檔」的情況，因為既有流程會先放入人工抽查檔，再產生報表。

**替代方案**：新增 `--repeat N` 參數，在一次 CLI 呼叫中跑 N 次。不採用，因為這會改變 run 檔與 provenance 的形狀（`runCount` 目前固定為 1），而且一次失敗就難以只重跑該次。以多次獨立執行加上明確的輸出目錄，可以沿用既有格式與 parity。

### D-3 失敗、逾時與取消

每次重複執行獨立判定。依既有規則，任一題因 provider 錯誤、逾時或取消而未完成時，該次執行即為未完成，不可發布。

- 未完成的執行保留在自己的目錄，作為失敗證據，不計入重複組，也不得被刪除或覆寫。
- 每組最多允許一次替補執行。N = 3，因此 v2 最多執行 4 次。v1 補跑需要 2 次時最多執行 3 次；fallback-r2 不能算作第 1 次時（D-6），需要 3 次，最多執行 4 次。總嘗試次數上限因此為 8 次（v2 4 次加 v1 4 次）。
- 用完替補次數仍不足 N 次完成的執行時，該組基準為未完成，停止並交回 CCR。
- 執行被操作者取消時，視同未完成，不自動重試。

**理由**：限制嘗試次數，費用才有上界，也能避免「重跑到結果好看為止」的選擇性偏差。

### D-4 重複執行雜訊報告

Python 新增一個分析指令，輸入兩個以上的 kb-eval run 目錄。

**驗證**（任一不符就以非零狀態結束，不寫出報告）：

- 所有 run 都必須完成且可發布，並先通過既有 parity。
- 依檢索設定分組，同一組內的執行身分（D-1）必須完全相同。不同時列出不一致的欄位與 run。
- 每個檢索設定至少要有兩個 run。
- 資料集版本可以是 v1 或 v2，但同一份報告只能有一個資料集版本。

**輸出**（每個檢索設定 × 每個 split）：

- TS `summary` 的每個葉節點指標：各 run 的數值、最小值、最大值、範圍（最大減最小）、平均。
- 樣本數：題數、可回答題數、拒答題數，以及已回答的可回答題數（citation accuracy 的分母）。
- 單題解析度：對以題目平均計算的比率指標，列出「一題改變時的最大影響」，也就是 1 除以該指標的分母。分母為 0 時標示為不適用。
- 檢索層差異：Recall@5、MRR 與降級次數只取決於檢索，不受生成模型影響。範圍不為 0 時，必須標示為「檢索層不確定性」，不得歸因於生成。
- 不穩定題目清單：逐題比較 `status`、`abstained`、`recallAt5`、`reciprocalRank`、`citationAccuracy`，任一欄位在不同 run 間不同即列入。每題列出 caseId、split、origin、tags 與哪些欄位不同。另依 origin 與 tag 計算不穩定題目數。這裡只是計數，不重新定義任何指標。
- 每個 run 的日期與執行時間（若 provenance 有記錄），以及「重複執行時間相近，雜訊可能被低估」的提醒。

報告不得包含題目、回答、證據全文、API Key 或完整 endpoint URL。報告遵守既有的離線、deterministic 與原子輸出規則。

**理由**：分層指標目前只存在於 Markdown，沒有 TS JSON 可以做 parity。若在 Python 重新計算分層指標，會產生沒有對照的第二份定義。因此本 Change 只用分層做「不穩定題目計數」，指標本身仍只取自已驗證的 split 摘要。

**替代方案**：把分層摘要加入 TS run 檔，讓 Python 能做 parity。不採用，因為這會改變 run 檔格式並影響既有 run 的 parity。若未來需要分層雜訊，再另案處理。

### D-5 容差對照

同一指令可選擇接受一份版本化門檻定義。對門檻中評測類型為 kb-eval、且檢索設定與 split 都出現在報告中的每條規則：

- 方向為「不得下降」或「不得上升」時，比較容差與該指標的觀測範圍。容差小於範圍時標示為 `tolerance_below_observed_noise`，否則標示為 `tolerance_covers_observed_noise`。同時列出單題解析度。
- 方向為「必須等於」時標示為不適用。
- 規則引用的指標不在 run 摘要中時，以輸入錯誤結束。
- 規則的檢索設定或 split 不在本次輸入中時，列為「未涵蓋」，不視為錯誤。

這份對照不得產生 PASS、FAIL 或 INCONCLUSIVE，也不得修改門檻定義檔。

**理由**：使用者要的是「檢討容差」的證據；是否修改門檻、改成多少，是 Master 的決定，應另立 Change 並建立新的門檻版本。

### D-6 執行環境與身分確認

- 量測模型為 `qwen3.7-plus`，只透過 kb-eval 生成用途的既有專屬設定指定，與 fallback-r2 相同；其他生成用途維持 `qwen3.5-flash`。不得修改程式中的預設模型，也不得以模型名稱切換任何行為。
- live 執行沿用 flash Change 的評測 endpoint（北京）與 `kb-v1` 索引。執行前以唯讀方式確認索引的 corpus 版本、embedding space 與 chunking 設定，作法與 flash Change 相同。不符時停止並交回 CCR，不得自行重新 ingest，因為重建索引會讓 v1 補跑的結果無法和 fallback-r2 比較。
- 本 Change 不重跑能力 probe。kb-eval 只使用 text 與 json_object 回應、thinking 關閉；`qwen3.7-plus` 在北京 endpoint 的這些能力已由 fallback-r2 的完成 run 實際使用過，且每個 run 的 provenance 會再次記錄 provider 回報的模型與 endpoint 主機。provenance 與預期不符時，該 run 不得計入重複組。
- v1 補跑時，fallback-r2 只有在執行身分與補跑相同時，才算作第 1 次。不同時，v1 改為完整跑 3 次，且仍受費用上限與嘗試次數限制。flash 的 `qwen3.5-flash` 候選 run 執行身分必然不同，不得計入。
- `kb-eval-v1-pol-01` 不做特殊處理。它和其他題目一樣，在 D-4 的不穩定題目清單中依實際結果列出或不列出。

**替代方案**：每次執行前都跑 probe。不採用，因為 probe 的 vision 項目仍依賴另一個 Change 修正測試圖片，與 kb-eval 無關。

**替代方案**：同時量測 `qwen3.5-flash`。不採用（Master 決定），費用約加倍，且部署的 kb 用途不使用它。

### D-7 費用控制

Master 決定：上限 CNY 6，採無人值守模式，執行期間不加值。

- **有效上限**：取 CNY 6 與開始時北京帳號可用額度兩者中較小的值。
- **估算方式**：以 fallback 兩次中較高的實際單價計算，每題次 0.11 / 80 = CNY 0.001375（含 embedding 與 rerank）。v2 每次 90 題 × 2 個檢索設定 = 180 題次，v1 每次 80 題次。依 D-3 的嘗試上限，最多 4 × 180 + 4 × 80 = 1040 題次，約 CNY 1.43。v2 題目較長，回答長度可能不同，因此預估再乘 3 倍安全係數，約 CNY 4.29。
- **開始前檢查**：預估（含安全係數）必須不超過有效上限；不符時不得開始，交回 CCR。
- **執行期間**：不逐次確認費用；只受 D-3 的嘗試次數上限約束。若額度不足導致 provider 拒絕，該次執行依 D-3 視為未完成，不自動重試，也不得以加值後重跑來延長嘗試次數。
- **結束後**：Master 提供可用額度讀數與期間加值資訊，以額度差記錄實際費用，並標示為「含同帳號同期用量的上界」。
- 無法取得可用額度讀數時，必須標示費用為估算，並說明估算方式。

**理由**：fallback 的實際花費遠低於 flash Change 當初的保守估算（CNY 4.89／次），改用實際單價才能得到可用的上界；安全係數涵蓋 v2 與 v1 的題目差異。

### D-8 輸出位置

- run 目錄：`backend/data/knowledge-eval/results/<datasetVersion>-<date>-r<k>`。k 從 1 開始，替補執行沿用下一個編號；失敗的目錄保留。
- 雜訊報告：`backend/data/knowledge-eval/repeatability/<datasetVersion>-<date>/`，放在 results 之外，避免被 run 探索誤認為 run。

## 資料流

```text
Master 決定（qwen3.7-plus、N = 3、v1 補跑 2 次、CNY 6、無人值守）
  → 前置檢查（施工分支含 b2c8650、endpoint、用途模型、索引、費用）
  → CLI 輸出目錄檢查 → live kb-eval（v2 × 3，v1 補跑 × 2）
  → 每個 run：完成？可發布？執行身分一致？
  → Python parity（全部已錄 run）
  → Python 雜訊報告（+ c1-threshold-v1 容差對照）
  → implementation_result → Qwen review-result
```

## 安全與權限

- 不新增 Tool、MCP、權限或對外介面。
- 憑證只經既有 SecretBroker 取得。run、provenance、報告與 implementation_result 不得包含 API Key、完整 endpoint URL 或代理帳密，只記錄 endpoint 主機名稱。
- Python 指令維持離線，不讀取任何 secret 檔。

## 相容性

- 未指定資料集時，CLI 仍使用 `kb-eval-v1`。輸出目錄檢查只影響「目錄已有結果」的情況，以前這種情況會被覆寫，現在會在呼叫模型前拒絕。
- 既有 run、資料集、凍結紀錄與門檻定義都不變。
- 新的 v2 run 進入 Python CI 的 parity。若 Python 讀取模型需要擴充，只能以向後相容的方式加入。

## Risks / Trade-offs

- **N 次的範圍會隨 N 增加。** 以範圍判斷容差，在 N 很小時會低估雜訊。報告必須列出 N，並說明範圍不是上界。
- **時間相近導致低估。** 見 proposal。
- **一題解析度與範圍的關係。** 樣本小時，範圍通常是單題解析度的整數倍。報告同時列出兩者，避免把「一題翻轉」誤讀為大幅波動。

## 歸檔順序

`evaluate-qwen35-flash-quality-gate` 新增了門檻定義格式與 `gate`，本 Change 的容差對照依賴它。flash Change 已於 2026-12-04 歸檔，主規格 `python-evaluation-analysis` 與 `generation-model-quality-gate` 已包含相關 Requirement，此順序條件已滿足。
