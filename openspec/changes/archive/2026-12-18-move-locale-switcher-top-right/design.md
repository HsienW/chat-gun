## Context

目前的版面與元件：

- `ChatSettings` 在 `App` 層渲染，固定於左下角（`fixed bottom-4 left-4 z-50`），首頁與入口工作區都會顯示。彈出面板內依序是語言選單（可見 label「介面語言」加 Radix `Select`）、`IdentityLifecyclePanel`、`SubjectRightsPanel`。語言切換呼叫 `setLocale`，`persisted: false` 時顯示 `settings:language.saveFailed`，拋出例外時顯示 `settings:language.switchFailed`，切換中停用選單。
- 因為 `Select` 的選項以 Portal 渲染在面板外，`ChatSettings` 的「點擊外部關閉」邏輯特別排除帶有 `data-locale-options` 的元素。
- 左上角模式切換只在入口工作區顯示，容器為 `fixed top-4 left-4 z-50 flex items-center gap-2`，內含 `ModeSwitcher` 與回首頁按鈕。
- 支援語言與自稱名稱由 `SUPPORTED_LOCALES` 單一來源定義（`en` English、`zh-TW` 繁體中文、`zh-CN` 简体中文）。
- 本 Change 只涉及 frontend。frontend、BFF 與 backend 的責任邊界不變：語言切換完全在瀏覽器內完成，不呼叫 BFF，也不影響進行中的 run。

## Goals / Non-Goals

見 proposal。

## Decisions

### D1：獨立的右上角語言選單元件，在 `App` 層渲染

新增一個只負責介面語言的元件（例如 `LocaleSwitcher`），在 `App` 層與 `ChatSettings` 同一層渲染，因此首頁與入口工作區都會顯示，且切換入口或模式時不會重新掛載而遺失提示。

容器固定於右上角，使用與左上角模式切換相同的間距值（`top-4`、`right-4`，對應左上角的 `top-4`、`left-4`），層級與左上角相同（`z-50`）。間距值以相同的 Tailwind spacing token 表達，不寫死像素。

替代方案：把語言選單放進左上角容器或工作區元件內。缺點是首頁沒有左上角容器，語言切換會在首頁消失，比現況（首頁可經設定面板切換）倒退，因此不採用。

### D2：沿用既有 Radix `Select`，觸發控制項不顯示標題

沿用 `@/components/ui/select` 的 `Select`、`SelectTrigger`、`SelectValue`、`SelectContent`、`SelectItem`。Master 提供的截圖即為這組元件目前的外觀：觸發控制項顯示目前語言自稱與 chevron，展開後列出三種語言，目前語言右側有勾號。沿用它可保留既有鍵盤操作（方向鍵、Enter、Escape、typeahead）、`role="combobox"`／`role="option"` 與 `aria-selected` 語意。

- 觸發控制項不渲染可見 label；以 `aria-label={t('settings:language.label')}` 提供可存取名稱，隨介面語言更新（zh-TW「介面語言」、en「Interface language」、zh-CN「界面语言」）。
- 選項依 `SUPPORTED_LOCALES` 陣列順序渲染，顯示文字為各語言自稱，不依目前介面語言翻譯。
- 選項內容位置沿用 `SelectContent` 預設的 `popper`，在右上角會向下展開；必要時以 `align="end"` 讓選單右緣對齊觸發控制項，避免超出視窗右側。

替代方案：仿照 `ModeSwitcher` 自寫 `menu`／`menuitemradio`。會重複既有 `Select` 已具備的鍵盤與可存取行為，且外觀與截圖不同，因此不採用。

### D3：提示訊息顯示在語言選單旁

保存失敗（`settings:language.saveFailed`）與切換失敗（`settings:language.switchFailed`）改由右上角元件管理並顯示在觸發控制項下方、靠右對齊，首頁與工作區都看得到，不需要打開設定面板。

- 元件內保留一個常駐的 `role="status"` 容器，提示文字寫入其中，讓輔助技術能可靠宣讀；沒有提示時容器為空且不佔可見空間。
- 提示持續顯示到下一次切換開始時清除，與現行行為相同。
- 切換處理中（`setLocale` 尚未完成）停用觸發控制項，避免重複觸發，與現行行為相同。
- 切換語言不鎖定於 run 進行中或等待澄清：語言切換不影響 run，沿用現行規格「回覆進行中切換語言不影響執行」。

### D4：翻譯 key 不搬移

可存取名稱與提示沿用 `settings:language.label`、`settings:language.saveFailed`、`settings:language.switchFailed`。namespace 只是 resource 組織方式，不影響使用者可見文字。搬移 key 需要同時修改三種語言 resource 並重新產生 zh-CN，與本 Change 目的無關，因此不做。`settings:language.*` 不再被設定面板使用，但仍由右上角元件使用，不會成為孤兒 key。

### D5：設定面板移除語言區塊

