"""Úvodní fotka: prodlouží oblohu, vyřízne hory do vlastní vrstvy (nápis je za vrcholky) a uloží media/intro-denali*.webp.

Fotka (volné dílo, NPS / Kent Miller) se stahuje ručně: https://npgallery.nps.gov/AssetDetail/17cb11cd-47da-4f78-b511-5d7ecc99ba62
Použití: python3 scripts/build_intro.py foto.jpg      Potřebuje Pillow, numpy a scipy.
Vypsaný „štít“ a velikost patří do placeTitle() v js/intro.js."""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, E, N, FRONT = 2400, 290, 760, 420   # šířka, přidaná obloha, kde hledat hřeben, výška přední vrstvy pod štítem

im = Image.open(sys.argv[1]).convert('RGB'); im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
a = np.asarray(im).astype(np.float32); H = a.shape[0]; s = a[:N]; yy = np.arange(N)[:, None]

# 1. hřeben = nejlepší souvislá čára po největším svislém skoku barvy; čím výš je první skok, tím spíš je to obloha/hora
g = nd.gaussian_filter(s, (1.5, 2.5, 0)); c14 = np.cumsum(np.pad(g, ((15, 14), (0, 0), (0, 0)), 'edge'), 0); up = (c14[14:N + 14] - c14[:N]) / 14
dn = (c14[28:N + 28] - c14[14:N + 14]) / 14; jump = np.abs(dn - up).sum(-1)
first = np.cumsum(np.maximum(jump - 9, 0), 0); cost = -np.minimum(jump, 40) + np.minimum(first, 900) * .05; cost[:60] = 1e4
M = 7; D = cost[:, 0].copy(); back = np.zeros((N, W), np.int16)
for x in range(1, W):
    c = np.stack([np.roll(D, k) + abs(k) * .35 for k in range(-M, M + 1)]); i = c.argmin(0); D = c[i, np.arange(N)] + cost[:, x]; back[:, x] = i - M
top = np.zeros(W, int); top[-1] = D.argmin()
for x in range(W - 1, 0, -1): top[x - 1] = np.clip(top[x] - back[top[x], x], 0, N - 1)
top = nd.median_filter(top, 5)

# 2. barva oblohy a hory v každém sloupci; okraj se posune přesně tam, kde se obě barvy potkají napůl
def tone(lo, hi, w): return np.stack([nd.gaussian_filter1d(np.array([s[max(0, t + lo):t + hi, x, k].mean() for x, t in enumerate(top)]), w) for k in range(3)], -1)[None]
sky, hill = tone(-26, -10, 6), tone(14, 24, 2); v = hill - sky
al = np.clip(((nd.gaussian_filter(s, (.8, .8, 0)) - sky) * v).sum(-1) / np.maximum((v * v).sum(-1), 60), 0, 1)
near = (yy >= top[None] - 6) & (yy <= top[None] + 18); top = np.where((near & (al > .5)).any(0), (near & (al > .5)).argmax(0), top); top = nd.median_filter(top, 7)
A = np.where(yy >= top[None] + 3, 1., np.where(yy >= top[None] - 3, np.clip((al - .3) / .5, 0, 1), 0.)); A = nd.gaussian_filter(A, .6).astype(np.float32)
fg = s.copy(); e = (A > .02) & (yy < top[None] + 4); fg[e] = np.broadcast_to(tone(5, 12, 2), s.shape)[e]

# 3. obloha nahoru: stejný odstín, slabší přechod a zrno z původní fotky
row = np.stack([np.poly1d(np.polyfit(np.arange(W), a[:40, :, k].mean(0), 3))(np.arange(W)) for k in range(3)], -1)[None]
y = np.arange(-E, 0)[:, None, None]; slope = np.clip((a[70:100].mean((0, 1)) - a[:30].mean((0, 1))) / 70, -.1, .1)
rng = np.random.default_rng(3); grain = a[:60] - nd.gaussian_filter(a[:60], (3, 3, 0)); pick = rng.integers(4, 56, E)
ext = row + slope * y * np.exp(y / 260) + np.stack([np.roll(grain[p], rng.integers(0, W), 0) for p in pick])
low = nd.gaussian_filter(a[:120], (12, 40, 0)); k = np.clip(np.arange(120) / 110, 0, 1)[:, None, None]; k = k * k * (3 - 2 * k)
join = a[:120] - low + (row + slope * np.arange(120)[:, None, None]) * (1 - k) + low * k
full = np.clip(np.concatenate([ext, join, a[120:]]), 0, 255).astype(np.uint8)
Image.fromarray(full).save(f'{R}/media/intro-denali.webp', quality=82, method=6)

# 4. přední vrstva: jen pás, kde se může potkat s nápisem; níž je stejná jako fotka pod ní
peak = int(top[1200:1500].min()); cut = min(N, peak + FRONT); o = np.zeros((H + E, W, 4), np.uint8)
o[E:E + cut, :, :3] = np.clip(fg[:cut], 0, 255); o[E:E + cut, :, 3] = A[:cut] * 255
Image.fromarray(o).save(f'{R}/media/intro-denali-front.webp', quality=82, method=6, alpha_quality=92)
print('velikost', W, H + E, 'štít', 1200 + int(top[1200:1500].argmin()), peak + E, 'nejvyšší', int(top.min()) + E, [os.path.getsize(f'{R}/media/intro-denali{x}.webp') // 1000 for x in ('', '-front')], 'kB')
print('hřeben', [int(top[x]) + E for x in range(20, W, W // 14)])
