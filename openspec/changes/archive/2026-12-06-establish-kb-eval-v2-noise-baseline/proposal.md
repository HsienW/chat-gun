## Why

`evaluate-qwen35-flash-quality-gate`（已於 2026-12-04 歸檔）以 `c1-threshold-v1` 判定 kb-eval，兩個候選模型都是 FAIL：

- `qwen3.5-flash`：唯一失敗的規則是 `vector_only` test 的 citation accuracy，1.000 降到 0.938，容差為 0。
- 依規格回退到 `qwen3.7-plus` 後重跑（`kb-eval-v1-2026-12-04-fallback-r2`）：test 全部通過，但 dev 的 citation accuracy 在 `vector_only` 降到 0.857、`vector_rerank` 降到 0.938。兩條失敗規則都來自同一題 `kb-eval-v1-pol-01`。

依規格，回退後仍 FAIL 必須停止並交 Master 決定。Master 選擇以例外接受：kb-eval 涵蓋的生成用途採用 `qwen3.7-plus`，其他用途採用 `qwen3.5-flash`。這個決定目前沒有雜訊證據支撐，判定也無法解讀，原因有三：

- **樣本太小。** kb-eval-v1 的 test 只有 28 題、dev 只有 12 題。一兩題的差異就會改變 verdict。兩個候選模型失敗在不同的 split，所有檢索指標的差異都是 0。
- **每個設定只跑過一次。** 沒有任何雜訊資料，無法區分模型退步與同一模型、同一設定下的隨機波動。容差 0 的規則等於假設雜訊為 0，這個假設沒有被量測過。
- **較大的資料集沒被使用。** `kb-eval-v2`（90 題，含人工題與六個必要標籤）已於 2026-11-02 凍結並經 Master 審閱，但從未執行，因此沒有任何 v2 基準。

在量到雜訊之前，任何以小容差寫成的門檻都可能把雜訊判為退步，也可能把真實退步判為通過。

## What Changes

- 以 Master 例外決定後 kb-eval 實際採用的生成模型 `qwen3.7-plus`、thinking 關閉與既有評測 endpoint（北京），對 `kb-eval-v2` 重複執行 3 次 live 評測，建立第一份 v2 基準。兩個檢索設定都跑，不跑 judge。每次執行寫入獨立的版本化目錄。
- 對 `kb-eval-v1` 補跑 2 次。`kb-eval-v1-2026-12-04-fallback-r2` 的執行身分與補跑相同時算作第 1 次，v1 共 3 次。結果用來判讀 fallback 的 FAIL（包括 `pol-01`）是否落在雜訊範圍內。
- kb-eval CLI 在輸出目錄已有評測結果時，於呼叫任何模型前拒絕執行，避免重複執行互相覆寫。
- Python 評測分析套件新增「重複執行雜訊報告」：驗證多個 run 屬於同一設定，列出每個指標的各次數值、範圍與樣本數，以及結果不穩定的題目。
- 同一報告可選擇對照版本化門檻定義，標示「容差小於觀測雜訊」的規則。只產出對照，不修改門檻，也不產生 PASS／FAIL。
- 執行有費用上限與有界的嘗試次數，採無人值守模式。

## Capabilities

### New Capabilities

- 無。

### Modified Capabilities

- `retrieval-evaluation`：新增重複執行基準的建立規則、輸出不覆寫規則與費用界限。
- `python-evaluation-analysis`：新增重複執行雜訊報告與門檻容差對照。

## Impact

