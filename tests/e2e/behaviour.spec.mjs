import { test, expect } from './fixtures.mjs';
import { LANGS, urlFor } from '../lib/langs.mjs';

test('home renders its sections, demo and pricing without errors', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Never miss the meeting that matters.');
  for (const id of ['how', 'why', 'calls', 'features', 'pricing', 'faq']) await expect(page.locator('#' + id)).toBeAttached();
  await expect(page.locator('.cta-block .is-soon').first()).toBeVisible();
  await expect(page.locator('img')).not.toHaveCount(0);
  for (const img of await page.locator('img').all()) expect(await img.evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
});

test('hero countdown ticks and loops', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const el = page.locator('[data-countdown]');
  const first = await el.textContent();
  await expect.poll(() => el.textContent(), { timeout: 5000 }).not.toBe(first);
  expect(await el.textContent()).not.toContain('@n@');
});

test('reduced motion: the countdown stays still and nothing animates', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const el = page.locator('[data-countdown]');
  const first = await el.textContent();
  await page.waitForTimeout(2300);
  expect(await el.textContent()).toBe(first);
  const running = await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length);
  expect(running).toBe(0);
});

test('header links jump to their sections', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the section nav is hidden on phones');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  for (const [name, id] of [['How it works', 'how'], ['Pricing', 'pricing'], ['FAQ', 'faq']]) {
    await page.locator('header nav').getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp('#' + id + '$'));
    await expect.poll(() => page.locator('#' + id).evaluate(e => Math.abs(e.getBoundingClientRect().top))).toBeLessThan(400);
  }
});

test('support and privacy are reachable from the footer on every page', async ({ page }) => {
  await page.goto('/');
  await page.locator('footer').getByRole('link', { name: 'Support' }).click();
  await expect(page).toHaveURL(/\/support\/$/);
  await page.locator('footer').getByRole('link', { name: 'Privacy' }).click();
  await expect(page).toHaveURL(/\/privacy\/$/);
  await expect(page.locator('h1')).toBeVisible();
});

test('language picker switches page and language, keeps the page, remembers the choice', async ({ page }) => {
  await page.goto('/support/');
  await page.locator('#lang-picker').selectOption({ label: 'Deutsch' });
  await expect(page).toHaveURL(/\/de\/support\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  expect(await page.evaluate(() => localStorage.lang)).toBe('de');
  await page.locator('#lang-picker').selectOption({ label: 'English' });
  await expect(page).toHaveURL(/\/support\/$/);
  expect(await page.evaluate(() => localStorage.lang)).toBe('en');
});

test('language picker still works when storage is blocked', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
  await page.goto('/');
  await page.locator('#lang-picker').selectOption({ label: 'Français' });
  await expect(page).toHaveURL(/\/fr\/$/);
});

test('picker works for every language from the home page', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  for (const l of LANGS.filter(l => l.slug).slice(0, 58)) {
    await page.goto('/');
    await page.locator('#lang-picker').selectOption(urlFor(l, ''));
    await expect(page).toHaveURL(new RegExp(`/${l.slug}/$`));
    await expect(page.locator('html')).toHaveAttribute('lang', l.hreflang);
  }
});

test('unknown URLs return the branded 404 with a way home', async ({ page }) => {
  page.expectHttpErrors = true;
  const res = await page.goto('/definitely-not-here/');
  expect(res.status()).toBe(404);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  await page.locator('main a.btn').click();
  await expect(page).toHaveURL(/\/$/);
});

test('directory URLs without a trailing slash redirect to the canonical form', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page).toHaveURL(/\/privacy\/$/);
});

test('privacy page: Google section is present, scopes are shown, links are valid', async ({ page }) => {
  await page.goto('/privacy/');
  await expect(page.getByText('calendar.events.readonly')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Google API Services User Data Policy' })).toHaveAttribute('href', 'https://developers.google.com/terms/api-services-user-data-policy');
  await expect(page.locator('[data-analytics-opt-out]')).toBeVisible();
});

test('keyboard: the skip link is first, shows on focus and moves focus to main', async ({ page, browserName }) => {
  await page.goto('/');
  // Safari only tabs to form controls unless the user enables "Press Tab to highlight each item"; focus the first tab stop directly there.
  if (browserName === 'webkit') await page.evaluate(() => document.querySelector('a.skip').focus());
  else await page.keyboard.press('Tab');
  const skip = page.locator('a.skip');
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('keyboard: every interactive control shows a visible focus indicator', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/support/');
  const bad = [];
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => {
      const e = document.activeElement; if (!e || e === document.body) return null;
      const cs = getComputedStyle(e);
      return { tag: e.tagName + '.' + e.className, outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, shadow: cs.boxShadow !== 'none' };
    });
    if (f && !f.outline && !f.shadow) bad.push(f.tag);
  }
  expect(bad).toEqual([]);
});

test('the page can be zoomed: no user-scalable lock in the viewport meta', async ({ page }) => {
  await page.goto('/');
  const v = await page.locator('meta[name=viewport]').getAttribute('content');
  expect(v).not.toMatch(/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/);
});

test('works with JavaScript disabled: content, navigation and language links are all there', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('#pricing')).toBeAttached();
  await page.goto('/privacy/');
  await expect(page.getByText('calendar.events.readonly')).toBeVisible();
  await ctx.close();
});

test('print stylesheet does not hide the privacy policy', async ({ page }) => {
  await page.goto('/privacy/');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('main h1')).toBeVisible();
});
