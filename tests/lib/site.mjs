// Shared helpers for tests that read the built site (_site/). Run `npm run build` first.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'node-html-parser';
import YAML from 'yaml';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const SITE_DIR = path.join(ROOT, '_site');
export const ORIGIN = 'https://curtaincall.wwarby.com';
export const PAGE_KINDS = ['', 'support/', 'privacy/'];

export const languages = YAML.parse(fs.readFileSync(path.join(ROOT, '_data/languages.yml'), 'utf8'));
export const enabledLanguages = languages.filter(l => l.enabled);
export const siteData = YAML.parse(fs.readFileSync(path.join(ROOT, '_data/site.yml'), 'utf8'));

export function assertBuilt() {
  if (!fs.existsSync(path.join(SITE_DIR, 'index.html'))) throw new Error('_site/ is missing: run `npm run build` first');
}

/** URL path of a page, e.g. ('de', 'privacy/') -> /de/privacy/ */
export const pagePath = (lang, kind) => `${lang.slug ? '/' + lang.slug : ''}/${kind}`;

/** The file a URL path is served from, mimicking GitHub Pages; null when it would 404. */
export function fileFor(urlPath) {
  const clean = decodeURIComponent(urlPath.split('#')[0].split('?')[0]);
  const rel = clean.replace(/^\//, '');
  const candidates = clean.endsWith('/') ? [path.join(rel, 'index.html')] : [rel, rel + '.html', path.join(rel, 'index.html')];
  for (const c of candidates) {
    const f = path.join(SITE_DIR, c);
    if (f.startsWith(SITE_DIR) && fs.existsSync(f) && fs.statSync(f).isFile()) return f;
  }
  return null;
}

const cache = new Map();
export function readPage(urlPath) {
  const f = fileFor(urlPath);
  if (!f) throw new Error(`no file for ${urlPath}`);
  if (!cache.has(f)) { const html = fs.readFileSync(f, 'utf8'); cache.set(f, { html, root: parse(html, { comment: false }) }); }
  return cache.get(f);
}

/** Every page that should be indexed: [{ lang, kind, url, ...page }] */
export function allPages() {
  return enabledLanguages.flatMap(lang => PAGE_KINDS.map(kind => {
    const url = pagePath(lang, kind);
    return { lang, kind, url, ...readPage(url) };
  }));
}

export const meta = (root, sel) => root.querySelector(sel)?.getAttribute('content');
