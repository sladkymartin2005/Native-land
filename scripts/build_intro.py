"""Úvodní fotka: výřez na šířku a na výšku (nad ním doplněná obloha), skály ve vlastní vrstvě, aby nápis byl za jejich vrcholem.

Fotka: Patrick Bösiger, Smith Rock State Park, CC0, https://commons.wikimedia.org/wiki/File:Smith_Rock_State_Park_view.jpg
Stahuje se ručně v šířce 3840 bodů. Použití: python3 scripts/build_intro.py foto.jpg      Potřebuje Pillow, numpy a scipy.
Vyrobí media/smith-wide*.webp, smith-tall*.webp a smith-head*.webp (záhlaví Objevuj). Vypsané velikosti a vrchol patří do PIC v js/intro.js."""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, E = 2400, 120                                     # šířka v bodech a výška doplněné oblohy
u = lambda v: int(round(v * W / 1500))               # souřadnice z náhledu 1500×1000
im = Image.open(sys.argv[1]).convert('RGB'); im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
a = np.asarray(im).astype(np.float32).copy(); H = a.shape[0]; yy, xx = np.mgrid[0:H, 0:W]

# 1. hřeben: obloha je modrá nebo velmi světlá, skály červené, jalovce tmavé
g = nd.gaussian_filter(a, (1.2, 1.2, 0)); lum = g.mean(-1); sky = ((g[..., 2] - g[..., 0] > -6) & (lum > 108)) | (lum > 188)
top = np.array([np.argmin(sky[4:, i]) + 4 for i in range(W)]); top = nd.median_filter(top, 3)
def tone(lo, hi, w): return np.stack([nd.gaussian_filter1d(np.array([a[max(0, t + lo):max(1, t + hi), i, k].mean() for i, t in enumerate(top)]), w) for k in range(3)], -1)[None]
sk, hill = tone(-14, -5, 5), tone(3, 9, 1.2); v = hill - sk
al = np.clip(((a - sk) * v).sum(-1) / np.maximum((v * v).sum(-1), 60), 0, 1)
A = np.where(yy >= top[None] + 4, 1., np.where(yy >= top[None] - 4, np.clip((al - .18) / .64, 0, 1), 0.)); A = nd.gaussian_filter(A, .45).astype(np.float32)

# 2. nebe: odstranit šum a mírně zesvětlit, aby byl nápis dobře čitelný; skály zůstávají, jak jsou
m = (yy < top[None] - 3).astype(np.float32); sm = np.stack([nd.gaussian_filter(a[..., k] * m, 3) for k in range(3)], -1) / np.maximum(nd.gaussian_filter(m, 3), 1e-3)[..., None]
near = np.clip((top[None] - 3 - yy) / 3, 0, 1)[..., None]; lift = np.clip((185 - sm.mean(-1, keepdims=True)) / 60, 0, 1) * np.array([16, 14, 8])
a = a * (1 - near) + (sm + lift) * near
fg = a.copy(); e = (A > .02) & (A < .98) & (yy < top[None] + 5); fg[e] = np.broadcast_to(tone(3, 9, 1.2), a.shape)[e]

# 3. obloha nahoru: pokračuje přechod z horních řádků, přidá se jemné zrno
row = nd.gaussian_filter1d(a[:8].mean(0), 40, axis=0, mode='nearest'); slope = np.clip((a[:6].mean((0, 1)) - a[80:86].mean((0, 1))) / 80, -.12, 0); d = np.arange(E, 0, -1)
ext = row[None] + d[:, None, None] * slope[None, None] * .7
j = np.linspace(0, 1, 14)[:, None, None]; a[:14] = row[None] * (1 - j) + a[:14] * j
full = np.concatenate([ext, a]); rng = np.random.default_rng(4); z = np.concatenate([np.ones((E, W)), m]); full += (nd.gaussian_filter(rng.standard_normal(z.shape), .7) * 3 * z)[..., None]

# 4. uložení; přední vrstva má jen pás, kde se může potkat s nápisem, níž je stejná jako fotka pod ní
c0, c1 = u(790), u(900); py = int(top[c0:c1].min()); px = c0 + int(top[c0:c1].argmin()); L = py + 150; mask = np.zeros((E + H, W), np.float32); mask[E:E + L] = A[:L]; front = np.concatenate([np.zeros_like(ext), fg])
def save(kind, y0, y1, x0, x1, w):
    k = w / (x1 - x0); h = round((y1 - y0) * k); b, o, q = full[y0:y1, x0:x1], front[y0:y1, x0:x1], mask[y0:y1, x0:x1, None]
    rgba = np.concatenate([o * (q > 0), q * 255], -1); r = lambda n, md: Image.fromarray(np.clip(n, 0, 255).astype(np.uint8), md).resize((w, h), Image.LANCZOS)
    r(b, 'RGB').save(f'{R}/media/smith-{kind}.webp', quality=74, method=6); r(rgba, 'RGBA').save(f'{R}/media/smith-{kind}-front.webp', quality=78, method=6, alpha_quality=88)
    print(f'{kind}: [{w}, {h}, {round((px - x0) * k)}, {round((py + E - y0) * k)}]', [os.path.getsize(f'{R}/media/smith-{kind}{n}.webp') // 1000 for n in ('', '-front')], 'kB')
save('wide', E, E + H, 0, W, W); save('tall', 0, E + H, px - 700, px + 700, 1400); save('head', E + py - 271, E + py + 437, px - 595, px + 595, 1190)
