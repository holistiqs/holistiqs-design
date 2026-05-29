# @holistiqs/deck Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `@holistiqs/deck` — a CDN-distributable reveal.js theme + init layer that renders HolistiQs-branded slides from class-composed `<section class="slide">` markup with no local css/js/fonts in consuming decks.

**Architecture:** reveal.js (bundled into our JS) is the engine. The HolistiQs design system is three plain-CSS layers concatenated with reveal's compiled CSS into one `@layer`-wrapped `dist/holistiqs-deck.css`. A tiny TypeScript layer (`HolistiQsDeck.init()` + a page-number reveal plugin) is bundled with reveal by esbuild into `dist/holistiqs-deck.js` (IIFE global). Published to public npm each release; consumed via jsDelivr. GitHub Pages hosts a ported 22-slide sample deck + style guide + docs.

**Tech Stack:** Node 22, pnpm 10, TypeScript, esbuild, reveal.js 6.0.1, lucide (CDN), Playwright + node:test, GitHub Actions (`PaulHatch/semantic-version@v6`).

**Reference (gitignored, on disk):** `.design-source/holistiqs-design-system/project/design_handoff_revealjs_deck/` holds the canonical `colors_and_type.css`, `deck.css`, `layout.css`, `Sample Deck.html`, `index.html`, `fonts/`, `assets/`. The spec is `docs/superpowers/specs/2026-05-29-holistiqs-deck-design-system-design.md`.

---

## File Structure

```
package.json                       # @holistiqs/deck, scripts, deps, publishConfig
tsconfig.json                      # typecheck only (esbuild does the bundling)
eslint.config.mjs / .prettierrc    # lint/format (adapted from svpro)
.gitignore                         # node_modules, dist, .design-source, test-results
.npmrc                             # placeholder
src/css/tokens.css                 # = handoff colors_and_type.css (verbatim)
src/css/components.css             # = handoff deck.css (verbatim) + extracted classes
src/css/layout.css                 # = handoff layout.css (verbatim) + extracted classes
src/ts/index.ts                    # HolistiQsDeck.init()
src/ts/page-number.ts              # reveal plugin → fills .chrome-bottom .pages
src/ts/global.d.ts                 # ambient decls (lucide, reveal plugin esm)
fonts/{Sora,Inter,GeistMono}-latin.woff2
assets/{logo-color.png,favicon.ico,icon-192.png,apple-touch-icon.png,klaus-lehner.jpg}
build/build-css.mjs                # concat reveal css + 3 layers → dist, @layer-wrap, copy fonts/assets
build/build-js.mjs                 # esbuild bundle → dist/holistiqs-deck.js
build/serve.mjs                    # minimal static server for dev + Playwright
examples/sample-deck/index.html    # ported Sample Deck.html (reveal wrapper, built assets)
styleguide/index.html              # ported handoff index.html
docs/site-index.html               # Pages landing: snippet + current CDN URLs
test/unit/tokens.test.mjs          # token-fidelity guard (node:test)
test/e2e/smoke.spec.ts             # deck boots, 22 slides, page number, no console errors
test/e2e/override.spec.ts          # consumer token + class override wins
playwright.config.ts
.github/workflows/{ci,release,pages}.yml
```

---

## Phase 0 — Repository scaffold

### Task 1: package manifest, tsconfig, lint, gitignore

**Files:** Create `package.json`, `tsconfig.json`, `eslint.config.mjs`, `.prettierrc`, `.gitignore`, `.npmrc`.

- [ ] **Step 1: Write `.gitignore`**

```
node_modules/
dist/
.design-source/
test-results/
playwright-report/
*.tsbuildinfo
```

- [ ] **Step 2: Write `package.json`**

```json
{
  "name": "@holistiqs/deck",
  "version": "0.0.0",
  "description": "HolistiQs design-system presentation module on reveal.js (CSS + JS).",
  "license": "UNLICENSED",
  "type": "module",
  "packageManager": "pnpm@10.28.2",
  "engines": { "node": "22.x" },
  "files": ["dist"],
  "exports": {
    "./holistiqs-deck.css": "./dist/holistiqs-deck.css",
    "./holistiqs-deck.js": "./dist/holistiqs-deck.js",
    "./dist/*": "./dist/*"
  },
  "publishConfig": { "access": "public" },
  "scripts": {
    "build": "node build/build-css.mjs && node build/build-js.mjs",
    "build:css": "node build/build-css.mjs",
    "build:js": "node build/build-js.mjs",
    "dev": "node build/serve.mjs 4173 .",
    "typecheck": "tsc --noEmit",
    "lint": "eslint .",
    "test:unit": "node --test test/unit",
    "test:e2e": "playwright test",
    "test": "node --test test/unit && playwright test"
  },
  "devDependencies": {
    "@playwright/test": "1.60.0",
    "@types/node": "22.10.2",
    "esbuild": "0.25.0",
    "eslint": "9.18.0",
    "globals": "15.14.0",
    "prettier": "3.4.2",
    "reveal.js": "6.0.1",
    "typescript": "5.7.3",
    "typescript-eslint": "8.20.0"
  }
}
```

