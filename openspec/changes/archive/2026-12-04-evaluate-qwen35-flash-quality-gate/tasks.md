## 0. 前置確認（無費用）

- [x] 0.1 確認 `backend/.env` 指向北京（中國站）：`QWEN_BASE_URL` 的主機為 `dashscope.aliyuncs.com`、`KB_RERANK_URL` 為北京 rerank endpoint、北京 API key 已設定、所有生成用途解析為 `qwen3.5-flash`、`LLM_THINKING_DEFAULT_ENABLED=false`。只回報「已設定／未設定」與 endpoint 主機名稱，不輸出 key 或完整 URL。對應 Requirement：live 重跑前必須通過評測 endpoint 的能力 probe；候選 run 的 endpoint 與索引來源一致。
- [x] 0.2 啟動本機依賴並確認健康：`docker compose up -d langgraph-postgres knowledge-postgres`，再執行 `docker compose ps`，兩者皆為 healthy（5433、5434）。需要代理時設定 `HTTPS_PROXY`／`NO_PROXY`，並記錄是否使用代理（不記錄代理帳密）。
- [x] 0.3 建立費用紀錄：記錄起始的北京 console 用量（由 Master 提供），上限為 CNY 15。對應 Requirement：live 重跑有費用上限。

## 1. Python：chain-eval 支援（無費用，可與 0 平行）

- [x] 1.1 新增 chain-eval run／provenance 的版本化資料模型與 Runtime Validation，封閉集合以 TS 定義為唯一來源。擴充 run 探索與讀取，讓 chain-eval run 目錄下的 `run.json` 被找到並辨識為 chain-eval（現有探索只找 `run-*.json`），且 kb／research 的探索結果不變。補單元測試，涵蓋 chain-eval 目錄探索、合法 run、未知路由、缺少必要欄位、未完成的 run、未知新增欄位。對應 Requirement：chain-eval 產出以版本化模型做 Runtime Validation。驗證：`cd evaluation-py && uv run --locked pytest`。
- [x] 1.2 新增 chain-eval 摘要重算與 parity，對全部已錄 chain-eval run 比對 TS `summary` 全部葉節點；補竄改、空集合測試。對應 Requirement：chain-eval 摘要重算必須與 TS 摘要一致。驗證：`cd evaluation-py && uv run --locked chat-gun-eval parity ../backend/data/knowledge-eval/results ../backend/data/research-eval/results ../backend/data/commerce-eval/results`，exit 0，且 kb／research 的結果與擴充前相同。
- [x] 1.3 讓 `compare` 支援 chain-eval，並拒絕混合評測類型；補模型比較、混合類型、舊 provenance 缺欄位的測試。對應 Requirement：chain-eval 跨 run 比較。驗證：`cd evaluation-py && uv run --locked pytest`。
- [x] 1.4 新增版本化門檻定義檔 `c1-threshold-v1`（含 schema，欄位依 design：`evaluation`、`strategy`、`split`、`metricPath`、`direction`、`tolerance`、`referenceValue`）與 `gate` 指令，依 design「門檻判定規則」實作 PASS／FAIL／INCONCLUSIVE 與輸入錯誤的 exit code。kb-eval 每條規則分 strategy 各寫一條；chain-eval 的 correct abstention 只列 test。補測試：通過、失敗、不可發布、門檻無效、equals 缺參考值、kb 規則缺 strategy、未知指標、基準為 null 的規則（輸入錯誤）、候選為 null（INCONCLUSIVE）、重複執行位元組相同、中斷不留殘檔。另以兩份既有基準 run 對自己執行 `gate`（基準＝候選），結果 MUST 為 PASS，用來證明 `c1-threshold-v1` 不含基準為 null 的規則。對應 Requirement：門檻判定指令；以版本化門檻定義做 deterministic 判定。驗證：`cd evaluation-py && uv run --locked pytest`。
- [x] 1.5 更新 Python CI，把 chain-eval 結果目錄納入 parity，並在 commerce 結果目錄變更時觸發。驗證：在本機執行 workflow 的全部步驟：`cd evaluation-py && uv sync --locked && uv run --locked ruff format --check . && uv run --locked ruff check . && uv run --locked mypy && uv run --locked pytest` 加上 1.2 的 parity 指令，全部 exit 0。

## 2. Live probe（有費用）

