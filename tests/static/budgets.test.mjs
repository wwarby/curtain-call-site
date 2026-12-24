// Weight budgets. A failure means a change made the site heavier: fix it or raise the budget on purpose.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { assertBuilt, SITE_DIR, allPages } from '../lib/site.mjs';

assertBuilt();
const size = f => fs.statSync(path.join(SITE_DIR, f)).size;
const gz = f => zlib.gzipSync(fs.readFileSync(path.join(SITE_DIR, f))).length;

test('CSS and JS stay small', () => {
  assert.ok(gz('assets/css/site.css') < 8 * 1024, `css gzip ${gz('assets/css/site.css')}`);
  assert.ok(gz('assets/js/site.js') < 3 * 1024, `js gzip ${gz('assets/js/site.js')}`);
});

test('fonts: two woff2 files under 60 KB each', () => {
  for (const f of ['fraunces', 'inter']) assert.ok(size(`assets/fonts/${f}.woff2`) < 60 * 1024, f);
});

test('every HTML page is under 60 KB gzipped (home pages under 40 KB)', () => {
  for (const p of allPages()) {
    const g = zlib.gzipSync(p.html).length;
    assert.ok(g < (p.kind === '' ? 40 : 60) * 1024, `${p.url} is ${g} bytes gzipped`);
  }
});

test('images used on pages are small; only the social card is large and never loaded by the page', () => {
  assert.ok(size('assets/img/icon-96.png') < 16 * 1024);
  const pages = allPages();
  assert.ok(pages.every(p => !p.html.includes('<img src="/assets/img/og.png"')));
});
