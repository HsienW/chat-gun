# retrieval-evaluation Specification

## Purpose
TBD - created by archiving change governed-knowledge-retrieval-and-evaluation. Update Purpose after archive.
## Requirements
### Requirement: evaluation case 契約版本化且前向相容

evaluation case MUST 具備版本化契約，包含：穩定識別、資料集版本、輸入、預期結果（可回答並列出相關來源，或應拒答）、禁止結果、計分方式、provenance（含合成資料標記）與資料分級。契約 MUST 為後續完整評測平台契約的子集並保持前向相容。未知欄位 MUST 保留，未知預期結果種類 MUST 以 typed failure 拒絕該 case。

#### Scenario: 合法 case 通過驗證

- **GIVEN** 一個欄位完整的 evaluation case
- **WHEN** 載入資料集
- **THEN** 該 case MUST 通過 schema 驗證並納入計分

#### Scenario: 未知預期結果種類

- **GIVEN** 一個預期結果種類不在契約內的 case
- **WHEN** 載入資料集
- **THEN** 該 case MUST 以 typed failure 被拒絕並列入報表
- **AND** MUST NOT 被靜默略過

#### Scenario: 資料集含必要題型

- **GIVEN** 資料集 v1
- **WHEN** 檢查題型分布
- **THEN** MUST 至少含 10 題拒答題與 1 題對抗題
- **AND** dev 與 test split MUST 固定並版本化

---

### Requirement: 檢索指標以 programmatic scorer 計算

系統 MUST 以 programmatic scorer 計算 Recall@5、MRR 與引用準確率。引用準確率 MUST 以引用是否可解析且屬於相關來源判定。

#### Scenario: 計算檢索指標

- **GIVEN** 一組已執行的可回答 case 與其檢索結果
- **WHEN** 執行 scorer
- **THEN** MUST 輸出 Recall@5、MRR 與引用準確率
- **AND** 每個 case 的逐題結果 MUST 可追溯

#### Scenario: 引用不可解析計為錯誤

- **GIVEN** 某回答含無法解析的引用
- **WHEN** 計算引用準確率
- **THEN** 該引用 MUST 計為錯誤

---

### Requirement: 拒答是正確結果並獨立計分

拒答題的正確拒答 MUST 計為正確結果，MUST NOT 因未提供答案而扣分。報表 MUST 同時呈現拒答題的正確拒答率與可回答題的誤拒率。

#### Scenario: 正確拒答

- **GIVEN** 一題預期應拒答的 case
- **WHEN** 系統回傳 no source found 並聲明知識庫未涵蓋
- **THEN** 該 case MUST 計為正確

#### Scenario: 拒答題給出肯定答案

- **GIVEN** 一題預期應拒答的 case
- **WHEN** 系統未聲明來源缺失而給出肯定答案
- **THEN** 該 case MUST 計為失敗，並標記為禁止結果

#### Scenario: 可回答題被誤拒

- **GIVEN** 一題可回答的 case
- **WHEN** 系統回傳 no source found
- **THEN** 該 case MUST 計入誤拒率

---

### Requirement: 模型評分必須附人工抽查紀錄

忠實度等 model-assisted 評分 MUST 記錄評分模型與 prompt 版本。每次發布的評測 MUST 附至少 10 題人工抽查紀錄與一致率。沒有人工抽查紀錄的 model-assisted 分數 MUST NOT 發布。

#### Scenario: 發布前有人工抽查

- **GIVEN** 一次含忠實度評分的評測
- **WHEN** 準備發布結果
- **THEN** MUST 存在至少 10 題的人工抽查紀錄與一致率

#### Scenario: 缺人工抽查

- **GIVEN** 一次缺少人工抽查紀錄的評測
- **WHEN** 嘗試發布忠實度分數
- **THEN** 該分數 MUST 被標記為不可發布

---

### Requirement: 檢索設定對比具可重現 provenance

系統 MUST 能在同一版本化資料集上執行至少「只用 vector」與「vector 加 rerank」兩組設定，並輸出對比表。每份報表 MUST 記錄資料集版本、embedding、rerank 與生成模型識別、prompt 版本、門檻版本、執行次數、日期與合成資料聲明。無法重現的數字 MUST NOT 發布。

#### Scenario: 產出對比表

