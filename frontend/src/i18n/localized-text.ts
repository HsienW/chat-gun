import type { ParseKeys } from 'i18next';
import { i18n, reportTranslationIssue, UNAVAILABLE_TEXT_KEY } from './index';
import { LOCALIZED_TEXT_FORMATTERS } from './localized-text-formatters';

export type TranslationKey = Extract<ParseKeys<readonly (keyof import('i18next').CustomTypeOptions['resources'])[]>, `${string}:${string}`>;
export type LocalizedText = {
  key: TranslationKey;
  params?: Record<string, string | number>;
};

export function renderLocalizedText({ key, params = {} }: LocalizedText, locale?: string): string {
  const formatters = LOCALIZED_TEXT_FORMATTERS.get(key);
  if (!formatters) return i18n.t(key, { ...params, lng: locale });

  const formatted: Record<string, string | number> = {};
  for (const [name, format] of Object.entries(formatters)) {
    let value;
    try {
      value = format(params, locale);
    } catch {
      reportTranslationIssue('Formatter threw', key);
      return i18n.t(UNAVAILABLE_TEXT_KEY, { lng: locale });
    }
    if (!(typeof value === 'string' && value.length > 0) && !(typeof value === 'number' && Number.isFinite(value))) {
      reportTranslationIssue('Invalid formatter result', key);
      return i18n.t(UNAVAILABLE_TEXT_KEY, { lng: locale });
    }
    formatted[name] = value;
  }
  return i18n.t(key, { ...formatted, lng: locale });
}

export function translateEnumLabel(
  labels: Readonly<Record<string, TranslationKey>> & { unknown: TranslationKey },
  value: string,
) {
  return renderLocalizedText({ key: Object.prototype.hasOwnProperty.call(labels, value) ? labels[value] : labels.unknown });
}
