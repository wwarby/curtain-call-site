// Internal links, anchors and assets resolve; external links are safe.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { allPages, assertBuilt, fileFor, readPage, SITE_DIR, ORIGIN } from '../lib/site.mjs';

assertBuilt();
const pages = [...allPages(), { url: '/404.html', ...readPage('/404.html'), lang: { code: 'en' }, kind: '404' }];

test('every internal link, anchor and asset resolves', () => {
  const problems = [];
  const checked = new Map();
  for (const p of pages) {
    for (const el of p.root.querySelectorAll('[href],[src]')) {
      const raw = el.getAttribute('href') ?? el.getAttribute('src');
      if (!raw || /^(mailto:|tel:|data:|javascript:)/.test(raw)) continue;
      const u = new URL(raw, ORIGIN + p.url);
      if (u.origin !== ORIGIN) continue;
      const file = fileFor(u.pathname);
      if (!file) { problems.push(`${p.url}: ${raw} does not resolve`); continue; }
      if (u.hash.length > 1 && file.endsWith('.html')) {
        if (!checked.has(file)) checked.set(file, new Set([...fs.readFileSync(file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1])));
        if (!checked.get(file).has(decodeURIComponent(u.hash.slice(1)))) problems.push(`${p.url}: ${raw} has no matching id`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test('external links open safely and use https', () => {
  for (const p of pages) for (const a of p.root.querySelectorAll('a[href^="http"]')) {
    const href = a.getAttribute('href');
    assert.ok(href.startsWith('https://'), `${p.url}: ${href}`);
    if (a.getAttribute('target') === '_blank') assert.match(a.getAttribute('rel') ?? '', /noopener/, `${p.url}: ${href}`);
  }
});

test('the privacy page links the Google and Microsoft pages it relies on', () => {
  for (const p of pages.filter(x => x.kind === 'privacy/')) {
    const hrefs = p.root.querySelectorAll('a').map(a => a.getAttribute('href'));
    assert.ok(hrefs.includes('https://developers.google.com/terms/api-services-user-data-policy'), p.url);
    assert.ok(hrefs.some(h => h.startsWith('https://myaccount.google.com/permissions')), p.url);
  }
});

test('every page links the home page, support and privacy in its own language', () => {
  for (const p of pages.filter(x => x.kind !== '404')) {
    const prefix = p.lang.slug ? '/' + p.lang.slug : '';
    const hrefs = new Set(p.root.querySelectorAll('a').map(a => a.getAttribute('href')));
    for (const want of [`${prefix}/`, `${prefix}/support/`, `${prefix}/privacy/`]) assert.ok(hrefs.has(want), `${p.url} lacks ${want}`);
  }
});

test('the language picker offers every language and selects the current one', () => {
  for (const p of pages.filter(x => x.kind !== '404')) {
    const opts = p.root.querySelectorAll('#lang-picker option');
    assert.equal(opts.length, 58);
    assert.equal(opts.filter(o => o.hasAttribute('selected')).length, 1);
    assert.equal(opts.find(o => o.hasAttribute('selected')).getAttribute('value'), p.url);
  }
});

test('asset files referenced by CSS exist', () => {
  const css = fs.readFileSync(path.join(SITE_DIR, 'assets/css/site.css'), 'utf8');
  for (const m of css.matchAll(/url\(["']?(\/[^)"']+)["']?\)/g)) assert.ok(fileFor(m[1]), m[1]);
});
