## Context

- 門檻判定目前以 run 摘要的點估計比較基準與候選，容差多為 0（`c1-threshold-v1`）。C1 kb-eval fallback 判定（`c1-kb-fallback-2026-12-04-019`）的 FAIL 只來自 dev 一題 `kb-eval-v1-pol-01`。
- Python 評測分析套件已能讀取 kb-eval、chain-eval、research-eval 的 run 檔（含逐題結果），重算摘要並與 TS 對帳；已有跨 run 比較、門檻判定與 kb-eval 重複執行雜訊報告。套件唯一的執行相依為 pydantic。
- `align-chain-citation-metric` 已於 2026-12-13 封存，主規格 `python-evaluation-analysis` 已含「門檻判定 MUST 拒絕跨指標定義版本比較」與「chain-eval 摘要重算 MUST 依指標定義版本」。本 Change 保留兩者，不修改其語意。
- 部署與評測生成模型一律 `qwen3.5-flash`（Master 選項 B）。

## Goals / Non-Goals

見 proposal。本 Change 只做統計層，不新增題目、不呼叫模型。

## 各層變更

- **frontend**：無變更。
- **bff**：無變更。
- **backend**：無程式變更。只在 `backend/data/model-comparison/` 新增離線重判證據目錄（由 Python 套件產生）。TS 摘要、TS 報表與 parity 不變。
- **evaluation-py**：新增統計模組、配對比較與重複 run 組讀取；gate 支援 `c1-threshold-v2`；報告加入區間欄位；新增 `c1-threshold-v2` 定義檔。
- **Tool／MCP**：無。不涉及權限或外部呼叫；所有計算離線、deterministic。

## Decisions

### D-1：抽樣單位與指標分母

- kb-eval、research-eval 以**題目**為抽樣單位；chain-eval 以**案例**為抽樣單位（同案例多輪一起重抽），避免把同一對話的多輪當作獨立樣本。
- 比率指標在題目層級先算出每題的分子與分母（例如 citation accuracy 只計已回答的可回答題，每題分母為其引用數或 1，依既有 scorer 的定義），bootstrap 時重抽題目後以「分子和／分母和」或「題目平均」重算，**計算方式 MUST 與該指標在 TS 摘要中的彙總方式相同**（題目平均的指標用題目平均，比例和的指標用比例和）。統計模組只重抽，不重新定義指標。
- 有效樣本數 `n` 定義為該 slice 中對該指標分母有貢獻的抽樣單位數（例如 citation accuracy 的 n 是已回答的可回答題數，不是總題數）。
- 延遲 percentile、計數類指標（例如 forbidden result 次數）不計算區間，報告標示「不適用」。

### D-2：bootstrap 方法

- percentile bootstrap，預設重抽 `B = 10000` 次，信賴水準 95%（取第 2.5 與 97.5 百分位）。
- 亂數來源：Python 標準函式庫 `random.Random(seed)`，不新增相依。種子由「輸入 run 識別排序後的字串 + 指標路徑 + 門檻定義版本」的 SHA-256 前 8 bytes 決定，或由指令參數明確指定；種子與 `B` 寫入輸出。Python 版本已由 `uv.lock`／`requires-python` 固定，同版本下輸出位元組相同。
- 輸出數值一律四捨五入至 6 位小數後序列化，避免浮點尾數造成位元組差異。
- n = 0 時區間為 null 並標示不適用；n < `minN` 時照算區間，但標示「區間僅供參考」。
- 若 B 次重抽中某次分母為 0（例如重抽後沒有已回答題），該次以「不可計算」略過；略過比例超過 5% 時區間標示為不穩定，不得用於 `decision: "ci"` 判定（規則狀態為 `inconclusive`）。

### D-3：同題配對比較

- 兩側以題目識別配對（chain-eval 以案例識別）。只在交集上計算；差集題目列出識別與所屬側，不靜默略過。交集為空時以輸入錯誤結束。
- 資料集版本或內容雜湊不同時沿用既有規則拒絕比較。
- 差異 = 候選 − 基準；配對 bootstrap 每次重抽同一組題目、分別重算兩側指標再相減。
- 二元逐題結果另列不一致題數 `b`（基準對、候選錯）與 `c`（基準錯、候選對），以及題目識別清單。只列計數與識別，不列題目或回答全文。二元欄位是 run 檔逐題結果中以布林記錄、且 TRUE 表示正確的計分欄位，範圍固定如下（以單一常數定義、附測試；run 檔缺少該欄位時該欄位不列）：

