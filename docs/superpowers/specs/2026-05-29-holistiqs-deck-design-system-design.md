# HolistiQs Deck — packaged reveal.js design-system module

**Status:** approved-pending-review · **Date:** 2026-05-29 · **Owner:** klaus.lehner@holistiqs.at

A packageable presentation module for the **HolistiQs Design System**, published publicly from
GitHub and consumed over a CDN. A slide deck repo links one CSS + one JS (plus one pinned icon
script), writes `<section class="slide …">` markup, and gets the full HolistiQs look and reveal.js
behaviour with **no local css/js/fonts/logos** of its own.

---

## 1. Goal

- Turn the HolistiQs design system (currently duplicated inline across 8 decks in
  `core-smartwork/workshop`) into a single versioned package.
- Make authoring a slide **almost pure class composition** — the shared stylesheet covers the vast
  majority of cases; local per-slide CSS becomes the rare exception, not the rule.
- Consuming repos pin **one** version and pull everything (css, js, fonts, logos, the reveal engine)
  from the CDN. A future "new slides" repo just points its agent at this package.
- Minimal first-party code here; lean on a mature engine (reveal.js) rather than maintaining a
  bespoke one.

## 2. Source of truth

The authoritative design handoff is the claude-design bundle for `o0oyyh5a5xYgJBYFlCMCbw`
(fetched as a 9.6 MB gzip via the design URL; it is **not** a web page — `tar -xzf` it). It is
extracted to `.design-source/` (gitignored; not shipped). Key files inside
`…/project/design_handoff_revealjs_deck/`:

- `README.md` — the reveal.js integration brief (engine config, CSS layering, the 22 archetypes).
- `README-brand.md` — full brand & voice guide (colors, type, motion, iconography, logo, copy).
- `colors_and_type.css`, `deck.css`, `layout.css` — **the design system**, to be lifted verbatim.
- `Sample Deck.html` — canonical 22-slide reference (every layout archetype, neutral content).
- `index.html` — living style guide (every token / component / layout class with live examples).
- `deck-stage.js`, `image-slot.js` — **preview harness only; do NOT port.** reveal.js replaces
  `deck-stage`; image slots become plain `<img>` / background images.

The same three CSS files also exist (as a prior version of the system) at
`core-smartwork/workshop/styles/` — useful for mining duplicated classes to extract (§7), but the
handoff bundle is the canonical token/component source.

## 3. Decisions (with rationale)

| # | Decision | Rationale |
|---|----------|-----------|
| D1 | **Engine = reveal.js 6.x** (compiled CSS as base; not its SCSS templates) | Handoff mandates it. Gives nav, fixed-canvas scaling, fragments, overview, `?print-pdf`, speaker notes — deleting the 1700-line in-house `deck-stage.js`. Consuming reveal's *compiled* CSS avoids coupling to reveal's private SCSS structure across upgrades. |
| D2 | **Fragments replace the hand-rolled step-reveal JS** | reveal's native `.fragment` mechanism covers phased reveals; the duplicated per-deck state machine is deleted, not ported. |
| D3 | **CSS authored as plain CSS + concatenated** into one `@layer`-wrapped bundle | Sources are already clean CSS; tokens are already custom properties; "lift verbatim" fidelity is easiest without a compiler. |
| D4 | **reveal.js JS is bundled into `holistiqs-deck.js`** (with Notes + Highlight plugins) | Consumer pins **one** version. Locks reveal-JS ↔ reveal-CSS (baked into our bundle) ↔ our-theme into a single tested unit, removing version-drift between engine JS and engine CSS. `init()` exposes the `Reveal` instance + accepts extra plugins/config as an escape hatch. |
| D5 | **lucide loaded as a separate pinned CDN `<script>`** | Deliberately different from reveal: lucide is a decoupled, stable icon provider with no coupling to our compiled CSS, so it need not ship as a unit. Keeps our bundle lean. |
| D6 | **Distribution = public npm + jsDelivr** | Publish `@holistiqs/deck` to public npmjs each release; serve via `cdn.jsdelivr.net/npm/@holistiqs/deck@<ver>/dist/…`. npm versions are immutable (cannot be republished), removing the tag-drift / stale-cache class of bug; consumers still use a CDN URL only (no `npm install`). |
| D7 | **Override-ability via CSS `@layer` + custom properties** | Reveal base in a lower layer, HolistiQs theme above; a consumer's own (unlayered) stylesheet always wins regardless of specificity, and any token can be overridden by redeclaring the custom property. |
| D8 | **TypeScript for all first-party JS**, built with esbuild to an **IIFE global** (`window.HolistiQsDeck`) | Global is the friendliest single-artifact surface for HTML decks (no `type="module"` needed). ESM output deferred until a real consumer needs it. |
| D9 | **CI mirrors svpro's *reusable* pieces only** | Reuse `PaulHatch/semantic-version@v6.0.2`, `workflow_dispatch`, pnpm 10 / Node 22, `softprops/action-gh-release@v2`, `fetch-depth: 0`. Drop svpro's Docker/GHCR steps (irrelevant here). |
| D10 | **`count-up` animation cut for v1** (YAGNI); **`page-number` reveal plugin kept** | A footer page number is near-universal and reveal has no built-in; a counter animation is decoration a deck can add later. |
| D11 | **GitHub Pages hosts the demo + style guide + docs** (not a CDN substitute) | Human/agent entry point; the CDN (jsDelivr-from-npm) is the only artifact-delivery path. |

