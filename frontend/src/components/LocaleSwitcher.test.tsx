import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import * as locale from '@/i18n';
import { chooseLanguage } from '@/test-locale-select';
import { LocaleSwitcher } from './LocaleSwitcher';

afterEach(async () => {
  vi.restoreAllMocks();
  await act(() => locale.setLocale('zh-TW'));
});

it('lists autonyms in order, marks the current option and restores focus on Escape', async () => {
  render(<LocaleSwitcher />);
  const trigger = screen.getByRole('combobox', { name: '介面語言' });
  expect(trigger).not.toHaveAttribute('aria-labelledby');
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  const options = await screen.findAllByRole('option');
  expect(options.map(option => option.textContent)).toEqual(['English', '繁體中文', '简体中文']);
  await waitFor(() => expect(options[1]).toHaveAttribute('aria-selected', 'true'));
  expect(screen.getAllByRole('option', { selected: true })).toHaveLength(1);
  fireEvent.keyDown(document, { key: 'Escape' });
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(trigger).toHaveTextContent('繁體中文');
  expect(locale.i18n.language).toBe('zh-TW');
});

it('updates the accessible name and current autonym in all three languages', async () => {
  render(<LocaleSwitcher />);
  const trigger = screen.getByRole('combobox', { name: '介面語言' });
  for (const [from, name, to] of [
    ['介面語言', 'English', 'Interface language'],
    ['Interface language', '简体中文', '界面语言'],
    ['界面语言', '繁體中文', '介面語言'],
  ]) {
    await chooseLanguage(from, name);
    await waitFor(() => expect(trigger).toHaveAccessibleName(to));
    expect(trigger).toHaveTextContent(name);
    expect(trigger).not.toHaveAttribute('aria-labelledby');
  }
});

it('recovers from a switch failure and clears the notice while a retry is pending', async () => {
  let finish!: (result: { persisted: boolean }) => void;
  const pending = new Promise<{ persisted: boolean }>(resolve => { finish = resolve; });
  const change = vi.spyOn(locale, 'setLocale')
    .mockRejectedValueOnce(new Error('failed'))
    .mockReturnValueOnce(pending);
  render(<LocaleSwitcher />);
  const trigger = screen.getByRole('combobox', { name: '介面語言' });
  const status = screen.getByRole('status');
  await chooseLanguage('介面語言', 'English');
  expect(await screen.findByText('無法切換介面語言。')).toBeVisible();
  expect(status).toHaveTextContent('無法切換介面語言。');
  expect(trigger).toBeEnabled();

  await chooseLanguage('介面語言', 'English');
  expect(status).toBeEmptyDOMElement();
  expect(trigger).toBeDisabled();
  fireEvent.click(trigger);
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(change).toHaveBeenCalledTimes(2);
  await act(async () => { finish({ persisted: true }); });
  expect(trigger).toBeEnabled();
});
