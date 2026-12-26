## Context

- 平台用量帳本（`model-usage-ledger`）已規定：LLM Gateway 與 knowledge embedding／rerank gateway 的每一次 provider 回應（含 fallback、重試、結構化輸出修復與串流）都在出口呼叫同一個入帳點；用量缺失時記為 null 並帶缺失原因，不以 0 入帳；金額依版本化單價表（provider × model × callKind，單一幣別、十進位字串、逐次回應無條件進位到 micro）換算。
- 帳本只按日期與 graphId 彙總，保存 48 小時，沒有題目層級的歸屬，評測無法直接讀出逐題用量。
- 三種評測 runner 都在同一個 Node 行程內依序執行題目：kb-eval 直接呼叫檢索與合成元件，chain-eval 以 `graph.stream` 執行，research-eval 以 agent callback 呼叫 graph。kb-eval 另有 faithfulness judge，chain-eval 有 judge 模型設定，research-eval 以規則計分。
- evaluation-py 已有：版本化資料模型（容許未知欄位）、摘要重算一致性檢查、以題目重抽的 bootstrap 區間、N 個 run 一組的重複彙總與執行身分檢查、配對比較、雜訊報告；全部離線、deterministic、原子寫入。
- 延遲分位：kb-eval 與 chain-eval 的摘要有 P50／P95，research-eval 有 P50／P90；三者都是 nearest rank。

## Goals / Non-Goals

見 proposal。本設計的核心約束：

1. 用量只有一個來源：帳本已使用的 provider 出口事件。
2. 不量測就說不量測：缺用量、缺單價、無法歸屬都必須可見，不得以 0 或估算代替。
3. 前沿報告只報告，不判定，並把重複執行的雜訊放在每個比較旁邊。

## Decisions

### D1：逐題用量取自帳本入帳點的「用量觀測範圍」

平台用量模組新增一個與 execution context 無關的有界觀測範圍（以 async context 傳遞）。入帳點在把事件交給帳本寫入器的同一時間，同步把同一份事件（provider、model、callKind、input／output token 或 null、缺失原因）交給目前最內層的觀測範圍。沒有範圍時不做任何事。

- 帳本的入帳、計價、儲存與錯誤處理完全不變；觀測者拋出的錯誤被隔離，不影響 provider 回應與帳本。觀測失敗時，該範圍記一次「觀測失敗」，所屬題目與角色的成本因此成為不完整，不會被當作完整量測。
- 範圍可巢狀，事件只交給最內層範圍。runner 的結構：run 範圍（角色 `setup`）→ 每題範圍（角色 `subject`）→ judge 呼叫外再包一層（角色 `judge`）。
- 落在 run 範圍但不在題目範圍的事件（例如 chain-eval live 開始前的知識匯入）記為 run 層 `setup` 用量，單獨呈現，不計入逐題成本。
- 題目範圍在整個 run 寫出前都不關閉；題目結束後才到達的事件（例如逾時後仍在收尾的串流）仍歸屬原題，並標記為題目結束後到達。

**替代方案**

| 方案 | 不採用原因 |
|---|---|
| 讀帳本儲存 | 只有日期與 graph 彙總，沒有題目歸屬；48 小時 TTL；評測行程可能沒有共用儲存 |
| LangChain callback 的 `usage_metadata` | 帳本規格已說明 Graph 看到的只有最後一次回應的用量，會漏掉重試、修復與 fallback；也不涵蓋 embedding／rerank |
| 在 runner 內各自包裝 gateway | 每種評測都要重做，且會與帳本形成兩條計量路徑 |
| 以帳號額度差估算 | 無法分到題目與角色，且受其他使用者或 run 干擾 |

### D2：逐題紀錄保存原始呼叫事實，彙總一律由事實推導

每題新增 `usage`，內容是呼叫清單：每次 provider 回應一筆，含角色、provider、model、callKind、input／output token（可為 null）、缺失原因（有才寫）、計價狀態與金額（micro，可為 null）、是否於題目結束後到達。清單只含計數，不含 prompt、回應、URL 或使用者資料。

逐題與 run 層的彙總都由這份清單推導，evaluation-py 以同一規則重算比對；保存逐次事實也讓「每次回應無條件進位」的金額可以離線精確重算，並可用另一份單價表重新計價。

### D3：計價狀態與「未量測」語意

逐次呼叫的計價狀態只有三種：

| 狀態 | 條件 | 金額 |
|---|---|---|
| `priced` | input、output 都有回報，且單價表有對應項目 | 依帳本同一個計價函式換算 |
| `unmeasured` | provider 未回報 input 或 output | null |
| `unpriced` | token 都有，但單價表沒有 provider × model × callKind 項目 | null |

