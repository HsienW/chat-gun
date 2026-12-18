## MODIFIED Requirements

### Requirement: 入口拆分 MUST 保留既有跨層契約

入口拆分 MUST NOT 改變 Graph ID、BFF Route、Runtime Event、錯誤碼、Terminal State 或 request payload shape，且入口拆分本身 MUST NOT 需要 backend 或 BFF 變更。唯一例外是深度研究 request 不再附帶 `reasoning_model`，此例外由 `frontend-model-selection` 規定，MUST NOT 延伸到其他欄位。`assistant-model-profile` 新增的唯讀 `GET /api/model-profile` 屬於另一能力的純新增 Route，MUST NOT 改變任何既有 Route 或 request payload shape。

#### Scenario: 契約不變
- **GIVEN** 入口拆分已實作
- **WHEN** 比對相同目標 assistant 在入口拆分前後送出的 request
- **THEN** request 欄位 MUST 相同
- **AND** 深度研究 request MUST 只差在不附帶 `reasoning_model`
- **AND** Graph ID 與既有 BFF Route MUST 沒有變更

#### Scenario: 新增模型資訊端點不影響 run request
- **GIVEN** frontend 已讀取 `GET /api/model-profile`
- **WHEN** 使用者在 Gun Chat 或 Gun Shop 送出訊息
- **THEN** run request 的 Route 與欄位 MUST 與讀取前相同
- **AND** 模型資訊讀取失敗 MUST NOT 改變目標 assistant 的推導結果

#### Scenario: BFF 結構化錯誤在入口工作區中呈現
- **GIVEN** 使用者在 Gun Chat 或 Gun Shop
- **WHEN** BFF 回傳既有 `ErrorEnvelope`（含未知錯誤碼）
- **THEN** 前端 MUST 依 `frontend-chat` 既有規則分類與顯示
- **AND** MUST NOT 以顯示文案推測狀態
