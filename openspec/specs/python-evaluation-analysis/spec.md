# python-evaluation-analysis Specification

## Purpose
TBD - created by archiving change python-evaluation-comparison. Update Purpose after archive.
## Requirements
### Requirement: 評測產出以版本化模型做 Runtime Validation

Python 評測分析套件 MUST 以版本化的資料模型讀取 kb-eval 與 research-eval 的 run 檔與 provenance 檔。必要欄位缺失、型別錯誤，或封閉集合欄位（狀態、題目類型、split、類別）出現未知值時，MUST 以非零狀態結束，錯誤訊息 MUST 包含檔案路徑與欄位路徑。未知的新增欄位 MUST 被容許且不影響計算。套件 MUST 只讀取使用者指定的 run 目錄，MUST NOT 修改任何輸入檔。

#### Scenario: 合法的 run 檔

- **GIVEN** 一個已錄的 kb-eval run 目錄，含 run 檔與 provenance 檔
- **WHEN** 套件讀取該目錄
- **THEN** 讀取成功，輸入檔內容與修改時間不變

#### Scenario: 必要欄位缺失

- **GIVEN** 一個 run 檔的某題缺少 `latencyMs`
- **WHEN** 套件讀取該檔
- **THEN** 以非零狀態結束，錯誤訊息包含檔名與該題的欄位路徑

#### Scenario: 封閉集合出現未知值

- **GIVEN** 一個 run 檔的某題 `split` 為未知值
- **WHEN** 套件讀取該檔
- **THEN** 以非零狀態結束並指出未知值，不把該題歸入任何既有 split

#### Scenario: 未知的新增欄位

- **GIVEN** 一個 run 檔含有模型未定義的新欄位
- **WHEN** 套件讀取並重算摘要
- **THEN** 讀取成功，計算結果與沒有該欄位時相同

### Requirement: 重算摘要必須與 TS 摘要一致

套件 MUST 由逐題資料獨立重算 run 摘要，並與 run 檔內由 TS 產生的摘要逐項比對。計數類指標與延遲 percentile MUST 完全相同；比率類指標的絕對誤差 MUST NOT 超過 `1e-9`。任一指標不一致時 MUST 以非零狀態結束，並列出評測類型、split、指標名稱、TS 值與 Python 值。指標定義 MUST 以 TS scorer 為唯一來源。比對範圍 MUST 是 TS `summary` JSON 的全部葉節點；TS 只在特定條件下才加入的欄位（例如 research 的 rerank 與 citation guard 摘要），Python MUST 在相同條件下產生、在其他情況下省略，欄位集合不同即視為不一致。全部已錄 run 都 MUST 通過；無法通過的早期 run MUST 列於具名且附原因的例外清單，MUST NOT 以放寬誤差處理。

#### Scenario: 全部已錄 run 一致

- **GIVEN** repo 中全部已錄的 kb-eval 與 research-eval run
- **WHEN** 執行一致性檢查
- **THEN** 每個 run、每個 split、每個指標都一致，程序以零狀態結束

#### Scenario: 摘要被竄改

- **GIVEN** 一個 run 檔的 `summary.test.mrr` 被改成與逐題資料不符的值
- **WHEN** 執行一致性檢查
- **THEN** 以非零狀態結束，輸出 `test`、`mrr`、TS 值與 Python 值

#### Scenario: 浮點加總順序差異

- **GIVEN** Python 與 TS 對同一比率的計算只有小於 `1e-9` 的差異
- **WHEN** 執行一致性檢查
- **THEN** 視為一致

#### Scenario: 條件性欄位

- **GIVEN** 一個沒有 rerank 的 research run，TS `summary` 不含 rerank 摘要
- **WHEN** 重算摘要並比對
- **THEN** Python 摘要同樣不含該欄位，比對通過
- **AND** 若 Python 多產生了該欄位（例如值為 null），比對失敗並指出欄位集合不同

#### Scenario: 空集合

- **GIVEN** 某 split 沒有任何 answerable 題目
- **WHEN** 重算摘要
- **THEN** 該 split 的比率指標與 TS 的空集合處理相同（例如同為 `null` 或同為 0），不拋出除以零錯誤

### Requirement: 跨 run 比較報告

