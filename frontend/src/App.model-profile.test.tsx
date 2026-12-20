import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import App from './App';

const stream = vi.hoisted(() => ({
  messages: [], isLoading: false, history: [], submit: vi.fn(), stop: vi.fn(),
}));
vi.mock('@langchain/langgraph-sdk/react', () => ({ useStream: () => stream }));

const scroll = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
beforeAll(() => {
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
});
afterAll(() => {
  if (scroll) Object.defineProperty(Element.prototype, 'scrollIntoView', scroll);
  else Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  stream.submit.mockReset();
});

const research = '<vendor-x>' + 'a'.repeat(85);
const assistants = {
  chatbot: { model: 'chat-fixture' },
  deep_researcher: { model: research },
  shopping_assistant: { model: 'shop-fixture' },
};

function workspace(entry: string, profile = async () => Response.json({ schemaVersion: '1', assistants })) {
  const request = vi.fn((options: RequestInit) => {
    expect(options).toMatchObject({ method: 'GET', credentials: 'same-origin' });
    return profile();
  });
  vi.stubGlobal('fetch', (path: string, options: RequestInit) =>
    path === '/api/model-profile' ? request(options) : Promise.resolve(Response.json({ schemaVersion: '1', profile: 'full' }))
  );
  const view = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: new RegExp(entry) }));
  return { request, ...view };
}

const trigger = () => screen.getByRole('combobox', { name: '模型' });
const toggle = () => fireEvent.click(screen.getByRole('switch', { name: '深度研究' }));

async function selectOnly(model: string) {
  expect(trigger()).toHaveTextContent(model);
  expect(trigger()).toHaveAttribute('title', model);
  fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
  const options = await screen.findAllByRole('option');
  expect(options).toHaveLength(1);
  expect(options[0]).toHaveTextContent(model);
  expect(options[0]).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(options[0]);
  expect(stream.submit).not.toHaveBeenCalled();
}

function send() {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hello' } });
  fireEvent.click(screen.getByTestId('chat-submit'));
  const call = stream.submit.mock.calls.at(-1);
  expect(call).toBeDefined();
  expect(JSON.stringify(call)).not.toMatch(/reasoning_model|chat-fixture|shop-fixture|vendor-x/);
  return call;
}

it('reads once and switches the single selected option with the target', async () => {
  const { request } = workspace('Gun Chat');
  await screen.findByTitle('chat-fixture');
  await selectOnly('chat-fixture');
  toggle();
  await selectOnly(research);
  toggle();
  expect(trigger()).toHaveTextContent('chat-fixture');
  expect(request).toHaveBeenCalledOnce();
  expect(send()?.[0]).toEqual({ kind: 'prompt', messages: [expect.objectContaining({ content: 'hello' })] });
});

it('sends an identical research request before and after selection', async () => {
  vi.spyOn(crypto, 'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000001');
  const first = workspace('Gun Chat');
  await screen.findByTitle('chat-fixture');
  toggle();
  const baseline = send();
  expect(baseline?.[0]).toMatchObject({ initial_search_query_count: 3, max_research_loops: 6 });
  first.unmount();
  stream.submit.mockClear();
  workspace('Gun Chat');
  await screen.findByTitle('chat-fixture');
  toggle();
  await selectOnly(research);
  expect(send()).toEqual(baseline);
});

it('shows the shop answer model without adding it to the prompt', async () => {
  workspace('Gun Shop');
  await screen.findByTitle('shop-fixture');
  await selectOnly('shop-fixture');
  expect(send()?.[0]).toEqual({ kind: 'prompt', messages: [expect.objectContaining({ content: 'hello' })] });
});

it('disables only the missing assistant and allows submission', async () => {
  workspace('Gun Chat', async () => Response.json({ schemaVersion: '1', assistants: { chatbot: assistants.chatbot } }));
  await screen.findByTitle('chat-fixture');
  toggle();
  expect(trigger()).toBeDisabled();
  expect(trigger()).toHaveTextContent('無法取得模型');
  toggle();
  expect(trigger()).toHaveTextContent('chat-fixture');
  expect(trigger()).toBeEnabled();
  send();
});

it('keeps submission available when the profile fails', async () => {
  workspace('Gun Shop', async () => new Response(null, { status: 502 }));
  await screen.findByText('無法取得模型');
  expect(trigger()).toBeDisabled();
  expect(trigger()).not.toHaveAttribute('title');
  expect(send()?.[0]).toEqual({ kind: 'prompt', messages: [expect.objectContaining({ content: 'hello' })] });
});

it('allows submission while loading and aborts on unmount before a late response', async () => {
  let resolve!: (response: Response) => void;
  const pending = new Promise<Response>(done => { resolve = done; });
  const { request, unmount } = workspace('Gun Chat', () => pending);
  expect(trigger()).toBeDisabled();
  expect(trigger()).toHaveTextContent('載入中');
  expect(trigger()).not.toHaveAttribute('title');
  send();
  const signal = request.mock.calls[0][0].signal;
  expect(signal?.aborted).toBe(false);
  unmount();
  expect(signal?.aborted).toBe(true);
  const late = Response.json({ schemaVersion: '1', assistants });
  const parse = vi.spyOn(late, 'json');
  await act(async () => { resolve(late); await pending; });
  expect(parse).not.toHaveBeenCalled();
  expect(request).toHaveBeenCalledOnce();
});
