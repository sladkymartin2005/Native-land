#!/usr/bin/env python3
"""Ostrý podklad mapy: dlaždice data/tiles/<přiblížení>/<x>_<y>.webp (512 bodů, jedna dlaždice = 256 bodů obrazovky, tedy ostré i na Retině).
Barva země vychází ze skutečné vegetace na družicových snímcích a z nadmořské výšky, hory a údolí jsou stínované ze skutečných výšek.

Vstupy (složka zadaná prvním argumentem):
  dem5 … dem9/x_y.png – výšky a hloubky, dlaždice terrarium (Terrain Tiles, AWS Open Data)
  dem3, dem4 celý svět; bm/A1.jpg, bm/B1.jpg a bm/w.jpg (5400 × 2700, celá Země) – Blue Marble Next Generation, červenec 2004, 500 m (NASA Earth Observatory, volné dílo)
  ne10/ne_10m_land.geojson, ne_10m_lakes.geojson, ne_10m_glaciated_areas.geojson – Natural Earth (volné dílo)
  cov/<úroveň 2–8>/x_y.npz – podíly lesa, keřů, trávy, polí, holé země, sněhu, vody, mokřadu a mechu v každém bodě (ESA WorldCover 2021 v200, CC BY 4.0), vyrobí scripts/build_cover.py; ocean.npy tamtéž (příkaz more) = co je moře a co jezero
Potřebuje: numpy, scipy, Pillow, shapely. Spuštění: python3 scripts/build_tiles.py <složka> bm, potom 2 3 4 5 6 7 8, potom seznam a vysky (ukazka L x y šířka výška soubor = zkušební výřez)"""
import functools, json, math, os, sys, multiprocessing as mp
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from shapely.geometry import box, shape
from shapely.strtree import STRtree
Image.MAX_IMAGE_PIXELS = None
SRC = sys.argv[1]; R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = os.environ.get('OUT', f'{R}/data/tiles')
T, TOP, M = 512, 8, 48                                                # velikost dlaždice, nejvyšší úroveň, okraj na rozmazání
hx = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], 'f4') / 255

def prepare():
    """oba díly snímku vedle sebe, výřez 180–50° z. d. a 84–0° s. š."""
    a = [np.asarray(Image.open(f'{SRC}/bm/{n}.jpg').crop((0, 1440, 21600 if n == 'A1' else 9600, 21600))) for n in ('A1', 'B1')]
    np.save(f'{SRC}/bm/na.npy', np.concatenate(a, 1))

@functools.lru_cache(900)
def png(z, x, y):
    f = f'{SRC}/dem{z}/{x}_{y}.png'
    if not os.path.exists(f): return None
    a = np.asarray(Image.open(f).convert('RGB')).astype('f4'); return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

