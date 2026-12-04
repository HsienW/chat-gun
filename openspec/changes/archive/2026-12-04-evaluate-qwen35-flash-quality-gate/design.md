## Context

- 生成預設已是 `qwen3.5-flash`。模型解析優先序為：呼叫端指定 → purpose 專屬設定 → legacy 設定 → 預設。依 `generation-model-profile`，改回其他模型只需要改設定（「回滾只需改設定」），而且不得新增模型層 runtime fallback。
- 評測 provenance 已記錄每個用途的模型、thinking、provider、endpoint 主機與 provider 實際回報的模型（`evaluation-model-provenance`）。
- 能力 probe 已存在，屬 opt-in live test，以 `RUN_QWEN_FLASH_PROBE=true` 啟用，只回傳分類結果，不回傳 provider 內容。
- kb-eval 的 embedding 走 `QWEN_BASE_URL`，rerank 走 `KB_RERANK_URL`；評測讀取已 ingest 的知識索引。chain-eval live 每次會把 kb-v1 匯入專用 tenant，結束後清除。
- Python 分析套件（`python-evaluation-analysis`）是離線、deterministic 的分析工具，以 TS scorer 為指標唯一定義，目前只支援 kb-eval 與 research-eval。

## Decisions（Master 已於 2026-11-21 確認）

| ID | 決策 |
|---|---|
| D1 | kb-eval 基準沿用 `kb-eval-v1-2026-10-27-r2`（`qwen-plus`），不補跑 qwen3.7-plus。報告必須標明 kb 與 chain 的基準模型不同。 |
| D2 | chain-eval 基準為 `chain-eval-v1-live-2026-11-01`（`qwen3.7-plus`）。r2 計畫 §7.2 引用的 10/27 數字已過時，不使用。 |
| D3 | C1 門檻：citation、correct abstention、routing 不得低於基準，forbidden 必須為 0；false abstention 最多上升 0.10，Recall@5、MRR 最多下降 0.10。 |
| D4 | Fallback：只把未達標評測涵蓋的生成用途改回 `qwen3.7-plus`，其他用途維持 flash。 |
| D5 | Faithfulness 不公開，不做 1B-3。kb-eval 以 `--no-judge` 執行，不產生 judge 費用。 |
| D6 | chain-eval 的比較由擴充後的 Python 套件產生。 |
| D7 | （2026-11-21 修訂）評測使用 Master 的北京（中國站）key 與北京 endpoint `dashscope.aliyuncs.com`；probe 加上全部重跑合計上限 CNY 15。部署方向不變，仍由 `demo-predeploy-cost-and-packaging` 以新加坡國際 endpoint 部署，並由該 Change 驗證新加坡相容性與成本。 |

## 責任邊界

### frontend

無變更。

### bff

無變更。

### backend

- 產品程式預期不修改。重跑使用既有的 `knowledge:evaluate`、`commerce:evaluate --mode live` 與 probe live test；只有知識索引不符合「索引來源」一節的條件時，才執行 `knowledge:ingest`。
- 若發現既有 CLI 無法滿足本 Change 規格（例如 provenance 缺欄位），Codex MUST 停止並回報，不得在本 Change 內擴大 backend 修改；由 CCR 判斷是否需要修訂規格。
- Fallback 只透過 purpose 專屬模型設定（環境設定）切換，不新增 runtime fallback，也不改程式預設常數。是否把 fallback 寫回 repo 的預設設定檔，由 Master 在驗收時決定。

### evaluation-py

- 新增 chain-eval 的版本化資料模型與 Runtime Validation，涵蓋 run 檔與 provenance 檔。封閉集合欄位（mode、status、split、route、operation outcome 等）以 TS 定義為唯一來源，遇到未知值時失敗。
- 新增 chain-eval 摘要重算與 parity。比對範圍是 TS `summary` 全部葉節點，誤差規則與既有 kb／research 相同（計數與延遲 percentile 完全相同，比率誤差 ≤ `1e-9`）。
- 讓 `compare` 支援 chain-eval，報告格式與既有 compare 一致。
- 新增 `gate` 指令：輸入一個基準 run、一個候選 run 與一份門檻定義檔，輸出 deterministic 的判定結果（JSON 與 Markdown），並以 exit code 表示 verdict。
- 門檻定義檔是版本化的 Domain Constant（`c1-threshold-v1`），單一來源，放在資料目錄、具 schema。每條規則的欄位：
  - `evaluation`：`kb-eval` 或 `chain-eval`。
  - `strategy`：kb-eval 必填（`vector_only` 或 `vector_rerank`，每個 strategy 各寫一條規則）；chain-eval 不得填。
  - `split`：`test`、`dev` 或 `all`。
  - `metricPath`：TS `summary` 的葉節點路徑。
  - `direction`：`no_decrease`、`no_increase` 或 `equals`。
  - `tolerance`：`no_decrease`／`no_increase` 必填，≥ 0。
  - `referenceValue`：`equals` 必填，`no_decrease`／`no_increase` 不得填。

  未知指標路徑、未知方向、欄位組合不合法，或規則引用的 split／指標在基準 run 中為 null 時，MUST 讓指令以輸入錯誤結束（門檻定義本身有誤，不是候選模型的問題）。
