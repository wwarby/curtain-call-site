// The support form, with Turnstile and the Cloudflare Worker stubbed: no test ever sends a real message.
import { test, expect } from './fixtures.mjs';

const fill = async page => {
  await page.getByLabel(/^Your name|^Name/).fill('Ada Lovelace');
  await page.locator('input[name=email]').fill('ada@example.com');
  await page.locator('textarea[name=message]').fill('The alert did not show on my second display.');
};

test('submits fields, the Turnstile token and files to the worker, then confirms and resets', async ({ page }) => {
  await page.goto('/support/');
  await fill(page);
  await expect.poll(() => page.evaluate(() => !!window.__ts)).toBe(true);
  await page.locator('form#contact button[type=submit]').click();
  await expect(page.locator('.form-status')).toHaveText(/\S/);
  await expect.poll(() => page.apiCalls.length).toBe(1);
  const call = page.apiCalls[0];
  expect(call.url).toBe('https://curtaincall-api.wwarby.com/contact');
  expect(call.method).toBe('POST');
  for (const piece of ['name="name"', 'Ada Lovelace', 'ada@example.com', 'did not show', 'stub-token', 'cf-turnstile-response']) expect(call.body).toContain(piece);
  await expect(page.locator('input[name=email]')).toHaveValue('');
  await expect(page.locator('form#contact button[type=submit]')).toBeEnabled();
});

test('shows the failure message, re-enables the button and resets Turnstile when the worker errors', async ({ page }) => {
  page.expectHttpErrors = true; // the stubbed worker's 500 is logged by the browser
  page.apiResponse = { status: 500, body: '{"ok":false}' };
  await page.goto('/support/');
  await fill(page);
  await expect.poll(() => page.evaluate(() => !!window.__ts)).toBe(true);
  const failText = await page.locator('form#contact').getAttribute('data-fail');
  await page.locator('form#contact button[type=submit]').click();
  await expect(page.locator('.form-status')).toHaveText(failText);
  await expect(page.locator('form#contact button[type=submit]')).toBeEnabled();
  expect(await page.evaluate(() => window.__tsReset)).toBe(1);
  await expect(page.locator('input[name=email]')).toHaveValue('ada@example.com');
});

test('shows the failure message when the network is down', async ({ page }) => {
  page.expectHttpErrors = true;
  await page.route('https://curtaincall-api.wwarby.com/**', r => r.abort());
  await page.goto('/support/');
  await fill(page);
  await page.locator('form#contact button[type=submit]').click();
  await expect(page.locator('.form-status')).toHaveText(await page.locator('form#contact').getAttribute('data-fail'));
});

test('browser validation blocks an empty or malformed form from being sent', async ({ page }) => {
  await page.goto('/support/');
  await page.locator('form#contact button[type=submit]').click();
  await page.locator('input[name=email]').fill('not-an-email');
  await page.locator('form#contact button[type=submit]').click();
  await page.waitForTimeout(300);
  expect(page.apiCalls).toHaveLength(0);
  expect(await page.locator('form#contact').evaluate(f => f.checkValidity())).toBe(false);
});

test('the honeypot field is invisible and unreachable for people and screen readers', async ({ page }) => {
  await page.goto('/support/');
  const hp = page.locator('input.hp');
  await expect(hp).toHaveAttribute('tabindex', '-1');
  await expect(hp).toHaveAttribute('aria-hidden', 'true');
  const box = await hp.boundingBox();
  expect(!box || box.width < 2 || box.x < -100 || box.y < -100 || (await hp.evaluate(e => getComputedStyle(e).opacity)) === '0').toBe(true);
});

test('field limits match the worker (name 100, email 200, message 5000) and every field has a label', async ({ page }) => {
  await page.goto('/support/');
  await expect(page.locator('input[name=name]')).toHaveAttribute('maxlength', '100');
  await expect(page.locator('input[name=email]')).toHaveAttribute('maxlength', '200');
  await expect(page.locator('textarea[name=message]')).toHaveAttribute('maxlength', '5000');
  for (const n of ['name', 'email', 'message', 'files']) expect(await page.locator(`[name=${n}]`).evaluate(e => e.labels.length)).toBe(1);
});

test('a double click sends one message only', async ({ page }) => {
  await page.goto('/support/');
  await fill(page);
  await expect.poll(() => page.evaluate(() => !!window.__ts)).toBe(true);
  await page.locator('form#contact button[type=submit]').dblclick();
  await expect(page.locator('input[name=email]')).toHaveValue('');
  expect(page.apiCalls).toHaveLength(1);
});

test('Turnstile loads only on the support page', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(() => !!window.turnstile)).toBe(false);
  await page.goto('/support/');
  await expect.poll(() => page.evaluate(() => !!window.turnstile)).toBe(true);
});

test('the form works in an RTL language', async ({ page }) => {
  await page.goto('/ar/support/');
  await fill2(page);
  await page.locator('form#contact button[type=submit]').click();
  await expect.poll(() => page.apiCalls.length).toBe(1);
});
async function fill2(page) {
  await page.locator('input[name=name]').fill('Ada');
  await page.locator('input[name=email]').fill('ada@example.com');
  await page.locator('textarea[name=message]').fill('مرحبا');
  await expect.poll(() => page.evaluate(() => !!window.__ts)).toBe(true);
}
