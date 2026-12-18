## ADDED Requirements

### Requirement: kb-eval 模型 MUST 接受混合檢索策略

kb-eval run 的版本化模型 MUST 接受 `vector_only`、`vector_rerank`、`bm25_only`、`hybrid` 與 `hybrid_rerank` 五種策略，並 MUST 接受新增的 provenance 欄位（tokenizer version、融合設定、lexical coverage 與降級次數）與新增階段（lexical 召回、融合）。舊 run 缺少新欄位時 MUST 通過驗證並呈現為未量測。未知策略 MUST 以 Runtime Validation 錯誤拒絕。摘要重算 MUST 與 TS 摘要一致。

#### Scenario: 讀取 hybrid run

- **GIVEN** 一個 `hybrid` kb-eval run
- **WHEN** 驗證並重算摘要
- **THEN** 驗證 MUST 通過，重算摘要 MUST 與 TS 摘要一致

#### Scenario: 未知策略

- **GIVEN** 一個策略為未定義值的 run
- **WHEN** 驗證
- **THEN** MUST 以非零狀態結束並指出欄位

#### Scenario: 舊 run

- **GIVEN** 新欄位加入前的 Baseline run
- **WHEN** 驗證
- **THEN** MUST 通過驗證，新欄位呈現為未量測

---

### Requirement: 跨策略配對比較 MUST 使用明確 mapping

兩側策略不同的 kb-eval 配對比較 MUST 由呼叫端提供明確的 baseline 策略與 candidate 策略對應，MUST NOT 由程式推測。同側 run 的執行身分 MUST 除檢索策略外相同；兩側的執行身分 MUST 只允許檢索策略與其衍生欄位（融合設定、tokenizer version、門檻版本與設定版本）不同，其他欄位不同時 MUST 以非零狀態結束並列出欄位。含 lexical 降級的 run MUST 被拒絕。中斷時 MUST NOT 留下不完整輸出。

#### Scenario: hybrid 對 vector_only

- **GIVEN** 3 個 `hybrid` run、3 個 `vector_only` Baseline run 與 mapping `vector_only → hybrid`
- **WHEN** 產生配對比較
- **THEN** 報告 MUST 標示兩側策略並列出配對差異區間

#### Scenario: 缺少 mapping

- **GIVEN** 兩側策略不同且未提供 mapping
- **WHEN** 產生配對比較
- **THEN** MUST 以非零狀態結束且不寫出報告

#### Scenario: 生成模型不同

- **GIVEN** 候選側生成模型與 Baseline 不同
- **WHEN** 產生配對比較
- **THEN** MUST 以非零狀態結束並列出生成模型欄位

#### Scenario: 含 lexical 降級的 run

- **GIVEN** 候選側有一個 run 含 `LEXICAL_INDEX_STALE`
- **WHEN** 產生配對比較
- **THEN** MUST 以非零狀態結束並指出該 run

#### Scenario: 中斷

- **GIVEN** 配對比較寫入途中收到中斷訊號
- **WHEN** 程序結束
- **THEN** 目標位置 MUST 沒有不完整的報告檔

---

### Requirement: kb-hybrid-gate-v1 判定 MUST 沿用最小樣本數與 CI 狀態機

門檻判定指令 MUST 能以 `kb-hybrid-gate-v1` 判定混合檢索比較。規則狀態優先序、`insufficient_sample` 不使整體 `FAIL`、整體 verdict 與結果欄位 MUST 與既有支援最小樣本數的門檻定義相同。定義 MAY 宣告提升方向規則：`ci` 模式下配對差異 95% 區間下界大於 0 為 `pass`、上界不大於 0 為 `fail`、其他為 `inconclusive`。`cross_lingual` 規則 MUST 只能是非劣性方向。判定 MUST 只讀取定義檔中的 `minN`、`minRuns`、容差與判定模式。gate 定義的凍結雜湊不符時 MUST 以輸入錯誤結束且不產生 verdict。

#### Scenario: 樣本足夠且提升

- **GIVEN** test 人工撰寫整體 Recall@5 n=15，每側 3 run，配對差異區間為 [0.05, 0.30]，規則為提升方向
- **WHEN** 執行判定
- **THEN** 該規則 MUST 為 `pass`

#### Scenario: run 數不足

- **GIVEN** 候選側只有 2 個完成的 run，`minRuns` 為 3
- **WHEN** 執行判定
- **THEN** 所有規則 MUST 為 `insufficient_sample`，整體 verdict MUST 為 `INCONCLUSIVE`

#### Scenario: cross_lingual 宣告提升方向

- **GIVEN** gate 定義中 `cross_lingual` 規則宣告提升方向
- **WHEN** 執行判定
- **THEN** MUST 以輸入錯誤結束並指出該規則

#### Scenario: gate 雜湊不符

- **GIVEN** gate 定義內容與凍結紀錄雜湊不同
- **WHEN** 執行判定
- **THEN** MUST 以輸入錯誤結束且不產生 verdict
