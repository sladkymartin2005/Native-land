#!/usr/bin/env python3
"""Z textů ve složce content/ vyrobí data/stories.json a data/events.json. Spusť po každé úpravě: python3 scripts/build_content.py"""
import json, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ids = {n['id'] for n in json.load(open(f'{R}/data/tribes.json', encoding='utf-8'))['nations']}
two = lambda s: [x.strip() for x in s.split(' | ')]
pt = lambda s: [float(x) for x in s.split(',')]
def nations(s, where):
    l = [x.strip() for x in s.split(',') if x.strip()]
    bad = [x for x in l if x not in ids]
    assert not bad, (where, bad)
    return l
def save(name, d):
    with open(f'{R}/data/{name}', 'w', encoding='utf-8') as f: json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
    print(name, len(d))

ev = []
for ln in open(f'{R}/content/events.txt', encoding='utf-8'):
    if not ln.strip() or ln.startswith('#'): continue
    c = [x.strip() for x in ln.split('|')]
    assert len(c) == 8, ln
    ev.append({'y': int(c[0]), 'k': c[1], 'p': pt(c[2]), 'n': nations(c[3], c[4]), 't': [c[4], c[5]], 'x': [c[6], c[7]]})
ev.sort(key=lambda e: e['y'])
save('events.json', ev)

st, s, step = [], None, None
for ln in open(f'{R}/content/stories.txt', encoding='utf-8'):
    ln = ln.rstrip('\n')
    if not ln.strip() or ln.startswith('#'): continue
    if ln.startswith('== '):
        a = [x.strip() for x in ln[3:].split('|')]
        y = [x.strip() for x in a[1].split(' / ')]
        s = {'id': a[0], 'years': [y[0], y[-1]], 'region': a[2], 'house': a[3], 'nations': nations(a[4], a[0]), 'steps': []}; st.append(s); step = None
    elif ln.startswith('-- '):
        a = [x.strip() for x in ln[3:].split('|')]
        step = {'p': pt(a[0]), 'z': float(a[1]), 'r': int(a[2])}; s['steps'].append(step)
    elif ln[1:3] == ': ':
        k, v = ln[0], ln[3:]
        if step is None:
            if k == 'R': s['route'] = [pt(x) for x in v.split()]
            elif k == 'W': s['src'] = [[a.strip() for a in x.strip().rsplit('=', 1)] for x in v.split(' ; ')]
            elif k == 'X': s['ship'] = v.strip()
            else: s[{'T': 'title', 'S': 'sub', 'I': 'intro'}[k]] = two(v)
        else: step[{'D': 'd', 'L': 'l', 'N': 't'}[k]] = two(v)
    else: step.setdefault('x', []).append(ln.strip())
for s in st:
    for k in ('title', 'sub', 'intro'): assert len(s[k]) == 2, (s['id'], k)
    for p in s['steps']:
        for k in 'dltx': assert len(p[k]) == 2, (s['id'], k, p)
        if 'route' in s: assert p['r'] < len(s['route']), (s['id'], p['r'])
save('stories.json', st)
