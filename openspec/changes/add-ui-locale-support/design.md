## Context

可行性排查的證據（2026-11-26／27，唯讀）：

- **frontend 文案現況**：
  - 4 個集中 catalog：`FRONTEND_ERROR_MESSAGES`、commerce labels、`RUNTIME_EVENT_LABELS`／`RUN_STATUS_LABELS`、`ADMISSION_MESSAGES`。
  - 15 個元件內有 inline JSX 文字與局部 `LABELS` 常數。
  - 作者的命名風格如下，新的 resource key MUST 對齊：
    - 匯出常數用 `SCREAMING_SNAKE` 加 `_MESSAGES`／`_LABELS` 後綴，並宣告 `as const`。
    - 內部 key 用 camelCase，依功能巢狀分組。
    - 狀態對應表用 `Record<BackendEnum, string>`，key 直接使用後端的 snake_case 值，查詢時透過 getter 提供 unknown fallback。
    - 需要插值的文案寫成函式。
- **同詞異義**：「關閉」同時表示 Close 與 Off；天氣的 `unknown` 狀態在兩個元件分別顯示「完成」與「未知結果」。因此 key MUST 依語意命名，不得依文字合併。
- **建立時就固定成字串的文案**：取消回覆的 assistant 訊息、`ProcessedEvent.title`、`agent.plan.start` 的 `ProcessedEvent.data`、`ImageUploadItem.error`、`streamErrorMessage`。
- **格式化**：兩處寫死 `toLocaleString('zh-TW')`，檔案大小寫死 `MB`。
- **既有違規**：複製回答失敗只呼叫 `console.error`，沒有提示使用者。
- **backend**：
  - `AGENT_LOCALE` 已是封閉 enum（`zh-TW`、`zh-CN`、`en`），無效值退回 `zh-TW`。
  - chatbot、math、mcp 三個 prompt 寫死繁中回答；其他 agent 已採「依提問語言」。
- **參考做法**：MD 專案（HarnessMD/munder-difflin 的 PR #854，以及 `feat/zh-tw-taiwan-locale` 分支）使用 react-i18next，每個語系一份巢狀 JSON，`fallbackLng: 'en'`，搭配 OpenCC 加 glossary 的補齊工具、parity test 與 CI `--check`。

## Goals / Non-Goals

見 proposal。本文件只說明責任邊界、資料流、替代方案與風險。

## Decisions

### D1. 函式庫：i18next + react-i18next + i18next-browser-languagedetector

| 套件 | 用途 | 類型 |
|---|---|---|
| `i18next` | 翻譯核心，含插值與複數 | runtime dependency |
| `react-i18next` | React hook（`useTranslation`） | runtime dependency |
| `i18next-browser-languagedetector` | 偵測與保存語言 | runtime dependency |
| `opencc-js` | 建置前產生 zh-CN | devDependency，不進 bundle |

- 實作時 MUST 用 `npm view` 確認最新穩定版本並鎖定，並在 implementation_result 記錄版本。
- **替代方案**：
  - Lingui：以原文為 key、需要 Babel／SWC macro，生態較小。
  - Paraglide：較新，React 範例少。
  - 自建字典：插值、複數、偵測都要自己做。
  - 以上都未採用。選擇 i18next 是因為 MD 專案已驗證過這套做法，而且偵測、複數、fallback、缺 key 處理都有成熟實作。

### D2. Resource 格式與命名

```text
frontend/src/i18n/
  index.ts                # initializeI18n()；匯出 i18n 實例
  locale-config.ts        # SUPPORTED_LOCALES、DEFAULT_LOCALE、LOCALE_STORAGE_KEY（單一來源）
  locale-matcher.ts       # resolveSupportedLocale(tag)：純函式
  locale-format.ts        # formatDateTime、formatFileSize：依 locale 快取 Intl formatter
  localized-text.ts       # LocalizedText 型別與 renderLocalizedText()
  translate-enum-label.ts # enum 對應表查詢與 unknown fallback
  i18next.d.ts            # CustomTypeOptions：key 型別檢查
  locales/
    zh-TW/<namespace>.json # 原文來源，與現況逐字相同
    en/<namespace>.json    # 人工審查的英文
    zh-CN/<namespace>.json # 由產生腳本輸出，提交進版本控制
    zh-CN.overrides.json   # 依「namespace:key」覆寫 OpenCC 結果
frontend/scripts/generate-zh-cn-locale.mjs
```

