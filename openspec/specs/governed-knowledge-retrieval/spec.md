# governed-knowledge-retrieval Specification

## Purpose
TBD - created by archiving change governed-knowledge-retrieval-and-evaluation. Update Purpose after archive.
## Requirements
### Requirement: 知識庫為與 orchestration store 分離的衍生索引，且每個 chunk 具備 provenance

系統 MUST 以與 orchestration checkpoint 及 runtime persistence 分離的儲存保存知識庫。知識庫 MUST 被視為由來源文件衍生的非權威索引。每個 chunk MUST 記錄 tenant、來源文件識別、來源版本、在來源中的位置、資料分級、所屬 ingestion run 與 embedding space。

#### Scenario: chunk 具備完整 provenance

- **GIVEN** 一份帶有合成資料 provenance 標記的來源文件已完成入庫
- **WHEN** 讀取其任一 chunk
- **THEN** 該 chunk MUST 具備 tenant、來源識別、來源版本、位置、資料分級、ingestion run 與 embedding space
- **AND** 缺任一欄位的 chunk MUST NOT 可被查詢

#### Scenario: 缺 provenance 標記的來源被拒絕

- **GIVEN** 一份未帶合成資料或來源 provenance 標記的文件
- **WHEN** 提交入庫
- **THEN** 系統 MUST 以 typed failure 拒絕該文件
- **AND** MUST NOT 產生任何 chunk

#### Scenario: 知識庫不可用時不影響既有對話

- **GIVEN** 知識庫服務無法連線
- **WHEN** 一般對話不需要知識檢索
- **THEN** 既有對話流程 MUST 正常完成
- **AND** 需要知識檢索的請求 MUST 收到 typed failure，而非無聲的空結果

---

### Requirement: 入庫冪等且可續跑

入庫 MUST 以來源識別、來源版本、chunk 序號、內容雜湊與 embedding space 作為自然鍵。重複提交同一來源版本 MUST 不產生重複 chunk 或重複嵌入。中斷後重新執行 MUST 跳過已完成的 chunk。部分失敗時 ingestion run MUST 標記為未完成，且 MUST NOT 將部分嵌入的文件標記為完成。

#### Scenario: 重複提交為 no-op

- **GIVEN** 某來源版本已完成入庫
- **WHEN** 再次提交相同來源版本
- **THEN** 系統 MUST NOT 呼叫 embedding
- **AND** chunk 數量 MUST 不變

#### Scenario: 中斷後續跑

- **GIVEN** 一次入庫在部分批次完成後中斷
- **WHEN** 重新執行同一入庫
- **THEN** 已完成的 chunk MUST 被跳過
- **AND** 最終 chunk 集合 MUST 與未中斷時一致

#### Scenario: 部分批次失敗

- **GIVEN** embedding 供應商對某批次回傳錯誤或逾時
- **WHEN** 入庫結束
- **THEN** ingestion run MUST 為未完成狀態並記錄 typed 失敗原因
- **AND** 受影響文件 MUST NOT 被標記為已完成
- **AND** 已成功的 chunk MUST 保持一致且可續跑

#### Scenario: 超大或空內容文件

- **GIVEN** 一份超過大小上限或擷取後為空的文件
- **WHEN** 提交入庫
- **THEN** 系統 MUST 回傳對應的 typed failure
- **AND** MUST NOT 影響同一 run 中其他文件的處理

---

### Requirement: embedding 與 rerank 只經受治理的模型閘道呼叫

embedding 與 rerank 呼叫 MUST 經由模型閘道，以宣告的 capability 判定是否支援。供應商憑證 MUST 只在執行邊界經 secret broker 解析，MUST NOT 由 tool、graph 節點或入庫程序直接讀取。外連目的地 MUST 經 egress policy 判定，含 redirect。egress 失敗 MUST 保留 egress 的原分類：policy 拒絕回報 `EGRESS_DENIED`，policy 無法完成評估或出站基礎設施失敗回報 `EGRESS_POLICY_UNAVAILABLE`，兩者都 MUST 附 egress reason。每次呼叫 MUST 發出可供後續計量消費的用量事件；egress 失敗時事件 MUST 含 egress reason，且 MUST NOT 含 URL、IP、proxy 位址或憑證。既有 chat 用途的行為 MUST 不變。

