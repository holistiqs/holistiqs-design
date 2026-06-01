import { test, expect } from '@playwright/test';

// Regression guard for PDF / print export. Out of the box reveal's stock print
// stylesheet (gated on html:not(.print-pdf)) hijacks every print into a
// black-on-white handout: white page, black (invisible) headings, resized
// fonts. init() adds `print-pdf` to <html> to switch that off, and
// reveal-integration.css ships a same-layer @media print layout that renders
// the dark, 1920x1080, one-slide-per-page deck with selectable (vector) text.
// These checks assert the contract on the in-repo sample deck.

test.describe('PDF / print export', () => {
  test('init adds print-pdf to <html> (disables reveal document-mode print)', async ({ page }) => {
    await page.goto('/examples/sample-deck/index.html');
    await page.waitForSelector('.reveal.ready', { timeout: 10000 });
    const hasClass = await page.evaluate(() =>
      document.documentElement.classList.contains('print-pdf'),
    );
    expect(hasClass).toBe(true);
  });

  test('under print media every slide is a dark, flex, 1920x1080 page', async ({ page }) => {
    await page.goto('/examples/sample-deck/index.html');
    await page.waitForSelector('.reveal.ready', { timeout: 10000 });
    await page.emulateMedia({ media: 'print' });

    const m = await page.evaluate(() => {
      const slides = Array.from(
        document.querySelectorAll<HTMLElement>('.reveal .slides > section.slide'),
      );
      const body = getComputedStyle(document.body);
      // Probe a slide that is NOT the active one — these used to be display:none
      // in print, collapsing the deck to a single page.
      const inactive = slides.find((s) => !s.classList.contains('present')) ?? slides[0];
      const cs = getComputedStyle(inactive);
      return {
        count: slides.length,
        bodyBg: body.backgroundColor,
        display: cs.display,
        position: cs.position,
        opacity: cs.opacity,
        width: Math.round(inactive.offsetWidth),
        height: Math.round(inactive.offsetHeight),
        colorAdjust: cs.printColorAdjust || (cs as unknown as Record<string, string>)['print-color-adjust'],
      };
    });

    expect(m.count).toBeGreaterThan(1);
    expect(m.bodyBg).toBe('rgb(3, 6, 11)'); // --background = --hq-ink-950 #03060b
    expect(m.display).toBe('flex'); // vertical centring survives in print
    expect(m.position).toBe('relative'); // flattened into normal flow, not absolute/hidden
    // reveal makes non-current slides opacity:0 for transitions — if that leaks
    // into print, every page but the first is a blank (transparent) black canvas.
    expect(m.opacity).toBe('1');
    expect(m.width).toBe(1920);
    expect(m.height).toBe(1080);
    expect(m.colorAdjust).toBe('exact'); // dark surfaces print without the dialog checkbox
  });

  test('headings keep brand colour in print (not reveal black-on-white)', async ({ page }) => {
    await page.goto('/examples/sample-deck/index.html');
    await page.waitForSelector('.reveal.ready', { timeout: 10000 });
    await page.emulateMedia({ media: 'print' });

    const headColor = await page.evaluate(() => {
      const h = document.querySelector('.reveal .slides > section.slide .title, .reveal .slides > section.slide h1, .reveal .slides > section.slide h2');
      return h ? getComputedStyle(h).color : null;
    });
    // --foreground = --hq-ink-100 #d8d8d4, NOT reveal's #000.
    expect(headColor).toBe('rgb(216, 216, 212)');
  });

  test('PDF export is one page per slide (no trailing blank) at 1920x1080', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'page.pdf() is chromium-only');
    await page.goto('/examples/sample-deck/index.html');
    await page.waitForSelector('.reveal.ready', { timeout: 10000 });

    const slideCount = await page.evaluate(
      () => document.querySelectorAll('.reveal .slides > section.slide').length,
    );

    const buf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    const raw = buf.toString('latin1');

    // Page-tree /Count must equal the slide count — guards the off-by-one
    // trailing blank page that normal-flow pagination can spill.
    const counts = Array.from(raw.matchAll(/\/Count\s+(\d+)/g)).map((x) => Number(x[1]));
    const pageCount = counts.length ? Math.max(...counts) : 0;
    expect(pageCount).toBe(slideCount);

    // MediaBox 1440x810 pt == 1920x1080 px (PDF is 0.75 pt/px).
    expect(raw).toMatch(/\/MediaBox\s*\[\s*0\s+0\s+1440(\.\d+)?\s+810(\.\d+)?\s*\]/);

    // Vector text, not screenshots: a rasterised deck would be many MB.
    expect(buf.length).toBeLessThan(3_000_000);
  });
});