- **namespace 依既有 catalog 與畫面區塊切分**：`common`、`errors`、`commerce`、`runtimeEvents`、`admission`、`entries`、`workspace`、`identity`、`subjectRights`、`toolResult`、`weather`、`settings`。
- **key 命名規則**：
  - camelCase、依功能巢狀，對齊作者風格，例如 `errors:imageUpload.tooManyImages`。
  - enum 對應表的葉節點直接使用後端的 snake_case enum 值，例如 `runtimeEvents:runStatus.needs_user`。
  - key MUST 表達語意，不得使用 `a`、`t1`、`text2` 這類無法識別意圖的名稱。
  - 同詞異義 MUST 分成不同 key，例如 `common:actions.close` 與 `subjectRights:consent.off`。
- **插值與複數**：
  - 函式型文案改為 `{{name}}` 插值。
  - 數量相關文案使用 i18next 複數：en 需要 `_one` 與 `_other`，zh 只需要 `_other`。
- **型別**：用 `CustomTypeOptions` 宣告 resource 型別，讓錯字的 key 在 `tsc` 階段就失敗。tsconfig 需加上 `resolveJsonModule`。
- **替代方案**：TS `as const` 模組可以保留函式型文案，但 OpenCC 產生腳本與工具鏈都以 JSON 為主，而且 JSON 能讓翻譯者直接編輯，因此採用 JSON。

### D3. 語言偵測、切換與保存

- **偵測順序**：
  1. localStorage，key 為 `LOCALE_STORAGE_KEY`（`chat-gun.locale`）。
  2. `navigator.languages`，依序比對。
  3. `DEFAULT_LOCALE`，為 `en`。
- **`resolveSupportedLocale(tag)`**：
  1. 以 `new Intl.Locale(tag).maximize()` 取得 language 與 script。
  2. language 為 `zh` 時：script 為 `Hant` 對應 `zh-TW`，`Hans` 對應 `zh-CN`。
  3. 其他語言只比對 language 子標籤，例如 `en-GB` 對應 `en`。
  4. 都不符時回傳 `undefined`，交給下一個候選。
- **為何這不違反「禁止硬映射」**：輸入是 BCP 47 tag，對照的是 script／language 子標籤，屬於穩定的 Domain Constant；它有單一來源（`SUPPORTED_LOCALES`）、未知值處理與測試，不涉及自然語言理解。
- **為何 zh-HK、zh-MO 對應到 zh-TW**：`maximize()` 會得到 `zh-Hant-HK`。對使用繁體字的讀者來說，繁中介面比英文更接近其偏好。這與 MD 新分支「不轉換、往下找」不同，是本專案的刻意選擇，已列入 proposal 的規格疑問。
- **不合法的 tag 或保存值**（例如 `zh_TW`、亂碼）：`Intl.Locale` 拋出 RangeError 時捕獲，視為不符並繼續比對下一個候選，不會中止初始化。
- **`setLocale(locale)`**：
  1. 呼叫 `i18n.changeLanguage`。
  2. 同步 `document.documentElement.lang`。
  3. 寫入 localStorage。
  4. 回傳 `{ persisted: boolean }`。寫入失敗時（隱私模式、容量滿、存取被拒）語言仍會切換，`persisted` 為 `false`，由呼叫端顯示「無法保存」提示。
- **語言選單**：
  - 放在既有的設定面板，使用既有的 Select 元件。
  - 選項名稱使用各語言的自稱（English、繁體中文、简体中文），定義在 `SUPPORTED_LOCALES`，不放進翻譯 resource。這是刻意設計，讓使用者在任何介面語言下都認得自己的語言。

### D4. Fallback 與缺 key 處理

