import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from './i18n';
import { LOCALE_STORAGE_KEY } from './i18n/locale-config';
import { chooseLanguage } from './test-locale-select';
import App from './App';

vi.mock('@langchain/langgraph-sdk/react', () => ({
  useStream: () => ({ messages: [], isLoading: false, history: [], submit: vi.fn(), stop: vi.fn() }),
}));

afterEach(async () => { await act(() => setLocale('zh-TW')); });

function expectLanguageSelector(name: string) {
  expect(screen.getByRole('combobox', { name })).toBeVisible();
  expect(screen.queryByText(name)).not.toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
}

it.each([
  ['en', 'Where would you like to begin?', 'Try Chatting with It to Get an Answer', 'Setting', 'Interface language', 'Enter your question...'],
  ['zh-CN', '你想从哪里开始？', '有问题吗？试着和我聊聊会得到答案的。', 'Setting', '界面语言', '输入你的问题...'],
] as const)('renders the home, workspace and language selector in %s', async (locale, greeting, hint, settings, language, placeholder) => {
  await setLocale(locale);
  const { container } = render(<App />);
  expect(screen.getByText(greeting)).toBeVisible();
  expect(screen.getByText(hint)).toBeVisible();
  expectLanguageSelector(language);
  fireEvent.click(screen.getByRole('button', { name: /Gun Chat/ }));
  expect(screen.getByPlaceholderText(placeholder)).toBeVisible();
  expect(screen.getByRole('button', { name: settings })).toHaveAttribute('aria-expanded', 'false');
  expectLanguageSelector(language);
  expect(container.textContent).not.toMatch(/\b(?:workspace|settings|entries|errors|common):[a-z]/);
});

it.each(['Gun Chat', 'Gun Shop'])('shows the current language without a visible label on home and in %s', (entry) => {
  render(<App />);
  expectLanguageSelector('介面語言');
  fireEvent.click(screen.getByRole('button', { name: new RegExp(entry) }));
  expect(screen.getByRole('button', { name: '回首頁' })).toBeVisible();
  expectLanguageSelector('介面語言');
  expect(screen.getByRole('combobox', { name: '介面語言' })).toHaveTextContent('繁體中文');
});

it('updates both homepage messages, document language and saved locale without opening settings', async () => {
  const traditionalChinese = {
    code: 'zh-TW', label: '介面語言',
    name: '繁體中文', greeting: '你想從哪裡開始？', hint: '有問題嗎？試著和我聊聊會得到答案的。',
  };
  const languageSelections = [
    { code: 'en', label: 'Interface language', name: 'English', greeting: 'Where would you like to begin?', hint: 'Try Chatting with It to Get an Answer' },
    { code: 'zh-CN', label: '界面语言', name: '简体中文', greeting: '你想从哪里开始？', hint: '有问题吗？试着和我聊聊会得到答案的。' },
    traditionalChinese,
  ];
  await setLocale('zh-TW');
  render(<App />);
  expect(screen.getByText(traditionalChinese.greeting)).toBeVisible();
  expect(screen.getByText(traditionalChinese.hint)).toBeVisible();
  let previousLanguage = traditionalChinese;
  for (const language of languageSelections) {
    await chooseLanguage(previousLanguage.label, language.name);
    expect(await screen.findByText(language.greeting)).toBeVisible();
    expectLanguageSelector(language.label);
    expect(document.documentElement.lang).toBe(language.code);
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe(language.code);
    expect(await screen.findByText(language.hint)).toBeVisible();
    expect(screen.queryByText(previousLanguage.greeting)).not.toBeInTheDocument();
    expect(screen.queryByText(previousLanguage.hint)).not.toBeInTheDocument();
    previousLanguage = language;
  }
});

it.each([
  ['English', 'en', 'Your language was changed, but could not be saved.'],
  ['简体中文', 'zh-CN', '已切换语言，但无法保存语言设置。'],
])('switches to %s and reports a rejected storage write with settings closed', async (name, code, notice) => {
  render(<App />);
  const status = screen.getByRole('status');
  expect(status).toBeEmptyDOMElement();
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Denied'); });
  try {
    await chooseLanguage('介面語言', name);
    expect(await screen.findByText(notice)).toBeVisible();
    expect(status).toHaveTextContent(notice);
    expect(document.documentElement.lang).toBe(code);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  } finally {
    write.mockRestore();
  }
});
