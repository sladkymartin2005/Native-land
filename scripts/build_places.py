#!/usr/bin/env python3
"""Města a zajímavá místa.
  python3 scripts/build_places.py                 – z content/places.txt vyrobí data/places.json
  python3 scripts/build_places.py <složka GeoNames> – navíc ověří polohy míst a vyrobí data/towns/ (města USA, Kanady a Mexika)
Složka GeoNames obsahuje US.txt, CA.txt, MX.txt a cities500.txt (download.geonames.org, CC BY 4.0)."""
import json, math, os, re, sys, unicodedata
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); G = sys.argv[1] if len(sys.argv) > 1 else None
ids = {n['id'] for n in json.load(open(f'{R}/data/tribes.json', encoding='utf-8'))['nations']}
def nb(s): return re.sub(r'(\d\.?) (?=\d{3}(?!\d)|tisíc|mili|kilo|metr|století|km|př\. n)', '\\1\u00a0', re.sub(r'(^|[\s(„])([ksvzouaiKSVZOUAI]) (?=\S)', '\\1\\2\u00a0', s))
norm = lambda s: re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', s.replace('ʼ', '').replace("'", '').replace('ł', 'l')).encode('ascii', 'ignore').decode().lower()).strip()
def km(a, b): r = math.pi / 180; s = math.sin((b[1] - a[1]) * r / 2) ** 2 + math.cos(a[1] * r) * math.cos(b[1] * r) * math.sin((b[0] - a[0]) * r / 2) ** 2; return 12742 * math.asin(math.sqrt(s))
P, cur = [], None
for ln in open(f'{R}/content/places.txt', encoding='utf-8'):
    ln = ln.strip()
    if not ln or ln.startswith('#'): continue
    if ln.startswith('== '):
        a = [x.strip() for x in ln[3:].split('|')]; assert len(a) == 8, ln; ns = [x for x in a[5].split(',') if x]
        assert a[1] in ('park', 'battle', 'sacred', 'site', 'museum') and all(n in ids for n in ns), ln
        cur = {'id': a[0], 'k': a[1], 'n': [a[2], a[3]], 'p': [float(v) for v in a[4].split(',')], 'nations': ns, 'u': a[6], 'x': [], '_g': a[7]}; P.append(cur)
    else: cur['x'].append(nb(ln) if not cur['x'] else ln)
assert all(len(p['x']) == 2 for p in P) and len({p['id'] for p in P}) == len(P)

# na kterém přiblížení se značka objeví, aby se místa nepřekrývala (pořadí v souboru = důležitost uvnitř druhu)
def zoom_rank(items, gap, lo, hi, floor=lambda i: 0):
    done = []; full = 512
    X = lambda p: ((p[0] + 180) / 360, (1 - math.log(math.tan(math.pi / 4 + math.radians(p[1]) / 2)) / math.pi) / 2)
    grid = {}
    for i, p in enumerate(items):
        x, y = X(p); z = max(lo, floor(i))
        while z < hi:
            r = gap / (full * 2 ** z); c = 64 * 2 ** int(z); ok = True; R0 = math.ceil(r * c)
            for zz in range(int(lo), int(z) + 1):
                cc = 64 * 2 ** zz; q = math.ceil(r * cc)
                for a in range(int(x * cc) - q, int(x * cc) + q + 1):
                    for b in range(int(y * cc) - q, int(y * cc) + q + 1):
                        if any(w <= z and (u - x) ** 2 + (v - y) ** 2 < r * r for u, v, w in grid.get((zz, a, b), ())): ok = False; break
                    if not ok: break
                if not ok: break
            if ok: break
            z = round(z + 0.2, 1)
        z = min(z, hi); cc = 64 * 2 ** int(z); grid.setdefault((int(z), int(x * cc), int(y * cc)), []).append((x, y, z)); done.append(round(z, 1))
    return done
if G:
    want = {}
    for p in P: want.setdefault(norm(p['_g']), []).append(p)
    found = {}
    for cc in ('US', 'CA', 'MX'):
        for l in open(f'{G}/{cc}.txt', encoding='utf-8'):
            c = l.split('\t'); 
            for nm in {c[1], c[2]}:
                if (k := norm(nm)) in want:
                    for p in want[k]:
                        q = (float(c[5]), float(c[4])); d = km(q, p['p'])
                        if d < 60 and (p['id'] not in found or d < found[p['id']][0]): found[p['id']] = (d, c[1], c[7], q)
    for p in P:
        f = found.get(p['id'])
        if not f: print('  neověřeno', p['id'], p['p'], p['_g'])
        elif f[0] > 6: print(f"  {p['id']}: {f[0]:.0f} km od {f[1]} ({f[2]}) {f[3]}")
order = sorted(range(len(P)), key=lambda i: ({'park': 1, 'battle': 0, 'sacred': 0, 'site': 1, 'museum': 2}[P[i]['k']], i))
zs = zoom_rank([P[i]['p'] for i in order], 46, 2.4, 9)
for i, z in zip(order, zs): P[i]['z'] = z
for p in P: p.pop('_g')
json.dump(P, open(f'{R}/data/places.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); print('míst', len(P), os.path.getsize(f'{R}/data/places.json') // 1000, 'kB')

if G:
    skip = {'PPLX', 'PPLQ', 'PPLH', 'PPLW', 'PPLCH'}; T = {}
    for l in open(f'{G}/cities500.txt', encoding='utf-8'):
        c = l.split('\t')
        if c[8] not in ('US', 'CA', 'MX') or c[7] in skip: continue
        pop = int(c[14]); 
        if pop < (1000 if c[8] == 'MX' else 500): continue
        T[c[0]] = (c[1], float(c[5]), float(c[4]), pop, c[8], c[7])
    L = sorted(T.values(), key=lambda r: -r[3] * (1.6 if r[5] == 'PPLC' else 1))
    def floor(i):
        n, lo, la, pop, cc, code = L[i]; z = 3 if pop >= 1e6 else 3.6 if pop >= 4e5 else 4.2 if pop >= 1.5e5 else 5 if pop >= 5e4 else 5.8 if pop >= 1.5e4 else 6.6 if pop >= 5e3 else 7.4 if pop >= 1500 else 8.2
        return max(3, z - (1.4 if la > 58 else 0.6 if la > 52 else 0))
    zs = zoom_rank([(r[1], r[2]) for r in L], 62, 3, 10, floor)
    base, cells = [], {}
    for r, z in zip(L, zs):
        row = [r[0], round(r[1], 3), round(r[2], 3), z, r[3]]
        if z < 6 or r[3] >= 20000: base.append(row)
        else: cells.setdefault(f'{math.floor(r[1] / 4) * 4}_{math.floor(r[2] / 4) * 4}', []).append(row)
    os.makedirs(f'{R}/data/towns', exist_ok=True)
    for f in os.listdir(f'{R}/data/towns'): os.remove(f'{R}/data/towns/{f}')
    dump = lambda f, d: json.dump(d, open(f'{R}/data/towns/{f}', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    dump('base.json', {'cells': sorted(cells), 'c': base})
    for k, v in cells.items(): dump(f'{k}.json', v)
    sz = {f: os.path.getsize(f'{R}/data/towns/{f}') // 1000 for f in os.listdir(f'{R}/data/towns')}
    print('měst', len(L), 'základ', len(base), sz['base.json'], 'kB, čtverců', len(cells), 'největší', max((v, k) for k, v in sz.items() if k != 'base.json'), 'celkem', sum(sz.values()), 'kB'); from collections import Counter; print(sorted(Counter(int(z) for z in zs).items()))
