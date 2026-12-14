## ADDED Requirements

### Requirement: turn evidence MUST 記錄本輪實際引用

商品查詢與政策問答在寫入本輪 evidence 時，MUST 以 additive 欄位一併記錄本輪回答實際引用的 citation id：政策問答為 deterministic citation 驗證通過後的引用集合；商品查詢為本輪呈現的商品卡片 citation id，依呈現順序。此欄位 MUST 只供評測讀取，MUST NOT 改變回覆內容、事件、公開 API 或錯誤碼。既有的本輪 evidence 全集 MUST 不變。本輪沒有已驗證的回答時（拒答、檢索失敗、合成失敗、驗證失敗、逾時或取消），實際引用 MUST 為空集合。缺少此欄位的既有 checkpoint MUST 可以正常讀取與續跑。

#### Scenario: 政策回答通過驗證

- **GIVEN** 一輪政策問答的本輪 evidence 含 c1 與 c2，回答只引用 c1 且驗證通過
- **WHEN** 寫入本輪 evidence
- **THEN** 實際引用 MUST 為 c1
- **AND** evidence 全集 MUST 仍含 c1 與 c2

#### Scenario: 政策回答驗證失敗

- **GIVEN** 合成的回答引用不在本輪 evidence 中的 id
- **WHEN** 寫入本輪 evidence
- **THEN** 實際引用 MUST 為空集合
- **AND** 回覆 MUST 與既有驗證失敗行為相同

#### Scenario: 商品卡片

- **GIVEN** 一輪商品查詢依序呈現 c3、c1 兩張卡片
- **WHEN** 寫入本輪 evidence
- **THEN** 實際引用 MUST 依序為 c3、c1

#### Scenario: 合成逾時或取消

- **GIVEN** 一輪政策問答在合成時逾時或被取消
- **WHEN** 該輪結束
- **THEN** 實際引用 MUST 為空集合或不寫入，MUST NOT 含未驗證的引用
- **AND** 取消與錯誤的既有傳遞行為 MUST 不變

#### Scenario: 舊 checkpoint 續跑

- **GIVEN** 一個在此欄位存在前寫入的 checkpoint
- **WHEN** 讀取並續跑下一輪
- **THEN** 讀取 MUST 成功，舊輪的實際引用 MUST 讀為不存在
- **AND** 新一輪 MUST 正常寫入實際引用
