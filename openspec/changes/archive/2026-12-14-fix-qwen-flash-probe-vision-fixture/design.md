## Context

- live probe 是 opt-in 測試，以 `RUN_QWEN_FLASH_PROBE=true` 啟用，依序檢查 text、json_object、tool_calling、vision、thinking_off 五項，只回傳分類結果。
- vision 項目目前內嵌 1×1 PNG。2026-11-21 的診斷證實北京 endpoint 對此圖回 HTTP 400 `invalid_parameter_error`（寬高須大於 10 像素），同格式 128×128 PNG 回 200。
- 非成功 HTTP 狀態目前直接分類（400／404／422／501 → `unsupported`，其他 → `provider_error`），不讀取回應本文，因此 evidence 無法看出原因。
- 進行中的 `evaluate-qwen35-flash-quality-gate` 規定 probe 紀錄「只含能力分類、錯誤碼與 endpoint 主機名稱」，不得含 provider 回應內容、header、API Key 或完整 URL。本 Change 新增的 provider 錯誤碼屬「錯誤碼」，與該規定相容；HTTP 狀態碼與錯誤訊息不加入。

## Goals / Non-Goals

**Goals：**

- vision 測試圖符合 provider 最小尺寸限制，且仍為內嵌、合成、無個資。
- 失敗項目保存經清理的 provider 錯誤碼，供判讀原因。
- 對既有 evidence 讀取方向後相容。

**Non-Goals：**

- 不改變 HTTP 狀態對穩定錯誤分類的映射。
- 不保存 HTTP 狀態碼、錯誤訊息、回應本文或 header。
- 不修改 live test 啟用方式、逾時、evidence 路徑或其他 backend 模組。
- 不執行 live probe。

## Decisions

### D1：測試圖改為內嵌 64×64 合成 PNG

- 以離線、可重現的方式產生單色 64×64 PNG（8-bit、無 ancillary chunk、無 metadata），以 base64 data URL 常數內嵌，取代現有 1×1 圖。
- 64 像素相對已知下限（寬高 > 10）留有足夠餘裕，檔案仍在 1 KiB 以內，不顯著增加請求大小與 token 成本。
- 註解說明尺寸理由與「合成、無個資、不連外部圖床」。

替代方案：

- **執行時以 `node:zlib` 動態產生 PNG**：避免不透明常數，但新增編碼程式碼與測試面，對單一固定 fixture 沒有必要。不採用。
- **沿用診斷時的 128×128**：可行，但檔案較大且沒有額外收益。不採用。

### D2：失敗項目保存 provider 錯誤碼

- `ProbeResult` 新增選填欄位 `providerErrorCode?: string`。只在 `status: "failed"` 且來自非成功 HTTP 狀態時可能出現。
- 非成功 HTTP 回應時，讀取回應本文，上限 8 KiB。以串流讀取，超過上限即取消讀取並放棄解析。
- 以 Runtime Validation（zod）解析本文為 JSON，依序取 `error.code`（OpenAI 相容格式），其次取根層 `code`（DashScope 原生格式）。這兩處是 provider 回應 envelope 的穩定協定位置，不是自然語言判斷或特殊案例分支。
- 取得的值只有在型別為字串且符合 `^[A-Za-z0-9_.-]{1,64}$` 時保存，否則省略。
- 錯誤訊息（`error.message`／`message`）、`request_id`、header 與其他欄位一律不讀入結果。
- 穩定錯誤分類 `errorCode` 仍完全依 HTTP 狀態決定，不受 provider 錯誤碼影響。

### D3：讀取錯誤本文時的逾時與取消

- 錯誤本文讀取沿用該項請求的同一個 `signal`（使用者取消 + 該項逾時）。
- 讀取期間使用者取消：沿用既有語意，該項與後續項目記錄為 `not_executed`／`cancelled`。
- 讀取期間該項逾時，或讀取、解析、格式檢查任何一步失敗：該項記錄為 `failed`，附依 HTTP 狀態得出的既有分類，省略 `providerErrorCode`。不得因錯誤碼取得失敗而把分類改為 `timeout` 或 `provider_error`。
- 計時器在讀取完成或失敗後才清除，確保讀取本文也受逾時保護。

## 各套件變更

- **frontend**：無變更。
- **bff**：無變更。
- **backend**：只修改評測 probe 模組與其單元測試。live test 檔不需修改（evidence 以 `JSON.stringify` 寫出，新欄位自動包含）。

## 安全與隱私

- probe 不是 Tool 或 MCP，不涉及權限變更。
- provider 錯誤碼經嚴格格式與長度限制，降低把訊息、識別資訊或 secret 寫入 evidence 的風險。
- 本文讀取設大小上限，避免異常大回應佔用記憶體。
- 單元測試以含假 secret 的錯誤本文驗證 evidence 不含本文、訊息、Authorization 或 API Key。

## Risks / Trade-offs

- [provider 把敏感值放在 `code` 欄位] → 格式限制只允許短代碼，長度上限 64；屬可接受殘餘風險。
- [新加坡 endpoint 有不同圖片限制] → 64×64 落在常見上下限之間；若仍失敗，錯誤碼會出現在 evidence。
- [`unsupported` 仍混合多種 4xx] → 本 Change 刻意不改分類，以 provider 錯誤碼輔助判讀；分類調整列為後續建議。

## Migration Plan

- 無資料遷移。evidence 新增選填欄位，舊 evidence 與讀取方不受影響。
- 回滾：revert 本 Change 的 commit。

## Open Questions

（無）
