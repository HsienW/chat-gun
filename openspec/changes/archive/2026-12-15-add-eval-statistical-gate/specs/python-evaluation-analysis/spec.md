## ADDED Requirements

### Requirement: 統計摘要 MUST 為比率指標提供 bootstrap 信賴區間

套件 MUST 能對 kb-eval、chain-eval 與 research-eval 的 run 產生統計摘要。每個 split（kb-eval 另依檢索設定、research-eval 另依臂）的每個比率指標 MUST 列出點估計、95% 信賴區間、有效樣本數 n、重抽次數與亂數種子。區間 MUST 以 percentile bootstrap 計算：kb-eval 與 research-eval 以題目為抽樣單位，chain-eval 以案例為抽樣單位。每次重抽後的指標 MUST 以該指標在 TS 摘要中的彙總方式重算，統計摘要 MUST NOT 重新定義指標。有效樣本數 MUST 是該指標分母有貢獻的抽樣單位數。計數與延遲類指標 MUST 標示為不適用區間。n 為 0 時區間 MUST 為 null 並標示不適用。n 小於所引用門檻規則的最小樣本數，或未引用門檻且 n 小於 30 時，MUST 標示「區間僅供參考」。重抽中分母為 0 的次數 MUST 被略過並計數；略過比例超過 5% 時，區間 MUST 標示為不穩定。統計摘要 MUST NOT 呼叫模型、網路或資料庫，相同輸入與種子 MUST 產生位元組相同的輸出，並 MUST 以暫存檔加原子改名寫入。報告 MUST NOT 包含題目、回答、證據全文、API Key 或完整 endpoint URL。

#### Scenario: kb-eval 單一 run 的區間

- **GIVEN** 一個完成且可發布的 kb-eval run，test split 有 40 題已回答的可回答題
- **WHEN** 產生統計摘要
- **THEN** test 的 citation accuracy 列出點估計、95% 區間、n = 40、重抽次數與種子
- **AND** 點估計 MUST 等於 TS 摘要中的同一指標值

#### Scenario: chain-eval 以案例重抽

- **GIVEN** 一個 chain-eval run，dev split 有 2 個多輪案例
- **WHEN** 產生統計摘要
- **THEN** 重抽單位 MUST 是案例，同案例的多輪一起被抽出
- **AND** 區間 MUST 標示「區間僅供參考」

#### Scenario: 指標分母為 0

- **GIVEN** 某 split 沒有任何已回答的可回答題
- **WHEN** 產生統計摘要
- **THEN** 該指標的 n 為 0，區間為 null 並標示不適用

#### Scenario: 重抽常出現分母為 0

- **GIVEN** 某指標 n = 3，重抽中超過 5% 的次數沒有可計分題目
- **WHEN** 產生統計摘要
- **THEN** 區間 MUST 標示為不穩定，並列出略過次數

#### Scenario: 計數類指標

- **GIVEN** chain-eval 的 forbidden result 次數
- **WHEN** 產生統計摘要
- **THEN** 該指標 MUST 標示為不適用區間，只列點值

#### Scenario: 輸入 run 不可發布

- **GIVEN** 一個狀態為未完成的 run
- **WHEN** 產生統計摘要
- **THEN** MUST 以非零狀態結束並指出該 run，不寫出輸出

#### Scenario: 重複產生

- **GIVEN** 相同的輸入 run 與種子
- **WHEN** 連續產生兩次統計摘要
- **THEN** 兩份輸出位元組相同

#### Scenario: 產生途中被中斷

- **GIVEN** 統計摘要寫入途中收到中斷訊號
- **WHEN** 程序結束
- **THEN** 目標位置沒有不完整的輸出檔，既有同名檔案保持原內容

---

### Requirement: 同題配對比較 MUST 以配對差異區間呈現