| 評測 | 抽樣單位 | 二元欄位 |
|---|---|---|
| kb-eval | 題目 | 拒答判定是否正確（可回答題未拒答、拒答題有拒答） |
| chain-eval | 案例 | 案例內全部輪次 `passed`；另列輪次層級的路由 `correct`、回答 `correct`、操作 `correct` 不一致計數（僅供參考，不做區間） |
| research-eval | 題目 | 引用驗證是否通過、無來源題是否通過拒答判定、澄清題是否通過 |

- 比率指標（citation accuracy、MRR、reciprocal rank 等）不算二元欄位，只列差異區間。

### D-4：重複 run 組

- 每一側可以是 N≥1 個 run。同側 run 的執行身分 MUST 完全相同；缺少的欄位視為「未記錄」，兩邊都未記錄才算相同。各評測的身分欄位固定如下，各以單一常數定義並附測試；日期、run 識別、`runCount` 與延遲一律不列入：

| 評測 | 身分欄位 |
|---|---|
| kb-eval | 沿用既有重複執行雜訊報告的 15 個欄位（資料集版本與內容雜湊、查詢模式、語料版本、embedding 模型與 space、各生成用途設定模型、provider 回報模型、thinking、LLM provider、endpoint 主機、回答 prompt 版本、門檻版本、設定版本、judge 模型），`vector_rerank` 另加 rerank 模型 |
| chain-eval | 資料集版本、指標定義版本、mode、語料版本、訂單 fixture 版本、graph ID、意圖／政策／訂單請求 prompt 版本、embedding 模型與 space、rerank 模型、生成溫度、生成模型與各用途生成模型、provider 回報模型、thinking、LLM provider、endpoint 主機、judge 模型、門檻版本、設定版本 |
| research-eval | 資料集版本、runner 版本、ranking、rerank 與 citation guard 是否啟用、planner 與 synthesis 模型、各用途生成模型、provider 回報模型、thinking、LLM provider、endpoint 主機、rerank 模型、設定版本 |

- research-eval 的「臂」：每個 run 檔就是一個臂（由 ranking 與 rerank／citation guard 是否啟用決定）。統計摘要依輸入 run 分別輸出，不在同一份摘要內混合臂；臂之間的比較一律走配對比較，題目以題目識別配對。
- 每題先對 N 個 run 取平均（或比例和）得到該題的值，再對題目做 bootstrap；另列每個指標的 run 間最小、最大與範圍。
- 某題在部分 run 中不可計分（例如某次被拒答而分母為 0）時，該題只用可計分的 run 取平均；全部不可計分時該題不計入 n。
- N≥3 時報告標示「含重複（N=k）」；N<3 時標示「單次或重複不足」。重複不足不阻擋報告，但 `c1-threshold-v2` 規則可設定 `minRuns`（預設 1），不足時規則為 `insufficient_sample`。

### D-5：`c1-threshold-v2` 與判定語意

規則欄位在 v1 之上新增：

| 欄位 | 必填 | 說明 |
|---|---|---|
| `minN` | 是（v2） | 正整數；slice 的有效樣本數下限 |
| `minRuns` | 否 | 每側最少 run 數，預設 1 |
| `decision` | 否 | `point`（預設，同 v1 的點估計比較）或 `ci`（非劣性） |

規則狀態與 verdict：

| 條件 | 規則狀態 |
|---|---|
| 候選指標為 null | `not_evaluable`（沿用 v1） |
| 任一側有效 n < `minN`，或 run 數 < `minRuns` | `insufficient_sample` |
| `decision: point` | 同 v1：`pass`／`fail` |
| `decision: ci`、`no_decrease`：差異區間下界 ≥ −容差 | `pass` |
| `decision: ci`、`no_decrease`：差異區間上界 < −容差 | `fail` |
| `decision: ci`、`no_decrease`：其他 | `inconclusive` |
| `no_increase` | 對稱：上界 ≤ 容差為 `pass`；下界 > 容差為 `fail`；其他 `inconclusive` |
| `equals` | 不允許 `decision: ci`（schema 錯誤）；照 v1 判定，`minN` 仍適用 |

- 狀態優先序：`not_evaluable` → `insufficient_sample` → 判定。`insufficient_sample` 的規則 MUST 仍輸出點估計、區間與 n。
- 整體 verdict：任一 `fail` → `FAIL`；否則任一 `insufficient_sample`／`inconclusive`／`not_evaluable` → `INCONCLUSIVE`；否則 `PASS`。exit code 沿用既有對應。
- 門檻定義 schema 以 `version` 區分：v1 定義出現 `minN`／`minRuns`／`decision` 為輸入錯誤；v2 規則缺 `minN` 為輸入錯誤。v1 的判定輸出 MUST 與本 Change 前位元組相同。
- `c1-threshold-v2` 的規則集合沿用 v1 的指標與方向；`minN`、容差與哪些規則改用 `ci` 的初始數值見「待 Master 決定」。

