import type { ServerResponse } from "node:http";
import type { BffConfig } from "./config.js";

const PROFILE_TIMEOUT_MS = 3_000;
const MAX_PROFILE_BYTES = 64 * 1024;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assistant(value: unknown) {
  if (!isRecord(value)) return;
  const { model } = value;
  if (typeof model !== "string" || !model.trim() || model.length > 128 || /\p{Cc}/u.test(model)) return;
  return { model };
}

function parseProfile(value: unknown) {
  if (!isRecord(value) || value.schemaVersion !== "1" || !isRecord(value.assistants)) return;
  const chatbot = assistant(value.assistants.chatbot);
  const deep_researcher = assistant(value.assistants.deep_researcher);
  const shopping_assistant = assistant(value.assistants.shopping_assistant);
  if (!chatbot || !deep_researcher || !shopping_assistant) return;
  return { schemaVersion: "1", assistants: { chatbot, deep_researcher, shopping_assistant } };
}

async function readProfile(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) return;
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_PROFILE_BYTES) {
      await reader.cancel();
      return;
    }
    chunks.push(value);
  }
  try {
    return parseProfile(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks))));
  } catch {
    return;
  }
}

const failures = {
  model_profile_timeout: [504, "Model profile request timed out"],
  model_profile_unavailable: [502, "Model profile unavailable"],
  model_profile_invalid: [502, "Invalid model profile"],
} as const;

export async function requestModelProfile(config: BffConfig, requestId: string, res: ServerResponse) {
  if (res.destroyed) return;
  const controller = new AbortController();
  const disconnect = () => controller.abort();
  res.once("close", disconnect);
  const timeout = setTimeout(disconnect, Math.min(PROFILE_TIMEOUT_MS, config.upstreamTimeoutMs));
  const failure = (code: keyof typeof failures) => {
    const [status, message] = failures[code];
    console.warn(JSON.stringify({ event: "model_profile_failed", code, requestId }));
    return { status, body: { error: { source: "bff", stage: "model_profile", code, message, requestId } } };
  };
  try {
    const url = new URL("internal/model-profile", config.langGraphApiUrl.toString().replace(/\/?$/u, "/"));
    const response = await fetch(url, {
      signal: controller.signal, redirect: "error", headers: { "x-request-id": requestId },
    });
    if (!response.ok) {
      await response.body?.cancel();
      return failure("model_profile_unavailable");
    }
    const body = await readProfile(response);
    return body ? { status: 200, body } : failure("model_profile_invalid");
  } catch {
    if (res.destroyed) return;
    return failure(controller.signal.aborted ? "model_profile_timeout" : "model_profile_unavailable");
  } finally {
    clearTimeout(timeout);
    res.off("close", disconnect);
  }
}