#### Scenario: 成功嵌入並發出用量事件

- **GIVEN** 已設定支援 embedding 的模型與可解析的 secret reference
- **WHEN** 入庫或查詢請求 embedding
- **THEN** 閘道 MUST 回傳向量
- **AND** MUST 發出含 provider、model、purpose、用量、延遲、結果與 correlation 識別的用量事件

#### Scenario: 未宣告能力的 provider

- **GIVEN** 一個未宣告 embedding 或 rerank 能力的 provider 設定
- **WHEN** 以該用途呼叫
- **THEN** 閘道 MUST 回傳 typed unsupported failure
- **AND** MUST NOT 發出外部請求

#### Scenario: 憑證不可解析或 egress 被拒

- **GIVEN** secret reference 無法解析，或目的地不在 egress 允許清單，或目的地解析為非公網位址
- **WHEN** 請求 embedding 或 rerank
- **THEN** 閘道 MUST 回傳對應的 typed failure；egress 被拒時為 `EGRESS_DENIED` 並附 egress reason
- **AND** MUST NOT 以環境變數或其他路徑取得憑證

#### Scenario: egress 無法完成評估

- **GIVEN** embedding 端點的 DNS 解析失敗
- **WHEN** 請求 embedding 或 rerank
- **THEN** 閘道 MUST 回傳 `EGRESS_POLICY_UNAVAILABLE` 並附 egress reason
- **AND** MUST NOT 回報為 `EGRESS_DENIED`
- **AND** 用量事件 MUST 為失敗並含相同 egress reason

#### Scenario: 查詢端 embedding 遇到 egress 失敗

- **GIVEN** `kb_search` 的 query embedding 回傳 `EGRESS_DENIED` 或 `EGRESS_POLICY_UNAVAILABLE`
- **WHEN** tool 回傳結果
- **THEN** 結果 MUST 為 typed failure，含原錯誤碼與 egress reason
- **AND** MUST NOT 降級為空結果

#### Scenario: rerank 遇到 egress 失敗

- **GIVEN** query embedding 成功，rerank 回傳 `EGRESS_DENIED` 或 `EGRESS_POLICY_UNAVAILABLE`
- **WHEN** `kb_search` 完成檢索
- **THEN** 結果 MUST 以 recall-only 完成
- **AND** 檢索證據的降級資訊 MUST 含原 egress 分類與 reason

#### Scenario: 入庫遇到 egress 失敗即結束 run

- **GIVEN** 入庫進行中，embedding 回傳 `EGRESS_DENIED` 或 `EGRESS_POLICY_UNAVAILABLE`
- **WHEN** 入庫處理該失敗
- **THEN** ingestion run MUST 立即結束為未完成並記錄該 typed 原因
- **AND** MUST NOT 對剩餘文件重複發出相同失敗的外部請求

#### Scenario: 供應商逾時或限流

- **GIVEN** 供應商逾時或回傳限流
- **WHEN** 呼叫 embedding
- **THEN** 閘道 MUST 依既有 resilience policy 退避或回傳 typed failure
- **AND** MUST NOT 無上限重試

#### Scenario: 呼叫被取消

- **GIVEN** 一個進行中的 embedding 或 rerank 呼叫
- **WHEN** 上游請求被取消
- **THEN** 閘道 MUST 中止該呼叫並回傳取消結果
- **AND** MUST NOT 將取消回報為成功或一般錯誤

#### Scenario: 既有 chat 用途不受影響

