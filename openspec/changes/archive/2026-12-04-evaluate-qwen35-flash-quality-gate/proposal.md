## Why

`switch-generation-to-qwen35-flash` 已於 2026-11-14 把所有生成用途的預設模型切換為 `qwen3.5-flash`（thinking 關閉），但目前沒有任何一份 flash 的評測結果。現有可發布數字仍來自舊模型：

- kb-eval 的可發布基準是 `kb-eval-v1-2026-10-27-r2`，生成模型為 `qwen-plus`。
- chain-eval 的最新 live 基準是 `chain-eval-v1-live-2026-11-01`，生成模型為 `qwen3.7-plus`，15/15 完成且通過。

此外：

- 沒有書面的品質門檻（r2 計畫 Open Item C1），也沒有不達標時的 fallback 程序。
- Python 評測分析套件只支援 kb-eval 與 research-eval，無法對 chain-eval 做 parity 與比較。

r2 計畫的 1B-6（實測 token）、1B-7（更新履歷數字）都依賴本 Change 的結果。

## What Changes

- 以北京 endpoint 執行 opt-in 能力 probe，全部能力通過後才進行正式重跑。
- 確認本機知識索引的來源與基準一致（必要時才重新 ingest），再以 `qwen3.5-flash` 重跑 kb-eval（不跑 judge）與 chain-eval live。結果寫入新的版本化目錄，provenance 依既有規格記錄模型、thinking 與 endpoint 主機。
- 擴充 Python 評測分析套件，加入 chain-eval run 的 Runtime Validation、parity 與跨 run 比較。
- 新增版本化的 C1 品質門檻定義（`c1-threshold-v1`），以及離線、deterministic 的門檻判定。判定以「評測類型」為單位，輸出每個指標的通過與否和整體 verdict。
- 產出比較報告：kb-eval 為 qwen-plus 對 qwen3.5-flash，chain-eval 為 qwen3.7-plus 對 qwen3.5-flash。報告標明評測 endpoint 為北京，不是部署區域。
- 某個評測類型不達標時，只把該評測涵蓋的生成用途改回 `qwen3.7-plus`，重跑該評測並再次判定。
- 執行有費用上限：probe 加上全部重跑合計 CNY 15，達到上限即停止，不再啟動下一步。

## Capabilities

### New Capabilities

- `generation-model-quality-gate`：定義 C1 品質門檻、判定規則、輸入 run 的可發布條件、live 重跑前置條件、費用上限，以及不達標時的 per-purpose fallback。

### Modified Capabilities

- `python-evaluation-analysis`：新增 chain-eval run 的 Runtime Validation、parity 與跨 run 比較，並新增門檻判定指令。既有 kb-eval／research-eval 行為不變。

## Impact

- **受影響套件**：`evaluation-py`（Python 分析套件）、`backend/data/`（新增評測結果與比較報告）。`backend` 產品程式預期不修改；觸發 fallback 時只透過既有的 per-purpose 模型設定調整，不改 Graph、Prompt 或 Retrieval。
- **不受影響**：frontend、bff、LangGraph State／Node／Edge、公開 API、事件與錯誤碼。部署 Change `demo-predeploy-cost-and-packaging` 的方向（新加坡國際 endpoint）不變。
- **外部依賴**：阿里雲 Model Studio 北京（中國站）帳號與 API key、`qwen3.5-flash`、`text-embedding-v4`、`qwen3-rerank`；本機 Docker 的 `langgraph-postgres`（5433）與 `knowledge-postgres`（5434）。
- **費用**：上限 CNY 15，由 Master 的北京帳號支付。

## Goals

- 取得可發布、provenance 完整的 qwen3.5-flash kb-eval 與 chain-eval 結果。
- 以書面、版本化、可重算的門檻判定 flash 是否可作為預設模型。
- 為 1B-6、1B-7 提供有來源的數字。

## Non-Goals

- 不驗證新加坡 endpoint 的相容性或成本；這兩項由 `demo-predeploy-cost-and-packaging` 負責。
- 不修改 Prompt、Retrieval、Rerank、Chunking 或 Graph 結構。
- 不調查 chain 與 kb-eval 之間的 citation 差距（1B-4），也不處理 F-L1（1B-5）。
- 不公開 faithfulness，也不做 1B-3 人工檢查。
- 不重跑舊模型的基準。

## Risks

- 評測 endpoint（北京）與部署 endpoint（新加坡）不同。同名模型在不同 region 的版本或能力可能不同，本 Change 的 PASS 不代表新加坡也會 PASS。
- 北京端可能不支援某項能力。此時 probe 失敗，本 Change 停在 `INCOMPLETE`，由 Master 決定下一步。
- chain-eval 的 test split 只有 10 題，citation 不得退步的門檻對單題波動很敏感。報告必須列出樣本數與小樣本提醒。
- live 執行可能因代理或 provider 錯誤中斷（10/27 曾出現 `KB_PROVIDER_ERROR`）。未完成的 run 不得列為可發布，也不得進入門檻判定。

## Rollback

- 新增的評測結果與比較報告都是新目錄，可直接刪除，不影響既有 run。
- Python 套件的擴充是加法，既有 kb-eval／research-eval 的 parity 必須持續通過；回滾時移除新模組與指令即可。
- 若套用了 fallback，回滾方式是還原該用途的模型設定，再以既有 provenance 驗證。