## 4. Architecture

### 4.1 Engine
reveal.js initialised with brand defaults (from the handoff):
`width: 1920, height: 1080, margin: 0, minScale: 0.1, maxScale: 2.0, center: false,
transition: 'none', controls: true, progress: false, hash: true`.
`center: false` is required — slides position their own content. Slides are authored as
`<section class="slide …">` inside reveal's required `<div class="reveal"><div class="slides">`
wrapper. Per the handoff, `.slide` drops explicit `width/height` and lets reveal own sizing
(keeping `position: relative; overflow: hidden; display: flex; flex-direction: column`).

### 4.2 CSS layers, bundling, and override model
Three authored layers in `src/css/`, each beginning as the verbatim handoff file plus extracted
classes (§7):
1. `tokens.css` — `@font-face` (self-hosted Sora/Inter/Geist Mono woff2), `:root` custom properties
   (ink ladder, teal `#00c7c8`, orange `#fd7933`, semantic + chart tokens, type/space/radii/shadow/
   motion scales), base element styles. Components reference **semantic tokens, never raw palette**.
2. `components.css` — chrome, eyebrow/kicker, headings (`.display`/`.title`/`.section`), `.card`
   family, `.stat`, `.code`, `.window`, `.bar-row`, `.bul`, ambient backgrounds, plus the "rich
   base" helpers (`.callout`, `.stat-hero`, `.io-grid`, `.metric-row`, `.scorebar`, `.data-table`,
   `.split-grid`).
3. `layout.css` — slide skeleton classes (`.slide-body`, `.split` + ratio modifiers, `.cols-N`,
   `.stack`, openers, anchored-hero helpers) so authors avoid inline grid/flex.

**Build** concatenates, in order: reveal `reset.css` → reveal `reveal.css` → `tokens.css` →
`components.css` → `layout.css` → `dist/holistiqs-deck.css`. The reveal base is wrapped in
`@layer reveal` and our three layers in `@layer holistiqs`, declared `@layer reveal, holistiqs;`.
Font `url()`s stay **relative** so they resolve next to the CSS on the CDN (`dist/fonts/…`).

The single bundle is the **supported** public surface. The three source files remain in the repo
for authoring but are **not** advertised as an independently-versioned contract in v1.

### 4.3 TypeScript layer (`src/ts/`) — first-party code
- `index.ts` → defines `window.HolistiQsDeck.init(opts?)`: configures the bundled reveal with the
  §4.1 defaults (overridable via `opts.reveal`), registers bundled plugins (Notes, Highlight,
  page-number) and any `opts.plugins`, calls `lucide.createIcons()`, returns the `Reveal` instance.
