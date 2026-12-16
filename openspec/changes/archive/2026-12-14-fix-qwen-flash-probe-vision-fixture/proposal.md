## Why

2026-11-21，Change `evaluate-qwen35-flash-quality-gate` 以北京 endpoint 執行 `qwen3.5-flash` 能力 probe 時，vision 一項失敗。Codex 的診斷證實：同一 endpoint、模型與請求格式下，128×128 PNG 回 HTTP 200，probe 內建的 1×1 PNG 回 HTTP 400，provider 錯誤碼為 `invalid_parameter_error`，訊息指出圖片寬高都必須大於 10 像素。

問題有兩個：

1. **測試圖不合規**。probe 的 vision 測試使用內嵌 1×1 PNG。阿里雲端點拒絕寬或高不大於 10 像素的圖片，所以 vision 一律失敗，與模型是否支援影像輸入無關。
2. **失敗原因不可見**。probe 把 HTTP 400／404／422／501 都歸類為 `unsupported`，也不保存 provider 錯誤碼。evidence 只寫「unsupported」，看不出是「模型不支援 vision」還是「請求參數不合法」。

部署 Change `demo-predeploy-cost-and-packaging` 規定新加坡 probe 任一項失敗就不得部署。probe 修正前，部署會被假性失敗擋下。

## What Changes

- probe 的 vision 測試圖改為內嵌、合成、寬高各至少 64 像素的 PNG。不含個資，不連外部圖床。
- probe 結果在請求失敗時，另外保存 provider 回傳的錯誤碼（只保存經格式檢查的短代碼）。不保存回應本文、錯誤訊息、header、API Key 或完整 URL。
- 既有穩定錯誤分類（`provider_error`、`timeout`、`schema_invalid`、`unsupported`、`cancelled`、`missing_credentials`、`disabled`、`invalid_configuration`）與 HTTP 狀態對分類的規則不變。
- 補 probe 單元測試：測試圖尺寸、provider 錯誤碼保存、錯誤碼格式不合法或無法解析時省略、輸出不含 provider 本文。
- 修改 `generation-model-profile` 的 Requirement「新加坡國際 endpoint 相容性以手動 live probe 驗證」，加入測試圖尺寸與 provider 錯誤碼兩項規範。

## Capabilities

### New Capabilities

（無）

### Modified Capabilities

- `generation-model-profile`：live probe 的影像輸入測試圖必須符合 provider 最小尺寸限制；失敗項目保存經清理的 provider 錯誤碼。

## Impact

- **受影響套件**：只有 `backend` 的評測 probe 模組及其單元測試。`frontend`、`bff` 不受影響。
- **受影響能力域**：生成模型相容性驗證（evaluation probe）。產品 runtime、LangGraph graph、Tool、Prompt、BFF Route 都不變。
- **公開契約**：probe evidence JSON 每項結果新增一個選填欄位（provider 錯誤碼）。屬向後相容新增；既有欄位與語意不變。
- **下游 Change**：`demo-predeploy-cost-and-packaging` 的新加坡 probe 可在本 Change 合併後重跑。`evaluate-qwen35-flash-quality-gate` 已用診斷證據放行 vision，不需重跑。

## 目標

- vision probe 只因模型或 endpoint 真的不支援影像輸入才失敗，不再因測試圖尺寸失敗。
- probe 失敗時，evidence 能看出 provider 錯誤碼，供操作者判讀原因。

## 非目標

- 不改變 HTTP 狀態對錯誤分類的映射（例如不把 400 從 `unsupported` 拆出）。分類變動會影響兩個進行中 Change 的判讀規則，另案處理。
- 不新增 HTTP 狀態碼或錯誤訊息到 evidence。
- 不修改 probe 以外的 backend 行為，不修改 live test 的啟用旗標、逾時或 evidence 路徑。
- 不在本 Change 執行任何 live probe（live 驗證屬 `demo-predeploy-cost-and-packaging`）。

## 風險

- **provider 錯誤碼可能夾帶敏感內容**：若直接保存任意字串，可能把錯誤訊息或識別資訊寫進 evidence。以嚴格格式檢查與長度上限限制，不合格就省略。
- **錯誤回應本文過大或非 JSON**：讀取設有大小上限，解析失敗時省略錯誤碼，分類照常記錄。
- **新尺寸仍不符其他區域限制**：64×64 遠高於已知下限 11 像素，且遠低於常見上限。新加坡若另有限制，錯誤碼會出現在 evidence 中，方便判讀。

## 回滾策略

本 Change 只動 probe 模組與其測試。回滾即 revert 該 commit；evidence 新欄位為選填，舊讀取方不受影響。
