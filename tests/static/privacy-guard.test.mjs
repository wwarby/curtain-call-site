// Google is reviewing the sign-in, so the wording of the privacy policy's Google paragraphs must never change by accident.
// This pins a hash of every paragraph or list item that mentions Google, in all 58 languages. A deliberate edit
// (with William's say-so) is recorded with `npm run privacy:update`, which rewrites the snapshot for review in the diff.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { allPages, assertBuilt, ROOT } from '../lib/site.mjs';

assertBuilt();
const SNAP = path.join(ROOT, 'tests/static/privacy-guard.snapshot.json');
const sha = s => crypto.createHash('sha256').update(s.replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 16);

function googleBlocks(root) {
  const main = root.querySelector('main');
  return main.querySelectorAll('p,li').filter(e => /google/i.test(e.outerHTML)).map(e => sha(e.outerHTML));
}

const current = Object.fromEntries(allPages().filter(p => p.kind === 'privacy/').map(p => [p.lang.code, googleBlocks(p.root)]));

if (process.env.UPDATE_PRIVACY_GUARD) {
  test('rewrite the privacy guard snapshot', () => { fs.writeFileSync(SNAP, JSON.stringify(current, null, 1) + '\n'); });
} else {
  const snap = JSON.parse(fs.readFileSync(SNAP, 'utf8'));
  test('privacy pages exist for exactly the snapshotted languages', () => {
    assert.deepEqual(Object.keys(current).sort(), Object.keys(snap).sort());
  });
  for (const [code, hashes] of Object.entries(current)) {
    test(`Google wording unchanged: ${code}`, () => assert.deepEqual(hashes, snap[code], 'Google wording changed: if intended, run npm run privacy:update and review the diff'));
  }
}

test('every privacy page states both read-only Calendar scopes and links the Limited Use policy', () => {
  for (const p of allPages().filter(x => x.kind === 'privacy/')) {
    const main = p.root.querySelector('main').outerHTML;
    assert.ok(main.includes('calendar.calendarlist.readonly'), p.lang.code);
    assert.ok(main.includes('calendar.events.readonly'), p.lang.code);
    assert.ok(main.includes('https://developers.google.com/terms/api-services-user-data-policy'), p.lang.code);
    assert.ok(googleBlocks(p.root).length >= 4, `${p.lang.code}: Google paragraphs missing`);
  }
});

test('the privacy page keeps its opt-out controls', () => {
  for (const p of allPages().filter(x => x.kind === 'privacy/')) {
    assert.ok(p.root.querySelector('[data-analytics-opt-out]') && p.root.querySelector('[data-analytics-opt-in]'), p.lang.code);
  }
});
