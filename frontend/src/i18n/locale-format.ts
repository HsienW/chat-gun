import { i18n } from './index';

const dateFormatters = new Map<string, Intl.DateTimeFormat>();
const sizeFormatters = new Map<string, Intl.NumberFormat>();

export function formatDateTime(value: string | number | Date, locale = i18n.language, options?: Intl.DateTimeFormatOptions) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return i18n.t('common:fallback.unknownTime', { lng: locale });
  const fields = { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', ...options } as const;
  const key = JSON.stringify([locale, fields]);
  let formatter = dateFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, fields);
    dateFormatters.set(key, formatter);
  }
  return formatter.format(date);
}

export function formatFileSize(bytes: number, locale = i18n.language) {
  if (!Number.isFinite(bytes) || bytes < 0) return i18n.t('common:fallback.unknownSize', { lng: locale });
  let formatter = sizeFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false });
    sizeFormatters.set(locale, formatter);
  }
  return i18n.t('common:units.megabyte', { lng: locale, value: formatter.format(bytes / 1024 ** 2) });
}