@functools.lru_cache(700)
def quad(L, x, y):
    """výšky čtverce 256 bodů v síti úrovně L (= dlaždice terrarium L + 1); chybějící se dopočítá z nižší úrovně"""
    n = 2 ** (L + 1); x %= n
    if y < 0 or y >= n: return np.full((256, 256), -3000, 'f4')
    a = png(L + 1, x, y)
    if a is not None: return a
    if L == 6:
        q = [[png(8, 2 * x + i, 2 * y + j) for i in (0, 1)] for j in (0, 1)]
        if all(v is not None for r in q for v in r): b = np.block(q); return b.reshape(256, 2, 256, 2).mean((1, 3))
    if L == 4: return np.full((256, 256), -3000, 'f4')
    if L < 4: b = np.block([[quad(L + 1, 2 * x + i, 2 * y + j) for i in (0, 1)] for j in (0, 1)]); return b.reshape(256, 2, 256, 2).mean((1, 3))
    x0, y0 = x % 2 * 128, y % 2 * 128; w = window(L - 1, (x // 2) * 256 + x0 - 4, (y // 2) * 256 + y0 - 4, 136, 136)
    return ndi.zoom(w, 2, order=1, grid_mode=True, mode='nearest')[8:264, 8:264]

def window(L, x0, y0, w, h):
    out = np.empty((h, w), 'f4')
    for j in range(y0 // 256, (y0 + h - 1) // 256 + 1):
        for i in range(x0 // 256, (x0 + w - 1) // 256 + 1):
            q = quad(L, i, j); a, b = max(x0, i * 256), min(x0 + w, i * 256 + 256); c, d = max(y0, j * 256), min(y0 + h, j * 256 + 256)
            out[c - y0:d - y0, a - x0:b - x0] = q[c - j * 256:d - j * 256, a - i * 256:b - i * 256]
    return out

SHAPES = {}
def load_shapes():
    for k, f in (('land', 'ne_10m_land'), ('lakes', 'ne_10m_lakes'), ('ice', 'ne_10m_glaciated_areas')):
        P = []
        for x in json.load(open(f'{SRC}/ne10/{f}.geojson'))['features']:
            if not x['geometry']: continue
            g = shape(x['geometry']); g = g if g.is_valid else g.buffer(0)
            for p in getattr(g, 'geoms', [g]):
                if p.geom_type != 'Polygon': continue
                if p.area < 60: P.append(p); continue
                b = p.bounds                                         # velké pevniny rozřezat, aby výřez dlaždice trval chvilku
                for i in range(math.floor(b[0] / 6), math.ceil(b[2] / 6)):
                    for j in range(math.floor(b[1] / 6), math.ceil(b[3] / 6)):
                        q = p.intersection(box(i * 6, j * 6, i * 6 + 6, j * 6 + 6))
                        P += [v for v in getattr(q, 'geoms', [q]) if v.geom_type == 'Polygon' and v.area > 0]
        SHAPES[k] = (P, STRtree(P))

def mask(kind, L, x0, y0, w, h, ss=3):
    """podíl plochy v každém bodě 0–1 (vyhlazené okraje)"""
    n = 2 ** L * T; lo = lambda x: x / n * 360 - 180; la = lambda y: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n)))); P, tree = SHAPES[kind]
    im = Image.new('L', (w * ss, h * ss), 0); d = ImageDraw.Draw(im); b = box(lo(x0 - 2), la(y0 + h + 2), lo(x0 + w + 2), la(y0 - 2))
    def ring(c):
        a = np.asarray(c)[:, :2]; X = ((a[:, 0] + 180) / 360 * n - x0) * ss; Y = ((1 - np.arcsinh(np.tan(np.radians(np.clip(a[:, 1], -85, 85)))) / math.pi) / 2 * n - y0) * ss
        return np.stack([X, Y], 1).ravel().tolist()
    for i in tree.query(b):
        g = P[i].intersection(b)
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type != 'Polygon' or q.is_empty: continue
            d.polygon(ring(q.exterior.coords), fill=255)
            for r in q.interiors: d.polygon(ring(r.coords), fill=0)
    return np.asarray(im).reshape(h, ss, w, ss).mean((1, 3), dtype='f4') / 255

@functools.lru_cache(2)
def marble(world): return np.asarray(Image.open(f'{SRC}/bm/w.jpg').convert('RGB')) if world else np.load(f'{SRC}/bm/na.npy', mmap_mode='r')
def satellite(L, x0, y0, w, h):
    """podrobný snímek Severní Ameriky, mimo jeho výřez hrubší snímek celé Země"""
    lo = (x0 + np.arange(w) + .5) / (2 ** L * T) * 360 - 180
    if L < 4: return sample(L, x0, y0, w, h, 1)
    k = sm(-53, -50.4, lo); return sample(L, x0, y0, w, h, 0) if k.max() == 0 else sample(L, x0, y0, w, h, 1) if k.min() == 1 else lerp(sample(L, x0, y0, w, h, 0), sample(L, x0, y0, w, h, 1), np.broadcast_to(k, (h, w)))
def sample(L, x0, y0, w, h, world):
    BW, BN, BK = (-180, 90, 15) if world else (-180, 84, 240); n = 2 ** L * T; A = marble(world); lo = (x0 + np.arange(w) + .5) / n * 360 - 180; la = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * (y0 + np.arange(h) + .5) / n))))
    X, Y = (lo - BW) * BK - .5, (BN - la) * BK - .5; k = max(1, int(360 / n * BK)); X, Y = np.clip(X, 0, A.shape[1] - 2), np.clip(Y, 0, A.shape[0] - 2)
    a, b, c, d = int(X[0]), int(X[-1]) + 2, int(Y[0]), int(Y[-1]) + 2; s = A[c:d:k, a:b:k].astype('f4') / 255
    gy, gx = np.meshgrid((Y - c) / k, (X - a) / k, indexing='ij'); return np.stack([ndi.map_coordinates(ndi.gaussian_filter(s[..., i], .7), [gy, gx], order=1, mode='nearest') for i in range(3)], -1)

