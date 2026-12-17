import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { kbSearchInputSchema } from "../../tools/kb-search.js";
import { lexicalConfig, readKnowledgeConfig } from "../config.js";
import { RETRIEVAL_MODES } from "../retrieval.js";
import { fuse } from "../lexical-recall.js";
import type { RecalledChunk } from "../store.js";
import { verifyGate } from "./hybrid-policy.js";

it("protects frozen dataset, freeze record, v1, all baseline files and noise report", () => {
  const root = "data/knowledge-eval/";
  const hash = createHash("sha256");
  const dirs = [1,2,3,4].map(n => "results/kb-eval-v2-2026-12-06-r" + n);
  for (const p of ["kb-eval-v2.json", "kb-eval-v2.freeze.json", "thresholds/kb-threshold-v1.json",
    "repeatability/kb-eval-v2-2026-12-06/report.json", ...dirs.flatMap(d => readdirSync(root + d).sort().map(n => d + "/" + n))]) {
    hash.update(p).update(readFileSync(root + p, "utf8").replace(/\r\n/g, "\n"));
  }
  expect(hash.digest("hex")).toBe("8cbadc72c0446a885776730a0002fcf54aabc0d21639aecef10343f635b7abd3");
});

it("keeps runtime v1 and fuses both ranks deterministically", () => {
  expect(kbSearchInputSchema.safeParse({ query: "q", strategy: "hybrid" }).success).toBe(false);
  expect(RETRIEVAL_MODES).toEqual(["vector_rerank", "vector_only_configured", "vector_only_degraded"]);
  expect(readKnowledgeConfig(() => undefined)).toMatchObject({ configVersion: "kb-config-v1", vectorThreshold: 0.616, rerankThreshold: 0.62 });
  expect(lexicalConfig("hybrid", 20)).toMatchObject({ bm25: { k1: 1.2, b: 0.75 }, fusion: { method: "rrf", k: 60, vectorPool: 20, lexicalPool: 20 } });
  const chunk = (chunkId: string): RecalledChunk => ({ chunkId, chunkIndex: 0, content: chunkId, sourceId: chunkId,
    title: chunkId, sourceVersion: 1, sourceType: "faq", offsetStart: 0, offsetEnd: 1, similarity: 1 });
  const [a,b,c] = ["a","b","c"].map(chunk);
  expect(fuse([b,c], [a,c], 60)).toEqual([c,a,b]);
});

it("verifies the same gate as Python", async () => {
  await verifyGate("../evaluation-py/src/chat_gun_eval");
});
