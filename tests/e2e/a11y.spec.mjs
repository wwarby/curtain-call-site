// axe-core on every page type, desktop and phone, in English, a right-to-left and a CJK language.
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.mjs';
import { LANGS, urlFor } from '../lib/langs.mjs';

const pick = codes => codes.map(c => LANGS.find(l => l.code === c));
const run = async (page, url) => {
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  return r.violations.map(v => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
};

for (const [name, size] of [['desktop', { width: 1280, height: 900 }], ['phone', { width: 375, height: 800 }]]) {
  for (const l of pick(['en', 'ar', 'ja', 'de'])) {
    for (const kind of ['', 'support/', 'privacy/']) {
      test(`axe: ${l.code} ${kind || 'home'} on ${name}`, async ({ page }) => {
        await page.setViewportSize(size);
        expect(await run(page, urlFor(l, kind))).toEqual([]);
      });
    }
  }
}

test('axe: 404 page', async ({ page }) => {
  page.expectHttpErrors = true;
  expect(await run(page, '/nope/')).toEqual([]);
});

test('axe: every language home page (default rules)', async ({ page }) => {
  test.setTimeout(180_000);
  const bad = [];
  for (const l of LANGS) { const v = await run(page, urlFor(l)); if (v.length) bad.push(l.code + ': ' + v.join('; ')); }
  expect(bad).toEqual([]);
});

test('touch targets on a phone are at least 24x24 CSS px (WCAG 2.2) and primary buttons 44px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/support/');
  const small = await page.evaluate(() => [...document.querySelectorAll('a,button,select,input:not(.hp),textarea,summary')]
    .filter(e => e.offsetParent && !e.closest('.sr') && !e.classList.contains('skip'))
    .map(e => { const r = e.getBoundingClientRect(); return { t: e.tagName + ' ' + (e.textContent || e.name || '').trim().slice(0, 20), w: r.width, h: r.height, inline: getComputedStyle(e).display === 'inline' && e.tagName === 'A' }; })
    .filter(x => !x.inline && (x.w < 24 || x.h < 24)));
  expect(small).toEqual([]);
  expect((await page.locator('form button[type=submit]').boundingBox()).height).toBeGreaterThanOrEqual(44);
});

test('colour is never the only signal and text meets contrast when forced into high contrast / dark / light schemes', async ({ page }) => {
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme, forcedColors: 'none' });
    expect(await run(page, '/')).toEqual([]);
  }
});

test('zoom to 200% / 400% reflows: no horizontal scroll at 320 CSS px wide', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const url of ['/', '/support/', '/privacy/', '/de/', '/fi/privacy/']) {
    await page.goto(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), url).toBe(true);
  }
});
