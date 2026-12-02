import { i18n } from '../../src/i18n';
import commerce from '../../src/i18n/locales/zh-TW/commerce.json' with { type: 'json' };
import errors from '../../src/i18n/locales/zh-TW/errors.json' with { type: 'json' };
import runtimeEvents from '../../src/i18n/locales/zh-TW/runtimeEvents.json' with { type: 'json' };
import type { RunStatus, RunTerminalStatus } from '../../src/lib/runtime-run-status';

// Playwright's Node worker resolves the same zh-TW labels as its browser context.
await i18n.init({
  lng: 'zh-TW',
  fallbackLng: false,
  resources: { 'zh-TW': { commerce, errors, runtimeEvents } },
  interpolation: { escapeValue: false },
});

export { FRONTEND_ERROR_MESSAGES, STREAM_ERROR_FIELDS } from '../../src/lib/error-messages';
export { COMMERCE_LABELS, DEDUP_REASON_LABELS, getOperationStateDisplay, getSubmitErrorMessage } from '../../src/lib/commerce-labels';

export const RUNTIME_EVENT_LABELS = {
  timelineTitle: i18n.t('runtimeEvents:timelineTitle'),
  finalAnswer: i18n.t('runtimeEvents:finalAnswer'),
  unknown: (eventType: string) => i18n.t('runtimeEvents:unknown', { eventType }),
  toolStarted: (toolName: string) => i18n.t('runtimeEvents:toolStarted', { toolName }),
  runStatus: (status: RunStatus) => i18n.t('runtimeEvents:status', { status }),
  runTerminal: (status: RunTerminalStatus) => i18n.t('runtimeEvents:terminal', { status }),
} as const;
