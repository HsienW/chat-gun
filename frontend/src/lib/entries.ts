import { i18n } from '@/i18n';
import homeCatalog from '@/i18n/locales/zh-TW/entries.json';
import { AgentId } from '@/types/agents';

/** The two product entries shown on the homepage and in the mode switcher. */
export type EntryId = 'gun_chat' | 'gun_shop';

/** Where the app currently is; `home` has no target assistant. */
export type EntryState = 'home' | EntryId;

export interface EntryDefinition {
  id: EntryId;
  name: string;
  subtitle: string;
  /** One-line introduction on the workspace welcome screen. */
  summary: string;
  /** Short points on the homepage card, one line each. */
  highlights: readonly string[];
  /** Only Gun Chat offers the explicit deep research toggle. */
  supportsDeepResearch: boolean;
}

export const HOMEPAGE_TITLE = 'Chat Gun AI Agent';
export const HOMEPAGE_GREETING = homeCatalog.home.greeting;
export const HOMEPAGE_HINT = homeCatalog.home.hint;

/** Files in `public/` are served under the Vite base (`/app/`), not under `public/`. */
export const LOGO_SRC = `${import.meta.env.BASE_URL}logo-icon.svg`;

export const ENTRY_DEFINITIONS: readonly EntryDefinition[] = [
  {
    id: 'gun_chat',
    name: 'Gun Chat',
    get subtitle() { return i18n.t('entries:chat.subtitle'); },
    get summary() { return i18n.t('entries:chat.summary'); },
    get highlights() {
      return [
        i18n.t('entries:chat.highlights.everyday'),
        i18n.t('entries:chat.highlights.research'),
        i18n.t('entries:chat.highlights.images'),
      ];
    },
    supportsDeepResearch: true,
  },
  {
    id: 'gun_shop',
    name: 'Gun Shop',
    get subtitle() { return i18n.t('entries:shop.subtitle'); },
    get summary() { return i18n.t('entries:shop.summary'); },
    get highlights() {
      return [
        i18n.t('entries:shop.highlights.products'),
        i18n.t('entries:shop.highlights.policies'),
        i18n.t('entries:shop.highlights.approval'),
      ];
    },
    supportsDeepResearch: false,
  },
];

export function isEntryId(value: string): value is EntryId {
  return ENTRY_DEFINITIONS.some((entry) => entry.id === value);
}

export function getEntryDefinition(entry: EntryId): EntryDefinition {
  const definition = ENTRY_DEFINITIONS.find((item) => item.id === entry);
  if (!definition) {
    throw new Error(`Unknown entry: ${entry}`);
  }
  return definition;
}

/** The target assistant of an entry; the user's toggle is the only routing input. */
export function resolveEntryAssistant(entry: EntryId, deepResearchEnabled: boolean): AgentId {
  if (entry === 'gun_shop') return AgentId.SHOPPING_ASSISTANT;
  return deepResearchEnabled ? AgentId.DEEP_RESEARCHER : AgentId.CHATBOT;
}

/** Fails closed: the homepage or an unknown value has no target and falls back to no graph. */
export function resolveTargetAssistant(
  entry: string,
  deepResearchEnabled: boolean
): AgentId | null {
  return isEntryId(entry) ? resolveEntryAssistant(entry, deepResearchEnabled) : null;
}
