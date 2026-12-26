import { EvaluationUsage, type PriceSnapshot, type RunUsage, type CaseUsage } from "../../evaluation/usage.js";
import { randomUUID } from "node:crypto";

import type { KnowledgeConfig } from "../config.js";
import { createSystemExecutionContext } from "../connection.js";
import { KnowledgeError, isKnowledgeError } from "../errors.js";
import type { KnowledgeModelGateway } from "../model-gateway.js";
import { buildSearchResult, retrieveCandidates, type KnowledgeSearchRequest } from "../retrieval.js";
import type { KnowledgeStore } from "../store.js";
import type { EvalCase } from "./eval-case.js";
import { readCaseOrigin, type CaseOrigin } from "./dataset-v2.js";
import { createStageLatency, instrumentEvaluation, retrievalLatency, summarizeStages, type StageLatency, type StageLatencySummary } from "./stage-latency.js";
import { citationAccuracy, mean, percentile, rankedSources, recallAtK, reciprocalRank, type CitationJudgement } from "./scorers.js";
import type { AnswerSynthesizer, FaithfulnessJudge } from "./synthesis.js";

import { evidenceFor, hybridCandidates, strategies, usesLexical, type EvaluationStrategy, type LexicalEvidence } from "./hybrid.js";
import thresholds from "../../../data/knowledge-eval/thresholds/kb-threshold-v1.json" with { type: "json" };
export type { EvaluationStrategy } from "./hybrid.js";

export interface CandidateScore {
  sourceId: string;
  similarity: number;
  rerankScore?: number;
}

/** Evidence shown to the synthesizer; stored so manual review can check claims against it. */
export interface EvidenceBlock {
  citationId: string;
  sourceId: string;
  title: string;
  content: string;
}

interface CaseMetadata extends Partial<CaseUsage> {
  lexical?: LexicalEvidence;
  stageLatency?: StageLatency;
  tags?: string[];
  origin?: CaseOrigin;
  authoredBy?: string;
}
export type CaseResult = CaseMetadata & (
  | {
      caseId: string;
      split: "dev" | "test";
      expectedKind: "answerable" | "abstain";
      status: "completed";
      /** Correlates this case with its model-usage events and traces. */
      requestId?: string;
      question?: string;
      retrievalMode: string;
      degradationReason?: string;
      degradationEgressErrorCode?: string;
      degradationEgressReasonCode?: string;
      kbOutcome: "evidence_found" | "no_source_found";
      evidence?: EvidenceBlock[];
      /** Ranked sources before the evidence threshold; Recall@5 and MRR measure the ranker. */
      rankedSourceIds: string[];
      candidateScores: CandidateScore[];
      recallAt5?: number;
      reciprocalRank?: number;
      abstained: boolean;
      answer?: string;
      citationAccuracy?: number;
      citationJudgements?: CitationJudgement[];
      faithfulness?: number;
      unsupportedClaims?: string[];
      judgeSupportedClaims?: number;
      judgeTotalClaims?: number;
      latencyMs: number;
    }
  | {
      caseId: string;
      split: "dev" | "test";
      expectedKind: "answerable" | "abstain";
      status: "failed";
      requestId?: string;
      errorCode: string;
      latencyMs: number;
    });

export interface EvaluationRunInput {
  prices?: PriceSnapshot;
  cases: readonly EvalCase[];
  strategy: EvaluationStrategy;
  bm25Threshold?: number;
  calibration?: boolean;
  tenantId: string;
  store: KnowledgeStore;
  gateway: KnowledgeModelGateway;
  credential: string;
  config: KnowledgeConfig;
  synthesizer: AnswerSynthesizer;
  judge?: FaithfulnessJudge;
  signal?: AbortSignal;
  now?: () => number;
  /** Shared runId for every case in this evaluation run. */
  evaluationRunId?: string;
  datasetVersion?: string;
  datasetSha256?: string;
}

const CANDIDATE_SCORE_LIMIT = 10;

