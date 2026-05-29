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
