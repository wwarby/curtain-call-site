#!/usr/bin/env python3
"""Creates the pages for every language that has a _data/i18n/<code>.yml and marks it enabled in _data/languages.yml.
Run after adding or checking a translation: python3 scripts/new-language.py"""
import os, re
root = os.path.join(os.path.dirname(__file__), '..')
rows = open(f'{root}/_data/languages.yml', encoding='utf-8').read().split('\n')
KINDS = [('', 'home', 'body_class: home\n'), ('support/', 'support', ''), ('privacy/', 'privacy', '')]
out = []
for line in rows:
    m = re.search(r'code: "([^"]+)".*slug: "([^"]*)"', line)
    if not m: out.append(line); continue
    code, slug = m.groups()
    have = os.path.exists(f'{root}/_data/i18n/{code}.yml')
    line = re.sub(r'enabled: (true|false)', f'enabled: {"true" if have else "false"}', line)
    if have and slug:
        for base, kind, extra in KINDS:
            d = f'{root}/{slug}/{base}'.rstrip('/')
            os.makedirs(d, exist_ok=True)
            open(f'{d}/index.html', 'w', encoding='utf-8').write(
                f'---\nlayout: default\nlang: "{code}"\nbase: "{base}"\npage_kind: {kind}\n{extra}---\n{{% include pages/{kind}.html %}}\n')
    out.append(line)
open(f'{root}/_data/languages.yml', 'w', encoding='utf-8').write('\n'.join(out))
