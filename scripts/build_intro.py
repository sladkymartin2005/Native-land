"""Úvodní fotka: výřez na šířku a na výšku (nad ním doplněná obloha), hory ve vlastní vrstvě, aby nápis byl za vrcholky.

Fotka: Keith Yahl, Watchman and Virgin River, CC BY 2.0, https://commons.wikimedia.org/wiki/File:Watchman_and_Virgin_River.jpg
Stahuje se ručně v šířce 3840 bodů. Použití: python3 scripts/build_intro.py foto.jpg      Potřebuje Pillow, numpy a scipy.
Vyrobí media/intro-wide*.webp, intro-tall*.webp a intro-head*.webp (záhlaví Objevuj). Vypsané velikosti a štít patří do PIC v js/intro.js."""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = 2400 / 842                                       # bodů výsledku na 1 bod náhledu 960×580; levý okraj s useknutou skálou se ořízne
u = lambda v: int(round(v * K)); W, E, TREE = 2400, u(125), u(655 - 118)
X0, X1, TALL = 187, 1690, 1130                       # výřez na výšku končí před korunou stromu, kterou fotka nahoře usekla

im = Image.open(sys.argv[1]).convert('RGB'); im = im.resize((u(960), round(im.height * u(960) / im.width)), Image.LANCZOS)
a = np.asarray(im).astype(np.float32)[4:, u(960) - W - 6:u(960) - 6]; H = a.shape[0]
# jemné doladění barev: víc kontrastu a teplejší světla
x = a / 255; l = x.mean(-1, keepdims=True); x = l + (x - l) * 1.22; x = x + .10 * x * (1 - x) * (x - .45) * 4
x = x * (1 + np.array([.05, .012, -.045]) * np.clip((l - .25) * 1.6, 0, 1)); a = np.clip(x, 0, 1).astype(np.float32) * 255

N = u(200); s = a[:N]; B = s[..., 2]; yy, xx = np.mgrid[0:N, 0:W]
# 1. hřeben: obloha má modrou složku vysokou, skály a stráň nízkou
b = nd.gaussian_filter(B, 1.2); top = np.array([np.argmax(b[:, i] < 138) if (b[:, i] < 138).any() else N - 1 for i in range(W)]); top = nd.median_filter(top, 5)
def tone(lo, hi, w): return np.stack([nd.gaussian_filter1d(np.array([s[max(0, t + lo):max(1, t + hi), i, k].mean() for i, t in enumerate(top)]), w) for k in range(3)], -1)[None]
sky, hill = tone(-16, -6, 5), tone(5, 13, 1.5); v = hill - sky
al = np.clip(((s - sky) * v).sum(-1) / np.maximum((v * v).sum(-1), 60), 0, 1)
A = np.where(yy >= top[None] + 4, 1., np.where(yy >= top[None] - 4, np.clip((al - .18) / .64, 0, 1), 0.))
A = nd.gaussian_filter(np.where(xx < TREE, A, 0.), .45).astype(np.float32)
fg = s.copy(); e = (A > .02) & (A < .98) & (yy < top[None] + 5); fg[e] = np.broadcast_to(tone(5, 13, 1.5), s.shape)[e]

# 2. obloha nahoru: naváže na horní řádky, tvary mraků se směrem vzhůru rozplynou, přidá se zrno z fotky
row = nd.gaussian_filter1d(a[:8, :X1 + 40].mean(0), 9, axis=0, mode='nearest'); row = np.pad(row, ((0, W - len(row)), (0, 0)), 'edge')
S = [9, 40, 120, 320, 700]; V = np.stack([nd.gaussian_filter1d(row, q, axis=0, mode='nearest') for q in S]); d = np.arange(E, 0, -1); g = np.clip(d / E * (len(S) - 1), 0, len(S) - 1.001)
i0 = g.astype(int); f = (g - i0)[:, None, None]; ext = V[i0] * (1 - f) + V[i0 + 1] * f - (d / E)[:, None, None] * np.array([20, 13, 3])
q = s[2:40, u(330):u(520)]; gr = q - nd.gaussian_filter(q, (2.5, 2.5, 0)); rng = np.random.default_rng(4)
ext += np.stack([np.resize(np.roll(gr[p], rng.integers(0, gr.shape[1]), 0), (W, 3)) for p in rng.integers(0, 38, E)])
join = a.copy(); j = np.linspace(0, 1, 14)[:, None, None]; join[:14] = row[None] * (1 - j) + a[:14] * j

# 3. uložení; přední vrstva má jen pás, kde se může potkat s nápisem, níž je stejná jako fotka pod ní
c = slice(u(440 - 118), u(560 - 118)); px, py = c.start + int(top[c].argmin()), int(top[c].min()); L = py + 100
def save(kind, back, off, x0, x1, w):
    o = np.zeros((back.shape[0], W, 4), np.float32); o[off:off + L, :, :3] = fg[:L]; o[off:off + L, :, 3] = A[:L] * 255; o[..., :3] *= o[..., 3:] > 0
    h = round(back.shape[0] * w / (x1 - x0)); r = lambda z, md: Image.fromarray(np.clip(z[:, x0:x1], 0, 255).astype(np.uint8), md).resize((w, h), Image.LANCZOS)
    r(back, 'RGB').save(f'{R}/media/intro-{kind}.webp', quality=72, method=6); r(o, 'RGBA').save(f'{R}/media/intro-{kind}-front.webp', quality=74, method=6, alpha_quality=85)
    k = w / (x1 - x0); print(f'{kind}: [{w}, {h}, {round((px - x0) * k)}, {round((py + off) * k)}]', [os.path.getsize(f'{R}/media/intro-{kind}{z}.webp') // 1000 for z in ('', '-front')], 'kB')
save('wide', a, 0, 0, W, W); save('tall', np.concatenate([ext, join]), E, X0, X1, TALL)
save('head', np.concatenate([ext, join])[E - 70:E + 638], 70, 500, 1690, 900)                 # záhlaví obrazovky Objevuj: štít přesně uprostřed