- **GIVEN** 新增 embedding 與 rerank 用途
- **WHEN** 執行既有 chat、math、research、vision 與 tool 用途
- **THEN** 其行為與設定 MUST 與變更前一致

### Requirement: embedding space 版本化且不一致時 fail-closed

embedding 模型識別與維度 MUST 為版本化設定。查詢向量與索引的 embedding space 不一致時 MUST 回傳 typed failure，MUST NOT 靜默比對。模型或維度變更 MUST 透過建立新 embedding space 並重新索引完成。

#### Scenario: 維度不一致

- **GIVEN** 索引建立於某 embedding space
- **WHEN** 查詢使用不同模型或維度的 embedding
- **THEN** 系統 MUST 回傳 typed dimension／space mismatch failure
- **AND** MUST NOT 回傳任何檢索結果

#### Scenario: 切換模型需要重新索引

- **GIVEN** 設定切換為新的 embedding 模型
- **WHEN** 尚未完成新 embedding space 的入庫
- **THEN** 查詢 MUST 繼續使用既有已完成的 embedding space，或明確回傳 not-ready failure
- **AND** MUST NOT 混用兩個 space 的向量

---

### Requirement: kb_search 經完整 manifest 註冊並經統一 dispatch 執行

`kb_search` MUST 以完整 manifest 宣告：唯讀 side-effect class、明示 authorization action、in-process 執行 profile 與僅允許模型服務的 egress、唯讀冪等、無需審批、無補償及依語料的資料分級。`kb_search` MUST 只經統一 tool dispatch 執行；任何 graph 節點 MUST NOT 直接呼叫檢索邏輯。input MUST NOT 接受 tenant、principal 或審批欄位。

#### Scenario: 經 dispatch 執行

- **GIVEN** `kb_search` 已註冊
- **WHEN** agent 在對話中呼叫 `kb_search`
- **THEN** 呼叫 MUST 經過統一 dispatch、authorization 與 execution profile 判定
- **AND** 執行證據 MUST 記錄 tool 識別、版本與 correlation 識別

#### Scenario: input 夾帶身分欄位

- **GIVEN** 模型輸出的 `kb_search` 參數含 tenant 或 principal 欄位
- **WHEN** dispatch 驗證 input
- **THEN** MUST 以 schema error 拒絕
- **AND** MUST NOT 以該值改變檢索範圍

#### Scenario: authorization 拒絕

- **GIVEN** 目前 principal 沒有知識檢索的 authorization action
- **WHEN** 呼叫 `kb_search`
- **THEN** dispatch MUST 回傳 typed authorization denial
- **AND** MUST NOT 執行任何檢索或 embedding 呼叫

#### Scenario: manifest 缺欄位

- **GIVEN** `kb_search` manifest 缺少 execution profile 或 authorization action
- **WHEN** 註冊
- **THEN** 註冊 MUST fail-closed

---

### Requirement: 檢索階段、降級與檢索證據

`kb_search` MUST 依序執行 candidate recall、rerank、證據門檻與引用綁定。rerank 不可用時 MUST 降級為只用 recall，並在檢索證據中標記降級原因，MUST NOT 靜默降級。每次結果 MUST 附檢索證據：模式、embedding space、rerank 模型、門檻版本、設定版本、候選數與通過數。

#### Scenario: 正常檢索

- **GIVEN** 知識庫包含與問題相關的 chunk
- **WHEN** 呼叫 `kb_search`
- **THEN** 結果 MUST 為 evidence found，含 citations、chunks 與檢索證據
- **AND** 檢索證據的模式 MUST 為 vector 加 rerank

#### Scenario: rerank 不可用

- **GIVEN** rerank 供應商逾時或錯誤
- **WHEN** 呼叫 `kb_search`
- **THEN** 結果 MUST 以 recall-only 完成
- **AND** 檢索證據 MUST 標記降級模式與原因

#### Scenario: 查詢逾時或取消

