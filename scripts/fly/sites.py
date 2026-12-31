#!/usr/bin/env python3
"""Kam v letu orla patří osady: data/fly/sites.json a mapky okolí data/fly/site/<id>.webp.
   Scéna osady (js/layout.js) má vlastní vodu a rovinu kolem. Tady se pro ni najde místo ve skutečné krajině: osada u moře nebo jezera na skutečném břehu, osada u řeky ve skutečném údolí,
   ostatní na rovném místě poblíž. Celá se jen posune a otočí, takže voda z webkamery plynule pokračuje do krajiny a teče opravdu z kopce.
   sites.json: {p: zeměpisná poloha počátku scény, a: otočení po směru hodin v radiánech, z: výška hladiny nebo země (y = 0 ve scéně) nad mořem, r: řeka od pramene po ústí [[východ, sever, šířka]…] v metrech od p}
   Mapka 256 × 256 po 16 m kolem středu: červená = vzdálenost od břehu (128 = břeh, výš souš, 1 dílek = 1 m), zelená = kolik je tu lesa, modrá = vlhko v údolích a žlabech.
   Vstupy: výšky Terrain Tiles (stáhnou se do pracovní složky), data/water, data/fly. Spuštění: python3 scripts/fly/sites.py <složka> [id…]; potřebuje numpy, opencv, pillow."""
