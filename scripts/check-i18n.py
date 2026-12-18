#!/usr/bin/env python3
"""Checks every _data/i18n/<code>.yml against en.yml: same keys and list lengths, untouchable tokens intact,
SEO lengths. Usage: scripts/check-i18n.py [code ...]  (no args: every language file). Exit 1 on problems."""
import re, sys, glob, os, yaml
root = os.path.join(os.path.dirname(__file__), '..')
load = lambda p: yaml.safe_load(open(p, encoding='utf-8'))
en = load(f'{root}/_data/i18n/en.yml')
TOKENS = ['Curtain Call', '$7.99', 'Zoom', 'macOS']
KEEP_EXACT = {'menu.days.*.items.*.color'}  # data, not text

def walk(a, b, path, problems):
    if type(a) is not type(b):
        problems.append(f'{path}: type {type(b).__name__}, expected {type(a).__name__}'); return
    if isinstance(a, dict):
        for k in a:
            if k not in b: problems.append(f'{path}.{k}: missing')
            else: walk(a[k], b[k], f'{path}.{k}', problems)
        for k in b:
            if k not in a: problems.append(f'{path}.{k}: unexpected key')
    elif isinstance(a, list):
        if len(a) != len(b): problems.append(f'{path}: {len(b)} items, expected {len(a)}')
        for i, (x, y) in enumerate(zip(a, b)): walk(x, y, f'{path}[{i}]', problems)
    elif isinstance(a, str):
        if path.endswith('.color') or isinstance(a, bool): 
            if a != b: problems.append(f'{path}: must stay {a}')
            return
        for tok in TOKENS:
            if tok in a and tok not in b: problems.append(f'{path}: lost "{tok}"')
        for url in re.findall(r'https?://[^\s)]+', a):
            if url not in b: problems.append(f'{path}: lost URL {url}')
        if a.count('`') != b.count('`'): problems.append(f'{path}: backticks differ')
        if a.count('](') != b.count(']('): problems.append(f'{path}: markdown links differ')
        if not b.strip(): problems.append(f'{path}: empty')
    elif isinstance(a, bool) and a != b:
        problems.append(f'{path}: must stay {a}')

codes = sys.argv[1:] or [os.path.basename(p)[:-4] for p in sorted(glob.glob(f'{root}/_data/i18n/*.yml')) if not p.endswith('/en.yml')]
bad = 0
for c in codes:
    problems = []
    try: t = load(f'{root}/_data/i18n/{c}.yml')
    except Exception as e: print(f'{c}: YAML error: {e}'); bad += 1; continue
    walk(en, t, '', problems)
    if not problems:
        m = t['meta']
        if '42' not in t['demo']['starts']: problems.append('demo.starts must contain 42 in ASCII digits')
        for k in ('home_title', 'support_title', 'privacy_title'):
            if len(m[k]) > 60: problems.append(f'meta.{k}: {len(m[k])} chars (max 60)')
        for k in ('home_desc', 'support_desc', 'privacy_desc'):
            if not 90 <= len(m[k]) <= 165: problems.append(f'meta.{k}: {len(m[k])} chars (aim 110-160)')
        same = [k for k in ('hero.title', 'hero.lead', 'fair.lead', 'pricing.title') if eval("t['" + "']['".join(k.split('.')) + "']") == eval("en['" + "']['".join(k.split('.')) + "']")]
        if same: problems.append('left in English: ' + ', '.join(same))
    if problems:
        bad += 1
        print(f'{c}: {len(problems)} problem(s)'); [print('  ', p) for p in problems[:25]]
    else: print(f'{c}: ok')
sys.exit(1 if bad else 0)
