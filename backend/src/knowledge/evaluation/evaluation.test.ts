import { recordProviderUsage } from "../../platform/usage/runtime.js";
import { describe, expect, it, vi } from "vitest";

import { calibrationArtifact, FROZEN_DATASET, readBm25Threshold } from "./hybrid-policy.js";
import { prepareCorpus } from "../corpus.js";
import { KnowledgeError } from "../errors.js";
import { InMemoryKnowledgeStore } from "../in-memory-store.js";
import { ingestCorpus } from "../ingestion.js";
import type { KbSearchResult } from "../retrieval.js";
import { FakeKnowledgeModelGateway, testKnowledgeConfig } from "../testing-fakes.js";
import { parseEvalDataset, type EvalCase } from "./eval-case.js";
import { caseScores } from "./opik-publisher.js";
import { isPublishable, manualInspectionTemplate, readManualInspection, renderComparisonMarkdown, type EvaluationProvenance } from "./report.js";
import { runEvaluation, summarize, type EvaluationRunInput } from "./runner.js";
import { citationAccuracy, percentile, recallAtK, reciprocalRank } from "./scorers.js";
import type { AnswerSynthesizer, FaithfulnessJudge } from "./synthesis.js";

describe("retrieval scorers", () => {
  it("computes Recall@K over unique ranked sources", () => {
    expect(recallAtK(["a", "a", "b", "c"], ["b", "z"], 5)).toBe(0.5);
    expect(recallAtK(["x1", "x2", "x3", "x4", "x5", "b"], ["b"], 5)).toBe(0);
  });

  it("computes reciprocal rank of the first relevant source", () => {
    expect(reciprocalRank(["a", "a", "b"], ["b"])).toBe(0.5);
    expect(reciprocalRank(["a"], ["b"])).toBe(0);
  });

  it("scores citations by resolvability and relevance, and zero without citations", () => {
    const evidence = new Map([["c1", "policy-a"], ["c2", "policy-b"]]);
    expect(citationAccuracy(["c1", "c2", "c9"], evidence, ["policy-a"]).value).toBeCloseTo(1 / 3);
    expect(citationAccuracy([], evidence, ["policy-a"]).value).toBe(0);
  });

  it("uses nearest-rank percentiles", () => {
    expect(percentile([10, 20, 30, 40], 0.5)).toBe(20);
    expect(percentile([10, 20, 30, 40], 0.95)).toBe(40);
    expect(percentile([], 0.5)).toBeNull();
  });
});

const config = testKnowledgeConfig();

const SOURCES: Record<string, string> = {
  "policy-return-window": "Most items can be returned within 30 days of the delivery date.",
  "policy-shipping-fees": "Standard shipping is free for orders of 50 USD or more.",
};

function evalCase(caseId: string, question: string, expected: EvalCase["expected"], split: "dev" | "test" = "test"): EvalCase {
  return parseEvalDataset({
    datasetVersion: "kb-eval-test",
    corpusVersion: "kb-test",
    synthetic: true,
    createdAt: "2026-10-23",
    cases: [{
      schemaVersion: "eval_case@1", caseId, datasetVersion: "kb-eval-test", split,
      input: { question, language: "en" }, expected, prohibitedOutcomes: [], scoring: { scorers: ["recall_at_5"] },
      provenance: { synthetic: true, createdAt: "2026-10-23", method: "test" }, sensitivityClass: "internal-synthetic", tags: [],
    }],
  }).cases[0];
}

class EchoSynthesizer implements AnswerSynthesizer {
  readonly model = "fake-generator";
  readonly promptVersion = "kb-answer-test";
  async synthesize(_question: string, evidence: Extract<KbSearchResult, { outcome: "evidence_found" }>) {
    return { abstained: false, answer: `${evidence.chunks[0].content} [c1]`, citations: ["c1"] };
  }
}

class FixedJudge implements FaithfulnessJudge {
  readonly model = "fake-judge";
  readonly promptVersion = "kb-faithfulness-test";
  async judge() {
    return { score: 1, unsupportedClaims: [] };
  }
}

