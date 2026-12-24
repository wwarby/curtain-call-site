// sitemap.xml, robots.txt, 404, CNAME and the files crawlers and browsers ask for by name.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { assertBuilt, enabledLanguages, ORIGIN, pagePath, PAGE_KINDS, readPage, SITE_DIR, fileFor } from '../lib/site.mjs';

assertBuilt();
const read = f => fs.readFileSync(path.join(SITE_DIR, f), 'utf8');

test('sitemap lists every page once, only canonical URLs, with all alternates', () => {
  const xml = read('sitemap.xml');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const want = enabledLanguages.flatMap(l => PAGE_KINDS.map(k => ORIGIN + pagePath(l, k)));
  assert.deepEqual([...locs].sort(), [...want].sort());
  assert.equal(new Set(locs).size, locs.length);
  assert.ok(!xml.includes('404'));
  const alternates = (xml.match(/hreflang=/g) ?? []).length;
  assert.equal(alternates, want.length * (enabledLanguages.length + 1));
  for (const l of locs) assert.ok(fileFor(new URL(l).pathname), l);
});

test('sitemap does not claim a modification date it cannot know', () => {
  assert.ok(!/<lastmod>/.test(read('sitemap.xml')), 'a build-time lastmod on every URL teaches Google to ignore lastmod');
});

test('robots.txt allows everything and points at the sitemap', () => {
  const txt = read('robots.txt');
  assert.match(txt, /^User-agent: \*$/m);
  assert.match(txt, /^Allow: \/$/m);
  assert.doesNotMatch(txt, /^Disallow: *\S/m);
  assert.match(txt, new RegExp(`^Sitemap: ${ORIGIN}/sitemap.xml$`, 'm'));
});

test('404 page is noindex, has no canonical, and still loads the site chrome', () => {
  const { root } = readPage('/404.html');
  assert.match(root.querySelector('meta[name=robots]').getAttribute('content'), /noindex/);
  assert.equal(root.querySelector('link[rel=canonical]'), null);
  assert.equal(root.querySelectorAll('h1').length, 1);
  assert.ok(root.querySelector('a[href="/"]'));
});

test('CNAME and icons are in place', () => {
  assert.equal(read('CNAME').trim(), 'curtaincall.wwarby.com');
  for (const f of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'assets/img/og.png', 'assets/img/favicon-192.png']) assert.ok(fileFor('/' + f), f);
});

test('the Open Graph image is 1200x630', () => {
  const b = fs.readFileSync(path.join(SITE_DIR, 'assets/img/og.png'));
  assert.equal(b.toString('ascii', 1, 4), 'PNG');
  assert.equal(b.readUInt32BE(16), 1200);
  assert.equal(b.readUInt32BE(20), 630);
});

test('store links stay off until launch, and the "coming soon" button is not a link', () => {
  const { root } = readPage('/');
  assert.ok(!root.querySelector('a[href*="apps.apple.com"]'));
  assert.ok(root.querySelector('.cta-block .is-soon'));
});

test('dev files are not published', () => {
  for (const f of ['package.json', 'package-lock.json', 'tests', 'playwright.config.mjs', 'scripts', 'contact-worker', 'README.md', 'node_modules']) assert.ok(!fs.existsSync(path.join(SITE_DIR, f)), `${f} leaked into _site`);
});
