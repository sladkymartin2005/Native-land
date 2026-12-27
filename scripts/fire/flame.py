"""Simulace táboráku: proudění horkého plynu (nestlačitelné, tlak přes FFT) a difuzní plamen.
   Z = podíl paliva ve směsi. Hoří tenká vrstva kolem Zst, kde se palivo potká s kyslíkem; odtud teplo, vztlak a svítící saze.
   python scripts/fire/flame.py <pracovní složka> 1.05 40 132      h = velikost buňky v cm, první a poslední snímek (24 za sekundu)
   python scripts/fire/pack.py <pracovní složka>.d media/camera/flame.webp media/camera/flame.json
   Potřebuje numpy, scipy, numba a pillow; na čtyřech jádrech trvá asi 15 minut."""
import sys, time, numpy as np, scipy.fft as sf
from numba import njit, prange, set_num_threads
set_num_threads(3)
out, h, f0, f1 = sys.argv[1], float(sys.argv[2]) / 100, int(sys.argv[3]), int(sys.argv[4])
LX, LZ, ZF = 1.18, 2.16, .12                                    # rozměry prostoru v metrech, ZF = výška země
nx, nz = int(round(LX / h)), int(round(LZ / h)); nx += nx % 2; nz += nz % 2; rng = np.random.default_rng(5); F = np.float32
x = (np.arange(nx) - nx / 2 + .5) * h; z = (np.arange(nz) + .5) * h - ZF; Z3, Y3, X3 = np.meshgrid(z, x, x, indexing='ij')
kx = 2 * np.pi * np.fft.fftfreq(nx, h).astype(F); kr = 2 * np.pi * np.fft.rfftfreq(nx, h).astype(F); kz = 2 * np.pi * np.fft.fftfreq(nz, h).astype(F)
KZ, KY, KX = kz[:, None, None], kx[None, :, None], kr[None, None, :]; K2 = KZ ** 2 + KY ** 2 + KX ** 2; K2[0, 0, 0] = 1; VISC = None

@njit(parallel=True, fastmath=True, cache=True)
def advect(q, u, v, w, dt, h, lo):
    """semi-Lagrangovsky, trikubicky (Catmull-Rom) s omezením na okolní hodnoty: ostré jazyky bez překmitů"""
    nz, ny, nx = q.shape; o = np.empty_like(q); c = dt / h
    for k in prange(nz):
        a = np.empty(4, np.float32); b = np.empty(4, np.float32); d = np.empty(4, np.float32)
        for j in range(ny):
            for i in range(nx):
                # poloviční krok zpět, pak celý (RK2)
                X = i - .5 * c * u[k, j, i]; Y = j - .5 * c * v[k, j, i]; Z = k - .5 * c * w[k, j, i]
                i0 = int(np.floor(X)); j0 = int(np.floor(Y)); k0 = int(np.floor(Z)); fx = X - i0; fy = Y - j0; fz = Z - k0
                us = vs = ws = 0.
                for e in range(2):
                    for f in range(2):
                        for g in range(2):
                            m = (fz if e else 1 - fz) * (fy if f else 1 - fy) * (fx if g else 1 - fx); kk = min(max(k0 + e, 0), nz - 1); jj = (j0 + f) % ny; ii = (i0 + g) % nx
                            us += m * u[kk, jj, ii]; vs += m * v[kk, jj, ii]; ws += m * w[kk, jj, ii]
                X = i - c * us; Y = j - c * vs; Z = k - c * ws
                if Z < 0: Z = 0.
                i0 = int(np.floor(X)); j0 = int(np.floor(Y)); k0 = int(np.floor(Z)); 
                for n, t, s in ((0, X - i0, a), (1, Y - j0, b), (2, Z - k0, d)):
                    s[0] = t * (-.5 + t * (1 - .5 * t)); s[1] = 1 + t * t * (1.5 * t - 2.5); s[2] = t * (.5 + t * (2 - 1.5 * t)); s[3] = t * t * (.5 * t - .5)
                r = 0.; mn = 1e9; mx = -1e9
                for e in range(4):
                    kk = min(max(k0 + e - 1, 0), nz - 1)
                    for f in range(4):
                        jj = (j0 + f - 1) % ny; m = d[e] * b[f]
                        for g in range(4):
                            p = q[kk, jj, (i0 + g - 1) % nx]; r += m * a[g] * p
                            if 0 < e < 3 and 0 < f < 3 and 0 < g < 3:
                                if p < mn: mn = p
                                if p > mx: mx = p
                o[k, j, i] = min(max(r, mn), mx)
    return o

@njit(parallel=True, fastmath=True, cache=True)
def curl(u, v, w, h):
    nz, ny, nx = u.shape; o = np.empty((4, nz, ny, nx), np.float32); s = .5 / h
    for k in prange(nz):
        kp = min(k + 1, nz - 1); km = max(k - 1, 0)
        for j in range(ny):
            jp = (j + 1) % ny; jm = j - 1
            for i in range(nx):
                ip = (i + 1) % nx; im = i - 1
                a = (w[k, jp, i] - w[k, jm, i] - v[kp, j, i] + v[km, j, i]) * s; b = (u[kp, j, i] - u[km, j, i] - w[k, j, ip] + w[k, j, im]) * s; c = (v[k, j, ip] - v[k, j, im] - u[k, jp, i] + u[k, jm, i]) * s
                o[0, k, j, i] = a; o[1, k, j, i] = b; o[2, k, j, i] = c; o[3, k, j, i] = np.sqrt(a * a + b * b + c * c)
    return o

