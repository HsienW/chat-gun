## ADDED Requirements

### Requirement: chain-eval 摘要重算 MUST 依指標定義版本

套件 MUST 讀取 chain-eval run 檔的指標定義版本，並依該版本重算摘要：缺少版本的 run MUST 以舊定義重算，`citationAccuracy` 以本輪 evidence 全集計算；新版本的 run MUST 以實際引用計算 `citationAccuracy`，並重算 `evidencePrecision`、商品命中率與商品倒數排名。指標定義 MUST 以 TS scorer 為唯一來源。未知的指標定義版本 MUST 以非零狀態結束，錯誤訊息 MUST 包含檔案路徑與欄位路徑。全部已錄 chain-eval run 的 parity 結果 MUST 保持不變。

#### Scenario: 既有 run 的 parity 不變

- **GIVEN** repo 中全部已錄、缺少指標定義版本的 chain-eval run
- **WHEN** 執行一致性檢查
- **THEN** 結果 MUST 與本變更前相同

#### Scenario: 新定義 run 一致

- **GIVEN** 一個以新定義產出的 chain-eval run
- **WHEN** 執行一致性檢查
- **THEN** 引用準確率、evidence precision、商品命中率與商品倒數排名 MUST 全部與 TS 摘要一致

#### Scenario: 未知定義版本

- **GIVEN** 一個 chain-eval run 的指標定義版本為未知值
- **WHEN** 讀取該 run
- **THEN** 套件 MUST 以非零狀態結束並指出欄位路徑

#### Scenario: 新定義 run 缺少逐輪實際引用

- **GIVEN** 一個新定義 run 的某輪缺少實際引用欄位
- **WHEN** 重算摘要
- **THEN** 該輪 MUST 不計入引用準確率，與 TS 的「無法以本定義計分」一致

---

### Requirement: 門檻判定 MUST 拒絕跨指標定義版本比較

門檻判定的基準 run 與候選 run 為 chain-eval 時，兩者的指標定義版本 MUST 相同（缺少版本視為舊定義）。版本不同時 MUST 以輸入錯誤結束，MUST NOT 產生 verdict，錯誤訊息 MUST 列出兩邊的版本。kb-eval 的判定行為 MUST 不變。

#### Scenario: 舊基準對新候選

- **GIVEN** 基準 chain-eval run 缺少指標定義版本，候選 run 為新定義
- **WHEN** 執行門檻判定
- **THEN** MUST 以輸入錯誤結束且不寫出 verdict

#### Scenario: 同版本

- **GIVEN** 基準與候選 chain-eval run 都是新定義
- **WHEN** 執行門檻判定
- **THEN** 判定 MUST 照常執行