import concurrent.futures as cf, functools, heapq, json, math, os, sys, urllib.request
import cv2, numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..') + '/'; DIR = sys.argv[1]; OUT = R + 'data/fly/site/'; os.makedirs(DIR + '/dem', exist_ok=True); os.makedirs(OUT, exist_ok=True)
SC = json.load(open(R + 'data/scenes.json')); CA = json.load(open(R + 'data/camps.json')); sin, cos, pi = math.sin, math.cos, math.pi; sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def fetch(q):
    z, x, y = q; f = f'{DIR}/dem/{z}_{x}_{y}.png'
    for _ in range(0 if os.path.exists(f) else 4):
        try: d = urllib.request.urlopen(urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', headers={'User-Agent': 'python'}), timeout=30).read(); open(f + '.t', 'wb').write(d); os.replace(f + '.t', f); break
        except OSError: pass
    a = cv2.imread(f); return None if a is None else (q, a[..., 2] * 256. + a[..., 1] + a[..., 0] / 256. - 32768)
def spot(lon, lat, e, n): return lon + e / (111319.49 * cos(math.radians(lat))), lat + n / 111319.49
def dem(lon, lat, half, step, z=14):
    """výšky v pravoúhlé mřížce kolem bodu, řádky od severu"""
    N = 2 ** z; n = int(round(2 * half / step)) + 1; e = np.linspace(-half, half, n); no = np.linspace(half, -half, n); X = ((lon + 180) / 360 + e / (111319.49 * cos(math.radians(lat))) / 360) * N * 256 - .5; la = np.radians(lat + no / 111319.49); Y = (1 - np.arcsinh(np.tan(la)) / pi) / 2 * N * 256 - .5
    x0, x1, y0, y1 = int(X[0] // 256), int((X[-1] + 1) // 256), int(Y[0] // 256), int((Y[-1] + 1) // 256); M = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), 'f4')
    with cf.ThreadPoolExecutor(16) as ex:
        for r in ex.map(fetch, [(z, a, b) for a in range(x0, x1 + 1) for b in range(y0, y1 + 1)]):
            if r: (_, a, b), t = r; M[(b - y0) * 256:(b - y0 + 1) * 256, (a - x0) * 256:(a - x0 + 1) * 256] = t
    bad = (np.abs(M - cv2.medianBlur(M, 5)) > 250) | (M < -200); M[bad] = 0 if (M[~bad].min() if (~bad).any() else 0) < 6 else np.median(M[~bad])          # chybné body v podkladu a hluboké moře
    gx, gy = np.meshgrid(X - x0 * 256, Y - y0 * 256); return cv2.remap(M, gx.astype('f4'), gy.astype('f4'), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).clip(0)
@functools.lru_cache(60)
def cell(a, b): f = f'{R}data/water/{a}_{b}.json'; return json.load(open(f)) if os.path.exists(f) else None
def water(lon, lat, half, step):
    """1 = moře, 2 = jezero nebo široká řeka, 3 = tok"""
    n = int(round(2 * half / step)) + 1; M = np.zeros((n, n), 'u1'); kx = 111319.49 * cos(math.radians(lat)); P = lambda p, q: np.stack([((p[:, 0] / q - lon) * kx + half) / step, (half - (p[:, 1] / q - lat) * 111319.49) / step], 1); far = lambda q: q[:, 0].max() < 0 or q[:, 1].max() < 0 or q[:, 0].min() > n or q[:, 1].min() > n; o = half / kx; u = half / 111319.49
    for a in range(int((lon - o) // 3) * 3, int((lon + o) // 3) * 3 + 1, 3):
        for b in range(int((lat - u) // 3) * 3, int((lat + u) // 3) * 3 + 1, 3):
            d = cell(a, b)
            if not d: continue
            for r in d['w']:
                g = [P(np.cumsum(np.array(q, 'f8').reshape(-1, 2), 0), d['q']) for q in r[2:]]
                if not far(g[0]): T = np.zeros((n, n), 'u1'); cv2.fillPoly(T, [np.round(q * 16).astype('i4') for q in g], 1, shift=4); M[T > 0] = 1 if r[0] == 1 else 2
            for r in d['r']:
                q = P(np.cumsum(np.array(r[1:], 'f8').reshape(-1, 2), 0), d['q'])
                if not far(q): T = np.zeros((n, n), 'u1'); cv2.polylines(T, [np.round(q * 16).astype('i4')], False, 1, max(1, int(round(7.5 * math.sqrt(4 * 2 ** r[0]) / step))), shift=4); M[(T > 0) & (M == 0)] = 3
    return M
START = {'mikmaq': (-62.87, 44.73), 'chumash': (-119.53, 34.395), 'anasazi': (-108.473, 37.168)}          # ikona na mapě leží ve vnitrozemí nebo u dnešního přístavu
def scene(k): c = SC['camps'][k]; return {**SC['lands'][c['land']], **c}
def flow(H, wet):
    """kudy by tekla voda: předchůdce každého bodu na cestě k moři, jezeru nebo okraji a kolik bodů jím protéká"""
    h, w = H.shape; done = np.zeros((h, w), bool); par = np.full(h * w, -1, 'i8'); order = []; Q = []
    for j in range(h):
        for i in range(w):
            if wet[j, i] or j in (0, h - 1) or i in (0, w - 1): done[j, i] = True; heapq.heappush(Q, (float(H[j, i]), j * w + i))
    HL = H.tolist(); D = done.tolist()
    while Q:
        z, c = heapq.heappop(Q); order.append(c); j, i = divmod(c, w)
        for a, b in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
            y, x = j + a, i + b
            if 0 <= y < h and 0 <= x < w and not D[y][x]: D[y][x] = True; par[y * w + x] = c; v = HL[y][x]; heapq.heappush(Q, (v if v > z else z + 1e-4 * (1.4 if a and b else 1), y * w + x))
    acc = np.ones(h * w)
    for c in reversed(order):
        if par[c] >= 0: acc[par[c]] += acc[c]
    return par, acc
def disc(r, step): k = int(r / step); y, x = np.mgrid[-k:k + 1, -k:k + 1]; m = (x * x + y * y <= (r / step) ** 2).astype('f4'); return m / m.sum()
def rough(H, r, step): k = disc(r, step); a = cv2.filter2D(H.astype('f8'), -1, k, borderType=cv2.BORDER_REFLECT); return np.sqrt(np.maximum(0, cv2.filter2D(H.astype('f8') ** 2, -1, k, borderType=cv2.BORDER_REFLECT) - a * a))
class Scene:
    """voda scény stejně jako v js/layout.js"""
    def __init__(s, k): d = scene(k); s.k, s.d, s.w = k, d, d.get('water'); s.cx, s.cz = d['camp']; w = s.w or {}; s.kind = w.get('k'); s.rk, s.rz, s.rw = w.get('a', 1), w.get('z', -12.6), w.get('w', 4.5) / 4.5; s.t = w.get('t', 0); s.far = w.get('far'); s.seed = d['seed']
    def mid(s, x): return s.rz + s.rk * (4.6 * np.sin(x * .045 + .15) + 1.3 * np.sin(x * .12 + 1))
    def half(s, x): return s.rw * (4.5 + .6 * np.sin(x * .21 + 2) + .35 * np.sin(x * .53))
    def edge(s, a): return s.w['d'] + s.w.get('a', 1) * (2.6 * np.sin(a * .05 + s.seed) + 1.1 * np.sin(a * .13 + 1))
def turn(x, z, a): """scéna → východ, sever"""; return x * cos(a) - z * sin(a), -x * sin(a) - z * cos(a)
def near(H, half, step, e, n): c = np.clip(np.round((np.asarray(e) + half) / step).astype(int), 0, H.shape[1] - 1); r = np.clip(np.round((half - np.asarray(n)) / step).astype(int), 0, H.shape[0] - 1); return H[r, c]
def pool(H, M, half, step, sea=None):
    """voda přesně podle výšek: hladina jezera je v nich úplně rovná"""
    m = np.isin(M, (1, 2)).astype('u1'); lev = None
    if not m.any(): return m, lev
    sea = (M == 1).sum() > (M == 2).sum() if sea is None else sea; core = cv2.erode(m, np.ones((3, 3), 'u1')); core = core if core.any() else m; lev = 0. if sea else float(np.median(H[core > 0])); flat = ((H < lev + .6) if sea else (np.abs(H - lev) < .45)).astype('u1'); n, L = cv2.connectedComponents(cv2.morphologyEx(flat, cv2.MORPH_OPEN, np.ones((3, 3), 'u1')), connectivity=4); keep = np.unique(L[core > 0]); g = np.isin(L, keep[keep > 0]).astype('u1')
    g = np.maximum(g, cv2.erode(m, np.ones((7, 7), 'u1')) & (H < lev + 2.5).astype('u1'))          # hladina má někdy uprostřed schod mezi dvěma měřeními
    c = int(round(130 / step)); g = np.maximum(g, cv2.erode(np.pad(m, c, mode='edge'), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * c + 1,) * 2))[c:-c, c:-c])          # daleko od břehu podle map je voda, i když výšky tvrdí něco jiného
    return (g if g.sum() > .6 * m.sum() else np.maximum(g, core)), lev
def shore(S, lon, lat):
    """osada na břehu: kde se břeh nejvíc podobá přímce a za ním je nízká rovná zem"""
    half, step = 7000, 20; H = dem(lon, lat, half, step, 13); m, lev = pool(H, water(lon, lat, half, step), half, step, S.kind == 'sea' or None); n, L, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4); big = np.isin(L, [i for i in range(1, n) if st[i, 4] * step * step > (4e5 if S.kind == 'sea' else 1.2e5)]); m = big.astype('f4'); k = disc(170, step); f = cv2.filter2D(m, -1, k); g = cv2.GaussianBlur(m, (0, 0), 90 / step); gy, gx = np.gradient(g); gy = -gy
    edge = (m > 0) & (cv2.erode(m, np.ones((3, 3))) == 0) & (f > .36) & (f < .56); J, I = np.where(edge); J, I = J[::3], I[::3]; best = None; ru = rough(H, 90, step)
    for j, i in zip(J, I):
        e, no = i * step - half, half - j * step; far = math.hypot(e, no)
        if far > 6300: continue
        ph = math.atan2(gx[j, i], gy[j, i]); a = (ph - S.t + pi) % (2 * pi) - pi; o = (e - sin(ph) * S.w['d'], no - cos(ph) * S.w['d']); c = turn(S.cx, S.cz, a); c = (o[0] + c[0], o[1] + c[1]); q = np.linspace(0, 2 * pi, 12, endpoint=False); ring = near(H, half, step, c[0] + 70 * np.cos(q), c[1] + 70 * np.sin(q)); wet = near(m, half, step, c[0] + 45 * np.cos(q), c[1] + 45 * np.sin(q)).mean(); up = float(np.median(ring)) - lev
        b = np.linspace(-240, 240, 13); lx, ly = cos(ph), -sin(ph); line = 0
        for v in b: line += near(m, half, step, e + lx * v + sin(ph) * 45, no + ly * v + cos(ph) * 45) < .5; line += near(m, half, step, e + lx * v - sin(ph) * 45, no + ly * v - cos(ph) * 45) > .5
        s = far / 2600 + abs(up - 2.5) / 3.5 + float(near(ru, half, step, *c)) / 2.2 + line * .32 + wet * 4 + abs(a) * .12
        if best is None or s < best[0]: best = (s, o, a, lev, far, up, line)
    return best
def stream(S, lon, lat):
    """osada u řeky: rovný kus údolí, kudy by opravdu tekla voda"""
    half, step = 3900, 12; H = dem(lon, lat, half, step); m, lev = pool(H, water(lon, lat, half, step), half, step); h = H.shape[0]; par, acc = flow(cv2.GaussianBlur(H, (0, 0), 1.2), m > 0); A = acc.reshape(h, h) * step * step / 1e6; kid = np.full(h * h, -1, 'i8'); top = np.zeros(h * h)
    for c in np.argsort(acc):
        if par[c] >= 0: kid[par[c]] = c                                     # nejsilnější přítok
    P = lambda c: np.array([(c % h) * step - half, half - (c // h) * step]); ru = rough(H, 80, step); best = None; dry_ = cv2.distanceTransform((1 - m).astype('u1'), cv2.DIST_L2, 5).astype('f4') * step
    for need in (2.5, 1.2, .5, .2, .06):
        C = np.where((A > need) & (A < 60) & (m == 0))
        for j, i in list(zip(*C))[::4]:
            e, no = i * step - half, half - j * step; far = math.hypot(e, no)
            if far > 2100: continue
            c = j * h + i; dn, up = [c], [c]
            while len(dn) < 14 and par[dn[-1]] >= 0: dn.append(par[dn[-1]])
            while len(up) < 14 and kid[up[-1]] >= 0: up.append(kid[up[-1]])
            if len(dn) < 14 or len(up) < 14 or m.flat[dn[-1]]: continue
            W = np.array([P(q) for q in up[::-1] + dn[1:]]); a, b = W[0], W[-1]; u = b - a; l = np.linalg.norm(u)
            if l < 190: continue
            u = u / l; dev = np.abs((W - a) @ np.array([-u[1], u[0]])).max(); mid = (a + b) / 2
            for side in (0, 1):                                              # osa x scény po proudu, nebo proti němu
                v = u if side else -u; an = math.atan2(-v[1], v[0]); o = turn(0, S.rz, an); o = (mid[0] - o[0], mid[1] - o[1]); cc = turn(S.cx, S.cz, an); cc = (o[0] + cc[0], o[1] + cc[1]); hr = float(H.flat[c]); hc = float(near(H, half, step, *cc)); drop = abs(float(H.flat[up[-1]] - H.flat[dn[-1]]))
                s = dev / 26 + float(near(ru, half, step, *cc)) / 2.4 + max(0, hc - hr - 4) / 4 + max(0, hr - hc) / 2 + far / 1500 + drop / 9 + max(0, 1 - float(near(dry_, half, step, *cc)) / 260) * 6 + (.35 if need < .5 else 0) - .22 * math.log2(A[j, i] / need)
                if best is None or s < best[0]: best = (s, o, an, hr, far, hc - hr, dev, c, side)
        if best and best[0] < 3.2: break
    s, o, an, hr, far, up, dev, c, side = best; dn, us = [c], [c]
    while par[dn[-1]] >= 0 and not m.flat[dn[-1]] and np.hypot(*(P(dn[-1]) - o)) < 3000: dn.append(par[dn[-1]])
    while kid[us[-1]] >= 0 and A.flat[us[-1]] > .035 and np.hypot(*(P(us[-1]) - o)) < 3000: us.append(kid[us[-1]])
    W = np.array([P(q) for q in us[::-1] + dn[1:]], 'f8') - o; return best, W, side, bool(m.flat[dn[-1]]), float(A.flat[us[-1]])
def smooth_line(W, gap, sig):
    for _ in range(2):
        L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(W, axis=0).T))]); n = max(2, int(L[-1] / gap)); t = np.linspace(0, L[-1], n + 1); W = np.stack([np.interp(t, L, W[:, 0]), np.interp(t, L, W[:, 1])], 1); r = int(sig * 3); g = np.exp(-.5 * (np.arange(-r, r + 1) / sig) ** 2); g /= g.sum(); Q = np.concatenate([2 * W[0] - W[1:r + 1][::-1], W, 2 * W[-1] - W[-r - 1:-1][::-1]]) if len(W) > r + 1 else None
        if Q is not None: W = np.stack([np.convolve(Q[:, i], g, 'valid') for i in (0, 1)], 1)
    return W
def course(S, W, side, an, ends_wet, head):
    """řeka z údolí navázaná na řeku ve scéně: blízko tvar z webkamery, dál údolí s malými meandry"""
    W = smooth_line(W, 26, 2.2); x = W[:, 0] * cos(an) - W[:, 1] * sin(an); z = -(W[:, 0] * sin(an) + W[:, 1] * cos(an)); s = 1 if side else -1; k = int(np.argmin(np.hypot(x, z - S.rz))); up = [(a, b) for a, b in zip(x[:k], z[:k]) if a * -s > 150]; dn = [(a, b) for a, b in zip(x[k:], z[k:]) if a * s > 150]
    while up and len(up) > 1 and up[-1][0] * -s > 330: up.append(((up[-1][0] - s * -150) / 2, (up[-1][1] + S.rz) / 2))
    near_ = [(q * s, float(S.mid(q * s))) for q in np.arange(-150, 151, 6.)]; L = np.array(up + near_ + dn); d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(L, axis=0).T))]); i0 = len(up); c = (d[i0] + d[i0 + len(near_) - 1]) / 2; q = np.arange(0, d[-1], 9.); X = np.interp(q, d, L[:, 0]); Z = np.interp(q, d, L[:, 1])
    f = sm(150, 420, np.abs(q - c)); g = np.exp(-.5 * (np.arange(-9, 10) / 3.2) ** 2); g /= g.sum(); pad = lambda v: np.convolve(np.pad(v, 9, 'reflect', reflect_type='odd'), g, 'valid'); xs, zs = pad(X), pad(Z); hold = sm(120, 175, np.abs(q - c)); X, Z = X + (xs - X) * hold, Z + (zs - Z) * hold
    tx, tz = np.gradient(X), np.gradient(Z); l = np.hypot(tx, tz) + 1e-6; r = np.random.default_rng(S.seed); m = f * S.rk * (9 * np.sin(q / 27 + r.uniform(0, 6)) + 6 * np.sin(q / 14.3 + r.uniform(0, 6)) + 12 * np.sin(q / 61 + r.uniform(0, 6))) * min(1.2, S.rw * 1.3); X, Z = X - tz / l * m, Z + tx / l * m
    t = (q - c) / 2000; w = 2 * S.half(np.where(np.abs(q - c) < 170, X, 0)) * np.where(t > 0, 1 + 1.1 * np.clip(t, 0, 1.3), 1 + .62 * np.clip(t, -1.3, 0)) * (sm(0, 260, q) if head < 2 else 1) * (1 if ends_wet else 1); e, n = turn(X, Z, an); return np.stack([e, n, w], 1)
