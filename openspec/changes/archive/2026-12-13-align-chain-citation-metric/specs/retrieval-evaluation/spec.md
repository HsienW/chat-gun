## ADDED Requirements

### Requirement: 鏈路評測的引用準確率 MUST 以實際引用計算

鏈路評測的引用準確率 MUST 與知識庫評測採用同一定義：只以本輪回答實際引用的 citation id 為分子與分母的來源；每個被引用的 id 能對應到本輪 evidence 且屬於該輪的相關來源時計為正確，無法對應本輪 evidence 的引用 MUST 計為錯誤。本輪 evidence 全集 MUST 只用來判斷引用是否可解析，MUST NOT 作為被計分的引用集合。引用準確率 MUST 只對預期為政策問答且已回答的可回答輪計算。可回答輪的回答正確性 MUST 依實際引用中是否至少有一個屬於相關來源判定。某輪缺少實際引用的紀錄時，該輪 MUST 標記為無法以本定義計分，MUST NOT 計為 0，也 MUST NOT 退回以 evidence 全集計算。

#### Scenario: 只引用相關來源

- **GIVEN** 一輪政策問答的本輪 evidence 含相關來源 A 與無關來源 B，回答只引用 A
- **WHEN** 計算該輪引用準確率
- **THEN** 引用準確率 MUST 為 1
- **AND** 該輪回答 MUST 判定為正確

#### Scenario: 引用無關來源

- **GIVEN** 一輪政策問答的回答引用 A 與 B，只有 A 屬於相關來源
- **WHEN** 計算該輪引用準確率
- **THEN** 引用準確率 MUST 為 0.5

#### Scenario: 引用不在本輪 evidence

- **GIVEN** 回答引用的 id 不在本輪 evidence 中
- **WHEN** 計算該輪引用準確率
- **THEN** 該引用 MUST 計為錯誤

#### Scenario: 舊 checkpoint 沒有實際引用

- **GIVEN** 某輪狀態來自缺少實際引用欄位的舊 checkpoint
- **WHEN** 計分
- **THEN** 該輪 MUST 標記為無法以本定義計分
- **AND** 摘要 MUST NOT 把該輪計為 0

#### Scenario: 回答未完成

- **GIVEN** 一輪政策問答因檢索失敗、合成失敗、逾時或取消而沒有已回答狀態
- **WHEN** 計分
- **THEN** 該輪 MUST NOT 產生引用準確率
- **AND** 該輪 MUST 依既有規則計為回答失敗

---

### Requirement: 鏈路評測 MUST 以檢索指標衡量商品回答

預期為商品查詢且已回答的可回答輪 MUST NOT 計入引用準確率。評測 MUST 對這些輪計算兩個指標：商品命中率（相關來源是否出現在本輪呈現的商品卡片中）與商品倒數排名（依呈現順序，第一張相關卡片排名的倒數，沒有相關卡片時為 0）。摘要 MUST 分別列出兩者與計算輪數。商品回答的正確性 MUST 依相關來源是否出現在呈現卡片中判定。

#### Scenario: 相關商品排第二

- **GIVEN** 一輪商品查詢呈現三張卡片，相關來源在第二張
- **WHEN** 計分
- **THEN** 該輪商品命中 MUST 為真，倒數排名 MUST 為 0.5
- **AND** 該輪 MUST NOT 計入引用準確率

#### Scenario: 沒有相關商品

- **GIVEN** 一輪商品查詢呈現的卡片都不屬於相關來源
- **WHEN** 計分
- **THEN** 該輪商品命中 MUST 為假，倒數排名 MUST 為 0
- **AND** 該輪回答 MUST 判定為不正確

#### Scenario: 商品查詢失敗

- **GIVEN** 一輪商品查詢因檢索失敗、逾時或取消而沒有呈現卡片
- **WHEN** 計分
- **THEN** 該輪 MUST NOT 產生商品命中率與倒數排名
- **AND** 該輪 MUST 依既有規則計為回答失敗

---

### Requirement: evidence precision MUST 是具名的診斷指標

鏈路評測 MUST 以 evidence precision 的名稱保留舊計算方式（本輪 evidence 全集中屬於相關來源的比例），只作為診斷指標。evidence precision MUST NOT 以引用準確率的名稱呈現，MUST NOT 影響任何輪或案例的通過與否。

#### Scenario: 報表同時呈現兩者

- **GIVEN** 一輪政策問答的 evidence 含兩個來源，回答只引用相關的一個
- **WHEN** 產出報表
- **THEN** 引用準確率 MUST 為 1，evidence precision MUST 為 0.5
- **AND** 兩者 MUST 以不同名稱分列

---

### Requirement: 鏈路評測 MUST 記錄實際引用與指標定義版本

鏈路評測 MUST 逐輪記錄本輪回答實際引用的 citation id，讓 run 可以離線重算。run 檔 MUST 記錄指標定義版本。缺少指標定義版本的既有 run MUST 被視為舊定義，其 `citationAccuracy` MUST 被解讀為 evidence precision 的舊名稱。報表 MUST 標明指標定義版本，並列出每個指標的計算輪數。評測輸出 MUST 寫入新的結果位置，MUST NOT 覆寫或改寫既有 run。

#### Scenario: 新 run 可離線重算

- **GIVEN** 一個以新定義產出的 run
- **WHEN** 只用 run 檔逐輪資料重算引用準確率與商品指標
- **THEN** 重算結果 MUST 與 run 檔摘要一致

#### Scenario: 既有 run 不被改寫

- **GIVEN** repo 中缺少指標定義版本的既有鏈路 run
- **WHEN** 以新定義重跑 deterministic 評測
- **THEN** 既有 run 檔 MUST 不變
- **AND** 新結果 MUST 寫入新的結果位置並標明新定義版本
