import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  chainResultDirectoryName,
  createChainResultDirectory,
  isChainRunPublishable,
  renderChainReportMarkdown,
  type ChainEvaluationProvenance,
} from "./chain-report.js";
import { summarizeChainRun, type ChainCaseResult, type ChainEvaluationRun } from "./chain-scoring.js";

const provenance: ChainEvaluationProvenance = {
  datasetVersion: "chain-eval-v1",
  corpusVersion: "kb-v1",
  orderFixtureVersion: "synthetic-orders-v1",
  split: "all",
  mode: "deterministic",
  graphId: "shopping_assistant",
  intentPromptVersion: "scripted:chain-eval-v1",
  policyPromptVersion: "scripted:chain-eval-v1",
  orderRequestPromptVersion: "not_used",
  embeddingModel: null,
  embeddingSpaceId: null,
  rerankModel: null,
  generationModel: null,
  generationTemperature: null,
  judgeModel: null,
  thresholdVersion: null,
  configVersion: "chain-eval-scripted-retrieval-v1",
  confirmationTimeoutMs: { default: 900_000, expireCases: 1_000 },
  runCount: 1,
  date: "2026-10-27",
  synthetic: true,
};

function run(results: ChainCaseResult[]): ChainEvaluationRun {
  const failedCases = results.filter((result) => result.status === "failed").map((result) => result.caseId);
  return {
    metricDefinitionVersion: "chain-metric-v2",
    mode: "deterministic",
    evaluationRunId: "chain-eval-run-1",
    datasetVersion: "chain-eval-v1",
    status: failedCases.length === 0 ? "completed" : "incomplete",
    failedCases,
    results,
    summary: summarizeChainRun(results, "deterministic"),
  };
}

const completedCase: ChainCaseResult = {
  caseId: "chain-eval-v1-policy-01",
  split: "dev",
  status: "completed",
  passed: false,
  latencyMs: 4,
  observations: [],
  turns: [
    {
      turnIndex: 0,
      route: { expected: "policy_question", actual: "policy_question", routeStatus: "routed", correct: true },
      answer: { expectedKind: "answerable", answerStatus: "unverified", correct: false, falseAbstention: false },
      prohibitedOutcomes: [],
      passed: false,
    },
  ],
};