- [x] 2.1 對北京 endpoint 執行能力 probe：`cd backend && RUN_QWEN_FLASH_PROBE=true npx vitest run src/evaluation/qwen-flash-probe.live.test.ts`。保存五項能力的分類結果與 endpoint 主機作為 evidence。任一項不是 passed 就停止，把 CurrentState 交回 CCR，並標示 INCOMPLETE。對應 Requirement：live 重跑前必須通過評測 endpoint 的能力 probe。 依 coordinator-result-arbitration-005，text／json_object／tool_calling／thinking_off 採 probe-004；vision 採 vision-diagnosis-005 請求 A（128×128 合成 PNG）。內建 1×1 測試圖尺寸不合法，修正另列後續 Change。
- [x] 2.2 更新累計費用並確認未達上限。

## 3. kb-eval 重跑（有費用）

- [x] 3.1 確認本機知識索引（依 design「索引來源」）：以唯讀查詢 `knowledge-postgres` 取得索引實際的 corpus 版本、embedding space 與 chunking 版本（chunk 長度與重疊長度若索引未儲存，依環境未覆寫判定並註明），記錄查詢方式與結果；確認等於 `kb-v1`、`text-embedding-v4:1024`、`kb-chunk-v1`、900、120，且 `backend/.env` 與 shell 環境沒有設定 `KB_CHUNKING_POLICY_VERSION`、`KB_CHUNK_TARGET_CHARS`、`KB_CHUNK_OVERLAP_CHARS`（只回報有無設定）。全部相符就不 ingest；任一不符或索引不存在時，以北京 endpoint 和預設值執行 `cd backend && npm run knowledge:ingest`，記錄原因、corpus 版本、embedding space 與 endpoint 主機，失敗就停止並回報。基準的 chunking 版本不需要、也不得推測。對應 Requirement：候選 run 的 endpoint 與索引來源一致。
- [x] 3.2 執行 `cd backend && npm run knowledge:evaluate -- --strategies vector_only,vector_rerank --no-judge`，輸出到新的版本化目錄（不得覆寫既有 run）。確認 run 為 completed、可發布，且 provenance 顯示 `qwen3.5-flash`、thinking `false`、北京主機。對應 Requirement：只有完成且可發布的 run 能進入門檻判定。
- [x] 3.3 更新累計費用並確認未達上限。依可用額度與加值紀錄重算，總花費上界 CNY 6.99，剩餘 CNY 8.01（coordinator-result-arbitration-015）。

## 4. chain-eval live 重跑（有費用）

- [x] 4.1 執行 `cd backend && npm run commerce:evaluate -- --mode live`。確認 run 為 completed、可發布、評測 tenant 已清除、forbidden 為 0，且 provenance 顯示 Gun Shop 模型為 `qwen3.5-flash`、thinking `false`、北京主機。
- [x] 4.2 更新累計費用並確認未達上限。

## 5. 比較與門檻判定（無費用）

- [x] 5.1 對兩份新 run 執行 parity（同 1.2 指令），必須通過。
- [x] 5.2 產生比較報告：kb-eval 為 `kb-eval-v1-2026-10-27-r2` 對新 kb run，chain-eval 為 `chain-eval-v1-live-2026-11-01` 對新 chain run，輸出到 `backend/data/model-comparison/` 下的新版本化目錄。報告開頭標明兩者基準模型不同、評測 endpoint 為北京而非部署區域，faithfulness 標示為「未評估」，費用以 CNY 標示並註明北京計價；kb-eval 一節另列 Recall@5、MRR 的實際差異，基準 chunking 版本標示為「未記錄」，差異不為 0 時標示為檢索層差異。對應 Requirement：比較報告分開描述不同基準。
- [x] 5.3 對兩個評測分別執行 `gate`（`c1-threshold-v1`），保存 JSON 與 Markdown 判定結果。對應 Requirement：以版本化門檻定義做 deterministic 判定。

## 6. 條件式 fallback（只有 5.3 有 FAIL 時才做；有費用）

- [x] 6.1 只把 FAIL 評測涵蓋的生成用途的 purpose 專屬設定改為 `qwen3.7-plus`（只改本機環境設定），確認其他用途仍為 `qwen3.5-flash`。對應 Requirement：不達標時只對該評測涵蓋的用途回退。
- [x] 6.2 確認費用未達上限後，只重跑該評測（同 3.2 或 4.1），並對原基準再執行 parity、compare 與 gate。
- [x] 6.3 仍為 FAIL 或 INCONCLUSIVE 時停止，交 Master 決定。

## 7. 交付

- [x] 7.1 產出 implementation_result：列出新 run 目錄、比較報告、判定結果、累計費用（標明實際或估算）、probe evidence 與所有未執行的步驟。確認 run 檔、報告與 evidence 都不含 key、完整 URL 或代理帳密。
- [x] 7.2 在 Change 目錄的 tasks 只勾選真正完成且驗證過的項目；條件式的第 6 節若未觸發，標註「未觸發」。
