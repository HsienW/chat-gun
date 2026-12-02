import { createInstance } from 'i18next';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderApplication } from '../bootstrap';
import { initializeI18n, setLocale } from './index';
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, resolveSupportedLocale } from './locale-config';
import { formatDateTime, formatFileSize } from './locale-format';
import { translateEnumLabel } from './localized-text';

describe('supported locale detection', () => {
  it.each([
    ['zh-TW', 'zh-TW'], ['zh-HK', 'zh-TW'], ['zh-Hant', 'zh-TW'], ['zh-CN', 'zh-CN'],
    ['zh-SG', 'zh-CN'], ['zh', 'zh-CN'], ['en-GB', 'en'], ['ja', undefined],
    ['', undefined], ['zh_TW', undefined],
  ])('resolves %s', (input, expected) => expect(resolveSupportedLocale(input)).toBe(expected));

  it('prefers storage, skips invalid candidates and defaults when no supported preference exists', async () => {
    const instance = createInstance();
    const languages = vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['bad_tag', 'zh-HK']);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, 'zh-CN');
      await initializeI18n({ instance });
      expect(instance.language).toBe('zh-CN');
      localStorage.setItem(LOCALE_STORAGE_KEY, 'bad_tag');
      await initializeI18n({ instance });
      expect(instance.language).toBe('zh-TW');
      languages.mockReturnValue(['ja']);
      await initializeI18n({ instance });
      expect(instance.language).toBe(DEFAULT_LOCALE);
    } finally {
      languages.mockRestore();
      localStorage.removeItem(LOCALE_STORAGE_KEY);
    }
  });

  it('can switch when reading or writing storage is denied', async () => {
    const instance = createInstance();
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Denied'); });
    try {
      await initializeI18n({ instance });
      expect(await setLocale('zh-TW', instance)).toEqual({ persisted: true });
      expect(document.documentElement.lang).toBe('zh-TW');
      const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Denied'); });
      try {
        expect(await setLocale('zh-CN', instance)).toEqual({ persisted: false });
        expect(instance.language).toBe('zh-CN');
        expect(document.documentElement.lang).toBe('zh-CN');
      } finally { write.mockRestore(); }
    } finally {
      read.mockRestore();
      localStorage.removeItem(LOCALE_STORAGE_KEY);
    }
  });
});

it('renders the remaining fallback and replaces wholly missing keys in production', async () => {
  const instance = createInstance();
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  try {
    await initializeI18n({ instance, locale: 'zh-CN', strict: false });
    const removeTimeLabel = (locale: string) => {
      const catalog = structuredClone(instance.getResourceBundle(locale, 'common'));
      delete catalog.fallback.unknownTime;
      instance.removeResourceBundle(locale, 'common');
      instance.addResourceBundle(locale, 'common', catalog);
    };
    removeTimeLabel('zh-CN');
    expect(instance.t('common:fallback.unknownTime')).toBe('時間未知');
    removeTimeLabel('zh-TW');
    removeTimeLabel('en');
    render(<p>{instance.t('common:fallback.unknownTime')}</p>);
    expect(screen.getByText('文字无法显示')).toBeVisible();
    expect(warning).toHaveBeenCalledWith(expect.stringContaining('common:fallback.unknownTime'));
    await initializeI18n({ instance, locale: 'en', strict: true });
    instance.removeResourceBundle('en', 'common');
    expect(() => instance.t('common:fallback.unknownTime')).toThrow('fallback.unknownTime');
  } finally { warning.mockRestore(); }
});

it.each(['zh-TW', 'en', 'zh-CN'])('formats dates and sizes for %s', locale => {
  const date = new Date(2024, 0, 2, 13, 4, 5);
  expect(formatDateTime(date, locale)).toBe(date.toLocaleString(locale));
  expect(formatFileSize(3.5 * 1024 ** 2, locale)).toBe(locale === 'en' ? '3.5 MB' : '3.5MB');
});

it('renders readable fallbacks for invalid dates, sizes and enum values', () => {
  expect(formatDateTime('invalid', 'zh-TW')).toBe('時間未知');
  for (const size of [-1, NaN, Infinity]) expect(formatFileSize(size, 'zh-TW')).toBe('大小未知');
  expect(translateEnumLabel({ unknown: 'common:fallback.unavailableText' }, 'constructor')).toBe('文字無法顯示');
});

it('renders the application only after initialization and displays a reload button on failure', async () => {
  const renderNode = vi.fn(render);
  const application = <h1>Application</h1>;
  await renderApplication(renderNode, application, async () => { expect(renderNode).not.toHaveBeenCalled(); });
  expect(screen.getByRole('heading', { name: 'Application' })).toBeVisible();
  await renderApplication(render, application, async () => { throw new Error('Initialization failed'); });
  expect(screen.getByRole('alert')).toBeVisible();
  expect(screen.getByRole('button', { name: '重新載入 / Reload' })).toBeVisible();
});