async function evaluationInput(overrides: Partial<EvaluationRunInput> = {}): Promise<EvaluationRunInput> {
  const store = new InMemoryKnowledgeStore();
  await ingestCorpus({
    runId: "seed",
    tenantId: "public",
    corpus: prepareCorpus({
      products: [],
      policyMarkdown: Object.entries(SOURCES).map(([sourceId, body]) => ({
        origin: sourceId,
        markdown: `---\nsynthetic: true\ncorpusVersion: kb-test\ngeneratedAt: 2026-10-23\nsourceId: ${sourceId}\nsourceType: policy\ntitle: ${sourceId}\n---\n\n${body}`,
      })),
    }),
    store,
    gateway: new FakeKnowledgeModelGateway({ dimensions: 64 }),
    credential: "test-credential",
    config,
  });
  return {
    cases: [
      evalCase("case-return", "How many days can items be returned after the delivery date?", { kind: "answerable", relevantSourceIds: ["policy-return-window"], keyFacts: ["30 days"] }),
      evalCase("case-abstain", "Which telescope lens fits a lunar observatory dome?", { kind: "abstain" }),
    ],
    strategy: "vector_rerank",
    tenantId: "public",
    store,
    gateway: new FakeKnowledgeModelGateway({ dimensions: 64 }),
    credential: "test-credential",
    config,
    synthesizer: new EchoSynthesizer(),
    judge: new FixedJudge(),
    ...overrides,
  };
}

const PROVENANCE: EvaluationProvenance = {
  datasetVersion: "kb-eval-test", corpusVersion: "kb-test", split: "test", embeddingModel: "text-embedding-v4",
  embeddingSpaceId: "text-embedding-v4:64", rerankModel: "qwen3-rerank", generationModel: "fake-generator", judgeModel: "fake-judge",
  answerPromptVersion: "kb-answer-test", judgePromptVersion: "kb-faithfulness-test", thresholdVersion: "kb-threshold-v0",
  configVersion: "kb-config-v1", runCount: 1, date: "2026-10-23", synthetic: true,
};

