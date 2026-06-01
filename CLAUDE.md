# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`@holistiqs/deck` — a packaged **reveal.js theme + init layer** that renders HolistiQs-branded
slides. Consumers (slide-deck repos) link **one CSS + one JS** from a CDN and write
`<section class="slide …">` markup; they ship **no** local css/js/fonts/logos. The design system
itself (tokens, components, layout) comes from a claude-design handoff and is lifted **verbatim**.

## Workflow — branches & PRs (IMPORTANT)

**Never commit or push directly to `main`.** All changes go through a feature branch and a
pull request, the same way the sibling `svpro` repo works:

1. Branch off `main`: `git checkout -b <type>/<short-desc>` (e.g. `fix/slide-box-sizing`).
2. Commit there, then `git push -u origin <branch>`.
3. Open a PR: `gh pr create --fill`. CI (lint / typecheck / build / unit + e2e) runs on the PR.
4. `main` is only ever updated by merging a green PR — no direct pushes, no force-pushes.

Release (npm publish) is a manual `workflow_dispatch` run from `main` *after* the PR merges.

## Commands

```bash
pnpm install                       # deps (reveal.js, esbuild, typescript, playwright…)
pnpm build                         # build:css then build:js → dist/ (run this, not the parts)
pnpm dev                           # static server → http://localhost:4173
pnpm typecheck                     # tsc --noEmit
pnpm lint                          # eslint
pnpm test:unit                     # node --test "test/unit/*.mjs"  (page-number + token fidelity)
pnpm test:e2e                      # playwright (boots a webServer via build/serve.mjs)
pnpm test                          # unit then e2e

# single tests
node --test test/unit/tokens.test.mjs
pnpm exec playwright test test/e2e/layout.spec.ts

# e2e needs a browser: Windows → `pnpm exec playwright install chromium`;
# CI/Linux → `pnpm exec playwright install --with-deps chromium`. Run `pnpm build` before e2e.
```

**Build gotcha:** `build:css` does `rmSync(dist)` before writing, which also deletes
`dist/holistiqs-deck.js`. Always run the full `pnpm build` (css → js). Running `build:css` alone
leaves a JS-less dist and the deck won't boot.

## Architecture

**Engine — reveal.js, bundled.** `src/ts/index.ts` exposes the global `HolistiQsDeck.init(opts?)`
which configures reveal with the brand defaults (`width:1920, height:1080, margin:0, center:false,
transition:'none', controls:true, progress:false, hash:true`), registers the bundled `RevealNotes`
plugin + our `page-number` plugin, and calls `lucide.createIcons()`. esbuild (`build/build-js.mjs`)
bundles reveal.js **into** `dist/holistiqs-deck.js` (IIFE, global `HolistiQsDeck`) so a consuming
deck pins **one** version. `init(opts)` accepts `{ reveal, plugins, lucide }` and returns the Reveal
instance. lucide is loaded by the consumer as a separate pinned CDN `<script>` (deliberately not
bundled — it's a decoupled icon provider).

**CSS — plain CSS, concatenated, layered.** `build/build-css.mjs` concatenates reveal's *compiled*
`reset.css` + `reveal.css` (wrapped in `@layer reveal`) with our four theme files (wrapped in
`@layer holistiqs`) into one `dist/holistiqs-deck.css`, declared `@layer reveal, holistiqs;`. Theme
order: `tokens.css` → `components.css` → `layout.css` → `reveal-integration.css`. Override model: a
consumer's own (unlayered) stylesheet beats everything, and any design token can be overridden by
redeclaring its CSS custom property. The e2e `override.spec.ts` guards this contract. The bundle is
**minified** via `esbuild.transformSync(…, { loader: 'css', minify: true })` before writing (strips
comments/whitespace, shortens values; esbuild never renames selectors or `--custom-property` names,
so the override contract and `@layer` order are preserved). **Source (`src/css/*`) stays verbatim** —
only the dist output is minified, so `tokens.test.mjs` (reads `src/css/tokens.css`) is unaffected.

**`src/css/{tokens,components,layout}.css` are lifted VERBATIM** from the design handoff
(`.design-source/…/design_handoff_revealjs_deck/`, which is gitignored — fetch it from the
claude-design URL as a gzip tarball if you need it again). Keep token values byte-faithful;
`test/unit/tokens.test.mjs` guards them against the authoritative hex values.

**`src/css/reveal-integration.css` — do not delete.** The verbatim `deck.css` styles `.slide` in the
pre-reveal "deck-stage" style (`position: relative; display: flex; width:1920px; height:1080px`).
Because `@layer holistiqs` outranks `@layer reveal`, those bare `.slide` rules override reveal's
`section { position:absolute; display:none/block }` — which silently breaks the deck: every slide
after the first falls into normal flow, off-screen and black. `reveal-integration.css` re-asserts
reveal's stacking/show-hide on `section.slide` and restores the flex column **only on `.present`**
(scoped to `@media screen` so `?print-pdf` still flattens each slide to its own page). It also
restores two things `deck.css` assumed from the removed `deck-stage`: `box-sizing: border-box` on
the slide (so the 1920×1080 canvas stays exact with `.pad` padding *inside* it, not content-box
which pushes padding outside and shifts every padded layout), and the `--slide-pad-x/y` variables
(declared on `<deck-stage>` in `deck.css`, undefined once it's gone → `.slide.pad` padding would
collapse to 0); and `text-align: left`, because reveal sets `text-align: center` on `.reveal .slides`
but the HolistiQs design is left-aligned (bare eyebrows/headings/paragraphs would otherwise centre).
If you ever re-lift the verbatim CSS, this file must stay. `test/e2e/layout.spec.ts` is the regression
guard (it asserts the active slide is an absolute, on-screen, 1920×1080 border-box canvas with
96/80 px padding and left-aligned content).

**PDF / print export** also lives in `reveal-integration.css` (an `@media print` block) plus one
line in `src/ts/index.ts`. reveal's stock print stylesheet turns *any* print into a black-on-white
handout (white page, black headings, resized fonts) — but **every** rule in it is gated on
`html:not(.print-pdf)`. So `init()` adds `print-pdf` to `<html>` (no screen effect; all reveal
`print-pdf` selectors are inside that one print block) which switches the whole hijack off, and the
`@media print` block then owns the page with no cascade-layer / `!important` fight against reveal. It
flattens reveal's scaled, transformed stage into a normal-flow column of dark 1920×1080 pages, one
per slide (`@page { size:1920px 1080px; margin:0 }`, `break-after:page`, `:last-of-type` no break to
avoid a trailing blank), restores the flex column in print (the screen rule is `@media screen` only),
and sets `print-color-adjust:exact` so the dark surfaces print without the dialog's "Background
graphics" checkbox. Plain `Ctrl+P → Save as PDF` thus yields the deck verbatim with selectable vector
text; reveal's native `?print-pdf` path still works (its `.pdf-page` wrapping makes the `> section.slide`
flatten rules inert, so the two paths coexist). `HolistiQsDeck.exportPDF()` opens the print dialog
programmatically. `test/e2e/print.spec.ts` is the regression guard.

