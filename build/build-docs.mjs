import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// Ship the machine-readable manual index into dist (published to npm, served
// from jsDelivr), stamping @VERSION in the CDN URLs with the package version so
// the snippets pin to the release that contains them.
//
// The human/agent-readable manual is the package README.md at the repo root:
// npm renders it on the package page and jsDelivr serves it at
// `…/@<ver>/README.md`. It carries @VERSION placeholders too; release.yml
// stamps the root README in place just before `npm publish` so the published
// copy is pinned (kept out of `pnpm build` so local builds don't dirty README).
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
mkdirSync(dist, { recursive: true });

const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const stamp = (s) => s.replaceAll('@VERSION', `@${version}`);

const manual = JSON.parse(readFileSync(join(root, 'manual.json'), 'utf8'));
manual.version = version;
writeFileSync(join(dist, 'manual.json'), stamp(JSON.stringify(manual, null, 2)) + '\n');

console.log(`built dist/manual.json (version ${version})`);
