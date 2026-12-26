#!/usr/bin/env python3
"""Malovaný podklad mapy a drobné kreslené značky (hory, lesy, tráva, kaktusy…).
Vyrobí data/base/biomes.webp a data/base/marks.json.

Vstupy (složka zadaná prvním argumentem):
  eco.pkl  – typy krajiny z RESOLVE Ecoregions 2017 (CC BY 4.0), předem vyříznuté pro Ameriku
  dem/x_y.png – výšky, dlaždice terrarium přiblížení 5 (Terrain Tiles, AWS Open Data)
Potřebuje: numpy, scipy, Pillow. Spuštění: python3 scripts/build_land.py <složka>"""
import json, math, os, pickle, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
SRC = sys.argv[1]; R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
W0, E0, S0, N0 = -180, -10, -6, 84                                  # výřez
my = lambda la: math.log(math.tan(math.pi / 4 + math.radians(la) / 2))
W = 2048; K = W / (E0 - W0); H = round((my(N0) - my(S0)) * 180 / math.pi * K)
X = lambda lo: (lo - W0) * K
Y = lambda la: (my(N0) - my(max(-84, min(84.5, la)))) * 180 / math.pi * K
lat = np.degrees(2 * np.arctan(np.exp(my(N0) - np.arange(H) / K * math.pi / 180)) - math.pi / 2)

# druh krajiny: číslo -> (barva, značka)
KIND = {1: ('#7d9f6a', 'jungle'), 2: ('#b5b06c', 'palm'), 3: ('#8ba46c', 'conifer'), 4: ('#a5b77b', 'leaf'), 5: ('#7f9b78', 'conifer'), 6: ('#7c967c', 'spruce'), 7: ('#c9bd7c', 'grass'),
        8: ('#dcc98a', 'grass'), 9: ('#a3b88a', 'reed'), 10: ('#cdbd8c', 'grass'), 11: ('#b4bca2', 'tundra'), 12: ('#c8b577', 'oak'), 13: ('#dcb583', 'cactus'), 14: ('#7fa189', 'reed'),
        20: ('#eef1ea', None), 21: ('#cfc097', 'sage'), 22: ('#dc9f6c', 'butte'), 23: ('#d9b078', 'saguaro'), 24: ('#e2c28e', 'agave'), 25: ('#9db486', 'pine')}
SPECIAL = {'Rock and Ice': 20, 'Great Basin shrub steppe': 21, 'Snake-Columbia shrub steppe': 21, 'Wyoming Basin shrub steppe': 21, 'Colorado Plateau shrublands': 22, 'Sonoran desert': 23,
           'Mojave desert': 24, 'Chihuahuan desert': 24, 'Baja California desert': 23, 'Everglades flooded grasslands': 9, 'Southeast US conifer savannas': 25, 'Piney Woods': 25, 'Atlantic coastal pine barrens': 25}
eco = pickle.load(open(f'{SRC}/eco.pkl', 'rb'))
im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im); items = []
for b, name, realm, ps in eco:
    k = SPECIAL.get(name, int(b))
    for q, ar in ps:
        if ar > 0: items.append((abs(ar), k, q))                    # vnější obrysy (díry vyplní krajina, která v nich leží)
for ar, k, q in sorted(items, key=lambda x: -x[0]): d.polygon([(X(max(-181, p[0])), Y(p[1])) for p in q], fill=k)
cls = np.asarray(im).copy(); land = cls > 0
near = ndi.distance_transform_edt(~land, return_distances=False, return_indices=True); cls = cls[near[0], near[1]]

