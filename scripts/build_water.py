#!/usr/bin/env python3
"""Řeky, jezera a pobřeží zblízka: data/water/<západ>_<jih>.json po čtvercích 3°, a přehledové řeky data/base/rivers.geojson.

Vstupy (složka zadaná prvním argumentem, připraví ji scripts/build_cover.py):
  wc/<čtverec>.npz – ESA WorldCover 2021 v200 (CC BY 4.0), každý bod 74 m; voda = moře, jezera a široké řeky
  riv.pkl          – toky TDX-Hydro (© National Geospatial-Intelligence Agency, CC BY-SA 4.0) s průměrným průtokem modelu GEOGLOWS v2 (CC BY 4.0), vyrobí „toky“
  cov/ocean.npy    – co je moře (scripts/build_tiles.py <složka> more)
Potřebuje: numpy, scipy, shapely, contourpy, pandas, pyarrow. Spuštění: python3 scripts/build_water.py <složka> toky, potom voda, jmena a prehled (reky = znovu jen toky ve čtvercích)

Soubor čtverce: {q: dílků na stupeň, w: [[druh, plocha v km², vnější okraj, díra…]…], r: [[síla, x, y, dx, dy…]…]}; druh 1 = moře, 0 = jezero nebo řeka;
síla řeky = log2(průtok v m³/s / 4). Body jsou uložené jako rozdíly. Suchá koryta (průtok pod 6 m³/s) se nekreslí."""
import json, math, os, pickle, re, sys, multiprocessing as mp
import numpy as np, shapely
from shapely.geometry import LineString, MultiLineString, Polygon, box
from shapely.ops import linemerge
from shapely.strtree import STRtree
SRC = sys.argv[1]; R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = f'{R}/data/water'
Q, N, STEP = 5000, 4500, 3 / 4500

def streams():
    """z celosvětové sítě toků vybere Severní Ameriku a připojí průtok (flow.npz = průměr deseti let ze souboru retrospective/yearly-timesteps.zarr)"""
    import pandas as pd, pyarrow.parquet as pq, sqlite3
    m = pq.read_table(f'{SRC}/model.parquet', columns=['LINKNO', 'DSLINKNO', 'DSContArea', 'VPUCode']).to_pandas(); f = np.load(f'{SRC}/flow.npz')
    m = m.merge(pd.DataFrame({'LINKNO': f['id'].astype('i8'), 'q': f['q']}), on='LINKNO'); s = m[m.VPUCode.floordiv(100).isin([7, 8]) & (m.q >= 6) & (m.DSContArea > 2e8)]
    c = sqlite3.connect(f'file:{SRC}/streams.gpkg?mode=ro', uri=True); c.execute('create temp table w(k integer primary key)'); c.executemany('insert into w values(?)', [(int(v),) for v in s.LINKNO]); G = {}
    for k, b in c.execute('select g.LINKNO, g.geom from global_streams_simplified g join w on w.k = g.LINKNO'): G[k] = b[8 + [0, 32, 48, 48, 64][(b[3] >> 1) & 7]:]
    s = s[s.LINKNO.isin(G)]; pickle.dump((s.LINKNO.to_numpy(), s.DSLINKNO.to_numpy(), s.q.to_numpy('f8'), np.array([v if v.geom_type == 'LineString' else max(parts(linemerge(v), 'LineString'), key=lambda x: x.length) for v in shapely.from_wkb([G[k] for k in s.LINKNO])])), open(f'{SRC}/riv.pkl', 'wb')); print(len(s), 'úseků')

def raw(la, lo):
    f = f"{SRC}/wc/{'N' if la >= 0 else 'S'}{abs(la):02d}{'W' if lo < 0 else 'E'}{abs(lo):03d}.npz"
    if not os.path.exists(f): return None
    a = np.load(f)['a']; return (a == 80) | (a == 0)