# ---------- barvy ----------
# svěží nížina, les, step, poušť; každá se s výškou mění do okrové, hnědé a šedé jako ve školním atlase, jen tlumeně
RAMP = lambda *c: ([0, 300, 900, 1700, 2600, 3500, 4600], np.array([hx(v) for v in c]))
WET = RAMP('#8fa67c', '#9bae80', '#b3b583', '#bda878', '#a98d68', '#9c8871', '#b9b2a6')
DRY = RAMP('#c5c092', '#cdc293', '#d2bc8d', '#cbab80', '#ba9770', '#a78c74', '#b9b0a3')
SAND = RAMP('#dcccA5', '#dcc69c', '#d8b88c', '#cda57d', '#ba906c', '#a68673', '#b8aea2')
TUNDRA = RAMP('#a9b295', '#b0b596', '#b5b093', '#ada189', '#a2947f', '#9c9284', '#b7b2a9')
WOOD = RAMP('#6f8a60', '#738c62', '#7a8d64', '#7f8d68', '#83906f', '#8f9680', '#a5a89a')          # listnatý a jižní les
TAIGA = RAMP('#667f66', '#69806a', '#6d816a', '#70816b', '#768570', '#868f82', '#a0a59b')         # jehličnatý les severu a hor
ROCK = RAMP('#cbbd9b', '#cbb996', '#c5af8e', '#b9a288', '#ab9a87', '#a79d92', '#b6b1aa')
SEA = ([0, 40, 130, 400, 1500, 3000, 4500, 6000, 8000], np.array([hx(v) for v in ('#a3c0ba', '#8fb1af', '#739ba0', '#58828c', '#456c79', '#375a69', '#2b4a59', '#213c4a', '#182d39')]))
ramp = lambda r, h: np.stack([np.interp(h, r[0], r[1][:, i]) for i in range(3)], -1)
sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
lerp = lambda a, b, k: a + (b - a) * (k[..., None] if np.ndim(k) == 2 else k)

@functools.lru_cache(40)
def cov(L, x, y):
    f = f'{SRC}/cov/{L}/{x}_{y}.npz'; return np.load(f)['a'] if os.path.exists(f) else None
