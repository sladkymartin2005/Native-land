"""Simulace kouře nad ohněm: teplý proud se nahoře rozpadá do vírů a stáčí se. Výstup = hustota promítnutá do roviny pohledu.
   python scripts/fire/smoke.py <výstup.npz> 2.0 60 232      h = velikost buňky v cm, první a poslední snímek (24 za sekundu)"""
import sys, time, numpy as np, scipy.fft as sf
from numba import njit, prange, set_num_threads
set_num_threads(2)
out, h, f0, f1 = sys.argv[1], float(sys.argv[2]) / 100, int(sys.argv[3]), int(sys.argv[4])
LX, LZ, ZF = 1.92, 3.30, .12                                    # rozměry prostoru v metrech, ZF = výška země
nx, nz = int(round(LX / h)), int(round(LZ / h)); nx += nx % 2; nz += nz % 2; rng = np.random.default_rng(9); F = np.float32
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


floor = np.clip((Z3 + .03) / .06, 0, 1).astype(F); top = np.clip((LZ - ZF - .02 - Z3) / .35, 0, 1).astype(F); side = np.clip((LX / 2 - np.maximum(abs(X3), abs(Y3))) / .14, 0, 1).astype(F)
u, v, w = ((rng.normal(0, .02, X3.shape)).astype(F) for _ in range(3)); D = np.zeros(X3.shape, F); H = np.zeros(X3.shape, F); sub = 2; dt = 1 / 24 / sub; VISC = np.exp(-3.2e-4 * K2 * dt).astype(F); DIFF = np.exp(-6e-5 * K2 * dt).astype(F); keep = []; t = 0; t0 = time.time()
ph = rng.uniform(0, 6.283, 8)
for f in range(f1):
    for _ in range(sub):
        t += dt; cx, cy = .035 * np.sin(2.1 * t + ph[0]) + .02 * np.sin(5.3 * t + ph[1]), .035 * np.sin(1.7 * t + ph[2]) + .02 * np.sin(4.6 * t + ph[3]); k = 1 + .35 * np.sin(3.9 * t + ph[4]) * np.sin(1.3 * t + ph[5])
        g = np.exp(-((X3 - cx) ** 2 + (Y3 - cy) ** 2) / (2 * .062 ** 2) - (Z3 / .05) ** 2).astype(F); D = np.maximum(D, g * F(.95 * k)); H = np.maximum(H, g * F(k))
        w += F(dt * 9.81 * .42) * H + F(dt * 6.) * g * np.maximum(F(1.05) - w, 0) - F(dt * .02) * D; o = curl(u, v, w, h); confine(u, v, w, o, h, F(dt * h * .8))
        for q in (u, v): q *= floor
        w *= floor * top; u *= .6 + .4 * side; v *= .6 + .4 * side
        n = rng.normal(0, .5, 2); u += g * F(n[0] * .05); v += g * F(n[1] * .05)
        u, v, w = project(u, v, w, np.zeros_like(u)); D, H, u, v, w = [advect(q, u, v, w, F(dt), F(h), 0) for q in (D, H, u, v, w)]
        D = np.maximum(sf.irfftn(sf.rfftn(D, workers=2) * DIFF, s=D.shape, workers=2).astype(F), 0) * (.8 + .2 * side); H = H * F(1 - .30 * dt) * (.8 + .2 * side) * (.7 + .3 * top); D[D < .001] = 0
    if f >= f0: keep.append(D.sum(1).astype(np.float32) * F(h))
    if f % 20 == 0: print(f, round(time.time() - t0), 's  w max', round(float(w.max()), 2), 'D', round(float(D.sum() * h ** 3), 5), flush=True)
np.savez(out, S=np.stack(keep), h=h, ZF=ZF); print('hotovo', np.stack(keep).shape, np.stack(keep).max())