- [ ] **Step 3: Write `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2019",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2021", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": ["node"]
  },
  "include": ["src/ts", "build", "test"]
}
```

- [ ] **Step 4: Write `eslint.config.mjs`**

```js
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', '.design-source/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/ts/**/*.ts'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['build/**/*.mjs', 'test/**/*.mjs'],
    languageOptions: { globals: { ...globals.node } },
  },
);
```

Note: `js` comes from `@eslint/js`. Add `"@eslint/js": "9.18.0"` to devDependencies in Step 2 if not already resolved transitively — add it explicitly.

- [ ] **Step 5: Write `.prettierrc`**

```json
{ "singleQuote": true, "semi": true, "printWidth": 100, "trailingComma": "all" }
```

- [ ] **Step 6: Write `.npmrc`**

```
# Intentionally empty; placeholder for pnpm settings.
```

- [ ] **Step 7: Install and verify tooling resolves**

Run: `pnpm install`
Expected: completes; `node_modules/reveal.js/dist/reveal.css` and `reset.css` exist.
Run: `node -e "require('fs').accessSync('node_modules/reveal.js/dist/reveal.css')"`
Expected: no error (exit 0).

- [ ] **Step 8: Commit**

```bash
git add package.json tsconfig.json eslint.config.mjs .prettierrc .gitignore .npmrc pnpm-lock.yaml
git commit -m "chore: scaffold package, tooling, lint"
```

---

## Phase 1 — Design-system assets (verbatim lift)

### Task 2: copy fonts, assets, and the three CSS layers

**Files:** Create `fonts/*`, `assets/*`, `src/css/{tokens,components,layout}.css`.

- [ ] **Step 1: Copy fonts verbatim**

Run (PowerShell):
```powershell
$src = ".design-source/holistiqs-design-system/project/design_handoff_revealjs_deck"
New-Item -ItemType Directory -Force fonts, assets, src/css | Out-Null
Copy-Item "$src/fonts/*.woff2" fonts/
Copy-Item "$src/assets/*" assets/
```

- [ ] **Step 2: Copy the three CSS layers verbatim (no edits)**

```powershell
Copy-Item "$src/colors_and_type.css" src/css/tokens.css
Copy-Item "$src/deck.css"            src/css/components.css
Copy-Item "$src/layout.css"          src/css/layout.css
```

- [ ] **Step 3: Verify token values landed unchanged**

Run: `node -e "const c=require('fs').readFileSync('src/css/tokens.css','utf8'); for(const t of ['--hq-ink-950:        #03060b','--hq-teal-500:       #00c7c8','--hq-orange-500:     #fd7933']) if(!c.includes(t)) throw new Error('missing '+t); console.log('tokens ok')"`
Expected: prints `tokens ok`.

- [ ] **Step 4: Verify fonts referenced by `./fonts/` resolve in dist layout**

Confirm `src/css/tokens.css` contains `url("./fonts/Sora-latin.woff2")` (it does — verbatim). The build (Task 3) copies `fonts/` → `dist/fonts/`, so this relative path resolves next to `dist/holistiqs-deck.css`. No edit needed.

- [ ] **Step 5: Commit**

```bash
git add fonts assets src/css
git commit -m "feat: lift design-system fonts, assets, and CSS layers verbatim"
```

---

## Phase 2 — CSS build

### Task 3: CSS concat + `@layer` wrap + asset copy

**Files:** Create `build/build-css.mjs`.

- [ ] **Step 1: Write `build/build-css.mjs`**

```js
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const reveal = join(root, 'node_modules', 'reveal.js', 'dist');

// Strip @charset (illegal inside @layer) and any leading BOM.
const clean = (css) => css.replace(/^﻿/, '').replace(/@charset[^;]*;\s*/g, '');
const read = (p) => clean(readFileSync(p, 'utf8'));

const revealCss = [read(join(reveal, 'reset.css')), read(join(reveal, 'reveal.css'))].join('\n');
const themeCss = ['tokens', 'components', 'layout']
  .map((f) => read(join(root, 'src', 'css', `${f}.css`)))
  .join('\n');

const bundle = [
  '@layer reveal, holistiqs;',
  '@layer reveal {',
  revealCss,
  '}',
  '@layer holistiqs {',
  themeCss,
  '}',
  '',
].join('\n');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
writeFileSync(join(dist, 'holistiqs-deck.css'), bundle);
cpSync(join(root, 'fonts'), join(dist, 'fonts'), { recursive: true });
cpSync(join(root, 'assets'), join(dist, 'assets'), { recursive: true });
console.log('built dist/holistiqs-deck.css + fonts + assets');
```

