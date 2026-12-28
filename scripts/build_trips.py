#!/usr/bin/env python3
"""Podklady pro „Plán skutečné cesty“ (js/trip.js) → data/trips.json

Která místa se dají navštívit, určuje content/visits.txt. Silnice jsou ze sady Natural Earth „Roads, North America“ (1 : 10 milionům, volné dílo),
státy z „Admin 1 – States, Provinces“ tamtéž. Skript najde nejkratší cesty mezi blízkými místy a uloží jen úseky, které jsou k nim potřeba:
křižovatky, délku v kilometrech a zjednodušený průběh. Trasu z nich skládá až aplikace, takže plán funguje i bez internetu.

Příprava (jednou, mimo repozitář):
    https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_roads_north_america.zip            → rozbalit do SLOŽKA/r
    https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_1_states_provinces.zip       → rozbalit do SLOŽKA/a
    pip install pyshp numpy scipy shapely
Spuštění:  python3 scripts/build_trips.py SLOŽKA
"""
import json, math, pathlib, re, sys
from urllib.parse import quote
import numpy as np, shapefile
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra, connected_components
from scipy.spatial import cKDTree
from shapely.geometry import shape, Point, LineString
from shapely.strtree import STRtree

ROOT = pathlib.Path(__file__).resolve().parent.parent
src = pathlib.Path(sys.argv[1])
NB = '\u00a0'
tidy = lambda s: re.sub(r'(?<![^\s(„])([aikosuvzAIKOSUVZ]) ', r'\1' + NB, s)
places = {p['id']: p for p in json.load(open(ROOT / 'data/places.json'))}
tribes = {t['id']: t for t in json.load(open(ROOT / 'data/tribes.json'))['nations']}
KM = 111.195
# průměrná rychlost podle druhu silnice: rozhoduje, kudy trasa povede; v aplikaci se ukazují jen kilometry
SPEED = {'Freeway': 105, 'Tollway': 100, 'Primary': 85, 'Secondary': 75, 'Other Paved': 65, 'Paved': 65, 'Unpaved': 32, 'Ferry': 24}

homes = [(f['properties']['nation'] if 'nation' in f['properties'] else f['properties']['id'], shape(f['geometry']).buffer(0)) for f in json.load(open(ROOT / 'data/territories.geojson'))['features']]
visits, off, gate = {}, {}, {}
for line in open(ROOT / 'content/visits.txt', encoding='utf-8'):
    line = line.rstrip('\n')
    if not line.strip() or line.startswith('#'): continue
    f = [x.strip() for x in line.split('|')]
    if len(f) not in (5, 6): sys.exit(f'Čekám 5 nebo 6 polí: {line}')
    i, how, url, cs, en = f[:5]
    if i not in places: sys.exit(f'Neznámé místo {i}')
    if bool(cs) != bool(en): sys.exit(f'{i}: poznámka jen v jednom jazyce')
    if how == 'no':
        if url not in ('closed', 'sacred', 'home', 'nosite', 'gone'): sys.exit(f'{i}: neznámý důvod {url}')
        off[i] = url; continue
    if how not in ('open', 'guide', 'fly'): sys.exit(f'{i}: neznámý způsob {how}')
    if url.startswith('inah:'): url = 'https://lugares.inah.gob.mx/en/zonas-arqueologicas?title=' + quote(url[5:])
    url = url or places[i]['u']
    if 'wikipedia.org' in url or 'whc.unesco.org' in url: sys.exit(f'{i}: chybí oficiální stránka')
    if len(f) == 6: gate[i] = [float(x) for x in f[5].split(',')]
    visits[i] = {'h': how, 'u': url, **({'n': [tidy(cs), en]} if cs else {})}
missing = set(places) - set(visits) - set(off)
if missing: sys.exit(f'V content/visits.txt chybí: {", ".join(sorted(missing))}')

# --- stát nebo provincie každého místa ---
CS = {'California': 'Kalifornie', 'Alaska': 'Aljaška', 'Florida': 'Florida', 'Georgia': 'Georgie', 'Louisiana': 'Louisiana', 'North Carolina': 'Severní Karolína', 'South Carolina': 'Jižní Karolína',
      'North Dakota': 'Severní Dakota', 'South Dakota': 'Jižní Dakota', 'New Mexico': 'Nové Mexiko', 'Pennsylvania': 'Pensylvánie', 'Virginia': 'Virginie', 'West Virginia': 'Západní Virginie', 'New York': 'New York',
      'British Columbia': 'Britská Kolumbie', 'Nova Scotia': 'Nové Skotsko', 'Newfoundland and Labrador': 'Newfoundland a Labrador', 'Northwest Territories': 'Severozápadní teritoria',
      'Baja California Sur': 'Jižní Dolní Kalifornie', 'Ciudad de México': 'Ciudad de México', 'México': 'México (stát)', 'District of Columbia': 'Washington, D.C.'}