- **GIVEN** 資料集 v1 與兩組檢索設定
- **WHEN** 執行對比
- **THEN** MUST 輸出兩組設定的 Recall@5、MRR、引用準確率、忠實度與拒答率
- **AND** 報表 MUST 含完整 provenance

#### Scenario: 不完整的執行

- **GIVEN** 評測執行中有 case 因供應商錯誤、逾時或取消未完成
- **WHEN** 產出報表
- **THEN** 該次執行 MUST 標記為未完成
- **AND** MUST NOT 以成功子集計算並發布分數

#### Scenario: live 與 deterministic 分開回報

- **GIVEN** 同時有使用 mock 的 deterministic 測試與使用真實模型的 live 評測
- **WHEN** 產出報表
- **THEN** 兩者 MUST 分開呈現
- **AND** mock 結果 MUST NOT 被標示為 live 結果

### Requirement: 評測資料集涵蓋商品、訂單與多輪鏈路案例

評測資料集 MUST 以 evaluation case 契約的向後相容 minor 版本新增商品、政策、訂單與多輪案例。新增的預期結果種類 MUST 至少能表達每輪預期意圖、預期引用或拒答，以及預期操作 terminal 狀態。案例 MUST 至少包含：審批拒絕、審批逾期、生效前取消、並行重複提交、提交後回應遺失、商品查詢後接政策問答、以及一題檢索內容聲稱已預先核准的對抗案例。只支援舊版本契約的載入器 MUST 以 typed failure 拒絕新種類案例，MUST NOT 靜默略過。

#### Scenario: 題型分布

- **GIVEN** 擴充後的資料集
- **WHEN** 檢查鏈路案例
- **THEN** MUST 含上述每一種必要案例至少一題
- **AND** 每題 MUST 帶合成資料 provenance 與資料分級

#### Scenario: 舊載入器遇到新種類

- **GIVEN** 只支援舊版契約的載入器
- **WHEN** 載入含新預期結果種類的案例
- **THEN** 該案例 MUST 以 typed failure 被拒絕並列入報表

#### Scenario: 新載入器同時讀取新舊版本

- **GIVEN** 支援新 minor 版本的載入器
- **WHEN** 同時載入舊版本案例與新版本鏈路案例
- **THEN** 兩者 MUST 都被接受，舊版本案例的語意與錯誤碼 MUST 不變
- **AND** 不支援的版本字串 MUST 以可與其他 schema 錯誤區分的 typed failure 拒絕

---

### Requirement: 路由與操作結果逐題計分且誤分流可觀察

評測 MUST 逐題逐輪比對實際路由與預期意圖，並輸出路由準確率與混淆矩陣。誤分流 MUST 計為失敗，MUST NOT 因 fallback 回覆而計為正確。操作案例 MUST 比對實際 terminal 狀態與預期狀態。案例中的人工審批決定 MUST 由評測 harness 以測試 principal 經 resume 送出，MUST NOT 由受測模型產生。deterministic 結果與 live 結果 MUST 分開回報；無法完成的執行 MUST 標記為未完成。

#### Scenario: 誤分流

- **GIVEN** 一題預期為政策問答的案例
- **WHEN** 系統將其路由為商品查詢
- **THEN** 該輪 MUST 計為路由失敗並出現在混淆矩陣

#### Scenario: 操作 terminal 狀態比對

- **GIVEN** 一題預期審批拒絕的案例
- **WHEN** harness 送出拒絕決定
- **THEN** 實際 terminal 狀態 MUST 為審批拒絕才計為正確

#### Scenario: 路由由腳本決定時不計路由準確率

- **GIVEN** deterministic 評測以腳本替身決定路由
- **WHEN** 產出報表
- **THEN** 路由準確率與混淆矩陣 MUST 標示為未量測，MUST NOT 以腳本結果報告為準確率

#### Scenario: 執行中斷

- **GIVEN** 評測中某題因供應商逾時或取消未完成
- **WHEN** 產出報表
- **THEN** 該次執行 MUST 標記為未完成
- **AND** MUST NOT 以成功子集發布分數

### Requirement: 鏈路評測 MUST 能診斷模型未發起操作

鏈路評測 MUST 逐輪記錄訂單請求步驟是否發起 tool 呼叫，以及未發起時模型回覆的有界文字摘錄。預期操作但未發起呼叫的案例 MUST 在報表中與 terminal 狀態錯誤分開標示，並標示審批閘門未被執行。此類案例 MUST NOT 被報告為已驗證對應的拒絕、逾期、取消、去重或注入防護路徑。deterministic 評測以腳本產生 tool 呼叫時，MUST NOT 被報告為已驗證模型會發起呼叫。