- [ ] **Step 2: Run the CSS build**

Run: `pnpm build:css`
Expected: prints the success line; `dist/holistiqs-deck.css`, `dist/fonts/*.woff2`, `dist/assets/logo-color.png` exist.

- [ ] **Step 3: Verify the bundle structure**

Run: `node -e "const c=require('fs').readFileSync('dist/holistiqs-deck.css','utf8'); if(!c.startsWith('@layer reveal, holistiqs;')) throw 'no layer decl'; if(!c.includes('--hq-teal-500')) throw 'no tokens'; if(/@charset/.test(c)) throw 'charset leaked into layer'; if(!c.includes('.reveal')) throw 'no reveal css'; console.log('css bundle ok')"`
Expected: prints `css bundle ok`.

- [ ] **Step 4: Commit**

```bash
git add build/build-css.mjs
git commit -m "feat: CSS build — concat reveal + theme into @layer bundle"
```

---

## Phase 3 — TypeScript layer

### Task 4: ambient declarations

**Files:** Create `src/ts/global.d.ts`.

- [ ] **Step 1: Write `src/ts/global.d.ts`**

```ts
// reveal.js plugin ESM entry points ship without bundled types.
declare module 'reveal.js/plugin/notes/notes.esm.js' {
  const plugin: () => { id: string };
  export default plugin;
}

// lucide is loaded by the consumer as a pinned CDN <script>; it is a runtime global.
interface Window {
  lucide?: { createIcons: () => void };
  HolistiQsDeck: typeof import('./index.ts');
}
```

- [ ] **Step 2: Commit**

```bash
git add src/ts/global.d.ts
git commit -m "feat: ambient declarations for reveal plugin + lucide global"
```

### Task 5: page-number reveal plugin (TDD)

**Files:** Create `src/ts/page-number.ts`, `test/unit/page-number.test.mjs`.

The plugin fills every slide's `.chrome-bottom .pages` with `NN / TT` on `ready` (so both screen and `?print-pdf` are correct). It is pure-DOM given a minimal deck stub, so it is unit-testable without a browser via a DOM stub.

- [ ] **Step 1: Write the failing test `test/unit/page-number.test.mjs`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageNumberPlugin } from '../../src/ts/page-number.ts';

// Minimal DOM stub: 3 slides, each with a .pages node.
function makeSlide(pagesText = '') {
  const pages = { textContent: pagesText, matches: (s) => s === '.chrome-bottom .pages' };
  return {
    _pages: pages,
    querySelector: (sel) => (sel === '.chrome-bottom .pages' ? pages : null),
  };
}

test('fills NN / TT on ready, zero-padded, across all slides', () => {
  const slides = [makeSlide(), makeSlide(), makeSlide()];
  let readyCb;
  const deck = {
    getHorizontalSlides: () => slides,
    on: (evt, cb) => { if (evt === 'ready') readyCb = cb; },
  };
  const plugin = pageNumberPlugin();
  plugin.init(deck);
  readyCb();
  assert.equal(slides[0]._pages.textContent, '01 / 03');
  assert.equal(slides[2]._pages.textContent, '03 / 03');
});
```

> Note: the test imports a `.ts` file directly. Run it with the Node type-stripping flag in Step 2 (Node 22 supports `--experimental-strip-types`). If that flag is unavailable on the runner, the fallback is to point the import at the built file; keep the `.ts` import — CI uses Node 22.

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --experimental-strip-types --test test/unit/page-number.test.mjs`
Expected: FAIL — `Cannot find module '.../src/ts/page-number.ts'`.

- [ ] **Step 3: Implement `src/ts/page-number.ts`**

```ts
type SlideEl = { querySelector(sel: string): { textContent: string | null } | null };
type Deck = {
  getHorizontalSlides(): SlideEl[];
  on(event: 'ready', cb: () => void): void;
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

export function pageNumberPlugin() {
  return {
    id: 'holistiqs-page-number',
    init(deck: Deck) {
      const fill = () => {
        const slides = deck.getHorizontalSlides();
        const total = slides.length;
        slides.forEach((slide, i) => {
          const el = slide.querySelector('.chrome-bottom .pages');
          if (el) el.textContent = `${pad2(i + 1)} / ${pad2(total)}`;
        });
      };
      deck.on('ready', fill);
    },
  };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --experimental-strip-types --test test/unit/page-number.test.mjs`