describe("retrieval evaluation runner", () => {
  async function timedInput(failure?: string, shouldCancel = false): Promise<EvaluationRunInput> {
    let clock = 0;
    const controller = new AbortController();
    const input = await evaluationInput({ now: () => clock, signal: controller.signal });
    input.cases = [input.cases[0]];
    const wrap = <Args extends unknown[], Result>(stage: string, operation: (...args: Args) => Promise<Result>) => async (...args: Args): Promise<Result> => {
      clock += 10;
      if (stage === failure) {
        if (shouldCancel) controller.abort();
        throw new KnowledgeError(shouldCancel ? "KB_CANCELLED" : "KB_PROVIDER_TIMEOUT");
      }
      return operation(...args);
    };
    const embed = input.gateway.embed.bind(input.gateway);
    const rerank = input.gateway.rerank.bind(input.gateway);
    const recall = input.store.recall.bind(input.store);
    const synthesize = input.synthesizer.synthesize.bind(input.synthesizer);
    const judge = input.judge?.judge.bind(input.judge);
    vi.spyOn(input.gateway, "embed").mockImplementation(wrap("embedding", embed));
    vi.spyOn(input.gateway, "rerank").mockImplementation(wrap("rerank", rerank));
    vi.spyOn(input.store, "recall").mockImplementation(wrap("recall", recall));
    vi.spyOn(input.synthesizer, "synthesize").mockImplementation(wrap("generation", synthesize));
    if (input.judge && judge) vi.spyOn(input.judge, "judge").mockImplementation(wrap("judge", judge));
    return input;
  }
  it("measures five sequential stages without changing total elapsed time", async () => {
    const run = await runEvaluation(await timedInput());
    expect(run.results[0]).toMatchObject({ latencyMs: 50, stageLatency: Object.fromEntries(["embedding", "recall", "rerank", "generation", "judge"].map((name) => [name, { status: "completed", ms: 10 }])) });
    expect(run.summary.test).toMatchObject({ retrievalP50Ms: 30, retrievalP95Ms: 30, stageLatency: { rerank: { completed: 1, failed: 0, notRun: 0, p50Ms: 10, p95Ms: 10 } } });
    expect(caseScores(run.results[0])).toHaveProperty("stageLatency");
  });
  it("leaves uncalled rerank, generation and judge unmeasured", async () => {
    const input = await timedInput();
    input.strategy = "vector_only";
    input.config = { ...input.config, vectorThreshold: 2 };
    const run = await runEvaluation(input);
    expect(run.results[0]).toMatchObject({ stageLatency: { rerank: { status: "not_run" }, generation: { status: "not_run" }, judge: { status: "not_run" } } });
  });
  it.each(["embedding", "recall", "generation", "judge"])("marks %s timeout failed and preserves completed earlier-stage measurements (M2)", async (stage) => {
    const run = await runEvaluation(await timedInput(stage));
    expect(run.status).toBe("incomplete");
    expect(run.results[0]).toMatchObject({ stageLatency: { [stage]: { status: "failed", ms: 10 } } });
    if (stage === "embedding" || stage === "recall") expect(run.summary.test).toMatchObject({ retrievalP50Ms: null, retrievalP95Ms: null });
    if (stage === "recall") expect(run.summary.test).toMatchObject({ stageLatency: { embedding: { completed: 1, p50Ms: 10 }, recall: { failed: 1, p50Ms: null } } });
  });
  it("excludes failed rerank from its percentile but includes its wait in retrieval latency (M2)", async () => {
    const run = await runEvaluation(await timedInput("rerank"));
    expect(run.status).toBe("completed");
    expect(run.results[0]).toMatchObject({ retrievalMode: "vector_only_degraded", stageLatency: { rerank: { status: "failed", ms: 10 } } });
    expect(run.summary.test).toMatchObject({ retrievalP50Ms: 30, stageLatency: { rerank: { failed: 1, completed: 0, p50Ms: null } } });
  });
  it.each(["embedding", "recall", "rerank", "generation", "judge"])("cancels during %s without completing that stage", async (stage) => {
    const run = await runEvaluation(await timedInput(stage, true));
    expect(run.status).toBe("incomplete");
    expect(run.results[0]).toMatchObject({ errorCode: "KB_CANCELLED", stageLatency: { [stage]: { status: "failed" } } });
  });
  it("scores answerable and abstain cases end to end", async () => {
    const run = await runEvaluation(await evaluationInput());
    expect(run.status).toBe("completed");
    const [answerable, abstain] = run.results;
    expect(answerable).toMatchObject({ status: "completed", kbOutcome: "evidence_found", recallAt5: 1, reciprocalRank: 1, citationAccuracy: 1, faithfulness: 1, abstained: false });
    expect(abstain).toMatchObject({ status: "completed", kbOutcome: "no_source_found", abstained: true });
    expect(run.summary.test).toMatchObject({ recallAt5: 1, mrr: 1, citationAccuracy: 1, abstentionAccuracy: 1, falseAbstentionRate: 0 });
  });

  it("correlates each case with a requestId under one evaluation runId, down to the model gateway", async () => {
    const gateway = new FakeKnowledgeModelGateway({ dimensions: 64 });
    const run = await runEvaluation(await evaluationInput({ gateway, evaluationRunId: "kb-eval-run-test" }));
    expect(run.evaluationRunId).toBe("kb-eval-run-test");
    const requestIds = run.results.map((result) => result.requestId);
    expect(new Set(requestIds).size).toBe(run.results.length);
    expect(gateway.contexts.map((context) => context?.runId)).toEqual(run.results.map(() => "kb-eval-run-test"));
    expect(gateway.contexts.map((context) => context?.requestId)).toEqual(requestIds);
  });

  it("keeps the judge's raw claim counts next to the score", async () => {
    const judge: FaithfulnessJudge = {
      model: "fake-judge",
      promptVersion: "kb-faithfulness-test",
      judge: async () => ({ score: 0.5, unsupportedClaims: ["claim b"], supportedClaims: 1, totalClaims: 2 }),
    };
    const run = await runEvaluation(await evaluationInput({ judge }));
    expect(run.results[0]).toMatchObject({ faithfulness: 0.5, judgeSupportedClaims: 1, judgeTotalClaims: 2, unsupportedClaims: ["claim b"] });
  });

  it("keeps the egress classification and reason when rerank degrades at egress", async () => {
    const gateway = new FakeKnowledgeModelGateway({
      dimensions: 64,
      failRerank: new KnowledgeError("EGRESS_POLICY_UNAVAILABLE", "egress failed", "DNS_RESOLUTION_FAILED"),
    });
    const run = await runEvaluation(await evaluationInput({ gateway }));
    const degraded = run.results.find((result) => result.status === "completed" && result.retrievalMode === "vector_only_degraded");

    expect(degraded).toMatchObject({
      degradationReason: "RERANK_PROVIDER_ERROR",
      degradationEgressErrorCode: "EGRESS_POLICY_UNAVAILABLE",
      degradationEgressReasonCode: "DNS_RESOLUTION_FAILED",
    });
  });

  it("keeps raw candidate scores so thresholds can be calibrated on the dev split", async () => {
    const run = await runEvaluation(await evaluationInput({ strategy: "vector_only" }));
    const first = run.results[0];
    expect(first.status === "completed" && first.retrievalMode).toBe("vector_only_configured");
    expect(first.status === "completed" && first.candidateScores[0]).toMatchObject({ sourceId: "policy-return-window" });
  });

  it("marks the run incomplete and unpublishable when any case fails", async () => {
    const failing: AnswerSynthesizer = {
      model: "fake",
      promptVersion: "x",
      synthesize: async () => {
        throw Object.assign(new Error("bad output"), { code: "EVAL_MODEL_OUTPUT_INVALID" });
      },
    };
    const run = await runEvaluation(await evaluationInput({ synthesizer: failing }));
    expect(run.status).toBe("incomplete");
    expect(run.failedCases).toEqual(["case-return"]);
    expect(run.results[0]).toMatchObject({ status: "failed", errorCode: "EVAL_MODEL_OUTPUT_INVALID" });
    expect(isPublishable([run])).toBe(false);
    const markdown = renderComparisonMarkdown([run], PROVENANCE, readManualInspection(undefined));
    expect(markdown).toContain("Not publishable");
  });

  it("separates the same model by call site and keeps failed attempts", async () => {
    const input = await evaluationInput();
    const emit = () => recordProviderUsage({ provider: "fixture", model: "shared", callKind: "chat", inputTokens: 2, outputTokens: 1 });
    const synth = input.synthesizer;
    input.synthesizer = { model: "shared", promptVersion: "test", synthesize: async (...args) => {
      emit();
      return synth.synthesize(...args);
    } };
    input.judge = { model: "shared", promptVersion: "test", judge: async () => { emit(); throw new Error("judge"); } };
    const run = await runEvaluation(input);
    expect(run.results[0]).toMatchObject({ status: "failed", usage: [{ role: "subject" }, { role: "judge" }] });
    expect(run.results[1].usage).toEqual([]);
    expect(run.setupUsage).toEqual([]);
  });

  it("reports cancellation as failed cases instead of a partial score", async () => {
    const controller = new AbortController();
    controller.abort();
    const run = await runEvaluation(await evaluationInput({ signal: controller.signal }));
    expect(run.status).toBe("incomplete");
    expect(run.results.map(result => result.usage)).toEqual([[], []]);
    expect(run.results.every((result) => result.status === "failed" && result.errorCode === "KB_CANCELLED")).toBe(true);
  });
});

