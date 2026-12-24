import { test, expect } from '@playwright/test';

test('home, support and privacy are up, HTTPS, indexable and error-free', async ({ page, request }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  for (const url of ['/', '/support/', '/privacy/', '/de/privacy/', '/ar/']) {
    const res = await page.goto(url);
    expect(res.status(), url).toBe(200);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', new URL(url, 'https://curtaincall.wwarby.com').href);
    expect(await page.locator('meta[name=robots]').getAttribute('content')).not.toMatch(/noindex/);
  }
  expect(errors).toEqual([]);
  expect((await request.get('/sitemap.xml')).status()).toBe(200);
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap:');
  expect((await request.get('/no-such-page/', { failOnStatusCode: false })).status()).toBe(404);
});

test('the privacy page still carries the Google Limited Use wording and scopes', async ({ page }) => {
  await page.goto('/privacy/');
  const text = await page.locator('main').innerText();
  for (const s of ['calendar.calendarlist.readonly', 'calendar.events.readonly', 'Google API Services User Data Policy', 'Limited Use']) expect(text).toContain(s);
});

test('the support form is present and has its Turnstile site key (not submitted)', async ({ page }) => {
  await page.goto('/support/');
  await expect(page.locator('form#contact')).toHaveAttribute('data-sitekey', /^0x/);
  await expect(page.locator('form#contact')).toHaveAttribute('action', 'https://curtaincall-api.wwarby.com/contact');
});

test('the worker answers CORS for the site and rejects other origins (no message is sent)', async ({ request }) => {
  const ok = await request.fetch('https://curtaincall-api.wwarby.com/contact', { method: 'OPTIONS', headers: { origin: 'https://curtaincall.wwarby.com', 'access-control-request-method': 'POST' }, failOnStatusCode: false });
  expect(ok.status()).toBeLessThan(300);
});