Expected: PASS (1 test).

- [ ] **Step 5: Commit**

```bash
git add src/ts/page-number.ts test/unit/page-number.test.mjs
git commit -m "feat: page-number reveal plugin (auto-fills footer)"
```

### Task 6: init entrypoint + JS build

**Files:** Create `src/ts/index.ts`, `build/build-js.mjs`.

- [ ] **Step 1: Write `src/ts/index.ts`**

```ts
import Reveal from 'reveal.js';
import RevealNotes from 'reveal.js/plugin/notes/notes.esm.js';
import { pageNumberPlugin } from './page-number.ts';

export interface InitOptions {
  /** Merged over the HolistiQs reveal defaults. */
  reveal?: Record<string, unknown>;
  /** Extra reveal plugins appended after the bundled ones. */
  plugins?: unknown[];
  /** Call window.lucide.createIcons() after init (default true). */
  lucide?: boolean;
}

const DEFAULTS = {
  width: 1920,
  height: 1080,
  margin: 0,
  minScale: 0.1,
  maxScale: 2.0,
  center: false,
  transition: 'none',
  controls: true,
  progress: false,
  hash: true,
};

export function init(options: InitOptions = {}) {
  const deck = new Reveal({
    ...DEFAULTS,
    ...(options.reveal ?? {}),
    plugins: [RevealNotes, pageNumberPlugin(), ...(options.plugins ?? [])],
  });
  void deck.initialize().then(() => {
    if (options.lucide !== false && window.lucide) window.lucide.createIcons();
  });
  return deck;
}
```

- [ ] **Step 2: Write `build/build-js.mjs`**

```js
import { build } from 'esbuild';

await build({
  entryPoints: ['src/ts/index.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'HolistiQsDeck',
  outfile: 'dist/holistiqs-deck.js',
  minify: true,
  sourcemap: true,
  target: 'es2019',
  legalComments: 'none',
});
console.log('built dist/holistiqs-deck.js');
```

- [ ] **Step 3: Typecheck**

Run: `pnpm typecheck`
Expected: no errors.

- [ ] **Step 4: Run the JS build**

Run: `pnpm build:js`
Expected: prints success; `dist/holistiqs-deck.js` exists.

- [ ] **Step 5: Verify the global and that reveal is bundled in**

Run: `node -e "const c=require('fs').readFileSync('dist/holistiqs-deck.js','utf8'); if(c.length < 50000) throw 'bundle too small — reveal not bundled?'; if(!/HolistiQsDeck/.test(c)) throw 'no global'; console.log('js bundle ok', c.length, 'bytes')"`
Expected: prints `js bundle ok <N> bytes` with N in the hundreds of thousands.

- [ ] **Step 6: Commit**

```bash
git add src/ts/index.ts build/build-js.mjs
git commit -m "feat: HolistiQsDeck.init() + esbuild bundle (reveal embedded)"
```

---

## Phase 4 — Sample deck, style guide, dev server

### Task 7: minimal static server

**Files:** Create `build/serve.mjs`.

- [ ] **Step 1: Write `build/serve.mjs`**

```js
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';

const port = Number(process.argv[2] ?? 4173);
const rootDir = join(process.cwd(), process.argv[3] ?? '.');
const MIME = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.svg': 'image/svg+xml',
  '.map': 'application/json',
};

createServer(async (req, res) => {
  try {
    let p = decodeURIComponent((req.url ?? '/').split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const file = join(rootDir, normalize(p));
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  }
}).listen(port, () => console.log(`serving ${rootDir} on http://localhost:${port}`));
```

- [ ] **Step 2: Smoke-check the server**

Run (background it, then curl): `pnpm dev` in one shell; in another: `curl -s -o NUL -w "%{http_code}" http://localhost:4173/dist/holistiqs-deck.css`
Expected: `200`. Stop the server afterward.

- [ ] **Step 3: Commit**

```bash
git add build/serve.mjs
git commit -m "feat: minimal static dev server"
```

### Task 8: port the 22-slide sample deck to reveal

**Files:** Create `examples/sample-deck/index.html`. Source to port: `.design-source/holistiqs-design-system/project/design_handoff_revealjs_deck/Sample Deck.html`.

This is a mechanical port. Apply exactly these transforms to the source body; **do not** restyle or re-author slide content.

