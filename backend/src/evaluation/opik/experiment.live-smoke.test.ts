/**
 * Opt-in hosted Opik evaluation.
 *
 * Run twice in separate processes, setting QWEN_RESEARCH_MODEL to A then B.
 * Required:
 * RUN_OPIK_EVALUATION=true
 * OPIK_ENABLED=true
 * OPIK_API_KEY=<configured outside source control>
 * OPIK_WORKSPACE=<configured outside source control>
 * OPIK_EVAL_AGENT_MODEL_A=<first supported model>
 * OPIK_EVAL_AGENT_MODEL_B=<different supported model>
 * OPIK_EVAL_JUDGE_MODEL=<supported judge model>
 */
import { describe, expect, it } from "vitest";

import { getAgentRuntimeConfig } from "../../platform/runtime-config.js";
import { loadOrCreateWeatherGoldenDataset } from "./dataset.js";
import { createPinnedDatasetLoader, runExperiment } from "./experiment.js";
import { ResponseQualityMetric } from "./metrics/response-quality.js";
import { ToolCallCorrectnessMetric } from "./metrics/tool-call-correctness.js";

const liveEvaluationEnabled =
  process.env.RUN_OPIK_EVALUATION?.toLowerCase() === "true";
const LIVE_TIMEOUT_MS = 10 * 60 * 1_000;

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required for hosted Opik evaluation`);
  return value;
}

describe.runIf(liveEvaluationEnabled)("hosted Opik evaluation", () => {
  it(
    "runs the configured model and rejects the other comparison model",
    async () => {
      const runtime = getAgentRuntimeConfig();
      if (
        !runtime.opikEnabled ||
        !runtime.opikRedactEnabled ||
        !runtime.opikApiKey ||
        !runtime.opikWorkspace
      ) {
        throw new Error(
          "Hosted evaluation requires OPIK_ENABLED=true, OPIK_REDACT_ENABLED=true, OPIK_API_KEY, and OPIK_WORKSPACE"
        );
      }
      const modelA = requireEnv("OPIK_EVAL_AGENT_MODEL_A");
      const modelB = requireEnv("OPIK_EVAL_AGENT_MODEL_B");
      const judgeModel = requireEnv("OPIK_EVAL_JUDGE_MODEL");
      if (modelA === modelB) {
        throw new Error("OPIK_EVAL_AGENT_MODEL_A and OPIK_EVAL_AGENT_MODEL_B must differ");
      }
      const promptTemplate = [
        "Evaluate whether the response fulfills the structured weather request.",
        "Use only the supplied expected output and agent result.",
      ].join(" ");
      const createMetrics = () => [
        new ToolCallCorrectnessMetric(),
        new ResponseQualityMetric({
          model: judgeModel,
          provider: "qwen",
          temperature: 0,
          promptTemplate,
          promptVersion: "weather-judge-v1",
        }),
      ];
      const maxItems = Number(process.env.OPIK_EVAL_MAX_ITEMS ?? 1);
      const common = {
        datasetVersion: "v1.0.0",
        judgeConfig: {
          model: judgeModel,
          provider: "qwen",
          temperature: 0,
          promptVersion: "weather-judge-v1",
          promptTemplateHash:
            new ResponseQualityMetric({
              model: judgeModel,
              provider: "qwen",
              temperature: 0,
              promptTemplate,
              promptVersion: "weather-judge-v1",
            }).judgeConfig.promptTemplateHash,
        },
        maxItems,
        perItemTimeoutMs: Number(process.env.OPIK_EVAL_ITEM_TIMEOUT_MS ?? 120_000),
      };
      const dataset = await loadOrCreateWeatherGoldenDataset(
        common.datasetVersion
      );
      const loadDataset = createPinnedDatasetLoader(dataset);

      const model = requireEnv("QWEN_RESEARCH_MODEL");
      if (model !== modelA && model !== modelB) throw new Error("Set QWEN_RESEARCH_MODEL to comparison model A or B");
      const run = (declared: string) => runExperiment({
        ...common,
        agentConfig: { model: declared, provider: "qwen", promptVersion: "weather-agent-v1" },
        metrics: createMetrics(),
      }, { loadDataset });
      await expect(run(model === modelA ? modelB : modelA)).rejects.toThrow(/configured research model/);
      const result = await run(model);
      expect(result.datasetVersion).toBe("v1.0.0");
      expect(result.agentConfig.model).toBe(model);
      expect(result.traceIds.length).toBeGreaterThan(0);
      expect(result.hostedStatus).toBe("SUCCEEDED");
      if (result.hostedStatus !== "SUCCEEDED") throw new Error("Hosted Opik experiment must be created");
      expect(result.hostedExperimentId).toBeTruthy();
      expect(result.hostedExperimentUrl).toBeTruthy();
      const expectedCompletedItems = Math.min(maxItems, dataset.items.length);
      const completedItems = result.items.filter(
        (item) => item.status === "COMPLETED"
      );
      expect(completedItems).toHaveLength(expectedCompletedItems);
      for (const item of completedItems) {
        const toolCallScore = item.metrics.find(
          (metric) => metric.name === "tool_call_correctness"
        );
        expect(toolCallScore?.value).toBeGreaterThan(0);
        expect(toolCallScore?.reason).not.toBe("No tool calls executed");
      }
      expect(
        result.items
          .slice(expectedCompletedItems)
          .every((item) => item.status === "SKIPPED")
      ).toBe(true);
    },
    LIVE_TIMEOUT_MS
  );
});
