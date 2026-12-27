# evaluation-usage-cost Specification

## Purpose

本規格定義 kb-eval、chain-eval 與 research-eval 如何從用量帳本的 provider 事件追蹤逐題用量，依單價表快照重算費用，並分開呈現受測系統、評分模型與準備階段的成本。報表須區分未量測與未計價，讓讀者判斷成本資料是否完整。research-eval 另以版本化摘要提供 P95 延遲，讓三種評測能以相同分位數比較尾端延遲。

## Requirements

### Requirement: 評測用量 MUST 取自用量帳本的 provider 出口事件

kb-eval、chain-eval 與 research-eval 的逐題用量 MUST 取自用量帳本已使用的同一個 provider 出口入帳事件，MUST NOT 另建計量路徑、讀取 Graph 回傳的用量欄位或以帳號額度差推算。每一次 provider 回應（含 fallback、重試、結構化輸出修復、串流、embedding 與 rerank）MUST 各自成為一筆評測用量。評測 MUST 以有界的觀測範圍取得事件：範圍只由評測 runner 在行程內建立，可巢狀，事件只交給最內層範圍；沒有範圍時 MUST NOT 產生任何評測紀錄。觀測範圍 MUST NOT 改變用量帳本的入帳、計價、儲存、用量歸因與錯誤處理，也 MUST NOT 修改共用的 execution context 契約。觀測者發生錯誤時 MUST NOT 影響 provider 回應與帳本入帳。

#### Scenario: 一題內有結構化輸出修復重試

- **GIVEN** 一題的回答經過兩次 provider 回應才通過結構化輸出驗證
- **WHEN** 該題完成
- **THEN** 該題的用量紀錄 MUST 有兩筆呼叫，分別對應兩次回應的用量
- **AND** 用量帳本的入帳結果 MUST 與沒有觀測範圍時相同

#### Scenario: embedding 與 rerank 呼叫

- **GIVEN** kb-eval 的一題依序呼叫 embedding、rerank 與生成模型
- **WHEN** 該題完成
- **THEN** 該題的用量紀錄 MUST 包含三筆呼叫，callKind 分別為 embedding、rerank 與 chat

#### Scenario: 沒有觀測範圍

- **GIVEN** 一般使用者請求在 production graph 中呼叫模型
- **WHEN** provider 回應並入帳
- **THEN** 帳本行為 MUST 與本變更前相同，且 MUST NOT 產生任何評測用量紀錄

#### Scenario: 觀測者失敗

- **GIVEN** 評測觀測範圍在接收事件時發生錯誤
- **WHEN** provider 回應
- **THEN** 模型回應 MUST 照常交回呼叫端，帳本 MUST 照常入帳
- **AND** 該題的用量紀錄 MUST 標示為不完整，MUST NOT 被當作完整量測

#### Scenario: 題目範圍外的呼叫

- **GIVEN** chain-eval 在第一題開始前為匯入知識呼叫 embedding
- **WHEN** run 結束
- **THEN** 這些呼叫 MUST 記為 run 層的準備用量，MUST NOT 計入任何一題

---

### Requirement: 逐題用量 MUST 區分已計價、未量測與未計價

每題 MUST 記錄該題每一次 provider 回應的呼叫事實：角色、provider、model、callKind、input 與 output 用量、計價狀態與金額；provider 回報缺失原因時一併記錄。紀錄 MUST NOT 包含 prompt、回應內容、URL 或使用者資料。計價狀態 MUST 是封閉集合：input 與 output 都有回報且單價表有對應項目時為已計價；provider 未回報 input 或 output 時為未量測，金額為 null；用量都有回報但單價表沒有對應項目時為未計價，金額為 null。未量測與未計價 MUST NOT 以 0 或單價表的缺用量估算值代替。一題某角色的成本只有在該角色全部呼叫都已計價時才是完整；否則為不完整，並 MUST 保留已計價金額的合計與未量測、未計價次數。某角色沒有任何呼叫時，其成本 MUST 是完整的 0。沒有用量欄位的既有 run MUST 被視為未記錄，MUST NOT 被視為 0。題目失敗、逾時或被取消時，已發生的呼叫 MUST 照常記錄；題目結束後才到達的回應 MUST 仍歸屬該題並標示為結束後到達。

#### Scenario: 全部呼叫已計價