- [ ] **Step 1: Create the `<head>`**

```html
<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>HolistiQs — Sample Deck</title>
<link rel="icon" href="../../dist/assets/favicon.ico">
<link rel="stylesheet" href="../../dist/holistiqs-deck.css">
<script src="https://unpkg.com/lucide@0.469.0/dist/umd/lucide.min.js"></script>
</head>
<body>
<div class="reveal"><div class="slides">
```

- [ ] **Step 2: Copy every `<section class="slide …">…</section>` block** from `Sample Deck.html` (all 22) **verbatim** between the `<div class="slides">` open and close, with these three edits applied to each:
  1. Replace each `src="assets/...."` with `src="../../dist/assets/...."` (logo, images).
  2. Replace each hardcoded page-number `<div class="pages">NN / 22</div>` with `<div class="pages"></div>` (the plugin fills it).
  3. Remove the `data-screen-label` attribute is **optional** — keep it; reveal ignores it. (No edit required.)
  Do **not** keep the `<deck-stage>` wrapper or its `width/height` attributes.

- [ ] **Step 3: Close the wrapper and init**

```html
</div></div>
<script src="../../dist/holistiqs-deck.js"></script>
<script>HolistiQsDeck.init();</script>
</body>
</html>
```

- [ ] **Step 4: Manual visual check**

Run: `pnpm build && pnpm dev`, open `http://localhost:4173/examples/sample-deck/index.html`.
Expected: cover slide renders dark with teal accent and logo; arrow keys navigate; footer shows `01 / 22` … `22 / 22`; `Esc` shows the overview grid of 22 slides; no console errors. Stop the server.

- [ ] **Step 5: Commit**

```bash
git add examples/sample-deck/index.html
git commit -m "feat: ported 22-slide sample deck (reveal wrapper, built assets)"
```

### Task 9: port the living style guide

**Files:** Create `styleguide/index.html`. Source: `.design-source/.../design_handoff_revealjs_deck/index.html`.

- [ ] **Step 1: Port it** the same way as Task 8 if it uses `<deck-stage>`; otherwise (it is a scrolling style guide, not a deck) just rewrite its `<head>` stylesheet links to the single `../dist/holistiqs-deck.css`, rewrite `assets/` → `../dist/assets/`, drop `<script src="deck-stage.js">`/`image-slot.js`, and add the lucide CDN script + `<script>lucide.createIcons&&lucide.createIcons()</script>` at end of body. Keep all body markup verbatim.

- [ ] **Step 2: Visual check**

Run: `pnpm dev`, open `http://localhost:4173/styleguide/index.html`.
Expected: token/component/layout catalogue renders on the dark stage with correct fonts. Stop the server.

- [ ] **Step 3: Commit**

```bash
git add styleguide/index.html
git commit -m "feat: ported living style guide"
```

---

## Phase 5 — Tests

### Task 10: Playwright config

**Files:** Create `playwright.config.ts`.

- [ ] **Step 1: Write `playwright.config.ts`**

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command: 'node build/serve.mjs 4173 .',
    url: 'http://localhost:4173/dist/holistiqs-deck.css',
    reuseExistingServer: !process.env.CI,
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add playwright.config.ts
git commit -m "test: playwright config with static webServer"
```

### Task 11: smoke e2e (deck boots, 22 slides, page number)

**Files:** Create `test/e2e/smoke.spec.ts`.

- [ ] **Step 1: Write the test**

```ts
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
```

- [ ] **Step 2: Run it (expect PASS after build)**

Run: `pnpm build && pnpm exec playwright install --with-deps chromium && pnpm test:e2e test/e2e/smoke.spec.ts`
Expected: 1 passed. (`.reveal.ready` is the class reveal adds once initialised.)

- [ ] **Step 3: Commit**

```bash
git add test/e2e/smoke.spec.ts
git commit -m "test: smoke e2e — deck boots, 22 slides, page number"
```

### Task 12: override e2e (consumer overrides win)

**Files:** Create `test/e2e/override.spec.ts`, `test/e2e/fixtures/override.html`.

- [ ] **Step 1: Write the fixture `test/e2e/fixtures/override.html`**

A two-slide deck that loads the built CSS, then a consumer stylesheet AFTER it that overrides a token and a component color.

```html
<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<link rel="stylesheet" href="../../../dist/holistiqs-deck.css">
<style>
  /* consumer overrides — unlayered, must beat @layer holistiqs */
  :root { --hq-teal-500: rgb(1, 2, 3); }
  .eyebrow { color: rgb(9, 8, 7); }
