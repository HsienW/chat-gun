## Why

目前可對外引用的評測證據太少，且結論沒有不確定性資訊：

- **C1 門檻的 FAIL 只來自一題**。`c1-kb-fallback-2026-12-04-019` 中 `qwen3.7-plus` 的 kb-eval FAIL，兩條規則的差異都只來自 dev 的 `kb-eval-v1-pol-01` 一題的引用（vector_only 0/1、vector_rerank 1/2）。現行門檻以點估計、容差 0 判定，單題翻轉就足以讓整體 verdict 變成 FAIL。
- **報告沒有信賴區間**。kb-eval、chain-eval、research-eval 的報告只有點估計與樣本數。kb-eval-v2 雜訊報告已列出 run 間範圍與單題解析度，但沒有以題目為抽樣單位的區間，也沒有同題配對比較。
- **樣本數與 gate 判定脫鉤**。chain-eval policy 作答題 dev 2、test 3；research-eval 26 題、每臂 1 次；這些 slice 目前都可以直接被門檻判定為 FAIL 或拿來下結論。
- **大廠作法**：報告帶 bootstrap 信賴區間、同題配對比較（paired difference），門檻以「非劣性」判定（差異區間的邊界是否落在容差內），樣本不足的 slice 只報告不判定。

資料擴充（更多題目）需要先知道「每個 slice 要多少題才夠」。這個數字由本 Change 定義的統計層決定，所以統計層先做，資料擴充排在後面。

## What Changes

本 Change 只處理**統計層**（不需新資料、不呼叫模型），全部在 Python 評測分析套件內完成：

- 新增**統計摘要**：以題目（chain-eval 以案例）為抽樣單位，對 kb-eval、chain-eval、research-eval 的比率指標計算 percentile bootstrap 95% 信賴區間。重抽次數與亂數種子寫入輸出，相同輸入位元組相同。
- 新增**同題配對比較**：兩個 run（或兩組重複 run）在共同題目上計算差異的配對 bootstrap 區間，二元指標另列不一致題數（基準對、候選錯／基準錯、候選對）。題目集合不同時只用交集並列出差集。
- 新增**重複 run 組**輸入：每一側可以是 N≥1 個執行身分相同的 run（沿用重複執行基準的身分定義）；每題先取 N 次平均再重抽題目，另列 run 間範圍。N≥3 時報告標示為「含重複」，否則標示為單次。
- 門檻定義新增版本 `c1-threshold-v2`（`c1-threshold-v1` 不修改、行為不變）：
  - 每條規則帶 `minN`（該 slice 的最小有效樣本數）。有效樣本數小於 `minN` 時，規則狀態為 `insufficient_sample`，只報告點估計、區間與 n，**不判 FAIL**。
  - 規則可宣告 `decision: "ci"`：以配對差異 95% 區間判定非劣性。區間在容差內為通過；整段區間超出容差為失敗；跨越容差邊界為 `inconclusive`。
  - 整體 verdict：任一規則失敗為 `FAIL`；無失敗但有 `insufficient_sample`、`inconclusive` 或 `not_evaluable` 為 `INCONCLUSIVE`；全部通過為 `PASS`。
- 門檻判定可讀取 run 檔內的逐題結果（目前只讀摘要），只在 `c1-threshold-v2` 規則需要時讀取。
- 以 `c1-threshold-v2` 對既有 C1 run（含 `c1-kb-fallback-2026-12-04-019`）做**離線重新判定**，作為新證據保存；既有判定、master-decision 與封存 Change 不修改。

## 整體路線（拆成多個 Change）

使用者需求的五項分成下列 Change，依序進行。本 Change 只含 A；B–E 在本 Change 封存後由 CCR 另行 plan-change，各自經 Qwen review 與 Master 費用核定。

| 順序 | Change（暫定名稱） | 內容 | 依賴 | 是否需 live 費用 |
|---|---|---|---|---|
| A | `add-eval-statistical-gate`（本 Change） | bootstrap CI、配對比較、重複 run 組、`minN`、非劣性判定、既有 C1 run 離線重判 | `align-chain-citation-metric`（已於 2026-12-13 封存） | 否 |
| B | `expand-kb-and-chain-eval-sets` | kb-eval 新版本 test 約 150–200 題、chain-eval policy 作答題 ≥30；LLM 合成 + 人工核對；能力 × 難度 × 語言分層；held-out test，只有 dev 可調參；新版本凍結後才跑 live | A（用 A 的區間寬度決定每層題數） | 是 |
| C | `expand-research-eval-with-gold-facts` | research-eval 新版本約 60 題，加入 gold key facts 與 key-fact recall 指標；固定搜尋結果快照以降低 live web 漂移 | A | 是 |
| D | `calibrate-eval-judge-with-human-labels` | LLM-as-judge 以約 50 題獨立人工標註校準，報告 Cohen's kappa 與一致率；人工標註者 MUST NOT 是撰寫該評測或實作的 coding agent | B 或 C 的題目 | 是（少量） |
| E | `add-research-eval-long-context-arm` | research-eval 第四臂（長上下文／context-aware extraction），驗證面試筆記 §3.1 中尚未實測的長上下文主張 | C（共用題目與 gold facts） | 是 |

重複 N≥3（需求第 5 項）不單獨成 Change：A 提供重複 run 組的統計能力，B、C、E 的 live run 一律以 N=3 執行並沿用 `establish-kb-eval-v2-noise-baseline` 的執行身分與替補規則。

## 費用估算（qwen3.5-flash）

