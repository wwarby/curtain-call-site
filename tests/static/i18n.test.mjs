import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { ROOT } from '../lib/site.mjs';

test('translation files match the English master (scripts/check-i18n.py)', t => {
  const r = spawnSync('python3', ['scripts/check-i18n.py'], { cwd: ROOT, encoding: 'utf8' });
  if (r.error?.code === 'ENOENT' || /No module named/.test(r.stderr)) return t.skip('python3 with PyYAML not available');
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
