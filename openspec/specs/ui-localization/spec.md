# ui-localization Specification

## Purpose
定義前端如何選擇、切換與保存介面語言，以及缺少翻譯時顯示的內容。此規格也涵蓋翻譯資源的完整性檢查、簡體中文資源的產生方式，以及依目前語言顯示日期與檔案大小的規則。
## Requirements
### Requirement: 介面 MUST 支援三種語言並以單一來源定義

frontend MUST 支援 `en`、`zh-TW`、`zh-CN` 三種介面語言。支援的語言、預設語言（`en`）與各語言的自稱顯示名稱 MUST 由單一設定來源定義。新增語言 MUST NOT 需要修改任何元件。

#### Scenario: 三種語言都可渲染完整介面
- **GIVEN** 介面語言分別設為 `en`、`zh-TW`、`zh-CN`
- **WHEN** 使用者開啟首頁、Chat 工作區與設定面板
- **THEN** 所有由 frontend 提供的文案都以該語言顯示
- **AND** 畫面上 MUST NOT 出現任何翻譯 key 原文

#### Scenario: zh-TW 介面與變更前逐字相同
- **GIVEN** 介面語言為 `zh-TW`
- **WHEN** 渲染任一既有畫面
- **THEN** 顯示的文字 MUST 與本變更前逐字相同，包括目前混用的英文字串

#### Scenario: 品牌名稱不翻譯
- **GIVEN** 任一介面語言
- **WHEN** 顯示產品與入口名稱
- **THEN** Gun Chat、Gun Shop、Chat Gun AI Agent MUST 保持原樣

### Requirement: 介面語言 MUST 依保存值、瀏覽器偏好、預設語言的順序決定

frontend MUST 依序使用：已保存的語言、瀏覽器語言偏好清單中第一個可對應的語言、預設語言。對應規則 MUST 依 BCP 47 tag 的 language 與 script 子標籤判斷，MUST NOT 依地區白名單或任何自然語言文字判斷。

#### Scenario: 已保存的語言優先
- **GIVEN** 已保存的語言為 `zh-CN`，瀏覽器偏好為 `en-US`
- **WHEN** 應用程式啟動
- **THEN** 介面語言為 `zh-CN`

#### Scenario: 繁體書寫系統對應到 zh-TW
- **GIVEN** 沒有保存值，瀏覽器偏好依序為 `zh-HK`、`en`
- **WHEN** 應用程式啟動
- **THEN** 介面語言為 `zh-TW`

#### Scenario: 簡體書寫系統對應到 zh-CN
- **GIVEN** 沒有保存值，瀏覽器偏好為 `zh-SG`
- **WHEN** 應用程式啟動
- **THEN** 介面語言為 `zh-CN`

#### Scenario: 地區變體對應到基礎語言
- **GIVEN** 沒有保存值，瀏覽器偏好為 `en-GB`
- **WHEN** 應用程式啟動
- **THEN** 介面語言為 `en`

#### Scenario: 不支援的語言退回預設語言
- **GIVEN** 沒有保存值，瀏覽器偏好只有 `ja-JP`
- **WHEN** 應用程式啟動
- **THEN** 介面語言為 `en`

#### Scenario: 保存值損壞或不支援時被忽略
- **GIVEN** 保存值為不合法的 tag（例如 `zh_TW`）或不支援的語言，瀏覽器偏好為 `zh-TW`
- **WHEN** 應用程式啟動
- **THEN** 啟動 MUST NOT 失敗
- **AND** 介面語言為 `zh-TW`

#### Scenario: 不合法的瀏覽器語言 tag 不中止偵測
- **GIVEN** 瀏覽器偏好清單中有一個不合法的 tag，之後是 `zh-CN`
- **WHEN** 應用程式啟動
- **THEN** 略過不合法的 tag，介面語言為 `zh-CN`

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

### Requirement: 缺少翻譯時 MUST 降級為可讀文字

某語言缺少 key 時，MUST 依 fallback 鏈顯示文字：`zh-CN` 依序退回 `zh-TW`、`en`；其他語言退回 `en`。正式環境 MUST NOT 向使用者顯示翻譯 key 原文；測試環境缺 key MUST 讓測試失敗。

#### Scenario: zh-CN 缺 key 時顯示 zh-TW 文字
- **GIVEN** 介面語言為 `zh-CN`，某 key 只存在於 zh-TW 與 en
- **WHEN** 渲染該文案
- **THEN** 顯示 zh-TW 的文字

#### Scenario: 所有語言都缺 key 時顯示通用文字
- **GIVEN** 正式環境中某 key 在所有語言都不存在
- **WHEN** 渲染該文案
- **THEN** 顯示通用的「文字無法顯示」訊息，MUST NOT 顯示 key 原文
- **AND** 記錄缺少的 namespace 與 key 以供追蹤

#### Scenario: 未知的狀態值顯示 unknown 標籤
- **GIVEN** 後端回傳前端不認得的狀態值
- **WHEN** 渲染該狀態的標籤
- **THEN** 顯示該組的 unknown 標籤
- **AND** MUST NOT 以顯示文字推導任何程式狀態

#### Scenario: 測試環境缺 key 時失敗
- **GIVEN** 在測試環境中渲染一個不存在的 key
- **WHEN** 測試執行
- **THEN** 測試 MUST 失敗並指出缺少的 key

### Requirement: 語言初始化 MUST 不依賴網路且失敗時提示使用者