部署與評測生成模型一律 `qwen3.5-flash`（Master 選項 B）；`qwen3.7-plus` 的既有結果只作歷史紀錄，不再作為新基準。

估算基礎：單價以 r2 計畫記錄的 USD 0.1／0.4 per 1M tokens（輸入／輸出）為參考；Master 2026-12-12 已確認帳單幣別為 CNY，實際單價以 `demo-predeploy-cost-and-packaging` 的核實紀錄為準，B–E 開始前 MUST 以核實單價重算。換匯以 1 USD ≈ 7.3 CNY 粗估。每題 token 數為估計值，B–E 的 plan-change MUST 以既有 run 的 token usage 實測值取代。

| 項目 | 次數 | 每次估計 token（入／出） | 估計費用 |
|---|---|---|---|
| A：本 Change | 0 次模型呼叫 | — | **0** |
| B：kb-eval 新版本 200 題 × 2 策略 × N=3 | 1,200 | 4k／0.4k | 約 USD 0.8 |
| B：chain-eval 40 案例 × 平均 3 輪 × N=3 | 360 | 6k／0.5k | 約 USD 0.3 |
| B／C：LLM 合成候選題（含淘汰，約 2.5 倍） | 約 700 | 5k／1k | 約 USD 0.6 |
| C：research-eval 60 題 × 3 臂 × N=3 | 540 次研究流程 | 每流程約 40k／3k | 約 USD 2.8 |
| D：judge 校準 50 題 × 2 judge 設定 | 100 | 8k／0.5k | 約 USD 0.1 |
| E：第四臂 60 題 × N=3 | 180 次研究流程 | 每流程約 120k／3k | 約 USD 2.4 |
| embedding／rerank | — | — | 約 USD 0.5 |
| **合計（模型）** | | | **約 USD 7.5（約 CNY 55）** |

- 建議總上限：**CNY 150**（約估計值的 2.7 倍，涵蓋每組一次替補執行與 token 估計誤差），由 Master 在 B 開始前核定；各 Change 的分項上限在其 proposal 中訂定，累計不得超過總上限。
- research-eval 使用 Tavily 搜尋，不在模型費用內；C／E 的 proposal MUST 另列搜尋額度與費用。
- 本 Change（A）不呼叫模型、網路或資料庫，費用為 0。

## Capabilities

### New Capabilities

- 無。

### Modified Capabilities

- `python-evaluation-analysis`：新增統計摘要（bootstrap CI）、配對比較、重複 run 組輸入、以 `c1-threshold-v2` 離線重判既有 run；門檻判定指令可讀取逐題結果。
- `generation-model-quality-gate`：版本化門檻定義新增 `minN`、判定模式與 `insufficient_sample`／`inconclusive` 規則狀態；`c1-threshold-v1` 不變。

## Impact

- 受影響套件：只有 `evaluation-py`（統計模組、gate、報告、門檻定義 schema）與 `backend/data/model-comparison/` 下新增的離線重判證據目錄、新增的 `c1-threshold-v2` 定義檔。
- 不受影響：frontend、bff、backend 程式、TS 評測摘要與其 parity、公開 API、事件、錯誤碼、Prompt、Retrieval、既有 run 檔與既有判定結果、`c1-threshold-v1`。
- 與相關 Change 的關係：`align-chain-citation-metric` 已於 2026-12-13 封存，其「門檻判定 MUST 拒絕跨指標定義版本比較」已併入主規格 `python-evaluation-analysis`。本 Change MUST 保留該檢查；實作前 MUST 確認對應程式已在目前分支（tasks 0.1）。

## Goals

- 每個 Python 分析報告中的比率指標都帶 95% 區間與 n。
- 兩個模型在同一批題目上的比較以配對差異與區間呈現。
- 樣本不足的 slice 不再造成 FAIL。
- 門檻可以表達「非劣性」而不是「點估計不得下降」。
- 為 B–E 提供每個 slice 所需題數的計算依據（design 附區間寬度表）。

## Non-Goals

- 不新增或修改任何評測題目、資料集版本或凍結紀錄。
- 不執行任何 live 評測、不呼叫模型。
- 不修改 `c1-threshold-v1`、既有判定結果、master-decision 或封存 Change。
- 不修改 TS 評測摘要或 TS 報表（CI 只在 Python 分析報告中呈現）。
- 不處理 LLM-as-judge 校準、長上下文臂、research-eval gold facts（見整體路線 B–E）。
- 不引入 Bayesian 或分層混合模型；多重比較只在報告中揭露規則數，不做校正。

## Risks

- **INCONCLUSIVE 變多**：在 B 完成前，現有 slice 大多小於 `minN`，`c1-threshold-v2` 的判定多數會是 `INCONCLUSIVE`。這是如實反映，但會讓「能不能換模型」暫時沒有自動答案；決策仍交 Master。
- **bootstrap 在小 n 時區間偏窄**：n 很小時 percentile bootstrap 低估不確定性。以 `minN` 擋住判定，報告在 n < `minN` 時標示「區間僅供參考」。
- **題目不獨立**：chain-eval 同案例多輪、kb-eval 共用來源的題目彼此相關。chain-eval 以案例為抽樣單位；kb-eval 以題目為單位，並在報告揭露來源叢集的限制。
- **非劣性容差的選擇**：容差與 `minN` 數值屬產品判斷；`c1-threshold-v2` 的初始數值由 Master 核定（見 design「待 Master 決定」）。

## Rollback

- 新增的是新門檻定義版本與新報告欄位；回滾時移除 `c1-threshold-v2` 與統計模組，`c1-threshold-v1` 與既有報告不受影響。離線重判證據是新增目錄，可直接刪除。