- **GIVEN** 一題有三次呼叫，用量都有回報，單價表都有對應項目
- **WHEN** 該題完成
- **THEN** 三筆呼叫的狀態 MUST 為已計價，該題成本 MUST 為完整，金額為三筆金額之和

#### Scenario: 串流回應缺少用量

- **GIVEN** 一題的串流回應結束時 provider 沒有送出用量
- **WHEN** 該題完成
- **THEN** 該筆呼叫 MUST 為未量測、金額為 null，並記錄缺失原因
- **AND** 該題成本 MUST 為不完整，MUST NOT 以 0 或估算值補上

#### Scenario: 單價表沒有該模型

- **GIVEN** 一題呼叫的模型不在單價表中
- **WHEN** 該題完成
- **THEN** 該筆呼叫 MUST 為未計價，該題成本 MUST 為不完整，token 用量仍 MUST 記錄

#### Scenario: 題目逾時

- **GIVEN** 一題因逾時被中止，中止前已有兩次 provider 回應
- **WHEN** run 寫出
- **THEN** 該題 MUST 記錄這兩次呼叫
- **AND** 中止後才到達的回應 MUST 歸屬該題並標示為結束後到達

#### Scenario: run 被取消

- **GIVEN** 操作者在 run 進行中取消
- **WHEN** run 寫出
- **THEN** 已執行題目的用量 MUST 照常記錄，未執行的題目 MUST 沒有任何呼叫
- **AND** run MUST 依既有規則標示為未完成

#### Scenario: 舊 run

- **GIVEN** 一個本變更前產生、沒有用量欄位的 run
- **WHEN** 任何工具讀取該 run
- **THEN** 其用量 MUST 被呈現為未記錄，MUST NOT 被呈現為 0

---

### Requirement: 成本 MUST 依版本化單價表計算並寫入 provenance

評測 MUST 使用平台用量模組所用的同一份單價表設定與同一個計價規則（逐次回應換算、單一幣別、不換匯），MUST NOT 在評測程式中寫死單價、幣別或模型名稱。run 開始、呼叫任何模型之前，provenance MUST 記錄單價表的完整內容、幣別與內容雜湊；內容雜湊 MUST 由正規化後的內容計算，項目順序與鍵順序不同但內容相同的單價表 MUST 得到相同雜湊。單價表為空時 MUST 照常記錄，所有呼叫為未計價。單價表設定不合法時，評測 MUST 在呼叫任何模型前以設定錯誤結束。

#### Scenario: 記錄單價表快照

- **GIVEN** 已設定含兩個項目、幣別為 CNY 的單價表
- **WHEN** 啟動 kb-eval
- **THEN** provenance MUST 含這兩個項目、幣別 CNY 與內容雜湊

#### Scenario: 項目順序不同

- **GIVEN** 兩份單價表內容相同、只有項目順序不同
- **WHEN** 分別啟動評測
- **THEN** 兩個 run 的單價表內容雜湊 MUST 相同

#### Scenario: 沒有設定單價表

- **GIVEN** 單價表設定為空
- **WHEN** 執行評測
- **THEN** run MUST 照常完成，每筆呼叫為未計價且 token 用量照常記錄

#### Scenario: 單價表設定不合法

- **GIVEN** 單價表含兩種幣別
- **WHEN** 啟動評測
- **THEN** 評測 MUST 在呼叫任何模型前以設定錯誤結束，MUST NOT 寫入任何結果

---

### Requirement: 受測系統與評分 judge 的成本 MUST 分開記錄

每筆呼叫的角色 MUST 是封閉集合：受測系統、評分 judge、run 層準備。評分用的模型呼叫（例如 faithfulness judge）MUST 記為評分 judge；受測產品路徑上的呼叫 MUST 記為受測系統；不屬於任何題目的呼叫 MUST 記為 run 層準備。角色 MUST 由 runner 在呼叫評分元件時明確標示，MUST NOT 依模型名稱、prompt 內容或 callKind 推測。比較配置成本時 MUST 只使用受測系統成本；評分 judge 與準備成本 MUST 另列。

#### Scenario: kb-eval 有 faithfulness judge

- **GIVEN** kb-eval 的一題經過答案合成與 faithfulness judge
- **WHEN** 該題完成
- **THEN** 合成的呼叫 MUST 記為受測系統，judge 的呼叫 MUST 記為評分 judge