套件 MUST 能以兩個以上同一評測類型的 run 產生比較報告。資料集版本不同時 MUST 拒絕比較並以非零狀態結束，除非使用者以明確選項允許，此時報告 MUST 標示為跨資料集版本比較。報告 MUST 包含各 run 的 provenance 對照（缺少欄位顯示為「未記錄」）、TS `summary` 全部葉節點指標在各 split 的數值與相對基準 run 的差異、每個指標的樣本數，以及小樣本提醒。報告 MUST NOT 包含逐題問題、回答或證據全文。

#### Scenario: 模型比較

- **GIVEN** 兩個同資料集版本的 kb-eval run，生成模型分別為 A 與 B
- **WHEN** 產生比較報告
- **THEN** 報告列出兩者的生成模型、各指標數值與差異、樣本數

#### Scenario: 資料集版本不同

- **GIVEN** 兩個 run 的資料集版本不同
- **WHEN** 未使用允許跨版本的選項而產生比較報告
- **THEN** 以非零狀態結束並指出兩個版本，不產生報告檔

#### Scenario: 舊 run 缺少新 provenance 欄位

- **GIVEN** 一個早期 run 的 provenance 沒有 thinking 與 endpoint 欄位
- **WHEN** 產生比較報告
- **THEN** 這兩個欄位在該 run 顯示為「未記錄」，不推測補值

#### Scenario: 只給一個 run

- **GIVEN** 使用者只指定一個 run
- **WHEN** 產生比較報告
- **THEN** 以非零狀態結束並說明至少需要兩個 run

### Requirement: 離線、deterministic 與原子輸出

套件 MUST NOT 呼叫模型、網路或資料庫，MUST NOT 依賴模型或網路 SDK，MUST NOT 讀取環境 secret 檔。相同輸入 MUST 產生位元組相同的報告；報告 MUST NOT 包含執行當下的時間戳。報告 MUST 先寫入暫存檔再原子性改名；執行中被中斷時 MUST NOT 留下不完整的報告檔。

#### Scenario: 重複執行

- **GIVEN** 相同的輸入 run 與選項
- **WHEN** 連續產生兩次報告
- **THEN** 兩份報告位元組相同

#### Scenario: 執行中被中斷

- **GIVEN** 產生報告的過程中收到中斷訊號
- **WHEN** 程序結束
- **THEN** 目標路徑沒有不完整的報告檔，既有同名檔案保持原內容

#### Scenario: 無網路環境

- **GIVEN** 網路完全不可用
- **WHEN** 執行一致性檢查與比較報告
- **THEN** 兩者行為與有網路時相同

### Requirement: Python 元件有獨立 CI 驗證

repo MUST 提供 Python 套件的 CI 檢查，涵蓋格式與 lint、strict 型別檢查、單元測試與全部已錄 run 的一致性檢查。任一項失敗 MUST 讓該 CI 失敗。Python 套件或評測結果目錄變更時 MUST 觸發此檢查。

#### Scenario: 一致性檢查失敗阻擋合併

- **GIVEN** 一個變更讓某已錄 run 的一致性檢查失敗
- **WHEN** CI 執行
- **THEN** Python CI 失敗並在輸出中列出不一致的指標

#### Scenario: 新增評測結果

- **GIVEN** 一個 PR 新增一個 kb-eval run 目錄
- **WHEN** CI 執行
- **THEN** 該 run 自動納入一致性檢查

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

### Requirement: 重複執行雜訊報告

套件 MUST 能以兩個以上的 kb-eval run 產生重複執行雜訊報告。產生報告前，MUST 確認每個 run 都完成且可發布、通過摘要一致性檢查、屬於同一個資料集版本，並依檢索設定分組後，同組 run 的執行身分完全相同。執行身分的欄位 MUST 與檢索評測規格中的定義一致。任一條件不符時 MUST 以非零狀態結束、列出原因與相關 run，且 MUST NOT 寫出報告檔。每個檢索設定 MUST 至少有兩個 run。

報告 MUST 對每個檢索設定與每個 split 列出：TS 摘要每個葉節點指標的各 run 數值、最小值、最大值、範圍與平均；題數、可回答題數、拒答題數與已回答的可回答題數；以題目平均計算的比率指標的單題解析度，分母為 0 時標示為不適用。只取決於檢索的指標（Recall@5、MRR、降級次數）範圍不為 0 時，MUST 標示為檢索層不確定性，MUST NOT 歸因於生成模型。

