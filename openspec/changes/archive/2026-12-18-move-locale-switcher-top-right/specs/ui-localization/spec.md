## MODIFIED Requirements

### Requirement: 使用者 MUST 能切換並保存介面語言

frontend MUST 在畫面右上角提供介面語言選單，首頁與入口工作區都 MUST 顯示；設定面板 MUST NOT 再包含語言選單。右上角語言選單與左上角模式切換 MUST 使用相同的頂端與側邊間距。觸發控制項 MUST 只顯示目前語言的自稱與下拉指示，MUST NOT 顯示可見的語言選單標題，但 MUST 具有以目前介面語言呈現的可存取名稱。展開後 MUST 依單一設定來源的順序列出所有支援語言，選項以各語言的自稱顯示，目前語言 MUST 以勾號與可存取的已選取狀態標示。切換後 MUST 立即更新所有可見文案與文件語言屬性，並嘗試保存選擇。保存失敗 MUST NOT 阻止切換，且 MUST 告知使用者選擇無法保存。

#### Scenario: 右上角顯示目前語言
- **GIVEN** 介面語言為 `zh-TW`
- **WHEN** 使用者在首頁、Gun Chat 工作區或 Gun Shop 工作區
- **THEN** 畫面右上角 MUST 顯示「繁體中文」與下拉指示
- **AND** 畫面 MUST NOT 顯示「介面語言」可見文字
- **AND** 觸發控制項的可存取名稱 MUST 為「介面語言」
- **AND** 使用者 MUST NOT 需要打開設定面板才能看到或操作語言選單

#### Scenario: 可存取名稱隨介面語言更新
- **GIVEN** 介面語言為 `zh-TW`
- **WHEN** 使用者切換為 English
- **THEN** 觸發控制項 MUST 顯示「English」
- **AND** 可存取名稱 MUST 改為英文的語言選單名稱

#### Scenario: 右上角間距與左上角模式切換一致
- **GIVEN** 使用者在 Gun Chat 工作區
- **WHEN** 檢視畫面頂端
- **THEN** 語言選單到畫面頂端與右側邊緣的距離 MUST 與模式切換到畫面頂端與左側邊緣的距離相同
- **AND** 首頁的語言選單 MUST 使用相同的頂端與右側間距

#### Scenario: 窄螢幕不互相遮擋
- **GIVEN** 視窗寬度為 375px
- **WHEN** 使用者在 Gun Chat 或 Gun Shop 工作區
- **THEN** 右上角語言選單與左上角模式切換、回首頁按鈕 MUST NOT 重疊
- **AND** 三者 MUST 都可以點擊操作

#### Scenario: 展開語言選單
- **GIVEN** 介面語言為 `zh-TW`
- **WHEN** 使用者以滑鼠或鍵盤展開右上角語言選單
- **THEN** 選單 MUST 依序列出 English、繁體中文、简体中文
- **AND** 繁體中文 MUST 以勾號與可存取的已選取狀態標示
- **AND** 選項文字 MUST NOT 依目前介面語言翻譯

#### Scenario: 關閉選單不切換
- **GIVEN** 右上角語言選單已展開
- **WHEN** 使用者按下 Escape 或點擊選單外部
- **THEN** 選單 MUST 關閉，焦點 MUST 回到觸發控制項
- **AND** 介面語言 MUST 不變

#### Scenario: 設定面板不再包含語言選單
- **GIVEN** 使用者在首頁或入口工作區
- **WHEN** 使用者打開 Setting 面板
- **THEN** 面板 MUST NOT 包含語言選單或「介面語言」標題
- **AND** 面板中的身分狀態與資料權利區塊 MUST 與本變更前相同

#### Scenario: 切換成功並保存
- **GIVEN** 介面語言為 `zh-TW`
- **WHEN** 使用者在右上角語言選單選擇 English
- **THEN** 所有可見文案立即改為英文
- **AND** 文件語言屬性為 `en`
- **AND** 重新載入後介面語言仍為 `en`

#### Scenario: 保存失敗時仍切換並提示
- **GIVEN** 瀏覽器儲存空間無法寫入，設定面板為關閉狀態
- **WHEN** 使用者在右上角語言選單切換為简体中文
- **THEN** 介面語言改為 `zh-CN`
- **AND** 畫面在語言選單附近顯示「語言設定無法保存」的提示，使用者 MUST NOT 需要打開設定面板才能看到
- **AND** MUST NOT 只寫入 console 而不提示使用者

#### Scenario: 切換失敗時提示
- **GIVEN** 切換語言的過程拋出錯誤
- **WHEN** 使用者在右上角語言選單選擇另一種語言
- **THEN** 畫面在語言選單附近顯示「無法切換介面語言」的提示
- **AND** 應用程式 MUST NOT 崩潰，語言選單 MUST 恢復可操作

#### Scenario: 切換處理中不可重複觸發
- **GIVEN** 使用者已選擇新語言，切換尚未完成
- **WHEN** 使用者再次操作語言選單
- **THEN** 觸發控制項 MUST 為不可操作狀態
- **AND** MUST NOT 發起第二次切換

#### Scenario: 回覆進行中切換語言不影響執行
- **GIVEN** 一次回覆正在串流中
- **WHEN** 使用者在右上角語言選單切換介面語言
- **THEN** 語言選單 MUST 可操作，不因 run 進行中而鎖定
- **AND** 該次執行 MUST NOT 被取消或重複送出
- **AND** 串流內容持續顯示
- **AND** 之後使用者取消該次回覆，取消行為與切換前相同

#### Scenario: 已存在狀態中的介面文案隨語言更新
- **GIVEN** 畫面上已有取消回覆提示、活動時間軸的標題或由 frontend 產生的說明文字、圖片上傳錯誤或串流錯誤
- **WHEN** 使用者切換介面語言
- **THEN** 這些由 frontend 產生的文案以新語言顯示
- **AND** 其中由後端、模型或使用者提供的參數（例如 Tool 名稱、模型 id、檔名、錯誤原文）保持原樣
