import type { Queryable } from "../runtime/persistence/rows.js";
import { KnowledgeError } from "./errors.js";
import { TOKENIZER_VERSION, tokenizer } from "./tokenizer.js";

/** Caller owns the chunk lock and transaction. Stats certify a complete posting list. */
export async function indexChunk(db: Queryable, tenant: string, id: string, content: string) {
  const tokens = tokenizer.tokenize(content);
  const counts = new Map<string, number>();
  for (const term of tokens) counts.set(term, (counts.get(term) ?? 0) + 1);
  try {
    await db.query(
      `INSERT INTO kb_lexical_posting (tenant_id, chunk_id, term, term_frequency)
       SELECT $1, $2, * FROM unnest($3::text[], $4::int[])`,
      [tenant, id, [...counts.keys()], [...counts.values()]]
    );
    await db.query(
      `INSERT INTO kb_lexical_chunk_stats VALUES ($1, $2, $3, $4)
       ON CONFLICT (tenant_id, chunk_id) DO UPDATE SET
       token_count = excluded.token_count, tokenizer_version = excluded.tokenizer_version`,
      [tenant, id, tokens.length, TOKENIZER_VERSION]
    );
  } catch {
    throw new KnowledgeError("KB_LEXICAL_UNAVAILABLE", "Lexical index write failed");
  }
}
