import { describe, expect, it, vi } from 'vitest';
import { fetchModelProfile, parseModelProfile } from './model-profile';

describe('model profile', () => {
  it.each([null, [], {}, { schemaVersion: '2', assistants: {} }, { schemaVersion: '1', assistants: [] }])(
    'rejects invalid envelopes %j', value => {
      expect(parseModelProfile(value)).toEqual({ status: 'unavailable' });
    }
  );

  it.each([null, 1, {}, '', '  ', 'x'.repeat(129), 'a\nb', 'a\u007f', '\u0080b'])(
    'isolates an invalid model %j and drops unknown fields', model => {
      const valid = 'x'.repeat(128);
      expect(parseModelProfile({
        schemaVersion: '1', extra: true,
        assistants: { chatbot: { model: valid, extra: true }, deep_researcher: { model }, unknown: { model: 'other' } },
      })).toEqual({ status: 'ready', models: { chatbot: valid } });
    }
  );

  it.each([
    async () => new Response(null, { status: 404 }),
    async () => new Response(null, { status: 504 }),
    async () => new Response('not json'),
    async () => { throw new TypeError('offline'); },
  ])('degrades on HTTP, JSON and network failures', async request => {
    const fetchImpl = vi.fn(request);
    const { signal } = new AbortController();
    expect(await fetchModelProfile(fetchImpl, signal)).toEqual({ status: 'unavailable' });
    expect(fetchImpl).toHaveBeenCalledExactlyOnceWith('/api/model-profile', {
      method: 'GET', credentials: 'same-origin', signal,
    });
  });
});
