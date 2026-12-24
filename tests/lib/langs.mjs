import { enabledLanguages } from './site.mjs';
export const LANGS = enabledLanguages.map(l => ({ code: l.code, slug: l.slug, dir: l.dir, hreflang: l.hreflang }));
export const urlFor = (l, kind = '') => `${l.slug ? '/' + l.slug : ''}/${kind}`;
// A spread of scripts and text lengths for the heavier viewport matrix.
export const SAMPLE = ['en', 'de', 'fi', 'ar', 'he', 'ja', 'th', 'hi', 'ru', 'zh-Hans', 'ko', 'pt-BR'].map(c => LANGS.find(l => l.code === c));
