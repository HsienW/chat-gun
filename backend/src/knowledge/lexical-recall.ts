import { z } from "zod";
import type { Queryable } from "../runtime/persistence/rows.js";
import type { lexicalConfig } from "./config.js";
import { KnowledgeError } from "./errors.js";
import { TOKENIZER_VERSION, tokenizer } from "./tokenizer.js";
import { KNOWLEDGE_SOURCE_TYPES, type RecallQuery, type RecalledChunk } from "./store.js";

export interface LexicalQuery extends Omit<RecallQuery, "queryEmbedding"> {
  queryEmbedding?: readonly number[];
  text: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  config: ReturnType<typeof lexicalConfig>;
}

export interface LexicalResult {
  coverage: number;
  stale: boolean;
  chunks: RecalledChunk[];
}

// One snapshot for coverage and all corpus statistics. Unmatched query terms
// still contribute IDF to the theoretical bound, otherwise sparse hits inflate.
const SQL = `
WITH active AS (
  SELECT c.*, s.title, s.source_type, st.token_count, st.tokenizer_version
  FROM kb_chunk c JOIN kb_source s USING (tenant_id, source_id, source_version)
  LEFT JOIN kb_lexical_chunk_stats st USING (tenant_id, chunk_id)
  WHERE c.tenant_id = $1 AND c.embedding_space_id = $2 AND s.status = 'active'
), health AS (
  SELECT coalesce(count(token_count)::float8 / nullif(count(*),0), 1) AS coverage,
         count(*) FILTER (WHERE tokenizer_version IS DISTINCT FROM $3) > 0 AS stale
  FROM active
), docs AS (
  SELECT * FROM active WHERE source_type = ANY($4::text[])
), corpus AS (
  SELECT count(*) AS n, avg(token_count)::float8 AS avgdl FROM docs
), hits AS (
  SELECT p.term, p.term_frequency AS tf, d.chunk_id, d.token_count
  FROM kb_lexical_posting p JOIN docs d USING (tenant_id, chunk_id)
  WHERE p.tenant_id = $1 AND p.term = ANY($5::text[])
), weights AS (
  SELECT term, ln((n+1.0)::float8 / (count(h.chunk_id)+0.5)) AS idf
  FROM unnest($5::text[]) q(term) CROSS JOIN corpus LEFT JOIN hits h USING (term)
  GROUP BY term, n
), ranked AS (
  SELECT chunk_id, sum(idf * tf * (1+$6::float8) /
    (tf+$6::float8*(1-$7::float8+$7::float8*token_count/nullif(avgdl,0))) ORDER BY term) AS score
  FROM hits JOIN weights USING (term) CROSS JOIN corpus
  GROUP BY chunk_id ORDER BY score DESC, chunk_id COLLATE "C" LIMIT $8
)
SELECT health.*, d.chunk_id, d.source_id, d.source_version, d.source_type, d.title,
       d.chunk_index, d.offset_start, d.offset_end, d.content,
       CASE WHEN $9::vector IS NULL THEN score / ((1+$6::float8)*(SELECT sum(idf ORDER BY term) FROM weights))
            ELSE 1 - (d.embedding <=> $9::vector) END AS similarity
FROM health LEFT JOIN ranked ON NOT health.stale
LEFT JOIN docs d USING (chunk_id)
ORDER BY score DESC, d.chunk_id COLLATE "C"`;

export async function lexicalRecall(db: Queryable, query: LexicalQuery, types: readonly string[]): Promise<LexicalResult> {
  const { k1, b } = query.config.bm25;
  const terms = [...new Set(tokenizer.tokenize(query.text))];
  try {
    const { rows } = await db.query(SQL, [query.tenantId, query.embeddingSpace.embeddingSpaceId,
      TOKENIZER_VERSION, types, terms, k1, b, query.limit,
      query.queryEmbedding ? JSON.stringify(query.queryEmbedding) : null]);
    const coverage = z.number().min(0).max(1).parse(rows[0].coverage);
    const stale = z.boolean().parse(rows[0].stale);
    const chunks = rows.filter(row => row.chunk_id !== null).map(row => ({
      chunkId: String(row.chunk_id), sourceId: String(row.source_id), sourceVersion: Number(row.source_version),
      sourceType: z.enum(KNOWLEDGE_SOURCE_TYPES).parse(row.source_type),
      title: String(row.title), chunkIndex: Number(row.chunk_index), offsetStart: Number(row.offset_start),
      offsetEnd: Number(row.offset_end), content: String(row.content), similarity: z.number().finite().parse(row.similarity),
    }));
    return { coverage, stale, chunks };
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "57014") throw new KnowledgeError("KB_PROVIDER_TIMEOUT");
    throw new KnowledgeError("KB_LEXICAL_UNAVAILABLE");
  }
}

export function fuse(vector: RecalledChunk[], lexical: RecalledChunk[], k: number): RecalledChunk[] {
  const union = new Map<string, { chunk: RecalledChunk; score: number }>();
  for (const pool of [vector, lexical]) {
    pool.forEach((chunk, index) => {
      const entry = union.get(chunk.chunkId) ?? { chunk, score: 0 };
      entry.score += 1 / (k + index + 1);
      union.set(chunk.chunkId, entry);
    });
  }
  return [...union.values()].sort((a, b) => b.score - a.score ||
    (a.chunk.chunkId < b.chunk.chunkId ? -1 : a.chunk.chunkId === b.chunk.chunkId ? 0 : 1)).map(item => item.chunk);
}
