import { expect, it } from "vitest";
import { UsageObservation } from "./observation.js";
import { getUsageRuntime, recordProviderUsage } from "./runtime.js";
import type { ProviderUsage } from "./price-table.js";

it("only delivers to the innermost active scope and isolates observer failures", async () => {
  const seen: string[] = [];
  const outer = new UsageObservation(e => seen.push(e.model));
  const inner = new UsageObservation(() => { throw new Error("observer"); });
  const event: ProviderUsage = { provider: "fixture", model: "outer", callKind: "chat", inputTokens: 1, outputTokens: 2 };
  const writer = getUsageRuntime().writer;
  recordProviderUsage(event);
  await outer.run(async () => {
    await inner.run(async () => recordProviderUsage(event));
    recordProviderUsage(event);
    outer.close();
    recordProviderUsage(event);
  });
  await writer.flush();
  expect(seen).toEqual(["outer"]);
  expect(inner.failures).toBe(1);
  expect(outer.failures).toBe(0);
});
