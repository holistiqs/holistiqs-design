import { test, expect } from '@playwright/test';

// Regression guard for the @layer-vs-reveal stacking bug: the verbatim deck.css
// styles `.slide { position: relative; display: flex }`, which (in the higher
// @layer) used to override reveal's `section { position: absolute; display:none }`
// — so every slide after the first fell into normal flow, off-screen and black.
// These checks navigate deep into the deck and assert each visited slide is the
// single active slide, absolutely positioned, on-screen, and showing real content.

const SLIDE_INDICES = [1, 4, 11, 17, 21]; // 0-based: slides 2, 5, 12, 18, 22

test.describe('slide layout under reveal', () => {
  for (const i of SLIDE_INDICES) {
    test(`slide ${i + 1} renders as the active, on-screen slide`, async ({ page }) => {
      await page.goto('/examples/sample-deck/index.html');
      await page.waitForSelector('.reveal.ready', { timeout: 10000 });

      await page.evaluate((n) => { location.hash = `#/${n}`; }, i);
      await page.waitForTimeout(300);

      // Exactly one active slide.
      await expect(page.locator('.reveal .slides > section.present')).toHaveCount(1);

      const probe = await page.evaluate(() => {
        const present = document.querySelector('.reveal .slides > section.present')!;
        const vh = window.innerHeight;
        const b = present.getBoundingClientRect();
        const cs = getComputedStyle(present);
        return {
          position: cs.position,
          display: cs.display,
          top: Math.round(b.top),
          bottom: Math.round(b.bottom),
          height: Math.round(b.height),
          vh,
        };
      });

      // reveal must own positioning (absolute), not the deck-stage-era relative —
      // a relative slide falls into normal flow and stacks off-screen.
      expect(probe.position).toBe('absolute');
      // Our flex layout is restored on the active slide (chrome/body column).
      expect(probe.display).toBe('flex');
      // The active slide fills the canvas and is on-screen, not pushed below the fold.
      expect(probe.height).toBeGreaterThan(probe.vh * 0.5);
      expect(probe.top).toBeLessThan(probe.vh);
      expect(probe.bottom).toBeGreaterThan(0);
    });
  }
});