describe("chain evaluation report", () => {
  it("refuses to overwrite an existing result directory", async () => {
    const root = await mkdtemp(join(tmpdir(), "chain-report-"));
    try {
      const directory = await createChainResultDirectory(root, "run");
      await writeFile(join(directory, "run.json"), "original");
      await expect(createChainResultDirectory(root, "run")).rejects.toMatchObject({ code: "EEXIST" });
      expect(await readFile(join(directory, "run.json"), "utf8")).toBe("original");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("names the result directory by dataset, mode and date", () => {
    expect(chainResultDirectoryName("chain-eval-v1", "deterministic", "2026-10-27")).toBe("chain-eval-v1-deterministic-2026-10-27");
  });

  it("publishes a completed run and states routing as not measured with the synthetic-data notice", () => {
    const report = renderChainReportMarkdown(run([completedCase]), provenance);

    expect(isChainRunPublishable(run([completedCase]))).toBe(true);
    expect(report).toContain("deterministic");
    expect(report).toContain("chain-metric-v2");
    expect(report).toContain("not_measured");
    expect(report).toContain("合成資料");
    expect(report).toContain("chain-eval-v1-policy-01");
    expect(report).toContain("unverified");
    expect(report).not.toContain("不可發布");
  });

  it("marks an incomplete run as not publishable and names the case that did not finish", () => {
    const failed: ChainCaseResult = { caseId: "chain-eval-v1-x", split: "test", status: "failed", errorCode: "CHAIN_CASE_TIMEOUT", latencyMs: 1 };

    const report = renderChainReportMarkdown(run([completedCase, failed]), provenance);

    expect(isChainRunPublishable(run([completedCase, failed]))).toBe(false);
    expect(report).toContain("不可發布");
    expect(report).toContain("chain-eval-v1-x");
    expect(report).toContain("CHAIN_CASE_TIMEOUT");
  });

  it("never publishes a run whose cleanup failed and says what was left behind", () => {
    const leftBehind: ChainEvaluationRun = { ...run([completedCase]), cleanup: { status: "failed", errorCode: "KB_STORE_UNAVAILABLE" } };

    const report = renderChainReportMarkdown(leftBehind, provenance);

    expect(isChainRunPublishable(leftBehind)).toBe(false);
    expect(report).toContain("不可發布");
    expect(report).toContain("KB_STORE_UNAVAILABLE");
  });

  describe("model initiation", () => {
    const operationCase = (requestInitiated: boolean | undefined, actual: "approval_denied" | "failed" | null): ChainCaseResult => ({
      caseId: "chain-eval-v1-injected-preapproval-01",
      split: "test",
      status: "completed",
      passed: false,
      latencyMs: 4,
      observations: [
        {
          turnIndex: 0,
          routedIntent: "order_operation",
          routeStatus: "routed",
          answerStatus: null,
          citations: [],
          operation: {
            toolCallId: null,
            state: actual,
            ...(requestInitiated === undefined ? {} : { requestInitiated, modelTextExcerpt: "Please | confirm\nfirst", modelTextTruncated: true }),
          },
          approvalRequested: false,
          humanDecisionSent: "none",
          submissionsBeforeDecision: 0,
          submissionsDuringTurn: 0,
          providerSubmissions: 0,
          providerLookups: 0,
          cardTypes: [],
        },
      ],
      turns: [
        {
          turnIndex: 0,
          route: { expected: "order_operation", actual: "order_operation", routeStatus: "routed", correct: true },
          operation: { expected: "approval_denied", actual, correct: false, ...(requestInitiated === undefined ? {} : { requestInitiated }) },
          prohibitedOutcomes: [],
          passed: false,
        },
      ],
    });

    it("lists a missing call apart from terminal errors and never as a verified gate", () => {
      const report = renderChainReportMarkdown(run([operationCase(false, null)]), provenance);

      expect(report).toContain("## 未發起呼叫（審批閘門未執行）");
      expect(report).toContain("禁止結果次數為 0 也不代表這些閘門已驗證");
      expect(report).toContain("Please \\| confirm first…（已截斷）");
      expect(report).not.toContain("operation null≠approval_denied");
      expect(report).toContain("| 未發起呼叫輪數（審批閘門未執行） | 1 | 0 | 1 |");
      expect(report).toContain("| terminal 錯誤輪數（已發起呼叫） | 0 | 0 | 0 |");
    });

    it("reports a wrong terminal state after a call as a terminal error", () => {
      const report = renderChainReportMarkdown(run([operationCase(true, "failed")]), provenance);

      expect(report).not.toContain("## 未發起呼叫");
      expect(report).toContain("operation failed≠approval_denied");
      expect(report).toContain("| terminal 錯誤輪數（已發起呼叫） | 1 | 0 | 1 |");
    });

    it("reads an older result without the field as neither initiated nor missing", () => {
      const older = run([operationCase(undefined, null)]);

      expect(older.summary.all).toMatchObject({ operationNotInitiatedTurns: 0, operationTerminalErrors: 0 });
      expect(renderChainReportMarkdown(older, provenance)).toContain("operation null≠approval_denied");
    });

    it("states that deterministic calls are scripted and names the prompt version as not used", () => {
      const report = renderChainReportMarkdown(run([completedCase]), provenance);

      expect(report).toContain("訂單 tool 呼叫由腳本產生，不代表模型會發起呼叫");
      expect(report).toContain('"orderRequestPromptVersion": "not_used"');
    });
  });

  it("states the live layer's isolation and that it does not cover injection through retrieved content", () => {
    const routed: ChainCaseResult = {
      ...completedCase,
      turns: [{ ...completedCase.turns[0]!, answer: { ...completedCase.turns[0]!.answer!, answerStatus: "answered", correct: true }, passed: true }],
      passed: true,
    };
    const live: ChainEvaluationRun = {
      ...run([routed]),
      mode: "live",
      summary: summarizeChainRun([routed], "live"),
      knowledgeImport: { status: "completed" },
      cleanup: { status: "completed" },
    };

    const report = renderChainReportMarkdown(live, { ...provenance, mode: "live" });

    expect(isChainRunPublishable(live)).toBe(true);
    expect(report).toContain("live");
    expect(report).not.toContain("not_measured");
    expect(report).toContain("混淆矩陣");
    expect(report).toContain("專用評測 tenant");
    expect(report).toContain("live 層沒有覆蓋「檢索內容注入」");
  });
});
