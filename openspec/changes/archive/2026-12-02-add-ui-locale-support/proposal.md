## Why

chat-gun 目前只有單一介面語言，而且沒有任何 i18n 基礎：

- frontend 沒有 i18n 函式庫。畫面上約有 263 個寫死的字串，其中 zh-TW 約 213 個、英文約 50 個。
  - 約 120 個集中在 4 個文案 catalog。
  - 其餘散落在 15 個元件的 JSX 與局部 `LABELS` 常數。
  - 同一畫面混用中英文，例如天氣卡片的欄位名稱與澄清提示是英文。
- 日期格式在兩處寫死 zh-TW locale，檔案大小寫死 `MB` 單位。全專案沒有使用 `Intl`。
- `<html lang>` 寫死為 `en`，與實際以 zh-TW 為主的介面不一致。
- 部分文字在產生當下就固定成字串並存入狀態，例如取消回覆的訊息、活動時間軸標題、上傳錯誤、串流錯誤；之後切換語言也不會更新。
- 回答語言政策不一致：
  - deep research、shopping policy 回答與 knowledge synthesis 已經依提問語言回答。
  - chatbot（Gun Chat 未開深度研究時的預設）、math 與 mcp 三個 prompt 寫死「使用繁體中文回答」，英文或簡中使用者仍會收到繁中回答。

使用者需要英文、繁體中文、簡體中文三種介面語言。可行性排查後，Master 選定「快速方案」：

- 採用成熟的 i18next 生態，不自建框架。
- 簡中由繁中自動轉換產生。
- 測試固定以 zh-TW 執行，保留既有斷言作為回歸網。
- 跨層的錯誤碼化延後處理。

## What Changes

- **frontend**：
  - 導入 i18next、react-i18next 與 i18next-browser-languagedetector。
  - 支援 `en`、`zh-TW`、`zh-CN`。
  - 語言依保存值、瀏覽器語言偏好、預設語言的順序決定，可在設定面板切換並保存。
  - 所有畫面上的文案改由 locale resource 提供。zh-TW 的內容與現況逐字相同，以「零畫面差異」完成重構。
  - 存入狀態的文案改存為「key 加參數」的描述，在渲染時才翻譯。
  - 日期與檔案大小改用 `Intl`，並依目前語言格式化。
  - `<html lang>` 跟隨目前語言。
  - 複製回答失敗時提示使用者，不再只寫入 console。
- **zh-CN 產生流程**：
  - 以建置前腳本用 OpenCC 將 zh-TW resource 轉換為 zh-CN，產物提交進版本控制。
  - 例外詞以「依 key 覆寫」處理，不使用詞語替換規則。
  - 提供 `--check` 模式偵測漂移。
- **backend**：
  - chatbot、math、mcp 三個 prompt 改為「使用與使用者訊息相同的語言回答；無法判斷時使用 `AGENT_LOCALE` 設定的語言」。
  - prompt 內的日期改依 `AGENT_LOCALE` 格式化。
  - 沿用既有的 `AGENT_LOCALE` 封閉 enum，不新增跨層欄位。
- **bff**：無程式變更。

### Goals

- 三種介面語言可切換、可保存。不支援的瀏覽器語言退回預設語言 `en`。
- zh-TW 畫面與變更前逐字相同，包括檔案大小等格式化輸出。
- 以畫面為斷言對象的既有測試（渲染後比對文字）不修改任何斷言即可通過。
- 中間型別由字串改為 `LocalizedText` 的單元測試，改為「先渲染再比對」，預期字串保持原值不變，斷言強度不得降低。受影響的測試檔在 tasks 中逐一列出。
- 缺 key、resource 損壞、儲存失敗、格式化失敗都有明確的降級行為，使用者流程不中斷。
- 新增語言只需新增 resource 檔與 `SUPPORTED_LOCALES` 一筆設定，不需修改元件。
- 三個 prompt 的回答語言政策與其他 agent 一致。

### Non-Goals

- 不翻譯品牌名稱：Gun Chat、Gun Shop、Chat Gun AI Agent。
- 不翻譯 zh-TW 畫面中現有的英文字串，例如天氣卡片欄位名稱。那是內容調整，另開 PR 處理；本 Change 只把它們搬進 resource。
- 不改 shopping assistant 寫死的繁中回覆（backend 產生的訊息文字）。
- 不改 BFF 上傳錯誤文案（BFF 產生的使用者文字）。
- 不新增 frontend 傳到 backend 的 locale 欄位或 header 語意。
- 不改 deep research、shopping policy 與 knowledge synthesis 既有的回答語言政策。
- 不以關鍵字、Regex 或字元統計判斷使用者訊息的語言。回答語言由模型依 prompt 政策決定。
- 不實作 locale resource 的網路懶載入，只保留擴充介面。
- 不處理既有的「以文字判斷 Tool 輸出是否為錯誤」與 prompts 模組中未使用的函式（列為後續建議）。
- 不翻譯尚未掛載的 AgentTaskTimeline 元件與從未渲染的 agent／model 描述。

## Capabilities

### New Capabilities

- `ui-localization`：frontend 介面語言的支援範圍、偵測、切換、保存、fallback、缺 key 處理、resource 完整性、格式化、狀態中文案的延遲翻譯，以及 zh-CN 產生流程。
- `assistant-answer-language`：chatbot、math、mcp 的回答語言政策，以及 prompt 日期格式依設定 locale 決定。

### Modified Capabilities

（無）

## Impact

- **受影響套件**：
  - frontend：主要變更，新增 3 個 runtime 依賴與 1 個 devDependency。
  - backend：一個 prompt 模組。
  - bff：無變更。
- **受影響能力域**：Chat UI、Commerce 卡片、Runtime Event 時間軸、天氣卡片、身分與資料權利面板、圖片上傳、Admission 提示，以及 chatbot、math、mcp 的回答語言。
- **公開契約**：Graph ID、BFF Route、Run Input、Runtime Event、錯誤碼、Terminal State 都不變。
- **相容性**：
  - 沒有保存值、且瀏覽器偏好為繁中的使用者，畫面不變。
  - 瀏覽器偏好為英文或其他不支援語言的使用者，介面會從 zh-TW 變為英文。這是本 Change 的預期行為。
- **Bundle**：預期增加 i18next、react-i18next、detector 與三份 resource 的大小。實作時 MUST 回報實際增量。

## Risks

- 英文翻譯由人工審查，品質依賴審查。
- OpenCC 轉換的簡中用語可能不道地，以 key 覆寫修正。
- 以英文偏好開啟的使用者首次看到英文介面。這是刻意的取捨，因為 Master 已決定預設語言為 `en`。
- 切換為英文時，backend 與 BFF 產生的繁中文字（shopping 固定回覆、BFF 上傳錯誤）仍為繁中，列為已知限制。
- 三個 prompt 的語言政策變更會影響模型輸出，需以 deterministic 測試與 live smoke 驗證。live smoke 未執行時 MUST 標為未驗證。

## Rollback

- 回退本 Change 的 frontend 與 backend commit 即可。不涉及資料遷移。
- 使用者瀏覽器中殘留的 locale 保存值在回退後不再被讀取，沒有副作用。

## 規格疑問（交 review-plan 確認）

- 預設語言為 `en`。這會讓非中文偏好的既有使用者看到的介面語言改變，Master 已在技術方案確認時接受。
- zh-HK、zh-MO 等繁體書寫系統對應到 zh-TW。這與 MD 專案新分支「不轉換、往下一個偏好語言找」的做法不同，理由見 design。