套件 MUST 能對兩個同評測類型、同資料集版本與內容雜湊的 run（或 run 組）產生同題配對比較。比較 MUST 以題目識別配對（chain-eval 以案例識別），只在兩側共同的題目上計算，並 MUST 列出只在單側出現的題目識別與所屬側。每個比率指標 MUST 列出兩側點估計、差異（候選減基準）、差異的配對 bootstrap 95% 區間與共同題數。逐題二元結果 MUST 另列不一致題數：基準正確而候選錯誤的題數、基準錯誤而候選正確的題數，以及兩組題目識別。逐題二元結果 MUST 只包含逐題結果中以布林記錄正確與否的計分欄位：kb-eval 為拒答判定是否正確；chain-eval 為案例內全部輪次是否通過（輪次層級的路由、回答、操作正確與否只列不一致計數，不計區間）；research-eval 為引用驗證、無來源拒答判定與澄清判定是否通過。欄位範圍 MUST 有單一來源；run 檔缺少某欄位時該欄位不列，不得推測補值。research-eval 每個 run 即一個臂，臂之間的比較 MUST 經由本配對比較。共同題目為空、評測類型不同、資料集版本或內容雜湊不同時，MUST 以非零狀態結束且不寫出報告。輸出 MUST 符合統計摘要的 deterministic、原子寫入與內容限制。

#### Scenario: 兩個模型在同一批題目上比較

- **GIVEN** 兩個 kb-eval-v2 run，生成模型分別為 `qwen-plus` 與 `qwen3.5-flash`，題目集合相同
- **WHEN** 產生配對比較
- **THEN** 每個比率指標列出差異與 95% 區間、共同題數
- **AND** correct 欄位列出兩類不一致題數與題目識別

#### Scenario: 題目集合不完全相同

- **GIVEN** 候選 run 少了 2 題
- **WHEN** 產生配對比較
- **THEN** 只在共同題目上計算，並列出缺少的 2 題識別與所屬側

#### Scenario: 共同題目為空

- **GIVEN** 兩個 run 沒有任何相同的題目識別
- **WHEN** 產生配對比較
- **THEN** MUST 以非零狀態結束且不寫出報告

#### Scenario: 資料集內容雜湊不同

- **GIVEN** 兩個 run 的資料集內容雜湊不同
- **WHEN** 產生配對比較
- **THEN** MUST 以非零狀態結束並列出兩個雜湊

#### Scenario: research-eval 兩個臂比較

- **GIVEN** 同一資料集的 research-eval rule 臂與 rerank 臂各一個 run
- **WHEN** 產生配對比較
- **THEN** 以題目識別配對，列出引用驗證通過率的差異區間與兩類不一致題數

#### Scenario: chain-eval 案例層級不一致

- **GIVEN** 兩個 chain-eval run，某案例在基準全部輪次通過、在候選有一輪失敗
- **WHEN** 產生配對比較
- **THEN** 該案例計入「基準正確而候選錯誤」，失敗輪次的欄位另列於輪次層級不一致計數

#### Scenario: 比較途中被中斷

- **GIVEN** 配對比較寫入途中收到中斷訊號
- **WHEN** 程序結束
- **THEN** 目標位置沒有不完整的報告檔

---

### Requirement: 統計摘要與配對比較 MUST 支援重複 run 組

