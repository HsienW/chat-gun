import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import v1 from "../../../data/knowledge-eval/thresholds/kb-threshold-v1.json" with { type: "json" };
import { TOKENIZER_VERSION } from "../tokenizer.js";
import { calibrateThreshold, calibrationPoints } from "./calibration.js";
import type { EvaluationRun } from "./runner.js";

export const FROZEN_DATASET = "d5bbc21529c931dd6536dc0cbc842448b564bc31e3f3873e56e141c71f05af6d";
const gate = "kb-hybrid-gate-v1";

export async function verifyGate(directory: string) {
  const prefix = join(directory, gate);
  const [text, record] = await Promise.all([
    readFile(prefix + ".json", "utf8"), readFile(prefix + ".freeze.json", "utf8"),
  ]).catch(() => { throw new Error("EVAL_GATE_NOT_FROZEN"); });
  const freeze = JSON.parse(record);
  const digest = createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex");
  if (freeze.datasetSha256 !== FROZEN_DATASET || freeze.version !== gate || freeze.sha256 !== digest || JSON.parse(text).version !== gate) {
    throw new Error("EVAL_GATE_HASH_MISMATCH");
  }
}

export function calibrationArtifact(run: EvaluationRun, devIds: string[]) {
  if (!run.calibration || run.strategy !== "bm25_only" || run.status !== "completed" || run.failedCases.length ||
      run.lexical?.lexicalCoverage !== 1 || run.lexical.lexicalDegradationCount ||
      run.datasetSha256 !== FROZEN_DATASET || run.datasetVersion !== "kb-eval-v2" ||
      !isDeepStrictEqual(run.results.map(r => r.caseId).sort(), [...devIds].sort())) {
    throw new Error("EVAL_CALIBRATION_INCOMPLETE");
  }
  const bm25Only = calibrateThreshold(calibrationPoints(run.results, "similarity"));
  return {
    ...v1, thresholdVersion: "kb-threshold-v2",
    bm25Only: { ...bm25Only, method: v1.method, score: "BM25 / sum(IDF * (k1 + 1))",
      source: { datasetVersion: run.datasetVersion, datasetSha256: run.datasetSha256,
        split: "dev", run: run.evaluationRunId, tokenizerVersion: run.lexical.tokenizerVersion } },
  };
}

export function readBm25Threshold(input: unknown) {
  const data = z.object({
    thresholdVersion: z.literal("kb-threshold-v2"), vectorOnly: z.unknown(), vectorRerank: z.unknown(),
    bm25Only: z.object({ threshold: z.number().min(0).max(1), method: z.literal(v1.method),
      source: z.object({ tokenizerVersion: z.literal(TOKENIZER_VERSION), split: z.literal("dev"), run: z.string().min(1), datasetSha256: z.literal(FROZEN_DATASET) }) }),
  }).parse(input);
  if (!isDeepStrictEqual(data.vectorOnly, v1.vectorOnly) || !isDeepStrictEqual(data.vectorRerank, v1.vectorRerank)) {
    throw new Error("EVAL_THRESHOLD_DRIFT");
  }
  return data.bm25Only.threshold;
}
