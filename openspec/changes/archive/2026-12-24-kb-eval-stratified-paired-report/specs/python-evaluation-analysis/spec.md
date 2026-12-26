## ADDED Requirements

### Requirement: kb-eval 切片 MUST 只由題目設計屬性定義

kb-eval 切片配對報告 MUST 只以每題已記錄的設計屬性定義切片：split、來源類別與標籤。報告 MUST 對 dev 與 test 各自產生下列切片：該 split 整體、每個來源類別、每個標籤，以及每個來源類別與每個標籤的組合。切片值 MUST 由輸入 run 的題目屬性取得，MUST NOT 依賴寫死的標籤或來源清單。沒有來源類別的題目 MUST 歸入未分類，MUST NOT 被推測為人工。切片的題目集合 MUST NOT 使用任何 run 結果欄位定義，例如檢索模式、是否拒答、分數或延遲。每個指標的適用母體 MUST 沿用既有計分定義（例如 Recall@5 只計可回答題、拒答正確率只計拒答題、引用正確率只計可回答且已回答的題目、執行失敗的題目不計入任何分母）；因此同一切片中，同一指標的兩側樣本數可以不同，報告 MUST 分別列出。切片與指標 MUST 以決定性順序輸出。

同一題在所有輸入 run（兩側全部重複）中的 split、`expectedKind`、來源類別與標籤 MUST 完全相同；不同時 MUST 以非零狀態結束、列出第一個不一致的題目識別與欄位，且不寫出報告。報告 MUST 對每個切片列出共同題數、可回答題數與拒答題數。一題可屬於多個標籤時，報告 MUST 說明切片會重疊、加總不等於總題數。只有一側存在的題目 MUST NOT 進入任何切片，並 MUST 在報告中列出兩側各自獨有的題數。

#### Scenario: 由資料取得切片

- **GIVEN** 兩側各 3 個 kb-eval-v2 run，test split 含 `sku_lookup`、`near_miss` 等 7 個標籤與人工、模板兩種來源
- **WHEN** 產生切片配對報告
- **THEN** test 的切片 MUST 包含整體、2 個來源類別、7 個標籤，以及存在題目的來源 × 標籤組合
- **AND** 每個切片 MUST 列出共同題數、可回答題數與拒答題數

#### Scenario: 全部為拒答題的切片

- **GIVEN** `near_miss` 切片全部是拒答題
- **WHEN** 產生切片配對報告
- **THEN** 該切片的 Recall@5 與 MRR MUST 為不適用，樣本數為 0
- **AND** 該切片的拒答正確率 MUST 以拒答題計算

#### Scenario: 題目屬性不一致

- **GIVEN** 同一題在 baseline 第 2 個 run 的標籤與其他 run 不同
- **WHEN** 產生切片配對報告
- **THEN** MUST 以非零狀態結束並列出該題目識別與標籤欄位
- **AND** 目標位置 MUST 沒有報告檔

#### Scenario: 舊 run 沒有來源類別

- **GIVEN** 輸入 run 的題目沒有記錄來源類別
- **WHEN** 產生切片配對報告
- **THEN** 這些題目 MUST 列入未分類切片，MUST NOT 列入人工切片

---

### Requirement: kb-eval 切片報告 MUST 只報告、不判定

切片配對報告 MUST 對每個切片的每個共同比率指標輸出：兩側樣本數、兩側點估計與 95% 區間、配對差異與差異 95% 區間、bootstrap 次數與種子。區間計算 MUST 沿用既有逐題 percentile bootstrap、同一組重抽索引與多次 run 平均規則。種子 MUST 可由輸入 run、指標與切片決定性推導，或由呼叫端指定。

任一側樣本數低於最小樣本數時，該格 MUST 標記「區間僅供參考」。最小樣本數 MUST 可由呼叫端指定，未指定時 MUST 使用既有統計報告的預設值，且報告 MUST 記錄實際使用的值。任一側樣本數為 0 時，該側 MUST 標記不適用且 MUST NOT 輸出點估計與區間，該格 MUST NOT 輸出配對差異與差異區間；另一側樣本數大於 0 時，MUST 照常輸出該側的點估計與區間。bootstrap 略過比例超過既有不穩定門檻時，MUST 沿用既有「不穩定」標記。

報告 MUST 在開頭列出比較次數，即兩側樣本數皆大於 0 而輸出差異區間的格數（包含標記「不穩定」的格），並 MUST 註明「未做多重比較校正，切片結果僅供診斷，不構成門檻判定或提升判定」。報告 MUST NOT 含 verdict、`pass`、`fail` 或 `insufficient_sample` 等判定狀態；成功產生報告時結束碼 MUST 為 0，MUST NOT 隨指標數值改變。報告 MUST 沿用既有「共用來源題目可能相關、逐題重抽可能低估變異」註記，並列出兩側 run 數；run 數少於 3 時 MUST 沿用既有「單次或重複不足」標示。報告 MUST NOT 包含題目、回答、證據全文、API Key 或完整 endpoint URL。

