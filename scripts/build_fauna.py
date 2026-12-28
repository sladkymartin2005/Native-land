#!/usr/bin/env python3
"""Z content/fauna.txt a siluet PhyloPic (volná díla, složka v prvním argumentu, soubory <uuid>.svg) vyrobí data/fauna.json.
Potřebuje: shapely, svgpathtools. Spuštění: python3 scripts/build_fauna.py <složka>
Bez složky se siluety převezmou z dnešního data/fauna.json a obnoví se jen texty."""
import json, os, re, sys
SRC = sys.argv[1] if len(sys.argv) > 1 else None; R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
if SRC:
    from shapely.geometry import Polygon
    from svgpathtools import parse_path
OLD = json.load(open(f'{R}/data/fauna.json', encoding='utf-8')); had = {f['id']: f for f in OLD['list']}
ids = {n['id'] for n in json.load(open(f'{R}/data/tribes.json', encoding='utf-8'))['nations']}
def nb(s): return re.sub(r'(\d) (?=\d{3}(?!\d)|tisíc|mili|kilo|metr)', '\\1\u00a0', re.sub(r'(^|[\s(„])([ksvzouaiKSVZOUAI]) (?=\S)', '\\1\\2\u00a0', s))
def outline(uuid, size, tol, box=None):
    s = open(f'{SRC}/{uuid}.svg', encoding='utf-8').read(); rings = []
    for d in re.findall(r'<path[^>]*? d="([^"]+)"', s):
        for sub in parse_path(d.replace('\n', ' ')).continuous_subpaths():
            pts = [seg.point(k / 8) for seg in sub for k in range(8)]; rings.append([(p.real, -p.imag) for p in pts])   # potrace má osu y nahoru
    xs = [p[0] for r in rings for p in r]; ys = [p[1] for r in rings for p in r]
    b = box or (min(xs), min(ys), max(xs), max(ys)); k = size / (b[2] - b[0]); out = ''
    for r in rings:
        g = Polygon([((x - b[0]) * k, (y - b[1]) * k) for x, y in r]).simplify(tol)
        if g.is_empty or g.area < size * size * 0.0002: continue
        pr = (0, 0); q = ''
        for i, (x, y) in enumerate(list(g.exterior.coords)[:-1]):
            c = (round(x), round(y)); q += ('M' if i == 0 else 'l' if i == 1 else ' ') + (f'{c[0]} {c[1]}' if i == 0 else f'{c[0] - pr[0]} {c[1] - pr[1]}'); pr = c
        out += q.replace(' -', '-') + 'z'
    # absolutní začátky dalších částí
    return out, [size, round((b[3] - b[1]) * k)], b
F, cur = [], None
for ln in open(f'{R}/content/fauna.txt', encoding='utf-8'):
    ln = ln.strip()
    if not ln or ln.startswith('#'): continue
    if ln.startswith('== '):
        a = [x.strip() for x in ln[3:].split('|')]; ns = a[5].split(','); assert all(n in ids for n in ns), (a[0], ns)
        d, box = outline(a[6], 400, 0.7)[:2] if SRC else (had[a[0]]['d'], had[a[0]]['box'])
        cur = {'id': a[0], 'n': [a[1], a[2]], 'w': int(a[3]), 'p': [[float(v) for v in p.split(',')] for p in a[4].split()], 'nations': ns, 'by': a[7], 's': f'https://www.phylopic.org/images/{a[6]}', 'box': box, 'd': d, 'x': []}
        if a[0] in ('orca', 'humpback', 'narwhal', 'turtle', 'otter'): cur['sea'] = 1
        F.append(cur)
    else: cur['x'].append(nb(ln) if not cur['x'] else ln)
assert all(len(f['x']) == 2 for f in F)
# orel ve znaku: celá silueta (hlava a ocas bílé) a na ní tělo s křídly
if SRC:
    w, box, b = outline('80064052-3255-4b19-9125-5a0c79dec5bf', 1000, 1.1); d, _, _ = outline('137b0b5d-56dc-4ebb-a7ce-89c98605af04', 1000, 1.1, b)
else: w, box, d = (OLD['eagle'][k] for k in ('w', 'box', 'd'))
json.dump({'eagle': {'box': box, 'w': w, 'd': d}, 'list': F}, open(f'{R}/data/fauna.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(F), 'zvířat', os.path.getsize(f'{R}/data/fauna.json') // 1000, 'kB; orel', len(w), len(d), box)