def forest(lon, lat, half, step):
    """podíl lesa z podkladů letu (data/fly, úroveň 9 nebo hrubší)"""
    n = int(round(2 * half / step)); e = np.linspace(-half, half, n, endpoint=False) + step / 2; X = (lon + e / (111319.49 * cos(math.radians(lat))) + 180) / 360; Y = (1 - np.arcsinh(np.tan(np.radians(lat - e / 111319.49))) / pi) / 2; o = np.zeros((n, n), 'f4')
    for L in (9, 8, 7, 6):
        N = 2 ** L; x, y = int(X[n // 2] * N), int(Y[n // 2] * N)
        if not os.path.exists(f'{R}data/fly/{L}/{x}_{y}.webp'): continue
        M = np.zeros((3 * 512, 3 * 512), 'f4')
        for a in range(3):
            for b in range(3):
                f = f'{R}data/fly/{L}/{x + a - 1}_{y + b - 1}.webp'
                if os.path.exists(f): t = np.asarray(Image.open(f).convert('RGB'), 'f4')[8:520, 536:1048].mean(2) / 255 / .3; M[b * 512:b * 512 + 512, a * 512:a * 512 + 512] = t
        gx, gy = np.meshgrid((X * N - x + 1) * 512 - .5, (Y * N - y + 1) * 512 - .5); return np.clip(cv2.remap(M, gx.astype('f4'), gy.astype('f4'), cv2.INTER_LINEAR), 0, 1)
    return o
def dry(S, lon, lat):
    """osada bez vody: rovné místo poblíž, ne ve skutečné vodě"""
    half, step = 2600, 13; wide = water(lon, lat, 2600, 26); half, step = (7000, 28) if np.isin(wide, (1, 2)).mean() > .8 and S.k not in ('inuit', 'dorset') else (half, step); H = dem(lon, lat, half, step, 13 if half > 3000 else 14); m, _ = pool(H, water(lon, lat, half, step), half, step); far = cv2.distanceTransform((1 - m).astype("u1"), cv2.DIST_L2, 5).astype("f4") * step; n = H.shape[0]; y, x = np.mgrid[0:n, 0:n]; e, no = x * step - half, half - y * step; d = np.hypot(e, no); s = rough(H, 90, step) / 2.2 + rough(H, 180, step) / 7 + d / 1300 + np.where(far < 260, 9, 0) + np.where(d > half * .73, 99, 0); j, i = np.unravel_index(np.argmin(s), s.shape); c = turn(S.cx, S.cz, 0); return float(s[j, i]), (float(e[j, i] - c[0]), float(no[j, i] - c[1])), 0., float(d[j, i])
def cliff(S, lon, lat):
    """osada pod skalním převisem: rovné dno kaňonu, za ním prudce vzhůru, a stěna obrácená ke slunci letu (252°)"""
    half, step = 3600, 8; H = dem(lon, lat, half, step); at = lambda e, n: cv2.remap(H, ((e + half) / step).astype('f4'), ((half - n) / step).astype('f4'), cv2.INTER_LINEAR); g = np.arange(-half + 260, half - 260, 24.); E, N = np.meshgrid(g, g); best = (99,); F = [(x, z) for x in range(-80, 81, 16) for z in range(-14, 75, 12) if math.hypot(x, z) < 92]
    for a in range(0, 360, 15):
        c, s = cos(math.radians(a)), sin(math.radians(a)); see = lambda P: np.stack([at(E + x * c - z * s, N - (x * s + z * c)) for x, z in P]); f = see(F); m = np.median(f, 0); r = np.abs(f - m); up = [see([(x, -q) for x in range(-60, 61, 15)]) - m for q in (48, 80, 120)]
        v = r.mean(0) * 1.2 + np.percentile(r, 92, axis=0) * .35 + np.maximum(0, 16 - up[0].mean(0)) * .35 + np.maximum(0, 34 - up[1].mean(0)) * .25 + np.maximum(0, 50 - up[2].mean(0)) * .1 + np.maximum(0, 24 - up[1].min(0)) * .2 + np.hypot(E, N) / 4000 + 1.5 * (1 - cos(math.radians(a - 72))); j, i = np.unravel_index(np.argmin(v), v.shape)
        if v[j, i] < best[0]: best = (float(v[j, i]), (float(E[j, i]), float(N[j, i])), math.radians(a), float(m[j, i]), float(np.hypot(E[j, i], N[j, i])))
    return best
def dist(m, step): return np.where(m > 0, -(cv2.distanceTransform(m, cv2.DIST_L2, 5) - .5), cv2.distanceTransform(1 - m, cv2.DIST_L2, 5) - .5) * step
def safe(k, show):
    try: return plan(k, show)
    except Exception as e: print(f'{k:13s} CHYBA {type(e).__name__}: {e}', flush=True); return None
def plan(k, show=None):
    S = Scene(k); lon, lat = START.get(k) or CA[k]['p']; river = floor = None; note = ''
    if S.kind == 'river': (s, o, an, hr, far, up, dev, *_), W, side, wet, src = stream(S, lon, lat); river = course(S, W, side, an, wet, src); note = f'údolí {len(W) * 12} m, osada {up:+.1f} m, ohyb {dev:.0f} m, ústí {"voda" if wet else "okraj"}, povodí {src:.2f}'
    elif S.kind and not (S.far and S.far < 125): b = shore(S, lon, lat); (s, o, an, hr, far, up, line) = b; note = f'břeh, osada {up:+.1f} m, křivost {line}'
    elif any(h[0] == 'alcove' for h in S.d['homes']): s, o, an, floor, far = cliff(S, lon, lat); hr = None
    else: s, o, an, far = dry(S, lon, lat); hr = None
    p = spot(lon, lat, *o); cc = turn(S.cx, S.cz, an); half, step = 2048, 8; H = dem(*p, half, step); M = water(*p, half, step); m, lev = pool(H, M, half, step, S.kind == 'sea' or None); q = np.linspace(0, 2 * pi, 24, endpoint=False); land = float(np.median(near(H, half, step, cc[0] + 55 * np.cos(q), cc[1] + 55 * np.sin(q)))); y, x = np.mgrid[0:H.shape[0], 0:H.shape[1]]; E, N = x * step - half, half - y * step; X, Z = E * cos(an) - N * sin(an), -(E * sin(an) + N * cos(an)); D = np.hypot(X, Z)
    if S.kind == 'river': z = hr + min(2.5, max(0, land - 1.6 - hr) * .5)
    elif hr is not None: z = lev if lev is not None else hr
    else: z = (floor if floor is not None else land) - 1.5
    # voda ve scéně a skutečná voda kolem: blízko platí břeh z webkamery, dál skutečný
    d = dist(m.astype('u1'), step) if m.any() else np.full(H.shape, 500.)
    if S.kind and S.kind != 'river':
        al, ou = X * cos(S.t) + Z * sin(S.t), X * sin(S.t) - Z * cos(S.t); b = S.edge(al) - ou
        if S.far:
            far_ = ou - S.far - 9 * np.sin(al * .021 + S.seed) - 4 * np.sin(al * .06)
            if S.far < 125: L = S.far * 1.7; mid_ = (S.w['d'] + S.far) / 2; r = np.random.default_rng(S.seed); an_ = np.arctan2((ou - mid_) / (S.far * .55), al / L); wob = 1 + .16 * np.sin(an_ * 2 + r.uniform(0, 6)) + .09 * np.sin(an_ * 3 + r.uniform(0, 6)) + .05 * np.sin(an_ * 5 + r.uniform(0, 6)); el = (np.hypot(al / L, (ou - mid_) / (S.far * .55)) / wob - 1) * S.far * .5; b = np.maximum(np.maximum(b, far_), el)
        w = sm(110, 210, D); d = np.minimum(b, np.where(D > 150, d, 500)) if S.far and S.far < 125 else b * (1 - w) + d * w
    if S.kind == 'river' or not S.kind: d = np.where(D < 260, np.maximum(d, 30), d)                       # skutečná voda nesmí zatéct do osady
    low = cv2.GaussianBlur(H, (0, 0), 90 / step) - H; ac = flow(cv2.GaussianBlur(cv2.resize(H, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), (0, 0), 1), cv2.resize(m.astype('u1'), (H.shape[1] // 2, H.shape[0] // 2), interpolation=cv2.INTER_NEAREST) > 0)[1].reshape(H.shape[0] // 2, H.shape[1] // 2) * (2 * step) ** 2 / 1e6; ac = cv2.resize(cv2.GaussianBlur(np.log2(ac / .01 + 1).astype('f4'), (0, 0), 1.6), (H.shape[1], H.shape[0])); wetness = np.clip(sm(.4, 5, low) * .55 + sm(1.6, 5, ac) * .65, 0, 1)
    f = forest(*p, half, step); small = lambda v: cv2.resize(cv2.GaussianBlur(v.astype('f4'), (0, 0), .8)[:512, :512], (256, 256), interpolation=cv2.INTER_AREA)
    im = np.stack([np.clip(small(d) + 128, 0, 255), small(cv2.resize(f, (H.shape[1], H.shape[0]))) * 255, small(wetness) * 255], 2).round().astype('u1'); Image.fromarray(im).save(f'{OUT}{k}.webp', lossless=True, method=6)
    out = {'p': [round(p[0], 6), round(p[1], 6)], 'a': round(an, 4), 'z': round(float(z), 1)}
    if river is not None: out['r'] = [[round(float(v), 1) for v in q] for q in river[::2]]
    print(f'{k:13s} skóre {s:5.2f} posun {far:5.0f} m otočení {math.degrees(an):5.0f}° hladina {z:7.1f} zem {land:7.1f}  {note}', flush=True)
    if show:
        gy, gx = np.gradient(H * 1.5, step); n = np.sqrt(gx * gx + gy * gy + 1); g = np.clip(.3 + .75 * (gx * .6 + gy * .5 + .6) / n, 0, 1)[..., None] * np.array([.62, .82, .76]); g = g * (1 - .35 * cv2.resize(f, (H.shape[1], H.shape[0]))[..., None] * np.array([1, .5, 1])) * (1 - .18 * wetness[..., None]); g[(d < 0)] = [.75, .45, .15]; g = (g * 255).astype('u1').copy(); P = lambda e, n: (int((e + half) / step * 8), int((half - n) / step * 8))
        if river is not None:
            for a, b in zip(river[:-1], river[1:]): cv2.line(g, P(*a[:2]), P(*b[:2]), (230, 140, 40), max(1, int(round(a[2] / step + .3))), cv2.LINE_AA, 3)
        cv2.circle(g, P(*cc), int(S.d['radius'] / step * 8), (60, 60, 240), 1, cv2.LINE_AA, 3); cv2.circle(g, P(0, 0), 10, (0, 255, 255), -1, cv2.LINE_AA, 3); cv2.putText(g, k, (6, 18), 0, .6, (255, 255, 255), 1, cv2.LINE_AA); cv2.imwrite(f'{show}/{k}.png', g)
    return k, out
if __name__ == '__main__':
    ids = sys.argv[2:] or list(SC['camps']); show = os.environ.get('SHOW'); f = R + 'data/fly/sites.json'; old = json.load(open(f)) if os.path.exists(f) and sys.argv[2:] else {}
    if len(ids) > 1:
        import multiprocessing as mp
        with mp.Pool(int(os.environ.get('T', 3))) as p: old.update(r for r in p.starmap(safe, [(k, show) for k in ids], 1) if r)
    else: old.update([plan(ids[0], show)])
    open(f, 'w').write('{\n' + ',\n'.join(f'"{k}": ' + json.dumps(old[k], separators=(',', ':')) for k in SC['camps'] if k in old) + '\n}\n')
