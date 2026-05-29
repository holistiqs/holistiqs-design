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

  // Box-model regression: deck.css sizes `.slide` as a fixed 1920x1080 canvas with
  // `.pad` padding read from --slide-pad-x/y. Two ways this broke once deck-stage was
  // dropped: (1) sections defaulted to content-box, pushing padding outside the canvas;
  // (2) the pad vars (declared on <deck-stage>) became undefined, collapsing padding to 0.
  // reveal-integration.css fixes both; this guards them on the in-repo sample deck.
  test('padded slide is an exact 1920x1080 border-box canvas with inset padding', async ({ page }) => {
    await page.goto('/examples/sample-deck/index.html');
    await page.waitForSelector('.reveal.ready', { timeout: 10000 });
    await page.evaluate(() => { location.hash = '#/1'; }); // slide 02 is `.slide pad`
    await page.waitForTimeout(300);

    const m = await page.evaluate(() => {
      const s = document.querySelector('.reveal .slides > section.present')!;
      const cs = getComputedStyle(s);
      const eb = s.querySelector('.eyebrow');
      const ebX = eb ? Math.round(eb.getBoundingClientRect().left - s.getBoundingClientRect().left) : -1;
      return {
        isPad: s.classList.contains('pad'),
        boxSizing: cs.boxSizing,
        offsetW: (s as HTMLElement).offsetWidth,
        offsetH: (s as HTMLElement).offsetHeight,
        padLeft: cs.paddingLeft,
        padTop: cs.paddingTop,
        textAlign: cs.textAlign,
        ebX,
        slideWidth: s.getBoundingClientRect().width,
      };
    });

    expect(m.isPad).toBe(true);
    expect(m.boxSizing).toBe('border-box'); // canvas stays exact, padding inset
    expect(m.offsetW).toBe(1920);
    expect(m.offsetH).toBe(1080);
    expect(m.padLeft).toBe('96px'); // --slide-pad-x re-homed off the removed deck-stage
    expect(m.padTop).toBe('80px'); // --slide-pad-y
    // Content is left-aligned, not centered by reveal's `.reveal .slides{text-align:center}`.
    expect(m.textAlign).toBe('left');
    // The eyebrow sits in the left padding zone, not pushed toward centre.
    expect(m.ebX).toBeGreaterThanOrEqual(0);
    expect(m.ebX).toBeLessThan(m.slideWidth * 0.25);
  });
});
