// Layout never breaks: no horizontal scroll, nothing clipped off-screen, at every width, in every language.
import { test, expect, WIDTHS } from './fixtures.mjs';
import { LANGS, SAMPLE, urlFor } from '../lib/langs.mjs';

async function overflow(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const rtl = document.dir === 'rtl';
    const bad = [];
    for (const el of document.body.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('.sr,[aria-hidden=true],svg,.glow,.screen,.win,.pop,.callwin')) continue;
      if (el.matches('.sr, .skip, .hp')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > vw + 1 || r.left < -1) bad.push(`${el.tagName.toLowerCase()}.${el.className} [${Math.round(r.left)},${Math.round(r.right)}] vw=${vw} ${(el.textContent || '').trim().slice(0, 30)}`);
    }
    return { scrollW: document.documentElement.scrollWidth, vw, bad: bad.slice(0, 5), rtl };
  });
}

for (const kind of ['', 'support/', 'privacy/']) {
  for (const w of WIDTHS) {
    test(`no horizontal overflow at ${w}px: ${kind || 'home'}, sample languages`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      for (const l of SAMPLE) {
        await page.goto(urlFor(l, kind));
        await page.evaluate(() => document.fonts.ready);
        const o = await overflow(page);
        expect(o.scrollW, `${l.code} ${kind} scrollWidth`).toBeLessThanOrEqual(o.vw);
        expect(o.bad, `${l.code} ${kind} elements outside the viewport`).toEqual([]);
      }
    });
  }
}

for (const l of LANGS) {
  test(`${l.code}: home, support and privacy fit a 360px phone`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    for (const kind of ['', 'support/', 'privacy/']) {
      await page.goto(urlFor(l, kind));
      const o = await overflow(page);
      expect(o.scrollW, `${l.code} ${kind}`).toBeLessThanOrEqual(o.vw);
      expect(o.bad, `${l.code} ${kind}`).toEqual([]);
    }
  });
}

test('every language: direction and language attributes are applied and the page is not blank', async ({ page }) => {
  for (const l of LANGS) {
    await page.goto(urlFor(l));
    await expect(page.locator('html')).toHaveAttribute('dir', l.dir);
    await expect(page.locator('html')).toHaveAttribute('lang', l.hreflang);
    expect((await page.locator('h1').innerText()).trim().length).toBeGreaterThan(2);
    expect(await page.evaluate(() => getComputedStyle(document.body).direction)).toBe(l.dir);
  }
});

test('the header nav hides on phones and shows on wide screens', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 800 });
  await page.goto('/');
  await expect(page.locator('header nav')).toBeHidden();
  await expect(page.locator('#lang-picker')).toBeVisible();
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(page.locator('header nav')).toBeVisible();
});

test('text is readable on a wide 2560px screen: content stays in a centred column', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1300 });
  await page.goto('/');
  const w = await page.locator('.hero .wrap').first().evaluate(e => e.getBoundingClientRect().width);
  expect(w).toBeLessThan(1600);
});

test('Norwegian is Norwegian (regression: YAML read `lang: no` as false and served English)', async ({ page }) => {
  await page.goto('/no/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'no');
  const en = await (await page.request.get('/')).text();
  const no = await (await page.request.get('/no/')).text();
  expect(no).not.toEqual(en);
  expect(await page.locator('h1').innerText()).not.toBe('Never miss the meeting that matters.');
});