- 評測 MUST NOT 使用單價表的缺用量估算值（帳本為了預算保守估算才用它；評測需要的是量測值）。
- 一題某角色的成本只有在該角色全部呼叫都是 `priced` 時才是「完整」；否則為「不完整」，並保留已計價部分的金額作為下界、列出未量測與未計價次數。不完整成本 MUST NOT 參與平均、分位或前沿。
- 某角色沒有任何呼叫時，成本為完整的 0（例如 research-eval 沒有 judge）。這與「未記錄」（舊 run 沒有 `usage` 欄位）不同。
- model 欄位使用 Gateway 入帳時的設定模型名稱，與帳本一致；provider 回報模型已由 `evaluation-model-provenance` 另行記錄。

### D4：單價表 provenance

- 評測使用平台用量模組已解析的同一份單價表（同一個設定鍵、同一個 schema 與驗證），不另開設定。
- run 開始時把單價表的完整內容、幣別與內容雜湊（正規化 JSON 的 SHA-256：項目依 provider、model、callKind 排序，物件鍵排序）寫入 provenance。單價表為空時照樣記錄（雜湊為空清單的雜湊、幣別為 null），所有呼叫成為 `unpriced`。
- 單價表設定不合法時，沿用平台既有的 fail-closed：評測在呼叫任何模型前以設定錯誤結束。
- 金額以單價表的單一幣別表示，不換匯；報告標示幣別。

### D5：run 層用量摘要獨立於既有 `summary`

run 檔新增頂層 `usageSummary`，不放進既有 `summary`：

- 既有的一致性檢查比對 `summary` 的全部葉節點，統計摘要、雜訊報告與門檻判定都列舉 `summary` 指標。把成本放進 `summary` 會改變這些指令的指標集合與分類，影響面過大。
- `usageSummary` 依評測的分組（kb-eval 與 chain-eval：dev、test、all；research-eval：all）列出：題數、成本完整題數；`subject` 與 `judge` 各自的呼叫數、未量測與未計價次數、input／output token 總和（只加總有回報的呼叫）、已計價金額總和；`subject` 另有每題平均、P50 與 P95 成本（只有在該分組全部題目的 subject 成本完整時才有值，否則為 null）。run 層另列 `setup` 用量與題目結束後到達的呼叫數。
- 每題平均成本 = 整數金額總和 ÷ 題數（單次除法）；分位以 nearest rank，與延遲相同。
- 摘要含失敗或逾時題目的用量（錢已經花了）；前沿報告只接受可發布的 run，因此不受影響。

### D6：research-eval 補 P95，以摘要定義版本相容

- research-eval 延遲摘要新增 P95（nearest rank），保留 P90，報表顯示 P50／P90／P95。
- run 檔新增摘要定義版本欄位；有新版本的 run 才含 P95，缺少版本視為舊定義。evaluation-py 依版本決定是否重算 P95，既有 run 的一致性檢查結果不變，不需要新增例外。
- 摘要定義版本不屬於 research-eval 執行身分（它是報表定義，不是執行設定），新舊 run 仍可在同一側做重複彙總。
- 既有 rescore 指令重算摘要時寫入它所用的摘要定義版本。

### D7：Pareto 前沿報告（evaluation-py，只報告）

**輸入**

- 兩個以上配置，每個配置有標籤與 N≥1 個 run；同一 run 不得出現在兩個配置。
- 一份版本化前沿定義檔（有 JSON Schema、單一來源、未知鍵拒絕）：評測類型、split、品質指標路徑與方向（`higher_is_better` 或 `lower_is_better`）。品質指標必須是既有統計摘要支援區間的比率指標；方向由定義檔明示，不由指標名稱推測。
- 延遲與成本維度固定：P95 延遲（越低越好）、每題平均 subject 成本（越低越好）。
- 可選：一份單價表檔，用來對全部 run 以同一份單價重新計價。

**檢查（任一失敗即非零結束、不寫報告）**

全部配置評測類型相同、資料集版本與內容雜湊相同；每個 run 完成且可發布、通過摘要一致性檢查；同一配置的 run 執行身分相同（沿用既有欄位清單）；配置數 ≥ 2；定義檔合法；品質指標存在且屬比率指標。

**每個配置的三個值**

| 維度 | 點值 | 雜訊呈現 |
|---|---|---|
| 品質 | 沿用統計摘要的重複 run 組點估計 | 95% bootstrap 區間（沿用既有重抽單位、次數與種子） |
| P95 延遲 | 各 run 在該 split 已完成題目的 P95，取 N 個值的 nearest-rank 中位數 | N 個值的最小～最大 |
| 每題平均成本 | 各 run 的每題平均 subject 成本，取 N 個值的 nearest-rank 中位數 | N 個值的最小～最大 |

P95 由逐題延遲計算；kb-eval 與 chain-eval 的結果必然等於 TS 摘要（一致性檢查已保證），research-eval 舊 run 也能計算。