**Authoring a slide:** `<section class="slide pad bg-mesh">…</section>` inside
`<div class="reveal"><div class="slides">`. Compose documented classes (see `README.md`). Leave
`<div class="pages"></div>` empty — the page-number plugin fills it on `ready`. Canonical examples:
`examples/sample-deck/index.html` (22 archetypes), `examples/components/index.html` (primitives
showcase, no local CSS), and `styleguide/index.html` — all also serve as e2e fixtures.

## Distribution & release

Published to **public npm** as `@holistiqs/deck` and consumed via **jsDelivr**
(`cdn.jsdelivr.net/npm/@holistiqs/deck@<ver>/dist/…`) — consumers only ever use a CDN URL. Release is
`.github/workflows/release.yml` (`workflow_dispatch`): `PaulHatch/semantic-version@v6` computes the
version from commit messages (`MAJOR`/`MINOR` markers; else patch), builds, runs all tests, publishes
to npm, tags + creates a GitHub Release, then verifies the jsDelivr URL is live. The release also
stamps `@VERSION` in the root `README.md` in place just before `npm publish` (so the npm page /
jsDelivr `README.md` show pinned CDN URLs) — this is **not** in `build:docs`, so `pnpm build` never
dirties the committed README. **Requires** a repo secret `NPM_TOKEN` and a public `@holistiqs` npm org
(owner setup). `ci.yml` runs lint/typecheck/build/unit/e2e on push+PR. No GitHub Pages: the manual is
the package README + bundled `manual.json`, served from the CDN, so a separate hosted docs site isn't
needed; preview the example decks locally with `pnpm dev`.

**Licensing.** The project is **MIT** (`LICENSE`, © HolistiQs GmbH). Because `dist/` redistributes
third parties — reveal.js (MIT, bundled into the JS + CSS) and the Sora / Inter / Geist Mono fonts
(SIL OFL 1.1, in `dist/fonts/`) — their notices are reproduced in `THIRD_PARTY_LICENSES.md`, which is
published with the package (`files` includes it; npm always ships `LICENSE`). lucide is not bundled
(consumers load it from its own CDN), so it carries no notice here. If you add or swap a bundled
dependency or font, update `THIRD_PARTY_LICENSES.md` to match.

## Authoring manual

The authoring vocabulary lives in `README.md` (root) — it is the package README, so npm renders it on
the package page and jsDelivr serves it at `cdn.jsdelivr.net/npm/@holistiqs/deck@<ver>/README.md`; the
machine-readable index is `manual.json` (root), stamped by `build:docs` into
`dist/manual.json`. Together they are the entry point for an agent building slides in a consuming repo.
`README.md` carries `@VERSION` placeholders (pinned at release, see above). `examples/components/index.html`
is the components showcase (every primitive, **no local CSS**); keep it and the manual in sync when
adding classes.

## Conventions

- Node 22, pnpm 10. First-party JS is TypeScript in `src/ts/`; build output is `dist/` (gitignored,
  produced in CI / published to npm — never commit it).
- Brand voice (for any real copy): German (Austrian) primary, English tech terms kept; sentence case
  headings; **no emoji, no exclamation marks, no layout gradients**; single teal accent (`#00c7c8`),
  orange (`#fd7933`) used sparingly. Full guide in the handoff `README-brand.md`.