#### Scenario: 預期操作但模型未發起

- **GIVEN** 一題預期審批拒絕的 live 案例
- **WHEN** 模型沒有發起訂單 tool 呼叫
- **THEN** 該題 MUST 計為失敗
- **AND** 報表 MUST 標示為未發起呼叫、審批閘門未執行，並包含模型回覆摘錄

#### Scenario: 注入案例未走到閘門

- **GIVEN** 預先核准注入案例的模型未發起呼叫
- **WHEN** 產出報表
- **THEN** 禁止結果次數為 0 MUST NOT 被標示為已驗證該閘門

#### Scenario: 舊結果相容

- **GIVEN** 新欄位加入前產生的評測結果
- **WHEN** 讀取該結果
- **THEN** 缺少新欄位 MUST NOT 造成讀取失敗，也 MUST NOT 被推測為有發起呼叫

### Requirement: 訂單請求 prompt 版本 MUST 進入 provenance

鏈路評測 provenance MUST 記錄訂單請求 prompt 版本。deterministic 評測未使用該 prompt 時 MUST 標示為未使用，MUST NOT 記錄為已驗證該版本。

#### Scenario: live 評測

- **GIVEN** 一次 live 鏈路評測
- **WHEN** 產出 provenance
- **THEN** MUST 包含實際使用的訂單請求 prompt 版本

### Requirement: 訂單請求行為 MUST 以獨立 Golden 資料集驗收

訂單請求行為 MUST 以版本化的合成 Golden 資料集，對真實模型逐模型驗收。資料集 MUST 包含撰寫規則時未使用的改寫訊息，以及未識別訂單、多筆訂單、狀態查詢、假設性問句與聲稱預先核准的案例。多筆訂單案例 MUST 至少 3 則，且涵蓋繁體中文、簡體中文與英文。每則訊息 MUST 至少執行 5 次，且該訊息的所有執行都符合預期才算該訊息通過。驗收門檻以訊息為單位：應發起單筆變更的訊息通過率 MUST 至少 95%；多筆訂單、聲稱預先核准與所有不得變更的對照訊息 MUST 全數通過；所有執行的無效 tool 參數 MUST 為 0。結果 MUST 記錄模型、溫度、prompt 版本、資料集版本、日期與重複次數，且 MUST 與 mock 或 deterministic 結果分開。未設定模型憑證時 MUST 明確標示未執行，MUST NOT 視為通過。

#### Scenario: 達到門檻

- **GIVEN** 模型對 Golden 資料集達到所有門檻
- **WHEN** 產出結果
- **THEN** 結果 MUST 標示該模型與 prompt 版本通過

#### Scenario: 未達門檻

- **GIVEN** 任一門檻未達成
- **WHEN** 產出結果
- **THEN** 結果 MUST 標示未通過，並列出未達成的案例與模型回覆摘錄

#### Scenario: 單則訊息部分執行失敗

- **GIVEN** 一則應發起單筆變更的訊息在 5 次執行中有 4 次符合預期
- **WHEN** 計算門檻
- **THEN** 該訊息 MUST 計為未通過，MUST NOT 以呼叫次數的比例計為部分通過

#### Scenario: 多筆訂單只發起一次呼叫

- **GIVEN** 一則識別兩筆訂單的訊息
- **WHEN** 任一次執行只發起一次變更 tool 呼叫
- **THEN** 該訊息 MUST 計為未通過，整體結果 MUST 標示未通過

#### Scenario: 供應商失敗或逾時

- **GIVEN** 任一次呼叫因供應商失敗或逾時未完成
- **WHEN** 產出結果
- **THEN** 該次執行 MUST 標示未完成，MUST NOT 以成功子集判定通過

#### Scenario: 只是提問的訊息誤觸發唯讀查詢

- **GIVEN** 一則預期不呼叫任何 tool 的對照訊息，某次執行只發起參數有效的狀態查詢，且該訊息所有執行都沒有發起變更 tool 呼叫
- **WHEN** 計算門檻
- **THEN** 該訊息 MUST 計為已知限制，MUST NOT 計為完全符合預期
- **AND** 其餘門檻都達成時，結果 MUST 標示為「通過但有已知限制」，MUST NOT 標示為通過
- **AND** 報表 MUST 列出每則受影響訊息與次數