統計摘要與配對比較的每一側 MUST 能接受 N≥1 個 run。同一側的 run MUST 執行身分完全相同；kb-eval 的執行身分欄位 MUST 與檢索評測規格「重複執行基準」的定義一致。chain-eval 的執行身分 MUST 包含：資料集版本、指標定義版本、mode、語料版本、訂單 fixture 版本、graph 識別、意圖／政策／訂單請求 prompt 版本、embedding 模型與 embedding space、rerank 模型、生成溫度、各生成用途的設定模型、provider 回報模型、thinking 設定、LLM provider、endpoint 主機、judge 模型、門檻版本與設定版本。research-eval 的執行身分 MUST 包含：資料集版本、runner 版本、ranking、rerank 與 citation guard 是否啟用、planner 與 synthesis 模型、各生成用途的設定模型、provider 回報模型、thinking 設定、LLM provider、endpoint 主機、rerank 模型與設定版本。執行身分 MUST NOT 包含日期、run 識別、執行次數與延遲。各評測的欄位清單 MUST 各有單一來源。兩側都未記錄的欄位視為相同、只有一側記錄則視為不同。身分不同時 MUST 以非零狀態結束並列出不同的欄位與 run。每題 MUST 先對該側 N 個 run 彙總，再對題目重抽；某題只在部分 run 可計分時，只用可計分的 run 彙總，全部不可計分時該題不計入 n。報告 MUST 列出 N、每個指標的 run 間最小值、最大值與範圍；N≥3 時標示「含重複」，N<3 時標示「單次或重複不足」。

#### Scenario: 每側三個 run

- **GIVEN** 基準與候選各 3 個執行身分相同的 kb-eval run
- **WHEN** 產生配對比較
- **THEN** 每題以 3 次結果彙總後再重抽，報告標示「含重複（N=3）」並列出 run 間範圍

#### Scenario: 同側執行身分不同

- **GIVEN** 候選側兩個 run 的 provider 回報模型不同
- **WHEN** 產生配對比較
- **THEN** MUST 以非零狀態結束，列出不同的欄位與 run

#### Scenario: 某題只在部分 run 可計分

- **GIVEN** 一題在 3 個 run 中有 1 次被拒答，該次 citation 分母為 0
- **WHEN** 產生統計摘要
- **THEN** 該題的 citation 只用另外 2 個 run 彙總，仍計入 n

#### Scenario: 單一 run

- **GIVEN** 每側只有 1 個 run
- **WHEN** 產生統計摘要
- **THEN** 報告標示「單次或重複不足」，run 間範圍標示不適用

---

### Requirement: 既有 C1 判定 MUST 能以新門檻定義離線重判且不改動原紀錄

套件 MUST 能以 `c1-threshold-v2` 對既有 C1 判定所用的基準與候選 run 重新判定，輸出到新的目錄。重判 MUST NOT 修改既有判定輸出、Master 決策紀錄或任何 run 檔；目標目錄已存在時 MUST 拒絕寫入。重判報告開頭 MUST 標明：這是事後套用新定義的分析，不改變當時的決策；舊基準模型只作歷史紀錄。缺少指標定義版本的 chain-eval run MUST 依舊定義計算，citation 相關規則 MUST 標註為 evidence precision。

#### Scenario: 重判 C1 kb fallback

- **GIVEN** `c1-kb-fallback-2026-12-04-019` 的基準與候選 run
- **WHEN** 以 `c1-threshold-v2` 重判
- **THEN** 新目錄中的判定結果列出每條規則的狀態、n、點估計與區間
- **AND** 原 `gate/` 目錄與 `master-decision.md` 內容與修改時間不變

#### Scenario: 目標目錄已存在

- **GIVEN** 重判的目標目錄已存在
- **WHEN** 執行重判
- **THEN** MUST 以非零狀態結束且不寫入任何檔案

#### Scenario: 舊定義 chain run

- **GIVEN** 缺少指標定義版本的 chain-eval run
- **WHEN** 重判
- **THEN** citation 規則以舊定義計算，並在報告中標註為 evidence precision

## MODIFIED Requirements

### Requirement: 門檻判定指令

