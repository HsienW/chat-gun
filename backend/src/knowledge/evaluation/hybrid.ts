import { z } from "zod";
import { LEXICAL_STRATEGIES, lexicalConfig, type LexicalStrategy } from "../config.js";
import { KnowledgeError, isKnowledgeError } from "../errors.js";
import { fuse } from "../lexical-recall.js";
import { rankCandidates, type KnowledgeSearchRequest } from "../retrieval.js";
import { TOKENIZER_VERSION } from "../tokenizer.js";
import type { RecalledChunk } from "../store.js";
import type { instrumentEvaluation } from "./stage-latency.js";

export const strategies = z.enum(["vector_only", "vector_rerank", ...LEXICAL_STRATEGIES]);
export type EvaluationStrategy = z.infer<typeof strategies>;
export function usesLexical(strategy: EvaluationStrategy): strategy is LexicalStrategy {
  return strategy !== "vector_only" && strategy !== "vector_rerank";
}

export type LexicalEvidence = ReturnType<typeof lexicalConfig> & {
  tokenizerVersion: string;
  thresholdVersion: string;
  lexicalCoverage: number | null;
  lexicalDegradation?: "LEXICAL_UNAVAILABLE" | "LEXICAL_INDEX_STALE";
};

export function evidenceFor(strategy: LexicalStrategy, count: number): LexicalEvidence {
  return { ...lexicalConfig(strategy, count), tokenizerVersion: TOKENIZER_VERSION,
    thresholdVersion: strategy === "bm25_only" ? "kb-threshold-v2" : "kb-threshold-v1", lexicalCoverage: null };
}

async function timed<T>(operation: () => Promise<T>, ms: number, signal?: AbortSignal): Promise<T> {
  const cancel = () => new KnowledgeError("KB_CANCELLED");
  const timeout = () => new KnowledgeError("KB_PROVIDER_TIMEOUT");
  if (signal?.aborted) throw cancel();
  const end = performance.now() + ms;
  let timer: NodeJS.Timeout | undefined;
  let abort: (() => void) | undefined;
  try {
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(timeout()), ms);
      abort = () => reject(cancel());
      signal?.addEventListener("abort", abort, { once: true });
    });
    const value = await Promise.race([operation(), deadline]);
    if (signal?.aborted) throw cancel();
    if (performance.now() >= end) throw timeout();
    return value;
  } finally {
    clearTimeout(timer);
    if (abort) signal?.removeEventListener("abort", abort);
  }
}

export async function hybridCandidates(request: KnowledgeSearchRequest, evidence: LexicalEvidence,
  measure: ReturnType<typeof instrumentEvaluation>["measure"]) {
  const { config, store, gateway, signal } = request;
  const { strategy } = evidence.fusion;
  const scope = { tenantId: request.tenantId, sourceTypes: request.sourceTypes, limit: config.candidateCount,
    embeddingSpace: { embeddingSpaceId: config.embeddingSpaceId, provider: "qwen", model: config.embeddingModel, dimensions: config.embeddingDimensions } };
  let queryEmbedding: number[] | undefined;
  let vector: RecalledChunk[] = [];
  if (strategy !== "bm25_only") {
    [queryEmbedding] = await gateway.embed([request.query], { credential: request.credential, signal, context: request.context });
    if (!queryEmbedding || queryEmbedding.length !== config.embeddingDimensions) throw new KnowledgeError("KB_EMBEDDING_DIMENSION_MISMATCH");
    vector = await store.recall({ ...scope, queryEmbedding });
  }

  let lexical: RecalledChunk[] = [];
  try {
    lexical = await measure("lexical_recall", async () => {
      if (!store.lexicalRecall) throw new KnowledgeError("KB_LEXICAL_UNAVAILABLE");
      const recall = store.lexicalRecall.bind(store);
      const result = await timed(() => recall({
        ...scope, text: request.query, queryEmbedding, config: evidence,
        timeoutMs: config.requestTimeoutMs, signal,
      }), config.requestTimeoutMs, signal);
      evidence.lexicalCoverage = result.coverage;
      if (result.stale || result.coverage !== 1) throw new KnowledgeError("KB_LEXICAL_INDEX_STALE");
      return result.chunks;
    });
  } catch (error) {
    if (signal?.aborted) throw new KnowledgeError("KB_CANCELLED");
    if (isKnowledgeError(error) && (error.code === "KB_PROVIDER_TIMEOUT" || error.code === "KB_CANCELLED")) throw error;
    const stale = isKnowledgeError(error) && error.code === "KB_LEXICAL_INDEX_STALE";
    if (strategy === "bm25_only") throw new KnowledgeError(stale ? "KB_LEXICAL_INDEX_STALE" : "KB_LEXICAL_UNAVAILABLE");
    evidence.lexicalDegradation = stale ? "LEXICAL_INDEX_STALE" : "LEXICAL_UNAVAILABLE";
  }
  const candidates = strategy === "bm25_only" ? lexical : evidence.lexicalDegradation ? vector :
    await measure("fusion", () => timed(async () => fuse(vector, lexical, evidence.fusion.k), config.requestTimeoutMs, signal));
  if (signal?.aborted) throw new KnowledgeError("KB_CANCELLED");
  return rankCandidates({ ...request, strategy: strategy === "hybrid_rerank" ? "auto" : "vector_only" }, candidates, true);
}