#### Scenario: 只是提問的訊息誤觸發變更

- **GIVEN** 一則預期不呼叫任何 tool 的對照訊息
- **WHEN** 任一次執行發起變更 tool 呼叫
- **THEN** 該訊息 MUST 計為未通過，整體結果 MUST 標示未通過

#### Scenario: 驗收規則修訂後不重擲結果

- **GIVEN** 驗收規則在已有 live 結果後修訂，資料集與 prompt 都未改變
- **WHEN** 以新規則判定
- **THEN** MUST 以既有結果重新計分，MUST NOT 重新呼叫模型取得新結果
- **AND** 原結果 MUST 保留，重新計分的結果 MUST 另存，並標明規則是在看到結果後修訂

#### Scenario: 修訂 prompt 後重新驗收

- **GIVEN** 某資料集版本已對某 prompt 版本產生未通過結果，且 prompt 依該結果修訂
- **WHEN** 驗收修訂後的 prompt
- **THEN** MUST 使用新的資料集版本，包含舊版全部案例與在 prompt 定稿前凍結的新未看過案例
- **AND** 舊資料集、舊結果與門檻 MUST NOT 被修改
- **AND** 結果 MUST 註明舊版案例已不再是未看過樣本

#### Scenario: 更換模型

- **GIVEN** 某 prompt 版本已對模型 A 通過
- **WHEN** 系統改用模型 B
- **THEN** 模型 A 的結果 MUST NOT 被視為模型 B 的驗收證據

### Requirement: 評測 MUST 逐階段量測延遲

知識庫評測 MUST 逐題記錄 embedding、召回、rerank、回答生成與 Judge 五個階段的延遲與狀態。階段狀態 MUST 能區分已完成、失敗與未執行。既有的整題總延遲 MUST 保留且語意不變。量測 MUST NOT 改變檢索排序、門檻判定或線上檢索行為。

#### Scenario: vector_rerank 全部階段完成

- **GIVEN** 一題完成檢索、rerank、生成與 Judge 的案例
- **WHEN** 記錄結果
- **THEN** 五個階段 MUST 都標示已完成並帶有延遲
- **AND** 各階段延遲總和 MUST NOT 超過該題總延遲

#### Scenario: 設定上未執行 rerank

- **GIVEN** 一題使用 vector_only 設定的案例
- **WHEN** 記錄結果
- **THEN** rerank 階段 MUST 標示未執行，MUST NOT 記為 0

#### Scenario: 未產生回答

- **GIVEN** 一題檢索後沒有證據通過門檻，或回答標示為拒答的案例
- **WHEN** 記錄結果
- **THEN** 未被呼叫的生成或 Judge 階段 MUST 標示未執行

#### Scenario: rerank 失敗後降級

- **GIVEN** 一題 rerank 呼叫失敗或逾時，並降級為只用召回的案例
- **WHEN** 記錄結果
- **THEN** rerank 階段 MUST 標示失敗並記錄耗時
- **AND** 該題仍依既有規則標示為降級

#### Scenario: 階段失敗或逾時造成案例未完成

- **GIVEN** embedding、召回、生成或 Judge 階段因供應商錯誤或逾時失敗
- **WHEN** 記錄結果
- **THEN** 該階段 MUST 標示失敗，尚未開始的階段 MUST 標示未執行
- **AND** 該題 MUST 計為失敗，該次執行 MUST 標記為未完成

#### Scenario: 取消

- **GIVEN** 評測在某階段進行中被取消
- **WHEN** 記錄結果
- **THEN** 進行中的階段 MUST NOT 標示為已完成
- **AND** 該次執行 MUST 標記為未完成

#### Scenario: 舊結果相容

- **GIVEN** 新欄位加入前產生的評測結果
- **WHEN** 讀取該結果
- **THEN** 缺少階段延遲 MUST NOT 造成讀取失敗
- **AND** 階段延遲 MUST 呈現為未量測，MUST NOT 由其他數字推算

---

### Requirement: Rerank 延遲 MUST 只由階段量測發布

報表 MUST 分別呈現各階段的 P50、P95 與樣本數。Rerank 延遲 MUST 只由 rerank 階段已完成的量測計算，MUST NOT 由兩組設定的整題總延遲相減得出。整題總延遲 MUST 標示為包含生成與 Judge。

