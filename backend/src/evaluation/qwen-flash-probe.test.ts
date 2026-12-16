import { describe, expect, it, vi } from "vitest";
import { runQwenFlashProbe } from "./qwen-flash-probe.js";

const settings = { isEnabled: true, endpoint: "https://example.test/v1?key=hidden", apiKey: "fake-secret", model: "configured-model", timeoutMs: 50 };
function validResponse(body: Record<string, unknown>) {
  return new Response(JSON.stringify({ choices: [{ message: body.tools ? { tool_calls: [{ function: { name: "probe_echo", arguments: '{"ok":true}' } }] } : { content: body.response_format ? '{"ok":true}' : "ok" } }], usage: { completion_tokens_details: { reasoning_tokens: 0 } } }), { headers: { "content-type": "application/json" } });
}
describe("opt-in Qwen compatibility probe", () => {
  it("skips every request by default", async () => {
    const fetcher = vi.fn();
    const evidence = await runQwenFlashProbe({ ...settings, isEnabled: false }, fetcher);
    expect(fetcher).not.toHaveBeenCalled();
    expect(evidence.results.every((entry) => entry.status === "not_executed")).toBe(true);
  });
  it("fails closed before requesting when credentials are missing", async () => {
    const fetcher = vi.fn();
    const evidence = await runQwenFlashProbe({ ...settings, apiKey: "" }, fetcher);
    expect(fetcher).not.toHaveBeenCalled();
    expect(evidence.results.every((entry) => entry.errorCode === "missing_credentials")).toBe(true);
  });
  it("validates all five capabilities and returns safe evidence", async () => {
    const bodies: Record<string, unknown>[] = [];
    const evidence = await runQwenFlashProbe(settings, async (_url, init) => {
      const body = JSON.parse(String(init?.body)); bodies.push(body); return validResponse(body);
    });
    expect(evidence.results.map((entry) => entry.capability)).toEqual(["text", "json_object", "tool_calling", "vision", "thinking_off"]);
    expect(evidence.results.every((entry) => entry.status === "passed")).toBe(true);
    expect(bodies.every((body) => body.enable_thinking === false && body.model === settings.model)).toBe(true);
    expect(JSON.stringify(bodies[3])).toContain("data:image/png;base64,");
    const image = JSON.stringify(bodies[3]).match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/u)![1]!;
    const png = Buffer.from(image, "base64");
    expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(JSON.stringify(bodies[3])).not.toMatch(/https?:\/\//u);
    expect(png.toString("ascii", 12, 16)).toBe("IHDR");
    expect(png.readUInt32BE(16)).toBeGreaterThanOrEqual(64);
    expect(png.readUInt32BE(20)).toBeGreaterThanOrEqual(64);
    for (let offset = 8; offset < png.length;) {
      const length = png.readUInt32BE(offset);
      let crc = 0xffffffff;
      for (const byte of png.subarray(offset + 4, offset + 8 + length)) {
        crc ^= byte;
        for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
      }
      expect((crc ^ 0xffffffff) >>> 0).toBe(png.readUInt32BE(offset + 8 + length));
      offset += length + 12;
    }
    expect(evidence.endpointHost).toBe("example.test");
    expect(JSON.stringify(evidence)).not.toMatch(/fake-secret|hidden|tool_calls|Authorization/u);
  });
  it.each([
    [400, { error: { code: "invalid_parameter_error", message: "fake-secret" }, code: "Other" }, "unsupported", "invalid_parameter_error"],
    [500, { code: "InternalError", message: "fake-secret" }, "provider_error", "InternalError"],
  ] as const)("retains only the provider code for HTTP %i", async (status, payload, errorCode, providerErrorCode) => {
    const evidence = await runQwenFlashProbe(settings, async () =>
      Response.json(payload, { status, headers: { "x-provider-debug": "fake-secret" } }));
    expect(evidence.results[0]).toEqual({ capability: "text", status: "failed", errorCode, providerErrorCode });
    expect(JSON.stringify(evidence)).not.toMatch(/fake-secret|Authorization|x-provider-debug|message/u);
  });

  it.each([
    "not JSON", "{}", '{"code":42}', '{"code":"bad code"}',
    JSON.stringify({ code: "A".repeat(65) }),
    JSON.stringify({ code: "Valid", message: "\u754c".repeat(3000) }),
  ])("omits unusable codes and continues", async (body) => {
    const fetcher = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => validResponse(JSON.parse(String(init?.body))))
      .mockResolvedValueOnce(new Response(body, { status: 422 }));
    const { results } = await runQwenFlashProbe(settings, fetcher);
    expect(results[0]).toEqual({ capability: "text", status: "failed", errorCode: "unsupported" });
    expect(results.slice(1).every((entry) => entry.status === "passed")).toBe(true);
  });

  it("accepts exactly 8 KiB and cancels the stream on the first excess byte", async () => {
    const code = "A".repeat(64);
    const limitBody = new TextEncoder().encode(JSON.stringify({ code }).padEnd(8192));
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(limitBody);
        controller.enqueue(new Uint8Array(1));
      },
      cancel,
    });
    const fetcher = vi.fn(async () => validResponse({}))
      .mockResolvedValueOnce(new Response(limitBody, { status: 404 }))
      .mockResolvedValueOnce(new Response(stream, { status: 501 }));
    const { results } = await runQwenFlashProbe(settings, fetcher);
    expect(results[0]).toEqual({ capability: "text", status: "failed", errorCode: "unsupported", providerErrorCode: code });
    expect(results[1]).toEqual({ capability: "json_object", status: "failed", errorCode: "unsupported" });
    expect(cancel).toHaveBeenCalledOnce();
  });

  it.each(["timeout", "cancel"] as const)("handles %s during an error body read", async (mode) => {
    vi.useFakeTimers();
    try {
      const controller = new AbortController();
      let started!: () => void;
      const reading = new Promise<void>((resolve) => { started = resolve; });
      const cancel = vi.fn();
      const body = new ReadableStream<Uint8Array>({ pull: started, cancel }, { highWaterMark: 0 });
      const fetcher = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => validResponse(JSON.parse(String(init?.body))))
        .mockResolvedValueOnce(validResponse({}))
        .mockResolvedValueOnce(new Response(body, { status: 400 }));
      const pending = runQwenFlashProbe({ ...settings, signal: controller.signal }, fetcher);
      await reading;
      if (mode === "cancel") controller.abort();
      else await vi.advanceTimersByTimeAsync(settings.timeoutMs);
      const { results } = await pending;
      expect(cancel).toHaveBeenCalledOnce();
      expect(results[0]?.status).toBe("passed");
      if (mode === "cancel") {
        expect(fetcher).toHaveBeenCalledTimes(2);
        for (const entry of results.slice(1)) {
          expect(entry).toEqual({ capability: entry.capability, status: "not_executed", errorCode: "cancelled" });
        }
      } else {
        expect(results[1]).toEqual({ capability: "json_object", status: "failed", errorCode: "unsupported" });
        expect(results.slice(2).every((entry) => entry.status === "passed")).toBe(true);
      }
    } finally { vi.useRealTimers(); }
  });

  it("continues after provider, unsupported, schema and timeout failures", async () => {
    let index = 0;
    const evidence = await runQwenFlashProbe(settings, async (_url, init) => {
      switch (index++) {
        case 0: return new Response("secret upstream error", { status: 500 });
        case 1: return new Response("unsupported", { status: 400 });
        case 2: return new Response(JSON.stringify({ choices: [{ message: { tool_calls: [{ function: { name: "wrong", arguments: "{}" } }] } }] }));
        case 3: return new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true }));
        default: return validResponse({});
      }
    });
    expect(evidence.results.map((entry) => entry.errorCode)).toEqual(["provider_error", "unsupported", "schema_invalid", "timeout", undefined]);
    expect(JSON.stringify(evidence)).not.toContain("secret upstream error");
  });
  it("preserves completed results and marks unfinished items not executed on cancellation", async () => {
    const controller = new AbortController(); let index = 0;
    const evidence = await runQwenFlashProbe({ ...settings, signal: controller.signal }, async (_url, init) => {
      if (index++ === 0) return validResponse({});
      controller.abort(); throw controller.signal.reason;
    });
    expect(evidence.results[0]?.status).toBe("passed");
    expect(evidence.results.slice(1).every((entry) => entry.status === "not_executed" && entry.errorCode === "cancelled")).toBe(true);
  });
  it("rejects malformed JSON content and nonzero reasoning tokens", async () => {
    const evidence = await runQwenFlashProbe(settings, async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      if (body.response_format) return new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":"true"}' } }] }));
      return new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }], usage: { completion_tokens_details: { reasoning_tokens: 2 } } }));
    });
    expect(evidence.results[1]?.errorCode).toBe("schema_invalid");
    expect(evidence.results[4]?.errorCode).toBe("schema_invalid");
  });
});
