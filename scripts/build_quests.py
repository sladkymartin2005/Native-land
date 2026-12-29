#!/usr/bin/env python3
"""Výpravy v letu orla: content/quests.txt → data/quests.json. Hlídá, že každé místo existuje, že má indicie v obou jazycích a že nejsou zastávky moc daleko od sebe."""
import json, math, os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); P = {p['id']: p for p in json.load(open(f'{R}/data/places.json', encoding='utf-8'))}
nb = lambda s: re.sub(r'(^|[\s(„])([ksvzouaiKSVZOUAI]) (?=\S)', '\\1\\2\u00a0', s); regions = json.load(open(f'{R}/data/tribes.json', encoding='utf-8'))['regions']
def km(a, b): r = math.pi / 180; s = math.sin((b[1] - a[1]) * r / 2) ** 2 + math.cos(a[1] * r) * math.cos(b[1] * r) * math.sin((b[0] - a[0]) * r / 2) ** 2; return 12742 * math.asin(math.sqrt(s))
Q, into = [], None
for ln in open(f'{R}/content/quests.txt', encoding='utf-8'):
    ln = ln.strip()
    if not ln or ln.startswith('#'): continue
    if ln.startswith('== '):
        a = [x.strip() for x in ln[3:].split('|')]; assert len(a) == 6 and a[5] in regions, ln
        Q.append({'id': a[0], 'n': [a[1], a[2]], 'from': [float(v) for v in a[3].split(',')], 'to': int(a[4]), 'r': a[5], 'x': [], 's': []}); into = Q[-1]['x']
    elif ln.startswith('-- '): assert ln[3:] in P, ln; Q[-1]['s'].append([ln[3:], []]); into = Q[-1]['s'][-1][1]
    else: into.append(ln if into else nb(ln))
for q in Q:
    assert len(q['x']) == 2 and 4 <= len(q['s']) <= 6 and all(len(c) == 2 for _, c in q['s']), q['id']; at = q['from']; out = []
    for i, _ in q['s']:
        b = P[i]['p']; d = km(at, b); a = math.degrees(math.atan2((b[0] - at[0]) * math.cos(math.radians((at[1] + b[1]) / 2)), b[1] - at[1])) % 360; assert 25 < d < 560, (q['id'], i, d); out.append(f'{i} {d:.0f} km {["S", "SV", "V", "JV", "J", "JZ", "Z", "SZ"][round(a / 45) % 8]}'); at = b
    print(q['id'], '|', ', '.join(out))
json.dump(Q, open(f'{R}/data/quests.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
