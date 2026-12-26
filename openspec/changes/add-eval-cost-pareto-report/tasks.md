## 施工前提

- 程式基準由 Master 在 apply-change 前指定（建議 D8 `add-hybrid-retrieval` 合併後的主線）。
- 本 Change 不執行 live run、不產生模型費用。所有驗證都以 deterministic 測試與既有已錄 run 完成。
- 每組任務可獨立驗收；1 → 2 → 3 為後端依賴順序，4 可在 2 完成後與 3 並行，5 依賴 2 與 4，6 為收尾。

## 1. 平台用量觀測範圍（backend）

- [x] 1.1 在平台用量模組新增有界觀測範圍：可巢狀、事件只交給最內層範圍、沒有範圍時不做事；觀測者錯誤被隔離並在範圍內記為觀測失敗。對應 Requirement「評測用量 MUST 取自用量帳本的 provider 出口事件」。
- [x] 1.2 在帳本入帳點同步把同一份事件交給觀測範圍；帳本寫入器、計價、儲存與歸因不改。
- [x] 1.3 測試：一般呼叫、結構化輸出修復重試、fallback、串流缺用量、embedding／rerank 各自成為一筆事件；巢狀範圍歸屬最內層；沒有範圍時帳本結果與本變更前相同；觀測者拋錯時 provider 回應與帳本不受影響且範圍記錄觀測失敗；既有用量與帳本測試（含 layer boundary）全部通過。
- 驗證：`cd backend && npm run lint && npm run test && npm run build`

## 2. 逐題用量、計價與單價表 provenance（backend）

- [x] 2.1 定義逐題呼叫紀錄與計價狀態（已計價／未量測／未計價）、角色（受測系統／評分 judge／run 層準備）的單一來源型別與 runtime 驗證；計價使用平台既有計價函式，未量測不使用缺用量估算值。對應 Requirement「逐題用量 MUST 區分已計價、未量測與未計價」。
- [x] 2.2 評測啟動時（呼叫任何模型前）把單價表完整內容、幣別與正規化內容雜湊寫入 provenance；單價表不合法時以設定錯誤結束且不寫結果。對應 Requirement「成本 MUST 依版本化單價表計算並寫入 provenance」。
- [x] 2.3 kb-eval runner：run 範圍、每題範圍、faithfulness judge 範圍；呼叫清單寫入逐題結果（含失敗題）。
- [x] 2.4 chain-eval runner：run 範圍（含 live 知識匯入等準備呼叫）、每案例範圍、judge 範圍；呼叫清單寫入逐案例結果。
- [x] 2.5 research-eval runner：run 範圍、每題範圍；逾時題目的晚到回應歸屬原題並標示結束後到達。
- [x] 2.6 測試（假 gateway、固定每題呼叫次數）：三個 runner 每次呼叫都歸屬正確題目與角色；未量測、未計價、0 次呼叫、逾時晚到、取消後未執行題目沒有呼叫；同模型的 judge 與合成依呼叫位置分角色；單價表項目順序不同雜湊相同；空單價表全部未計價；不合法單價表在呼叫模型前失敗。對應 Requirement「受測系統與評分 judge 的成本 MUST 分開記錄」。
- 驗證：`cd backend && npm run lint && npm run test && npm run build`

## 3. run 層用量摘要、research P95 與報表（backend）