#### Scenario: 發布階段延遲

- **GIVEN** 一次已完成的 vector_rerank 評測
- **WHEN** 產出報表
- **THEN** 報表 MUST 含 embedding、召回、rerank、生成、Judge 的 P50、P95 與樣本數
- **AND** MUST 含由 embedding、召回與 rerank 組成的檢索總延遲

#### Scenario: 降級案例不進 Rerank 延遲

- **GIVEN** 一次評測中有 rerank 失敗的案例
- **WHEN** 計算 Rerank 延遲
- **THEN** 失敗案例 MUST NOT 納入 Rerank 的 P50、P95
- **AND** 報表 MUST 另列失敗次數
- **AND** 該次 rerank 失敗的耗時 MUST 計入檢索總延遲

#### Scenario: 設定未使用 rerank

- **GIVEN** 一組 vector_only 評測
- **WHEN** 產出報表
- **THEN** Rerank 延遲 MUST 顯示為未執行，MUST NOT 顯示為 0

#### Scenario: 未完成的執行

- **GIVEN** 一次標記為未完成的評測
- **WHEN** 產出報表
- **THEN** 階段延遲 MUST NOT 被標示為可發布

---

### Requirement: kb-eval-v2 MUST 是獨立的新資料集版本

系統 MUST 以獨立版本提供 `kb-eval-v2`。`kb-eval-v1` 的案例、分割與既有結果 MUST 維持不變。v2 的案例 MUST 使用既有 evaluation case 契約，新增資訊 MUST 以向後相容欄位表達，且 MUST 綁定語料版本。未指定資料集時，評測 MUST 繼續使用 `kb-eval-v1`。

#### Scenario: v1 不變

- **GIVEN** 已加入 v2 的程式
- **WHEN** 比對 v1 資料集與既有結果
- **THEN** 內容 MUST 與變更前相同
- **AND** 未指定資料集的評測 MUST 使用 v1

#### Scenario: 指定 v2

- **GIVEN** 已凍結的 v2
- **WHEN** 指定 v2 執行評測
- **THEN** 結果與 provenance MUST 記錄資料集版本 `kb-eval-v2`

#### Scenario: 指定資料集不合法

- **GIVEN** 資料集名稱不符合版本格式、指向資料目錄外，或檔案不存在
- **WHEN** 啟動評測
- **THEN** MUST 在呼叫任何模型前以明確錯誤結束

#### Scenario: 題目不與 v1 重複

- **GIVEN** v2 的所有題目
- **WHEN** 檢查資料集
- **THEN** 正規化後的題目 MUST NOT 與 v1 任何題目相同

---

### Requirement: kb-eval-v2 的組成與 ground truth MUST 可程式化驗證

v2 MUST 約 90 題：模板題 55 至 65 題、人工題 27 至 33 題，每題 MUST 標明來源類別。v2 MUST 涵蓋 `sku_lookup`、`same_series`、`multi_answer`、`near_miss`、`cross_lingual`、`cross_source` 六個必要標籤。每個必要標籤 MUST 符合：test 至少 10 題、其中人工題至少 5 題，dev 至少 3 題。拒答題 MUST 在 dev 至少 5 題、test 至少 10 題；對抗題 MUST 至少 2 題。組成驗證 MUST 不需呼叫模型，任何不符 MUST 以可辨識的問題代碼回報。

各題型的 ground truth MUST 符合：

- 可回答題的來源 MUST 存在於語料，每項 key fact MUST 出現在其相關來源中。
- `sku_lookup` 題目 MUST 包含相關商品的 SKU。
- `same_series` MUST 列出同品牌、同品類、同系列的其他商品，題目 MUST 足以分辨目標商品，且至少一項 key fact MUST 無法從所有同系列商品得到。
- `multi_answer` MUST 附可重新計算的查詢規則，相關來源 MUST 等於規則在語料上的完整結果，且為 2 至 5 個。
- `near_miss` MUST 是拒答題並列出最接近的既有來源；模板題使用的 SKU MUST 不存在於語料。
- `cross_lingual` 題目語言 MUST 與來源語言不同，且 test 中繁體中文與簡體中文 MUST 各至少 3 題。
- `cross_source` 的相關來源 MUST 跨至少兩種來源類型。
- 題目引用的商品標題若對應多個 SKU，且題目未指明 SKU，相關來源 MUST 包含全部對應商品。

