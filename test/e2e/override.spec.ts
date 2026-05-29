import { test, expect } from '@playwright/test';

test('consumer token + class overrides win over the holistiqs layer', async ({ page }) => {
  await page.goto('/test/e2e/fixtures/override.html');
  await page.waitForSelector('.reveal.ready');

  // (a) token override: links use var(--primary) → var(--hq-teal-500)
  const linkColor = await page.locator('#lnk').evaluate((el) => getComputedStyle(el).color);
  expect(linkColor).toBe('rgb(1, 2, 3)');

  // (b) component-class override beats the layered .eyebrow rule
  const ebColor = await page.locator('#eb').evaluate((el) => getComputedStyle(el).color);
  expect(ebColor).toBe('rgb(9, 8, 7)');
});