export async function evaluateCase(input: EvaluationRunInput, item: EvalCase): Promise<CaseResult> {
  const now = input.now ?? (() => Date.now());
  const startedAt = now();
  const measured = instrumentEvaluation(input, now);
  const requestId = `kb-eval-req-${randomUUID()}`;
  const context = createSystemExecutionContext("kb-evaluation", {
    ...(input.evaluationRunId ? { runId: input.evaluationRunId } : {}),
    requestId,
    taskId: item.caseId,
  });
  const lexical = usesLexical(input.strategy) ? evidenceFor(input.strategy, input.config.candidateCount) : undefined;
  const base = { ...(lexical ? { lexical } : {}), caseId: item.caseId, split: item.split, expectedKind: item.expected.kind, requestId, tags: [...item.tags], origin: readCaseOrigin(item), ...(typeof item.provenance.authoredBy === "string" ? { authoredBy: item.provenance.authoredBy } : {}), stageLatency: measured.stageLatency };
  try {
    strategies.parse(input.strategy);
    const request: KnowledgeSearchRequest = {
      query: item.input.question,
      tenantId: input.tenantId,
      strategy: input.strategy === "vector_only" ? "vector_only" : "auto",
      store: measured.store,
      gateway: measured.gateway,
      credential: input.credential,
      config: input.config,
      context,
      ...(input.signal ? { signal: input.signal } : {}),
    };
    const retrieved = lexical ? await hybridCandidates(request, lexical, measured.measure) : await retrieveCandidates(request);
    const bm25 = input.strategy === "bm25_only";
    if (bm25 && !input.calibration && input.bm25Threshold === undefined) throw new KnowledgeError("KB_CONFIG_INVALID");
    const result = buildSearchResult(retrieved, lexical ? {
      ...input.config, thresholdVersion: lexical.thresholdVersion,
      vectorThreshold: bm25 ? input.bm25Threshold ?? 0 : thresholds.vectorOnly.threshold,
      rerankThreshold: thresholds.vectorRerank.threshold,
    } : input.config);
    const rankedSourceIds = rankedSources(retrieved.candidates.map((candidate) => candidate.chunk.sourceId));
    const candidateScores = retrieved.candidates.slice(0, CANDIDATE_SCORE_LIMIT).map((candidate) => ({
      sourceId: candidate.chunk.sourceId,
      similarity: candidate.chunk.similarity,
      ...(candidate.rerankScore !== undefined ? { rerankScore: candidate.rerankScore } : {}),
    }));
    const relevant = item.expected.kind === "answerable" ? item.expected.relevantSourceIds : [];

    let abstained = result.outcome === "no_source_found";
    let answer: string | undefined;
    let accuracy: ReturnType<typeof citationAccuracy> | undefined;
    let faithfulness: { score: number; unsupportedClaims: string[]; supportedClaims?: number; totalClaims?: number } | undefined;
    if (!input.calibration && result.outcome === "evidence_found") {
      const synthesized = await measured.synthesizer.synthesize(item.input.question, result, input.signal);
      abstained = synthesized.abstained;
      answer = synthesized.answer;
      const evidence = new Map(result.citations.map((citation) => [citation.citationId, citation.sourceId]));
      if (!abstained) {
        accuracy = citationAccuracy(synthesized.citations, evidence, relevant);
        if (measured.judge) faithfulness = await measured.judge.judge(item.input.question, synthesized.answer, result, input.signal);
      }
    }

    const evidence =
      result.outcome === "evidence_found"
        ? result.chunks.map((chunk) => {
            const citation = result.citations.find((item) => item.citationId === chunk.citationId);
            return { citationId: chunk.citationId, sourceId: citation?.sourceId ?? "", title: citation?.title ?? "", content: chunk.content };
          })
        : undefined;
    return {
      ...base,
      status: "completed",
      question: item.input.question,
      retrievalMode: lexical && !lexical.lexicalDegradation
        ? retrieved.degradation ? "hybrid_degraded" : input.strategy : retrieved.mode,
      ...(retrieved.degradation ? { degradationReason: retrieved.degradation.reason } : {}),
      ...(retrieved.degradation?.egressErrorCode ? { degradationEgressErrorCode: retrieved.degradation.egressErrorCode } : {}),
      ...(retrieved.degradation?.egressReasonCode ? { degradationEgressReasonCode: retrieved.degradation.egressReasonCode } : {}),
      kbOutcome: result.outcome,
      ...(evidence ? { evidence } : {}),
      rankedSourceIds: rankedSourceIds.slice(0, CANDIDATE_SCORE_LIMIT),
      candidateScores,
      ...(item.expected.kind === "answerable"
        ? { recallAt5: recallAtK(rankedSourceIds, relevant, 5), reciprocalRank: reciprocalRank(rankedSourceIds, relevant) }
        : {}),
      abstained,
      ...(answer !== undefined ? { answer } : {}),
      ...(item.expected.kind === "answerable" && !abstained
        ? { citationAccuracy: accuracy?.value ?? 0, citationJudgements: accuracy?.judgements ?? [] }
        : {}),
      ...(faithfulness ? { faithfulness: faithfulness.score, unsupportedClaims: faithfulness.unsupportedClaims } : {}),
      ...(faithfulness?.totalClaims !== undefined ? { judgeSupportedClaims: faithfulness.supportedClaims ?? 0, judgeTotalClaims: faithfulness.totalClaims } : {}),
      latencyMs: now() - startedAt,
    };
  } catch (error) {
    const errorCode = isKnowledgeError(error)
      ? error.code
      : error instanceof Error && "code" in error && typeof error.code === "string"
        ? error.code
        : "EVAL_CASE_FAILED";
    return { ...base, status: "failed", errorCode, latencyMs: now() - startedAt };
  }
}

