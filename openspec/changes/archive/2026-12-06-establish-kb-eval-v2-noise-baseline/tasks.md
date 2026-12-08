## 0. 前置確認（無費用）

- [x] 0.1 確認相依已進入施工分支：`evaluate-qwen35-flash-quality-gate` 的 Python 實作（chain-eval 支援、`c1-threshold-v1`、門檻 schema、`gate` 指令與其測試）在 commit `b2c8650`。驗證：`git merge-base --is-ancestor b2c8650 HEAD` exit 0；`git status --porcelain -- evaluation-py backend/src/knowledge/evaluation backend/package.json` 為空。任一不符就停止，交回 CCR，不得在未 commit 的他人變更上施工。
- [x] 0.2 確認 Master 決定已記錄在 CurrentState 或 Handoff，且與 proposal「Master 決定」一致：量測模型 `qwen3.7-plus`、N = 3、v1 補跑 2 次、費用上限 CNY 6、無人值守模式，以及最多嘗試次數（v2 4 次、v1 最多 4 次，design D-3）。缺任一項或不一致就停止，交回 CCR。對應 Requirement：重複執行 MUST 有費用上限與有界的嘗試次數。
- [x] 0.3 確認 `backend/.env` 的評測設定：endpoint 為北京主機、kb-eval 生成用途的專屬設定解析為 `qwen3.7-plus`、其他生成用途解析為 `qwen3.5-flash`、`LLM_THINKING_DEFAULT_ENABLED=false`、rerank endpoint 已設定。只回報「已設定／未設定」、解析出的模型名稱與 endpoint 主機名稱，不輸出 key 或完整 URL（design D-6）。
- [x] 0.4 啟動並確認本機依賴：`docker compose up -d knowledge-postgres`，再執行 `docker compose ps`，`knowledge-postgres` 為 healthy。確認北京主機的 DNS 解析不是 fake-ip（不在 198.18.0.0/15）。記錄是否使用代理（不記錄代理帳密）。
- [x] 0.5 以唯讀查詢確認知識索引的 corpus 版本、embedding space 與 chunking 設定為 `kb-v1`、`text-embedding-v4:1024`、`kb-chunk-v1`、900、120，且 shell 與 `backend/.env` 都沒有設定 `KB_CHUNKING_POLICY_VERSION`、`KB_CHUNK_TARGET_CHARS`、`KB_CHUNK_OVERLAP_CHARS`（只回報有無）。任一不符就停止並交回 CCR，不得重新 ingest（design D-6）。

## 1. CLI 輸出不覆寫（無費用）

- [x] 1.1 kb-eval CLI 在取得憑證、建立模型之前檢查輸出位置；已有 run 檔或 provenance 檔時，以可辨識的錯誤碼結束，且不修改任何檔案。位置不存在、為空或只含人工抽查檔時照常執行。對應 Requirement：評測輸出 MUST NOT 覆寫既有結果。補測試：既有 run 檔被拒絕且未建立任何模型、既有 provenance 被拒絕、只有人工抽查檔可執行並讀到該檔、位置不存在可執行、檢查前取消不呼叫模型也不寫入、未指定資料集仍使用 v1。驗證：`cd backend && npm run lint && npm run test && npm run build`。

## 2. Python 雜訊報告（無費用）

- [x] 2.1 新增執行身分的抽取與比對（欄位依 design D-1），以及 `repeatability` 指令的輸入驗證：run 完成且可發布、先通過 parity、單一資料集版本、依檢索設定分組、同組執行身分相同、每組至少兩個 run。任一不符時以非零狀態結束、列出原因，且不寫出報告。補測試：只有一個 run、endpoint 主機不同、provider 回報模型不同、資料集雜湊不同、未完成的 run、混合 v1 與 v2、舊 provenance 缺欄位（必須視為不相同並列出，不推測補值）。對應 Requirement：重複執行雜訊報告。驗證：`cd evaluation-py && uv run --locked pytest`。
- [x] 2.2 產生報告內容（design D-4）：各指標的各 run 數值、最小、最大、範圍、平均與樣本數；單題解析度；檢索層不確定性標示；不穩定題目清單與依 origin、tag 的計數；run 數與兩項低估提醒。輸出沿用既有的原子寫入，且不含時間戳。補測試：三個一致的 run、檢索指標不同、一題一次回答一次拒答、分母為 0 顯示不適用、位元組相同、中斷不留殘檔、報告不含題目文字（以 fixture 中的題目字串檢查）。不得以特定 caseId 寫任何特殊分支。對應 Requirement：重複執行雜訊報告。驗證：`cd evaluation-py && uv run --locked pytest`。
- [x] 2.3 加入 `--thresholds` 選項與容差對照（design D-5），沿用既有門檻定義的讀取與驗證。補測試：容差小於範圍、容差涵蓋範圍、equals 規則為不適用、chain-eval 規則不列入、檢索設定不在輸入中列為未涵蓋、未知指標為輸入錯誤、門檻定義不合法為輸入錯誤、結束狀態不表示 PASS／FAIL／INCONCLUSIVE、門檻檔內容與修改時間不變。對應 Requirement：門檻容差與觀測雜訊對照。驗證：`cd evaluation-py && uv run --locked pytest`。
- [x] 2.4 執行 Python CI 的全部步驟：`cd evaluation-py && uv sync --locked && uv run --locked ruff format --check . && uv run --locked ruff check . && uv run --locked mypy && uv run --locked pytest && uv run --locked chat-gun-eval parity ../backend/data/knowledge-eval/results ../backend/data/research-eval/results ../backend/data/commerce-eval/results`，全部 exit 0，且既有 run 的 parity 結果與變更前相同。

