#!/usr/bin/env python3
"""Krajina pro let orla (js/fly.js): data/fly/<úroveň 5–9>/<x>_<y>.webp, 1056 × 792 bodů:
   nahoře vlevo skutečná barva krajiny z družic Sentinel-2 po 120 m (AWS Open Data, Sentinel Hub, CC BY 4.0) bez vody, sněhu, měst a polí, vpravo podíl lesa × 0,3 (oboje 512 bodů a okraj 8, aby na sebe dlaždice navazovaly),
   dole v poloviční velikosti voda, sníh, holá země a skály, keře, vše × 0,4 (ESA WorldCover 2021 v200, CC BY 4.0). Barva je odmocnina odrazivosti: odrazivost = v² / 2.
   Kresbu zblízka (koruny, skály, trávu) přidá za letu grafická karta podle leteckých skenů, viz js/land.js a scripts/fly/.
   Pracovní složka jako u scripts/build_tiles.py (wc/ = porost po 80 m, ne10/) a v ní s2/out = zóny ze scripts/fly/mosaic.py.
   Spuštění: python3 scripts/build_fly.py <složka> barvy, potom kusy, dlazdice a seznam. Zkouška: ukazka L x y soubor."""
import json, math, os, sys, functools, multiprocessing as mp
import cv2, numpy as np
from PIL import Image
from scipy import ndimage as ndi
W, E, M = 512, 8, 128; SRC = sys.argv[1]; WORK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = f'{WORK}/data/fly'; LEAF = f'{SRC}/kusy'
lon = lambda x, n: x / n * 360 - 180
lat = lambda y, n: np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * np.asarray(y) / n))))
sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
CLS = np.zeros((256, 9), 'f4')                                          # les, voda, sníh, holá země, keře, pole a města, tráva, platné, lišejníky
for c, i in ((10, 0), (95, 0), (80, 1), (70, 2), (60, 3), (20, 4), (40, 5), (50, 5), (30, 6), (90, 6), (100, 8)): CLS[c, i] = 1; CLS[c, 7] = 1
CLS[0, 1] = 1                                                           # kde porost není, je moře

