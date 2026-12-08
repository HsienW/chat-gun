## ADDED Requirements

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