**成本維度是否納入**

只有在每個配置的每個 run 都有用量紀錄、該 split 全部題目 subject 成本完整、且全部 run 的單價表雜湊相同（或提供重新計價的單價表，且重新計價後仍全部完整）時才納入。否則前沿以品質與延遲兩維計算，報告開頭列出成本維度未納入的原因與涉及的配置與 run。不允許部分配置用三維、部分用兩維。

**支配與前沿**

- A 支配 B：A 在每個納入的維度都不比 B 差（依方向，以點值比較），且至少一維嚴格較好。前沿 = 不被任何配置支配的配置。所有維度點值完全相同的配置互不支配，報告標示「點值相同」。
- 每個被支配配置列出所有支配它的配置；每組支配關係逐維標示差異是否超出雜訊：品質看兩側區間是否不重疊；延遲與成本看兩側 N 值範圍是否不重疊；任一側 N=1 時延遲與成本標示「未評估雜訊」。
- 若一個配置的所有支配關係在嚴格較好的維度上都沒有超出雜訊，標示「被支配（差異在雜訊內）」；否則標示「被支配（至少一維超出雜訊）」。這是證據呈現，不是穩健性判定。
- 每個配置標示 N；N<3 標示「單次或重複不足」，與既有統計摘要一致。

**輸出**

JSON（完整機器可讀）與 Markdown；開頭固定說明：只報告不判定、費用來源為「run 內計量（provider 回報 token × 單價表）」且不取代 console 實際費用、幣別、單價表雜湊、被支配標示的雜訊規則與限制。不包含題目、回答、證據、URL 或 API Key。deterministic、暫存檔加原子改名。結束碼只反映輸入是否合法，不隨前沿結果改變。

### D8：與既有規格的關係

- `retrieval-evaluation`「重複執行 MUST 有費用上限」要求費用來源標示為 console 實際用量或估算。run 內計量是第三種來源；本 Change 不修改該 Requirement，只在 `evaluation-usage-cost` 規定 run 內計量必須標示來源且不取代 console 實際費用。費用上限的判斷仍依原規格。
- `model-usage-ledger` 不修改；觀測範圍只讀取同一個事件。
- `python-evaluation-analysis` 只新增 Requirement。

## 各套件變更

- **frontend**：無。
- **bff**：無。
- **backend**：平台用量模組新增觀測範圍；kb-eval、chain-eval、research-eval runner 建立 run／題目／judge 範圍並把呼叫清單寫入逐題結果；評測 CLI 的 provenance 寫入單價表快照；run 檔新增 `usageSummary`；research-eval 摘要新增 P95 與摘要定義版本；三份 Markdown 報表在有用量紀錄時新增用量段落。production graph、Gateway 行為、帳本、事件、錯誤碼與 Graph ID 不變。
- **evaluation-py**：資料模型新增可選 `usage`、`usageSummary`、單價表快照與 research 摘要定義版本；`usageSummary` 與逐次金額重算比對；新增前沿定義 schema 與 Pareto 子指令；README 說明。

## 安全與權限

- 不新增 Tool、MCP、外部呼叫或權限；評測分析仍離線。
- 用量紀錄只含計數與模型識別，不含 prompt、回應或使用者資料。單價表只含公開價格與來源 URL，不含 secret。
- 觀測範圍不讀取也不修改用量歸因；用戶端輸入無法注入範圍（範圍只由 runner 在行程內建立）。

## Risks / Trade-offs

- **async context 斷鏈**：若某條路徑在題目範圍外排程 provider 呼叫，用量會落到 `setup`。以每個 runner 的 deterministic 測試（假 gateway，每題固定次數的呼叫）驗證每次呼叫都歸屬到正確題目與角色，並在報告顯示 `setup` 與晚到呼叫數。
- **run 檔變大**：每次 provider 回應一筆小物件；research-eval 每題數十筆，仍遠小於既有的回答與證據欄位。
- **單價表變更**：以雜湊辨識；前沿報告拒絕混用，除非重新計價。
- **thinking token 與快取計價**：run 內計量依 provider 回報的 output token 與單價表計算，未區分 thinking 或快取單價；報告標示來源與限制。
- **中位數與區間的保守性**：區間不重疊是保守規則，可能把真實差異標為雜訊內；報告寫明規則，不做進一步推論。

## Migration Plan

不需遷移。新欄位隨下一次 live run 產生；舊 run 照常讀取，前沿報告對舊 run 以品質與延遲兩維運作。

## Open Questions

無阻擋項。以下由 Master 在 apply-change 前決定：

1. 程式基準（建議 D8 合併後的主線）。
2. 第一次產生成本資料的 live run 時機與費用上限（依 `retrieval-evaluation` 既有規則另行核准；本 Change 不執行 live run）。
