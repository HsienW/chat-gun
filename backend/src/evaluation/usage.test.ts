import { expect, it, vi } from "vitest";
import { recordProviderUsage } from "../platform/usage/runtime.js";
import { EvaluationUsage, priceSnapshot } from "./usage.js";

const event = { provider: "fixture", model: "one", callKind: "chat", inputTokens: 2, outputTokens: 1 } as const;
const entry = { provider: "fixture", model: "one", callKind: "chat", inputPerMillion: "0.1", outputPerMillion: "0.2",
  currency: "USD", verifiedAt: "2026-01-01", source: "https://fixture.test", missingUsageEstimateMicros: 123 };

it("uses canonical price entries and rejects mixed currencies before work", () => {
  const other = { ...entry, model: "two" };
  expect(priceSnapshot(JSON.stringify([entry, other]))).toEqual(priceSnapshot(JSON.stringify([other, entry])));
  const work = vi.fn();
  vi.stubEnv("USAGE_PRICE_TABLE_JSON", JSON.stringify([entry, { ...other, currency: "EUR" }]));
  try {
    expect(() => new EvaluationUsage().run(work)).toThrow("invalid_configuration");
    expect(work).not.toHaveBeenCalled();
  } finally { vi.unstubAllEnvs(); }
});

it("uses per-response ceiling, ignores estimates and reports failed observations", async () => {
  const meter = new EvaluationUsage(priceSnapshot(JSON.stringify([entry])));
  const run = await meter.run(async () => ({ results: [await meter.track(async () => {
    recordProviderUsage(event);
    recordProviderUsage({ ...event, inputTokens: null, usageMissingReason: "usage_frame_missing" });
    recordProviderUsage({ ...event, model: "other" });
    recordProviderUsage({ ...event, inputTokens: -1 });
    return {};
  })] }));
  expect(run.results[0].usage).toMatchObject([
    { status: "priced", amountMicros: 1 },
    { status: "unmeasured", amountMicros: null, usageMissingReason: "usage_frame_missing" },
    { status: "unpriced", amountMicros: null },
  ]);
  expect(run.results[0].observationFailures).toEqual({ subject: 1, judge: 0 });
  expect(priceSnapshot("[]").currency).toBeNull();
});

it("retains late events until the artifact is serialized and seals the observer afterwards", async () => {
  const meter = new EvaluationUsage(priceSnapshot("[]"));
  let resume!: () => void;
  const ready = new Promise<void>(resolve => { resume = resolve; });
  let after!: () => void;
  const closed = new Promise<void>(resolve => { after = resolve; });
  let pending!: Promise<void>;
  let ignored!: Promise<void>;
  const run = await meter.run(async () => ({ results: [await meter.track(async () => {
    pending = ready.then(() => recordProviderUsage(event));
    ignored = closed.then(() => recordProviderUsage(event));
    return { split: "test" };
  })] }));
  resume();
  await pending;
  const saved = JSON.stringify(run);
  expect(run.results[0].usage).toMatchObject([{ late: true, status: "unpriced" }]);
  expect(run.usageSummary.lateCalls).toBe(1);
  after();
  await ignored;
  expect(JSON.stringify(run)).toEqual(saved);
});

it("recomputes complete distributions and exports mixed TS facts for offline parity", async () => {
  const prices = priceSnapshot(JSON.stringify([entry]));
  const meter = new EvaluationUsage(prices);
  const run = await meter.run(async () => {
    recordProviderUsage(event);
    const first = await meter.track(async judge => {
      recordProviderUsage(event);
      judge.run(() => recordProviderUsage({ ...event, model: "other" }));
      return { split: "dev" };
    });
    const empty = await meter.track(async () => ({ split: "dev" }));
    const controller = new AbortController();
    const missing = await meter.track(async () => {
      recordProviderUsage({ ...event, model: "other" });
      controller.abort();
      recordProviderUsage({ ...event, outputTokens: null, usageMissingReason: "stream_aborted" });
      return { split: "test" };
    }, controller.signal);
    return { results: [first, empty, missing] };
  });
  expect(run.usageSummary.groups.dev).toMatchObject({ completeCases: 2, subject: { meanMicros: 0.5, p50Micros: 0, p95Micros: 1 } });
  expect(run.usageSummary.groups.all).toMatchObject({ completeCases: 2, subject: { meanMicros: null, p95Micros: null, amountMicros: 1, unmeasured: 1, unpriced: 1 } });
  expect(run.usageSummary.lateCalls).toBe(1);
  const fixture = new URL("../../../evaluation-py/tests/fixtures/usage-v1.json", import.meta.url);
  const { readFileSync, writeFileSync } = await import("node:fs");
  const value = { priceTable: prices, ...run };
  if (process.env.UPDATE_EVAL_USAGE_FIXTURE === "1") writeFileSync(fixture, JSON.stringify(value, null, 2) + "\n");
  expect(JSON.parse(readFileSync(fixture, "utf8"))).toEqual(value);
});