- [x] 3.1 由逐題呼叫清單推導 run 層用量摘要（獨立於既有指標摘要）：分組、成本完整題數、各角色呼叫與 token 合計、已計價金額、受測系統每題平均／P50／P95（不完整時為 null）、準備用量、晚到呼叫數、幣別與單價表雜湊。對應 Requirement「run 層用量摘要 MUST 獨立於既有指標摘要並可重算」。
- [x] 3.2 research-eval 延遲摘要新增 P95 並記錄摘要定義版本；rescore 寫入其所用版本；執行身分欄位不變。對應 Requirement「research-eval 延遲摘要 MUST 提供 P95」。
- [x] 3.3 kb-eval、chain-eval、research-eval 的 Markdown 報表在有用量紀錄時新增用量段落，標示費用來源為 run 內計量、幣別與單價表雜湊；research 延遲列為 P50／P90／P95。沒有用量紀錄的舊 run 報表輸出不變。對應 Requirement「run 內計量 MUST 標示費用來源且 MUST NOT 取代 console 實際費用」。
- [x] 3.4 測試：全部完整與一題不完整的摘要；同一組逐題結果在本變更前後的既有指標摘要欄位集合與數值相同；research 新 run 有 P95 與版本、舊 run 重算不變；既有報表 snapshot／baseline 測試對舊 run 不變。
- 驗證：`cd backend && npm run lint && npm run test && npm run build`

## 4. evaluation-py 用量模型與一致性（evaluation-py）

- [x] 4.1 資料模型新增可選的逐題用量、用量摘要、單價表快照與 research 摘要定義版本；封閉集合未知值以檔案路徑與欄位路徑報錯。
- [x] 4.2 一致性檢查新增：依單價表快照重算逐次金額與計價狀態、重算用量摘要全部葉節點並完全比對；research 依摘要定義版本重算 P95。既有指標摘要比對、例外清單與誤差規則不變，不新增例外。
- [x] 4.3 測試：以 TS 測試產生的 fixture（含已計價、未量測、未計價、0 次呼叫、晚到）通過比對；竄改金額、未知計價狀態、竄改 research P95 皆失敗並指出位置；全部已錄舊 run 的 parity 結果與本變更前相同。對應 Requirement「用量紀錄 MUST 以版本化模型驗證並與 TS 用量摘要重算一致」。
- 驗證：`cd evaluation-py && uv run --locked ruff format --check . && uv run --locked ruff check . && uv run --locked mypy && uv run --locked pytest`

## 5. Pareto 前沿報告（evaluation-py）

- [x] 5.1 新增版本化前沿定義 JSON Schema 與一份 kb-eval 範例定義（品質指標與方向由定義明示）。
- [x] 5.2 新增 Pareto 子指令：輸入檢查、每配置三維點值與雜訊（沿用統計摘要的重複 run 組與 bootstrap、執行身分檢查）、成本維度納入規則與重新計價、支配關係與雜訊標示、JSON 與 Markdown 輸出、原子寫入；不修改既有子指令。對應 Requirement「Pareto 前沿報告 MUST 只報告、不判定」。
- [x] 5.3 測試：spec 中每個 Scenario 一個以上測試（三維前沿、雜訊內被支配、舊 run 兩維、雜湊不同與重新計價、越低越好、缺方向、資料集雜湊不同、不可發布 run、N=1、點值相同、結束碼不變、中斷、位元組相同）。
- [x] 5.4 以既有已錄 kb-eval run（沒有用量紀錄）實際產生一份兩維前沿報告作為範例，確認成本維度未納入的說明正確；報告不含題目、回答、URL 或 API Key。
- [x] 5.5 README 新增 Pareto 指令說明、前沿定義欄位、成本維度納入條件與「只報告不判定」聲明。
- 驗證：`cd evaluation-py && uv run --locked ruff format --check . && uv run --locked ruff check . && uv run --locked mypy && uv run --locked pytest`，並執行 5.4 的指令。

## 6. 收尾

- [x] 6.1 執行全部受影響套件的完整驗證（backend lint／test／build；evaluation-py format／lint／mypy／pytest 與已錄 run parity），記錄實際結果。
- [x] 6.2 確認 Git Diff 只含本 Change 範圍；frontend、bff、production graph、帳本行為無變更。
- [x] 6.3 implementation_result 如實列出：未執行 live run、成本維度尚無真實 run 資料、run 內計量與帳單的已知差異（thinking、快取、折扣、免費額度）。