### D-6：區間寬度表（供 B–E 決定題數）

95% 區間半寬近似 1.96 × √(p(1−p)/n)（單一比例）；配對差異的半寬近似 1.96 × √(d/n)，d 為不一致題比例（b+c)/n。

| n | p=0.5 | p=0.8 | p=0.9 | 配對差異 d=0.1 | 配對差異 d=0.2 |
|---|---|---|---|---|---|
| 10 | ±0.31 | ±0.25 | ±0.19 | ±0.20 | ±0.28 |
| 30 | ±0.18 | ±0.14 | ±0.11 | ±0.11 | ±0.16 |
| 50 | ±0.14 | ±0.11 | ±0.08 | ±0.09 | ±0.12 |
| 100 | ±0.10 | ±0.08 | ±0.06 | ±0.06 | ±0.09 |
| 160 | ±0.08 | ±0.06 | ±0.05 | ±0.05 | ±0.07 |
| 200 | ±0.07 | ±0.06 | ±0.04 | ±0.04 | ±0.06 |

- 要以 `ci` 判定「下降不超過 0.05」且能得到結論（d≈0.1），每個被判定的 slice 約需 n ≥ 155。這是 B 中 kb-eval test 擴到 150–200 題的依據。
- chain-eval policy 作答題 ≥30 只能支持容差約 0.11 以上的判定；若需要更嚴的 chain 門檻，B 必須再擴充或改用 `point` 並接受 `INCONCLUSIVE`。
- 這張表只是規劃估計；實際判定一律以 bootstrap 結果為準。

### D-7：既有 C1 run 的離線重判

- 以 `c1-threshold-v2` 對 `c1-qwen35-flash-2026-12-02-013`（kb、chain）與 `c1-kb-fallback-2026-12-04-019` 的基準／候選 run 重新判定，輸出到新目錄（例如 `backend/data/model-comparison/c1-statistical-rejudge-<date>/`），不覆寫既有 `gate/`、`kb-gate/`、`chain-gate/` 或 `master-decision.md`。
- 重判報告開頭 MUST 標明：這是事後套用新定義的分析，不改變當時的決策；基準模型（`qwen-plus`／`qwen3.7-plus`）只作歷史紀錄，未來基準以 `qwen3.5-flash` 量測。
- chain-eval 舊 run 缺少 `metricDefinitionVersion`，依 `align-chain-citation-metric` 視為舊定義；citation 規則照舊定義計算並標註為 evidence precision。

## 替代方案

| 方案 | 不採用理由 |
|---|---|
| Wilson／Clopper-Pearson 解析區間 | 只適用單一比例；citation accuracy 等題目平均指標與配對差異沒有簡單解析式。bootstrap 一種方法涵蓋全部指標。報告可在 D-6 用解析式做規劃估計。 |
| McNemar 檢定判定 | 只給 p 值、不給效果大小，也只適用二元指標；保留 b／c 計數供人工檢視，判定用區間。 |
| 直接放寬 v1 容差 | 不處理樣本不足，且改變既有判定語意；違反「不修改 c1-threshold-v1」。 |
| 引入 numpy／scipy | 新增相依與鎖檔變動；B=10000、n≤300 的純 Python 重抽在秒級內完成，不需要。實作若實測超過 30 秒，回報 CCR 再決定。 |
| 在 TS 端計算區間 | 會變更 TS 摘要與 parity 範圍；分析層責任已在 Python 套件。 |

## 風險

- **v2 判定多數為 INCONCLUSIVE**（B 完成前）：如實反映，決策交 Master。
- **kb-eval 題目叢集**：同來源多題相關，題目層 bootstrap 可能低估變異；報告註明，B 再評估是否改用來源層叢集。
- **重抽計算時間**：B=10000 × 規則數 × 2 側；以 deterministic 測試量測，超過 30 秒回報。
- **與 align-chain-citation-metric 的程式衝突**：該 Change 已封存，但程式是否已在目前分支需於 tasks 0.1 確認；兩者都改 gate。

## 待 Master 決定（review-plan 後、apply 前）

1. `c1-threshold-v2` 的預設 `minN`：建議 30（單一比例半寬約 ±0.11–0.18）。
2. 哪些規則改用 `decision: ci` 與其容差：建議 citation accuracy、correct abstention、routing accuracy 改為 `ci`、容差 0.05；false abstention 維持 0.10；Recall@5、MRR 維持 `point`、容差 0.10（檢索層與生成模型無關）；forbidden result `equals 0` 不變。
3. 整體路線 B–E 的總費用上限：建議 CNY 150（見 proposal 估算）。本 Change 本身費用為 0，此項不阻擋本 Change 的 apply。
