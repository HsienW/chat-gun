import type { Locator } from '@playwright/test';
import { expect, test } from './support/test';

async function visibleBox(control: Locator) {
  await expect(control).toBeVisible();
  const box = await control.boundingBox();
  if (!box) throw new Error('Missing control bounds');
  return box;
}

for (const width of [1280, 375]) {
  test(`locale selector and workspace navigation at ${width}px`, async ({ page, server }, testInfo) => {
    await page.setViewportSize({ width, height: 812 });
    await page.goto(server.appUrl);
    const language = page.getByRole('combobox', { name: '介面語言' });
    const home = page.getByRole('button', { name: '回首頁' });

    async function checkLanguage(screen: string) {
      await expect(language).toHaveText('繁體中文');
      expect(await language.getAttribute('aria-labelledby')).toBeNull();
      const box = await visibleBox(language);
      expect(box.y).toBeGreaterThan(0);
      expect(box.x + box.width).toBeLessThan(width);
      await page.screenshot({ path: testInfo.outputPath(`locale-${width}-${screen}.png`) });
      await language.click();
      await expect(page.getByRole('option', { name: '繁體中文', selected: true })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(language).toBeFocused();
      return box;
    }

    const homeBox = await checkLanguage('home');
    await expect(home).toHaveCount(0);
    for (const entry of ['Gun Chat', 'Gun Shop']) {
      await page.getByRole('button', { name: new RegExp(`^${entry} `) }).click();
      const mode = page.getByRole('button', { name: `切換模式，目前為 ${entry}` });
      const left = await visibleBox(home.locator('..'));
      const workspaceBox = await checkLanguage(entry.replace(' ', '-'));
      for (const right of [homeBox, workspaceBox]) {
        expect(left.x + left.width).toBeLessThanOrEqual(right.x);
        expect(Math.abs(right.y - left.y)).toBeLessThanOrEqual(1);
        expect(Math.abs(width - right.x - right.width - left.x)).toBeLessThanOrEqual(1);
      }
      await mode.click();
      await expect(page.getByRole('menu')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(mode).toBeFocused();
      await home.click();
      await expect(home).toHaveCount(0);
    }

    await language.click();
    await page.getByRole('option', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Interface language' })).toHaveText('English');
  });
}
