## 1. 基礎設施（尚不搬移文案）

- [ ] 1.1 以 `npm view` 確認 `i18next`、`react-i18next`、`i18next-browser-languagedetector`、`opencc-js` 的最新穩定版本。前 3 個加入 dependencies，`opencc-js` 加入 devDependencies，都以精確版本鎖定，版本記錄於 implementation_result。tsconfig 加上 `resolveJsonModule`。（design D1、D2）
- [ ] 1.2 建立 locale 設定單一來源：`SUPPORTED_LOCALES`（code 與自稱顯示名稱）、`DEFAULT_LOCALE = 'en'`、`LOCALE_STORAGE_KEY = 'chat-gun.locale'`，不得在其他檔案重複定義。（ui-localization：三種語言以單一來源定義）
- [ ] 1.3 實作 `resolveSupportedLocale(tag)`，以 `Intl.Locale` 的 language 與 script 判斷。不合法的 tag 捕獲後回傳 `undefined`。不得使用地區白名單或 Regex 解析語言。測試涵蓋 zh-TW、zh-HK、zh-Hant、zh-CN、zh-SG、zh、en-GB、ja、空字串、不合法 tag。（ui-localization：偵測順序的所有 Scenario）
- [ ] 1.4 實作 `initializeI18n()`：detector 順序為 localStorage → navigator → 預設，搭配 bundled resources、`supportedLngs`、`load: 'currentOnly'`、`fallbackLng: { 'zh-CN': ['zh-TW', 'en'], default: ['en'] }`、`escapeValue: false`，並依環境設定 `missingKeyHandler`（測試與開發拋錯，正式環境記錄後回傳 fallback）。所有 fallback 都缺少時顯示通用文字，不顯示 key：依鎖定版本的 API 設定對應 hook，hook 名稱記錄於 implementation_result，並以「從所有語言移除某 key 後渲染結果為通用文字」的測試證明。保留 `LocaleResourceLoader` 介面，目前只有 bundled 實作。（D4、D5）
- [ ] 1.5 `main.tsx` 先 await 初始化再 render。失敗時 render 雙語錯誤畫面與重新載入按鈕，不得只寫 console。測試涵蓋初始化成功與失敗兩條路徑。（ui-localization：初始化失敗時顯示錯誤畫面）
- [ ] 1.6 實作 `setLocale()`：changeLanguage → 同步 `<html lang>` → 寫入 localStorage，回傳 `{ persisted }`。寫入失敗不阻止切換。測試涵蓋成功、localStorage 拋錯、保存值損壞時被忽略。（ui-localization：切換與保存）
- [ ] 1.7 實作 `formatDateTime`、`formatFileSize`（快取 Intl 實例，無效值降級），以及 `translateEnumLabel`（查不到時用 unknown key）。`formatFileSize` 的數值固定一位小數，單位由 resource 提供，不使用 `Intl` 的 `unit` 格式，zh-TW 輸出 MUST 與現有的 `3.5MB` 逐字相同。測試涵蓋三種語言、zh-TW 零差異、無效日期、負數、NaN、未知 enum 值。（ui-localization：格式化、未知狀態值）
- [ ] 1.8 實作 `LocalizedText` 與 `renderLocalizedText`。參數以文字節點渲染，不得使用 `dangerouslySetInnerHTML`。（D7）
- [ ] 1.9 `test-setup.ts` 以 zh-TW 初始化 i18n，缺 key 時拋錯。

驗證：`cd frontend && npm run lint && npm run test && npm run build`

## 2. Resource 完整性與 zh-CN 產生

- [ ] 2.1 新增 `locale-catalog` 測試：以 Node `fs` 搭配相對於 `import.meta.url` 解析的路徑讀取原始 JSON 檔（不經 bundler 匯入，才能測到語法錯誤），採用的方式記錄於 implementation_result。逐檔解析並指出錯誤檔案，檢查 key 結構、非空字串、插值括號成對且名稱一致、複數形式完整。附上故意損壞的 fixture（未閉合 JSON、placeholder 改名、缺 `_one`），證明每項檢查都會失敗。（ui-localization：resource 完整性的所有 Scenario）
- [ ] 2.2 實作 `generate-zh-cn-locale.mjs`：
  - 只轉換插值與標記以外的文字，插值或標記有變動就中止。
  - 依 `namespace:key` 套用覆寫，覆寫指向不存在的 key 時失敗。
  - 以暫存檔加 rename 原子寫入。
  - 讀檔或 parse 失敗時以非 0 結束並指出檔案。
  - 提供 `--check` 模式。
  - 加入 npm scripts（產生與檢查各一個）。
  - 測試涵蓋：正常產生、插值保護、輸入損壞、中途失敗時不留下輸出、覆寫錯誤、`--check` 漂移。

  （ui-localization：zh-CN 自動產生的所有 Scenario）
- [ ] 2.3 `npm run test` 包含 zh-CN 漂移檢查，zh-TW 修改後未重新產生時測試失敗。

驗證：`cd frontend && npm run test && npm run <檢查 script>`

## 3. 文案搬移（zh-TW 零差異）

每批搬移後，以畫面為對象的既有測試 MUST 不修改任何斷言就全數通過。中間型別改為 `LocalizedText` 的單元測試依 3.10 處理。任何情況都不得刪除或放寬既有斷言。

