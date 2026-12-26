import { createHash } from "node:crypto";
import { z } from "zod";
import { UsageObservation } from "../platform/usage/observation.js";
import {
  parsePriceTable, priceUsage, USAGE_CALL_KINDS, USAGE_MISSING_REASONS,
  type PriceTable, type ProviderUsage,
} from "../platform/usage/price-table.js";

const count = z.number().int().nonnegative().safe();
const roleSchema = z.enum(["subject", "judge", "setup"]);
type Role = z.infer<typeof roleSchema>;
const call = z.object({
  role: roleSchema,
  provider: z.string().min(1),
  model: z.string().min(1),
  callKind: z.enum(USAGE_CALL_KINDS),
  inputTokens: count.nullable(),
  outputTokens: count.nullable(),
  usageMissingReason: z.enum(USAGE_MISSING_REASONS).optional(),
  late: z.boolean(),
});

export const usageCallSchema = z.discriminatedUnion("status", [
  call.extend({ status: z.literal("priced"), amountMicros: count }),
  call.extend({ status: z.literal("unmeasured"), amountMicros: z.null() }),
  call.extend({ status: z.literal("unpriced"), amountMicros: z.null() }),
]);
export type UsageCall = z.infer<typeof usageCallSchema>;
export interface CaseUsage {
  usage: UsageCall[];
  observationFailures: { subject: number; judge: number };
}
export interface RunUsage {
  usageSummary: UsageSummary;
  setupUsage: UsageCall[];
  setupObservationFailures: number;
}

export function priceSnapshot(raw = process.env.USAGE_PRICE_TABLE_JSON) {
  const table = parsePriceTable(raw);
  const entries = [...table.entries].sort((a, b) => {
    for (const key of ["provider", "model", "callKind"] as const) {
      const order = Buffer.compare(Buffer.from(a[key]), Buffer.from(b[key]));
      if (order) return order;
    }
    return 0;
  });
  const normalized = entries.map(entry => Object.fromEntries(Object.entries(entry).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)));
  const sha256 = createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
  return { entries, currency: table.currency, sha256 };
}

export type PriceSnapshot = ReturnType<typeof priceSnapshot>;

function measure(table: PriceTable, event: ProviderUsage, role: Role, late: boolean): UsageCall {
  const price = event.inputTokens === null || event.outputTokens === null
    ? { status: "unmeasured", amountMicros: null }
    : priceUsage(table, event);
  return usageCallSchema.parse({ ...event, role, late, ...price });
}

export class EvaluationUsage {
  private readonly scopes: UsageObservation[] = [];
  private readonly setupUsage: UsageCall[] = [];
  private readonly setup = this.observe("setup", this.setupUsage, () => false);

  constructor(readonly prices = priceSnapshot()) {}

  private observe(role: Role, calls: UsageCall[], late: () => boolean) {
    const scope = new UsageObservation(event => calls.push(measure(this.prices, event, role, late())));
    this.scopes.push(scope);
    return scope;
  }

  async run<T extends { results: Row[] } | { observations: Row[] }>(work: () => Promise<T>): Promise<T & RunUsage> {
    const close = () => { for (const scope of this.scopes) scope.close(); };
    try {
      const result = await this.setup.run(work);
      const setup = this.setup;
      const calls = this.setupUsage;
      const prices = this.prices;
      const run = {
        ...result, setupUsage: calls,
        get setupObservationFailures() { return setup.failures; },
        get usageSummary() {
          return summarizeUsage(result, calls, setup.failures, prices);
        },
      };
      // Multiple strategies can finish before the CLI writes any of them.
      // Seal only when serializing, so draining responses remain visible.
      Object.defineProperty(run, "toJSON", { value: () => { close(); return { ...run }; } });
      return run;
    } catch (error) {
      close();
      throw error;
    }
  }

  async track<T extends object>(work: (judge: UsageObservation) => Promise<T>, signal?: AbortSignal): Promise<T & CaseUsage> {
    const usage: UsageCall[] = [];
    let ended = false;
    const late = () => ended || signal?.aborted === true;
    const subject = this.observe("subject", usage, late);
    const judge = this.observe("judge", usage, late);
    try {
      const result = await subject.run(() => work(judge));
      return {
        ...result, usage,
        get observationFailures() { return { subject: subject.failures, judge: judge.failures }; },
      };
    } finally {
      ended = true;
    }
  }
}