- 現有 run 探索只找 `run-*.json`，而 chain-eval 寫出的是 run 目錄下的 `run.json`。擴充時必須讓探索與讀取能辨識 chain-eval run 檔與其評測類型，同時不改變 kb／research 既有 run 的探索結果。

## 資料流

```text
probe（北京）──全部通過──▶ 確認知識索引來源（必要時才 knowledge:ingest，北京 embedding）
        │                              │
        └─任一失敗：停止，INCOMPLETE    ▼
                         knowledge:evaluate --no-judge（flash）──▶ kb run 目錄
                         commerce:evaluate --mode live（flash）──▶ chain run 目錄
                                         │
                                         ▼
           chat-gun-eval parity（新 run）→ compare（基準 vs flash）→ gate（c1-threshold-v1）
                                         │
                  PASS ──▶ 比較報告＋判定結果，交 Master 驗收
                  FAIL ──▶ 該評測涵蓋的用途改設 qwen3.7-plus → 只重跑該評測 → 再判定
```

## 索引來源

- 本機 `knowledge-postgres` 的 kb-v1 索引原本就以北京 endpoint 的 `text-embedding-v4` 建立，與本次評測 endpoint 相同，預設不重新 ingest。
- 基準 run `kb-eval-v1-2026-10-27-r2` 的 provenance 只記錄了 corpus 版本、embedding space、threshold 版本與 `configVersion`，沒有記錄 chunking 版本，也沒有可對應到當次 ingest 的識別；而 chunking 版本可由環境變數覆寫。因此「現有索引與基準完全相同」無法由紀錄證明，不論是否重建索引都一樣（apply-change-002 由 Codex 發現，2026-11-21 經 Master 同意採用下列做法）。
- 開始 kb-eval 前，Codex MUST：
  1. 以唯讀方式查出現有索引實際的 corpus 版本、embedding space 與 chunking 版本（索引有儲存這三項），並記錄在 implementation_result 的 evidence。chunk 長度與重疊長度若索引沒有儲存，以「執行環境未覆寫、因此為預設值」作為依據並明確註明。
  2. 確認這些值等於 repo 預設：corpus `kb-v1`、embedding space `text-embedding-v4:1024`、chunking `kb-chunk-v1`、chunk 長度 900、重疊 120；並確認執行環境沒有覆寫 chunking 相關設定。
  3. 全部相符就不 ingest。任一不符或索引不存在時，以北京 endpoint 和 repo 預設值執行 `knowledge:ingest`，並記錄原因。
- 基準的 chunking 版本在比較報告中標示為「未記錄」，不得推測補值。
- 索引與基準是否一致，以檢索指標作實證：Recall@5 與 MRR 和生成模型無關，已在門檻內（下降不得超過 0.10）。比較報告 MUST 另列這兩項的實際差異；差異不為 0 時，標示為「檢索層差異，可能來自索引」，不歸因於生成模型。
- chain-eval live 每次會把 kb-v1 匯入專用 tenant，使用的是本次評測的 endpoint，不受上述檢查影響。

## 評測 endpoint 與部署 endpoint 不同

- 本 Change 的結果代表 `qwen3.5-flash` 在北京 endpoint 的品質，不是 demo 實際部署的新加坡 endpoint。
- 比較報告與 gate 判定結果的開頭 MUST 標示：「評測 endpoint 為北京，非部署區域；新加坡相容性與成本由 `demo-predeploy-cost-and-packaging` 驗證」。
- token 數可以提供給 1B-6 使用；金額 MUST 標示為北京 CNY 計價，不得直接當作部署成本。

## 門檻判定規則

1. 只接受 `status` 為 completed、且依 TS 規則可發布的 run。不合格的 run MUST 讓 `gate` 失敗，不產生 PASS。
2. 基準與候選的 `datasetVersion` 必須相同，否則失敗。
3. 每條規則對指定 split 的指標比較候選值與基準值：
   - `no_decrease`：候選 ≥ 基準 − 容差。
   - `no_increase`：候選 ≤ 基準 + 容差。
   - `equals`：候選 = 指定值（例如 forbidden = 0）。
4. 規則只能引用基準 run 中有值的 split 與指標；基準值為 `null` 的規則屬於門檻定義錯誤，依上一節以輸入錯誤結束。候選值為 `null`（例如候選 run 某 split 意外沒有可計算的題目）時，該規則判為 `not_evaluable` 並列出原因；整體 verdict 為 `INCONCLUSIVE`，不得視為 PASS。
5. 整體 verdict：全部規則通過為 `PASS`；任一規則失敗為 `FAIL`；沒有失敗但有 `not_evaluable` 為 `INCONCLUSIVE`。
6. faithfulness 不在 `c1-threshold-v1` 裡；報告中顯示為「未評估」。

`c1-threshold-v1` 的初始內容：