- `supportedLngs` 為 `['en', 'zh-TW', 'zh-CN']`，並設定 `load: 'currentOnly'` 與 `nonExplicitSupportedLngs: false`。
- `fallbackLng` 為 `{ 'zh-CN': ['zh-TW', 'en'], default: ['en'] }`。
- 缺 key 時：
  - 測試與開發環境：`missingKeyHandler` 拋出錯誤，讓測試失敗。
  - 正式環境：顯示 fallback 語言的文字，並以 `console.warn` 記錄 namespace 與 key。使用者仍看得到可讀的文字，流程不中斷。
- 所有 fallback 語言也都缺少時，MUST NOT 把原始 key 顯示給使用者，改顯示 `common:fallback.unavailableText`。
  - i18next 的預設行為是回傳 key 字串，因此必須明確設定：使用鎖定版本提供的 hook（例如 `parseMissingKeyHandler`），把「所有語言都缺 key」的結果改為回傳 `common:fallback.unavailableText` 的翻譯。
  - 實作時依鎖定版本的 API 確認 hook 名稱，記錄於 implementation_result。
  - MUST 以測試證明：從所有語言 resource 移除某個 key 後，渲染結果是通用文字，不是 key。
- enum 對應表查不到時，`translateEnumLabel` 回傳該組的 `unknown` key，不顯示後端原始 enum 值，也不顯示 key。

### D5. 初始化與失敗處理

- resource 以靜態 import 打包進 bundle，執行時沒有網路載入，不存在載入逾時。
- `main.tsx` 先 await `initializeI18n()`，再 render App。
- `initializeI18n()` 失敗時改 render 靜態的雙語錯誤畫面，含「重新載入」按鈕：
  - 錯誤畫面的文字是 hard-coded 雙語常數，不依賴 i18n。這是唯一允許的例外，理由是 i18n 本身失敗時無法翻譯。
  - 不允許只寫 console 卻留下空白頁。
- **擴充點**：保留 `LocaleResourceLoader` 介面，目前只有一個 bundled 實作。未來改為懶載入時，同一個 Change MUST 加上 `AbortSignal.timeout`、失敗退回 bundled `en` 並提示使用者；本 Change 不實作。

### D6. Resource 完整性（JSON 損壞與括號未閉合）

- **建置與測試階段**：Vite 與 Vitest 匯入 JSON 時若語法錯誤，會直接失敗，不會進入正式環境。
- **新增 `locale-catalog` 測試**：逐檔讀取並 `JSON.parse`，錯誤訊息須指出檔案路徑，並檢查：
  1. 每個語系、每個 namespace 的 key 結構與 zh-TW 一致，沒有缺少、多出或型別不同。
  2. 每個葉節點都是非空字串。
  3. `{{` 與 `}}` 成對，placeholder 名稱的集合與 zh-TW 相同。
  4. 複數 key 完整：en 有 `_one` 與 `_other`，zh 有 `_other`。
  5. zh-CN 與產生腳本的輸出一致，等同 `--check`。
- **產生腳本 `generate-zh-cn-locale.mjs`**：
  - 讀檔或 parse 失敗時，輸出檔案路徑與錯誤，以非 0 exit code 結束。
  - 只轉換 `{{…}}` 與 `<…>` 之外的文字片段。轉換後 placeholder 與 tag 有任何變動就中止。
  - 覆寫檔以 `namespace:key` 精確對應。覆寫檔指向不存在的 key 時視為錯誤，避免靜默失效。
  - 輸出先寫入暫存檔，重新 parse 確認無誤後才 rename，避免留下半寫入的 JSON。
  - `--check` 模式只比對不寫入，有差異時以非 0 結束。這個模式不需要安裝 opencc-js 之外的依賴。

### D7. 存入狀態的文案改為延遲翻譯

- 新增 `LocalizedText = { key: string; params?: Record<string, string | number> }`。
- 以下 5 處改存 `LocalizedText`，在渲染時才以 `renderLocalizedText` 翻譯：
  - 取消回覆的 assistant 訊息。
  - `ProcessedEvent.title`。
  - `ProcessedEvent.data` 中由 frontend 產生的介面文案，目前只有 `agent.plan.start` 的「已建立任務規劃」。來自 backend 的 data 內容不屬於介面文案，不轉換。
  - `ImageUploadItem.error`。
  - `streamErrorMessage`。
