import { expect, vi } from "vitest";
import { DEFAULT_GENERATION_MODEL } from "../platform/generation-model-profile.js";

type ProfileCase = { label: string; chat?: string; research?: string; override?: string; shop?: string; fallback?: boolean };

export const profileCases: ProfileCase[] = [
  { label: "defaults" },
  { label: "split purposes", chat: "chat-fixture", research: "research-fixture" },
  { label: "chat override", chat: "chat-fixture", override: "caller-fixture" },
  { label: "shop override", chat: "chat-fixture", shop: "shop-fixture" },
  { label: "fallback", chat: "primary-fixture", fallback: true },
] as const;

export function configureProfile(input: ProfileCase) {
  vi.stubEnv("LLM_PROVIDER", "qwen");
  vi.stubEnv("QWEN_BASE_URL", "http://provider.fixture.test/v1");
  vi.stubEnv("QWEN_API_KEY", "private-fixture");
  vi.stubEnv("DEFAULT_MODEL", "");
  vi.stubEnv("CHAT_MODEL", input.override ?? "");
  vi.stubEnv("QWEN_CHAT_MODEL", input.chat ?? "");
  vi.stubEnv("QWEN_RESEARCH_MODEL", input.research ?? "");
  vi.stubEnv("SHOPPING_ASSISTANT_MODEL", input.shop ?? "");
  vi.stubEnv("SHOPPING_ASSISTANT_THINKING_ENABLED", "");
  vi.stubEnv("LLM_FALLBACK_ENABLED", String(Boolean(input.fallback)));
  vi.stubEnv("LLM_FALLBACK_PROVIDERS", "openai-compatible");
  vi.stubEnv("OPENAI_COMPATIBLE_MODEL", "secondary-fixture");
  vi.stubEnv("OPENAI_COMPATIBLE_BASE_URL", "http://secondary.fixture.test/v1");
}

export async function checkProfile(input: ProfileCase) {
  const { operationsHttpApp } = await import("../operations/http-app.js");
  const response = await operationsHttpApp.request("/internal/model-profile");
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  const chat = input.chat ?? DEFAULT_GENERATION_MODEL;
  const assistants = {
    chatbot: { model: input.override ?? chat },
    deep_researcher: { model: input.research ?? chat },
    shopping_assistant: { model: input.shop ?? chat },
  };
  expect(await response.json()).toStrictEqual({ schemaVersion: "1", assistants });
  if (input.fallback) {
    const { enabledChatModels } = await import("../platform/llm-gateway.js");
    expect(enabledChatModels([{ purpose: "chat" }])).toContainEqual(expect.objectContaining({ model: "secondary-fixture" }));
  }
  return assistants;
}