`ChatSettings` 移除語言選單、`languageNotice`、`switching` 狀態與相關 import；`dismissOutside` 中排除 `data-locale-options` 的分支一併移除（面板內已沒有 Portal 選單）。面板標題、關閉按鈕、Escape／點擊外部／焦點離開關閉、`IdentityLifecyclePanel` 與 `SubjectRightsPanel` 行為不變。

### D6：窄螢幕與內容重疊

- 375px 寬度下，左上角（模式切換加回首頁按鈕）與右上角語言選單 MUST 不重疊，且都可點擊。語言觸發控制項不得以固定寬度撐開；過長時由既有 `line-clamp-1` 截斷。
- 首頁內容置中且有上方留白；工作區上方已有左上角固定控制項的同類空間。實作時確認右上角控制項在首頁與工作區頂端不遮住任何可操作元素；若遮住，只能調整本 Change 新增元件或其容器的版面，不得改動其他元件行為。

## 資料流

```text
使用者在右上角選擇語言
  → LocaleSwitcher 呼叫既有 setLocale(code)
  → i18next 切換語言，更新 document.documentElement.lang，嘗試寫入 localStorage
  → persisted: false → 顯示 saveFailed；拋出例外 → 顯示 switchFailed
  → 所有 useTranslation／i18n.t 的元件重新渲染為新語言
```

不涉及 BFF 或 backend，不送出任何網路請求。

## 錯誤、取消與狀態語意

| 情境 | 行為 |
| --- | --- |
| 保存成功 | 切換語言，無提示 |
| `localStorage` 寫入失敗 | 仍切換語言，顯示 saveFailed |
| `setLocale` 拋出例外 | 顯示 switchFailed，選單恢復可操作；語言是否已部分切換取決於 i18next，與現行行為相同，本 Change 不改變 |
| 切換處理中再次操作 | 觸發控制項停用，不會重複呼叫 |
| run 串流中切換 | 不取消、不重送 run，串流持續；之後取消行為與切換前相同 |
| Escape 或點擊外部 | 選單關閉，焦點回到觸發控制項，語言不變 |

此能力沒有逾時、重試或串流事件；不新增任何 Terminal State。

## 測試計畫

- 元件測試（Vitest + Testing Library）：
  - 首頁與 Gun Chat、Gun Shop 工作區都能以 `getByRole('combobox', { name: <介面語言的翻譯> })` 找到右上角選單，且不必打開設定面板。
  - 觸發控制項顯示目前語言自稱；畫面上沒有可見的「介面語言」文字（`queryByText` 為空），但可存取名稱存在。
  - 展開後依序列出 English、繁體中文、简体中文；目前語言的 option `aria-selected="true"`。
  - 依序切換 en、zh-CN、zh-TW，首頁文案即時更新，`document.documentElement.lang` 正確。
  - 保存失敗時仍切換，且提示在設定面板關閉的狀態下可見；`setLocale` 拋出例外時顯示切換失敗提示。
  - Escape 關閉選單，焦點回到觸發控制項，語言不變。
  - 打開 Setting 面板後沒有語言 combobox，也沒有「介面語言」標題；身分與資料權利區塊仍在。
  - run 串流中切換語言不呼叫 `stop`、不重新 `submit`（沿用既有測試方式）。
- 既有 `App.locale.test.tsx` 與 `ChatSettings.test.tsx` 中依賴舊位置的測試改為斷言新行為，不得只刪除；`ChatSettings.test.tsx` 其他斷言不放寬。
- 版面（Playwright，`npm run test:e2e`）：375px 與桌面寬度下，首頁與工作區右上角語言觸發控制項的 bounding box 與左上角容器不重疊；語言觸發控制項到視窗頂端與右緣的距離，等於模式切換容器到視窗頂端與左緣的距離。若 e2e 環境無法執行，以截圖記錄並在 implementation_result 標示未自動化。
- 既有驗證：`cd frontend && npm run lint && npm run test && npm run build`（`test` 已包含 `locale:check`）。

## Risks / Trade-offs

- **Portal 選單與設定面板同時開啟**：兩者都是 `z-50`。使用者在設定面板開啟時點擊右上角選單，`ChatSettings` 的點擊外部邏輯會關閉面板；這是可接受行為，與點擊其他外部元素一致。
- **namespace 語意**：`settings:language.*` 在設定面板外使用，屬於組織上的小瑕疵，換取 resource 零變更（D4）。
- **視覺比對依賴人工**：間距一致以 e2e 量測為主；若 e2e 無法執行，只能以截圖人工確認。

## Migration Plan

無資料遷移。部署 frontend 即生效；回退 frontend commit 即恢復原位置。

## Open Questions

1. 右上角語言選單是否也要在首頁顯示：本計畫採「首頁與工作區都顯示」（D1），理由是現況首頁可經設定面板切換語言，移除後若首頁沒有入口會造成功能倒退。請 review-plan 確認。