EN = {'México': 'State of Mexico', 'Ciudad de México': 'Mexico City', 'District of Columbia': 'Washington, D.C.', 'Québec': 'Quebec', 'Distrito Federal': 'Mexico City'}
adm = shapefile.Reader(str(src / 'a/ne_10m_admin_1_states_provinces'), encoding='utf-8')
shapes, names = [], []
for sr in adm.iterShapeRecords():
    r = sr.record.as_dict()
    if r['adm0_a3'] not in ('USA', 'CAN', 'MEX'): continue
    shapes.append(shape(sr.shape.__geo_interface__)); names.append((r['iso_3166_2'], r['name'], r['adm0_a3']))
tree = STRtree(shapes); states = {}
for i in list(visits) + list(off):
    k = int(tree.nearest(Point(places[i]['p']))); code, name, land = names[k]
    if name == 'Distrito Federal': name = 'Ciudad de México'
    states[code] = [tidy(CS.get(name, name)), EN.get(name, name), land]
    # oblast: domovina, ve které místo leží (přednost mají národy uvedené u místa), jinak nejbližší domovina
    pt = Point(places[i]['p']); near = sorted(homes, key=lambda h: (round(h[1].distance(pt), 2), h[0] not in places[i]['nations'], h[1].area))[0]; region = tribes[near[0]]['region']
    if i in visits: visits[i].update(s=code, **({'r': region} if region else {}))
    else: off[i] = [off[i], code, region]

# --- silniční síť ---
roads = shapefile.Reader(str(src / 'r/ne_10m_roads_north_america'), encoding='latin1')
key, pts, A, B, W, L, F = {}, [], [], [], [], [], []
def node(x, y):
    k = (round(x * 1000), round(y * 1000))
    if k not in key: key[k] = len(pts); pts.append((x, y))
    return key[k]
def dist(a, b): return math.hypot((a[0] - b[0]) * math.cos(math.radians((a[1] + b[1]) / 2)), a[1] - b[1]) * KM
for sr in roads.iterShapeRecords():
    kind = sr.record.as_dict()['type']
    if kind not in SPEED: continue
    p = sr.shape.points; parts = list(sr.shape.parts) + [len(p)]
    for s, e in zip(parts, parts[1:]):
        prev = None
        for q in p[s:e]:
            n = node(q[0], q[1])
            if prev is not None and prev != n:
                d = dist(pts[prev], pts[n]); A.append(prev); B.append(n); L.append(d); W.append(d / SPEED[kind]); F.append(kind == 'Ferry')
            prev = n
xyz = np.array(pts); print(len(pts), 'bodů silnic')
# konce silnic, které na sebe v datech těsně nenavazují
scale = np.column_stack([xyz[:, 0] * np.cos(np.radians(xyz[:, 1])), xyz[:, 1]]); kd = cKDTree(scale)
deg = np.bincount(np.array(A + B), minlength=len(pts)); joined = 0
for n in np.where(deg == 1)[0]:
    for m in kd.query_ball_point(scale[n], .9 / KM):
        if m != n:
            d = dist(pts[n], pts[m]); A.append(int(n)); B.append(m); L.append(d); W.append(d / 40); F.append(False); joined += 1
# spojení, která v sadě silnic chybějí: trajekty BC Ferries (Haida Gwaii, Alert Bay, Swartz Bay, Nanaimo) a Marine Atlantic (Newfoundland)
LINKS = [('Ferry', (-59.13, 47.57), (-60.25, 46.21)), ('Ferry', (-130.32, 54.29), (-132.01, 53.25)), ('Ferry', (-127.085, 50.592), (-126.93, 50.588)), ('Ferry', (-123.13, 49.006), (-123.41, 48.689)), ('Ferry', (-123.27, 49.375), (-123.95, 49.19))]
def graph(): return coo_matrix((np.array(W) + 1e-9, (A, B)), shape=(len(pts), len(pts))).tocsr()
for kind, p, q in LINKS:
    ends = [int(kd.query([x * math.cos(math.radians(y)), y])[1]) for x, y in (p, q)]; d = dist(p, q)
    print('  spoj', kind, [round(dist(pts[n], e), 1) for n, e in zip(ends, (p, q))], round(d), 'km')
    A.append(ends[0]); B.append(ends[1]); L.append(d); W.append(d / SPEED[kind]); F.append(kind == 'Ferry')
_, comp = connected_components(graph(), directed=False)
if '--gaps' in sys.argv:
    for i in ('umista', 'haidacentre', 'anse', 'suquamish', 'alutiiq', 'aquinnah', 'madeline', 'manitoulin', 'ahtahthiki'):
        x, y = places[i]['p']; n = int(kd.query([x * math.cos(math.radians(y)), y])[1]); c = comp[n]; mine = np.where(comp == c)[0]; rest = np.where(comp == np.bincount(comp).argmax())[0]
        d, k = cKDTree(scale[rest]).query(scale[mine]); j = d.argmin(); print('  mezera', i, len(mine), round(d[j] * KM, 1), pts[mine[j]], pts[rest[k[j]]])
    sys.exit()