套件 MUST 提供門檻判定指令，輸入一個基準 run、一個候選 run 與一份版本化門檻定義，輸出機器可讀與人類可讀的判定結果。門檻定義版本支援逐題統計判定時，基準與候選的每一側 MAY 是一組執行身分相同的 run。exit code MUST 區分 `PASS`、`FAIL`、`INCONCLUSIVE` 與輸入錯誤。判定 MUST 只使用 run 檔內的摘要、逐題結果與 provenance，MUST NOT 呼叫模型、網路或資料庫；逐題結果 MUST 只在門檻定義的規則需要樣本數或區間時讀取。相同輸入 MUST 產生位元組相同的輸出，輸出 MUST NOT 含執行當下的時間戳，並 MUST 以暫存檔加原子改名寫入。門檻定義檔 MUST 經 schema 驗證：「必須等於」規則 MUST 帶參考值且不帶容差，「不得下降／不得上升」規則 MUST 帶非負容差且不帶參考值，kb-eval 規則 MUST 指定檢索策略，chain-eval 規則 MUST NOT 指定。版本缺失、規則方向未知、欄位組合不合法、指標路徑不存在，或規則引用基準值為 null 的指標時，MUST 以輸入錯誤結束。既有門檻定義版本的判定輸出 MUST 與本變更前位元組相同。不論門檻定義版本或每側 run 數，「門檻判定 MUST 拒絕跨指標定義版本比較」的檢查 MUST 照常適用：任一側含不同指標定義版本的 chain-eval run 時 MUST 以輸入錯誤結束。

#### Scenario: 判定通過

- **GIVEN** 候選 run 的所有門檻指標都在容差內
- **WHEN** 執行門檻判定指令
- **THEN** 輸出 verdict `PASS` 與每條規則的明細，exit code 對應 `PASS`

#### Scenario: 判定失敗

- **GIVEN** 候選 run 有一條規則超出容差
- **WHEN** 執行門檻判定指令
- **THEN** 輸出 verdict `FAIL`，列出失敗的規則，exit code 對應 `FAIL`

#### Scenario: 候選 run 不可發布

- **GIVEN** 候選 run 狀態為未完成
- **WHEN** 執行門檻判定指令
- **THEN** 以輸入錯誤結束並指出原因，不輸出 `PASS`

#### Scenario: 門檻定義無效

- **GIVEN** 門檻定義檔缺少版本號
- **WHEN** 執行門檻判定指令
- **THEN** 以輸入錯誤結束並指出欄位路徑

#### Scenario: 必須等於規則缺參考值

- **GIVEN** 一條「必須等於」規則沒有參考值，或同時帶了容差
- **WHEN** 執行門檻判定指令
- **THEN** 以輸入錯誤結束並指出該規則

#### Scenario: kb-eval 規則缺少策略

- **GIVEN** 一條 kb-eval 規則沒有指定檢索策略
- **WHEN** 執行門檻判定指令
- **THEN** 以輸入錯誤結束並指出該規則

#### Scenario: 重複執行

- **GIVEN** 相同的輸入 run 與門檻定義
- **WHEN** 連續執行兩次判定
- **THEN** 兩份輸出位元組相同

#### Scenario: 執行中被中斷

- **GIVEN** 判定輸出寫入途中收到中斷訊號
- **WHEN** 程序結束
- **THEN** 目標路徑沒有不完整的輸出檔，既有同名檔案保持原內容

#### Scenario: 既有門檻版本輸出不變

- **GIVEN** 既有 C1 判定使用的 run 與 `c1-threshold-v1`
- **WHEN** 以本變更後的指令重新執行判定
- **THEN** 輸出 MUST 與既有判定輸出位元組相同

#### Scenario: v2 判定仍拒絕跨指標定義版本

- **GIVEN** `c1-threshold-v2`，基準為缺少指標定義版本的 chain-eval run，候選為 `chain-metric-v2` run
- **WHEN** 執行門檻判定指令
- **THEN** 以輸入錯誤結束且不寫出 verdict

#### Scenario: 逐題結果缺失

- **GIVEN** 門檻定義含需要樣本數的規則，而 run 檔缺少該 split 的逐題結果
- **WHEN** 執行門檻判定指令
- **THEN** 以輸入錯誤結束並指出 run 與欄位路徑
