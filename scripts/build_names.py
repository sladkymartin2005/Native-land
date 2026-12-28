#!/usr/bin/env python3
"""Jména na mapě a jejich význam: content/names.txt → data/placenames.json. Popis zápisu je na začátku textového souboru."""
import json, os, re, urllib.parse
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); ids = {n['id'] for n in json.load(open(f'{R}/data/tribes.json', encoding='utf-8'))['nations']}
nb = lambda s: re.sub(r'(^|[\s(„])([ksvzouaiKSVZOUAI]) (?=\S)', '\\1\\2\u00a0', re.sub(r'(^|[\s(„])([ksvzouaiKSVZOUAI]) (?=\S)', '\\1\\2\u00a0', s)); P = []
for ln in open(f'{R}/content/names.txt', encoding='utf-8'):
    ln = ln.strip()
    if not ln or ln.startswith('#'): continue
    if ln.startswith('== '):
        a = [x.strip() for x in ln[3:].split('|')]; assert len(a) == 12, ln; ns = [x for x in a[9].split(',') if x]
        assert a[1] in ('state', 'river', 'lake', 'mount', 'city', 'site') and a[10] in ('ok', 'sporne', 'nezname', 'smysleno') and all(n in ids for n in ns), ln
        m = re.match(r'(.*?) (https://\S+)$', a[11]); src = [m[1], m[2]] if m else ['Wikipedia: ' + a[11], 'https://en.wikipedia.org/wiki/' + urllib.parse.quote(a[11].replace(' ', '_'), safe='(),')]
        P.append({'id': a[0], 'k': a[1], 'p': [float(v) for v in a[2].split(',')], 'z': float(a[3]), 'n': [a[4], a[5]], 'o': a[6], 'l': [a[7], a[8]], 'nations': ns, 'c': a[10], 's': src, 'x': []})
    else: c, e = [x.strip() for x in ln.split(' | ')]; P[-1]['x'].append([nb(c), e])
for p in P:
    assert 1 <= len(p['x']) <= 2, p['id']; p['m'] = p['x'][0]; p['t'] = p['x'][1] if len(p['x']) > 1 else None; del p['x']; p = p
    if not p['t']: del p['t']
    if not p['o']: del p['o']
    if not p['l'][0]: del p['l']
assert len({p['id'] for p in P}) == len(P)
json.dump(P, open(f'{R}/data/placenames.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); print(len(P), 'jmen,', os.path.getsize(f'{R}/data/placenames.json') // 1000, 'kB;', {k: sum(p['c'] == k for p in P) for k in ('ok', 'sporne', 'nezname', 'smysleno')})
