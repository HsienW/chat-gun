import { parseArgs } from "node:util";
import { createKnowledgePool, createKnowledgeSecretBroker, createSystemExecutionContext } from "./connection.js";
import { PgKnowledgeStore } from "./store.js";
import { isKnowledgeError } from "./errors.js";

async function main() {
  const { values: { tenant } } = parseArgs({ options: { tenant: { type: "string" } } });
  if (!tenant?.trim()) throw new Error("Missing --tenant");
  const controller = new AbortController();
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => controller.abort());
  const pool = await createKnowledgePool(createKnowledgeSecretBroker(), createSystemExecutionContext("kb-backfill"));
  try {
    const result = await new PgKnowledgeStore(pool).backfill(tenant, controller.signal);
    console.log(JSON.stringify(result));
    if (result.coverage !== 1) process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(isKnowledgeError(error) ? error.code : "Backfill failed. Check --tenant, connection and migration 002.");
  process.exitCode = 1;
});
