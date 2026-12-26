#!/usr/bin/env python3
"""Mořské dno pod mapou: barva podle skutečné hloubky a jemně stínovaný reliéf dna. Vyrobí data/base/ocean.webp.

Vstup: složka s dem/x_y.png – výšky a hloubky, dlaždice terrarium přiblížení 5 (Terrain Tiles, AWS Open Data; hloubky ETOPO1, NOAA).
Potřebuje numpy, scipy, Pillow. Spuštění: python3 scripts/build_ocean.py <složka>. Výřez je stejný jako u biomes.webp."""
import json, math, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
SRC = sys.argv[1]; R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
W0, E0, S0, N0 = -180, -10, -6, 84
my = lambda la: math.log(math.tan(math.pi / 4 + math.radians(la) / 2))
W = 2048; K = W / (E0 - W0); H = round((my(N0) - my(S0)) * 180 / math.pi * K)
lat = np.degrees(2 * np.arctan(np.exp(my(N0) - np.arange(H) / K * math.pi / 180)) - math.pi / 2)
Z = 5; n = 2 ** Z * 256; dem = np.zeros((17 * 256, 16 * 256), 'f4')
for x in range(16):
    for y in range(1, 18):
        a = np.asarray(Image.open(f'{SRC}/dem/{x}_{y}.png').convert('RGB')).astype('f4'); dem[(y - 1) * 256:y * 256, x * 256:(x + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
dem = ndi.gaussian_filter(dem, 1.2)
lon = W0 + np.arange(W) / K; dx = (lon + 180) / 360 * n; dy = (1 - np.log(np.tan(math.pi / 4 + np.radians(lat) / 2)) / math.pi) / 2 * n - 256
gy, gx = np.meshgrid(dy, dx, indexing='ij'); h = ndi.map_coordinates(dem, [gy, gx], order=1, mode='nearest')

# barva podle hloubky: mělčiny světlejší, příkopy skoro v barvě smrku
hx = lambda c: [int(c[i:i + 2], 16) for i in (1, 3, 5)]
STOPS = [(0, '#6fb0a6'), (60, '#549b97'), (200, '#3b8085'), (900, '#296a73'), (2500, '#1d5561'), (4200, '#174652'), (5600, '#113743'), (8000, '#0b2832')]
dep = np.clip(-h, 0, 8000); xs = [s[0] for s in STOPS]; col = np.array([hx(s[1]) for s in STOPS], 'f4')
rgb = np.stack([np.interp(ndi.gaussian_filter(dep, 1.4), xs, col[:, i]) for i in range(3)], -1)
# stín a světlo od severozápadu, dvě měřítka: velké tvary a drobné hřbety
def shade(sig, k):
    q = ndi.gaussian_filter(np.minimum(h, 40), sig); gy, gx = np.gradient(q); m = 111320 * np.cos(np.radians(lat))[:, None] / K; sx, sy = gx / m * k, gy / m * k
    nrm = np.sqrt(sx * sx + sy * sy + 1); return (0.55 * sx + 0.55 * sy + 0.63) / nrm / 0.63 - 1
s = np.clip(shade(1.1, 16) * 0.55 + shade(4, 26) * 0.6, -0.62, 0.62)[..., None]
rgb = np.where(s > 0, rgb + (np.array([190, 226, 214]) - rgb) * s * 0.42, rgb * (1 + s * 0.62))
rng = np.random.default_rng(3); g = ndi.gaussian_filter(rng.standard_normal((H, W)).astype('f4'), 30); rgb *= (1 + 0.03 * g / g.std())[..., None]
# okraje výřezu splynou s barvou pozadí mapy
BG = np.array(hx('#17414b'), 'f4'); yy, xx = np.mgrid[0:H, 0:W]
f = np.clip(np.minimum(np.minimum(xx / (9 * K), (W - 1 - xx) / (20 * K)), np.minimum((lat[:, None] - S0) / 10, yy / 40)), 0, 1); f = (f * f * (3 - 2 * f))[..., None]
rgb = rgb * f + BG * (1 - f)
# nad pevninou a těsně u břehu je obrázek průhledný, ostré pobřeží kreslí mapa sama
far = ndi.distance_transform_edt(h < 0); al = np.clip((far - 0.6) / 4.5, 0, 1); al = al * al * (3 - 2 * al); al = np.maximum(al, 1 - f[..., 0])
Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).astype('u1'), 'RGBA').save(f'{R}/data/base/ocean.webp', quality=62, alpha_quality=70, method=6)
print(W, H, os.path.getsize(f'{R}/data/base/ocean.webp') // 1000, 'kB')

# obrysy moře rozdělené na výřez (k = 1, mělká voda pod obrázkem) a zbytek světa (k = 0, barva pozadí)
from shapely.geometry import box, mapping, shape
from shapely.ops import unary_union
P = f'{R}/data/base/ocean.geojson'; sea = unary_union([shape(f['geometry']).buffer(0) for f in json.load(open(P))['features']]); cut = box(W0, S0, E0, N0)
rnd = lambda c: [round(c[0], 3), round(c[1], 3)] if isinstance(c[0], (int, float)) else [rnd(q) for q in c]
out = [{'type': 'Feature', 'properties': {'k': k}, 'geometry': {'type': g['type'], 'coordinates': rnd(g['coordinates'])}} for k, g in ((1, mapping(sea.intersection(cut))), (0, mapping(sea.difference(cut))))]
json.dump({'type': 'FeatureCollection', 'features': out}, open(P, 'w'), separators=(',', ':')); print('ocean.geojson', os.path.getsize(P) // 1000, 'kB')
