import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from './i18n';
import App from './App';

vi.mock('@langchain/langgraph-sdk/react', () => ({
  useStream: () => ({ messages: [], isLoading: false, history: [], submit: vi.fn(), stop: vi.fn() }),
}));

afterEach(async () => { await act(() => setLocale('zh-TW')); });

it.each([
  ['en', 'Where would you like to begin?', 'Try Chatting with It to Get an Answer', 'Setting', 'Interface language', 'Enter your question...'],
  ['zh-CN', '你想从哪里开始？', '有问题吗？试着和我聊聊会得到答案的。', 'Setting', '界面语言', '输入你的问题...'],
] as const)('renders the home, workspace and language selector in %s', async (locale, greeting, hint, settings, language, placeholder) => {
  await setLocale(locale);
  const { container } = render(<App />);
  expect(screen.getByText(greeting)).toBeVisible();
  expect(screen.getByText(hint)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Gun Chat/ }));
  expect(screen.getByPlaceholderText(placeholder)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: settings }));
  expect(screen.getByRole('heading', { name: settings })).toBeVisible();
  expect(screen.getByRole('combobox', { name: language })).toBeVisible();
  expect(container.textContent).not.toMatch(/\b(?:workspace|settings|entries|errors|common):[a-z]/);
});

it('switches through settings and reports a rejected storage write', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Setting' }));
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Denied'); });
  const scroll = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  try {
    fireEvent.keyDown(screen.getByRole('combobox', { name: '介面語言' }), { key: 'ArrowDown' });
    fireEvent.click(await screen.findByRole('option', { name: 'English' }));
    expect(await screen.findByText('Your language was changed, but could not be saved.')).toBeVisible();
    expect(document.documentElement.lang).toBe('en');
  } finally {
    write.mockRestore();
    if (scroll) Object.defineProperty(Element.prototype, 'scrollIntoView', scroll);
    else Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  }
});