export interface SplitSummary {
  stageLatency?: StageLatencySummary;
  retrievalP50Ms?: number | null;
  retrievalP95Ms?: number | null;
  degradedCases?: number;
  cases: number;
  answerableCases: number;
  abstainCases: number;
  recallAt5: number | null;
  mrr: number | null;
  citationAccuracy: number | null;
  faithfulness: number | null;
  abstentionAccuracy: number | null;
  falseAbstentionRate: number | null;
  latencyP50Ms: number | null;
  latencyP95Ms: number | null;
}

export type LexicalProvenance = Omit<LexicalEvidence, "lexicalDegradation"> & {
  lexicalDegradationCount: number;
  lexicalDegradations: string[];
};

export interface EvaluationRun extends Partial<RunUsage> {
  lexical?: LexicalProvenance;
  calibration?: boolean;
  datasetVersion?: string;
  datasetSha256?: string;
  strata?: Record<"dev" | "test" | "all", Record<string, SplitSummary>>;
  strategy: EvaluationStrategy;
  evaluationRunId: string;
  /** Incomplete runs are reported but never published as scores. */
  status: "completed" | "incomplete";
  failedCases: string[];
  results: CaseResult[];
  summary: Record<"dev" | "test" | "all", SplitSummary>;
}

export function summarize(results: readonly CaseResult[]): SplitSummary {
  const completed = results.filter((result): result is Extract<CaseResult, { status: "completed" }> => result.status === "completed");
  const answerable = completed.filter((result) => result.expectedKind === "answerable");
  const abstain = completed.filter((result) => result.expectedKind === "abstain");
  const answered = answerable.filter((result) => !result.abstained);
  return {
    stageLatency: summarizeStages(results),
    retrievalP50Ms: percentile(completed.flatMap((result) => retrievalLatency(result.stageLatency)), 0.5),
    retrievalP95Ms: percentile(completed.flatMap((result) => retrievalLatency(result.stageLatency)), 0.95),
    degradedCases: completed.filter((result) => result.retrievalMode === "vector_only_degraded" || result.retrievalMode === "hybrid_degraded").length,
    cases: results.length,
    answerableCases: answerable.length,
    abstainCases: abstain.length,
    recallAt5: mean(answerable.map((result) => result.recallAt5 ?? 0)),
    mrr: mean(answerable.map((result) => result.reciprocalRank ?? 0)),
    citationAccuracy: mean(answered.map((result) => result.citationAccuracy ?? 0)),
    faithfulness: mean(answered.flatMap((result) => (result.faithfulness === undefined ? [] : [result.faithfulness]))),
    abstentionAccuracy: mean(abstain.map((result) => (result.abstained ? 1 : 0))),
    falseAbstentionRate: mean(answerable.map((result) => (result.abstained ? 1 : 0))),
    latencyP50Ms: percentile(completed.map((result) => result.latencyMs), 0.5),
    latencyP95Ms: percentile(completed.map((result) => result.latencyMs), 0.95),
  };
}

