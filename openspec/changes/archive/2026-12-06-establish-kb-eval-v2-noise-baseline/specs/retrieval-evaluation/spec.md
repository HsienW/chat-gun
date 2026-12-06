## ADDED Requirements

### Requirement: 評測輸出 MUST NOT 覆寫既有結果

檢索評測啟動時，MUST 在取得任何憑證、建立任何模型之前檢查輸出位置。輸出位置已含任何評測結果或 provenance 時，評測 MUST 以可與其他錯誤區分的失敗結束，且 MUST NOT 修改該位置的任何檔案。輸出位置不存在、為空，或只含人工抽查紀錄時，評測 MUST 照常執行，既有的人工抽查紀錄 MUST 繼續用於報表。未指定資料集時使用 `kb-eval-v1` 的既有行為 MUST 不變。

#### Scenario: 輸出位置已有結果

- **GIVEN** 輸出位置已含一份先前的評測結果
- **WHEN** 啟動評測
- **THEN** 評測 MUST 在呼叫任何模型前以可辨識的錯誤結束
- **AND** 既有結果的內容 MUST 不變

#### Scenario: 輸出位置只有人工抽查紀錄

- **GIVEN** 輸出位置只含人工抽查紀錄
- **WHEN** 啟動評測
- **THEN** 評測 MUST 照常執行，報表 MUST 使用該人工抽查紀錄

#### Scenario: 輸出位置不存在

- **GIVEN** 輸出位置不存在
- **WHEN** 啟動評測
- **THEN** 評測 MUST 建立該位置並照常執行

#### Scenario: 檢查前被取消

- **GIVEN** 操作者在輸出位置檢查完成前取消評測
- **WHEN** 程序結束
- **THEN** MUST NOT 呼叫任何模型，也 MUST NOT 寫入任何結果

---

### Requirement: 重複執行基準 MUST 由執行身分相同的完成 run 組成

建立重複執行基準時，每次執行 MUST 寫入各自獨立的版本化輸出位置。一組重複執行 MUST 只包含完成且可發布、且執行身分相同的 run。執行身分 MUST 包含：資料集版本與內容雜湊、查詢模式、語料版本、embedding 模型與 embedding space、rerank 模型、每個生成用途的設定模型與 provider 回報模型、thinking 設定、LLM provider 與 endpoint 主機、回答 prompt 版本、門檻版本、設定版本與檢索設定。執行身分 MUST NOT 包含日期、執行時間、run 識別與延遲。

未完成的執行 MUST 保留為失敗證據，MUST NOT 計入基準，也 MUST NOT 被刪除或覆寫。每組 MUST 最多允許一次替補執行；用完替補次數仍不足所需次數時，該基準 MUST 標示為未完成，MUST NOT 以較少次數發布。執行被取消時 MUST 視同未完成，MUST NOT 自動重試。

#### Scenario: N 次全部完成

- **GIVEN** N 次執行都完成、可發布，且執行身分相同
- **WHEN** 建立基準
- **THEN** 該基準 MUST 包含這 N 個 run，並記錄 N

#### Scenario: 一次執行因 provider 錯誤未完成

- **GIVEN** 第 2 次執行有一題因 provider 錯誤未完成
- **WHEN** 判定該次執行
- **THEN** 該次執行 MUST 標示為未完成並保留其輸出
- **AND** MAY 啟動一次替補執行，替補執行 MUST 寫入新的輸出位置

#### Scenario: 一次執行逾時

- **GIVEN** 某次執行有一題因逾時未完成
- **WHEN** 判定該次執行
- **THEN** 該次執行 MUST 標示為未完成，MUST NOT 以成功子集計入基準

#### Scenario: 替補次數用完

- **GIVEN** 已使用替補執行，完成的 run 仍少於 N
- **WHEN** 判定基準
- **THEN** 基準 MUST 標示為未完成，且 MUST 停止，不得再啟動任何執行

#### Scenario: 執行被取消

- **GIVEN** 操作者在某次執行進行中取消
- **WHEN** 該次執行結束
- **THEN** 該次執行 MUST 標示為未完成，MUST NOT 自動重試

#### Scenario: 執行身分不同

- **GIVEN** 某次執行的 provider 回報模型與其他次不同
- **WHEN** 建立基準
- **THEN** 該 run MUST NOT 計入同一組，並 MUST 列出不同的欄位

---

### Requirement: 重複執行 MUST 有費用上限與有界的嘗試次數

重複執行開始前，MUST 有 Master 核定的費用上限、重複次數與最多嘗試次數。有效上限 MUST 取核定上限與開始時帳號可用額度兩者中較小的值；以全部嘗試次數計算的預估費用超過有效上限時，MUST NOT 開始任何執行。總嘗試次數 MUST NOT 超過核定值。因額度不足而被 provider 拒絕的執行 MUST 視同未完成，MUST NOT 以加值後重跑延長嘗試次數。採無人值守模式時，執行期間 MAY 不回報費用，但結束時 MUST 記錄實際費用。不採無人值守模式時，每次執行開始前 MUST 確認累計費用加上該次預估費用不超過上限；達到或超過時 MUST 停止並回報已完成的執行與累計費用。費用來源 MUST 標示為 console 實際用量或估算。

#### Scenario: 無人值守且在上限內

- **GIVEN** Master 已核定上限、N 與最多嘗試次數，並選擇無人值守模式
- **WHEN** 依序執行
- **THEN** 執行次數 MUST NOT 超過核定的最多嘗試次數
- **AND** 結束時 MUST 記錄實際費用與費用來源

#### Scenario: 逐次確認時達到上限

- **GIVEN** 未採無人值守模式，累計費用加上下一次預估費用超過上限
- **WHEN** 準備下一次執行
- **THEN** MUST 停止，不啟動下一次，並回報累計費用與已完成的執行

#### Scenario: 預估費用超過有效上限

- **GIVEN** 開始時帳號可用額度低於核定上限，且以全部嘗試次數計算的預估費用超過該額度
- **WHEN** 準備開始第一次執行
- **THEN** MUST NOT 啟動任何執行，並回報預估費用、有效上限與估算方式

#### Scenario: 執行中額度不足

- **GIVEN** 無人值守模式下，某次執行因帳號額度不足被 provider 拒絕
- **WHEN** 判定該次執行
- **THEN** 該次執行 MUST 標示為未完成並保留其輸出
- **AND** MUST NOT 自動重試，也 MUST NOT 超過核定的最多嘗試次數

#### Scenario: 無法取得 console 用量

- **GIVEN** 無法取得 console 實際用量
- **WHEN** 記錄費用
- **THEN** MUST 以估算記錄，並標示為估算與估算方式
