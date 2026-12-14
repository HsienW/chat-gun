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

