# Execution Summary

## 實際完成內容與 Design 差異

完成英文、繁體中文與簡體中文介面、語言切換與保存、翻譯資源驗證，以及 chatbot、math 與 MCP 的回答語言指示。前端產生的活動標題及錯誤訊息於渲染時翻譯。36／37 項任務完成，5.4 的驗證缺口列於下方。

## 主要修改檔案

- 前端語言資源與渲染邏輯位於 `frontend/src/i18n/`，資源檢查與簡中產生流程位於 `frontend/scripts/`。
- 回答語言指示與對應測試位於 `backend/src/prompts.ts` 及 `backend/src/prompts.locale.test.ts`。
- 歸檔將 9 個介面 Requirement 與 2 個回答語言 Requirement 同步至 `openspec/specs/ui-localization/spec.md` 及 `openspec/specs/assistant-answer-language/spec.md`。

## 驗證結果

歸檔前的 Change 嚴格驗證通過。CLI 移動至 `openspec/changes/archive/2026-12-02-add-ui-locale-support/`，五份來源檔案雜湊相符。正式規格中的 41 個 Scenario 與 delta 逐行相符。兩份新規格最初的 Purpose 因不足 50 字元觸發嚴格驗證警告，補足說明後全庫 93 項嚴格驗證通過。

實作階段記錄顯示 frontend lint、build、locale:check 通過，401 項單元測試通過，44 個 Playwright 案例符合預期（含 4 個既有預期失敗）。本輪只執行歸檔驗證。Qwen 審查 `review-result-qwen-05` 為 APPROVE，CCR 在 `readiness-result-02` 判定 READY_TO_ARCHIVE。

## 接受的風險與理由

Master 接受 Task 5.4 的已知限制。live smoke 未執行，模型實際用哪種語言回答沒有驗證。5.3 的 deterministic 測試涵蓋三種 locale 與無效設定的 prompt 組裝。

## 未完成項目

5.4 維持未勾選。CCR 列出以下後續工作，留待另案處理。

- weather status.unknown 的 zh-TW 與 en 文案修正（另開 Change）
- imageSizeParameter 非數字參數處理（清理建議）
- backend 並行完整測試不穩定的根因調查

## 重要決策與取捨

Master 已核准並勾選 4.1。英文 resource 採用核准文案，簡中 resource 由繁中產生並保留 9 筆用語覆寫。未知天氣狀態的現有顯示行為列入後續工作。

## Commit 建議

```text
feat(i18n): 支援三語介面與依提問語言回答

加入英文、繁體中文與簡體中文介面，支援語言切換、保存與翻譯資源檢查。
更新 chatbot、math 與 MCP 的回答語言指示及日期格式，並同步兩份 OpenSpec 規格。

OpenSpec Change: add-ui-locale-support
Co-Authored-By: Claude <noreply@anthropic.com>
```

## PR 說明草稿

### 摘要

- 新增英文、繁體中文與簡體中文介面，可從設定切換並保存語言。既有活動與錯誤訊息在渲染時翻譯，後端提供的欄位值保留原文。
- chatbot、math 與 MCP 的系統指示要求依使用者提問語言回答，無法判斷時使用部署 locale。
- 同步 ui-localization 與 assistant-answer-language 正式規格並歸檔 Change。Master 已核准 4.1 英文翻譯。

### 驗證與限制

- 歸檔後全庫 OpenSpec 嚴格驗證 93/93 通過。
- 實作階段 frontend 單元測試 401 項通過，44 個 E2E 案例符合預期（含 4 個既有預期失敗）。backend 完整測試單獨重跑通過。
- Task 5.4 維持未勾選。Master 已接受此已知限制：live smoke 未執行，模型實際回答語言未驗證。
