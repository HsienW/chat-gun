## 1. frontend：右上角語言選單

- [x] 1.1 新增右上角語言選單元件（design D1–D3）：沿用 `@/components/ui/select`，選項依 `SUPPORTED_LOCALES` 順序、以自稱顯示；觸發控制項只顯示目前語言與 chevron，不渲染可見 label，以 `aria-label={t('settings:language.label')}` 提供可存取名稱；切換中停用；`persisted: false` 顯示 `settings:language.saveFailed`，例外顯示 `settings:language.switchFailed`，寫入常駐的 `role="status"` 容器，下一次切換開始時清除；run 進行中不鎖定。（ui-localization：右上角顯示目前語言、可存取名稱隨介面語言更新、展開語言選單、關閉選單不切換、切換成功並保存、保存失敗時仍切換並提示、切換失敗時提示、切換處理中不可重複觸發）
- [x] 1.2 在 `App` 層渲染該元件，固定於右上角，使用與左上角模式切換容器相同的 spacing token（`top-4`、`right-4`）與 `z-50`；首頁、Gun Chat、Gun Shop 都顯示。不改動 `ModeSwitcher`、回首頁按鈕或其他元件行為。（ui-localization：右上角間距與左上角模式切換一致、窄螢幕不互相遮擋）

驗證：`cd frontend && npm run lint && npm run test && npm run build`

## 2. frontend：設定面板移除語言區塊

- [x] 2.1 `ChatSettings` 移除語言選單、`languageNotice`、`switching`、相關 import 與 `dismissOutside` 中的 `data-locale-options` 分支（design D5）；面板其他行為不變。（ui-localization：設定面板不再包含語言選單）

驗證：`cd frontend && npm run lint && npm run test && npm run build`

## 3. frontend：測試

- [x] 3.1 更新 `App.locale.test.tsx`：不打開設定面板，直接以 `combobox` 可存取名稱操作右上角選單；涵蓋 en、zh-CN 渲染、首頁與工作區都存在、無可見「介面語言」文字、依序切換三種語言時首頁文案與 `document.documentElement.lang` 更新、保存失敗提示在設定面板關閉時可見。既有斷言改寫為新行為，不得只刪除。
- [x] 3.2 新增右上角元件測試：選項順序與 `aria-selected`、Escape 關閉且焦點回觸發控制項且語言不變、`setLocale` 拋出例外時顯示切換失敗提示並恢復可操作、切換處理中停用、可存取名稱隨語言更新。
- [x] 3.3 更新 `ChatSettings.test.tsx`：新增斷言打開面板後沒有語言 combobox 與「介面語言」標題，身分與資料權利區塊仍在；既有斷言不放寬。
- [x] 3.4 新增或沿用既有串流測試方式，斷言 run 串流中切換語言不呼叫 `stop`、不重新 `submit`，語言選單可操作。（ui-localization：回覆進行中切換語言不影響執行）

驗證：`cd frontend && npm run test`（含 `locale:check`，三種語言 resource 不應有任何變更）

## 4. 版面驗證

- [x] 4.1 在 `frontend/e2e/` 新增 Playwright 測試：桌面寬度與 375px 下，首頁與 Gun Chat、Gun Shop 工作區的語言觸發控制項與左上角容器 bounding box 不重疊；語言觸發控制項到視窗頂端與右緣的距離等於左上角容器到視窗頂端與左緣的距離（容許 1px 誤差）；兩側控制項都可點擊。（ui-localization：右上角間距與左上角模式切換一致、窄螢幕不互相遮擋）
- [x] 4.2 確認右上角控制項在首頁與工作區頂端不遮住任何可操作元素；附截圖。若 e2e 環境無法執行，在 implementation_result 的 `verification.notExecuted` 標示並附手動截圖。

驗證：`cd frontend && npm run test:e2e`

## 5. 回歸與證據

- [x] 5.1 確認 Git Diff 只含 frontend 本 Change 範圍的檔案；`frontend/src/i18n/locales/**`、BFF、backend 無變更。