OCEAN = None
def ocean(lon, lat):
    global OCEAN
    if OCEAN is None: OCEAN = np.load(f'{SRC}/cov/ocean.npy', mmap_mode='r')
    n = 64 * 512; x = ((lon + 180) / 360 * n).astype(int); y = ((1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n).astype(int); return np.asarray(OCEAN[np.clip(y, 0, OCEAN.shape[0] - 1)[:, None], np.clip(x, 0, OCEAN.shape[1] - 1)[None, :]])
def diff(a): return diff_(a, Q)
def diff_(a, Q):
    v = np.round(np.asarray(a) * Q).astype(int); keep = np.r_[True, (np.diff(v, axis=0) != 0).any(1)]; v = v[keep]; return np.vstack([v[:1], np.diff(v, axis=0)]).ravel().tolist()

def water(key):
    """obrysy vody ve čtverci: maska se zjemní, aby břeh nebyl schodovitý, a zjednoduší asi na 60 m"""
    from contourpy import contour_generator, FillType
    from scipy import ndimage as ndi
    la, lo = key; P = 6; m = np.zeros((N + 2 * P, N + 2 * P), bool); c = raw(la, lo)
    if c is None: return []
    m[P:-P, P:-P] = c
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
        t = raw(la + 3 * dy, lo + 3 * dx); a = {1: np.s_[:P], 0: np.s_[P:-P], -1: np.s_[-P:]}; s = {1: np.s_[-P:], 0: np.s_[:], -1: np.s_[:P]}; b = {-1: np.s_[:P], 0: np.s_[P:-P], 1: np.s_[-P:]}; u = {-1: np.s_[-P:], 0: np.s_[:], 1: np.s_[:P]}
        m[a[dy], b[dx]] = t[s[dy], u[dx]] if t is not None else True
    # moře: souvislá voda, která leží aspoň z třetiny tam, kde je podle Natural Earth oceán
    lab, k = ndi.label(m); lat = la + 3 - (np.arange(N + 2 * P) - P + .5) * STEP; lon = lo + (np.arange(N + 2 * P) - P + .5) * STEP; O = ocean(lon, lat); size = np.bincount(lab.ravel(), minlength=k + 1); sea = np.bincount(lab.ravel(), O.ravel(), minlength=k + 1) / np.maximum(size, 1) > .34; sea[0] = False
    f = ndi.gaussian_filter(m.astype('f4'), .9); E = P - 1; f = f[E:-E, E:-E]; lon, lat, lab = lon[E:-E], lat[E:-E], lab[E:-E, E:-E]
    if f.min() > .5: return [(1 if O.mean() > .34 else 0, 9e9, box(lo, la, lo + 3, la + 3))]
    o = []; low = min(abs(la), abs(la + 3)); big, isle, tol = (1, .35, .00055) if low < 48 else (4, 1.2, .0007) if low < 60 else (9, 3, .001); km = 111.32 ** 2 * math.cos(math.radians(la + 1.5))
    pts, off = contour_generator(lon, lat, f, fill_type=FillType.OuterOffset).filled(.5, 9)
    for p, q in zip(pts, off):
        A = abs(shapely.area(Polygon(p[q[0]:q[1]]))) * km
        if A < big: continue
        out = LineString(p[q[0]:q[1]]).simplify(tol, preserve_topology=False).coords[:]
        if len(out) < 4: continue
        holes = [];
        for a, b in zip(q[1:-1], q[2:]):
            h = p[a:b]
            if len(h) > 3 and abs(shapely.area(Polygon(h))) * km >= isle:
                h = LineString(h).simplify(tol, preserve_topology=False).coords[:]
                if len(h) > 3: holes.append(h)
        x, y = p[q[0]]; j, i = int(np.clip(round((lon[0] - x) / -STEP), 0, lab.shape[1] - 1)), int(np.clip(round((lat[0] - y) / STEP), 0, lab.shape[0] - 1)); v = lab[max(0, i - 2):i + 3, max(0, j - 2):j + 3]; v = v[v > 0]
        g = Polygon(out, holes); o.append((int(bool(len(v) and sea[np.bincount(v).argmax()])), A, g if g.is_valid else g.buffer(0)))
    return o

RIV = None
def rivers():
    global RIV
    if RIV is None: a, b, q, g = pickle.load(open(f'{SRC}/riv.pkl', 'rb')); RIV = q, g, STRtree(g)
    return RIV
def parts(g, kind): return [v for v in getattr(g, 'geoms', [g]) if v.geom_type == kind and not v.is_empty]
def brooks(la, lo):
    """toky ve čtverci; pod plochami vody se kreslí dál, takže řeka zůstane souvislá i tam, kde se rozšiřuje"""
    q, g, tree = rivers(); b = box(lo, la, lo + 3, la + 3); L = {}; r = []
    for i in tree.query(b):
        v = g[i].intersection(b)
        if not v.is_empty: L.setdefault(max(0, round(math.log2(q[i] / 4))), []).extend(parts(v, 'LineString'))
    for k, v in sorted(L.items()):
        for s in parts(linemerge(MultiLineString(v)).simplify(.0004 if la < 48 else .0006), 'LineString'):
            if s.length > .006: d = diff(s.coords); (len(d) > 3) and r.append([k, *d])
    return r
def cell(key):
    la, lo = key; w = []; f = f'{OUT}/{lo}_{la}.json'
    if LAKES: 
        for k, A, v in sorted(water(key), key=lambda t: -t[1]):
            for p in parts(v, 'Polygon'): w.append([k, round(min(A, 1e6)), diff(p.exterior.coords), *[diff(h.coords) for h in p.interiors]])
    elif os.path.exists(f): w = json.load(open(f))['w']
    r = brooks(la, lo)
    if not w and not r: return 0
    json.dump({'q': Q, 'w': w, 'r': r}, open(f, 'w'), separators=(',', ':')); return os.path.getsize(f)
def lakes(least):
    """jezera se skutečným tvarem (ne široké řeky): aby se přes ně zdálky nekreslily čáry toků"""
    o = []
    for f in os.listdir(OUT):
        if f == 'names.json': continue
        for k, A, *rings in json.load(open(f'{OUT}/{f}'))['w']:
            if A < least: continue
            p = Polygon(np.cumsum(np.array(rings[0]).reshape(-1, 2), 0) / Q); w = 2 * p.area / max(p.length, 1e-9) * 90
            if k or w > .9: o.append(p.buffer(0))
    return shapely.union_all(o)

BAD = re.compile(r'squaw|eskimo|redskin|savage|half.?breed|negro|papoose|digger', re.I)                       # zastaralá urážlivá jména se nepíšou
LAKES_CS = {'Lake Erie': 'Erijské jezero', 'Lake Ontario': 'Ontarijské jezero', 'Yellowstone Lake': 'Yellowstonské jezero', 'Lac Mistassini': 'Jezero Mistassini', 'Reindeer Lake': 'Sobí jezero', 'Lake of the Woods': 'Lesní jezero'}
FIX = {'Rivire': 'Rivière', 'Riviere': 'Rivière', 'Rivière  la': 'Rivière à la', 'Saint-Franois': 'Saint-François', 'Chaudire': 'Chaudière', 'Rés.': 'Réservoir', 'Ro Grande': 'Río Grande'}      # v předloze vypadla písmena s čárkou
def label(p):
    s = (p.get('name_full') or p.get('label') or p.get('name') or '').strip()
    for a, b in FIX.items(): s = s.replace(a, b)
    return s
MORE = {'Little Bighorn River': [(-107.62, 44.86), (-107.57, 45.74)], 'Bow River': [(-116.35, 51.56), (-111.69, 49.93)], 'Little Tennessee River': [(-83.38, 35.0), (-84.26, 35.79)],
        'Columbia River': [(-115.85, 50.2), (-123.3, 46.1)], 'Snake River': [(-110.6, 44.1), (-119.03, 46.2)], 'Rio Grande': [(-107.3, 37.75), (-97.2, 25.95)], 'San Joaquin River': [(-119.2, 37.7), (-121.7, 38.05)]}          # v Natural Earth chybí nebo jsou pomíchané: pramen a ústí
def names():
    """jména řek z Natural Earth se přiřadí ke skutečným tokům: z úseků, které leží u nakreslené řeky, se složí nejdelší souvislá cesta po proudu"""
    ids, ds, q, g = pickle.load(open(f'{SRC}/riv.pkl', 'rb')); at = {int(v): i for i, v in enumerate(ids)}; tree = STRtree(g); G = {}
    short = lambda k: re.sub(r' River$|^R[ií]o ', '', k)
    for n in ('ne_10m_rivers_lake_centerlines', 'ne_10m_rivers_north_america'):
        for f in json.load(open(f'{SRC}/ne10/{n}.geojson'))['features']:
            s = f['geometry'] and shapely.geometry.shape(f['geometry']); k = label(f['properties'])
            if not s or not k or BAD.search(k) or s.bounds[2] < -170 or s.bounds[0] > -52 or s.bounds[1] < 7: continue
            if n.endswith('lines'): G.setdefault((short(k), 'svět'), []).append(s)
            elif not any(v.distance(s) < .3 for v in G.get((short(k), 'svět'), [])): G.setdefault((k, f['properties'].get('rivernum')), []).append(s)
    out = []
    for (k, _), S in G.items():
        b = shapely.union_all(S).buffer(.035); shapely.prepare(b); ok = {int(i) for i in tree.query(b, 'intersects') if g[i].intersection(b).length > .66 * g[i].length}
        def walk(i):                                                  # cesta po proudu; krátkou mezeru, kde se nákres a skutečný tok rozcházejí, přeskočí
            path, last = [], 0
            while i >= 0 and i not in path:
                path.append(i)
                if i in ok: last = len(path)
                elif len(path) - last > 6: break
                j = at.get(int(ds[i]), -1)
                if j >= 0 and q[j] > max(40, 2.7 * q[i]): break          # tady se vlévá do větší řeky, dál už je to její tok
                i = j
            return path[:last]
        def route(line):                                              # hrubě nakreslená řeka: z úseků u jejího konce po proudu, vybere se tok, který se jí drží nejlíp
            end = [shapely.Point(v.coords[j]) for v in parts(line, 'LineString') for j in (0, -1)]; shapely.prepare(line); best = (0, [])
            for a in end:
                near = tree.query(a, 'dwithin', .12); near = near[np.argsort(-q[near])][:12]
                for i in near:
                    path, i, hit, far = [], int(i), 0, 0
                    while i >= 0 and i not in path and far < 1:
                        path.append(i); d = line.distance(g[i].interpolate(.5, normalized=True)); L = g[i].length; hit += L * (1 - 1.5 * d / .16) if d < .16 else -L; far = 0 if d < .16 else far + L; i = at.get(int(ds[i]), -1)
                        if hit > best[0]: best = (hit, path[:])
            return best[1]
        W = []
        if _ == 'svět':                                               # stejné jméno může mít víc řek, proto se hledá opakovaně ve zbylých čarách
            rest = parts(shapely.line_merge(shapely.union_all(S)).simplify(.01), 'LineString')
            while rest and len(W) < 4:
                P = route(shapely.union_all(rest))
                if not P or any(set(P) & set(v) for v in W): break
                for j in range(max(1, len(P) - 12), len(P)):
                    if q[P[j]] > 2.7 * q[P[j - 1]]: P = P[:j]; break           # ústí do větší řeky
                W.append(P); u = shapely.union_all([g[i] for i in P]).buffer(.2); rest = [v for v in rest if v.difference(u).length > .4 * v.length and v.length > .3]
        else: heads = ok - {at.get(int(ds[i]), -1) for i in ok}; W = [max((walk(i) for i in heads), key=lambda p: sum(g[i].length for i in p), default=[])]
        for P in W:
            if not P or sum(g[i].length for i in P) < .25: continue
            c = []
            for i in P: v = list(g[i].coords); c += v if not c or math.dist(v[0], c[-1]) < math.dist(v[-1], c[-1]) else v[::-1]
            if len(P) > 1:                                            # první úsek otočit podle druhého
                a, z = g[P[0]].coords, g[P[1]].coords; m = len(a)
                if min(math.dist(a[0], z[0]), math.dist(a[0], z[-1])) < min(math.dist(a[-1], z[0]), math.dist(a[-1], z[-1])): c[:m] = list(a)[::-1]
            n = k
            if _ == 'svět' and ' ' not in k and k not in ('Mississippi', 'Missouri', 'Ohio', 'Yukon', 'Mackenzie'): n = 'Río ' + k if np.mean([v[1] for v in c]) < 28.5 else k + ' River'
            out.append({'n': n, 'q': float(max(q[i] for i in P)), 'c': c, 'i': P})
    for k, (a, b) in MORE.items():
        a, b = shapely.Point(a), shapely.Point(b); best = (.3, []); near = tree.query(a, 'dwithin', .3)
        for i in near:
            from_a = g[i].distance(a) * .4
            path, i = [], int(i)
            while i >= 0 and i not in path and len(path) < 1500:
                path.append(i); d = g[i].distance(b) + from_a; i = at.get(int(ds[i]), -1)
                if d < best[0]: best = (d, path[:])
        P = best[1]; out = [x for x in out if x['n'].replace('Río', 'Rio') != k or not P or not set(x['i']) & set(P)]
        if P: c = [xy for i in P for xy in g[i].coords]; out.append({'n': k, 'q': float(q[P[-1]]), 'c': c, 'i': P})
        else: print('nenalezeno', k)
    out.sort(key=lambda x: -x['q']); pickle.dump(out, open(f'{SRC}/named.pkl', 'wb')); print(len(out), 'řek se jménem', [x['n'] for x in out[:12]])

def smooth(c, s):
    """tok vyhlazený pro nápis"""
    l = LineString(c); n = max(8, int(l.length / .03)); P = np.array([l.interpolate(i / n, normalized=True).coords[0] for i in range(n + 1)]); d = s / (l.length / n); w = max(1, int(3 * d)); K = np.exp(-.5 * (np.arange(-w, w + 1) / d) ** 2); K /= K.sum()
    return np.stack([np.convolve(np.pad(P[:, i], w, mode='edge'), K, 'valid') for i in (0, 1)], 1)

def overview():
    """řeky pro střední a daleký pohled (data/base/streams.json, rivers.geojson) a jména řek a jezer (data/water/names.json)"""
    from shapely.geometry import shape
    ids, ds, q, g = pickle.load(open(f'{SRC}/riv.pkl', 'rb')); named = pickle.load(open(f'{SRC}/named.pkl', 'rb')); known = {x['en']: x for x in json.load(open(f'{R}/data/base/names.json'))}
    big = lakes(25); shapely.prepare(big)
    def lines(lo, tol, cut):
        L = {}
        for i in np.where(q >= lo)[0]: L.setdefault(round(math.log2(q[i] / 4)), []).append(g[i])
        for k, v in sorted(L.items()):
            m = linemerge(MultiLineString(v)).simplify(tol); m = shapely.union_all([v if not big.intersects(v) else v.difference(big) for v in parts(m, 'LineString')])
            for s in parts(m, 'LineString'):
                if s.length > cut: yield k, s
    F = [{'type': 'Feature', 'properties': {'k': k}, 'geometry': {'type': 'LineString', 'coordinates': [[round(a, 2), round(b, 2)] for a, b in s.coords]}} for k, s in lines(420, .02, .06)]
    json.dump({'type': 'FeatureCollection', 'features': F}, open(f'{R}/data/base/rivers.geojson', 'w'), separators=(',', ':'))
    json.dump({'q': 1000, 'r': [[k, *diff_(s.coords, 1000)] for k, s in lines(55, .004, .03)]}, open(f'{R}/data/base/streams.json', 'w'), separators=(',', ':'))
    r = []
    for x in named:
        k = math.log2(x['q'] / 4); z = 5 if k > 8 else 5.7 if k > 6.4 else 6.3 if k > 5 else 6.9 if k > 3.8 else 7.6 if k > 2.4 else 8.3; o = known.get(x['n']) or known.get(x['n'].replace(' River', '')); r.append([x['n'], o['cs'] if o and o['cs'] != x['n'] else 0, max(z, 6.4) if o else z, *diff_(LineString(smooth(x['c'], .035)).simplify(.004).coords, 1000)])
    l, seen = [], set()
    for n in ('ne_10m_lakes', 'ne_10m_lakes_north_america'):
        for f in json.load(open(f'{SRC}/ne10/{n}.geojson'))['features']:
            k = label(f['properties']); s = f['geometry'] and shape(f['geometry']).buffer(0)
            if not s or not k or BAD.search(k) or k in known or s.bounds[0] > -52 or s.bounds[1] < 7: continue
            s = max(getattr(s, 'geoms', [s]), key=lambda v: v.area); p = shapely.maximum_inscribed_circle(s, tolerance=.01).coords[0]; key = (k, round(p[0]), round(p[1])); A = s.area * 111.3 ** 2 * math.cos(math.radians(p[1]))
            if key in seen: continue
            seen.add(key); cs = LAKES_CS.get(k) or re.sub(r'^Lake (?!of)', 'Jezero ', k); l.append([k, cs if cs != k else 0, 4.6 if A > 15000 else 5.6 if A > 4000 else 6.3 if A > 1000 else 7 if A > 250 else 7.8 if A > 60 else 8.6, round(p[0], 3), round(p[1], 3)])
    json.dump({'q': 1000, 'c': sorted(f[:-5] for f in os.listdir(OUT) if f != 'names.json'), 'r': r, 'l': sorted(l, key=lambda x: x[2])}, open(f'{OUT}/names.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    for f in ('base/rivers.geojson', 'base/streams.json', 'water/names.json'): print(f, os.path.getsize(f'{R}/data/{f}') // 1000, 'kB')
    print(len(r), 'řek a', len(l), 'jezer se jménem')

if __name__ == '__main__':
    if sys.argv[2] == 'toky': streams(); sys.exit()
    if sys.argv[2] == 'jmena': names(); sys.exit()
    if sys.argv[2] == 'prehled': overview(); sys.exit()
    LAKES = sys.argv[2] == 'voda'                                      # „reky“ přepočítá jen toky
    if sys.argv[2] in ('voda', 'reky'):
        os.makedirs(OUT, exist_ok=True); K = [(int(f[1:3]) * (1 if f[0] == 'N' else -1), int(f[4:7]) * (1 if f[3] == 'E' else -1)) for f in sorted(os.listdir(f'{SRC}/wc')) if f.endswith('.npz')]
        if len(sys.argv) > 3: K = [tuple(map(int, v.split(','))) for v in sys.argv[3:]]
        with mp.get_context('fork').Pool(int(os.environ.get('CPU', 4))) as p: s = p.map(cell, K, chunksize=1)
        print(len(K), 'čtverců', sum(s) // 1000, 'kB, největší', max(s) // 1000)
