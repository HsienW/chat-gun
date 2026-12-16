## MODIFIED Requirements

### Requirement: 新加坡國際 endpoint 相容性以手動 live probe 驗證

Backend MUST 提供預設跳過、需明確旗標才執行的 live probe，對設定的 endpoint 與預設生成模型驗證：純文字回應、JSON object 結構化輸出（通過 Runtime Validation）、Tool Calling、影像輸入，以及關閉 thinking 時沒有 reasoning token。probe 結果 MUST 寫入 evidence，包含 endpoint 主機、模型、日期與每項結果。probe 輸出 MUST NOT 包含 API Key、Authorization header 或模型回應全文。probe 未執行時，對應相容性 MUST 標示為未驗證。

影像輸入項目 MUST 使用內嵌的合成圖片，寬與高 MUST 各至少 64 像素，MUST NOT 含個人資訊，MUST NOT 引用外部圖片網址。

某項請求回傳非成功 HTTP 狀態時，該項結果除穩定錯誤分類外，MUST 另外保存 provider 回傳的錯誤碼。只有符合短代碼格式（僅英數字、底線、點、連字號，長度 1 至 64）的值可被保存；不符格式、缺少錯誤碼、回應本文不是 JSON 或超過讀取上限時，MUST 省略該欄位，且穩定錯誤分類 MUST 照常記錄。provider 錯誤訊息、回應本文與 header MUST NOT 寫入 evidence。既有 HTTP 狀態對穩定錯誤分類的對應 MUST 保持不變。

#### Scenario: 預設不執行
- **GIVEN** probe 旗標未設定
- **WHEN** 執行 backend 測試
- **THEN** probe MUST 被跳過且不發出任何網路請求

#### Scenario: 執行成功
- **GIVEN** probe 旗標開啟，且已設定新加坡 endpoint 與該區域的 API Key
- **WHEN** 執行 probe
- **THEN** evidence MUST 逐項記錄 text、json_object、tool_calling、vision、thinking_off 的結果

#### Scenario: 影像輸入使用合規測試圖
- **GIVEN** probe 旗標開啟
- **WHEN** probe 送出影像輸入請求
- **THEN** 請求中的圖片 MUST 是內嵌的有效 PNG，寬與高各至少 64 像素
- **AND** 請求 MUST NOT 引用任何外部圖片網址

#### Scenario: 單項失敗或逾時
- **GIVEN** probe 執行時某一項回傳 provider 錯誤或逾時
- **WHEN** probe 完成
- **THEN** 該項 MUST 記錄為失敗並附穩定錯誤分類（provider_error、timeout、schema_invalid、unsupported）
- **AND** 其他項目 MUST 繼續執行並各自記錄

#### Scenario: 失敗項目保存 provider 錯誤碼
- **GIVEN** probe 某一項收到非成功 HTTP 狀態，回應本文為 JSON 且含符合短代碼格式的 provider 錯誤碼
- **WHEN** probe 完成
- **THEN** 該項 MUST 同時記錄穩定錯誤分類與該 provider 錯誤碼
- **AND** evidence MUST NOT 包含 provider 錯誤訊息或回應本文

#### Scenario: provider 錯誤碼不可用時省略
- **GIVEN** probe 某一項收到非成功 HTTP 狀態，回應本文不是 JSON、缺少錯誤碼、錯誤碼不符短代碼格式，或本文超過讀取上限
- **WHEN** probe 完成
- **THEN** 該項 MUST 只記錄穩定錯誤分類，不含 provider 錯誤碼欄位
- **AND** 其他項目 MUST 繼續執行

#### Scenario: 缺少憑證
- **GIVEN** probe 旗標開啟但未設定 API Key
- **WHEN** 執行 probe
- **THEN** probe MUST 在發出請求前失敗，並記錄為未執行

#### Scenario: probe 被取消
- **GIVEN** probe 進行中
- **WHEN** 操作者中止
- **THEN** 已完成的項目 MUST 保留結果，未完成的項目 MUST 記錄為未執行