## 3. 費用前置檢查（無費用）

- [x] 3.1 記錄 Master 提供的起始北京可用額度與查詢時間（Asia/Taipei），計算有效上限 = min(CNY 6, 起始可用額度)，並依 design D-7 計算預估（最多 1040 題次 × CNY 0.001375 × 安全係數 3 ≈ CNY 4.29）。預估超過有效上限時不得開始任何 live 執行，交回 CCR。寫入 evidence，標明估算方式。對應 Requirement：重複執行 MUST 有費用上限與有界的嘗試次數。

## 4. kb-eval-v2 live 重複執行（有費用）

- [x] 4.1 依序執行 k = 1..3：`cd backend && npm run knowledge:evaluate -- --dataset kb-eval-v2 --strategies vector_only,vector_rerank --no-judge --out data/knowledge-eval/results/kb-eval-v2-<date>-r<k>`。每次結束後確認：run 為 completed 且可發布；provenance 的資料集雜湊等於凍結紀錄、kb-eval 生成模型的設定值與 provider 回報值皆為 `qwen3.7-plus`、thinking 為 `false`、endpoint 主機為北京主機；執行身分與 r1 相同。未完成的執行保留目錄並記錄原因與失敗階段，最多替補一次（沿用下一個 k）；替補用完仍不足 3 次時停止並交回 CCR。對應 Requirement：重複執行基準 MUST 由執行身分相同的完成 run 組成。
- [x] 4.2 無人值守模式：在本 task 註明「無人值守，不逐次確認費用」，並記錄實際嘗試次數不超過 4。無人值守，不逐次確認費用。實際嘗試 4 次（r1、r3、r4 完成；r2 因 embedding KB_PROVIDER_ERROR 未完成並保留）。v1 補跑實際嘗試 3 次（r2、r4 完成；r3 因 embedding KB_PROVIDER_ERROR 未完成並保留）。

## 5. kb-eval-v1 補跑（有費用）

- [x] 5.1 比對 `kb-eval-v1-2026-12-04-fallback-r2` 與本次設定的執行身分（design D-1）。相同時列為 v1 的第 1 次，需要補跑 2 次；不同時列出差異欄位，需要補跑 3 次。flash 的 `qwen3.5-flash` 候選 run 不得計入。
- [x] 5.2 依 5.1 的次數執行 `cd backend && npm run knowledge:evaluate -- --strategies vector_only,vector_rerank --no-judge --out data/knowledge-eval/results/kb-eval-v1-<date>-r<k>`，確認項目與替補規則同 4.1，嘗試次數上限依 design D-3。

## 6. 分析（無費用）

- [x] 6.1 對全部 results 目錄執行 parity（同 2.4 的 parity 指令），必須 exit 0，且新 run 都被納入。若 v2 run 因讀取模型不支援新欄位而失敗，只能以向後相容的方式擴充並補測試；若是指標重算不一致，停止並交回 CCR，不得放寬誤差。
- [x] 6.2 產生 v2 雜訊報告：`cd evaluation-py && uv run --locked chat-gun-eval repeatability <v2 的 3 個 run 目錄> --thresholds src/chat_gun_eval/c1-threshold-v1.json --output ../backend/data/knowledge-eval/repeatability/kb-eval-v2-<date>`。
- [x] 6.3 產生 v1 雜訊報告（fallback-r2 依 5.1 計入時一併列為輸入），輸出到 `../backend/data/knowledge-eval/repeatability/kb-eval-v1-<date>`。
- [x] 6.4 以相同參數重跑 6.2 與 6.3，比對輸出位元組相同。驗證：兩次輸出的 SHA-256 相同。
- [x] 6.5 檢查新 run、報告與 evidence 不含 API Key、完整 endpoint URL 或代理帳密。驗證：`rg -n -i "sk-|api[_-]?key|https?://" backend/data/knowledge-eval/results/kb-eval-v2-* backend/data/knowledge-eval/results/kb-eval-v1-<date>-* backend/data/knowledge-eval/repeatability` 的每筆命中都經人工確認不是憑證或完整 endpoint URL，並在 implementation_result 說明。

## 7. 交付

- [x] 7.1 產出 implementation_result：列出 run 目錄（含失敗保留的目錄與原因）、雜訊報告位置、每條 kb-eval 規則的容差對照摘要、`kb-eval-v1-pol-01` 在 v1 報告中是否列為不穩定題目（依報告結果如實列出，不另行計算）、累計費用與費用來源（實際或估算）、所有未執行的步驟。不得修改 `c1-threshold-v1`，也不得提出新的 verdict。
- [x] 7.2 只勾選真正完成且驗證過的 task。
