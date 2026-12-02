import { afterEach, expect, it, vi } from 'vitest';
import * as localeFormat from './locale-format';
import { renderLocalizedText } from './localized-text';

afterEach(() => { vi.restoreAllMocks(); });

it.each([
  {
    locale: 'zh-TW',
    envelope: '代碼: raw_code\n詳細資料:\nraw detail',
    size: '圖片檔案過大：3.5MB，上限為 1.0MB。',
    processed: '處理後的圖片過大：3.5MB，上限為 1.0MB。',
    extension: '不支援的圖片副檔名：.example。',
  },
  {
    locale: 'zh-CN',
    envelope: '代码: raw_code\n详细资料:\nraw detail',
    size: '图片档案过大：3.5MB，上限为 1.0MB。',
    processed: '处理后的图片过大：3.5MB，上限为 1.0MB。',
    extension: '不支援的图片副档名：.example。',
  },
  {
    locale: 'en',
    envelope: 'Code: raw_code\nDetails:\nraw detail',
    size: 'The image is too large: 3.5 MB. The limit is 1.0 MB.',
    processed: 'The processed image is too large: 3.5 MB. The limit is 1.0 MB.',
    extension: 'Unsupported image extension: .example.',
  },
])('renders registered and ordinary interpolations in $locale', ({ locale, envelope, size, processed, extension }) => {
  const params = { actual: 3.5 * 1024 ** 2, max: 1024 ** 2 };
  expect(renderLocalizedText({
    key: 'errors:errorEnvelope.formatted', params: { details: 'raw detail', code: 'raw_code' },
  }, locale)).toBe(envelope);
  expect(renderLocalizedText({ key: 'errors:imageUpload.imageTooLarge', params }, locale)).toBe(size);
  expect(renderLocalizedText({ key: 'errors:imageUpload.processedImageTooLarge', params }, locale)).toBe(processed);
  expect(renderLocalizedText({
    key: 'errors:imageUpload.unsupportedExtension', params: { extension: '.example' },
  }, locale)).toBe(extension);
});

it('shows localized fallback text and logs only the key and failure category when a formatter throws', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(localeFormat, 'formatFileSize').mockImplementation(() => { throw new Error('private error details'); });
  const key = 'errors:imageUpload.processedImageTooLarge';
  expect(renderLocalizedText({ key, params: { actual: 103, max: 42 } }, 'zh-CN')).toBe('文字无法显示');
  expect(warn.mock.calls).toEqual([[`Formatter threw: ${key}`]]);
});

it('shows the fallback for an invalid formatter result without logging interpolation values', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const key = 'errors:imageUpload.imageTooLarge';
  expect(renderLocalizedText({ key, params: { actual: 'private value' } }, 'en')).toBe('Text unavailable');
  expect(warn.mock.calls).toEqual([[`Invalid formatter result: ${key}`]]);
});
