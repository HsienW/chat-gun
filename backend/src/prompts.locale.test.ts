import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.resetModules();
});

it.each([
  ["en", "English", "en"],
  ["zh-TW", "繁體中文", "zh-TW"],
  ["zh-CN", "簡體中文", "zh-CN"],
  ["invalid", "繁體中文", "zh-TW"],
])("builds all three policies and formats the date for deployment locale %s", async (configured, language, locale) => {
  vi.stubEnv("AGENT_LOCALE", configured);
  vi.useFakeTimers();
  const now = new Date(2026, 0, 24, 12);
  vi.setSystemTime(now);
  const { chatbotInstructions, mathSystemMessage, mcpSystemMessage, getCurrentDate } = await import("./prompts.js");
  for (const prompt of [chatbotInstructions, mathSystemMessage, mcpSystemMessage]) {
    expect(prompt).toContain("使用與使用者訊息相同的語言回答");
    expect(prompt).toContain(`無法判斷時，使用${language}回答`);
  }
  expect(getCurrentDate()).toBe(now.toLocaleDateString(locale, {
    year: "numeric", month: "long", day: "numeric",
  }));
});
