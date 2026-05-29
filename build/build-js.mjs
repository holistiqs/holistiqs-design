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