報告 MUST 列出逐題結果在不同 run 間不一致的題目，每題包含題目識別、split、來源類別、標籤與不一致的欄位，並依來源類別與標籤計算不穩定題目數。分層計數 MUST 只是計數，MUST NOT 重新定義或計算分層指標。報告 MUST 列出 run 數，並說明範圍不是波動上界、重複執行時間相近可能低估雜訊。報告 MUST NOT 包含題目、回答、證據全文、API Key 或完整 endpoint URL。

#### Scenario: 三個一致的 run

- **GIVEN** 三個 `kb-eval-v2` run，同一檢索設定，執行身分相同且都可發布
- **WHEN** 產生雜訊報告
- **THEN** 報告列出每個指標的三個數值、範圍、樣本數與單題解析度

#### Scenario: 只有一個 run

- **GIVEN** 某檢索設定只有一個 run
- **WHEN** 產生雜訊報告
- **THEN** 以非零狀態結束，說明每個檢索設定至少需要兩個 run，且不寫出報告

#### Scenario: 執行身分不同

- **GIVEN** 兩個 run 的 endpoint 主機不同
- **WHEN** 產生雜訊報告
- **THEN** 以非零狀態結束，列出不同的欄位與 run，且不寫出報告

#### Scenario: 資料集內容雜湊不同

- **GIVEN** 兩個 run 的資料集內容雜湊不同
- **WHEN** 產生雜訊報告
- **THEN** 以非零狀態結束，且不寫出報告

#### Scenario: 輸入含未完成的 run

- **GIVEN** 其中一個 run 有題目因 provider 錯誤或逾時未完成
- **WHEN** 產生雜訊報告
- **THEN** 以非零狀態結束並指出該 run 不可發布

#### Scenario: 檢索指標在重複間不同

- **GIVEN** 兩個 `vector_rerank` run 的 Recall@5 不同
- **WHEN** 產生雜訊報告
- **THEN** 該差異 MUST 標示為檢索層不確定性

#### Scenario: 某題在不同 run 間一次回答、一次拒答

- **GIVEN** 一題可回答題在第 1 個 run 被回答、在第 2 個 run 被拒答
- **WHEN** 產生雜訊報告
- **THEN** 該題列入不穩定題目，並標示拒答欄位不一致及其來源類別與標籤

#### Scenario: 產生報告時被中斷

- **GIVEN** 產生報告的過程中收到中斷訊號
- **WHEN** 程序結束
- **THEN** 目標位置沒有不完整的報告檔，既有同名檔案保持原內容

#### Scenario: 重複產生

- **GIVEN** 相同的輸入 run 與選項
- **WHEN** 連續產生兩次報告
- **THEN** 兩份報告位元組相同

---

### Requirement: 門檻容差與觀測雜訊對照

雜訊報告 MUST 能選擇接受一份版本化門檻定義，並對評測類型為 kb-eval、且檢索設定與 split 都在輸入中的每條規則產生對照。方向為不得下降或不得上升的規則，容差小於觀測範圍時 MUST 標示為容差小於觀測雜訊，否則標示為容差涵蓋觀測雜訊，並同時列出單題解析度。方向為必須等於的規則 MUST 標示為不適用。規則的檢索設定或 split 不在輸入中時 MUST 列為未涵蓋。規則引用的指標不存在於 run 摘要時 MUST 以輸入錯誤結束且不寫出報告。門檻定義本身不合法時 MUST 以輸入錯誤結束。對照 MUST NOT 產生 PASS、FAIL 或 INCONCLUSIVE，也 MUST NOT 修改門檻定義。

#### Scenario: 容差小於觀測雜訊

- **GIVEN** 一條 citation accuracy 不得下降、容差 0 的規則，三個 run 的觀測範圍為 0.06
- **WHEN** 產生含對照的雜訊報告
- **THEN** 該規則標示為容差小於觀測雜訊，並列出範圍與單題解析度

#### Scenario: 容差涵蓋觀測雜訊

- **GIVEN** 一條 Recall@5 不得下降、容差 0.10 的規則，觀測範圍為 0
- **WHEN** 產生含對照的雜訊報告
- **THEN** 該規則標示為容差涵蓋觀測雜訊

#### Scenario: 必須等於的規則

- **GIVEN** 門檻定義含一條方向為必須等於的規則
- **WHEN** 產生對照
- **THEN** 該規則標示為不適用

