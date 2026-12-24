## ADDED Requirements

### Requirement: 評測 MUST 支援混合檢索策略並記錄 lexical provenance

知識庫評測 MUST 能在同一凍結資料集上執行 `bm25_only`、`hybrid` 與 `hybrid_rerank`，與既有 `vector_only`、`vector_rerank` 並列呈現。每個 run 的 provenance MUST 額外記錄 tokenizer version、融合設定（方法、k 值、各池大小）、lexical coverage 與 lexical 降級次數。既有結果缺少這些欄位時 MUST 呈現為未量測，MUST NOT 造成讀取失敗或被推測補值。未指定策略時的既有行為 MUST 不變。

#### Scenario: 執行 hybrid 評測

- **GIVEN** 凍結的 kb-eval-v2 與完整 lexical 索引
- **WHEN** 以 `hybrid` 執行評測
- **THEN** run 的 provenance MUST 含 tokenizer version、融合設定與 coverage 100%

#### Scenario: 讀取舊結果

- **GIVEN** 新欄位加入前產生的 Baseline run
- **WHEN** 讀取並產生報表
- **THEN** tokenizer version 與融合設定 MUST 顯示為未量測

#### Scenario: 不支援的策略名稱

- **GIVEN** 評測設定指定不存在的策略
- **WHEN** 啟動評測
- **THEN** MUST 在呼叫任何模型前以可辨識的錯誤結束

---

### Requirement: 含 lexical 降級的 run MUST NOT 發布為策略比較

任何案例出現 lexical 降級（`LEXICAL_UNAVAILABLE` 或 `LEXICAL_INDEX_STALE`）的 run MUST 標示為不可發布為策略比較，報表 MUST 列出降級次數與原因。`bm25_only` 的 typed error MUST 使該案例失敗、該 run 標示未完成。不得以成功子集或已降級案例計算策略提升。逾時與取消 MUST 依既有規則標示未完成。

#### Scenario: hybrid run 有一題索引過期

- **GIVEN** 一次 `hybrid` run 中有一題記錄 `LEXICAL_INDEX_STALE`
- **WHEN** 產生比較報表
- **THEN** 報表 MUST 標示該 run 不可發布為策略比較並列出原因

#### Scenario: bm25_only 案例失敗

- **GIVEN** 一次 `bm25_only` run 中有一題回傳 lexical typed error
- **WHEN** 判定該 run
- **THEN** 該 run MUST 標示未完成，MUST NOT 以成功子集發布

#### Scenario: 評測被取消

- **GIVEN** `hybrid_rerank` 評測進行中被取消
- **WHEN** 程序結束
- **THEN** 該 run MUST 標示未完成，MUST NOT 自動重試

---

### Requirement: bm25_only 門檻 MUST 只以 dev split 校準並以新版本發布

`bm25_only` 的證據門檻 MUST 只使用凍結資料集的 dev split 校準，校準方法 MUST 與既有門檻版本相同並記錄於門檻檔。結果 MUST 發布為新的門檻版本，新版本 MUST 原樣包含既有 vector 與 rerank 門檻條目。既有門檻版本 MUST NOT 被修改。`hybrid` 與 `hybrid_rerank` MUST NOT 重新校準。校準 MUST 在任何 test split 策略比較前完成。

#### Scenario: 校準只用 dev

- **GIVEN** 校準所需的 `bm25_only` dev run
- **WHEN** 產生新門檻版本
- **THEN** 門檻檔 MUST 記錄來源 split 為 dev 與來源 run
- **AND** MUST NOT 引用任何 test 結果

#### Scenario: 新版本保留既有條目

- **GIVEN** 新門檻版本
- **WHEN** 比對既有 vector 與 rerank 條目
- **THEN** 數值 MUST 與既有版本完全相同

#### Scenario: 校準 run 未完成

- **GIVEN** dev 校準 run 有案例因逾時未完成
- **WHEN** 嘗試校準
- **THEN** MUST NOT 產生門檻版本並回報原因

---

### Requirement: 混合檢索比較 MUST 只用凍結 kb-eval-v2 與既有 Baseline

