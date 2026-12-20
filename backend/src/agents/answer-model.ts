import { getEnv } from "../platform/env.js";
import { enabledChatModels, getConfiguredLlmProvider } from "../platform/llm-gateway.js";
import { readShoppingAssistantModelSettings } from "./shopping-assistant/model-settings.js";

export const answerModelRequests = {
  chatbot: () => ({ purpose: "chat" as const, model: getEnv("CHAT_MODEL").trim() || undefined }),
  deep_researcher: () => ({ purpose: "research" as const }),
  shopping_assistant: (settings = readShoppingAssistantModelSettings()) =>
    ({ purpose: "chat" as const, model: settings.model }),
};

export function resolveAnswerModels() {
  const provider = getConfiguredLlmProvider();
  function primary(assistant: keyof typeof answerModelRequests) {
    const request = answerModelRequests[assistant]();
    const entry = enabledChatModels([request]).find(candidate => candidate.provider === provider);
    if (!entry) throw new Error("Missing primary answer model");
    return entry.model;
  }
  return {
    chatbot: primary("chatbot"),
    deep_researcher: primary("deep_researcher"),
    shopping_assistant: primary("shopping_assistant"),
  };
}
