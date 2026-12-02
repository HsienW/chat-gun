export const SUPPORTED_LOCALES = [
  { code: 'en', name: 'English' },
  { code: 'zh-TW', name: '繁體中文' },
  { code: 'zh-CN', name: '简体中文' },
] as const;

export type UiLocale = typeof SUPPORTED_LOCALES[number]['code'];
export const DEFAULT_LOCALE: UiLocale = 'en';
export const LOCALE_STORAGE_KEY = 'chat-gun.locale';

const supportedTags = SUPPORTED_LOCALES.map(({ code }) => ({
  code,
  tag: new Intl.Locale(code).maximize(),
}));

export function resolveSupportedLocale(tag: string): UiLocale | undefined {
  try {
    const candidate = new Intl.Locale(tag).maximize();
    return supportedTags.find(({ tag: supported }) =>
      supported.language === candidate.language && supported.script === candidate.script
    )?.code;
  } catch (error) {
    if (error instanceof RangeError) return undefined;
    throw error;
  }
}