</style>
</head><body>
<div class="reveal"><div class="slides">
  <section class="slide pad"><div class="slide-body">
    <div class="eyebrow" id="eb">Leistungen</div>
    <a id="lnk" href="#">link</a>
  </div></section>
  <section class="slide pad"><p>second</p></section>
</div></div>
<script src="../../../dist/holistiqs-deck.js"></script>
<script>HolistiQsDeck.init();</script>
</body></html>
```

- [ ] **Step 2: Write the test `test/e2e/override.spec.ts`**

```ts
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
```

- [ ] **Step 3: Run it**

Run: `pnpm test:e2e test/e2e/override.spec.ts`
Expected: 1 passed. If the token test fails, confirm `--primary` references `--hq-teal-500` in `tokens.css` and that links use `var(--primary)`; if the class test fails, the `@layer` wrap in `build-css.mjs` is the fix (an unlayered rule must beat a layered one).

- [ ] **Step 4: Commit**

```bash
git add test/e2e/override.spec.ts test/e2e/fixtures/override.html
git commit -m "test: override contract — consumer token + class win"
```

### Task 13: token-fidelity unit test

**Files:** Create `test/unit/tokens.test.mjs`.

- [ ] **Step 1: Write the test (authoritative values from the handoff README)**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../src/css/tokens.css', import.meta.url), 'utf8');

const EXPECTED = {
  '--hq-ink-950': '#03060b',
  '--hq-ink-900': '#070e16',
  '--hq-ink-600': '#18232d',
  '--hq-ink-300': '#8a9095',
  '--hq-ink-100': '#d8d8d4',
  '--hq-teal-500': '#00c7c8',
  '--hq-teal-400': '#75d1c6',
  '--hq-orange-500': '#fd7933',
  '--hq-orange-deep': '#f05100',
  '--hq-orange-amber': '#f99c00',
  '--hq-success': '#50b584',
  '--hq-info': '#4b65d9',
  '--hq-danger': '#e40014',
};

for (const [name, value] of Object.entries(EXPECTED)) {
  test(`token ${name} === ${value}`, () => {
    const re = new RegExp(`${name}:\\s*${value}\\b`, 'i');
    assert.ok(re.test(css), `expected ${name}: ${value} in tokens.css`);
  });
}
```

- [ ] **Step 2: Run it**

Run: `node --test test/unit/tokens.test.mjs`
Expected: all tests pass.

- [ ] **Step 3: Commit**

```bash
git add test/unit/tokens.test.mjs
git commit -m "test: token-fidelity guard against the handoff values"
```

---

## Phase 6 — Docs page (Pages landing)

### Task 14: docs landing with live CDN snippet

**Files:** Create `docs/site-index.html`.

- [ ] **Step 1: Write `docs/site-index.html`** — a dark, on-brand page (links the built CSS) documenting the consumer snippet and linking to the demo + style guide. Use placeholder `@1` in URLs.

```html
<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>@holistiqs/deck</title>
<link rel="stylesheet" href="../dist/holistiqs-deck.css">
<style>main{max-width:900px;margin:0 auto;padding:96px 24px}pre{white-space:pre-wrap}</style>
</head><body><main>
<span class="eyebrow">HolistiQs Design System</span>
<h2>@holistiqs/deck</h2>
<p class="lead">Branded reveal.js slides from class-composed markup. One CSS, one JS, no local styles.</p>
<h3 class="mt-l">Use it</h3>
<div class="code"><pre>&lt;link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@holistiqs/deck@1/dist/holistiqs-deck.css"&gt;
&lt;script src="https://unpkg.com/lucide@0.469.0/dist/umd/lucide.min.js"&gt;&lt;/script&gt;
&lt;div class="reveal"&gt;&lt;div class="slides"&gt;
  &lt;section class="slide pad bg-mesh"&gt; … &lt;/section&gt;
&lt;/div&gt;&lt;/div&gt;
&lt;script src="https://cdn.jsdelivr.net/npm/@holistiqs/deck@1/dist/holistiqs-deck.js"&gt;&lt;/script&gt;
&lt;script&gt;HolistiQsDeck.init();&lt;/script&gt;</pre></div>
<p class="mt-m"><a href="examples/sample-deck/index.html">Sample deck →</a> · <a href="styleguide/index.html">Style guide →</a></p>
</main></body></html>
```

- [ ] **Step 2: Commit**

```bash
git add docs/site-index.html
git commit -m "docs: Pages landing with consumer snippet"
```

---

## Phase 7 — CI/CD

### Task 15: CI workflow

**Files:** Create `.github/workflows/ci.yml`.

- [ ] **Step 1: Write `.github/workflows/ci.yml`**