- [ ] 3.1 errors namespace：`FRONTEND_ERROR_MESSAGES`。協定值（`stream.source`、`stream.stage`、`stream.unknownCode`）移出文案 catalog，改為常數，不翻譯。數量相關文案改用複數 key。
- [ ] 3.2 commerce 與 admission namespace：commerce labels 與 `ADMISSION_MESSAGES`。enum 對應表改用 `translateEnumLabel`，保留 unknown fallback。
- [ ] 3.3 runtimeEvents namespace：`RUNTIME_EVENT_LABELS` 與 `RUN_STATUS_LABELS`。`ProcessedEvent.title`，以及 `agent.plan.start` 由 frontend 產生的 `ProcessedEvent.data`，改存 `LocalizedText`；來自 backend 的 data 不轉換。
- [ ] 3.4 entries、workspace、settings namespace：首頁、入口、工作區、ModeSwitcher、LeaveConfirmDialog、ChatSettings、InputForm、AdmissionNotice 的 inline 文案。品牌名稱不放進 resource 翻譯。
- [ ] 3.5 identity 與 subjectRights namespace：兩個面板的 inline 文案與 `window.confirm` 文字。「關閉」依語意拆成不同 key。
- [ ] 3.6 toolResult 與 weather namespace：ToolMessageDisplay、WeatherToolResult、weather 錯誤標籤，以及 clarification 預設文字。現有英文字串在 zh-TW resource 中保持原文。
- [ ] 3.7 存入狀態的文案改為 `LocalizedText`：取消回覆訊息（依既有 `local-cancelled-` id 前綴識別，不依 content 文字）、`ImageUploadItem.error`、`streamErrorMessage`。`streamErrorMessage` 的三條路徑都要轉換，通用 fallback 依 design D7 以單一 key 搭配協定值插值，zh-TW 渲染結果與現有多行格式逐字相同。新增測試：切換語言後這些文案跟著更新，參數保持原樣。（ui-localization：已存在狀態中的介面文案隨語言更新）
- [ ] 3.8 兩處寫死的 `toLocaleString('zh-TW')` 與 `formatBytes` 改用 1.7 的格式化函式。
- [ ] 3.9 複製回答失敗時顯示提示，不再只寫 console。新增測試。（ui-localization：複製回答失敗）
- [ ] 3.10 更新中間型別的單元測試：
  - 已知受影響：`frontend/src/lib/agent-runtime-events.test.ts` 中對 `ProcessedEvent.title` 的字串斷言（目前約第 29、33、35 行）。
  - 實作者 MUST 另外搜尋直接比對 `ProcessedEvent.title`／`data`、`ImageUploadItem.error`、`streamErrorMessage`、取消訊息字串值的單元測試，完整清單記錄於 implementation_result。
  - 斷言改為先以 zh-TW 渲染（`renderLocalizedText`）再比對，預期字串保持原值。不得改成只比對 key，不得刪除或放寬。
  - 另外各補一個斷言，確認 key 與 params 正確。

  （design D7：對既有測試的影響）
- [ ] 3.11 搬移完成後，以搜尋確認掛載中的元件不再有寫死的 UI 文字（品牌名稱、協定值、dev-only 錯誤與錯誤畫面的雙語常數除外），結果記錄於 implementation_result。

驗證：`cd frontend && npm run lint && npm run test && npm run build`

## 4. 英文、簡中與語言選單

- [ ] 4.1 完成 en resource 的翻譯並人工審查：複數形式完整，key 語意與 zh-TW 一致。
- [ ] 4.2 執行 zh-CN 產生流程並提交產物。必要的用語修正寫入覆寫檔，並列出所有覆寫的 key。
- [ ] 4.3 設定面板新增語言選單，使用既有的 Select 元件，選項取自 `SUPPORTED_LOCALES` 的自稱。保存失敗時顯示提示。
- [ ] 4.4 `:lang(zh-TW)` 與 `:lang(zh-CN)` 設定 TC 與 SC 字型堆疊。
- [ ] 4.5 煙霧測試：以 en 與 zh-CN render 首頁、Chat 工作區、設定面板，斷言主要標題與語言選單已翻譯，且沒有顯示任何 key 原文。
- [ ] 4.6 測試：回覆串流中切換語言，不取消也不重複送出，之後的取消行為不變。（ui-localization：回覆進行中切換語言不影響執行）
- [ ] 4.7 回報 build 產物的 bundle 增量。

驗證：`cd frontend && npm run lint && npm run test && npm run build`

## 5. backend 回答語言

- [ ] 5.1 新增 backend 的 `Record<AgentLocale, string>` 語言顯示名稱，以 enum 為 key，並有單一來源與測試。
- [ ] 5.2 chatbot、math、mcp 三個 prompt 改為「使用與使用者訊息相同的語言回答；無法判斷時使用設定 locale 的語言」。`getCurrentDate()` 依設定 locale 格式化。不得新增語言偵測邏輯，不得依模型名稱分支。未被引用的 4 個 prompt 函式不修改。
- [ ] 5.3 deterministic 測試：AGENT_LOCALE 為 `en`、`zh-TW`、`zh-CN` 與無效值時，三個 prompt 的組裝結果與日期格式；deep research 與 shopping 的 prompt 不變。既有 chatbot、math、mcp 的錯誤、逾時與取消測試維持通過。（assistant-answer-language：除 live 外的所有 Scenario）
- [ ] 5.4 （需明確 live 旗標）live smoke：分別以英文、繁中、簡中問題問 chatbot，記錄模型、參數與回答語言（人工判讀，不以 Regex 判斷）。未執行時在 implementation_result 標為未驗證。

驗證：`cd backend && npm run lint && npm run test && npm run build`

## 6. 回歸

- [ ] 6.1 BFF 無程式變更，執行既有驗證作為回歸。

驗證：`cd bff && npm run build && npm run test`

- [ ] 6.2 執行 frontend e2e，確認既有情境不受影響。

驗證：`cd frontend && npm run test:e2e`

- [ ] 6.3 確認 Git Diff 只包含本 Change 範圍的 frontend 與 backend 檔案，`bff/` 無變更。

驗證：`git diff --stat <base>...HEAD`
