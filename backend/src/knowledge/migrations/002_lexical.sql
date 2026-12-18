-- migrate:up
CREATE TABLE IF NOT EXISTS kb_lexical_posting (
  tenant_id TEXT NOT NULL,
  chunk_id TEXT NOT NULL,
  term TEXT NOT NULL,
  term_frequency INTEGER NOT NULL CHECK (term_frequency > 0),
  PRIMARY KEY (tenant_id, term, chunk_id),
  FOREIGN KEY (tenant_id, chunk_id) REFERENCES kb_chunk ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS kb_lexical_by_chunk ON kb_lexical_posting (tenant_id, chunk_id);

CREATE TABLE IF NOT EXISTS kb_lexical_chunk_stats (
  tenant_id TEXT NOT NULL,
  chunk_id TEXT NOT NULL,
  token_count INTEGER NOT NULL CHECK (token_count >= 0),
  tokenizer_version TEXT NOT NULL,
  PRIMARY KEY (tenant_id, chunk_id),
  FOREIGN KEY (tenant_id, chunk_id) REFERENCES kb_chunk ON DELETE CASCADE
);

-- migrate:down
DROP TABLE IF EXISTS kb_lexical_posting;
DROP TABLE IF EXISTS kb_lexical_chunk_stats;
DELETE FROM _kb_migrations WHERE migration_name = '002_lexical.sql';