#### Scenario: 規則不在輸入範圍

- **GIVEN** 一條 chain-eval 規則，或一條檢索設定不在輸入中的 kb-eval 規則
- **WHEN** 產生對照
- **THEN** chain-eval 規則不列入；該 kb-eval 規則列為未涵蓋，不視為錯誤

#### Scenario: 規則引用未知指標

- **GIVEN** 一條 kb-eval 規則引用 run 摘要中不存在的指標
- **WHEN** 產生對照
- **THEN** 以輸入錯誤結束且不寫出報告

#### Scenario: 不產生判定

- **WHEN** 產生含對照的雜訊報告
- **THEN** 報告與程序結束狀態都 MUST NOT 表示 PASS、FAIL 或 INCONCLUSIVE
- **AND** 門檻定義的內容與修改時間不變

### Requirement: chain-eval 摘要重算 MUST 依指標定義版本

套件 MUST 讀取 chain-eval run 檔的指標定義版本，並依該版本重算摘要：缺少版本的 run MUST 以舊定義重算，`citationAccuracy` 以本輪 evidence 全集計算；新版本的 run MUST 以實際引用計算 `citationAccuracy`，並重算 `evidencePrecision`、商品命中率與商品倒數排名。指標定義 MUST 以 TS scorer 為唯一來源。未知的指標定義版本 MUST 以非零狀態結束，錯誤訊息 MUST 包含檔案路徑與欄位路徑。全部已錄 chain-eval run 的 parity 結果 MUST 保持不變。

#### Scenario: 既有 run 的 parity 不變

- **GIVEN** repo 中全部已錄、缺少指標定義版本的 chain-eval run
- **WHEN** 執行一致性檢查
- **THEN** 結果 MUST 與本變更前相同

#### Scenario: 新定義 run 一致

- **GIVEN** 一個以新定義產出的 chain-eval run
- **WHEN** 執行一致性檢查
- **THEN** 引用準確率、evidence precision、商品命中率與商品倒數排名 MUST 全部與 TS 摘要一致

#### Scenario: 未知定義版本

- **GIVEN** 一個 chain-eval run 的指標定義版本為未知值
- **WHEN** 讀取該 run
- **THEN** 套件 MUST 以非零狀態結束並指出欄位路徑

#### Scenario: 新定義 run 缺少逐輪實際引用

- **GIVEN** 一個新定義 run 的某輪缺少實際引用欄位
- **WHEN** 重算摘要
- **THEN** 該輪 MUST 不計入引用準確率，與 TS 的「無法以本定義計分」一致

---

### Requirement: 門檻判定 MUST 拒絕跨指標定義版本比較

門檻判定的基準 run 與候選 run 為 chain-eval 時，兩者的指標定義版本 MUST 相同（缺少版本視為舊定義）。版本不同時 MUST 以輸入錯誤結束，MUST NOT 產生 verdict，錯誤訊息 MUST 列出兩邊的版本。kb-eval 的判定行為 MUST 不變。

#### Scenario: 舊基準對新候選

- **GIVEN** 基準 chain-eval run 缺少指標定義版本，候選 run 為新定義
- **WHEN** 執行門檻判定
- **THEN** MUST 以輸入錯誤結束且不寫出 verdict

#### Scenario: 同版本

- **GIVEN** 基準與候選 chain-eval run 都是新定義
- **WHEN** 執行門檻判定
- **THEN** 判定 MUST 照常執行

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

### Requirement: kb-eval 模型 MUST 接受混合檢索策略

kb-eval run 的版本化模型 MUST 接受 `vector_only`、`vector_rerank`、`bm25_only`、`hybrid` 與 `hybrid_rerank` 五種策略，並 MUST 接受新增的 provenance 欄位（tokenizer version、融合設定、lexical coverage 與降級次數）與新增階段（lexical 召回、融合）。舊 run 缺少新欄位時 MUST 通過驗證並呈現為未量測。未知策略 MUST 以 Runtime Validation 錯誤拒絕。摘要重算 MUST 與 TS 摘要一致。

#### Scenario: 讀取 hybrid run

- **GIVEN** 一個 `hybrid` kb-eval run
- **WHEN** 驗證並重算摘要
- **THEN** 驗證 MUST 通過，重算摘要 MUST 與 TS 摘要一致

#### Scenario: 未知策略