#### Scenario: 產生切片配對報告

- **GIVEN** 兩側各 3 個同策略的 kb-eval-v2 run
- **WHEN** 產生切片配對報告
- **THEN** 每個切片的每個共同比率指標 MUST 有兩側樣本數、點估計、區間、配對差異與差異區間
- **AND** 報告開頭 MUST 列出比較次數與未做多重比較校正的說明
- **AND** 結束碼 MUST 為 0

#### Scenario: 小樣本切片

- **GIVEN** 最小樣本數為 30，某切片可回答題為 11
- **WHEN** 產生切片配對報告
- **THEN** 該切片 Recall@5 的區間 MUST 標記「區間僅供參考」
- **AND** 報告 MUST NOT 對該切片輸出任何判定狀態

#### Scenario: 單側樣本數為 0

- **GIVEN** 某切片中 baseline 在所有 run 都對可回答題拒答，使引用正確率的 baseline 樣本數為 0，candidate 樣本數大於 0
- **WHEN** 產生切片配對報告
- **THEN** 該格 baseline MUST 標記不適用且沒有點估計與區間
- **AND** 該格 candidate MUST 輸出自己的點估計與 95% 區間
- **AND** 該格 MUST NOT 輸出配對差異與差異區間，且 MUST NOT 計入比較次數

#### Scenario: 差異明顯也不判定

- **GIVEN** 某切片的配對差異 95% 區間上界小於 -0.10
- **WHEN** 產生切片配對報告
- **THEN** 結束碼 MUST 仍為 0，報告 MUST NOT 含 `fail` 或 verdict

#### Scenario: 種子可重現

- **GIVEN** 相同輸入 run、相同 bootstrap 次數且未指定種子
- **WHEN** 兩次產生切片配對報告
- **THEN** 兩份報告的區間 MUST 完全相同
- **AND** 兩份報告的切片與指標排列順序 MUST 完全相同

#### Scenario: 非 kb-eval 輸入

- **GIVEN** 輸入為 chain-eval 或 research-eval run
- **WHEN** 產生切片配對報告
- **THEN** MUST 以非零狀態結束並說明只支援 kb-eval，且不寫出報告

#### Scenario: 中斷

- **GIVEN** 切片配對報告寫入途中收到中斷訊號
- **WHEN** 程序結束
- **THEN** 目標位置 MUST 沒有不完整的報告檔
- **AND** 輸入 run 檔 MUST 未被修改

#### Scenario: 長時間計算

- **GIVEN** 指令為不需網路的本機離線計算，沒有內建逾時
- **WHEN** 呼叫端以外部逾時終止程序
- **THEN** MUST 與中斷相同，不留下不完整報告檔

#### Scenario: 輸出位置已存在

- **GIVEN** 指定的報告輸出位置已有檔案
- **WHEN** 產生切片配對報告
- **THEN** MUST 以非零狀態結束且不覆寫既有檔案

---

### Requirement: kb-eval 切片報告的跨策略比較 MUST 沿用明確 mapping

兩側策略相同時，切片配對報告 MUST 沿用既有配對比較的分組、執行身分與資料集對齊檢查。兩側策略不同時，MUST 由呼叫端提供明確的 baseline 策略與 candidate 策略對應，並 MUST 沿用既有跨策略配對比較的 mapping 規則與全部檢查（允許的策略組合、執行身分、凍結資料集雜湊、baseline 指紋、題目母體與分層一致、lexical 降級拒絕）。切片報告 MUST NOT 新增允許的策略組合，MUST NOT 由程式推測對應。使用 mapping 時，報告 MUST 標示兩側策略，並 MUST 對全部共同比率指標與全部切片輸出結果，而不只輸出門檻判定使用的指標。`cross_lingual` 切片 MUST 標示為未翻譯原始問題的結果，MUST NOT 被描述為線上跨語言品質。

#### Scenario: hybrid 對 vector_only 的切片報告

- **GIVEN** 3 個 `hybrid` run、3 個 `vector_only` baseline run 與 mapping `vector_only → hybrid`
- **WHEN** 產生切片配對報告
- **THEN** 報告 MUST 標示兩側策略，並列出每個切片的全部共同比率指標

#### Scenario: 缺少 mapping

- **GIVEN** 兩側策略不同且未提供 mapping
- **WHEN** 產生切片配對報告
- **THEN** MUST 以非零狀態結束且不寫出報告

#### Scenario: 不允許的策略組合

- **GIVEN** mapping 為 `vector_only → vector_rerank`
- **WHEN** 產生切片配對報告
- **THEN** MUST 以非零狀態結束並指出該 mapping，且不寫出報告

#### Scenario: 執行身分不同

- **GIVEN** 候選側生成模型與 baseline 不同
- **WHEN** 以 mapping 產生切片配對報告
- **THEN** MUST 以非零狀態結束並列出生成模型欄位
