[← 回到 README](../README.md)

# 可觀測性

- **Observability & Evaluation**：提供 Metrics 與 OpenTelemetry，並可啟用 Opik tracing。另附可重跑的檢索、購物流程與 Deep Researcher 評測，結果連同資料集版本、模型識別與日期一併記錄。

## Observability

BFF 提供 metrics endpoint：

```bash
curl http://127.0.0.1:8787/api/metrics
```

OpenTelemetry 預設關閉。連接 OTLP collector：

```env
OTEL_ENABLED=true
OTEL_SERVICE_NAME=chat-gun
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
OTEL_EXPORTER_OTLP_PROTOCOL=http
OTEL_SAMPLE_RATE=1
```

Opik 可用於開發期間的 Agent tracing 與評測。它預設關閉；啟用 hosted tracing 時應使用非正式環境資料，並保持 redaction 開啟。

```env
OPIK_ENABLED=true
OPIK_WORKSPACE=your_workspace
OPIK_API_KEY=your_opik_api_key
OPIK_REDACT_ENABLED=true
```

執行 Opik 評測：

```bash
cd backend
npm run eval:opik
```

評測會記錄模型用量，依 provider 回報的 token 與[單價設定](./configuration.md#知識庫)計算費用。受測系統、評審與準備作業分開彙總，只有受測系統的成本納入 [Pareto 比較](./evaluation.md#離線分析與成本)。快取、折扣與免費額度可能造成差異，實際費用以供應商帳單為準。

## 評測與架構

[完整評測與重跑方式](./evaluation.md) · [架構中的可觀測性](./architecture.md#可觀測性)
