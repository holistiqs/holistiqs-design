import { test, expect } from '@playwright/test';

test('sample deck boots under reveal with no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/examples/sample-deck/index.html');
  await page.waitForSelector('.reveal.ready', { timeout: 10000 });

  await expect(page.locator('.reveal .slides > section')).toHaveCount(22);
  await expect(page.locator('.slides > section').first().locator('.chrome-bottom .pages'))
    .toHaveText('01 / 22');
  expect(errors, errors.join('\n')).toEqual([]);
});