@njit(parallel=True, fastmath=True, cache=True)
def confine(u, v, w, o, h, e):
    nz, ny, nx = u.shape; s = .5 / h
    for k in prange(1, nz - 1):
        for j in range(ny):
            jp = (j + 1) % ny; jm = j - 1
            for i in range(nx):
                ip = (i + 1) % nx; im = i - 1
                a = (o[3, k, j, ip] - o[3, k, j, im]) * s; b = (o[3, k, jp, i] - o[3, k, jm, i]) * s; c = (o[3, k + 1, j, i] - o[3, k - 1, j, i]) * s; l = 1 / (np.sqrt(a * a + b * b + c * c) + 1e-3); a *= l; b *= l; c *= l
                X, Y, Z = o[0, k, j, i], o[1, k, j, i], o[2, k, j, i]
                u[k, j, i] += e * (b * Z - c * Y); v[k, j, i] += e * (c * X - a * Z); w[k, j, i] += e * (a * Y - b * X)

def project(u, v, w, div):
    U, V, W = (sf.rfftn(q, workers=3, overwrite_x=False) for q in (u, v, w)); p = (KX * U + KY * V + KZ * W + 1j * sf.rfftn(div, workers=3)) / K2; p[0, 0, 0] = 0
    return [sf.irfftn(q * VISC, s=u.shape, workers=3).astype(F) for q in (U - KX * p, V - KY * p, W - KZ * p)]

ZST, G = .20, 9.81
def heat(Z): return np.where(Z < ZST, Z / ZST, np.maximum(0, 1 - .75 * (Z - ZST) / (1 - ZST)))        # teplota podle složení směsi: nejvíc na rozhraní
# zdroje: hořlavý plyn uniká ze štěrbin mezi poleny, každé místo dýchá jinak
src = [(0, 0, .10, .075, .95)] + [(.20 * np.cos(a) * r, .20 * np.sin(a) * r, q, s, k) for a, r, q, s, k in zip(np.linspace(0, 6.283, 8)[:-1] + .4, rng.uniform(.55, 1.2, 7), rng.uniform(.03, .24, 7), rng.uniform(.034, .060, 7), rng.uniform(.55, .95, 7))]
ph = rng.uniform(0, 6.283, (len(src), 4)); S3 = [np.clip((s * 1.15 - np.sqrt((X3 - a) ** 2 + (Y3 - b) ** 2 + ((Z3 - c) * 1.5) ** 2)) / (s * .35), 0, 1).astype(F) for a, b, c, s, k in src]
floor = np.clip((Z3 + .02) / .06, 0, 1).astype(F); top = np.clip((LZ - ZF - .02 - Z3) / .30, 0, 1).astype(F); side = np.clip((LX / 2 - np.maximum(abs(X3), abs(Y3))) / .10, 0, 1).astype(F)
u, v, w = ((rng.normal(0, .05, X3.shape)).astype(F) for _ in range(3)); C = np.zeros(X3.shape, F); A = np.zeros(X3.shape, F); sub = 3 if h < .016 else 2; dt = 1 / 24 / sub; VISC = np.exp(-3.5e-4 * K2 * dt).astype(F); DIFF = np.exp(-2.6e-4 * K2 * dt).astype(F); keep = []; t = 0; t0 = time.time()
for f in range(f1):
    for _ in range(sub):
        t += dt; m = np.zeros(X3.shape, F)
        for (a, b, c, s, k), q, g in zip(src, ph, S3): m = np.maximum(m, g * F(np.clip(k * (.72 + .30 * np.sin(6.283 * 1.7 * t + q[0]) + .30 * np.sin(6.283 * .63 * t + q[1]) + .18 * np.sin(6.283 * 3.3 * t + q[2])), .06, 1.25)))
        C = np.maximum(C, m * .95); T = heat(C) * np.exp(-A * 1.1); lit = (C > .015); A = np.where(m > .05, 0, A + dt * lit)          # stáří plynu: saze zářením chladnou
        w += F(dt * G * 1.35) * T; rate = np.exp(-((C - ZST) / (.55 * ZST)) ** 2)
        o = curl(u, v, w, h); confine(u, v, w, o, h, F(dt * h * 3.5))
        for q in (u, v): q *= floor
        w *= floor * top; u *= .6 + .4 * side; v *= .6 + .4 * side
        u += (m * rng.normal(0, .25)).astype(F); v += (m * rng.normal(0, .25)).astype(F)
        u, v, w = project(u, v, w, (rate * 1.6 * np.exp(-A * 2)).astype(F))
        C, A, u, v, w = [advect(q, u, v, w, F(dt), F(h), 0) for q in (C, A.astype(F), u, v, w)]
        C = np.maximum(sf.irfftn(sf.rfftn(C, workers=3) * DIFF, s=C.shape, workers=3).astype(F), 0)
        C *= F(1 - .8 * dt) * (.9 + .1 * side) * (.7 + .3 * top); C[C < .004] = 0
    if f >= f0:
        import os; os.makedirs(out + '.d', exist_ok=True); b = int(.09 / h); np.savez(f'{out}.d/{f:04d}.npz', C=C[:, b:-b, b:-b].astype(np.float16), A=A[:, b:-b, b:-b].astype(np.float16), h=h, ZF=ZF)
        r = C / ZST; glow = np.clip((r - .55) / .5, 0, 1) * np.clip((6.6 - r) / 4.5, .10, 1) * np.exp(-A * 2.2) * np.clip(A / .045, .12, 1); keep.append(glow.sum(1).astype(np.float32) * F(h))
    if f % 10 == 0: print(f, round(time.time() - t0), 's  w max', round(float(w.max()), 2), 'Z sum', round(float(C.sum() * h ** 3), 5), flush=True)
np.savez(out, G=np.stack(keep), h=h, ZF=ZF); print('hotovo', np.stack(keep).shape, np.stack(keep).max())
