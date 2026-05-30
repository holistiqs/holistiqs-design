import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// Ship the manual into dist (so it is published to npm and served from jsDelivr),
// stamping @VERSION in the CDN URLs with the package version so the snippets pin
// to the release that contains them.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
mkdirSync(dist, { recursive: true });

const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const stamp = (s) => s.replaceAll('@VERSION', `@${version}`);

writeFileSync(join(dist, 'MANUAL.md'), stamp(readFileSync(join(root, 'MANUAL.md'), 'utf8')));

const manual = JSON.parse(readFileSync(join(root, 'manual.json'), 'utf8'));
manual.version = version;
writeFileSync(join(dist, 'manual.json'), stamp(JSON.stringify(manual, null, 2)) + '\n');

console.log(`built dist/MANUAL.md + dist/manual.json (version ${version})`);