@functools.lru_cache(1)
def ocean(): return np.load(f'{SRC}/cov/ocean.npy', mmap_mode='r')
def cover(L, x0, y0, w, h):
    """skutečný porost v každém bodě (podíly 0–1), moře zvlášť od jezer; za okrajem mapy porostu vrátí None"""
    o = np.zeros((h, w, 9), 'f4'); ok = np.zeros((h, w), bool)
    for j in range(y0 // T, (y0 + h - 1) // T + 1):
        for i in range(x0 // T, (x0 + w - 1) // T + 1):
            q = cov(L, i, j)
            if q is None: continue
            a, b = max(x0, i * T), min(x0 + w, i * T + T); c, d = max(y0, j * T), min(y0 + h, j * T + T); s = np.s_[c - y0:d - y0, a - x0:b - x0]; o[s] = q[c - j * T:d - j * T, a - i * T:b - i * T] / 16; ok[s] = True
    if not ok.any(): return None
    k = 2. ** (6 - L); O = ocean(); X = np.clip(((x0 + np.arange(w) + .5) * k).astype(int), 0, O.shape[1] - 1); Y = np.clip(((y0 + np.arange(h) + .5) * k).astype(int), 0, O.shape[0] - 1); return o, ok, O[np.ix_(Y, X)] > 0

def relief(h, px, base, fine, broad):
    """stínování ve dvou měřítkách: světlo hlavně od severozápadu, trochu od západu a severu, aby byly vidět hřebeny všech směrů"""
    o = 0
    for sig, k, w in ((.55, base, fine), (3.2, base * 1.55, broad), (9, base * 2.1, broad * .55)):
        q = ndi.gaussian_filter(h, sig); gy, gx = np.gradient(q); sx, sy = gx / px * k, gy / px * k; nrm = np.sqrt(sx * sx + sy * sy + 1)
        for dx, dy, v in ((.60, .60, .66), (.85, 0, .18), (0, .85, .16)): o = o + w * v * (((dx * sx + dy * sy + .62) / nrm) / .62 - 1)
    return o

def paint(L, x0, y0, w, h):
    X0, Y0, W, H = x0 - M, y0 - M, w + 2 * M, h + 2 * M; n = 2 ** L * T
    e = window(L, X0, Y0, W, H); la = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * (Y0 + np.arange(H) + .5) / n))))[:, None]; px = 40075016 / n * np.cos(np.radians(la))
    land, lake, ice = mask('land', L, X0, Y0, W, H), mask('lakes', L, X0, Y0, W, H), mask('ice', L, X0, Y0, W, H, 2); wet = (land < .98) | (lake > .02); C = cover(L, X0, Y0, W, H)
    if C:
        lo = ((X0 + np.arange(W) + .5) / n * 360 - 180)[None, :]; C, ok, deep = C; ok = ok & (la > 6.2) & (la < 82.6) & (lo < -51.2); water = C[..., 6]; land = np.where(ok, np.where(deep, 1 - water, 1), land); lake = np.where(ok, np.where(deep, 0, water), lake); C = np.where(ok[..., None], C, 0); ice = np.where(ok, np.maximum(C[..., 5], ice * (C[..., 4] < .3)), ice)
    s = satellite(L, X0, Y0, W, H); wet = wet | (land < .5) | (lake > .6); near = ndi.binary_dilation(wet, iterations=2)
    if near.any() and not near.all(): i = ndi.distance_transform_edt(near, return_distances=False, return_indices=True); s = s[i[0], i[1]]          # barva vody nesmí obarvit břeh
    r, g, b = s[..., 0], s[..., 1], s[..., 2]; v = .3 * r + .59 * g + .11 * b
    green = sm(-.06, .17, (g - r) / (g + r + .02)); lush = np.clip(green * .75 + sm(.34, .16, v) * .45, 0, 1); sand = sm(.36, .62, v) * (1 - green) * sm(56, 47, la); cold = sm(57, 66, la + sm(300, 1500, e) * 3)
    z = np.maximum(e, 0); c = lerp(ramp(DRY, z), ramp(SAND, z), sand); c = lerp(c, ramp(WET, z), lush); c = lerp(c, ramp(TUNDRA, z), cold * (1 - .55 * lush))
    red = np.clip((r - b) / (v + .05) - .62, 0, .6) * sand; c = c * (1 + red[..., None] * np.array([.12, -.10, -.22]))
    v = np.minimum(v, .62); vs = ndi.gaussian_filter(v, 14); c = c * (1 + np.clip((v - vs) / (vs + .10), -.5, .6) * .20)[..., None]                                          # skutečná kresba krajiny: lesy, pole, solné pánve
    if C is not None:                                                  # skutečný porost: les ztmaví svahy, holá země je světlejší, mokřad chladnější; pole se kreslí jako tráva, kterou bývala, a dnešní sady v rovině mezi nimi taky
        tree, bush, bare, marsh = np.moveaxis(C[..., [0, 1, 4, 7]] * sm(6.2, 9.5, la)[..., None], -1, 0); tree = tree * (1 - .85 * sm(.12, .4, ndi.gaussian_filter(C[..., 3], 9)) * sm(16, 5, ndi.generic_gradient_magnitude(ndi.gaussian_filter(z, 2), ndi.sobel) / 8)); near = ndi.gaussian_filter(tree, 1.1); tree = np.clip(tree * 1.35 - near * .35, 0, 1)
        wood = lerp(ramp(WOOD, z), ramp(TAIGA, z), sm(44, 56, la + sm(900, 2600, z) * 9)); c = lerp(c, wood * (.93 + .5 * np.clip(v - .16, -.08, .2))[..., None], tree * .74)
        c = lerp(c, c * np.array([.93, .945, .87]), bush * .8); c = lerp(c, lerp(c, ramp(ROCK, z), .42 * sm(1500, 3000, z)) * 1.035, bare * .8); c = lerp(c, c * np.array([.86, .93, .92]), marsh * .8)
    white = ice; snow = sm(0, 1, (ndi.gaussian_filter(z, 1.2) - (5150 - np.clip(la, 20, 72) * 48)) / 800) * .62
    if C is not None: snow = snow * (1 - .8 * C[..., 0]) * np.where(ok, .55, 1)
    c = lerp(c, hx('#eef0ec'), np.clip(np.maximum(white, snow), 0, 1) * .92)
    c = lerp(c.mean(-1, keepdims=True), c, .80) * 1.03                 # tlumený tisk, aby zůstaly čitelné barvy území
    k = {2: 26, 3: 18, 4: 11.5, 5: 7.2, 6: 4.6, 7: 3.0, 8: 2.1}[L]; zz = np.maximum(e, -20)
    sh = relief(zz, px, k, .62, .42)
    ridge = (zz - ndi.gaussian_filter(zz, 5)) / px * k; big = (zz - ndi.gaussian_filter(zz, 14)) / px * k; sh = np.clip(sh * .78 + np.clip(ridge * .34, -.22, .20) + np.clip(big * .07, -.16, .12), -.68, .62)
    snowy = np.clip(np.maximum(white, snow), 0, 1)
    dark = np.clip(-sh, 0, 1)[..., None]; lite = np.clip(sh, 0, 1)[..., None]
    c = c * (1 - dark * lerp(np.array([.86, .80, .66]), np.array([.62, .50, .34]), snowy)); c = c + (np.array([1.0, .975, .90]) - c) * lite * .78
    if (lake > .01).any(): g = ndi.gaussian_filter(lake, 2.2); deepw = sm(.62, 1, ndi.gaussian_filter(lake, 14)); c = lerp(c, lerp(lerp(hx('#86aeb3'), hx('#5f8f9d'), sm(.55, 1, g)), hx('#4c7c8d'), deepw), sm(.12, .72, lake)); e = np.where(lake > .5, np.maximum(e, 0), e)          # jezera a široké řeky, uprostřed tmavší
    # moře: barva podle hloubky, tvary dna
    if (land < .999).any():
        if L == TOP: a, b = X0 // 2 - 1, Y0 // 2 - 1; q = np.repeat(np.repeat(window(L - 1, a, b, W // 2 + 4, H // 2 + 4), 2, 0), 2, 1)[Y0 - 2 * b:Y0 - 2 * b + H, X0 - 2 * a:X0 - 2 * a + W]; e = np.where(land < .5, ndi.gaussian_filter(np.minimum(q, 0), 1.4), e)          # nejpodrobnější hloubky mají u hranic států díry, o úroveň hrubší jsou celé
        pole = sm(76, 83, la); d = np.clip(-ndi.gaussian_filter(e, .8), 0, 8000); d = d + (2900 - d) * pole; q = ramp(SEA, d); kk = {2: 15, 3: 12, 4: 9, 5: 7, 6: 5, 7: 4, 8: 3}[L]; f = np.clip(relief(ndi.gaussian_filter(np.minimum(e, 0), 1.2 + (L > 5) * (L - 4)), px, kk, .5, .5) * .75 * (1 - pole), -.55, .5)[..., None]                                          # u pólu se obrázek sbíhá do bodu, proto tam dno nemá kresbu
        q = np.where(f > 0, q + (np.array([.80, .88, .88]) - q) * f * .42, q * (1 + f * .62)); far = ndi.distance_transform_edt(land < .5); q = q + (hx('#b3ccc4') - q) * (np.exp(-far / 2.6) * .42)[..., None]
        c = lerp(q, c, land); rim = np.clip(1 - np.abs(land - .5) * 2, 0, 1) if L > 2 else 0; c = c * (1 - .42 * rim[..., None]) if L > 2 else c
    return np.clip(c[M:-M, M:-M], 0, 1)