type Row = Partial<CaseUsage> & { split?: string };

function totals(calls: UsageCall[], observationFailures: number) {
  const result = { calls: calls.length, observationFailures, unmeasured: 0, unpriced: 0,
    inputTokens: 0, outputTokens: 0, amountMicros: 0 };
  for (const call of calls) {
    if (call.inputTokens !== null) result.inputTokens += call.inputTokens;
    if (call.outputTokens !== null) result.outputTokens += call.outputTokens;
    if (call.status === "priced") result.amountMicros += call.amountMicros;
    else result[call.status]++;
  }
  if (!Object.values(result).every(Number.isSafeInteger)) throw new Error("usage_total_out_of_range");
  return result;
}

function group(rows: Row[]) {
  const calls: Record<"subject" | "judge", UsageCall[]> = { subject: [], judge: [] };
  const failures = { subject: 0, judge: 0 };
  const costs: number[] = [];
  for (const row of rows) {
    if (!row.usage || !row.observationFailures) throw new Error("evaluation_usage_missing");
    let complete = row.observationFailures.subject === 0;
    let cost = 0;
    for (const call of row.usage) {
      if (call.role === "setup") throw new Error("unexpected_setup_call");
      calls[call.role].push(call);
      if (call.role === "subject") {
        if (call.status === "priced") cost += call.amountMicros;
        else complete = false;
      }
    }
    failures.subject += row.observationFailures.subject;
    failures.judge += row.observationFailures.judge;
    if (complete) costs.push(cost);
  }
  const subject = totals(calls.subject, failures.subject);
  costs.sort((a, b) => a - b);
  const full = costs.length > 0 && costs.length === rows.length;
  return {
    cases: rows.length, completeCases: costs.length,
    subject: {
      ...subject, meanMicros: full ? subject.amountMicros / rows.length : null,
      p50Micros: full ? costs[Math.ceil(costs.length * 0.5) - 1] : null,
      p95Micros: full ? costs[Math.ceil(costs.length * 0.95) - 1] : null,
    },
    judge: totals(calls.judge, failures.judge),
  };
}

function summarizeUsage(run: { results: Row[] } | { observations: Row[] }, setup: UsageCall[], failures: number, prices: PriceSnapshot) {
  const rows = "results" in run ? run.results : run.observations;
  return {
    version: "evaluation-usage@1" as const,
    currency: prices.currency, priceTableSha256: prices.sha256,
    setup: totals(setup, failures),
    lateCalls: rows.reduce((sum, row) => sum + (row.usage?.filter(c => c.late).length ?? 0), 0),
    groups: {
      ...("results" in run ? {
        dev: group(rows.filter(row => row.split === "dev")),
        test: group(rows.filter(row => row.split === "test")),
      } : {}),
      all: group(rows),
    },
  };
}

export type UsageSummary = ReturnType<typeof summarizeUsage>;

export function renderUsage(label: string, summary?: UsageSummary, split: keyof UsageSummary["groups"] = "all"): string[] {
  if (!summary) return [];
  const data = summary.groups[split];
  if (!data) return [];
  const { subject, judge } = data;
  const row = (role: string, value: ReturnType<typeof totals>) =>
    `| ${role} | ${value.calls} | ${value.inputTokens} | ${value.outputTokens} | ${value.amountMicros} | ${value.unmeasured} | ${value.unpriced} | ${value.observationFailures} |`;
  return [
    "", `### 用量 · ${label} · ${split}`, "",
    "費用來源為 run 內計量（provider 回報 token × 單價表），不取代 console 實際費用。金額單位為 micro。",
    `幣別 ${summary.currency ?? "未設定"}，單價表 SHA-256 ${summary.priceTableSha256}。`,
    `受測系統成本完整 ${data.completeCases}/${data.cases} 題，平均 / P50 / P95 為 ${[subject.meanMicros, subject.p50Micros, subject.p95Micros].map(v => v ?? "—").join(" / ")}。全 run 晚到 ${summary.lateCalls} 次。`, "",
    "| 角色 | 呼叫 | input | output | 已計價金額 | 未量測 | 未計價 | 觀測失敗 |",
    "|---|---:|---:|---:|---:|---:|---:|---:|",
    row("subject", subject), row("judge", judge), row("setup（全 run）", summary.setup), "",
  ];
}
