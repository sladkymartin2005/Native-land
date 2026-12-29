#!/usr/bin/env python3
"""Krajina pro let orla (js/fly.js): data/fly/<úroveň 5–8>/<x>_<y>.webp, 544 × 544 bodů = čtyři obrázky 272 × 272 (256 a okraj 8 bodů, aby na sebe dlaždice navazovaly):
   vlevo nahoře skutečná barva krajiny z družice (Blue Marble Next Generation, červenec 2004, NASA, volné dílo) bez vody, sněhu a stínů,
   vpravo nahoře podíl lesa, vlevo dole vody a vpravo dole sněhu (ESA WorldCover 2021 v200, CC BY 4.0; sníh i ze snímku).
   Drobnosti (kraje lesa, koruny, skály, žlaby) z nich a z podrobných výšek dopočítá grafická karta za letu.
   Spuštění: python3 scripts/build_fly.py <stejná složka jako scripts/build_tiles.py> 5 6 7 8, potom seznam. Zkouška: ukazka L x y soubor."""
import json, math, os, sys, multiprocessing as mp
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
W, E, N = 256, 8, 272; sys.argv = [sys.argv[0], *sys.argv[1:]]
import build_tiles as B
OUT = f'{B.R}/data/fly'

def cover(L, x0, y0):
    """podíly porostu na síti s krokem dvou bodů mapy (256 bodů na dlaždici)"""
    q = B.cover(L, x0 * 2, y0 * 2, N * 2, N * 2)
    if q is None: return None
    C, ok, sea = q; half = lambda a: a.reshape(N, 2, N, 2, *a.shape[2:]).mean((1, 3)); return half(C), half(ok.astype('f4')) > .5, half(sea.astype('f4')) > .5
def bake(L, x, y):
    x0, y0 = x * W - E, y * W - E; n = 2 ** L * W; A = B.marble(False); lo = (x0 + np.arange(N) + .5) / n * 360 - 180; la = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * (y0 + np.arange(N) + .5) / n))))
    X, Y = (lo + 180) * 240 - .5, (84 - la) * 240 - .5; k = max(1, int(360 / n * 240 / 1.5)); X, Y = np.clip(X, 0, A.shape[1] - 2), np.clip(Y, 0, A.shape[0] - 2)
    m = 3 * k; a, b, c, d = max(0, int(X[0]) - m), int(X[-1]) + 2 + m, max(0, int(Y[0]) - m), int(Y[-1]) + 2 + m; s = np.asarray(A[c:d, a:b]).astype('f4') / 255
    v = s.mean(-1); sea = (v < .052) & (s[..., 2] > s[..., 0] * .8); hue = s.max(-1) - s.min(-1); snow = np.clip((v - .44) / .2, 0, 1) * np.clip((.2 - hue / (v + .05)) / .1, 0, 1)
    bad = ndi.binary_dilation(sea, iterations=1) | (snow > .12)                      # vodu a sníh ze snímku nahradí nejbližší skutečná země
    if bad.any() and not bad.all(): i = ndi.distance_transform_edt(bad, return_distances=False, return_indices=True); s = s[i[0], i[1]]; s = np.where(bad[..., None], np.stack([ndi.gaussian_filter(s[..., j], 2) for j in range(3)], -1), s)
    elif bad.all(): s = s * 0 + np.array([.16, .17, .10], 'f4')
    if k > 1: s = np.stack([ndi.gaussian_filter(s[..., j], k * .5) for j in range(3)], -1); snow = ndi.gaussian_filter(snow, k * .5)
    gy, gx = np.meshgrid(Y - c, X - a, indexing='ij'); at = lambda q: ndi.map_coordinates(q, [gy, gx], order=1, mode='nearest'); rgb = np.stack([at(s[..., j]) for j in range(3)], -1); snow = at(snow)
    C = cover(L, x0, y0); land = B.mask('land', L, x0 * 2, y0 * 2, N * 2, N * 2, 2).reshape(N, 2, N, 2).mean((1, 3)); lake = B.mask('lakes', L, x0 * 2, y0 * 2, N * 2, N * 2, 2).reshape(N, 2, N, 2).mean((1, 3)); water = np.maximum(1 - land, lake); tree = np.clip((.22 - rgb.mean(-1)) / .1, 0, 1) * (rgb[..., 1] > rgb[..., 0])
    if C is not None:
        C, ok, _ = C; g = (la > 6.2) & (la < 82.6); ok = ok & g[:, None] & (lo < -51.2)[None]; water = np.where(ok, C[..., 6], water); tree = np.where(ok, C[..., 0], tree); snow = np.where(ok, np.maximum(snow, C[..., 5]), snow)
    tree = ndi.gaussian_filter(tree, .7)
    rgb = rgb ** .72                                                    # tmavé barvy dostanou víc odstínů, prohlížeč to vrátí zpátky
    o = np.zeros((2 * N, 2 * N, 3), 'f4'); o[:N, :N] = rgb
    for (i, j), v in (((0, 1), tree), ((1, 0), water), ((1, 1), snow)): o[i * N:i * N + N, j * N:j * N + N] = np.clip(v, 0, 1)[..., None]
    return o
def tile(q):
    L, x, y = q; f = f'{OUT}/{L}/{x}_{y}.webp'; Image.fromarray((np.clip(bake(L, x, y), 0, 1) * 255 + .5).astype('u1')).save(f, quality=38, method=5); return os.path.getsize(f)
if __name__ == '__main__':
    if sys.argv[2] == 'seznam':
        import hashlib; m = hashlib.md5(); idx = {}
        for L in sorted(d for d in os.listdir(OUT) if d.isdigit()):
            rows = {}
            for f in sorted(os.listdir(f'{OUT}/{L}')): x, y = map(int, f[:-5].split('_')); rows.setdefault(y, []).append(x); m.update(open(f'{OUT}/{L}/{f}', 'rb').read())
            idx[L] = {y: [v for x in sorted(X) for v in ([x] if x - 1 not in X else []) + ([x] if x + 1 not in X else [])] for y, X in sorted(rows.items())}
        json.dump({'v': m.hexdigest()[:8], **idx}, open(f'{OUT}/index.json', 'w'), separators=(',', ':')); sys.exit()
    B.load_shapes()
    if sys.argv[2] == 'ukazka': Image.fromarray((np.clip(bake(*map(int, sys.argv[3:6])), 0, 1) * 255).astype('u1')).save(sys.argv[6], quality=38); sys.exit()
    for L in map(int, sys.argv[2:]):
        os.makedirs(f'{OUT}/{L}', exist_ok=True); Q = [q for q in B.wanted(L) if L > 5 or (q[1] / 32 * 360 - 180 < -50 and 2 <= q[2] <= 15)]
        with mp.get_context('fork').Pool(int(os.environ.get('CPU', 3))) as p: s = p.map(tile, Q, chunksize=4)
        print(L, len(Q), 'dlaždic', sum(s) // 1000, 'kB', flush=True)
