## Why

評測工程的常見做法是：同時看 P50／P95 延遲、在同一題集上以多次重複比較多套 Agent 配置，並自動找出「品質 × 延遲 × 成本」的 Pareto 前沿。chat-gun 目前只做到第一項的一部分：

1. **延遲分位已有，但不一致**。kb-eval 與 chain-eval 的摘要都有 P50／P95（nearest rank）；research-eval 只有 P50／P90，與另外兩種評測無法用同一個尾端延遲比較。
2. **完全沒有成本維度**。三種評測的 run 檔與報告都不記錄 token 用量或金額。過去的評測費用只能用百煉帳號額度在 run 前後的差額估算，無法分到題目、配置或「受測系統」與「評分用 judge」。平台層已有用量帳本（每一次 provider 回應都在出口入帳、依版本化單價表換算帳單幣別金額、未回報用量不以 0 入帳），但帳本只按日期與 graph 彙總，評測拿不到逐題用量。
3. **多配置比較沒有前沿判定**。kb-eval 已比較多種檢索策略、research-eval 已比較多個臂、也做過生成模型分級比較（flash 與 plus），evaluation-py 已能對重複 run 組做 bootstrap 區間與配對比較；但沒有任何報告同時呈現品質、延遲與成本，也沒有指出哪些配置被其他配置全面勝過。

## What Changes

- **逐題用量與成本紀錄（backend 評測 runner）**：kb-eval、chain-eval、research-eval 的每一題記錄實際發生的 provider 呼叫用量，依「受測系統」與「評分 judge」兩種角色分開。用量取自用量帳本已使用的同一個 provider 出口事件，不新增第二條計量路徑。provider 未回報用量時記為「未量測」，不得以 0 代替。
- **以版本化單價表計算成本**：run 開始時把所用單價表的內容雜湊、幣別與實際用到的價格項目寫入 provenance；每題金額依該單價表換算。單價與模型名稱只來自設定，不寫死在程式。單價表缺項目時記為「未計價」。
- **run 層用量摘要**：run 檔新增獨立於既有指標摘要的用量摘要（總 token、每題平均與 P95 成本、未量測與未計價題數、judge 額外成本），並由 evaluation-py 獨立重算比對。
- **research-eval 補 P95**：research-eval 延遲摘要新增 P95，保留既有 P90；以摘要定義版本區分，既有 run 的一致性檢查結果不變。
- **Pareto 前沿報告（evaluation-py，只報告、不判定）**：新增離線指令，輸入多個配置（每個配置 N≥1 個 run），依一份版本化的前沿定義（品質指標與方向、P95 延遲、每題平均成本）計算前沿，並呈現 N 次重複的區間與範圍，標示「被支配」是否超出雜訊。
- **舊 run 相容**：沒有用量欄位的 run 照常讀取；前沿報告只在全部配置都有完整成本時納入成本維度，否則明確標示以品質與延遲兩個維度計算。

## Capabilities

### New Capabilities

- `evaluation-usage-cost`：評測 run 的逐題用量擷取、未量測與未計價語意、單價表 provenance、受測系統與 judge 成本分離、run 層用量摘要，以及 research-eval 的 P95 延遲。

### Modified Capabilities

- `python-evaluation-analysis`：只新增 Requirements（用量欄位的 Runtime Validation 與重算一致性、Pareto 前沿報告）。既有 Requirements 與其他進行中 Change 新增的 Requirements 都不修改。

## Goals

- 每一次 live 評測 run 都能回答「每題花多少錢、受測系統與 judge 各多少、有幾題沒有量測到」。
- 成本數字可追溯到單價表版本與 provider 回報的 token，並與用量帳本採用同一個計價函式與同一個出口事件。
- 三種評測都能以 P95 比較尾端延遲。
- 多配置比較能一眼看出前沿配置，以及「被支配」是否只是重複執行的雜訊。

## Non-goals

