import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageNumberPlugin } from '../../src/ts/page-number.ts';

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