```yaml
name: CI
on:
  push: { branches: [main] }
  pull_request:
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: '22', cache: 'pnpm' }
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
      - run: pnpm typecheck
      - run: pnpm build
      - run: node --test test/unit
      - run: pnpm exec playwright install --with-deps chromium
      - run: pnpm test:e2e
```

- [ ] **Step 2: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: lint, typecheck, build, unit + e2e tests"
```

### Task 16: Pages workflow

**Files:** Create `.github/workflows/pages.yml`.

- [ ] **Step 1: Write `.github/workflows/pages.yml`** — assembles `_site/` (built `dist/`, `examples/`, `styleguide/`, and the docs index as `_site/index.html`) and deploys to Pages on push to main.

```yaml
name: Pages
on:
  push: { branches: [main] }
  workflow_dispatch:
permissions: { contents: read, pages: write, id-token: write }
concurrency: { group: pages, cancel-in-progress: true }
jobs:
  deploy:
    environment: { name: github-pages, url: '${{ steps.deploy.outputs.page_url }}' }
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: '22', cache: 'pnpm' }
      - run: pnpm install --frozen-lockfile
      - run: pnpm build
      - name: Assemble site
        run: |
          mkdir -p _site
          cp -r dist examples styleguide _site/
          cp docs/site-index.html _site/index.html
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with: { path: _site }
      - id: deploy
        uses: actions/deploy-pages@v4
```

> Note: the example/styleguide HTML references `../../dist/...` and `../dist/...`; copying `dist`, `examples`, `styleguide` into `_site/` preserves those relative depths, so the links resolve on Pages.

- [ ] **Step 2: Commit**

```bash
git add .github/workflows/pages.yml
git commit -m "ci: GitHub Pages deploy (demo + style guide + docs)"
```

### Task 17: Release workflow (npm publish + jsDelivr verify)

**Files:** Create `.github/workflows/release.yml`. Requires repo secret `NPM_TOKEN` (npm automation token for the public `@holistiqs` org) — flag this to the owner.

- [ ] **Step 1: Write `.github/workflows/release.yml`**

```yaml
name: Release
on: { workflow_dispatch: }
permissions: { contents: write }
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }

      - name: Semantic version
        id: semver
        uses: PaulHatch/semantic-version@v6.0.2
        with:
          version_format: '${major}.${minor}.${patch}'
          major_pattern: '/(MAJOR)/'
          minor_pattern: '/(MINOR)/'

      - name: Fail if tag already exists (idempotency guard)
        run: |
          if git rev-parse "v${{ steps.semver.outputs.version }}" >/dev/null 2>&1; then
            echo "Tag v${{ steps.semver.outputs.version }} already exists — nothing to release."
            exit 1
          fi

      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: '22', cache: 'pnpm', registry-url: 'https://registry.npmjs.org' }

      - run: pnpm install --frozen-lockfile
      - name: Set version
        run: node -e "const v='${{ steps.semver.outputs.version }}';const p=require('./package.json');p.version=v;require('fs').writeFileSync('package.json',JSON.stringify(p,null,2)+'\n')"
      - run: pnpm lint && pnpm typecheck && pnpm build
      - run: node --test test/unit
      - run: pnpm exec playwright install --with-deps chromium
      - run: pnpm test:e2e

      - name: Publish to npm
        run: npm publish
        env: { NODE_AUTH_TOKEN: '${{ secrets.NPM_TOKEN }}' }

      - name: Tag + GitHub Release
        run: |
          git tag "v${{ steps.semver.outputs.version }}"
          git push origin "v${{ steps.semver.outputs.version }}"
      - uses: softprops/action-gh-release@v2
        with:
          tag_name: 'v${{ steps.semver.outputs.version }}'
          generate_release_notes: true

      - name: Verify jsDelivr serves the published version
        run: |
          V="${{ steps.semver.outputs.version }}"
          for i in $(seq 1 10); do
            code=$(curl -s -o /dev/null -w '%{http_code}' "https://cdn.jsdelivr.net/npm/@holistiqs/deck@${V}/dist/holistiqs-deck.css")
            if [ "$code" = "200" ]; then echo "jsDelivr 200"; exit 0; fi
            echo "attempt $i: $code — waiting"; sleep 15
          done
          echo "jsDelivr did not serve @${V} in time"; exit 1
