# generation-model-quality-gate Specification

## Purpose
TBD - created by archiving change evaluate-qwen35-flash-quality-gate. Update Purpose after archive.
## Requirements
### Requirement: live 重跑前必須通過評測 endpoint 的能力 probe

正式重跑任何品質評測之前，MUST 先以候選模型和本次重跑使用的同一個評測 endpoint（本次為北京主機）執行能力 probe。text、json_object、tool_calling、vision、thinking_off 全部通過後才能進入下一步。任一能力為 failed 或 not_executed 時，MUST 停止，不得啟動 ingest 或評測，也不得改用其他 endpoint 代替。probe 紀錄 MUST 只含能力分類、錯誤碼與 endpoint 主機名稱，MUST NOT 含 provider 回應內容、header、API Key 或完整 URL。

#### Scenario: 全部能力通過

- **GIVEN** endpoint 為北京主機、模型為 `qwen3.5-flash`、probe 已啟用
- **WHEN** 執行 probe
- **THEN** 五項能力皆為 passed
- **AND** 流程可以進入索引確認與評測

#### Scenario: 某項能力失敗

- **GIVEN** 評測 endpoint 對 tool_calling 回傳 provider 錯誤
- **WHEN** 執行 probe
- **THEN** tool_calling 記錄為 failed 與錯誤碼
- **AND** 流程 MUST 停止，不啟動 ingest 或評測

#### Scenario: probe 逾時

- **GIVEN** 某項能力在逾時內沒有回應
- **WHEN** 執行 probe
- **THEN** 該能力記錄為 failed，錯誤碼為 timeout
- **AND** 流程 MUST 停止

#### Scenario: probe 被取消

- **GIVEN** 操作者在 probe 進行中取消
- **WHEN** probe 結束
- **THEN** 尚未執行的能力記錄為 not_executed，錯誤碼為 cancelled
- **AND** 流程 MUST 停止，不得視為通過

#### Scenario: 缺少憑證

- **GIVEN** 未提供 API Key
- **WHEN** 執行 probe
- **THEN** 全部能力為 not_executed，錯誤碼為 missing_credentials，且不送出任何請求

### Requirement: 候選 run 的 endpoint 與索引來源一致

kb-eval 候選 run 使用的知識索引 MUST 由與評測相同的 endpoint 建立。評測前 MUST 記錄索引實際的 corpus 版本、embedding space 與 chunking 設定，並確認它們與基準 run 已記錄的值相同；基準未記錄的欄位，MUST 確認等於系統預設值，並在報告中把基準的該欄位標示為「未記錄」，不得推測補值。不符或索引不存在時，MUST 先以評測 endpoint 和預設值重新建立索引再評測。比較報告 MUST 列出與生成模型無關的檢索指標差異，差異不為 0 時標示為檢索層差異。候選 run 的 provenance MUST 顯示 endpoint 主機為本次核定的評測主機（北京主機）、每個生成用途的模型為候選模型、thinking 為關閉。provenance 不符合任一條件時，該 run MUST NOT 進入門檻判定。

#### Scenario: provenance 符合

- **GIVEN** 既有索引由北京 endpoint 建立且版本與基準相同，評測也以北京 endpoint 執行
- **WHEN** 讀取候選 run 的 provenance
- **THEN** endpoint 主機為北京主機，生成模型為 `qwen3.5-flash`，thinking 為 `false`
- **AND** 該 run 可以進入門檻判定

#### Scenario: 索引版本不符

- **GIVEN** 本機索引的 embedding space 與基準 run 不同
- **WHEN** 準備執行 kb-eval
- **THEN** MUST 先以評測 endpoint 重新建立索引，並記錄原因後才評測

#### Scenario: 基準未記錄 chunking 版本

- **GIVEN** 基準 run 的 provenance 沒有 chunking 版本，而現有索引的 chunking 設定等於系統預設值
- **WHEN** 準備執行 kb-eval
- **THEN** 不重建索引，並記錄索引實際的 chunking 設定
- **AND** 比較報告把基準的 chunking 版本標示為「未記錄」

#### Scenario: 檢索指標有差異

- **GIVEN** 候選 run 的 Recall@5 與基準不同，但仍在門檻容差內
- **WHEN** 產生比較報告
- **THEN** 報告列出實際差異，並標示為檢索層差異，不歸因於生成模型

#### Scenario: endpoint 不一致

- **GIVEN** 候選 run 的 endpoint 主機不是本次核定的評測主機
- **WHEN** 準備門檻判定
- **THEN** 該 run MUST 被拒絕，並指出 endpoint 不符

