## ADDED Requirements

### Requirement: chain-eval 產出以版本化模型做 Runtime Validation

Python 評測分析套件 MUST 以版本化資料模型讀取 chain-eval 的 run 檔與 provenance 檔，涵蓋 deterministic 與 live 兩種 mode。必要欄位缺失、型別錯誤，或封閉集合欄位（mode、run 狀態、案例狀態、split、路由、操作結果）出現未知值時，MUST 以非零狀態結束，錯誤訊息 MUST 包含檔案路徑與欄位路徑。封閉集合 MUST 以 TS 評測的定義為唯一來源。未知的新增欄位 MUST 被容許且不影響計算。套件 MUST NOT 修改任何輸入檔。指定結果目錄時，run 探索 MUST 能找到 chain-eval 的 run 檔並辨識其評測類型；既有 kb-eval 與 research-eval run 的探索結果 MUST 不變。

#### Scenario: 探索 chain-eval 結果目錄

- **GIVEN** 使用者指定 commerce 評測的結果根目錄，其中每個 run 目錄只有一個不含策略後綴的 run 檔
- **WHEN** 套件探索該目錄
- **THEN** 每個 chain-eval run 都被找到並辨識為 chain-eval
- **AND** 同時指定 kb-eval 與 research-eval 結果目錄時，這兩類找到的 run 與擴充前相同

#### Scenario: 合法的 chain-eval run

- **GIVEN** 一個已錄的 chain-eval live run 目錄
- **WHEN** 套件讀取該目錄
- **THEN** 讀取成功，輸入檔內容與修改時間不變

#### Scenario: 未知的路由值

- **GIVEN** 一個 chain-eval run 的某輪路由為未知值
- **WHEN** 套件讀取該檔
- **THEN** 以非零狀態結束，錯誤訊息包含檔名、該輪的欄位路徑與未知值

#### Scenario: 必要欄位缺失

- **GIVEN** 一個 chain-eval run 的某題缺少狀態欄位
- **WHEN** 套件讀取該檔
- **THEN** 以非零狀態結束，錯誤訊息包含檔名與欄位路徑

#### Scenario: 未完成的 run

- **GIVEN** 一個 chain-eval run 的狀態為未完成
- **WHEN** 套件讀取該檔
- **THEN** 讀取成功並保留其狀態，後續比較與門檻判定 MUST 能辨識它不可發布

### Requirement: chain-eval 摘要重算必須與 TS 摘要一致

套件 MUST 由逐題、逐輪資料獨立重算 chain-eval 摘要，並與 TS 產生的摘要逐項比對。比對範圍、誤差規則與例外清單規則 MUST 與既有 kb-eval／research-eval parity 相同：計數與延遲 percentile 完全相同，比率絕對誤差 MUST NOT 超過 `1e-9`，欄位集合不同即視為不一致。全部已錄的 chain-eval run 都 MUST 通過，或列在具名且附原因的例外清單中。既有 kb-eval 與 research-eval 的 parity 結果 MUST 保持不變。

#### Scenario: 全部已錄 chain-eval run 一致

- **GIVEN** repo 中全部已錄的 chain-eval run
- **WHEN** 執行一致性檢查
- **THEN** 每個 run、每個 split、每個指標都一致，程序以零狀態結束

#### Scenario: 摘要被竄改

- **GIVEN** 一個 chain-eval run 的 test split citation accuracy 被改成與逐題資料不符的值
- **WHEN** 執行一致性檢查
- **THEN** 以非零狀態結束，輸出評測類型、split、指標名稱、TS 值與 Python 值

#### Scenario: 空集合

- **GIVEN** 某 split 沒有 abstain 題目
- **WHEN** 重算摘要
- **THEN** 該指標的空集合處理與 TS 相同，不拋出除以零錯誤

#### Scenario: 既有評測不受影響

- **GIVEN** 已錄的 kb-eval 與 research-eval run
- **WHEN** 加入 chain-eval 支援後執行一致性檢查
- **THEN** 結果與加入前相同

### Requirement: chain-eval 跨 run 比較

套件的跨 run 比較 MUST 支援 chain-eval，行為與既有 kb-eval 比較相同：資料集版本不同時預設拒絕；報告包含 provenance 對照（缺少的欄位顯示為「未記錄」）、TS 摘要全部葉節點在各 split 的數值與相對基準的差異、樣本數與小樣本提醒；報告 MUST NOT 包含逐題訊息、回答或證據全文。比較不同評測類型的 run MUST 以非零狀態結束。

#### Scenario: chain-eval 模型比較

- **GIVEN** 兩個同資料集版本的 chain-eval live run，生成模型分別為 `qwen3.7-plus` 與 `qwen3.5-flash`
- **WHEN** 產生比較報告
- **THEN** 報告列出兩者的生成模型、各指標數值與差異、樣本數

#### Scenario: 混合評測類型

- **GIVEN** 一個 kb-eval run 與一個 chain-eval run
- **WHEN** 產生比較報告
- **THEN** 以非零狀態結束並指出評測類型不同，不產生報告檔

#### Scenario: 舊 run 缺少新 provenance 欄位

- **GIVEN** 基準 chain-eval run 的 provenance 沒有 thinking 與 endpoint 欄位
- **WHEN** 產生比較報告
- **THEN** 這兩個欄位在該 run 顯示為「未記錄」，不推測補值

### Requirement: 門檻判定指令

套件 MUST 提供門檻判定指令，輸入一個基準 run、一個候選 run 與一份版本化門檻定義，輸出機器可讀與人類可讀的判定結果。exit code MUST 區分 `PASS`、`FAIL`、`INCONCLUSIVE` 與輸入錯誤。判定 MUST 只使用 run 檔內的摘要與 provenance，MUST NOT 呼叫模型、網路或資料庫。相同輸入 MUST 產生位元組相同的輸出，輸出 MUST NOT 含執行當下的時間戳，並 MUST 以暫存檔加原子改名寫入。門檻定義檔 MUST 經 schema 驗證：「必須等於」規則 MUST 帶參考值且不帶容差，「不得下降／不得上升」規則 MUST 帶非負容差且不帶參考值，kb-eval 規則 MUST 指定檢索策略，chain-eval 規則 MUST NOT 指定。版本缺失、規則方向未知、欄位組合不合法、指標路徑不存在，或規則引用基準值為 null 的指標時，MUST 以輸入錯誤結束。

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
