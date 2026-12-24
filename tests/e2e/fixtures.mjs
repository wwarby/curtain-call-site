// Every test runs hermetically: the only network it may touch is the local server. Third parties are stubbed,
// and anything else is a failure, so a test can never send a real support email or real analytics.
import { test as base, expect } from '@playwright/test';

export const TURNSTILE_STUB = `window.turnstile={render(el,o){window.__ts={el,o};setTimeout(()=>o.callback('stub-token'),0);return 'w1'},reset(){window.__tsReset=(window.__tsReset||0)+1}};window.onTurnstile&&window.onTurnstile();`;

export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const problems = [];
    const apiCalls = [];
    page.apiCalls = apiCalls;
    page.apiResponse = { status: 200, body: '{"ok":true}' };
    page.on('pageerror', e => problems.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !(page.expectHttpErrors && /Failed to load resource|Cross-Origin Request Blocked/.test(m.text()))) problems.push('console.error: ' + m.text()); });
    // A fetch cut off by navigating away is reported as failed by WebKit and Firefox: not a site problem.
    page.on('requestfailed', r => { if (r.url().startsWith(baseURL) && !/cancel|abort/i.test(r.failure()?.errorText ?? '')) problems.push('request failed: ' + r.url()); });
    page.on('response', r => { if (r.url().startsWith(baseURL) && r.status() >= 400 && !page.expectHttpErrors) problems.push(`${r.status()}: ${r.url()}`); });
    await page.route(u => !u.href.startsWith(baseURL), async route => {
      const url = route.request().url();
      if (url.startsWith('https://challenges.cloudflare.com/turnstile/')) return route.fulfill({ contentType: 'text/javascript', body: TURNSTILE_STUB });
      if (url.startsWith('https://curtaincall-api.wwarby.com/')) {
        apiCalls.push({ url, method: route.request().method(), body: route.request().postData() ?? '' });
        return route.fulfill({ status: page.apiResponse.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: page.apiResponse.body });
      }
      if (url.startsWith('https://i.wwarby.com/')) return route.fulfill({ contentType: 'text/javascript', body: '' });
      problems.push('unexpected external request: ' + url);
      return route.abort();
    });
    await use(page);
    expect(problems, 'console errors, failed requests or unexpected external requests').toEqual([]);
  },
});
export { expect };

export const WIDTHS = [320, 360, 390, 430, 600, 768, 820, 1024, 1280, 1440, 1920, 2560];