@functools.lru_cache(12)
def wc(k): f = f'{SRC}/wc/{k}.npz'; return np.load(f)['a'] if os.path.exists(f) else None
def cover(L, x0, y0, n):
    N = 2 ** L * W; k = 2; X = lon(x0 + (np.arange(n * k) + .5) / k, N); Y = lat(y0 + (np.arange(n * k) + .5) / k, N); o = np.zeros((n * k, n * k), 'u1')
    for a in range(int(X[0] // 3) * 3, int(X[-1] // 3) * 3 + 1, 3):
        for b in range(int(Y[-1] // 3) * 3, int(Y[0] // 3) * 3 + 1, 3):
            q = wc(f'{"N" if b >= 0 else "S"}{abs(b):02d}{"W" if a < 0 else "E"}{abs(a):03d}'); i, j = (X >= a) & (X < a + 3), (Y >= b) & (Y < b + 3)
            if q is None or not i.any() or not j.any(): continue
            s = q.shape[0]; u = np.clip(((X[i] - a) / 3 * s).astype(int), 0, s - 1); v = np.clip(((b + 3 - Y[j]) / 3 * s).astype(int), 0, s - 1); o[np.ix_(np.where(j)[0], np.where(i)[0])] = q[np.ix_(v, u)]
    r = CLS[o].reshape(n, k, n, k, 9).mean((1, 3)); far = lat(y0 + np.arange(n) + .5, N) > 82.6; r[far] = CLS[70]; return r
@functools.lru_cache(None)
def reach(f):
    import rasterio; from rasterio.warp import transform_bounds
    with rasterio.open(f) as s: return transform_bounds(s.crs, 'EPSG:4326', *s.bounds)
def sat(L, x0, y0, n):
    """odrazivost 0–1 a platnost"""
    import rasterio; from rasterio.warp import reproject, Resampling; from rasterio.transform import from_origin
    N = 2 ** L * W; r = 40075016.6855785 / N; R = 20037508.342789244; T = from_origin(x0 * r - R, R - y0 * r, r, r); o = np.zeros((3, n, n), 'f4'); done = np.zeros((n, n), bool); a, b = lon(x0, N), lon(x0 + n, N); c, d = float(lat(y0 + n, N)), float(lat(y0, N))
    Z = range(int((a + 180) // 6) + 1, int((b + 180) // 6) + 2); G = range(int((c + 80) // 8), int((d + 80) // 8) + 1); J = [(z, g) for z in Z for g in G]; J += [(z, g) for z in range(Z[0] - 1, Z[-1] + 2) for g in range(G[0] - 1, G[-1] + 2) if (z, g) not in J]          # snímek zóny nekončí přesně na její hranici, zbytek je v sousedních
    for z, g in J:
            f = f'{SRC}/s2/out/{z:02d}{"CDEFGHJKLMNPQRSTUVWX"[min(g, 19)]}.tif'
            if not os.path.exists(f) or done.all(): continue
            A = reach(f)
            if A[0] > b or A[2] < a or A[1] > d or A[3] < c: continue
            with rasterio.open(f) as s:
                q = np.zeros((3, n, n), 'u1'); reproject(rasterio.band(s, (1, 2, 3)), q, dst_transform=T, dst_crs='EPSG:3857', src_nodata=0, dst_nodata=0, resampling=Resampling.average if r * math.cos(math.radians((c + d) / 2)) > 200 else Resampling.cubic, warp_mem_limit=128)
            m = (q.min(0) > 3) & ~done; o[:, m] = q[:, m]; done |= m
    return (np.moveaxis(o, 0, -1) / 255) ** 2 * .5, done
def plain(C, L, x0, y0, n):
    """kde družice Sentinel-2 nemá snímek (nad 72° s. š.): barva povrchů podle porostu, změřená o kousek jižněji, a jemné doladění podle okolí"""
    P, G = hues(); N = 2 ** L * W; g = np.meshgrid(np.clip((84.5 - lat(y0 + np.arange(n) + .5, N)) * 10 - .5, 0, G.shape[0] - 1), np.clip((lon(x0 + np.arange(n) + .5, N) + 180) * 10 - .5, 0, G.shape[1] - 1), indexing='ij'); return (C[..., USE] @ P + .001) / (C[..., USE].sum(-1) + .02)[..., None] * np.exp(np.stack([ndi.map_coordinates(G[..., i], g, order=1, mode='nearest') for i in range(3)], -1))
USE = [0, 3, 4, 6, 8]                                                   # les, holá země, keře, tráva a mokřady, lišejníky
@functools.lru_cache(1)
def hues(): q = np.load(f'{SRC}/hues.npz'); return q['p'], q['g']
def clean(s, ok, C): return ok * (C[..., 1] < .1) * (C[..., 2] < .1) * (C[..., 5] < .2) * (s.mean(-1) < .4) * (s.min(-1) > .004)
def tune():
    A = np.zeros((5, 5)); B = np.zeros((5, 3))
    for x in range(20, 38, 2):
        for y in (27, 28): s, ok = sat(7, x * W, y * W, W); C = cover(7, x * W, y * W, W); u = clean(s, ok, C) > 0; c = C[u][:, USE]; A += c.T @ c; B += c.T @ s[u]
    P = np.maximum(np.linalg.solve(A + np.eye(5) * 50, B + 50 * np.array([.075, .085, .05])), .01).astype('f4'); print('barvy povrchů', P.round(3).tolist()); np.savez(f'{SRC}/hues.npz', p=P, g=np.zeros((790, 1300, 3), 'f4')); hues.cache_clear(); O = np.zeros((790, 1300, 4))
    with mp.get_context('fork').Pool(4) as p:
        for i, j, v in p.imap_unordered(pair, [(4, x, y) for x in range(0, 6) for y in range(1, 8)]): [np.add.at(O[..., k], (i, j), v[:, k]) for k in range(4)]
    w = np.minimum(O[..., 3], 4); r = O[..., :3] / np.maximum(O[..., 3], 1e-6)[..., None]; o, k = r * 0, w * 0
    for sig in (3, 10, 30): m = ndi.gaussian_filter(w, sig); v = np.stack([ndi.gaussian_filter(w * r[..., c], sig) for c in range(3)], -1) / np.maximum(m, 1e-9)[..., None]; g = sm(.02, .4, m) * (1 - k); o += v * g[..., None]; k += g
    np.savez(f'{SRC}/hues.npz', p=P, g=o.astype('f4')); print('doladění', np.exp(np.percentile(o, [2, 50, 98])).round(2))
def pair(q):
    L, x, y = q; N = 2 ** L * W; s, ok = sat(L, x * W, y * W, W); C = cover(L, x * W, y * W, W); m = plain(C, L, x * W, y * W, W); a, b = np.where(clean(s, ok, C) > 0); i = ((84.5 - lat(y * W + a + .5, N)) * 10).astype(int); j = ((lon(x * W + b + .5, N) + 180) * 10).astype(int); u = (i >= 0) & (i < 790) & (j >= 0) & (j < 1300); a, b, i, j = a[u], b[u], i[u], j[u]
    return i, j, np.concatenate([np.log(s[a, b] / m[a, b]), np.ones((len(a), 1))], 1)
def fill(s, w):
    """místa bez platné barvy dostanou barvu okolní skutečné země, napřed z blízka, potom z daleka"""
    o, k = s * 0, np.zeros(w.shape, 'f4')
    a = np.dstack([s * w[..., None], w]).astype('f4'); n = w.shape[0]
    for sig, z in ((2.5, 1), (9, 4), (34, 8)):
        q = cv2.GaussianBlur(cv2.resize(a, (n // z, n // z), interpolation=cv2.INTER_AREA) if z > 1 else a, (0, 0), sig / z); q = cv2.resize(q, (n, n), interpolation=cv2.INTER_CUBIC) if z > 1 else q; m = q[..., 3]
        v = np.maximum(q[..., :3], 0) / np.maximum(m, 1e-5)[..., None]; g = sm(.02, .25, m) * (1 - k); o += v * g[..., None]; k += g
    return o, k
def leaf(q):
    L, x, y = q; f = f'{LEAF}/{L}/{x}_{y}.npz'
    if os.path.exists(f): return 0
    n = W + 2 * M; x0, y0 = x * W - M, y * W - M; C = cover(L, x0, y0, n); cv2.setNumThreads(1); s, ok = sat(L, x0, y0, n)
    s = s.astype('f4'); m = np.dstack([cv2.medianBlur(np.ascontiguousarray(s[..., i]), 3) for i in range(3)]); q = np.sqrt(s) - np.sqrt(m); s = np.where((np.abs(q).max(-1) > .08)[..., None], m, s)          # ojedinělé přepálené a černé body na strmých svazích
    if not ok.all(): s = np.where(ok[..., None], s, plain(C, L, x0, y0, n))
    v = s @ np.array([.3, .6, .1], 'f4'); hue = (s.max(-1) - s.min(-1)) / (v + .02); bare = C[..., 3] + C[..., 8]
    snow = np.maximum(C[..., 2], sm(.42, .60, v) * sm(.30, .12, hue) * ok * (C[..., 1] < .3) * (bare > .2)); cloud = ok * sm(.20, .32, v) * sm(.55, .3, hue) * (1 - np.clip(bare * 2, 0, 1)) * (C[..., 7] > .5); shade = sm(.022, .010, v) * (C[..., 1] < .2)
    e = np.ones((3, 3), 'u1'); wet = cv2.dilate(np.ascontiguousarray(C[..., 1]), e); man = np.clip(cv2.dilate(np.ascontiguousarray(C[..., 5]), e) * 1.4, 0, 1); good = np.clip(1 - 2.5 * wet, 0, 1) * (1 - snow) * (1 - cloud) * (1 - shade) * (C[..., 7] > .4)
    near, k = fill(s, good * (1 - man)); far, k2 = fill(s, good); base = near * k[..., None] + (1 - k[..., None]) * (far * k2[..., None] + (1 - k2[..., None]) * np.array([.075, .085, .05], 'f4'))          # kde není nic než pole, vezme se jejich rozmazaný průměr
    s = base + (s - base) * (good * (1 - man))[..., None]; t = np.concatenate([np.sqrt(np.clip(s / .5, 0, 1)), np.stack([C[..., 0], C[..., 1], snow, C[..., 3], C[..., 4]], -1)], -1)[M:-M, M:-M]
    os.makedirs(os.path.dirname(f), exist_ok=True); np.savez_compressed(f + '.t.npz', a=(t * 255 + .5).astype('u1')); os.rename(f + '.t.npz', f); return 1
@functools.lru_cache(48)
def part(L, x, y):
    """kus krajiny 512 × 512 × 8 v dané úrovni; hrubší úrovně jsou průměrem jemnějších"""
    f = f'{LEAF}/{L}/{x}_{y}.npz'
    if os.path.exists(f): return np.load(f)['a']
    if L == 9 and os.path.exists(f'{LEAF}/8/{x // 2}_{y // 2}.npz'): return part(8, x // 2, y // 2)[y % 2 * 256:y % 2 * 256 + 256, x % 2 * 256:x % 2 * 256 + 256].repeat(2, 0).repeat(2, 1)          # okraj oblasti, kde podrobnější kusy nejsou
    if L >= 9 or L == 8 and not any(os.path.exists(f'{LEAF}/9/{x * 2 + i}_{y * 2 + j}.npz') for i in (0, 1) for j in (0, 1)): return None
    f = f'{SRC}/pyr/{L}_{x}_{y}.npy'
    if os.path.exists(f): return np.load(f)
    o = np.zeros((W, W, 8), 'u1'); any_ = False
    for i in (0, 1):
        for j in (0, 1):
            q = part(L + 1, x * 2 + i, y * 2 + j); s = np.s_[j * 256:j * 256 + 256, i * 256:i * 256 + 256]
            if q is None: o[s] = SEA; continue
            any_ = True; h = q.astype('f4').reshape(256, 2, 256, 2, 8); h[..., :3] **= 2; h = h.mean((1, 3)); h[..., :3] **= .5; o[s] = h + .5
    if not any_: return None
    os.makedirs(f'{SRC}/pyr', exist_ok=True); np.save(f + f'.{os.getpid()}.npy', o); os.rename(f + f'.{os.getpid()}.npy', f); return o
SEA = np.array([90, 104, 80, 0, 255, 0, 0, 0], 'u1')
def bake(L, x, y):
    o = np.zeros((W + 2 * E, W + 2 * E, 8), 'u1') + SEA
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            if not 0 <= x + i < 2 ** L: continue
            q = part(L, x + i, y + j)
            if q is None: continue
            a, b = max(0, E + i * W), min(W + 2 * E, E + i * W + W); c, d = max(0, E + j * W), min(W + 2 * E, E + j * W + W); o[c:d, a:b] = q[c - E - j * W:d - E - j * W, a - E - i * W:b - E - i * W]
    o = o.astype('f4'); n = W + 2 * E; h = lambda v: v.reshape(n // 2, 2, n // 2, 2).mean((1, 3)); im = np.zeros((n + n // 2, 2 * n, 3), 'f4'); im[:n, :n] = o[..., :3]; im[:n, n:] = ndi.gaussian_filter(o[..., 3], .55)[..., None] * .3
    for k in range(4): im[n:, k * n // 2:(k + 1) * n // 2] = ndi.gaussian_filter(h(o[..., 4 + k]), .45)[..., None] * .4
    return im
def tile(q):
    L, x, y = q; f = f'{OUT}/{L}/{x}_{y}.webp'; Image.fromarray((np.clip(bake(L, x, y), 0, 255) + .5).astype('u1')).save(f, quality=Q[L], method=5); return os.path.getsize(f)
Q = {5: 42, 6: 40, 7: 36, 8: 32, 9: 32}
def lands(L, top, west=None):
    from shapely.geometry import box, shape; from shapely.strtree import STRtree
    P = [p for f in json.load(open(f'{SRC}/ne10/ne_10m_land.geojson'))['features'] for p in getattr(shape(f['geometry']), 'geoms', [shape(f['geometry'])])]; T = STRtree(P); n = 2 ** L; o = []; Y = lambda a: (1 - math.asinh(math.tan(math.radians(a))) / math.pi) / 2 * n
    for y in range(int(Y(min(top, 83.6))), int(Y(6.5)) + 1):
        for x in range(0, int((180 - 51.5) / 360 * n) + 1):
            b = box(lon(x, n), float(lat(y + 1, n)), lon(x + 1, n), float(lat(y, n)))
            if west and b.bounds[1] > west[0] and b.bounds[2] > west[1]: continue
            if b.bounds[0] > -52 or L > 6 and (b.bounds[1] > 75.6 and b.bounds[0] > -73.5 or b.bounds[1] > 59 and b.bounds[0] > -60.5): continue          # Grónsko jen zhruba
            if any(P[i].intersects(b) for i in T.query(b)): o.append((L, x, y))
    return o
if __name__ == '__main__':
    what = sys.argv[2]; pool = lambda: mp.get_context('fork').Pool(int(os.environ.get('N', 4)))
    if what == 'barvy': tune()
    elif what == 'seznam':
        import hashlib; m = hashlib.md5(); idx = {}
        for L in sorted(d for d in os.listdir(OUT) if d.isdigit()):
            rows = {}
            for f in sorted(os.listdir(f'{OUT}/{L}')): x, y = map(int, f[:-5].split('_')); rows.setdefault(y, []).append(x); m.update(open(f'{OUT}/{L}/{f}', 'rb').read())
            idx[L] = {y: [v for x in sorted(X) for v in ([x] if x - 1 not in X else []) + ([x] if x + 1 not in X else [])] for y, X in sorted(rows.items())}
        json.dump({'v': m.hexdigest()[:8], **idx}, open(f'{OUT}/index.json', 'w'), separators=(',', ':'))
    elif what == 'ukazka': L, x, y = map(int, sys.argv[3:6]); leaf((L, x, y)) if L > 7 else 0; Image.fromarray((np.clip(bake(L, x, y), 0, 255)).astype('u1')).save(sys.argv[6], quality=int(sys.argv[7]) if len(sys.argv) > 7 else 28, method=5)
    elif what == 'kusy':
        A = lands(9, 60.4, (51.5, -112)); have = {(x // 2, y // 2) for _, x, y in A}; J = A + [q for q in lands(8, 83.6) if (q[1], q[2]) not in have]; J.sort(key=lambda q: (q[0], q[1] // 6, q[2])); print(len(A), len(J), flush=True)
        # na rozhraní úrovní musí mít každý čtverec úrovně 8 všechny čtyři díly
        full = [(9, x * 2 + i, y * 2 + j) for x, y in have for i in (0, 1) for j in (0, 1)]; J += [q for q in full if q not in set(A)]; print(len(J), flush=True)
        with pool() as p:
            for i, _ in enumerate(p.imap_unordered(leaf, J, 4)):
                if i % 200 == 0: print(i, flush=True)
    elif what == 'dlazdice':
        T = {9: lands(9, 60.4, (51.5, -112)), 8: lands(8, 72), 7: lands(7, 83.6), 6: lands(6, 83.6), 5: [(5, x, y) for y in range(2, 16) for x in range(0, 12)]}
        for L in map(int, sys.argv[3:] or '87659'):
            os.makedirs(f'{OUT}/{L}', exist_ok=True)
            with pool() as p: r = list(p.imap_unordered(tile, T[L], 4))
            print(L, len(r), round(sum(r) / 1e6, 1), 'MB', flush=True)