- **GIVEN** 一個策略為未定義值的 run
- **WHEN** 驗證
- **THEN** MUST 以非零狀態結束並指出欄位

#### Scenario: 舊 run

- **GIVEN** 新欄位加入前的 Baseline run
- **WHEN** 驗證
- **THEN** MUST 通過驗證，新欄位呈現為未量測

---

### Requirement: 跨策略配對比較 MUST 使用明確 mapping

兩側策略不同的 kb-eval 配對比較 MUST 由呼叫端提供明確的 baseline 策略與 candidate 策略對應，MUST NOT 由程式推測。同側 run 的執行身分 MUST 除檢索策略外相同；兩側的執行身分 MUST 只允許檢索策略與其衍生欄位（融合設定、tokenizer version、門檻版本與設定版本）不同，其他欄位不同時 MUST 以非零狀態結束並列出欄位。含 lexical 降級的 run MUST 被拒絕。中斷時 MUST NOT 留下不完整輸出。

#### Scenario: hybrid 對 vector_only

- **GIVEN** 3 個 `hybrid` run、3 個 `vector_only` Baseline run 與 mapping `vector_only → hybrid`
- **WHEN** 產生配對比較
- **THEN** 報告 MUST 標示兩側策略並列出配對差異區間

#### Scenario: 缺少 mapping

- **GIVEN** 兩側策略不同且未提供 mapping
- **WHEN** 產生配對比較
- **THEN** MUST 以非零狀態結束且不寫出報告

#### Scenario: 生成模型不同

- **GIVEN** 候選側生成模型與 Baseline 不同
- **WHEN** 產生配對比較
- **THEN** MUST 以非零狀態結束並列出生成模型欄位

#### Scenario: 含 lexical 降級的 run

- **GIVEN** 候選側有一個 run 含 `LEXICAL_INDEX_STALE`
- **WHEN** 產生配對比較
- **THEN** MUST 以非零狀態結束並指出該 run

#### Scenario: 中斷

- **GIVEN** 配對比較寫入途中收到中斷訊號
- **WHEN** 程序結束
- **THEN** 目標位置 MUST 沒有不完整的報告檔

---

### Requirement: kb-hybrid-gate-v1 判定 MUST 沿用最小樣本數與 CI 狀態機

門檻判定指令 MUST 能以 `kb-hybrid-gate-v1` 判定混合檢索比較。規則狀態優先序、`insufficient_sample` 不使整體 `FAIL`、整體 verdict 與結果欄位 MUST 與既有支援最小樣本數的門檻定義相同。定義 MAY 宣告提升方向規則：`ci` 模式下配對差異 95% 區間下界大於 0 為 `pass`、上界不大於 0 為 `fail`、其他為 `inconclusive`。`cross_lingual` 規則 MUST 只能是非劣性方向。判定 MUST 只讀取定義檔中的 `minN`、`minRuns`、容差與判定模式。gate 定義的凍結雜湊不符時 MUST 以輸入錯誤結束且不產生 verdict。

#### Scenario: 樣本足夠且提升

- **GIVEN** test 人工撰寫整體 Recall@5 n=15，每側 3 run，配對差異區間為 [0.05, 0.30]，規則為提升方向
- **WHEN** 執行判定
- **THEN** 該規則 MUST 為 `pass`

#### Scenario: run 數不足

- **GIVEN** 候選側只有 2 個完成的 run，`minRuns` 為 3
- **WHEN** 執行判定
- **THEN** 所有規則 MUST 為 `insufficient_sample`，整體 verdict MUST 為 `INCONCLUSIVE`

#### Scenario: cross_lingual 宣告提升方向

- **GIVEN** gate 定義中 `cross_lingual` 規則宣告提升方向
- **WHEN** 執行判定
- **THEN** MUST 以輸入錯誤結束並指出該規則

#### Scenario: gate 雜湊不符

- **GIVEN** gate 定義內容與凍結紀錄雜湊不同
- **WHEN** 執行判定
- **THEN** MUST 以輸入錯誤結束且不產生 verdict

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

### Requirement: 用量紀錄 MUST 以版本化模型驗證並與 TS 用量摘要重算一致

