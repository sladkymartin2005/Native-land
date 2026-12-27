"""pack_smoke.py <výstup simulace.npz> <smoke.webp> <flame.json>: snímky kouře do jednoho obrázku, údaje se připíšou do flame.json"""
import sys, os, json, numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates as mc, gaussian_filter
src, webp, js = sys.argv[1:4]; d = np.load(src); S, h, ZF = d['S'], float(d['h']), float(d['ZF']); COLS, ROWS, W, H, FADE = 10, 8, 192, 300, 16; N = min(COLS * ROWS, len(S) - FADE)
WM, Y0 = 1.72, .13; HM = WM * H / W; px = WM / W; nx = S.shape[2]; X = ((np.arange(W) + .5) * px - WM / 2) / h + nx / 2 - .5; Z = ((np.arange(H) + .5) * px + Y0 + ZF) / h - .5; G = np.meshgrid(Z, X, indexing='ij')
F = np.stack([np.maximum(mc(f, G, order=3, mode='nearest'), 0) for f in S[:N + FADE]]).astype(np.float32)
for i in range(FADE): w = (i + 1) / (FADE + 1); w = w * w * (3 - 2 * w); F[i] = F[i] * w + F[N + i] * (1 - w)
F = F[:N]; top = np.percentile(F, 99.95); E = np.clip(F / top, 0, 1); x = (np.arange(W) + .5) / W; E *= np.clip(np.minimum(x, 1 - x) * 9, 0, 1)
im = np.zeros((ROWS * H, COLS * W), np.uint8)
for i in range(N): r, c = divmod(i, COLS); im[r * H:(r + 1) * H, c * W:(c + 1) * W] = (np.sqrt(E[i])[::-1] * 255 + .5).astype(np.uint8)
Image.fromarray(im).convert('RGB').save(webp, quality=84, method=6)
J = json.load(open(js)); J['smoke'] = dict(cols=COLS, rows=ROWS, n=N, w=WM, h=round(HM, 4), y0=Y0, fps=24, rise=.012); json.dump(J, open(js, 'w'), separators=(',', ':'))
print(N, 'top', top, 'stoupání', J['smoke']['rise'], os.path.getsize(webp) // 1024, 'kB')