- **受影響套件**：`backend`（只有 kb-eval CLI 的輸出目錄檢查，不涉及 runtime、Graph、Prompt 或 Retrieval）、`evaluation-py`（新增分析指令）、`backend/data/`（新增 run 目錄與報告）。
- **不受影響**：frontend、bff、LangGraph State／Node／Edge、公開 API、事件、錯誤碼、kb-eval 指標定義、`kb-eval-v1`／`kb-eval-v2` 資料集與凍結紀錄、`c1-threshold-v1`、既有 run，以及部署設定（屬 `demo-predeploy-cost-and-packaging`）。
- **外部依賴**：與 flash Change 相同。阿里雲 Model Studio 北京 endpoint、`qwen3.7-plus`（kb-eval 生成用途）、`text-embedding-v4`、`qwen3-rerank`、本機 `knowledge-postgres`（5434），以及已建立的 `kb-v1` 索引。live 執行只能在具備憑證與本機資料庫的環境進行，不能在 Codex Cloud 執行。
- **前置相依**：`evaluate-qwen35-flash-quality-gate` 已歸檔，其 Python 實作（chain-eval 支援、`c1-threshold-v1`、`gate`）已在 commit `b2c8650`。施工前仍須確認該 commit 已進入施工分支。
- **費用**：上限 CNY 6，且不得超過開始時的帳號可用額度，見 design D-7。

## Goals

- 取得第一份完成且可發布、provenance 完整的 `kb-eval-v2` 基準，共 3 次重複執行。
- 量出 `qwen3.7-plus` 在同一設定下每個指標的觀測範圍，並列出不穩定的題目。
- 以 v1 的 3 次執行判讀 fallback 的 FAIL 是否落在雜訊範圍內。
- 提供每條 kb-eval 門檻規則的容差與觀測雜訊對照，作為後續修訂門檻的證據。

## Non-Goals

- 不修改 `c1-threshold-v1`，也不建立新門檻版本。修訂門檻另案處理，並由 Master 決定。
- 不改變 flash Change 的 verdict 或 Master 的例外決定。
- 不量測 `qwen3.5-flash` 或其他模型的雜訊。
- 不修改 Prompt、Retrieval、Rerank、Chunking、索引、資料集或指標定義。
- 不評估 faithfulness，也不做人工抽查。
- 不擴充 chain-eval 或 research-eval。chain-eval 的引用指標定義由 `align-chain-citation-metric` 處理。
- 不宣稱統計顯著。3 次重複只提供觀測範圍，不是信賴區間。
- 不更新 README 或 `docs/evaluation.md` 的公開數字。

## Master 決定（2026-12-06）

1. **量測模型**：`qwen3.7-plus`，即 Master 例外決定後 kb-eval 實際採用的模型。
2. **重複次數 N**：3。
3. **補跑 kb-eval-v1**：要，補 2 次；`kb-eval-v1-2026-12-04-fallback-r2` 執行身分一致時算第 1 次。
4. **費用上限**：CNY 6，且不得超過開始時的北京帳號可用額度。執行期間不加值。
5. **無人值守模式**：採用。Master 只在開始與結束時提供可用額度讀數。

## Risks

- **3 次重複仍是小樣本。** 範圍只能說明「至少有這麼大的波動」，不能證明波動上界。報告必須列出 N 與樣本數。
- **重複執行時間相近。** provider 端可能有快取或同一批次的行為，使雜訊被低估。報告必須記錄每次執行的時間，並註明這項限制。
- **只量 `qwen3.7-plus`。** 結果不能說明 `qwen3.5-flash` 的 FAIL 是否為雜訊；若之後要重新評估 flash，需另案處理。
- **v2 run 首次進入 parity。** Python 模型若無法讀取 v2 的新增欄位，CI 會失敗。只允許以向後相容的方式擴充讀取；若是指標重算不一致，必須停止並回報，不得放寬誤差。
- **live 執行中斷。** 與先前一樣可能因代理、Docker 或 provider 錯誤中斷。未完成的 run 必須保留為失敗證據，不得計入基準。
- **評測 endpoint 不是部署區域**（北京與新加坡），結果不代表部署環境。

## Rollback

- 新增的 run 目錄與報告都是新路徑，可以直接刪除，不影響既有 run。
- Python 新指令是加法，既有 parity、compare、gate 的行為不變；回滾時移除新模組與指令即可。
- CLI 的輸出檢查只在偵測到既有結果時拒絕執行；回滾時移除該檢查即可，不影響已產生的結果。