#### Scenario: provider 回報的模型與設定不同

- **GIVEN** provenance 的設定模型為 `qwen3.5-flash`，但 provider 回報的模型不同
- **WHEN** 準備門檻判定
- **THEN** 判定結果 MUST 同時列出設定模型與回報模型，並標示不一致，交 Master 判斷，不得自動視為通過

### Requirement: 只有完成且可發布的 run 能進入門檻判定

門檻判定的基準 run 與候選 run 都 MUST 是狀態為完成、且依該評測既有規則可發布的 run。兩者的資料集版本 MUST 相同。任一條件不符時，判定 MUST 失敗並說明原因，MUST NOT 產生 PASS。

#### Scenario: 候選 run 中途失敗

- **GIVEN** 候選 run 有案例因 provider 錯誤中止，run 狀態為 incomplete
- **WHEN** 執行門檻判定
- **THEN** 判定 MUST 失敗，指出 run 不可發布，不產生 PASS

#### Scenario: 資料集版本不同

- **GIVEN** 基準與候選的資料集版本不同
- **WHEN** 執行門檻判定
- **THEN** 判定 MUST 失敗並列出兩個版本

#### Scenario: 評測被取消

- **GIVEN** 評測執行中被操作者取消
- **WHEN** 評測依既有語意結束
- **THEN** 該 run MUST NOT 標示為可發布，也 MUST NOT 進入門檻判定

### Requirement: 以版本化門檻定義做 deterministic 判定

品質門檻 MUST 以具版本號的單一來源定義。每條規則包含：評測類型、檢索策略（kb-eval 必填且每個策略各一條規則；chain-eval 不填）、split、指標、方向（不得下降、不得上升、必須等於），以及「不得下降／不得上升」時的容差或「必須等於」時的參考值。初始版本 `c1-threshold-v1` MUST 包含：citation accuracy、correct abstention 與 routing accuracy 不得下降（容差 0）；false abstention 不得上升超過 0.10；Recall@5 與 MRR 不得下降超過 0.10；chain-eval 的 forbidden result 次數 MUST 等於參考值 0。規則 MUST 只引用基準 run 中有值的 split 與指標。門檻定義引用未知指標、未知方向、欄位組合不合法，或引用基準值為 null 的指標時，MUST 以輸入錯誤失敗，不產生 verdict。相同輸入 MUST 產生相同的判定結果。判定結果 MUST 列出每條規則的基準值、候選值、差異、容差、樣本數與通過與否，以及整體 verdict。

#### Scenario: 全部規則通過

- **GIVEN** 候選 run 的每個門檻指標都在容差內
- **WHEN** 執行門檻判定
- **THEN** 整體 verdict 為 `PASS`

#### Scenario: citation 下降

- **GIVEN** chain-eval test split 的候選 citation accuracy 低於基準
- **WHEN** 執行門檻判定
- **THEN** 該規則為失敗，整體 verdict 為 `FAIL`

#### Scenario: 容差內的退步

- **GIVEN** kb-eval 候選的 false abstention 比基準高 0.05
- **WHEN** 執行門檻判定
- **THEN** 該規則通過

#### Scenario: 候選指標無法計算

- **GIVEN** 基準 run 的某指標有值，但候選 run 的同一指標為 null
- **WHEN** 執行門檻判定
- **THEN** 該規則為 `not_evaluable` 並列出原因
- **AND** 沒有其他失敗時，整體 verdict 為 `INCONCLUSIVE`，不得視為 `PASS`

#### Scenario: 規則引用基準為 null 的指標

- **GIVEN** 門檻定義對 chain-eval dev split 的 correct abstention 設規則，而基準 run 的 dev split 沒有 abstain 題目、該值為 null
- **WHEN** 執行門檻判定
- **THEN** 判定 MUST 以輸入錯誤失敗並指出該規則，不產生 verdict

#### Scenario: kb-eval 依策略分別判定

- **GIVEN** kb-eval 基準與候選各有 vector_only 與 vector_rerank 兩個策略的結果
- **WHEN** 執行門檻判定
- **THEN** 每個策略各自套用自己的規則，判定結果分策略列出

#### Scenario: 未知指標

- **GIVEN** 門檻定義引用一個 run 摘要中不存在的指標
- **WHEN** 執行門檻判定
- **THEN** 判定 MUST 失敗並指出該指標，不產生 verdict

#### Scenario: faithfulness 未評估