#### Scenario: judge 與受測系統使用同一個模型

- **GIVEN** judge 與答案合成設定為同一個模型
- **WHEN** 該題完成
- **THEN** 兩者的呼叫 MUST 仍依呼叫位置分屬不同角色

#### Scenario: research-eval 沒有模型 judge

- **GIVEN** research-eval 以規則計分
- **WHEN** 一題完成
- **THEN** 該題評分 judge 成本 MUST 為完整的 0

---

### Requirement: run 層用量摘要 MUST 獨立於既有指標摘要並可重算

run 檔 MUST 新增獨立的用量摘要，MUST NOT 加入或改變既有指標摘要的欄位。用量摘要 MUST 依評測既有的分組（kb-eval 與 chain-eval 為 dev、test、all；research-eval 為 all）列出：題數與成本完整題數；受測系統與評分 judge 各自的呼叫數、未量測次數、未計價次數、有回報用量的 input 與 output 總和、已計價金額合計；受測系統另列每題平均、P50 與 P95 成本。每題平均 MUST 是整數金額合計除以題數；分位 MUST 使用 nearest rank。該分組任一題受測系統成本不完整時，平均與分位 MUST 為 null。用量摘要 MUST 包含失敗與逾時題目的用量，並另列 run 層準備用量與結束後到達的呼叫數。摘要 MUST 標示幣別與單價表內容雜湊。

#### Scenario: 全部完整

- **GIVEN** test 分組 60 題的受測系統成本都完整
- **WHEN** run 寫出
- **THEN** test 的每題平均、P50 與 P95 成本 MUST 有值

#### Scenario: 一題不完整

- **GIVEN** test 分組有一題受測系統成本不完整
- **WHEN** run 寫出
- **THEN** test 的每題平均、P50 與 P95 成本 MUST 為 null
- **AND** 已計價金額合計、未量測次數與成本完整題數 MUST 照常列出

#### Scenario: 既有指標摘要不變

- **GIVEN** 同一組逐題結果
- **WHEN** 比較本變更前後產生的既有指標摘要
- **THEN** 既有指標摘要的欄位集合與數值 MUST 相同

---

### Requirement: run 內計量 MUST 標示費用來源且 MUST NOT 取代 console 實際費用

報表與分析輸出呈現評測成本時，MUST 標示費用來源為 run 內計量（provider 回報用量乘以單價表），並標示幣別與單價表內容雜湊。run 內計量 MUST NOT 被當作 console 實際費用；重複執行費用上限的判斷 MUST 依既有規則使用 console 實際用量或估算。

#### Scenario: Markdown 報表

- **GIVEN** 一個有用量紀錄的 kb-eval run
- **WHEN** 產生 Markdown 報表
- **THEN** 報表 MUST 有用量段落，並標示費用來源、幣別與單價表內容雜湊

#### Scenario: 沒有用量紀錄的 run

- **GIVEN** 一個沒有用量紀錄的舊 run
- **WHEN** 產生 Markdown 報表
- **THEN** 報表 MUST 與本變更前相同，或只標示用量未記錄

---

### Requirement: research-eval 延遲摘要 MUST 提供 P95

research-eval 的延遲摘要 MUST 在既有 P50 與 P90 之外提供 P95，計算方式 MUST 與 P50、P90 相同（nearest rank，只計已完成題目）。run 檔 MUST 記錄摘要定義版本；含 P95 的摘要 MUST 帶新版本，缺少版本的 run MUST 視為舊定義。摘要定義版本 MUST NOT 成為 research-eval 執行身分的欄位。重算摘要的工具 MUST 寫入其使用的摘要定義版本。

#### Scenario: 新 run

- **GIVEN** 一個本變更後產生的 research-eval run
- **WHEN** 讀取其延遲摘要
- **THEN** 每個分類 MUST 有 P50、P90 與 P95，並帶新的摘要定義版本

#### Scenario: 舊 run

- **GIVEN** 一個沒有摘要定義版本的既有 research-eval run
- **WHEN** 執行一致性檢查
- **THEN** 結果 MUST 與本變更前相同

#### Scenario: 新舊 run 同組重複彙總

- **GIVEN** 執行身分相同、但一個有摘要定義版本、一個沒有的兩個 research-eval run
- **WHEN** 作為同一側做重複彙總
- **THEN** MUST NOT 因摘要定義版本不同而判定執行身分不同