- `page-number.ts` → tiny reveal plugin that writes the current/total page into
  `.chrome-bottom .pages` from `Reveal` state (reads reveal state; does not re-count DOM, so skipped
  slides/fragments are handled correctly).
- Built with esbuild, bundling `reveal.js` + `reveal.js/plugin/notes` + `reveal.js/plugin/highlight`
  → `dist/holistiqs-deck.js` (IIFE, global `HolistiQsDeck`).

### 4.4 Distribution
- `release.yml` publishes `@holistiqs/deck@<semver>` to public npmjs (`publishConfig.access: public`).
- Consumers reference `cdn.jsdelivr.net/npm/@holistiqs/deck@<major>/dist/holistiqs-deck.{css,js}`
  (floating major) or a pinned full version.
- The GitHub Release carries generated notes + a `dist` zip for provenance (not a consumption path).
- GitHub Pages (D11) serves the style guide, the sample-deck demo, and a docs page containing the
  exact copy-paste snippet and current CDN URLs.

### 4.5 CI/CD
- `ci.yml` (push / PR): `pnpm install --frozen-lockfile` → lint → typecheck → build →
  Playwright smoke + override tests (§10). `fetch-depth: 0` not required here.
- `release.yml` (`workflow_dispatch`): `fetch-depth: 0` → `PaulHatch/semantic-version@v6.0.2`
  (`MAJOR`/`MINOR` commit-message triggers) → write version into `package.json` → build →
  **idempotent** tag (skip/fail clearly if the tag already exists) → `npm publish` →
  `softprops/action-gh-release@v2` (`generate_release_notes`, attach zip) → **verify the published
  jsDelivr URL returns 200 + correct content-type** → deploy Pages last (so the docs never advertise
  a URL that isn't live yet).

## 5. Repository layout

```
holistiqs-design/
├─ package.json            # name @holistiqs/deck, publishConfig public, build/test scripts
├─ tsconfig.json
├─ eslint.config.mjs / .prettierrc     # adapted from svpro
├─ src/
│  ├─ css/{tokens,components,layout}.css
│  └─ ts/{index,page-number}.ts
├─ fonts/                  # Sora, Inter, Geist Mono (latin woff2)
├─ assets/                 # logo-color.png, favicons, portrait placeholder
├─ build/                  # css concat + @layer wrap + esbuild bundling
├─ examples/sample-deck/   # the canonical deck = starter template + Playwright fixture + Pages demo
├─ styleguide/             # ported index.html living style guide → Pages
├─ docs/                   # the Pages docs page (snippet + CDN URLs) + this spec
├─ dist/                   # build output (gitignored; produced in CI, published to npm)
├─ .design-source/         # extracted handoff bundle (gitignored, reference only)
└─ .github/workflows/{ci,release,pages}.yml
```

## 6. Public contracts

**Consumer HTML** (the only thing a slide repo writes — see snippet in §1 discussion): one css
`<link>`, one pinned lucide `<script>`, the `.reveal > .slides > section.slide` markup, one
`holistiqs-deck.js` `<script>`, `HolistiQsDeck.init()`.

**`HolistiQsDeck.init(opts?)`** — `opts.reveal` (merged over brand defaults), `opts.plugins`
(appended to bundled plugins), `opts.lucide` (default `true`). Returns the `Reveal` instance.

**CSS contract** — authors compose documented classes; `@layer holistiqs` + custom properties mean
a consumer stylesheet loaded anywhere, or a redeclared token, overrides cleanly. Min body text on a
1920×1080 slide is 24px; canvas is 1920×1080.

**Versioning (semver)** — MAJOR = removed/renamed class or token, changed `init` contract, or reveal
major bump that changes authored markup. MINOR = new classes/components/tokens, new opt-in `init`
options, compatible reveal minor. PATCH = fixes with no contract change. Driven by `MAJOR`/`MINOR`
commit-message markers (D9).

## 7. CSS extraction scope (from `core-smartwork/workshop/slides`)

Extract the **reusable** classes duplicated across the 8 decks into the shared layers: cover/hero
patterns, `chrome-*`, `eyebrow`/`kicker`, `step-fade`/reveal animations (re-expressed via reveal
fragments where possible), `card`/grid/timeline patterns, etc. **Genuinely content-specific
one-offs** (e.g. `schiene`, `ergebnis-col`, `frage-card`) stay in the deck unless they generalise.
Target: a ported deck needs **no** local `styles/` folder. Every extracted value must stay faithful
to the handoff tokens (§10 fidelity check).

## 8. Slide archetypes to support

All 22 from `Sample Deck.html`: cover/hero, title+stats, problem/3-up rule cards, text+card grid,
mental-model numbered cards, agenda, section-opener+window, outcomes+hero-stat, IN→OUT, migration
+code, data-model+steps, promise-vs-reality, procedure, principles, big-number result, comparison
bars, side-by-side viz, roadmap, closing/contact. The ported sample deck (`examples/sample-deck/`)
must render all 22 with zero per-slide CSS beyond documented one-off escape hatches.

## 9. Non-goals / deferred (YAGNI)

- No PPTX export (reveal's `?print-pdf` covers PDF). Possible future plugin.
- No `count-up` animation in v1 (D10).
- No ESM build, no independently-versioned per-layer CSS files in v1 (D3, D8).
- No CLI/generator; archetypes ship as the sample deck + style guide.
- No GitHub Packages registry (jsDelivr serves public npmjs, not GH Packages) (D6).

## 10. Acceptance criteria

1. A consuming deck using only the §1 snippet renders the full HolistiQs look with no local
   css/js/fonts/logos.
2. `examples/sample-deck/` reproduces all 22 archetypes pixel-faithfully vs. the handoff
   `Sample Deck.html`, with no per-slide CSS beyond documented one-offs.
3. Playwright **smoke**: deck boots under reveal, expected slide count present, page-number renders,
   no console errors.
4. Playwright **override**: a consumer stylesheet overriding (a) a token (`--hq-teal-500`) and
   (b) a component class visibly wins — proving the override contract.
5. **Token-fidelity** check: tokens in `tokens.css` match the handoff `colors_and_type.css` values.
6. `ci.yml` passes (lint, typecheck, build, tests). `release.yml` publishes to npm, the jsDelivr URL
   returns 200, the Release is created, and Pages deploys — in that order, idempotently.
7. `core-smartwork/workshop/slides/tag2-block3` can be re-pointed at the package and drop its local
   `styles/` folder (validation of the extraction goal).

## 11. Risks & mitigations (from peer review)

- **reveal upgrades break authored markup** → pin reveal; bundle it (D4) so CSS/JS move together;
  semver-gate engine majors; the sample deck is the regression fixture.
- **`@layer` does not beat reveal's inline styles** (scaling transform, slide `display`) → don't rely
  on layers for those; verify the `.slide` sizing interaction the handoff flags; cover with the
  override Playwright test.
- **Release non-idempotency / Pages-vs-CDN drift** → guard tag creation; verify CDN 200 before Pages
  deploy; deploy Pages last (§4.5).
- **Verbatim fidelity vs. extraction** → keep handoff values byte-faithful; token-fidelity test (§10).
- **CLAUDE.md said "npm"** → D6 reconciles it (npm-publish backend); CLAUDE.md to be rewritten at
  implementation time to match this spec.

## 12. Handoff "open decisions" — resolved

1. SCSS vs plain CSS → **plain CSS** (D3).
2. Page number manual vs auto → **auto plugin** (D10).
3. `.slide` sizing → **reveal owns it** (§4.1).
4. Snippet/generator ergonomics → **sample deck + style guide**, no generator (§9).
5. Distribution → **public npm + jsDelivr** (D6).
