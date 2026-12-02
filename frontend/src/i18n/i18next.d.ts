import 'i18next';
import type toolResult from './locales/zh-TW/toolResult.json';
import type weather from './locales/zh-TW/weather.json';
import type subjectRights from './locales/zh-TW/subjectRights.json';
import type identity from './locales/zh-TW/identity.json';
import type settings from './locales/zh-TW/settings.json';
import type workspace from './locales/zh-TW/workspace.json';
import type entries from './locales/zh-TW/entries.json';
import type runtimeEvents from './locales/zh-TW/runtimeEvents.json';
import type admission from './locales/zh-TW/admission.json';
import type commerce from './locales/zh-TW/commerce.json';
import type errors from './locales/zh-TW/errors.json';
import type common from './locales/zh-TW/common.json';
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: { toolResult: typeof toolResult; weather: typeof weather; subjectRights: typeof subjectRights; identity: typeof identity; settings: typeof settings; workspace: typeof workspace; entries: typeof entries; runtimeEvents: typeof runtimeEvents; admission: typeof admission; commerce: typeof commerce; errors: typeof errors; common: typeof common };
  }
}
