## ADDED Requirements

### Requirement: 深度研究生成步驟 MUST 只使用 research 用途設定的模型
深度研究所有 research 用途的模型呼叫（研究規劃、澄清、天氣修復與重試、最終回答）MUST 只由 research 用途設定解析（research 專屬設定 → chat 設定 → legacy 設定 → 預設生成模型），MUST 忽略 run input 與 checkpoint 中的 `reasoning_model`。Backend MUST 保留該 State 欄位以相容舊 client 與既有 checkpoint，MUST NOT 因該欄位存在而拒絕 run。Backend MUST NOT 依模型名稱改變行為，MUST NOT 為此新增模型對照表。本 Requirement 只改變模型解析來源；這些步驟在失敗、逾時與取消時的既有錯誤處理與降級行為 MUST 維持本 Change 前的樣子，本 Change MUST NOT 新增或移除錯誤分類分支。

#### Scenario: 未設定時使用預設生成模型
- **GIVEN** research 專屬、chat 與 legacy 設定都未設定
- **WHEN** 深度研究執行研究規劃與最終回答
- **THEN** 兩者的請求模型 MUST 為預設生成模型 `qwen3.5-flash`

#### Scenario: research 專屬設定優先
- **GIVEN** research 專屬設定為 `qwen-max`
- **AND** chat 設定為 `qwen-turbo`
- **WHEN** 深度研究執行研究規劃
- **THEN** 請求模型 MUST 為 `qwen-max`

#### Scenario: client 送入的模型被忽略
- **GIVEN** run input 的 `reasoning_model` 為任意非空字串
- **WHEN** 深度研究執行任一 research 用途呼叫
- **THEN** 請求模型 MUST 等於 research 用途設定的解析結果
- **AND** run MUST NOT 因該欄位而失敗

#### Scenario: 舊 checkpoint 的值被忽略
- **GIVEN** thread 的 checkpoint 中 `reasoning_model` 為 `qwen-plus`
- **WHEN** 同一 thread 送出新一輪且未帶該欄位
- **THEN** 請求模型 MUST 等於 research 用途設定的解析結果

#### Scenario: 研究規劃結構化輸出失敗語意不變
- **GIVEN** research 用途模型回傳不符 Schema 的研究規劃
- **WHEN** 深度研究處理該回應
- **THEN** Backend MUST 沿用既有結構化錯誤與修復流程
- **AND** 修復或重試 MUST NOT 改用 `reasoning_model` 或其他模型

#### Scenario: 呼叫失敗時的降級路徑維持既有行為
- **GIVEN** run input 的 `reasoning_model` 為 `qwen-plus`
- **AND** research 用途呼叫在研究規劃或最終回答步驟失敗
- **WHEN** 深度研究處理該失敗
- **THEN** 該步驟的結果 MUST 與本 Change 前相同設定下的既有降級結果相同
- **AND** 降級路徑中若再次呼叫模型，請求模型 MUST 等於 research 用途設定的解析結果

#### Scenario: 逾時與取消處理不因本 Change 改變
- **GIVEN** research 用途呼叫逾時，或 run 在該呼叫進行中被取消
- **WHEN** 深度研究處理該呼叫
- **THEN** 錯誤碼、降級結果與 run 的 Terminal State MUST 與本 Change 前相同
- **AND** 本 Change MUST NOT 為逾時或取消新增錯誤分類分支