export function summarizeStrata(results: readonly CaseResult[]): Record<string, SplitSummary> {
  const keys = new Set(["origin:hand_authored", "origin:template", "origin:unclassified", ...results.flatMap((result) => (result.tags ?? []).map((tag) => `tag:${tag}`))]);
  return Object.fromEntries([...keys].sort().map((key) => [key, summarize(results.filter((result) => key.startsWith("origin:") ? `origin:${result.origin ?? "unclassified"}` === key : (result.tags ?? []).includes(key.slice(4))))]));
}
export async function runEvaluation(rawInput: EvaluationRunInput): Promise<EvaluationRun> {
  if (!strategies.safeParse(rawInput.strategy).success) throw new Error("EVAL_STRATEGY_INVALID");
  if (rawInput.calibration && (rawInput.strategy !== "bm25_only" || rawInput.cases.some(c => c.split !== "dev"))) {
    throw new Error("EVAL_CALIBRATION_DEV_ONLY");
  }
  const usage = new EvaluationUsage(rawInput.prices);
  return usage.run(() => evaluateCases(rawInput, usage));
}

async function evaluateCases(rawInput: EvaluationRunInput, usage: EvaluationUsage): Promise<EvaluationRun> {
  const evaluationRunId = rawInput.evaluationRunId ?? `kb-eval-run-${randomUUID()}`;
  const input = { ...rawInput, evaluationRunId };
  const results: CaseResult[] = [];
  for (const item of input.cases) {
    results.push(await usage.track<CaseResult>(async judgeScope => {
      if (input.signal?.aborted) {
        return { caseId: item.caseId, split: item.split, expectedKind: item.expected.kind, tags: [...item.tags], origin: readCaseOrigin(item), stageLatency: createStageLatency(), status: "failed", errorCode: "KB_CANCELLED", latencyMs: 0 };
      }
      const judge = input.judge;
      return evaluateCase(judge ? {
        ...input, judge: {
          model: judge.model, promptVersion: judge.promptVersion,
          judge: (...args) => judgeScope.run(() => judge.judge(...args)),
        },
      } : input, item);
    }, input.signal));
  }
  const failedCases = results.filter((result) => result.status === "failed").map((result) => result.caseId);
  const reasons = results.flatMap(r => r.lexical?.lexicalDegradation ?? []);
  const coverage = results.flatMap(r => r.lexical?.lexicalCoverage ?? []);
  const lexical = usesLexical(input.strategy) ? {
    ...evidenceFor(input.strategy, input.config.candidateCount),
    lexicalCoverage: coverage.length === results.length && coverage.length ? Math.min(...coverage) : null,
    lexicalDegradationCount: reasons.length, lexicalDegradations: reasons,
  } : undefined;
  return {
    ...(lexical ? { lexical } : {}),
    ...(input.calibration ? { calibration: true } : {}),
    ...(input.datasetVersion ? { datasetVersion: input.datasetVersion } : {}),
    ...(input.datasetSha256 ? { datasetSha256: input.datasetSha256 } : {}),
    strata: { dev: summarizeStrata(results.filter((result) => result.split === "dev")), test: summarizeStrata(results.filter((result) => result.split === "test")), all: summarizeStrata(results) },
    strategy: input.strategy,
    evaluationRunId,
    status: failedCases.length === 0 ? "completed" : "incomplete",
    failedCases,
    results,
    summary: {
      dev: summarize(results.filter((result) => result.split === "dev")),
      test: summarize(results.filter((result) => result.split === "test")),
      all: summarize(results),
    },
  };
}