套件 MUST 以版本化資料模型讀取 run 檔的逐題用量、run 層用量摘要、provenance 的單價表快照，以及 research-eval 的摘要定義版本。這些欄位缺少時 MUST 視為未記錄並照常讀取；存在時，型別錯誤或封閉集合（計價狀態、角色）出現未知值 MUST 以非零狀態結束，錯誤訊息 MUST 包含檔案路徑與欄位路徑。一致性檢查 MUST 依單價表快照與逐次呼叫事實重算每筆金額（逐次換算、無條件進位到最小單位）、計價狀態與 run 層用量摘要的全部葉節點，並與 TS 值完全比對；金額與計數 MUST 完全相同。research-eval 帶新摘要定義版本的 run MUST 重算並比對 P95；缺少版本的 run MUST 依舊定義重算，結果與本變更前相同。既有的指標摘要比對、例外清單與誤差規則 MUST 不變。

#### Scenario: 有用量紀錄的 run 一致

- **GIVEN** 一個帶用量紀錄與單價表快照的 kb-eval run
- **WHEN** 執行一致性檢查
- **THEN** 每筆金額、計價狀態與用量摘要的每個葉節點 MUST 與 TS 值一致

#### Scenario: 金額被竄改

- **GIVEN** 一筆呼叫的金額被改成與單價表與用量不符的值
- **WHEN** 執行一致性檢查
- **THEN** MUST 以非零狀態結束，並列出題目、呼叫序號、TS 值與重算值

#### Scenario: 未知計價狀態

- **GIVEN** 一筆呼叫的計價狀態為未知值
- **WHEN** 讀取該 run
- **THEN** MUST 以非零狀態結束並指出欄位路徑

#### Scenario: 沒有用量紀錄的舊 run

- **GIVEN** 全部已錄、沒有用量欄位的 run
- **WHEN** 執行一致性檢查
- **THEN** 結果 MUST 與本變更前相同，MUST NOT 新增例外

#### Scenario: research-eval 新摘要定義版本

- **GIVEN** 一個帶新摘要定義版本的 research-eval run，其 P95 被竄改
- **WHEN** 執行一致性檢查
- **THEN** MUST 以非零狀態結束並指出 P95 欄位

---

### Requirement: Pareto 前沿報告 MUST 只報告、不判定

套件 MUST 能以兩個以上配置（每個配置有唯一標籤與 N≥1 個 run）及一份版本化前沿定義產生 Pareto 前沿報告。前沿定義 MUST 有 schema，指定評測類型、split、品質指標與方向（越高越好或越低越好）；未知鍵、未知方向或缺欄位 MUST 視為輸入錯誤。品質指標 MUST 是統計摘要支援信賴區間的比率指標，方向 MUST 由定義明示，MUST NOT 由指標名稱推測。延遲維度 MUST 是 P95 延遲（越低越好），成本維度 MUST 是每題平均受測系統成本（越低越好）。

下列任一情況 MUST 以非零狀態結束且 MUST NOT 寫出報告：配置少於兩個、標籤重複、同一 run 出現在兩個配置、評測類型不同、資料集版本或內容雜湊不同、任一 run 不可發布或未通過一致性檢查、同一配置的 run 執行身分不同、前沿定義不合法、品質指標不存在或不是比率指標。

每個配置 MUST 列出 N 與三個維度的點值與雜訊：品質沿用統計摘要的重複 run 組點估計與 95% 區間；P95 延遲與每題平均成本為各 run 值的 nearest-rank 中位數，並列出 N 個值的最小值與最大值。P95 MUST 由逐題延遲以 nearest rank 計算。成本維度只有在每個 run 都有用量紀錄、該 split 全部題目的受測系統成本完整、且全部 run 的單價表內容雜湊相同時才納入；使用者提供單價表時 MUST 以該表對全部 run 重新計價，重新計價後仍須全部完整。成本維度未納入時，前沿 MUST 以品質與延遲兩維計算，報告開頭 MUST 列出原因與涉及的配置與 run；MUST NOT 讓部分配置使用三維、部分使用兩維。

配置 A 在每個納入維度都不比 B 差且至少一維嚴格較好時，A 支配 B；不被任何配置支配者屬於前沿。所有維度點值完全相同的配置 MUST 互不支配並標示點值相同。每個被支配配置 MUST 列出支配它的配置，並逐維標示差異是否超出雜訊：品質以兩側區間是否不重疊判斷，延遲與成本以兩側 N 值範圍是否不重疊判斷，任一側 N=1 時標示未評估雜訊。所有支配關係在嚴格較好的維度上都沒有超出雜訊時，MUST 標示被支配（差異在雜訊內）。N<3 的配置 MUST 標示單次或重複不足。

