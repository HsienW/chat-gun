## ADDED Requirements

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