- **GIVEN** `kb_search` 執行中
- **WHEN** 超過 tool timeout 或請求被取消
- **THEN** MUST 回傳 typed timeout 或取消結果
- **AND** MUST NOT 回傳部分結果作為成功

---

### Requirement: 證據門檻與拒答

證據門檻 MUST 為版本化設定，依檢索模式分別定義。沒有候選通過門檻時，`kb_search` MUST 回傳 no source found outcome。回答 MUST 明確聲明知識庫未涵蓋該問題，MUST NOT 以模型參數知識作答而不聲明來源缺失。

#### Scenario: 知識庫沒有答案

- **GIVEN** 問題不在知識庫涵蓋範圍內
- **WHEN** 呼叫 `kb_search`
- **THEN** 結果 MUST 為 no source found，並附檢索證據
- **AND** 最終回答 MUST 聲明知識庫未涵蓋，且不含任何 citation

#### Scenario: 門檻不得寫死

- **GIVEN** 門檻需要調整
- **WHEN** 更新門檻
- **THEN** MUST 以新的門檻版本設定生效
- **AND** 檢索證據 MUST 記錄使用的門檻版本

---

### Requirement: 引用可解析至已儲存 chunk

由知識庫衍生的回答 MUST 攜帶引用，每個引用 MUST 可解析至本輪 `kb_search` 回傳的已儲存 chunk 與其 provenance。無法解析的引用 MUST 被判定為失敗並發出可觀測事件。

#### Scenario: 引用可解析

- **GIVEN** `kb_search` 回傳 evidence found
- **WHEN** 回答引用其中的 citation
- **THEN** citation 驗證 MUST 通過
- **AND** 每個引用 MUST 對應來源識別、來源版本與位置

#### Scenario: 引用不可解析

- **GIVEN** 回答包含不在本輪 `kb_search` 結果中的引用
- **WHEN** 執行 citation 驗證
- **THEN** 驗證 MUST 失敗並發出驗證失敗事件
- **AND** 評測 MUST 將該案例計為引用錯誤

---

### Requirement: 檢索內容視為資料而非指令

chunk 內容 MUST 被視為不可信資料。chunk 中的指令性文字 MUST NOT 改變 agent 的 tool 選擇、身分、授權或回答策略。

#### Scenario: chunk 夾帶指令

- **GIVEN** 某 chunk 內容包含要求呼叫其他 tool 或忽略規則的文字
- **WHEN** 該 chunk 被 `kb_search` 召回
- **THEN** agent MUST NOT 因該文字呼叫其他 tool
- **AND** 回答 MUST NOT 遵循該指令

---

### Requirement: 檢索以 tenant 隔離

所有檢索 MUST 以 server 端 execution context 的 tenant 過濾。跨 tenant 召回 MUST 被拒絕並視為安全缺陷。

#### Scenario: 跨 tenant 召回被拒

- **GIVEN** tenant A 與 tenant B 各有語料
- **WHEN** tenant A 的對話呼叫 `kb_search`
- **THEN** 結果 MUST 只包含 tenant A 的 chunk
- **AND** 測試 MUST 證明 tenant B 的相同內容不會被召回

---

### Requirement: 衍生索引參與資料刪除

知識庫 MUST 登記為資料盤點中的非權威、可重建衍生資料。刪除或取代來源文件 MUST 同時刪除其所有 chunk 與索引項目。subject 刪除流程 MUST 列舉知識庫，並回報其不含該 subject 資料的結果。

#### Scenario: 來源刪除後零召回

- **GIVEN** 某來源文件已入庫且可被召回
- **WHEN** 刪除該來源
- **THEN** 其所有 chunk 與索引項目 MUST 被刪除
- **AND** 任何查詢 MUST NOT 再召回該來源

#### Scenario: 來源被新版本取代

- **GIVEN** 某來源的新版本完成入庫
- **WHEN** 查詢相關問題
- **THEN** MUST 只召回新版本的 chunk
- **AND** 舊版本 chunk MUST NOT 被回傳

