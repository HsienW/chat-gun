import { expect, it } from 'vitest';
import { runtimeEventToProcessedEvent } from '@/lib/agent-runtime-events';
import { renderActivity } from '@/lib/activity-display';
import { formatErrorEnvelope } from '@/types/errors';
import { getImageUploadConfig, validateImageFile } from '@/lib/image-upload';
import { i18n, setLocale } from './index';
import { renderLocalizedText } from './localized-text';

it('renders the same stored event, upload failure, and envelope in either language', async () => {
  const plan = runtimeEventToProcessedEvent({ type: 'agent.plan.start', title: 'Server title', ts: 1 });
  const image = validateImageFile(new File(['image'], 'report.custom'), getImageUploadConfig());
  expect(image).toEqual({ key: 'errors:imageUpload.unsupportedExtension', params: { extension: '.custom' } });
  if (!image) throw new Error('Expected an upload failure');
  const envelope = formatErrorEnvelope({ error: {
    source: 'frontend', stage: 'backend_stage', provider: 'Provider', code: 'raw_code', message: '<原始>', details: { retry: false },
  } });
  expect(envelope.key).toBe('errors:errorEnvelope.formatted');
  expect(envelope.params?.code).toBe('raw_code');
  expect(renderLocalizedText(envelope)).toBe('來源: frontend\n階段: backend_stage\n服務: Provider\n代碼: raw_code\n訊息: <原始>\n詳細資料:\n{\n  "retry": false\n}');
  expect(renderActivity(plan, i18n.language).data).toBe('已建立任務規劃。');
  try {
    await setLocale('en');
    expect(renderLocalizedText(image)).toBe('Unsupported image extension: .custom.');
    expect(renderActivity(plan, i18n.language)).toMatchObject({ title: 'Server title', data: 'Task plan created.' });
    expect(renderLocalizedText(envelope)).toContain('Code: raw_code\nMessage: <原始>');
  } finally { await setLocale('zh-TW'); }
});