- **對既有測試的影響**：這 5 處由字串改為 `LocalizedText` 後，直接比對字串值的單元測試會失敗，例如 `agent-runtime-events.test.ts` 對 `.title` 的斷言。處理規則：
  - 這類斷言改為先以 zh-TW 渲染（`renderLocalizedText`）再比對，預期字串保持原值。
  - 不得改成只比對 key，也不得刪除或放寬斷言。
  - 以畫面為對象的整合測試（Testing Library）不受影響，不修改。
  - 實作時 MUST 搜尋並列出所有受影響的測試檔，記錄於 implementation_result。
- **`streamErrorMessage` 的三條路徑**：串流錯誤的格式化有三條路徑（回答失敗、error envelope、通用 fallback），都要改為回傳 `LocalizedText`。
  - 通用 fallback 目前把協定值（source `frontend`、stage `langgraph_stream`、code `unknown_error`）和翻譯過的標籤（來源、階段、代碼、訊息）組成多行文字。
  - 改為單一 resource key（例如 `errors:stream.genericFallback`），協定值與原始錯誤訊息都以插值參數傳入，不得成為翻譯 key 的一部分，也不得被翻譯。
  - zh-TW 的渲染結果 MUST 與現有的多行格式逐字相同，以既有測試證明。
- **參數本身不翻譯**，例如 Tool 名稱、模型 id、檔名、後端錯誤訊息原文。它們以文字節點渲染，由 React 處理跳脫；因此 i18next 的 `escapeValue` 設為 `false`，不得改用 `dangerouslySetInnerHTML`。
- **相容性**：取消訊息的 content 欄位仍須是字串，因為 Message 型別要求如此。採用的做法：保留 content 為建立當下的 zh-TW 文字，另以穩定的 id 前綴 `local-cancelled-` 識別；渲染時依「id 前綴」與「訊息類型」改用翻譯後的文字，不依 content 文字判斷。這個 id 前綴已是既有的結構化識別。
- **狀態不從文字推導**：任何程式邏輯都 MUST NOT 比對翻譯後的文字。

### D8. 格式化

- `formatDateTime(value, locale, options)`：
  - 依 locale 與 options 快取 `Intl.DateTimeFormat` 實例。
  - 值為無效日期時，回傳 `common:fallback.unknownTime` 的翻譯，不顯示 `Invalid Date`。
- `formatFileSize(bytes, locale)`：
  - 數值部分用 `Intl.NumberFormat`，固定一位小數（`minimumFractionDigits` 與 `maximumFractionDigits` 都是 1）。
  - 單位部分由 resource `common:units.megabyte` 提供，例如 zh-TW 為 `{{value}}MB`。
  - 不使用 `Intl.NumberFormat` 的 `unit` 格式，因為它會在數字與單位之間加空格（輸出 `3.5 MB`），和現有的 `3.5MB` 不同，會破壞 zh-TW 零差異。各語言的單位寫法由 resource 決定，不寫死在程式碼。
  - 負數、NaN、Infinity 時回傳 `common:fallback.unknownSize`。
- 取代兩處寫死的 `toLocaleString('zh-TW')` 與 `formatBytes`。
- 天氣卡片的數值與單位維持後端提供，本 Change 不格式化。

### D9. 字型與文件語言

- 以 `:root:lang(zh-TW)` 與 `:root:lang(zh-CN)` 分別優先使用 TC 與 SC 字型堆疊，英文維持現狀。
- `<html lang>` 的初始值仍為 `en`，初始化完成後由 `setLocale`／`languageChanged` 同步。

### D10. 測試策略