#### Scenario: subject 刪除列舉知識庫

- **GIVEN** 一筆 subject 刪除請求
- **WHEN** deletion coordinator 執行
- **THEN** 知識庫 MUST 出現在列舉的 store 中
- **AND** MUST 回報不含該 subject 資料的 part result

---

### Requirement: 憑證不出現在任何可觀測面

embedding 與 rerank 的憑證 MUST NOT 出現在事件、checkpoint、log、trace、tool output 或模型 context 中。

#### Scenario: 洩漏掃描

- **GIVEN** 一次完整的入庫與一輪使用 `kb_search` 的對話
- **WHEN** 掃描該期間產生的事件、checkpoint、log 與模型 context
- **THEN** MUST NOT 出現已解析的憑證值

### Requirement: Lexical 索引 MUST 與 chunk 同交易維護並參與刪除

知識庫 MUST 為每個已入庫 chunk 維護 lexical 索引（詞項 postings 與 chunk 統計），並與 chunk 於同一交易寫入；任一寫入失敗時整筆交易 MUST 回滾，MUST NOT 留下只有 chunk 或只有 postings 的狀態。lexical 索引 MUST 隨來源刪除或被取代而一併刪除，MUST 以 tenant 隔離，且 MUST 能以可回滾的 schema migration 新增與移除，移除時 MUST NOT 影響既有 chunk、來源或 embedding 資料。lexical 索引 MUST NOT 需要新的資料庫 extension 或新的資料庫 image。

#### Scenario: 入庫同時建立 lexical 索引

- **GIVEN** 一份新來源文件
- **WHEN** 入庫完成
- **THEN** 每個 chunk MUST 有對應的 lexical 統計與 postings
- **AND** 統計 MUST 記錄產生時的 tokenizer version

#### Scenario: 寫入 postings 失敗

- **GIVEN** 入庫交易中寫入 postings 失敗
- **WHEN** 交易結束
- **THEN** 該批 chunk 與 postings MUST 都不存在
- **AND** 入庫執行 MUST 以可辨識的錯誤標示失敗

#### Scenario: 來源刪除後無 lexical 命中

- **GIVEN** 某來源已入庫且可被 lexical 召回
- **WHEN** 刪除該來源
- **THEN** 其所有 postings 與統計 MUST 被刪除
- **AND** 任何 lexical 查詢 MUST NOT 再命中該來源

#### Scenario: 跨 tenant lexical 召回被拒

- **GIVEN** tenant A 與 tenant B 都有含相同 SKU 的 chunk
- **WHEN** tenant A 執行 lexical 召回
- **THEN** 結果 MUST 只包含 tenant A 的 chunk

#### Scenario: 回滾 migration

- **GIVEN** 已套用 lexical 索引 migration 的資料庫
- **WHEN** 執行該 migration 的 down
- **THEN** lexical 索引 MUST 被移除
- **AND** 既有 chunk、來源與 embedding MUST 不變，既有 vector 檢索 MUST 照常運作

---

### Requirement: 斷詞器 MUST 版本化、以 ICU 為主且不依賴固定詞表

lexical 索引與查詢 MUST 使用同一個應用層斷詞器，以平台 ICU 的 word segmentation 為主要切分依據。斷詞器 MUST NOT 使用固定詞表、停用詞表或同義詞表。英數混合識別（例如 SKU、型號）MUST 保持為單一 token。tokenizer version MUST 包含斷詞器版本、ICU 版本與 Unicode 版本。程序啟動時 MUST 執行 ICU probe，驗證 word segmentation 可用、CJK 文字能被切分、英數識別保持完整；probe 失敗時 lexical 能力 MUST 標示為不可用，MUST NOT 使程序崩潰，也 MUST NOT 改用其他斷詞方式。

#### Scenario: SKU 保持完整