```

> Pages redeploys automatically from the `main` push that carried the release commit (Task 16). The jsDelivr verification gates the release so the docs never advertise a version that 404s.

- [ ] **Step 2: Commit**

```bash
git add .github/workflows/release.yml
git commit -m "ci: release — semantic-version, npm publish, jsDelivr verify"
```

---

## Phase 8 — Extraction validation (core-smartwork)

This phase proves the extraction goal: a real existing deck drops its dependence on local styles. It mines reusable classes the sample deck didn't already cover and re-points one deck at the package.

### Task 18: extract still-missing reusable classes

**Files:** Modify `src/css/components.css`, `src/css/layout.css`.

- [ ] **Step 1: Inventory** the inline `<style>` of `core-smartwork/workshop/slides/tag2-block3/index.html`. List each class it defines. For each, decide: already covered by `components.css`/`layout.css` (skip), generic-and-reusable (extract), or content-specific one-off (leave in the deck).

- [ ] **Step 2: Append** only the generic-reusable classes to the bottom of the matching layer file, under a clearly commented section:

```css
/* ---- extracted from core-smartwork decks (generic patterns) ---- */
```
Keep token usage (`var(--…)`); do not introduce raw hex where a token exists.

- [ ] **Step 3: Rebuild + re-run tests**

Run: `pnpm build && node --test test/unit && pnpm test:e2e`
Expected: all pass (extraction must not regress the sample deck or override contract).

- [ ] **Step 4: Commit**

```bash
git add src/css/components.css src/css/layout.css
git commit -m "feat: extract reusable deck classes from core-smartwork into shared layers"
```

### Task 19: re-point tag2-block3 to the package (validation)

**Files:** Modify `C:\coding\github\holistiqs\core-smartwork\workshop\slides\tag2-block3\index.html` (and delete its dependence on `..\..\styles`).

- [ ] **Step 1:** In that deck's `<head>`, replace the local `<link>`/`<script>` to `../../styles/*` with the jsDelivr CDN snippet (css + lucide + deck js) per `docs/site-index.html`, wrap the slides in `<div class="reveal"><div class="slides">…</div></div>`, remove the `<deck-stage>` wrapper and the inline step-reveal `<script>`, convert step reveals to reveal `class="fragment"`, empty the `.pages` nodes, and delete any now-unused inline `<style>` rules that the shared layers now cover. Leave only genuine content-specific one-offs (if any).

- [ ] **Step 2: Visual check** the deck against its previous rendering (open before/after). Confirm it needs no `styles/` folder.

- [ ] **Step 3: Commit (in the core-smartwork repo)**

```bash
git -C C:/coding/github/holistiqs/core-smartwork add workshop/slides/tag2-block3/index.html
git -C C:/coding/github/holistiqs/core-smartwork commit -m "refactor(tag2-block3): consume @holistiqs/deck from CDN, drop local styles"
```

---

## Phase 9 — Project docs

### Task 20: rewrite CLAUDE.md to match the built system

**Files:** Modify `CLAUDE.md`.

- [ ] **Step 1:** Replace the greenfield placeholder with: the architecture (reveal.js bundled, 3 CSS layers → one `@layer` bundle, TS init), the real commands (`pnpm build`, `pnpm test`, `pnpm test:e2e -- <file>` for a single e2e spec, `node --test test/unit/<f>` for a single unit test, `pnpm dev`), the distribution model (public npm + jsDelivr; release is `workflow_dispatch` with `MAJOR`/`MINOR` commit markers), and the rule that `src/css/*` are lifted verbatim from `.design-source` (keep token values faithful; the token-fidelity test guards this). Keep it to what isn't obvious from the files.

- [ ] **Step 2: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: CLAUDE.md reflects the implemented package"
```

---

## Self-Review (completed during planning)

- **Spec coverage:** D1–D11 → Tasks 3/6 (engine bundled), 2/3 (CSS verbatim + concat + @layer), 5/6 (TS, page-number, count-up omitted per D10), 17 (npm+jsDelivr), 12 (override), 8 (sample deck), 11/13 (acceptance smoke + fidelity), 15–17 (CI mirroring svpro), 16 (Pages). §7 extraction → Tasks 18–19. §10 acceptance criteria 1–7 → Tasks 8,8,11,12,13,15–17,19. Non-goals (§9) respected (no count-up, no ESM, single CSS surface).
- **Refinement vs spec:** bundled reveal plugins reduced to **Notes only** (the design's code slides use the manual `.code` component, not highlight.js — Highlight omitted as YAGNI; addable via `init({plugins})`). Noted here to avoid spec/plan drift.
- **Placeholder scan:** none — every code/test/config step contains full content.
- **Type consistency:** `pageNumberPlugin()` used identically in Task 5 (definition) and Task 6 (import); `init(options)` / `InitOptions` consistent; CSS layer names `reveal`/`holistiqs` consistent across build (Task 3) and override test (Task 12).
```