# výšky
Z = 5; n = 2 ** Z * 256; dem = np.zeros((17 * 256, 16 * 256), 'f4')
for x in range(16):
    for y in range(1, 18):
        a = np.asarray(Image.open(f'{SRC}/dem/{x}_{y}.png').convert('RGB')).astype('f4'); dem[(y - 1) * 256:y * 256, x * 256:(x + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
lon = W0 + np.arange(W) / K; dx = (lon + 180) / 360 * n; dy = (1 - np.log(np.tan(math.pi / 4 + np.radians(lat) / 2)) / math.pi) / 2 * n - 256
gy, gx = np.meshgrid(dy, dx, indexing='ij'); h = ndi.map_coordinates(dem, [gy, gx], order=1, mode='nearest')
lo, hi = ndi.minimum_filter(ndi.gaussian_filter(h, 1), 9), ndi.maximum_filter(ndi.gaussian_filter(h, 1), 9); rough = np.where(land, hi - np.maximum(lo, 0), 0)

# malba: barvy se do sebe vpíjejí, okraje jsou lehce rozechvělé
rng = np.random.default_rng(7)
noise = lambda s: (lambda a: (a - a.mean()) / a.std())(ndi.gaussian_filter(rng.standard_normal((H, W)).astype('f4'), s, mode='wrap'))
yy, xx = np.mgrid[0:H, 0:W]; warp = [np.clip(yy + noise(9) * 5 + noise(3) * 1.6, 0, H - 1).astype(int), np.clip(xx + noise(9) * 5 + noise(3) * 1.6, 0, W - 1).astype(int)]
pal = np.zeros((32, 3), 'f4')
for k, (c, _) in KIND.items(): pal[k] = [int(c[i:i + 2], 16) for i in (1, 3, 5)]
rgb = pal[cls[warp[0], warp[1]]]
rgb = np.stack([0.65 * ndi.gaussian_filter(rgb[..., i], 4.5) + 0.35 * ndi.gaussian_filter(rgb[..., i], 14) for i in range(3)], -1)
up = np.clip((h - 900) / 2400, 0, 1)[..., None]; rgb = rgb * (1 - 0.24 * up) + np.array([224, 205, 170]) * 0.24 * up        # výš v horách světlejší a teplejší
snow = np.clip((ndi.gaussian_filter(h, 2.5) - (4300 - np.clip(lat, 20, 70)[:, None] * 42)) / 700, 0, 1)[..., None]; rgb = rgb * (1 - 0.55 * snow) + np.array([245, 246, 241]) * 0.55 * snow
rgb *= (1 + 0.022 * noise(26) + 0.016 * noise(7))[..., None]
# plastický reliéf: světlo od severozápadu, velké tvary pohoří a drobnější hřebeny (stejně jako mořské dno v build_ocean.py)
def shade(sig, k):
    q = ndi.gaussian_filter(np.maximum(h, 0), sig); gy, gx = np.gradient(q); m = 111320 * np.cos(np.radians(lat))[:, None] / K; sx, sy = gx / m * k, gy / m * k
    return (0.55 * sx + 0.55 * sy + 0.63) / np.sqrt(sx * sx + sy * sy + 1) / 0.63 - 1
sh = np.clip(shade(0.9, 17) * 0.62 + shade(3.2, 24) * 0.5, -0.6, 0.6)[..., None]
rgb = np.where(sh > 0, rgb + (np.array([255, 249, 226]) - rgb) * sh * 0.72, rgb * (1 + sh * np.array([0.78, 0.7, 0.6])))
fade = np.minimum(1, np.minimum((W - 1 - xx) / (18 * K), (lat[:, None] - S0) / 11)); fade = np.clip(np.minimum(fade, yy / 40), 0, 1); fade = fade * fade * (3 - 2 * fade)
out = np.dstack([np.clip(rgb, 0, 255), fade * 255]).astype('u1')
Image.fromarray(out, 'RGBA').save(f'{R}/data/base/biomes.webp', quality=74, alpha_quality=60, method=6)

# značky: rovnoměrné rozmístění ve stupních přiblížení, aby jich na obrazovce bylo pořád stejně
MIN = 2.4; names = ['mount', 'peak', 'hill'] + sorted({m for _, m in KIND.values() if m} | {'wave'}); marks = {}; grid = {}
def put(kind, x, y, z): marks.setdefault((kind, z), []).append((x, y))
pts = []; edge = ndi.binary_erosion(land, iterations=2)
STEPS = [(2, 23), (3, 24), (4, 25), (5, 27)]
full = 512 / 360 / K                                                  # body mapy na jeden bod obrázku při přiblížení 0
for z, gap in STEPS:
    r = gap / (full * 2 ** z)                                          # rozestup v bodech obrázku
    cell = r; occ = {}
    for x, y in pts: occ.setdefault((int(x // cell), int(y // cell)), []).append((x, y))
    cand = rng.random((int(W * H / (r * r) * 9), 2)) * [W, H]
    if z < 4: # napřed nejvyšší hory, ať jsou na správném místě
        pk = np.argwhere((rough == ndi.maximum_filter(rough, max(3, int(r)))) & (rough > 1100)); pk = pk[np.argsort(-rough[pk[:, 0], pk[:, 1]])]; cand = np.vstack([pk[:, ::-1] + 0.5, cand])
    for x, y in cand:
        i, j = int(y), int(x)
        if not land[i, j] or lat[i] > 82.5 or lat[i] < 8 or lon[j] > -14: continue
        if r > 3 and not edge[i, j]: continue
        a, b = int(x // cell), int(y // cell)
        if any((x - u) ** 2 + (y - v) ** 2 < r * r for p in (-1, 0, 1) for q in (-1, 0, 1) for u, v in occ.get((a + p, b + q), ())): continue
        k, ru = cls[i, j], rough[i, j]
        m = 'peak' if ru > 1900 else 'mount' if ru > 1050 else 'hill' if ru > 620 and rng.random() < 0.55 else KIND[k][1]
        if k == 20: m = 'mount' if ru > 900 and lon[j] < -55 else None
        if m in ('grass', 'tundra', 'sage') and rng.random() < 0.3: m = None
        occ.setdefault((a, b), []).append((x, y)); pts.append((x, y))
        if m: put(m, x, y, z)
sea = ndi.distance_transform_edt(~land)
for z, gap, far in ((2, 74, 24), (3, 80, 14), (4, 90, 8)):
    r = gap / (full * 2 ** z); got = []
    for x, y in rng.random((int(W * H / (r * r) * 3), 2)) * [W, H]:
        i, j = int(y), int(x)
        if sea[i, j] < far or lat[i] > 74 or lat[i] < 9 or lon[j] > -40: continue
        if all((x - u) ** 2 + (y - v) ** 2 > r * r for u, v in got): got.append((x, y)); put('wave', x, y, z)
data = {'k': names, 'm': []}; tot = 0
for (kind, z), p in sorted(marks.items(), key=lambda a: (a[0][1], names.index(a[0][0]))):
    flat = []; last = (0, 0)
    for x, y in sorted(p):
        c = (round((W0 + x / K) * 20), round(float(np.interp(y, np.arange(H), lat)) * 20)); flat += [c[0] - last[0], c[1] - last[1]]; last = c      # přesnost 0,05° stačí, ukládají se rozdíly
    data['m'].append([names.index(kind), z, flat]); tot += len(p)
json.dump(data, open(f'{R}/data/base/marks.json', 'w'), separators=(',', ':'))
print(W, H, 'značek', tot, {f'{k}{z}': len(p) for (k, z), p in marks.items()}, [(f, os.path.getsize(f'{R}/data/base/{f}') // 1000) for f in ('biomes.webp', 'marks.json')])