混合檢索策略的比較 MUST 只使用已凍結的 kb-eval-v2 與其既有 Baseline 結果及重複執行基準。kb-eval-v2、其凍結紀錄、既有 Baseline 與重複執行基準 MUST NOT 被修改或重跑。提升判定 MUST 只來自同 split 的人工撰寫分層。由於語料為英文，`cross_lingual` 分層 MUST 只採非劣性規則，MUST NOT 作為提升依據。新題目 MUST 以新的資料集版本另行提出。

#### Scenario: 資料集雜湊不符

- **GIVEN** 候選 run 的資料集內容雜湊與 Baseline 不同
- **WHEN** 產生比較
- **THEN** MUST 拒絕比較並列出兩個雜湊

#### Scenario: cross_lingual 提升

- **GIVEN** `hybrid` 在 `cross_lingual` 人工分層的 Recall@5 高於 Baseline
- **WHEN** 產生判定
- **THEN** 該分層 MUST 只以非劣性呈現，MUST NOT 列為提升

#### Scenario: Baseline 不可重跑

- **GIVEN** 準備執行混合檢索比較
- **WHEN** 檢查待執行的 run
- **THEN** 只有新策略的 run MUST 被執行，Baseline 結果目錄 MUST 不變

---

### Requirement: kb-hybrid-gate-v1 MUST 在第一次 live run 前凍結

混合檢索比較的統計門檻 MUST 以版本化定義 `kb-hybrid-gate-v1` 提供，格式 MUST 與既有支援最小樣本數的門檻定義相容（每條規則帶 `minN`、`minRuns` 與判定模式）。Master 已於 2026-12-16 核准：每個人工撰寫題分層 `minN` 為 10、每側 `minRuns` 為 3、`cross_lingual` 非劣性容差為 max(1/n, 0.05)。容差 MUST 在凍結時以該分層實際樣本數算成具體數值寫入定義，判定程式 MUST NOT 計算或寫死容差。定義 MUST 在任何新策略 live run 開始前凍結並記錄內容雜湊；live run 啟動時 MUST 驗證凍結紀錄，驗證失敗時 MUST NOT 呼叫任何模型。凍結後的任何修改 MUST 發布新版本。

#### Scenario: 未凍結即啟動 live run

- **GIVEN** `kb-hybrid-gate-v1` 尚無凍結紀錄
- **WHEN** 啟動 `hybrid` live 評測
- **THEN** MUST 在呼叫模型前以可辨識的錯誤結束

#### Scenario: 凍結後被修改

- **GIVEN** 凍結後內容被修改的 gate 定義
- **WHEN** 啟動 live 評測或判定
- **THEN** MUST 以可與其他錯誤區分的失敗結束

#### Scenario: cross_lingual 容差

- **GIVEN** test `cross_lingual` 人工分層可回答題 n=5
- **WHEN** 凍結 gate 定義
- **THEN** 該規則容差 MUST 為 0.2

#### Scenario: 分層樣本不足

- **GIVEN** test `same_series` 人工分層 n=5，低於 `minN` 10
- **WHEN** 執行判定
- **THEN** 該規則 MUST 為 `insufficient_sample`，MUST NOT 使整體 verdict 為 `FAIL`

---

### Requirement: 評測 MUST 量測 lexical 召回與融合階段延遲

使用 lexical 的策略 MUST 逐題記錄 lexical 召回與融合兩個階段的延遲與狀態，狀態 MUST 區分已完成、失敗與未執行。新階段 MUST 為既有階段之外的新增項目，既有階段與整題總延遲的語意 MUST 不變。未使用 lexical 的策略 MUST 將這兩個階段標示為未執行，MUST NOT 記為 0。舊結果 MUST 將其呈現為未量測，MUST NOT 推算。

#### Scenario: hybrid 全部階段完成

- **GIVEN** 一題 `hybrid` 完成的案例
- **WHEN** 記錄結果
- **THEN** lexical 召回與融合階段 MUST 標示已完成並帶延遲

#### Scenario: vector_only 案例

- **GIVEN** 一題 `vector_only` 案例
- **WHEN** 記錄結果
- **THEN** lexical 召回與融合 MUST 標示未執行

#### Scenario: lexical 召回逾時

- **GIVEN** 一題 `bm25_only` 案例 lexical 召回逾時
- **WHEN** 記錄結果
- **THEN** lexical 召回 MUST 標示失敗，後續階段 MUST 標示未執行，該 run MUST 標示未完成
