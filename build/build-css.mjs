import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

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

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
writeFileSync(join(dist, 'holistiqs-deck.css'), bundle);
cpSync(join(root, 'fonts'), join(dist, 'fonts'), { recursive: true });
cpSync(join(root, 'assets'), join(dist, 'assets'), { recursive: true });
console.log('built dist/holistiqs-deck.css + fonts + assets');
