import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// The components showcase proves the "compose from the library, no local CSS" goal:
// every slide uses only documented classes. It doubles as the manual's visual
// reference and as a regression fixture for the curated primitives.
test('components showcase boots and uses no local CSS', async ({ page }) => {
  const html = readFileSync('examples/components/index.html', 'utf8');
  expect(html, 'showcase must not contain a local <style> block').not.toMatch(/<\/style>/);

  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/examples/components/index.html');
  await page.waitForSelector('.reveal.ready', { timeout: 10000 });
  await expect(page.locator('.reveal .slides > section')).toHaveCount(6);

  // The new primitives are present and rendered.
  await expect(page.locator('.recap-rail .step')).toHaveCount(3);
  await page.evaluate(() => { location.hash = '#/1'; });
  await expect(page.locator('.slides > section.present .checklist-row')).toHaveCount(3);

  expect(errors, errors.join('\n')).toEqual([]);
});
