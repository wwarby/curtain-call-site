// Core Web Vitals guards (lab measurements in Chromium) plus structural rules that keep the site fast.
// Budgets are deliberately generous so the suite is not flaky on a slow machine; a real regression still trips them.
import { test, expect } from './fixtures.mjs';

test.skip(({ browserName }) => browserName !== 'chromium', 'Web Vitals observers are Chromium-only');

async function vitals(page, url, { scroll = true } = {}) {
  await page.addInitScript(() => {
    window.__v = { cls: 0, lcp: 0, lcpEl: '', longTasks: 0, shifts: [] };
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__v.cls += e.value; window.__v.shifts.push({ v: e.value, nodes: (e.sources || []).map(s => s.node && (s.node.className || s.node.nodeName)) }); } }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver(l => { const e = l.getEntries().at(-1); window.__v.lcp = e.startTime; window.__v.lcpEl = e.element ? (e.element.className || e.element.nodeName) : ''; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(l => { window.__v.longTasks += l.getEntries().length; }).observe({ type: 'longtask', buffered: true });
  });
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  if (scroll) { for (let y = 0; y < 8000; y += 700) { await page.mouse.wheel(0, 700); await page.waitForTimeout(40); } }
  await page.waitForTimeout(500);
  return page.evaluate(() => window.__v);
}

for (const [name, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
  for (const url of ['/', '/support/', '/privacy/', '/ja/', '/ar/', '/de/privacy/']) {
    test(`CLS is ~0 and LCP is quick: ${url} on ${name}`, async ({ page }) => {
      await page.setViewportSize(vp);
      const v = await vitals(page, url);
      expect(v.cls, `layout shifts: ${JSON.stringify(v.shifts)}`).toBeLessThan(0.02);
      expect(v.lcp, `LCP element ${v.lcpEl}`).toBeLessThan(2000);
      expect(v.longTasks, 'long main-thread tasks').toBeLessThanOrEqual(2);
    });
  }
}

test('CLS stays ~0 on a throttled network where the web fonts arrive late', async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 300, downloadThroughput: 200 * 1024, uploadThroughput: 100 * 1024 });
  await page.setViewportSize({ width: 390, height: 844 });
  const v = await vitals(page, '/', { scroll: false });
  expect(v.cls, JSON.stringify(v.shifts)).toBeLessThan(0.05);
});

test('home page weight and request count', async ({ page, baseURL }) => {
  const reqs = [];
  page.on('response', async r => { if (r.url().startsWith(baseURL)) reqs.push({ u: new URL(r.url()).pathname, b: (await r.body().catch(() => Buffer.alloc(0))).length, t: r.request().resourceType() }); });
  await page.goto('/', { waitUntil: 'networkidle' });
  const total = reqs.reduce((a, r) => a + r.b, 0);
  expect(reqs.length, JSON.stringify(reqs.map(r => r.u))).toBeLessThanOrEqual(8);
  expect(total, 'uncompressed bytes on first load').toBeLessThan(230 * 1024);
  expect(reqs.filter(r => r.t === 'image').length).toBeLessThanOrEqual(2);
});

test('no render-blocking scripts; only the stylesheet blocks rendering; fonts are preloaded and swap', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('head script:not([defer]):not([async]):not([type="application/ld+json"])').count()).toBe(0);
  expect(await page.locator('head link[rel=stylesheet]').count()).toBe(1);
  expect(await page.locator('link[rel=preload][as=font][crossorigin]').count()).toBe(2);
  expect(await page.evaluate(async () => (await (await fetch('/assets/css/site.css')).text()).match(/font-display:swap/g).length)).toBe(2);
});

test('the hero is the LCP and is real text or HTML, not an image to download', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const v = await vitals(page, '/', { scroll: false });
  expect(v.lcpEl).not.toMatch(/IMG/);
});

test('interaction: the language picker responds quickly (INP proxy)', async ({ page }) => {
  await page.goto('/');
  const ms = await page.evaluate(() => new Promise(res => {
    const el = document.querySelector('#lang-picker'); const t0 = performance.now();
    el.addEventListener('focus', () => requestAnimationFrame(() => res(performance.now() - t0)), { once: true }); el.focus();
  }));
  expect(ms).toBeLessThan(100);
});

test('JavaScript budget: the page executes under 10 KB of its own script and no framework', async ({ page }) => {
  await page.goto('/');
  const kb = await page.evaluate(async () => (await (await fetch('/assets/js/site.js')).text()).length / 1024);
  expect(kb).toBeLessThan(10);
});