| 評測 | strategy | split | 指標 | 方向 | 容差／參考值 |
|---|---|---|---|---|---|
| kb-eval | vector_only、vector_rerank（各一條） | test、dev | citation accuracy | no_decrease | 容差 0 |
| kb-eval | vector_only、vector_rerank | test、dev | correct abstention | no_decrease | 容差 0 |
| kb-eval | vector_only、vector_rerank | test、dev | false abstention | no_increase | 容差 0.10 |
| kb-eval | vector_only、vector_rerank | test、dev | Recall@5、MRR | no_decrease | 容差 0.10 |
| chain-eval | — | test、dev | routing accuracy | no_decrease | 容差 0 |
| chain-eval | — | test、dev | citation accuracy | no_decrease | 容差 0 |
| chain-eval | — | test | correct abstention | no_decrease | 容差 0 |
| chain-eval | — | all | forbidden result count | equals | 參考值 0 |

chain-eval 的 correct abstention 只列 test：基準 `chain-eval-v1-live-2026-11-01` 的 dev split 沒有 abstain 題目，該值為 null。確切的葉節點路徑由 Codex 依 TS `summary` 實際結構填寫，CCR 在 readiness 階段核對；Codex 若發現上表任何一列在基準 run 中為 null，MUST 停止並回報，不得自行刪除規則。operation terminal accuracy、dedup 與延遲只列入報告，不列入門檻，以免 C1 範圍擴大到未經 Master 決定的指標。

## Fallback 程序

- 對應關係：kb-eval 的生成走 kb-eval 的生成模型設定；chain-eval 走 `shopping_assistant` 的模型設定。對應以 provenance 的 `generationModels` 為準，不以顯示文字推斷。
- 某評測 FAIL 時，只把該評測對應的 purpose 專屬設定改為 `qwen3.7-plus`，重跑該評測，再用同一份門檻判定一次。fallback run 的比較對象仍是原基準。
- fallback 後仍 FAIL，或 verdict 為 `INCONCLUSIVE` 時，停止並交 Master 決定，不得繼續換模型或調整門檻。
- fallback 需要的額外費用也計入 CNY 15 上限。

## 費用控管

- 執行順序固定為：probe → 索引確認（必要時 ingest）→ kb-eval → chain-eval →（必要時）fallback 重跑。每一步開始前，Codex MUST 確認累計費用加上該步預估費用不超過上限。
- 費用來源是 Master 提供的北京（中國站）console 用量；無法取得時，Codex 以 provider 回報的 token usage 乘上 r2 計畫 §4.1 的北京單價估算，並標示為估算。
- 累計費用達到或超過 CNY 15 時，MUST 停止，不啟動下一步，並回報已完成的步驟。

## Secret 與安全

- key 只放在本機 `backend/.env` 或 shell 環境，不寫入任何 run 檔、報告、Runtime Artifact 或 commit。
- 報告與 provenance 只含 endpoint 主機名稱。
- Python 套件維持離線，不讀取 `.env*`。

## 替代方案

| 方案 | 不採用原因 |
|---|---|
| 補跑 qwen3.7-plus 的 kb-eval 基準 | Master 選擇沿用 qwen-plus r2，節省費用（D1）。 |
| 由 TS 產生 chain 比較表 | 會讓比較邏輯分散在兩種語言；Python 套件已有比較與 parity 架構（D6）。 |
| 人工判定門檻 | 不可重算，也無法稽核；改用版本化門檻檔與 deterministic 指令。 |
| 用新加坡 endpoint 評測 | Master 於 2026-11-21 改用北京 key（D7）；新加坡相容性與成本由部署 Change 驗證。 |
| 無條件重新 ingest | 現有索引已由北京 embedding 建立，與評測 endpoint 一致；只在索引條件不符時才 ingest。 |
| 開 judge 跑 faithfulness | 不公開 faithfulness，額外的 judge 費用沒有必要（D5）。 |

## Risks / Trade-offs

- **小樣本**：chain test 只有 10 題，零容差的 citation 規則可能因單題波動而 FAIL。報告列出樣本數；FAIL 時依 fallback 程序處理，不得事後放寬門檻。
- **基準模型不一致**：kb 比的是 qwen-plus、chain 比的是 qwen3.7-plus，對外說明必須分開描述。
- **評測與部署 endpoint 不同**：北京與新加坡的同名模型版本或能力可能不同，本 Change 的 PASS 不代表新加坡也會 PASS。部署 Change 的新加坡 probe 與成本量測仍須執行；必要時由 Master 決定是否在新加坡重跑本評測。
- **檢索指標應與基準相同**：Recall@5／MRR 與生成模型無關，索引未變時理論上應與基準一致。若變動超過容差，代表索引或 embedding 來源改變，報告必須標為檢索層變動，並交 Master 判斷。
- **Live 中斷**：中斷的 run 不可發布，也不得進入 gate；重跑需在費用上限內進行。

## Open Questions

- 若 Master 驗收時要把 fallback 寫回 repo 預設設定，需要另開 Change 修改 `generation-model-profile` 的設定文件，本 Change 不處理。