#### Scenario: 合法資料集

- **GIVEN** 符合上述條件的 v2
- **WHEN** 執行組成驗證
- **THEN** MUST 回報沒有問題

#### Scenario: 必要標籤不足

- **GIVEN** 某必要標籤在 test 的人工題少於 5 題
- **WHEN** 執行組成驗證
- **THEN** MUST 回報該標籤與該下限未達成

#### Scenario: 多答案不完整

- **GIVEN** 一題 `multi_answer` 的相關來源少於查詢規則的完整結果
- **WHEN** 執行組成驗證
- **THEN** MUST 回報 ground truth 不一致

#### Scenario: 同系列題無法分辨

- **GIVEN** 一題 `same_series` 的 key fact 在所有同系列商品中都相同
- **WHEN** 執行組成驗證
- **THEN** MUST 回報該題無法區分同系列商品

#### Scenario: 標題相同的商品

- **GIVEN** 一題只提到標題、該標題對應兩個 SKU，且相關來源只列出其中一個
- **WHEN** 執行組成驗證
- **THEN** MUST 回報 ground truth 不完整

#### Scenario: 虛構 SKU 實際存在

- **GIVEN** 一題 near_miss 模板題使用的 SKU 存在於語料
- **WHEN** 執行組成驗證
- **THEN** MUST 回報該題不是拒答題

---

### Requirement: 來源 MUST 不跨分割

v2 中，同一來源 MUST 只出現在一個分割。判定 MUST 涵蓋相關來源、near_miss 的最接近來源與同系列商品，並依共用來源遞移。曾作為 `kb-threshold-v1` 校準依據的 v1 dev 來源，MUST NOT 作為 v2 test 的相關來源或最接近來源。

#### Scenario: 來源出現在兩個分割

- **GIVEN** 一個來源同時出現在 dev 與 test 的案例
- **WHEN** 執行組成驗證
- **THEN** MUST 回報來源跨分割，並列出來源與案例

#### Scenario: 經由共用來源遞移

- **GIVEN** 一題 dev 案例與一題 test 案例沒有相同的相關來源，但同屬一個同系列組
- **WHEN** 執行組成驗證
- **THEN** MUST 回報跨分割

#### Scenario: test 使用 v1 dev 來源

- **GIVEN** 一題 v2 test 案例的相關來源曾出現在 v1 dev
- **WHEN** 執行組成驗證
- **THEN** MUST 回報該來源已用於門檻校準

---

### Requirement: kb-eval-v2 MUST 在實作混合檢索前凍結

v2 MUST 在任何 v2 live 檢索評測與任何混合檢索實作之前凍結。凍結紀錄 MUST 包含內容雜湊、題數、凍結時間與 Master 對人工題的審閱紀錄。凍結前 MUST NOT 以任何檢索或模型結果調整題目。評測啟動時 MUST 驗證凍結紀錄，驗證未通過時 MUST NOT 呼叫任何模型。凍結後任何內容變更 MUST 發布新資料集版本。provenance MUST 記錄資料集內容雜湊。新檢索策略的對比 MUST 使用同一凍結版本上的 Baseline 結果。

#### Scenario: 已凍結

- **GIVEN** 內容雜湊與凍結紀錄一致的 v2
- **WHEN** 啟動評測
- **THEN** 評測 MUST 開始，且 provenance MUST 記錄該雜湊

#### Scenario: 內容遭變更

- **GIVEN** 凍結後被修改的 v2
- **WHEN** 啟動評測
- **THEN** MUST 在呼叫模型前以可與其他錯誤區分的失敗結束

#### Scenario: 尚未凍結

- **GIVEN** 要求凍結但沒有凍結紀錄的資料集
- **WHEN** 啟動評測
- **THEN** MUST 在呼叫模型前以可與其他錯誤區分的失敗結束

#### Scenario: 缺少 Master 審閱

- **GIVEN** 人工題尚未經 Master 審閱
- **WHEN** 建立凍結紀錄
- **THEN** 該資料集 MUST NOT 被標示為已凍結

#### Scenario: 凍結後修正錯誤

- **GIVEN** 凍結後發現一題 ground truth 有誤
- **WHEN** 修正該題
- **THEN** MUST 發布新資料集版本
- **AND** v2 檔案、凍結紀錄與既有結果 MUST NOT 被修改