big = np.bincount(comp).argmax(); print('spojeno', joined, '· hlavní síť', (comp == big).mean().round(3))

# --- místa na síti ---
stops = [i for i, v in visits.items() if v['h'] != 'fly']; at = {}; alone = []
main = np.where(comp == big)[0]; kdm = cKDTree(scale[main])
for i in stops:
    x, y = gate.get(i, places[i]['p']); d, k = kdm.query([x * math.cos(math.radians(y)), y]); km = d * KM
    d2, k2 = kd.query([x * math.cos(math.radians(y)), y])
    if d2 * KM < km - 25: alone.append((i, round(km), round(d2 * KM)))
    at[i] = int(main[k]); visits[i]['far'] = km
print('mimo hlavní síť:', alone); print('daleko od silnice:', [(i, round(visits[i]['far'])) for i in stops if visits[i]['far'] > 12])
order = stops; src_nodes = [at[i] for i in order]
cost, pred = dijkstra(graph(), directed=False, indices=src_nodes, return_predecessors=True)
pairlen = {}
for a, b, l, f in zip(A, B, L, F):
    k = (a, b) if a < b else (b, a)
    if k not in pairlen or l < pairlen[k][0]: pairlen[k] = (l, f)
between = cost[:, src_nodes]
use = set()
for a, i in enumerate(order):
    near = [b for b in np.argsort(between[a]) if b != a and np.isfinite(between[a, b])]
    for b in near[:9] + [b for b in near[9:] if visits[order[b]]['s'] == visits[i]['s']]:
        n = src_nodes[b]
        while n != src_nodes[a]:
            m = int(pred[a, n]); use.add((min(n, m), max(n, m))); n = m
nb = {}
for a, b in use: nb.setdefault(a, set()).add(b); nb.setdefault(b, set()).add(a)
keep = {n for n in nb if len(nb[n]) != 2} | set(src_nodes); num = {n: k for k, n in enumerate(sorted(keep))}
def enc(line):
    out, px, py = [], 0, 0
    for x, y in line:
        X, Y = round(x * 1000), round(y * 1000)
        for v in (X - px, Y - py):
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 0x20: out.append(chr((0x20 | (v & 0x1f)) + 63)); v >>= 5
            out.append(chr(v + 63))
        px, py = X, Y
    return ''.join(out)
speed = {}
for a, b, l, w in zip(A, B, L, W):
    k = (min(a, b), max(a, b)); speed[k] = min(speed.get(k, 9e9), w)
edges, seen = [], set()
for a in keep:
    for b in nb.get(a, ()):
        if (a, b) in seen: continue
        path = [a, b]; seen.add((a, b))
        while path[-1] not in keep:
            n = next(x for x in nb[path[-1]] if x != path[-2]); path.append(n)
        seen.add((path[-1], path[-2]))
        ks = [(min(p, q), max(p, q)) for p, q in zip(path, path[1:])]
        km = sum(pairlen[k][0] for k in ks); ferry = sum(pairlen[k][0] for k in ks if pairlen[k][1]); w = sum(speed[k] for k in ks)
        line = LineString([pts[n] for n in path]).simplify(.006)
        edges.append([num[path[0]], num[path[-1]], round(km, 1), round(w, 2), *([round(ferry, 1)] if ferry > .5 else [0]), enc(line.coords)])
for i in stops: visits[i]['g'] = num[at[i]]; far = visits[i].pop('far'); visits[i].update({'k': round(far, 1)} if far > 1 else {})
data = {'states': dict(sorted(states.items(), key=lambda s: s[1][1])), 'visits': visits, 'not': off, 'nodes': len(num), 'edges': edges}
(ROOT / 'data/trips.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(len(stops), 'míst po silnici,', len(visits) - len(stops), 'bez silnice,', len(off), 'v plánu není ·', len(num), 'křižovatek,', len(edges), 'úseků ·', (ROOT / 'data/trips.json').stat().st_size // 1024, 'kB')
if '--check' in sys.argv:
    for a, b in (('mesaverde', 'chaco'), ('heard', 'grandcanyon'), ('mna', 'teotihuacan'), ('famok', 'tahlequah'), ('nmai', 'carlisle'), ('cody', 'yellowstone'), ('moa', 'umista'), ('anhc', 'denali'), ('abbe', 'katahdin'), ('palenque', 'chichen'), ('canadahistory', 'wendake'), ('boydscove', 'anse'), ('keji', 'boydscove'), ('sitka', 'klukwan'), ('alutiiq', 'anhc'), ('paquime', 'fortbowie')):
        if a in at and b in at: print(a, b, round(between[order.index(a), order.index(b)], 1), 'h')