所有語言 resource MUST 隨應用程式打包，初始化 MUST NOT 依賴網路請求，因此不存在載入逾時。初始化完成前 MUST NOT 渲染應用程式。初始化失敗時 MUST 顯示不依賴翻譯系統的雙語錯誤畫面，並提供重新載入的操作。

#### Scenario: 離線時仍可初始化
- **GIVEN** 應用程式已載入，但網路無法連線
- **WHEN** 初始化介面語言
- **THEN** 初始化成功，不等待任何網路請求

#### Scenario: 初始化失敗時顯示錯誤畫面
- **GIVEN** 語言初始化拋出錯誤
- **WHEN** 應用程式啟動
- **THEN** 畫面顯示中英雙語的錯誤說明與重新載入按鈕
- **AND** MUST NOT 呈現空白頁或只寫入 console

### Requirement: 語言 resource MUST 在建置與測試階段驗證完整性

所有語言 resource MUST 在建置或測試階段通過完整性檢查，損壞的 resource MUST NOT 進入正式環境。檢查至少包括：可被解析、key 結構與 zh-TW 一致、值為非空字串、插值括號成對且名稱與 zh-TW 相同、複數形式完整。

#### Scenario: JSON 語法錯誤時檢查失敗
- **GIVEN** 某 resource 檔案的物件或字串未閉合
- **WHEN** 執行測試或建置
- **THEN** 失敗並指出該檔案

#### Scenario: placeholder 不一致時檢查失敗
- **GIVEN** en 的某個值把 `{{count}}` 寫成 `{{cnt}}`，或少了右括號
- **WHEN** 執行測試
- **THEN** 失敗並指出語言、namespace 與 key

#### Scenario: key 結構不一致時檢查失敗
- **GIVEN** en 缺少 zh-TW 中的某個 key，或多出一個 zh-TW 沒有的 key
- **WHEN** 執行測試
- **THEN** 失敗並列出差異

#### Scenario: 英文複數形式不完整時檢查失敗
- **GIVEN** 某數量相關文案在 en 只有 `_other`，缺少 `_one`
- **WHEN** 執行測試
- **THEN** 失敗並指出該 key

### Requirement: zh-CN resource MUST 由 zh-TW 自動產生並可偵測漂移

zh-CN resource MUST 由 zh-TW 經繁轉簡工具產生，產物納入版本控制。轉換 MUST 只作用於插值與標記以外的文字，MUST NOT 改變任何插值或標記。例外用語 MUST 以「依 key 精確覆寫」處理，MUST NOT 以詞語替換規則處理。產生流程 MUST 提供只檢查、不寫入的模式。

#### Scenario: 正常產生
- **GIVEN** zh-TW resource 有效
- **WHEN** 執行產生流程
- **THEN** 輸出的 zh-CN resource key 結構與 zh-TW 相同
- **AND** 所有插值名稱不變

#### Scenario: 轉換改動插值時中止
- **GIVEN** 某段轉換結果會改變插值或標記
- **WHEN** 執行產生流程
- **THEN** 流程以失敗結束，不寫入任何輸出

#### Scenario: 輸入損壞時不留下半寫入的輸出
- **GIVEN** zh-TW resource 無法解析，或產生過程中途失敗
- **WHEN** 執行產生流程
- **THEN** 以失敗結束並指出原因
- **AND** 既有的 zh-CN resource 保持原樣，不出現未閉合的檔案

#### Scenario: 覆寫指向不存在的 key 時失敗
- **GIVEN** 覆寫設定指向一個不存在的 key
- **WHEN** 執行產生流程
- **THEN** 以失敗結束並指出該 key

#### Scenario: 檢查模式偵測漂移
- **GIVEN** zh-TW 已修改，但 zh-CN 尚未重新產生
- **WHEN** 以檢查模式執行
- **THEN** 以失敗結束並列出漂移的 key，不寫入任何檔案

### Requirement: 日期與檔案大小 MUST 依介面語言格式化並安全降級

frontend 顯示的日期時間與檔案大小 MUST 依目前介面語言格式化，MUST NOT 寫死特定語言。輸入值無效時 MUST 顯示可讀的降級文字。

#### Scenario: 依語言格式化日期
- **GIVEN** 一個有效的重試時間或審批到期時間
- **WHEN** 介面語言分別為 `en`、`zh-TW`、`zh-CN`
- **THEN** 以各語言的慣用格式顯示

#### Scenario: zh-TW 的檔案大小格式與變更前相同
- **GIVEN** 介面語言為 `zh-TW`，圖片大小為 3.5 MB
- **WHEN** 顯示圖片過大的錯誤訊息
- **THEN** 大小顯示為 `3.5MB`，與變更前逐字相同

#### Scenario: 無效日期降級
- **GIVEN** 時間值無法解析
- **WHEN** 渲染該時間
- **THEN** 顯示「時間未知」類的降級文字，MUST NOT 顯示 `Invalid Date`

#### Scenario: 無效檔案大小降級
- **GIVEN** 檔案大小為負數或非數值
- **WHEN** 顯示圖片大小相關的錯誤訊息
- **THEN** 顯示「大小未知」類的降級文字

### Requirement: 使用者操作失敗 MUST 提示使用者

本能力涉及的使用者操作失敗時，MUST 在畫面上提示使用者，MUST NOT 只寫入 console。

#### Scenario: 複製回答失敗
- **GIVEN** 瀏覽器拒絕寫入剪貼簿
- **WHEN** 使用者點擊複製回答
- **THEN** 畫面顯示以目前介面語言呈現的複製失敗提示