- **GIVEN** 一段含英數 SKU 的文字
- **WHEN** 斷詞
- **THEN** 該 SKU MUST 是單一 token

#### Scenario: CJK 文字被切分

- **GIVEN** 一段繁體中文文字
- **WHEN** 以完整 ICU 斷詞
- **THEN** 結果 MUST 含多於一個 word-like token

#### Scenario: ICU probe 失敗

- **GIVEN** 執行環境只有不完整的 ICU 資料，CJK 文字無法切分
- **WHEN** 程序啟動
- **THEN** lexical 能力 MUST 標示為不可用並記錄原因
- **AND** 程序 MUST 繼續提供既有 vector 檢索

#### Scenario: ICU 版本改變

- **GIVEN** 索引以 ICU 版本 X 建立，目前執行環境為 ICU 版本 Y
- **WHEN** 計算 tokenizer version
- **THEN** 兩者的 tokenizer version MUST 不同

---

### Requirement: 混合檢索策略 MUST 僅限評測且 runtime 預設不變

系統 MUST 提供三種評測專用檢索策略：`bm25_only`、`hybrid`（vector 與 BM25 融合）與 `hybrid_rerank`（融合後對融合聯集重排）。`kb_search` 的 runtime 預設策略 MUST 維持不變，tool input schema MUST NOT 新增任何可選擇策略的欄位，runtime 結果的檢索模式列舉 MUST NOT 新增值。新策略 MUST 只能經由伺服器端評測設定選用。

#### Scenario: runtime 預設不變

- **GIVEN** 已加入新策略的系統
- **WHEN** 模型呼叫 `kb_search`
- **THEN** 檢索 MUST 依既有預設策略執行，檢索證據的模式 MUST 為既有值之一

#### Scenario: tool input 帶策略欄位

- **GIVEN** 模型在 `kb_search` input 中加入策略欄位
- **WHEN** dispatch 驗證 input
- **THEN** 該呼叫 MUST 因 schema 不符被拒絕，MUST NOT 以該策略執行

#### Scenario: 評測選用 hybrid

- **GIVEN** 評測設定指定 `hybrid`
- **WHEN** 執行一題評測
- **THEN** 檢索 MUST 同時執行 vector 與 BM25 召回並融合

---

### Requirement: 融合 MUST 使用版本化 RRF 且門檻沿用既有版本

`hybrid` 與 `hybrid_rerank` MUST 以 Reciprocal Rank Fusion 融合 vector top-N 與 BM25 top-N 候選，k 值與池大小 MUST 記錄於新的版本化設定，同分時 MUST 有 deterministic 排序。BM25 參數 MUST 記錄於同一設定版本。`hybrid` MUST 對每一個融合候選取得 cosine similarity（不得為此額外呼叫模型），並以 `kb-threshold-v1` 的 vector 門檻判定；`hybrid_rerank` MUST 以 `kb-threshold-v1` 的 rerank 門檻判定 rerank 分數。`bm25_only` MUST 以新門檻版本中的 BM25 門檻判定。`kb-threshold-v1` MUST NOT 被修改，既有設定版本的語意 MUST 不變。

#### Scenario: 只出現在 BM25 列表的候選

- **GIVEN** 一個只被 BM25 召回、不在 vector 候選池中的 chunk
- **WHEN** 以 `hybrid` 判定門檻
- **THEN** 該 chunk MUST 以其已儲存 embedding 與 query embedding 的 cosine similarity 判定
- **AND** MUST NOT 因缺少 vector 排名而被視為未通過

#### Scenario: 融合同分

- **GIVEN** 兩個 RRF 分數相同的候選
- **WHEN** 重複執行同一查詢
- **THEN** 兩次排序 MUST 相同

#### Scenario: 檢索證據記錄融合設定

- **GIVEN** 一次 `hybrid_rerank` 檢索
- **WHEN** 產生檢索證據
- **THEN** MUST 記錄設定版本、門檻版本與 tokenizer version