def pole(L, c):
    """poslední řádky u severního okraje přejdou do jedné barvy; mapa z nich dopočítává čepičku pólu a jinak by z nich byly paprsky"""
    n = np.pi - (np.arange(T) + .5) / (T * 2 ** L) * 2 * np.pi; lat = np.degrees(np.arctan(np.sinh(n))); k = np.clip((lat - 84.0) / .85, 0, 1); k = (k * k * (3 - 2 * k))[:, None, None]
    return c * (1 - k) + np.array([57, 91, 107]) / 255 * k
def tile(q):
    L, x, y = q; f = f'{OUT}/{L}/{x}_{y}.webp'; c = paint(L, x * T, y * T, T, T)
    if y == 0: c = pole(L, c)
    Image.fromarray((c * 255 + .5).astype('u1')).save(f, quality=68 if L == TOP else 74, method=5); return os.path.getsize(f)

def wanted(L):
    """úrovně 2 a 3 celá Země, 4 a 5 Severní Amerika s okolím, výš jen pevnina: na širém moři stačí hrubší dlaždice; na severu je mapa roztažená, proto tam úroveň 8 není potřeba"""
    if L < 4: return [(L, x, y) for y in range(2 ** L) for x in range(2 ** L)]
    n = 2 ** L; X = lambda lo: (lo + 180) / 360 * n; Y = lambda la: (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n; Q = [(x, y) for y in range(int(Y(84)), int(Y(-6)) + 1) for x in range(0, int(X(-10)) + 1)]
    if L <= 5: return [(L, *q) for q in Q]
    P, tree = SHAPES['land']; o = []
    for x, y in Q:
        la = lambda v: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * v / n)))); b = box(x / n * 360 - 180, la(y + 1), (x + 1) / n * 360 - 180, la(y))
        if b.bounds[0] >= -51.5 or b.bounds[1] < 6 or b.bounds[1] > {6: 83.7, 7: 72, 8: 60.5}[L]: continue
        if any(P[i].intersects(b) for i in tree.query(b)): o.append((L, x, y))
    return o