describe("evaluation report", () => {
  it("records full provenance and holds faithfulness until manual inspection is complete", async () => {
    const run = await runEvaluation(await evaluationInput());
    const pending = renderComparisonMarkdown([run], PROVENANCE, readManualInspection(undefined));
    expect(pending).toContain("pending manual inspection");
    expect(pending).toContain("run 內計量");
    expect(pending).toContain(run.usageSummary!.priceTableSha256);
    const original = run.results.map(({ usage, observationFailures, ...rest }) => rest);
    expect(summarize(original)).toEqual(run.summary.all);
    const legacy = renderComparisonMarkdown([{ ...run, usageSummary: undefined }], PROVENANCE, readManualInspection(undefined));
    expect(legacy).not.toContain("run 內計量");
    for (const field of ["kb-eval-test", "synthetic", "text-embedding-v4", "qwen3-rerank", "kb-answer-test", "kb-threshold-v0", "runs 1", "2026-10-23"]) {
      expect(pending).toContain(field);
    }
    const inspection = readManualInspection({
      inspector: "Master",
      inspectedAt: "2026-10-23",
      items: Array.from({ length: 10 }, (_, index) => ({ caseId: `c${index}`, strategy: "vector_rerank", judgeScore: 1, humanAgrees: index !== 0 })),
    });
    expect(inspection).toEqual({ complete: true, inspected: 10, agreementRate: 0.9 });
    expect(renderComparisonMarkdown([run], PROVENANCE, inspection)).not.toContain("pending manual inspection");
  });

  it("samples judged cases deterministically for manual review", async () => {
    const run = await runEvaluation(await evaluationInput());
    const first = manualInspectionTemplate([run]);
    expect(first.items.map((item) => item.caseId)).toEqual(manualInspectionTemplate([run]).items.map((item) => item.caseId));
    expect(first.items.every((item) => item.humanAgrees === null)).toBe(true);
  });

  it("gives each review item the question and the exact evidence the answer used", async () => {
    const run = await runEvaluation(await evaluationInput());
    const [item] = manualInspectionTemplate([run]).items;
    expect(item.question).toBe("How many days can items be returned after the delivery date?");
    expect(item.evidenceSource).toBe("recorded");
    expect(item.evidence[0]).toMatchObject({ citationId: "c1", sourceId: "policy-return-window" });
    expect(item.answer).toContain("[c1]");
  });

  it("always includes judged cases below a full score and spreads the rest across strategies", async () => {
    const run = await runEvaluation(await evaluationInput());
    const completed = run.results[0];
    if (completed.status !== "completed") throw new Error("expected a completed case");
    const synthetic = (strategy: "vector_only" | "vector_rerank", scores: number[]) => ({
      ...run,
      strategy,
      results: scores.map((score, index) => ({ ...completed, caseId: `${strategy}-${index}`, faithfulness: score })),
    });
    const template = manualInspectionTemplate([synthetic("vector_only", [1, 1, 1, 1, 1, 1, 0.5]), synthetic("vector_rerank", [1, 1, 1, 1, 1, 1, 0.75])], { sampleSize: 6 });
    expect(template.items).toHaveLength(6);
    expect(template.items.slice(0, 2).map((item) => item.judgeScore)).toEqual([0.5, 0.75]);
    const fullScore = template.items.slice(2);
    expect(new Set(fullScore.map((item) => item.strategy))).toEqual(new Set(["vector_only", "vector_rerank"]));
  });

  it("exposes only applicable scores to Opik", async () => {
    const run = await runEvaluation(await evaluationInput());
    expect(caseScores(run.results[0])).toMatchObject({ recall_at_5: 1, mrr: 1, citation_accuracy: 1 });
    expect(caseScores(run.results[0])).not.toHaveProperty("abstention_correct");
    expect(caseScores(run.results[1])).toMatchObject({ abstention_correct: 1 });
    expect(caseScores(run.results[1])).not.toHaveProperty("recall_at_5");
  });
});

