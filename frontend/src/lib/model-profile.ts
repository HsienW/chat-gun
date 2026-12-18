import { createContext } from 'react';
import { AgentId } from '@/types/agents';

const targets = [AgentId.CHATBOT, AgentId.DEEP_RESEARCHER, AgentId.SHOPPING_ASSISTANT] as const;
type TargetAssistantId = typeof targets[number];

export type ModelProfileState =
  | { status: 'loading' }
  | { status: 'ready'; models: Partial<Record<TargetAssistantId, string>> }
  | { status: 'unavailable' };

const unavailable = { status: 'unavailable' } as const;
export const ModelProfileContext = createContext<ModelProfileState>(unavailable);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseModelProfile(value: unknown): ModelProfileState {
  if (!isRecord(value) || value.schemaVersion !== '1' || !isRecord(value.assistants)) return unavailable;
  const models: Partial<Record<TargetAssistantId, string>> = {};
  for (const id of targets) {
    const entry = value.assistants[id];
    if (!isRecord(entry)) continue;
    const { model } = entry;
    if (typeof model === 'string' && model.trim() && model.length <= 128 && !/\p{Cc}/u.test(model)) {
      models[id] = model;
    }
  }
  return { status: 'ready', models };
}

export function answerModel(profile: ModelProfileState, targetAgentId: string) {
  const target = targets.find(id => id === targetAgentId);
  return profile.status === 'ready' && target ? profile.models[target] : undefined;
}

export async function fetchModelProfile(fetchImpl: typeof fetch, signal: AbortSignal): Promise<ModelProfileState> {
  try {
    const response = await fetchImpl('/api/model-profile', { method: 'GET', credentials: 'same-origin', signal });
    if (!response.ok || signal.aborted) return unavailable;
    return parseModelProfile(await response.json());
  } catch {
    return unavailable;
  }
}
