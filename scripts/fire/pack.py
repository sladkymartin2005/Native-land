"""pack.py <složka se snímky> <výstup.webp> <výstup.json> [N]: z polí simulace vykreslí svítící saze a složí smyčku do jednoho obrázku"""
import sys, os, glob, json, time, numpy as np
from numba import njit
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from scipy.ndimage import gaussian_filter
T0 = time.time(); src, webp, js = sys.argv[1:4]; files = sorted(glob.glob(src + '/*.npz')); COLS, ROWS, W, H, FADE = 10, 8, 256, 400, (4 if len(sys.argv) > 4 else 12); N = COLS * ROWS
if len(sys.argv) > 4: files = files[:int(sys.argv[4])]
N = min(N, len(files) - FADE); ZST = np.float32(.20); WM = .84; Y0 = -.02; HM = WM * H / W
def weights(at, n):                                                      # Catmull-Rom: hladké dopočítání mezi buňkami
    M = np.zeros((len(at), n), np.float32); i = np.floor(at).astype(int); t = at - i
    for o, w in ((-1, t * (-.5 + t * (1 - .5 * t))), (0, 1 + t * t * (1.5 * t - 2.5)), (1, t * (.5 + t * (2 - 1.5 * t))), (2, t * t * (.5 * t - .5))): np.add.at(M, (np.arange(len(at)), np.clip(i + o, 0, n - 1)), w)
    return M
@njit(fastmath=True, nogil=True, cache=True)
def burn(C, A, dy):
    nz, ny, nx = C.shape; o = np.zeros((2, nz, nx), np.float32)
    for k in range(nz):
        for j in range(ny):
            for i in range(nx):
                r = C[k, j, i] / ZST
                if r < .72: continue
                a = max(A[k, j, i], 0.); q = np.exp(-a * 2.); g = min((r - .72) / .30, 1.) * min(max((6.2 - r) / 4.6, .06), 1.) * q * np.exp(-a * .4) * min(a / .13, 1.) ** 1.5      # svítí jen tenká vrstva, kde se plyn potkal s kyslíkem
                o[0, k, i] += g * dy; o[1, k, i] += g * dy * q * (.55 + .45 * max(0., 1. - abs(r - 1.3) / 1.6))
        for i in range(nx): o[1, k, i] /= max(o[0, k, i], 1e-6)
    return o
def shade(f):
    cache = f[:-4] + '-b.npy'
    if os.path.exists(cache): return np.load(cache)
    d = np.load(f); h, ZF = float(d['h']), float(d['ZF']); C, A = d['C'].astype(np.float32), d['A'].astype(np.float32); nz, ny, nx = C.shape; px = WM / W
    Wx = weights(((np.arange(W) + .5) * px - WM / 2) / h + nx / 2 - .5, nx); Wz = weights(((np.arange(H) + .5) * px + Y0 + ZF) / h - .5, nz); Wy = weights(np.arange(ny * 2) / 2 - .25, ny)
    up = lambda q: np.matmul(np.matmul(Wy, np.tensordot(Wz, q, 1)), Wx.T)
    out = burn(up(C), up(A), h / 2); np.save(cache, out); return out
with ThreadPoolExecutor(2) as ex: F = np.stack(list(ex.map(shade, files[:N + FADE])))
print('pole', round(time.time() - T0), 's', flush=True); E, T = F[:, 0], F[:, 1]; print('max', E.max(), 'p99.9', np.percentile(E, 99.9))
for i in range(FADE):                                                     # konec smyčky plynule přejde do začátku
    w = (i + 1) / (FADE + 1); w = w * w * (3 - 2 * w); a, b = E[i] * w, E[N + i] * (1 - w); T[i] = (T[i] * a + T[N + i] * b) / np.maximum(a + b, 1e-6); E[i] = a + b
E, T = E[:N], T[:N]; top = np.percentile(E, 99.95); E = np.clip(E / top, 0, 1)
fx = np.minimum(np.arange(W) + .5, W - np.arange(W) - .5) / 14; fz = np.minimum(1, (H - np.arange(H) - .5) / 40); E = E * np.clip(fx, 0, 1) * fz[:, None]
lum = E.sum((1, 2)); lum /= lum.mean()
# jak rychle plamen stoupá: posun, při kterém si dva sousední snímky nejlépe odpovídají (dole a nahoře zvlášť)
def shift(lo, hi):
    best = []
    for s in range(0, 40): a, b = E[:-1, lo:hi - 40], E[1:, lo + s:hi - 40 + s]; best.append((np.sqrt(a) * np.sqrt(b)).sum() / np.sqrt((a.sum() * b.sum()) + 1e-9))
    return int(np.argmax(best))
v0, v1 = shift(20, 160), shift(140, 320); rise = [round((v0 - (v1 - v0) * 70 / 140) / H, 4), round(max(0, (v1 - v0)) / 140, 4)]; print('stoupání bodů na snímek', v0, v1, rise)
im = np.zeros((ROWS * H, COLS * W, 3), np.uint8)
T = np.where(E > 1e-4, T, 0)
for i in range(N):
    r, c = divmod(i, COLS); t = T[i]; m = (E[i] > 1e-3).astype(np.float32); t = gaussian_filter(t * m, 2) / np.maximum(gaussian_filter(m, 2), 1e-3)
    im[r * H:(r + 1) * H, c * W:(c + 1) * W] = (np.stack([np.sqrt(E[i]), np.clip(t, 0, 1), np.sqrt(E[i])], -1)[::-1] * 255 + .5).astype(np.uint8)
im[..., 2] = 0
Image.fromarray(im).save(webp, quality=93, method=4, exact=True)
json.dump(dict(cols=COLS, rows=ROWS, n=N, w=WM, h=round(HM, 4), y0=Y0, fps=24, rise=rise, lum=[round(float(v), 3) for v in lum]), open(js, 'w'), separators=(',', ':'))
import os; print(N, os.path.getsize(webp) // 1024, 'kB')