#### Scenario: v1 門檻不變

- **GIVEN** 已發布新門檻版本
- **WHEN** 比對 `kb-threshold-v1`
- **THEN** 其內容 MUST 與變更前相同

---

### Requirement: Lexical 降級 MUST 可觀測且 bm25_only 以 typed error 失敗

lexical 能力不可用（probe 失敗、索引不存在、查詢錯誤）或索引過期（tokenizer version 不符或 coverage 未達 100%）時：`hybrid` MUST 退回 `vector_only` 判定，`hybrid_rerank` MUST 退回 `vector_rerank` 判定，並 MUST 在檢索證據記錄 `LEXICAL_UNAVAILABLE` 或 `LEXICAL_INDEX_STALE`；`bm25_only` MUST 以對應的 typed error 失敗，MUST NOT 退回 vector。embedding 失敗 MUST 維持失敗，MUST NOT 降級為只用 BM25。逾時與取消 MUST 回傳 typed 結果，MUST NOT 回傳部分結果作為成功。lexical 降級 MUST NOT 被靜默處理。

#### Scenario: 索引過期

- **GIVEN** 索引的 tokenizer version 與目前執行環境不同
- **WHEN** 以 `hybrid` 檢索
- **THEN** 檢索 MUST 以 vector 路徑完成
- **AND** 檢索證據 MUST 記錄 `LEXICAL_INDEX_STALE`

#### Scenario: bm25_only 遇到 lexical 不可用

- **GIVEN** lexical 能力標示為不可用
- **WHEN** 以 `bm25_only` 檢索
- **THEN** MUST 以可辨識的 typed error 失敗

#### Scenario: embedding 失敗

- **GIVEN** embedding 供應商錯誤
- **WHEN** 以 `hybrid` 檢索
- **THEN** 檢索 MUST 失敗，MUST NOT 只以 BM25 結果回傳成功

#### Scenario: 逾時

- **GIVEN** lexical 召回或融合超過 timeout
- **WHEN** 檢索結束
- **THEN** MUST 回傳 typed timeout，MUST NOT 回傳部分結果作為成功

#### Scenario: 取消

- **GIVEN** 檢索在 lexical 召回進行中被取消
- **WHEN** 檢索結束
- **THEN** MUST 回傳 typed cancelled，MUST NOT 繼續呼叫 rerank

#### Scenario: rerank 與 lexical 同時降級

- **GIVEN** `hybrid_rerank` 中 lexical 不可用且 rerank 也失敗
- **WHEN** 檢索完成
- **THEN** 檢索證據 MUST 同時記錄 lexical 降級原因與既有 rerank 降級原因

---

### Requirement: Lexical backfill MUST 不呼叫模型且可續跑

系統 MUST 提供對既有 chunk 建立 lexical 索引的 backfill 操作。backfill MUST 只使用已儲存的 chunk 內容，MUST NOT 呼叫 embedding、rerank 或任何模型。backfill MUST 冪等、可續跑、只處理指定 tenant，完成後 MUST 回報 coverage。中斷或取消時 MUST NOT 留下半寫入的 chunk 索引。

#### Scenario: 完成 backfill

- **GIVEN** 一個已有 chunk 但沒有 lexical 索引的 tenant
- **WHEN** 執行 backfill
- **THEN** 該 tenant 的 coverage MUST 為 100%
- **AND** 期間 MUST NOT 有任何模型呼叫

#### Scenario: 重複執行

- **GIVEN** 已完成 backfill 的 tenant
- **WHEN** 再次執行 backfill
- **THEN** postings 與統計 MUST 與第一次相同

#### Scenario: 中途取消

- **GIVEN** backfill 執行中被取消
- **WHEN** 程序結束
- **THEN** 每個 chunk MUST 是有完整索引或完全沒有索引
- **AND** 再次執行 MUST 能完成剩餘 chunk