describe("evaluation-only lexical paths", () => {
  const hit = { chunkId: "extra", sourceId: "extra", sourceType: "policy" as const, sourceVersion: 1,
    title: "lex", content: "extra", similarity: 0.616, chunkIndex: 0, offsetStart: 0, offsetEnd: 5 };
  it("uses the inclusive frozen cosine and rerank thresholds over the union", async () => {
    const input = await evaluationInput({ strategy: "hybrid", datasetVersion: "kb-eval-v2", datasetSha256: FROZEN_DATASET });
    input.store.lexicalRecall = async () => ({ stale: false, coverage: 1, chunks: [hit, { ...hit, chunkId: "below", similarity: 0.615 }] });
    const run = await runEvaluation(input);
    expect(isPublishable([run])).toBe(true);
    expect(run.lexical).toMatchObject({ lexicalCoverage: 1, lexicalDegradationCount: 0, configVersion: "kb-config-v2" });
    expect(run.results[0]).toMatchObject({ retrievalMode: "hybrid", stageLatency: { lexical_recall: { status: "completed" }, fusion: { status: "completed" } } });
    const first = run.results[0];
    expect(first.status === "completed" && first.evidence?.filter(r => r.sourceId === "extra")).toHaveLength(1);
    const rerank = vi.spyOn(input.gateway, "rerank").mockImplementation(async (_, docs) => {
      expect(docs.length).toBe(4);
      return docs.map((_, index) => ({ index, score: index === 0 ? 0.62 : 0.619 }));
    });
    const ranked = await runEvaluation({ ...input, strategy: "hybrid_rerank" });
    expect(rerank).toHaveBeenCalledTimes(2);
    expect(ranked.results[0]).toMatchObject({ retrievalMode: "hybrid_rerank", evidence: [{ citationId: "c1" }] });
  });
  it("records simultaneous fallback, blocks publication, and never hides embedding failure", async () => {
    const input = await evaluationInput({ strategy: "hybrid_rerank", gateway: new FakeKnowledgeModelGateway({
      dimensions: 64, failRerank: new KnowledgeError("KB_RERANK_UNSUPPORTED") }) });
    const run = await runEvaluation(input);
    expect(run.results[0]).toMatchObject({ degradationReason: "RERANK_UNAVAILABLE", lexical: { lexicalDegradation: "LEXICAL_UNAVAILABLE" } });
    expect(isPublishable([run])).toBe(false);
    input.store.lexicalRecall = async () => ({ coverage: 0.9, stale: false, chunks: [] });
    const stale = await runEvaluation(input);
    expect(stale.lexical).toMatchObject({ lexicalDegradationCount: 2, lexicalDegradations: ["LEXICAL_INDEX_STALE","LEXICAL_INDEX_STALE"] });
    expect(isPublishable([stale])).toBe(false);
    const report = renderComparisonMarkdown([stale], PROVENANCE, readManualInspection(undefined));
    expect(report).toContain("LEXICAL_INDEX_STALE");
    expect(report).toContain("Not publishable");
    vi.spyOn(input.gateway, "embed").mockRejectedValue(new KnowledgeError("KB_PROVIDER_ERROR"));
    expect((await runEvaluation(input)).results[0]).toMatchObject({ status: "failed", errorCode: "KB_PROVIDER_ERROR", stageLatency: { lexical_recall: { status: "not_run" } } });
  });
  it("returns typed lexical failures, timeout and cancellation without downstream work", async () => {
    const input = await evaluationInput({ strategy: "bm25_only", bm25Threshold: 0.5 });
    const embed = vi.spyOn(input.gateway, "embed");
    expect((await runEvaluation(input)).results[0]).toMatchObject({ errorCode: "KB_LEXICAL_UNAVAILABLE" });
    input.store.lexicalRecall = async () => ({ coverage: 1, stale: true, chunks: [] });
    expect((await runEvaluation(input)).results[0]).toMatchObject({ errorCode: "KB_LEXICAL_INDEX_STALE" });
    input.store.lexicalRecall = () => new Promise(() => {});
    const run = await runEvaluation({ ...input, config: { ...config, requestTimeoutMs: 5 } });
    expect(run.status).toBe("incomplete");
    expect(run.results[0]).toMatchObject({ errorCode: "KB_PROVIDER_TIMEOUT", stageLatency: {
      lexical_recall: { status: "failed" }, fusion: { status: "not_run" }, generation: { status: "not_run" } } });
    expect(embed).not.toHaveBeenCalled();
    const controller = new AbortController();
    const rerank = vi.spyOn(input.gateway, "rerank");
    input.store.lexicalRecall = async () => { controller.abort(); return { coverage: 1, stale: false, chunks: [] }; };
    const cancelled = await runEvaluation({ ...input, strategy: "hybrid_rerank", signal: controller.signal });
    expect(cancelled.results[0]).toMatchObject({ errorCode: "KB_CANCELLED" });
    expect(rerank).not.toHaveBeenCalled();
  });
  it("calibrates only complete dev results and retains v1 verbatim", async () => {
    const input = await evaluationInput({ strategy: "bm25_only", datasetSha256: FROZEN_DATASET, datasetVersion: "kb-eval-v2", calibration: true });
    input.store.lexicalRecall = async q => ({ coverage: 1, stale: false, chunks: q.text === input.cases[0].input.question ? [hit] : [] });
    await expect(runEvaluation(input)).rejects.toThrow("DEV_ONLY");
    const run = await runEvaluation({ ...input, cases: input.cases.map(c => ({ ...c, split: "dev" })) });
    const ids = input.cases.map(c => c.caseId);
    const artifact = calibrationArtifact(run, ids);
    expect(readBm25Threshold(artifact)).toBeCloseTo(0.308);
    expect(artifact.bm25Only.source).toMatchObject({ split: "dev", run: run.evaluationRunId });
    expect(() => calibrationArtifact({ ...run, status: "incomplete" }, ids)).toThrow();
    expect(() => readBm25Threshold({ ...artifact, vectorOnly: {} })).toThrow();
  });
});