- **GIVEN** 候選 run 未執行 faithfulness judge
- **WHEN** 產生判定結果與比較報告
- **THEN** faithfulness 顯示為「未評估」，不列入門檻，也不影響 verdict

### Requirement: 不達標時只對該評測涵蓋的用途回退

某評測類型的 verdict 為 `FAIL` 時，MUST 只把該評測涵蓋的生成用途改為 `qwen3.7-plus`，其他用途維持候選模型。回退 MUST 只透過既有的 purpose 專屬模型設定完成，MUST NOT 新增 runtime 模型 fallback、修改 Prompt 或 Retrieval。回退後 MUST 重跑該評測，並以同一份門檻定義、相對於原基準再判定一次。回退後仍為 `FAIL` 或 `INCONCLUSIVE` 時 MUST 停止並交 Master 決定，MUST NOT 再換其他模型或調整門檻。

#### Scenario: chain-eval 不達標

- **GIVEN** chain-eval 的 verdict 為 `FAIL`，kb-eval 為 `PASS`
- **WHEN** 套用回退
- **THEN** 只有 Gun Shop 的生成用途改為 `qwen3.7-plus`
- **AND** kb-eval 涵蓋的用途維持 `qwen3.5-flash`
- **AND** 重跑 chain-eval 後，provenance 顯示 Gun Shop 的模型為 `qwen3.7-plus`

#### Scenario: 回退後仍不達標

- **GIVEN** 回退後重跑的 chain-eval 仍為 `FAIL`
- **WHEN** 判定完成
- **THEN** 流程 MUST 停止並交 Master 決定，不得再調整模型或門檻

#### Scenario: 全部達標

- **GIVEN** 兩個評測的 verdict 都是 `PASS`
- **WHEN** 判定完成
- **THEN** 不套用任何回退，所有用途維持 `qwen3.5-flash`

### Requirement: live 重跑有費用上限

probe、ingest、評測與回退重跑合計的模型費用 MUST NOT 超過 Master 核定的上限（本次為 CNY 15）。每一步開始前 MUST 確認累計費用加上該步預估費用不超過上限；達到或超過時 MUST 停止，不啟動下一步，並回報已完成的步驟與累計費用。費用來源 MUST 標示為 console 實際用量或依 token usage 的估算。

#### Scenario: 費用在上限內

- **GIVEN** 累計費用加上下一步預估費用低於 CNY 15
- **WHEN** 準備下一步
- **THEN** 可以執行下一步

#### Scenario: 達到上限

- **GIVEN** 累計費用加上下一步預估費用超過 CNY 15
- **WHEN** 準備下一步
- **THEN** MUST 停止，不啟動下一步，並回報累計費用與已完成步驟

#### Scenario: 無法取得 console 用量

- **GIVEN** 無法取得 console 的實際用量
- **WHEN** 記錄費用
- **THEN** MUST 以 token usage 與官方單價估算，並標示為估算

### Requirement: 比較報告分開描述不同基準

比較報告 MUST 分別呈現 kb-eval（基準為 `qwen-plus`）與 chain-eval（基準為 `qwen3.7-plus`）的比較，並在報告開頭標明兩者基準模型不同。評測 endpoint 與部署 endpoint 不同時，報告與判定結果開頭 MUST 標明評測 endpoint 不是部署區域，且費用 MUST 標示計價幣別與 endpoint，不得當作部署成本。報告 MUST 包含 provenance 對照、各指標數值與差異、樣本數、小樣本提醒與門檻判定結果。報告 MUST NOT 包含逐題問題、回答、證據全文、API Key 或完整 endpoint URL。

#### Scenario: 產生比較報告

- **GIVEN** 兩個評測的基準與候選 run 都可發布
- **WHEN** 產生比較報告
- **THEN** 報告分兩節列出 kb-eval 與 chain-eval，各自標明基準模型
- **AND** 列出每個指標的樣本數與小樣本提醒

#### Scenario: 評測 endpoint 不是部署區域

- **GIVEN** 評測使用北京 endpoint，而部署使用新加坡 endpoint
- **WHEN** 產生比較報告與判定結果
- **THEN** 兩者開頭都標明評測 endpoint 為北京、非部署區域
- **AND** 費用以 CNY 標示並註明為北京計價

#### Scenario: 報告不含敏感內容

- **WHEN** 檢查比較報告內容
- **THEN** 報告不含逐題回答全文、API Key 或完整 URL

### Requirement: 門檻定義 MUST 支援最小樣本數與非劣性判定