- `test-setup.ts` 以 zh-TW 初始化 i18n，並在缺 key 時拋錯。zh-TW resource 與現況逐字相同，以畫面為對象的既有中文斷言不需要修改。
- 中間型別改為 `LocalizedText` 的單元測試依 D7 處理：先渲染再比對，預期字串不變。
- 新增的測試：
  - matcher：zh-TW、zh-HK、zh-Hant、zh-CN、zh-SG、zh、en-GB、ja、空字串、不合法 tag、保存值損壞。
  - 偵測順序：保存值優先、保存值無效時改看瀏覽器語言、都不符時使用 `en`。
  - `setLocale`：成功、localStorage 寫入拋錯（`persisted: false` 且語言已切換）、`<html lang>` 同步。
  - 缺 key：測試環境拋錯；正式環境顯示 fallback 文字、不顯示原始 key。
  - 初始化失敗時顯示雙語錯誤畫面與重新載入按鈕。
  - 格式化：三種語言的正常輸出、無效日期、負數與 NaN。
  - `locale-catalog`：D6 的 5 項檢查，加上一組故意損壞的 fixture（括號未閉合、placeholder 改名）證明檢查有效。
  - 產生腳本：placeholder 保護、覆寫檔指向不存在的 key、輸入 JSON 損壞、原子寫入（模擬中途失敗不留下輸出檔）、`--check` 漂移時以非 0 結束。
  - 煙霧測試：以 en 與 zh-CN render 首頁、Chat 工作區與設定面板，斷言語言選單與主要標題已翻譯。
  - 切換語言後，存入狀態的 `LocalizedText` 文案跟著更新。
  - 複製失敗時顯示提示。

### D11. backend：回答語言政策

- chatbot、math、mcp 三個 prompt 的語言規則改為：「使用與使用者訊息相同的語言回答；無法判斷時使用 `${locale 顯示名稱}`」。
  - locale 來自既有的 `getAgentRuntimeConfig().locale`。
  - 顯示名稱是 backend 的 `Record<AgentLocale, string>`，以 enum 為 key，並有單一來源與測試。
- `getCurrentDate()` 改為依同一個 locale 格式化。
- prompts 模組中未被引用的 4 個函式不修改（列為後續建議）。
- **不做的事**：不以 Regex、關鍵字或字元統計判斷使用者訊息的語言；不新增 run input 欄位；不讀 Accept-Language。

### D12. bff

無程式變更。既有的 `accept-language` 轉發行為不變，本 Change 也不使用它。

## Data Flow

```text
Browser 啟動
  → main.tsx：await initializeI18n()
      → detector：localStorage → navigator.languages → DEFAULT_LOCALE(en)
      → resolveSupportedLocale()：BCP 47 → en | zh-TW | zh-CN
      → bundled resources，fallbackLng
  → 成功：render App；失敗：render 雙語錯誤畫面
使用者在設定面板切換
  → setLocale()：changeLanguage → 更新 <html lang> → 寫入 localStorage（失敗時提示無法保存）
  → useTranslation 訂閱者重新 render；LocalizedText 在 render 時翻譯
backend（與 frontend 語言無關）
  → prompt：依使用者訊息語言回答；無法判斷時使用 AGENT_LOCALE
```

## Risks / Trade-offs

- **[切成英文後，backend 與 BFF 產生的文字仍是繁中]**：列為已知限制，後續 Change 再把它們改為錯誤碼或訊息碼。
- **[OpenCC 轉換的用語不道地]**：以依 key 覆寫修正，並由人工抽查。
- **[英文翻譯品質]**：由人工審查 en resource，Qwen 審查時抽查 key 的語意。
- **[Bundle 增長]**：實作時回報實際增量。超過預期時討論是否把 resource 改為依語言切割。
- **[模型回答語言]**：以 deterministic 測試確認 prompt 組裝正確；live smoke 需明確旗標，未執行時標為未驗證。
- **[i18next 版本差異]**：例如同步初始化的選項名稱在 v23 與 v24 之後不同。實作時依鎖定版本的文件設定，並以測試證明初始化完成後才 render。

## Migration Plan

1. 先完成基礎設施與 catalog 測試，此時尚未搬移任何文案。
2. 依 namespace 逐批搬移文案。每批完成後既有測試 MUST 維持全數通過，作為零差異的證據。
3. 新增英文翻譯與 zh-CN 產生，加入語言選單。
4. 最後進行 backend prompt 調整與驗證。

回退方式：回退 commit 即可，沒有資料遷移。

## Open Questions

- 無。proposal 中的規格疑問已由 Master 在技術方案確認時決定，交由 review-plan 複核。
