// Every page in every language: head metadata, structure and leftovers. Reads the built site.
import test from 'node:test';
import assert from 'node:assert/strict';
import { allPages, assertBuilt, enabledLanguages, languages, ORIGIN, meta, pagePath, readPage, fileFor, PAGE_KINDS } from '../lib/site.mjs';

assertBuilt();
const pages = allPages();

test('every enabled language has home, support and privacy pages (58 languages)', () => {
  assert.equal(languages.length, 58);
  assert.equal(enabledLanguages.length, 58);
  assert.equal(pages.length, 58 * 3);
  for (const l of enabledLanguages) for (const k of PAGE_KINDS) assert.ok(fileFor(pagePath(l, k)), `missing ${pagePath(l, k)}`);
});

test('language list is sane: unique codes, slugs and hreflang values, valid BCP 47 shapes', () => {
  for (const key of ['code', 'slug', 'hreflang']) {
    const v = languages.map(l => l[key]);
    assert.equal(new Set(v).size, v.length, `duplicate ${key}`);
  }
  for (const l of languages) {
    assert.match(l.hreflang, /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, l.code);
    assert.ok(['ltr', 'rtl'].includes(l.dir), l.code);
  }
  assert.deepEqual(languages.filter(l => l.dir === 'rtl').map(l => l.code).sort(), ['ar', 'fa', 'he', 'ur']);
});

for (const p of pages) {
  const id = `${p.lang.code} ${p.kind || 'home'}`;
  test(`head metadata: ${id}`, () => {
    const r = p.root;
    const html = r.querySelector('html');
    assert.equal(html.getAttribute('lang'), p.lang.hreflang);
    assert.equal(html.getAttribute('dir'), p.lang.dir);
    const title = r.querySelector('title')?.text.trim();
    assert.ok(title && title.length >= 10 && title.length <= 75, `title length ${title?.length}: ${title}`);
    const desc = meta(r, 'meta[name=description]');
    assert.ok(desc && desc.length >= 50 && desc.length <= 330, `description length ${desc?.length}`);
    assert.equal(meta(r, 'meta[name=viewport]'), 'width=device-width, initial-scale=1, viewport-fit=cover');
    assert.equal(r.querySelectorAll('title').length, 1);
    assert.equal(r.querySelector('meta[charset]')?.getAttribute('charset').toLowerCase(), 'utf-8');
    assert.equal(r.querySelector('link[rel=canonical]')?.getAttribute('href'), ORIGIN + p.url);
    assert.equal(meta(r, 'meta[property="og:url"]'), ORIGIN + p.url);
    assert.equal(meta(r, 'meta[property="og:title"]'), title);
    assert.equal(meta(r, 'meta[property="og:description"]'), desc);
    assert.equal(meta(r, 'meta[property="og:image"]'), ORIGIN + '/assets/img/og.png');
    assert.equal(meta(r, 'meta[name="twitter:card"]'), 'summary_large_image');
    assert.ok(!r.querySelector('meta[name=robots][content*=noindex]'), 'indexable page must not be noindex');
  });

  test(`hreflang alternates complete and self-consistent: ${id}`, () => {
    const alts = Object.fromEntries(p.root.querySelectorAll('link[rel=alternate][hreflang]').map(a => [a.getAttribute('hreflang'), a.getAttribute('href')]));
    for (const l of enabledLanguages) assert.equal(alts[l.hreflang], ORIGIN + pagePath(l, p.kind), `alternate for ${l.code}`);
    assert.equal(alts['x-default'], ORIGIN + '/' + p.kind);
    assert.equal(Object.keys(alts).length, enabledLanguages.length + 1);
    // Reciprocal: each alternate exists and points back at this page.
    for (const href of Object.values(alts)) {
      const other = readPage(href.replace(ORIGIN, ''));
      const back = other.root.querySelectorAll('link[rel=alternate][hreflang]').find(a => a.getAttribute('href') === ORIGIN + p.url);
      assert.ok(back, `${href} does not link back to ${p.url}`);
    }
  });

  test(`structure and leftovers: ${id}`, () => {
    const r = p.root;
    assert.equal(r.querySelectorAll('h1').length, 1, 'exactly one h1');
    assert.ok(r.querySelector('h1').text.trim().length >= 1);
    assert.equal(r.querySelectorAll('main').length, 1);
    assert.equal(r.querySelector('a.skip')?.getAttribute('href'), '#main');
    assert.ok(r.querySelector('main#main'));
    assert.ok(r.querySelector('header nav'));
    assert.ok(r.querySelector('footer'));
    const ids = r.querySelectorAll('[id]').map(e => e.getAttribute('id'));
    assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), [], 'duplicate ids');
    for (const img of r.querySelectorAll('img')) {
      assert.ok(img.hasAttribute('alt'), `img without alt: ${img.getAttribute('src')}`);
      assert.ok(img.getAttribute('width') && img.getAttribute('height'), `img without dimensions: ${img.getAttribute('src')}`);
    }
    const text = r.querySelector('body').querySelectorAll('*').filter(e => !['SCRIPT', 'STYLE', 'SVG'].includes(e.tagName) && e.childNodes.some(n => n.nodeType === 3)).map(e => e.childNodes.filter(n => n.nodeType === 3).map(n => n.text).join(' ')).join(' ');
    for (const bad of ['{{', '}}', '{%', '%}', '@n@', 'undefined', '[object', 'NaN', 'translation missing']) {
      assert.ok(!text.includes(bad), `leftover "${bad}"`);
    }
    // Headings never skip a level.
    let prev = 0;
    for (const h of r.querySelectorAll('h1,h2,h3,h4')) {
      const n = +h.tagName[1];
      assert.ok(prev === 0 || n <= prev + 1, `heading jumps h${prev} -> h${n}: ${h.text.trim().slice(0, 40)}`);
      prev = n;
    }
    assert.ok(r.querySelectorAll('script[src]').every(s => s.hasAttribute('defer') || s.hasAttribute('async')), 'no blocking scripts');
  });
}

test('home pages carry valid SoftwareApplication JSON-LD in the right language and the real price', () => {
  for (const p of pages.filter(x => x.kind === '')) {
    const blocks = p.root.querySelectorAll('script[type="application/ld+json"]');
    assert.ok(blocks.length >= 1, p.lang.code);
    const apps = blocks.map(b => JSON.parse(b.text)).filter(j => j['@type'] === 'SoftwareApplication');
    assert.equal(apps.length, 1, p.lang.code);
    const j = apps[0];
    assert.equal(j.inLanguage, p.lang.hreflang);
    assert.equal(j.url, ORIGIN + p.url);
    assert.equal(j.name, 'Curtain Call: Meeting Alerts');
    assert.equal(j.offers.price, '7.99', 'JSON-LD price must match the price shown on the page');
    assert.ok(j.description.length > 30);
  }
});

test('no http:// links or resources anywhere', () => {
  for (const p of pages) assert.ok(!/(?:href|src)="http:\/\//.test(p.html), `${p.url} has an insecure URL`);
});