版本化門檻定義 MUST 新增版本 `c1-threshold-v2`，`c1-threshold-v1` 的內容與判定語意 MUST 不變。v2 的每條規則 MUST 帶正整數最小樣本數 `minN`，MAY 帶每側最少 run 數 `minRuns`（預設 1）與判定模式 `decision`（`point` 為預設、`ci` 為非劣性）。v1 定義出現這三個欄位，或 v2 規則缺少 `minN`，或「必須等於」規則使用 `decision: ci` 時，MUST 以輸入錯誤結束且不產生 verdict。

規則狀態 MUST 依下列優先序判定：候選指標為 null 時為 `not_evaluable`；任一側有效樣本數小於 `minN`，或任一側 run 數小於 `minRuns` 時為 `insufficient_sample`；否則依判定模式判定。`point` 模式 MUST 與 v1 相同。`ci` 模式下，「不得下降」規則在配對差異 95% 區間下界不小於負容差時為 `pass`、上界小於負容差時為 `fail`、其他為 `inconclusive`；「不得上升」規則在上界不大於容差時為 `pass`、下界大於容差時為 `fail`、其他為 `inconclusive`。區間被標示為不穩定時，`ci` 規則 MUST 為 `inconclusive`。

`insufficient_sample` MUST NOT 使規則或整體 verdict 成為 `FAIL`，且 MUST 仍輸出兩側點估計、區間與有效樣本數。整體 verdict：任一規則 `fail` 為 `FAIL`；否則任一規則為 `insufficient_sample`、`inconclusive` 或 `not_evaluable` 為 `INCONCLUSIVE`；否則為 `PASS`。判定結果 MUST 列出每條規則的狀態、兩側點估計與區間、差異與差異區間、容差、`minN`、有效樣本數、run 數，並列出規則總數以揭露多重比較。`minN`、容差與採用 `ci` 的規則 MUST 只由門檻定義檔提供，MUST NOT 寫在判定程式中。

#### Scenario: 樣本不足的 slice 不判 FAIL

- **GIVEN** v2 規則 kb-eval dev citation accuracy `minN` 為 30，該 slice 有效樣本數為 4，候選點估計低於基準
- **WHEN** 執行門檻判定
- **THEN** 該規則為 `insufficient_sample`，並列出點估計、區間與 n = 4
- **AND** 沒有其他 `fail` 時整體 verdict 為 `INCONCLUSIVE`，不是 `FAIL`

#### Scenario: 非劣性通過

- **GIVEN** `ci` 模式「不得下降」規則、容差 0.05，有效樣本數 180，配對差異區間為 [−0.03, 0.02]
- **WHEN** 執行門檻判定
- **THEN** 該規則為 `pass`

#### Scenario: 明確退步

- **GIVEN** `ci` 模式「不得下降」規則、容差 0.05，配對差異區間為 [−0.15, −0.07]
- **WHEN** 執行門檻判定
- **THEN** 該規則為 `fail`，整體 verdict 為 `FAIL`

#### Scenario: 區間跨越容差邊界

- **GIVEN** `ci` 模式「不得下降」規則、容差 0.05，配對差異區間為 [−0.09, 0.01]
- **WHEN** 執行門檻判定
- **THEN** 該規則為 `inconclusive`，沒有其他 `fail` 時整體 verdict 為 `INCONCLUSIVE`

#### Scenario: run 數不足

- **GIVEN** v2 規則 `minRuns` 為 3，候選側只有 1 個 run
- **WHEN** 執行門檻判定
- **THEN** 該規則為 `insufficient_sample`

#### Scenario: v1 定義帶 v2 欄位

- **GIVEN** 版本為 `c1-threshold-v1` 的定義中某規則帶 `minN`
- **WHEN** 執行門檻判定
- **THEN** 以輸入錯誤結束並指出該規則

#### Scenario: v2 規則缺 minN

- **GIVEN** 版本為 `c1-threshold-v2` 的定義中某規則沒有 `minN`
- **WHEN** 執行門檻判定
- **THEN** 以輸入錯誤結束並指出該規則

#### Scenario: 必須等於規則使用 ci

- **GIVEN** forbidden result 次數「必須等於 0」的規則宣告 `decision: ci`
- **WHEN** 執行門檻判定
- **THEN** 以輸入錯誤結束並指出該規則

#### Scenario: 候選指標無法計算優先於樣本不足

- **GIVEN** 候選 run 的某指標為 null，且該 slice 樣本數也小於 `minN`
- **WHEN** 執行門檻判定
- **THEN** 該規則為 `not_evaluable`