if __name__ == '__main__':
    if sys.argv[2] == 'bm': prepare(); sys.exit()
    if sys.argv[2] == 'seznam':                                       # které dlaždice úrovní 6 a 7 existují: {řádek: [od, do, od, do…]}; v = otisk celé sady
        import hashlib; idx, m = {}, hashlib.md5()
        for L in sorted(os.listdir(OUT)):
            if not L.isdigit(): continue
            rows = {}
            for f in sorted(os.listdir(f'{OUT}/{L}')): x, y = map(int, f[:-5].split('_')); rows.setdefault(y, []).append(x); m.update(open(f'{OUT}/{L}/{f}', 'rb').read())
            idx[L] = {y: [v for i, x in enumerate(sorted(X)) for v in ([x] if x - 1 not in X else []) + ([x] if x + 1 not in X else [])] for y, X in sorted(rows.items())}
        json.dump({'v': m.hexdigest()[:8], **idx}, open(f'{OUT}/index.json', 'w'), separators=(',', ':')); sys.exit()
    if sys.argv[2] == 'vysky':                                        # výšky pro 3D a práci bez internetu: data/heights/<úroveň 2–6>, moře = 0, bezztrátově v krocích po několika metrech
        H = f'{R}/data/heights'; idx = {}; total = 0
        for z, step in ((2, 20), (3, 20), (4, 12), (5, 8), (6, 6)):
            n = 2 ** z; os.makedirs(f'{H}/{z}', exist_ok=True); rows = {}
            for y in range(int(n * .04), int(n * .54) + 1):
                for x in range(0, int(n * .48) + 1):
                    a = quad(z - 1, x, y); a = np.where(a > 1, np.round(np.maximum(a, 0) / step) * step, 0).astype('i4') + 32768
                    if a.max() < 32768 + step * 2: continue
                    Image.fromarray(np.dstack([a >> 8, a & 255, a * 0]).astype('u1')).save(f'{H}/{z}/{x}_{y}.webp', lossless=True, quality=60, method=4); total += os.path.getsize(f'{H}/{z}/{x}_{y}.webp'); rows.setdefault(y, []).append(x)
            idx[z] = {y: [v for x in X for v in ([x] if x - 1 not in X else []) + ([x] if x + 1 not in X else [])] for y, X in rows.items()}; print(z, sum(map(len, rows.values())), total // 1000, 'kB', flush=True)
        json.dump(idx, open(f'{H}/index.json', 'w'), separators=(',', ':')); sys.exit()
    load_shapes()
    if sys.argv[2] == 'more':                                         # co je moře (a pás 5 bodů kolem něj): voda jinde je jezero nebo řeka
        w, h = 23, 31; O = np.zeros((h * T, w * T), 'u1')
        for j in range(h):
            for i in range(w): O[j * T:j * T + T, i * T:i * T + T] = mask('land', 6, i * T, j * T, T, T, 1) < .5
        np.save(f'{SRC}/cov/ocean.npy', ndi.binary_dilation(O, iterations=5).astype('u1')); sys.exit()
    if sys.argv[2] == 'ukazka': L, a, b, c, d = map(int, sys.argv[3:8]); Image.fromarray((paint(L, a, b, c, d) * 255).astype('u1')).save(sys.argv[8], quality=92); sys.exit()
    for L in map(int, sys.argv[2:]):
        os.makedirs(f'{OUT}/{L}', exist_ok=True); W = wanted(L)
        if os.environ.get('BREH'): W = [q for q in W if mask('land', L, q[1] * T, q[2] * T, T, T, 1).min() < .5]          # jen dlaždice s mořem
        with mp.get_context('fork').Pool(int(os.environ.get('CPU', 3))) as p: s = p.map(tile, W, chunksize=4)
        print(L, len(W), 'dlaždic', sum(s) // 1000, 'kB', flush=True)
