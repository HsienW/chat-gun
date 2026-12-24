## ADDED Requirements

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
