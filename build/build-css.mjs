import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { transformSync } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const reveal = join(root, 'node_modules', 'reveal.js', 'dist');

// Strip @charset (illegal inside @layer) and any leading BOM.
const clean = (css) => css.replace(/^\uFEFF/, '').replace(/@charset[^;]*;\s*/g, '');
const read = (p) => clean(readFileSync(p, 'utf8'));

const revealCss = [read(join(reveal, 'reset.css')), read(join(reveal, 'reveal.css'))].join('\n');
const themeCss = ['tokens', 'components', 'layout', 'reveal-integration']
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

// Minify for dist: strips comments/whitespace and shortens values only — esbuild
// never renames class selectors or --custom-property names, so the override
// contract (a consumer's unlayered CSS wins; redeclare any token to retheme) is
// preserved. Source stays verbatim; only this output is minified.
// Guarded by test/e2e/override.spec.ts (overrides) + layout.spec.ts (geometry).
const minified = transformSync(bundle, { loader: 'css', minify: true }).code;

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
writeFileSync(join(dist, 'holistiqs-deck.css'), minified);
cpSync(join(root, 'fonts'), join(dist, 'fonts'), { recursive: true });
cpSync(join(root, 'assets'), join(dist, 'assets'), { recursive: true });
console.log(
  `built dist/holistiqs-deck.css (${bundle.length} → ${minified.length} B) + fonts + assets`,
);