報告 MUST 輸出 JSON 與 Markdown，開頭 MUST 說明只報告不判定、費用來源為 run 內計量且不取代 console 實際費用、幣別、單價表內容雜湊與雜訊判斷規則。報告與結束碼 MUST NOT 表示 PASS、FAIL 或 INCONCLUSIVE，結束碼 MUST NOT 隨前沿結果改變。報告 MUST NOT 包含題目、回答、證據全文、URL 或 API Key，MUST 符合既有的離線、deterministic 與原子寫入要求。

#### Scenario: 三個配置、三維前沿

- **GIVEN** 三個 kb-eval 配置各 3 個可發布 run，成本完整且單價表雜湊相同
- **WHEN** 產生前沿報告
- **THEN** 報告 MUST 列出每個配置的品質點值與區間、P95 中位數與範圍、每題平均成本中位數與範圍
- **AND** MUST 標示哪些配置屬於前沿、哪些被誰支配

#### Scenario: 被支配但差異在雜訊內

- **GIVEN** 配置 A 的點值在三維都不比 B 差、品質略高，但兩者品質區間重疊，延遲與成本範圍也重疊
- **WHEN** 產生前沿報告
- **THEN** B MUST 標示為被支配（差異在雜訊內）

#### Scenario: 舊 run 沒有成本

- **GIVEN** 其中一個配置的 run 沒有用量紀錄
- **WHEN** 產生前沿報告
- **THEN** 前沿 MUST 以品質與 P95 延遲兩維計算
- **AND** 報告開頭 MUST 指出成本維度未納入及該配置與 run

#### Scenario: 單價表雜湊不同

- **GIVEN** 兩個配置的 run 使用不同的單價表
- **WHEN** 未提供重新計價的單價表而產生報告
- **THEN** 成本維度 MUST 未納入並列出兩個雜湊
- **WHEN** 提供一份單價表重新產生報告
- **THEN** 全部 run MUST 以該表重新計價，成本維度在全部完整時納入

#### Scenario: 品質指標越低越好

- **GIVEN** 前沿定義的品質指標為誤拒答率、方向為越低越好
- **WHEN** 產生前沿報告
- **THEN** 支配判斷 MUST 以較低值為較好

#### Scenario: 前沿定義未宣告方向

- **GIVEN** 前沿定義缺少品質指標方向
- **WHEN** 產生前沿報告
- **THEN** MUST 以輸入錯誤結束且不寫出報告

#### Scenario: 資料集內容雜湊不同

- **GIVEN** 兩個配置的 run 資料集內容雜湊不同
- **WHEN** 產生前沿報告
- **THEN** MUST 以非零狀態結束並列出兩個雜湊

#### Scenario: 輸入含不可發布的 run

- **GIVEN** 某配置含一個有題目逾時、狀態為未完成的 run
- **WHEN** 產生前沿報告
- **THEN** MUST 以非零狀態結束並指出該 run

#### Scenario: 每個配置只有一個 run

- **GIVEN** 兩個配置各 1 個 run
- **WHEN** 產生前沿報告
- **THEN** 兩者 MUST 標示單次或重複不足，延遲與成本的雜訊 MUST 標示未評估

#### Scenario: 點值完全相同

- **GIVEN** 兩個配置在全部納入維度的點值相同
- **WHEN** 產生前沿報告
- **THEN** 兩者 MUST 互不支配並標示點值相同

#### Scenario: 結束碼不隨結果改變

- **GIVEN** 兩組合法輸入，一組只有一個前沿配置，另一組全部配置都在前沿
- **WHEN** 分別產生前沿報告
- **THEN** 兩次 MUST 都以零狀態結束，報告 MUST NOT 含 PASS、FAIL 或 INCONCLUSIVE

#### Scenario: 產生途中被中斷

- **GIVEN** 前沿報告寫入途中收到中斷訊號
- **WHEN** 程序結束
- **THEN** 目標位置 MUST 沒有不完整的報告檔，既有同名檔案保持原內容

#### Scenario: 重複產生

- **GIVEN** 相同輸入、前沿定義與種子
- **WHEN** 連續產生兩次前沿報告
- **THEN** 兩份輸出 MUST 位元組相同
