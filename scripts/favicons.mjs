// Renders favicon PNGs, the touch icon and the social image from favicon.svg and scripts/og.html.
// Run: node scripts/favicons.mjs (needs playwright and Pillow's ICO step: python3 scripts/ico.py)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(root, 'favicon.svg'), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
async function shot(html, w, h, file, transparent) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(html);
  await page.screenshot({ path: join(root, file), omitBackground: transparent });
}
const tile = (s, rounded) => `<body style="margin:0;background:transparent"><div style="width:${s}px;height:${s}px">${svg.replace('<svg ', `<svg width="${s}" height="${s}" `)}</div></body>`;
for (const s of [48, 96, 192]) await shot(tile(s), s, s, `assets/img/favicon-${s}.png`, true);
// iOS rounds the touch icon itself: full-bleed opaque square.
const square = svg.replace('rx="14"', 'rx="0"');
await shot(`<body style="margin:0"><div style="width:180px;height:180px">${square.replace('<svg ', '<svg width="180" height="180" ')}</div></body>`, 180, 180, 'apple-touch-icon.png', false);
await page.setViewportSize({ width: 1200, height: 630 });
await page.goto('file://' + join(root, 'scripts/og.html'));
await page.screenshot({ path: join(root, 'assets/img/og.png') });
await browser.close();
