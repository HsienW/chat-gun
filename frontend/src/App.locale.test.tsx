import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { setLocale } from './i18n';
import App from './App';

vi.mock('@langchain/langgraph-sdk/react', () => ({
  useStream: () => ({ messages: [], isLoading: false, history: [], submit: vi.fn(), stop: vi.fn() }),
}));

afterEach(async () => { await act(() => setLocale('zh-TW')); });

// Radix Select scrolls the focused option into view, which jsdom doesn't implement.
const originalScrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
beforeAll(() => {
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
});
afterAll(() => {
  if (originalScrollIntoView) Object.defineProperty(Element.prototype, 'scrollIntoView', originalScrollIntoView);
  else Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
});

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

it('updates both homepage messages when switching languages through settings', async () => {
  const traditionalChinese = {
    name: '繁體中文', greeting: '你想從哪裡開始？', hint: '有問題嗎？試著和我聊聊會得到答案的。',
  };
  const languageSelections = [
    { name: 'English', greeting: 'Where would you like to begin?', hint: 'Try Chatting with It to Get an Answer' },
    { name: '简体中文', greeting: '你想从哪里开始？', hint: '有问题吗？试着和我聊聊会得到答案的。' },
    traditionalChinese,
  ];
  await setLocale('zh-TW');
  render(<App />);
  expect(screen.getByText(traditionalChinese.greeting)).toBeVisible();
  expect(screen.getByText(traditionalChinese.hint)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Setting' }));
  let previousLanguage = traditionalChinese;
  for (const language of languageSelections) {
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });
    fireEvent.click(await screen.findByRole('option', { name: language.name }));
    expect(await screen.findByText(language.greeting)).toBeVisible();
    expect(await screen.findByText(language.hint)).toBeVisible();
    expect(screen.queryByText(previousLanguage.greeting)).not.toBeInTheDocument();
    expect(screen.queryByText(previousLanguage.hint)).not.toBeInTheDocument();
    previousLanguage = language;
  }
});

it('switches through settings and reports a rejected storage write', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Setting' }));
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Denied'); });
  try {
    fireEvent.keyDown(screen.getByRole('combobox', { name: '介面語言' }), { key: 'ArrowDown' });
    fireEvent.click(await screen.findByRole('option', { name: 'English' }));
    expect(await screen.findByText('Your language was changed, but could not be saved.')).toBeVisible();
    expect(document.documentElement.lang).toBe('en');
  } finally {
    write.mockRestore();
  }
});