- 不新增任何 gate、門檻規則或 verdict；前沿報告的結束碼不隨結果改變，現有 gate（含 `kb-hybrid-gate-v1`、c1 門檻）不變。
- 不新增 live run，也不產生模型或 API 費用；新欄位隨下一次 Master 核准的 live run 自然產生。
- 不回填舊 run 的成本，也不以帳號額度差推算逐題成本。
- 不修改用量帳本的入帳、計價、儲存、預算或准入行為。
- 不新增或核實正式單價（屬 `demo-predeploy-cost-and-packaging`）；本 Change 只使用已設定的單價表。
- 不做幣別換算，不處理 provider 折扣、免費額度或快取計價；run 內計量不取代 console 實際費用。
- 不修改 frontend、bff 或任何對外 API、事件、錯誤碼與 Graph ID。
- 不涵蓋訂單請求 Golden 與 Opik 實驗。

## Impact

- **backend**：平台用量模組新增一個有界的「用量觀測範圍」，讓同一個出口事件同時送往帳本與目前範圍；三個評測 runner、評測 CLI 的 provenance 與報表新增用量欄位；research-eval 延遲摘要新增 P95。帳本、Gateway 的公開行為與 production graph 不變。
- **evaluation-py**：資料模型新增可選的用量欄位、用量摘要重算比對、research P95 的版本化重算、新的 Pareto 前沿指令與版本化前沿定義檔。
- **frontend、bff**：無。
- **資料與檔案**：既有 run 檔不修改；新 run 檔與 provenance 新增欄位（向後相容）。

## 相容性

- run 檔與 provenance 只新增欄位。evaluation-py 既有模型已容許未知欄位；新欄位為可選，缺少時視為「未記錄」。
- 用量摘要不放進既有的指標摘要（`summary`），因此既有的一致性檢查、統計摘要、配對比較、雜訊報告與門檻判定讀到的指標集合不變。
- research-eval 的 P95 依摘要定義版本出現；沒有版本的既有 run 仍以舊定義重算，一致性檢查結果不變。research-eval 執行身分不因摘要定義版本改變。

## Risks

| 風險 | 影響 | 緩解 |
|---|---|---|
| 用量觀測範圍沒有涵蓋某些非同步路徑 | 逐題成本低估 | 範圍掛在帳本唯一的入帳點；runner 另設 run 層範圍，落在題目範圍外的用量計入「未歸屬用量」並在報告標示，不靜默丟棄 |
| run 內計量與帳單不一致（thinking token、快取、折扣、免費額度） | 成本被誤讀為帳單金額 | 報告固定標示費用來源為「run 內計量（provider 回報 token × 單價表）」，不取代 console 實際費用 |
| 不同時間量測的配置使用不同單價表 | 前沿的成本維度不可比 | 單價表雜湊不同時拒絕計算成本維度，除非提供同一份單價表重新計價 |
| 小樣本與重複次數少 | 把雜訊內的差異讀成「被支配」 | 被支配關係標示是否超出雜訊；N<3 時標示重複不足 |
| 讀者把前沿當成上線判定 | 誤用為 gate | 報告無 verdict、結束碼固定、標頭寫明只報告 |
| 與 D8 及 `kb-eval-stratified-paired-report` 同時修改 evaluation-py 的指令入口 | 合併衝突 | 只新增子指令與模組，不修改既有子指令；歸檔順序排在兩者之後 |

## 回滾策略

本 Change 只新增欄位、模組與離線指令。回滾時：

1. 移除用量觀測範圍與 runner 的用量欄位，帳本行為本來就未改動。
2. 移除 evaluation-py 的用量模型、重算比對與 Pareto 指令。
3. 已產生的新 run 檔仍可被回滾後的 evaluation-py 讀取（未知欄位被容許）；research-eval 帶摘要定義版本的 run 在回滾後需以 rescore 重算摘要，或列入一致性檢查的具名例外。

不需資料遷移。

## 依賴與歸檔順序

- 程式基準由 Master 在 apply-change 前指定；建議在 D8 `add-hybrid-retrieval` 合併後的主線上施工，讓前沿報告直接涵蓋五種 kb-eval 策略。
- `python-evaluation-analysis` 同時有 D8 與 `kb-eval-stratified-paired-report` 新增 Requirements；本 Change 只新增，不修改它們。歸檔順序：D8 → `kb-eval-stratified-paired-report` → 本 Change。
- 單價表的正式項目由 `demo-predeploy-cost-and-packaging` 交付；本 Change 在沒有正式單價時仍能記錄 token 用量，成本標示為未計價。