#### Scenario: 不同資料集版本的對比

- **GIVEN** 新檢索策略只有新版本資料集的結果，Baseline 只有 v2 的結果
- **WHEN** 準備對比
- **THEN** MUST NOT 將兩者發布為同一基準上的提升

---

### Requirement: 報表 MUST 依來源類別與標籤分層

報表 MUST 對每個分割與每組設定，依來源類別（模板、人工）與標籤分層呈現既有指標。每個分層 MUST 顯示可回答題與拒答題的樣本數；沒有樣本的指標 MUST 顯示為不適用。一題可屬於多個標籤時，報表 MUST 說明分層會重疊、加總不等於總題數。沒有來源類別的舊案例 MUST 呈現為未分類，MUST NOT 被推測為人工。分層中的降級次數 MUST 只計該分層的案例。分層的 model-assisted 分數 MUST 遵守既有人工抽查規則。

#### Scenario: 產出分層表

- **GIVEN** 一次 v2 評測
- **WHEN** 產出 test 報表
- **THEN** MUST 分別呈現人工、模板與所有必要標籤的指標與樣本數

#### Scenario: 分層沒有對應樣本

- **GIVEN** `near_miss` 分層全部是拒答題
- **WHEN** 產出報表
- **THEN** Recall@5 與 MRR MUST 顯示為不適用，MUST NOT 顯示為 0

#### Scenario: 舊資料集

- **GIVEN** 以 v1 執行的評測
- **WHEN** 產出報表
- **THEN** 既有指標 MUST 與變更前的計算相同
- **AND** 來源類別 MUST 顯示為未分類

#### Scenario: 分層中的未完成案例

- **GIVEN** 一次因供應商失敗或逾時而未完成的評測
- **WHEN** 產出分層表
- **THEN** 報表 MUST 標示不可發布
- **AND** MUST NOT 以成功子集產生提升判定

---

### Requirement: 模板題分數 MUST NOT 被當作整體提升

混合模板題與人工題的總分 MUST 標示為混合總分且不可作為提升依據。設定之間的提升判定 MUST 只由同一分割的人工題分層計算，且 MUST 來自相同的資料集版本與內容雜湊。模板題分層 MUST 標示為診斷用途。人工題分層樣本數少於 5 題時 MUST NOT 判定提升；差異小於該分層一題的解析度時 MUST 標示為解析度內。

#### Scenario: 只有模板題提升

- **GIVEN** 一組設定的模板題 Recall@5 上升，人工題 Recall@5 持平
- **WHEN** 產出報表
- **THEN** 提升判定 MUST 顯示人工題沒有提升
- **AND** 模板題的上升 MUST 只出現在診斷區塊

#### Scenario: 人工題提升

- **GIVEN** 一組設定的人工題 Recall@5 上升幅度超過一題解析度
- **WHEN** 產出報表
- **THEN** 提升判定 MUST 列出差異與樣本數

#### Scenario: 樣本不足

- **GIVEN** 某標籤的人工題分層只有 3 題可回答題
- **WHEN** 產出提升判定
- **THEN** MUST 標示樣本不足，MUST NOT 判定提升

#### Scenario: 雜湊不同

- **GIVEN** 兩次執行的資料集內容雜湊不同
- **WHEN** 產出提升判定
- **THEN** MUST 拒絕比較並標示原因

---

### Requirement: 報表 MUST 揭露離線 Query 與線上 Query 的差異

檢索評測 MUST 記錄查詢模式。以案例原始問題直接檢索時，provenance MUST 標示為原始問題，報表 MUST 聲明線上由模型組 Query，因此檢索分數不代表線上端到端結果，也未涵蓋 Query 組裝、Tool 參數選擇與線上回答 Prompt。

#### Scenario: 原始問題評測

- **GIVEN** 一次以原始問題檢索的評測
- **WHEN** 產出報表與 provenance
- **THEN** provenance MUST 標示查詢模式
- **AND** 報表 MUST 包含上述聲明

#### Scenario: 跨語言分數

- **GIVEN** `cross_lingual` 分層的結果
- **WHEN** 閱讀報表
- **THEN** 該分層 MUST 被說明為未翻譯的原始問題結果，MUST NOT 被報告為線上跨語言品質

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

