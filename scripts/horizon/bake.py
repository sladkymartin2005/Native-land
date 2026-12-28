"""Hory a lesy v pozadí osad. Ze skutečných výšek a družicových barev (scripts/horizon/fetch.py) vykreslí celý obzor dokola,
   nasvícený sluncem a oblohou dané krajiny, a osází ho stejnými předem vykreslenými stromy, jaké stojí v osadě.
   python scripts/horizon/bake.py <složka s podklady> <osada nebo krajina …> [--fast] [--out složka] [--time dawn|dusk] [--tmp složka na mezivýsledky]
   → media/camera/near-<krajina>.webp (blízké kopce a les), far-<osada>.webp (skutečné pohoří) a data/horizon.json (rozsah výšek ve stupních)
   Obraz drží jas ve formátu c/(1+c) s gamou 2,2 jako fotografie oblohy; průhlednost je obrys proti nebi. Potřebuje numpy, numba, pillow, scipy."""
import sys, os, json, math, time
import numpy as np, numba as nb
from numba import njit, prange
from PIL import Image
from scipy.ndimage import gaussian_filter, maximum_filter, minimum_filter
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../'); CAM = ROOT + 'media/camera/'; TAU = 2 * math.pi
R_WIDE, ST_WIDE, R_FINE, ST_FINE = 40000, 20, 4000, 8
und = lambda c: (lambda q: q / (1 - q))(np.minimum(np.power(np.maximum(c, 0), 2.2), .976))
enc = lambda c: np.power(np.clip(c / (1 + c), 0, 1), 1 / 2.2)

# ---------- vzorkování ----------
@njit(fastmath=True, cache=True)
def tap(A, R, st, x, y):
    n = A.shape[0]; st = 2. * R / n; u = (x + R) / st - .5; v = (R - y) / st - .5; u = min(max(u, 0.), n - 1.001); v = min(max(v, 0.), n - 1.001); i = int(u); j = int(v); a = u - i; b = v - j
    return (A[j, i] * (1 - a) + A[j, i + 1] * a) * (1 - b) + (A[j + 1, i] * (1 - a) + A[j + 1, i + 1] * a) * b
@njit(fastmath=True, cache=True)
def wrap(N, x, y):                                                            # opakovatelný šum
    n = N.shape[0]; fx = math.floor(x); fy = math.floor(y); a = x - fx; b = y - fy; i = int(fx) % n; j = int(fy) % n; i1 = (i + 1) % n; j1 = (j + 1) % n
    return (N[j, i] * (1 - a) + N[j, i1] * a) * (1 - b) + (N[j1, i] * (1 - a) + N[j1, i1] * a) * b
def noise(n=1024, beta=1.9, seed=1):
    g = np.random.default_rng(seed); f = np.fft.fft2(g.normal(size=(n, n))); k = np.hypot(*np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n))); k[0, 0] = 1; x = np.fft.ifft2(f / k ** (beta / 2)).real; x -= x.mean(); r = np.argsort(np.argsort(x.ravel())).reshape(n, n) / (n * n); return r.astype('f4')
@njit(fastmath=True, cache=True)
def ground(P, F, E, WX, N, x, y):
    """výška nad vyhlídkou: blízko mírné zvlnění, dál skutečný terén"""
    W, X = WX; r = math.hypot(x, y); m = max(abs(x), abs(y)); w = min(max((m - 3300.) / 600., 0.), 1.); w2 = min(max((m - 18500.) / 1300., 0.), 1.)
    h = tap(F, 4000, 4, x, y) if w <= 0 else tap(E, 20000, 10, x, y) if w >= 1 and w2 <= 0 else tap(W, 40000, 20, x, y) if w2 >= 1 else tap(F, 4000, 4, x, y) * (1 - w) + tap(E, 20000, 10, x, y) * w if w < 1 else tap(E, 20000, 10, x, y) * (1 - w2) + tap(W, 40000, 20, x, y) * w2
    if m > 37000 and X.shape[0] > 9: w3 = min((m - 37000.) / 2000., 1.); h = h * (1 - w3) + tap(X, 160000, 80, x, y) * w3          # pohoří, která jsou vidět z velké dálky
    t = min(max((r - P[0]) / (P[1] - P[0]), 0.), 1.); t = t * t * (3 - 2 * t); s = min(max((r - 60.) / 500., 0.), 1.)
    base = 1.2 + P[2] * s * (wrap(N, x / 1.1 + 70, y / 1.1 + 30) + .4 * wrap(N, x / .42 + 7, y / .42 + 3) - .62)
    if P[3] > 0: f = min(max((r - 420.) / 1500., 0.), 1.); base += P[3] * f * f * (3 - 2 * f) * max(0., wrap(N, x / 2.7 + 410, y / 2.7 + 222) - .25) * 1.35     # předhůří
    return base + (h - base) * t
# ---------- viditelnost: v každém sloupci první bod, kterého se paprsek dotkne ----------
@njit(parallel=True, fastmath=True, cache=True)
def march(P, F, E, W, N, hdg, R, tans, eye):
    nc = len(hdg); nr = len(tans); out = np.zeros((nr, nc), np.float32)
    for c in prange(nc):
        s = math.sin(hdg[c]); k = math.cos(hdg[c]); top = -9.; row = 0; pr = R[0]; pe = -9.
        for q in range(len(R)):
            r = R[q]; e = (ground(P, F, E, W, N, r * s, r * k) - eye - r * r * 6.8e-8) / r
            if e > top:
                while row < nr and tans[row] <= e:
                    out[row, c] = pr + (r - pr) * (min(max((tans[row] - pe) / (e - pe), 0.), 1.) if e > pe else 1.); row += 1
                top = e
            pr = r; pe = e
            if row >= nr: break
    return out
@njit(parallel=True, fastmath=True, cache=True)
def shade_grid(H, R, st, sdx, sdy, tanel, reach):
    """zastínění terénu sluncem: nejvyšší clona ve směru slunce"""
    n = H.shape[0]; O = np.zeros_like(H)
    for j in prange(n):
        for i in range(n):
            x = (i + .5) * st - R; y = R - (j + .5) * st; h = H[j, i]; s = -1e9; d = st * 1.2
            while d < reach:
                if abs(x + sdx * d) > R or abs(y + sdy * d) > R: break
                s = max(s, tap(H, R, st, x + sdx * d, y + sdy * d) - d * tanel - d * .012); d *= 1.13
            O[j, i] = min(max(1 - (s - h) / (6 + st * .35), 0.), 1.)
    return O

@njit(parallel=True, fastmath=True, cache=True)
def paint_land(rh, hdg, P, F, E, W, N, N2, N3, alb, forest, shF, shW, svF, svW, cvF, cvE, L, light, amb, haze, K, M, near, tex, out, eye, tans):
    """barva dopadu: družicové barvy + kámen, sníh a jemná kresba, slunce, stín, vzdušný opar"""
    nr, nc = rh.shape
    for c in prange(nc):
        s = math.sin(hdg[c]); k = math.cos(hdg[c])
        for q in range(nr):
            r = rh[q, c]
            if r <= 0: continue
            x = r * s; y = r * k; e = max(4., r * .0007) if r < 3300 else max(9., r * .00075) if r < 19000 else max(18., r * .0008); h = ground(P, F, E, W, N, x, y)
            nx = ground(P, F, E, W, N, x - e, y) - ground(P, F, E, W, N, x + e, y); ny = ground(P, F, E, W, N, x, y - e) - ground(P, F, E, W, N, x, y + e); nz = 2 * e; nx0 = nx; ny0 = ny; nz0 = nz
            inn = max(abs(x), abs(y)) < 3300
            sh = tap(shF, 4000, 8, x, y) if inn else tap(shW, 40000, 20, x, y); sv = tap(svF, 4000, 8, x, y) if inn else tap(svW, 40000, 20, x, y)
            rt = min(max((r - P[0]) / (P[1] - P[0]), 0.), 1.); sh = 1 - (1 - sh) * rt; sv = 1 - (1 - sv) * rt        # blízko je krajina přidaná, stíny velkých hor tam nepatří
            cv = tap(cvF, 4000, 8, x, y) if inn else tap(cvE, 20000, 20, x, y) if max(abs(x), abs(y)) < 19500 else 1.; cv = 1 - (1 - cv) * rt
            fine = 1.; steep = 1 - nz / math.sqrt(nx * nx + ny * ny + nz * nz)
            # jemné rýhy: na srázu svislé, na mírném svahu skvrnité
            g1 = wrap(N2, x / 11., y / 11.); g2 = wrap(N2, (x + y) / 6. + 40, h / 14.); g3 = wrap(N, x / 38. + 9, y / 38.); g4 = wrap(N2, x / 2.3 + 9, y / 2.3)
            # kresba skály a suti v měřítku jednoho obrazového bodu, ať je povrch ostrý v každé vzdálenosti
            lg = math.log2(max(r * .0011, .25)); l0 = math.floor(lg); fr = lg - l0; c0 = 2. ** l0; ax = abs(nx) / (abs(nx) + abs(ny) + 1e-6); s_ = min(1., steep * 3.4)
            d0 = wrap(N2, x / c0, y / c0) * (1 - s_) + (wrap(N2, y / c0 + 77, h / (2.6 * c0)) * ax + wrap(N2, x / c0 + 11, h / (2.6 * c0)) * (1 - ax)) * s_; c1 = c0 * 2
            d1 = wrap(N2, x / c1, y / c1) * (1 - s_) + (wrap(N2, y / c1 + 77, h / (2.6 * c1)) * ax + wrap(N2, x / c1 + 11, h / (2.6 * c1)) * (1 - ax)) * s_; det = d0 * (1 - fr) + d1 * fr - .5; axs = min(max((ax - .38) / .24, 0.), 1.)
            e0_ = wrap(N3, x / c0, y / c0) * (1 - s_) + (wrap(N3, y / c0 + 7, h / (1.5 * c0)) * axs + wrap(N3, x / c0 + 3, h / (1.5 * c0)) * (1 - axs)) * s_; e1_ = wrap(N3, x / c1, y / c1) * (1 - s_) + (wrap(N3, y / c1 + 7, h / (1.5 * c1)) * axs + wrap(N3, x / c1 + 3, h / (1.5 * c1)) * (1 - axs)) * s_; det += (e0_ * (1 - fr) + e1_ * fr - .5) * .42
            st_ = min(1., steep * 3.2); rough = (g1 * (1 - st_) + g2 * st_) - .5
            rough = rough * min(1., 5200. / r) * .5 + det * 1.25; nx += nz * rough * (.35 + 1.5 * st_) * fine * K[0]; ny += nz * (g3 - .5) * (.3 + 1.1 * st_) * fine * K[0]
            l = 1 / math.sqrt(nx * nx + ny * ny + nz * nz); nx *= l; ny *= l; nz *= l
            rock = min(max((steep - K[1]) / .16, 0.), 1.) * K[2]; snow = 0.
            if K[3] < 9000: snow = min(max((h - K[3] + 420 * (g3 - .5) + 300 * det - 330 * (cv - 1) + 260 * (ny * .7 - nx * .2)) / 260., 0.), 1.) * min(max((.52 - steep + .3 * (g1 - .5)) / .14, 0.), 1.)
            if K[8] > 0: rock = max(rock, 0.)
            v = min(max((nx * L[0] + ny * L[1] + nz * L[2]), 0.), 1.); sh = max(sh, K[9]); lit = v
            t = min(max((r - 900.) / 2600., 0.), 1.); mot = .3 + 1. * wrap(N, x / .5 + 5, y / .5)
            # les na vzdálených svazích: tmavé koruny těsně vedle sebe, mezi nimi stín; vždy aspoň dva obrazové body široké
            ar = tap(alb[0], 40000, 20, x, y); ag = tap(alb[1], 40000, 20, x, y); gr = ag / (ar + 1e-4); crown = 1.
            wood = max(tap(forest, 40000, 20, x, y), min(max((gr - 1.0) / .2, 0.), 1.)) * min(max((K[10] - h + 420 * (g3 - .5) + 260 * (g1 - .5)) / 160., 0.), 1.) * min(max((.74 - steep) / .12, 0.), 1.) * min(max((r - 1100.) / 1300., 0.), 1.)
            if wood > .02:
                lg = math.log2(max(r * .00092, 5.)); l0 = math.floor(lg); fr = lg - l0; c0 = 2. ** l0; c1 = c0 * 2; hh = h + 9 * (g3 - .5)
                w0 = wrap(N3, y / c0 + 31, hh / (1.8 * c0)) * axs + wrap(N3, x / c0 + 53, hh / (1.8 * c0)) * (1 - axs); w1 = wrap(N3, y / c1 + 31, hh / (1.8 * c1)) * axs + wrap(N3, x / c1 + 53, hh / (1.8 * c1)) * (1 - axs)
                ch = c0 * .45; wh = wrap(N3, y / ch + 17, hh / (1.4 * ch)) * axs + wrap(N3, x / ch + 29, hh / (1.4 * ch)) * (1 - axs); cr = min(max((((w0 * (1 - fr) + w1 * fr) * .62 + wh * .38) - .34) / .30, 0.), 1.); crown = 1 - wood + wood * (.46 + 1.08 * cr); sh = max(sh, .24 * wood); det *= 1 - .7 * wood; rock *= 1 - wood; snow *= 1 - .8 * wood; gl = ar * .4 + ag * .6
            fall = 0.
            if K[11] > 0 and wood > .02: fall = wood * min(max((.50 * wrap(N, x / 34. + 3, y / 34.) + .24 * wrap(N2, x / 26. + 3, y / 26.) + .26 * w1 - .86 + K[11]) / .16, 0.), 1.)
            # louka před kopci: řady trsů, které se při pohledu nad zemí překrývají (nejbližší zasažený trs vyhrává)
            turf = 1.; tb = 0.; td = 0.
            if K[13] > 0 and r < 1900 and steep < .25:
                sl = (eye - h) / r - (nx0 * s + ny0 * k) / nz0; kr = math.floor(math.log(r / 30.) / .018)
                for j in range(22, -1, -1):
                    kk = kr - j; R = 30. * math.exp(.018 * kk); ra = (r - R) * sl
                    if ra > K[13] or R < 25: continue
                    u = hdg[c] * R; big = wrap(N3, u / 2.4 + kk * 3.7, kk * 1.31); 
                    if big > K[12]: continue
                    one = wrap(N3, u / .42 + kk * 5.1, kk * 2.7); hb = K[13] * (.30 + .75 * one) * (.42 + .62 * wrap(N3, u / max(.05, R * .0005) + kk * 9.7, kk * 1.9))
                    if hb > ra: tb = min(1., max(ra, 0.) / hb); td = one; turf = (.50 + .72 * tb) * (.72 + .56 * wrap(N3, u / .16 + kk * 2.3, kk * 4.1)); break
                tf = min(max((1900. - r) / 700., 0.), 1.); turf = 1 - tf + tf * turf
            for i in range(3):
                a = tap(alb[i], 40000, 20, x, y); a0 = (near[0, i] * (1 - mot + .3) + near[1, i] * (mot - .3)) * (.62 + .5 * g1 + .26 * g4)
                a = a0 * (1 - t) + a * t; lum = K[4 + i]
                if wood > .02: a = a * (1 - .8 * wood) + (gl * .62 + .012) * (.80 if i == 0 else 1.06 if i == 1 else .52) * .8 * wood
                if fall > 0: a = a * (1 - fall) + a * (1.75 if i == 0 else (.74 + .42 * w0) if i == 1 else .55) * fall
                band = 1. if K[8] <= 0 else 1 + K[8] * (wrap(N2, h / 5.5 + .15 * g3 * 8, 3.) - .5) * (1.15 if i < 2 else .8); a = a * (1 - rock) + (a * .40 + lum * .60) * (.42 + 1.05 * (det + .5)) * band * rock; a *= max(.25, 1 + ((g1 - .5) * .45 * min(1., 5200. / r) + det * 1.15) * K[7]) * crown * turf
                if tb > 0: a *= 1 + (.16 if i == 0 else .05 if i == 1 else -.16) * tb * (td * 2 - .8)
                a = a * (1 - snow) + (.84 if i < 2 else .90) * (.90 + .20 * (det + .5)) * snow
                col = a * (light[i] / math.pi * lit * sh * min(1.12, .5 + .5 * cv) + amb[i] * (.32 + .68 * sv) * cv + light[i] * .035 * L[2] * (.4 + .6 * nz))
                he = max(h, 0.); mist = M[0] * r * ((1 - math.exp(-he / M[1])) / (he / M[1]) if he > 1 else 1.) * (.45 + 1.1 * wrap(N, x / 60. + 11, y / 60. + 2)) * min(1., r / 700.)
                T = math.exp(-r / M[2] * M[4 + i] - mist); out[q, c, i] = col * T + haze[c, i] * (1 - T)
            out[q, c, 3] = 1.

# ---------- stromy ----------
def sprite(kind, book, tint, amb, sun):
    im = np.asarray(Image.open(f'{CAM}p-{kind}.webp').convert('RGBA'), 'f4') / 255; w = im.shape[1] // 2; b = np.power(im[:, :w, :3], 2.2) * tint; l = im[:, w:2 * w, :3] ** 2 * 4; a = np.clip((im[:, :w, 3] - .3) / .32, 0, 1)
    S = np.dstack([b * amb * a[..., None], b * sun * a[..., None], l, a])[::-1]; L = [S]                      # 0-2 okolní světlo, 3-5 slunce, 6-8 ze tří stran, 9 krytí
    while L[-1].shape[0] > 3 and L[-1].shape[1] > 3:
        s = L[-1]; h, w = s.shape[0] // 2 * 2, s.shape[1] // 2 * 2; L.append((s[:h:2, :w:2] + s[1:h:2, :w:2] + s[:h:2, 1:w:2] + s[1:h:2, 1:w:2]) / 4)
    off = [0]; [off.append(off[-1] + q.shape[0] * q.shape[1]) for q in L]; return np.concatenate([q.reshape(-1, 10) for q in L]).astype('f4'), np.array([[q.shape[0], q.shape[1], o] for q, o in zip(L, off)], 'i8'), np.array(book[kind][:4], 'f4')

@njit(parallel=True, fastmath=True, cache=True)
def plant(C, rh, T, sp, info, box, hdg0, ppr, e0, haze, M, N, sunh):
    """T: r, směr, měřítko, druh, zrcadlení, výška paty, osvětlení, tón; od nejvzdálenějších"""
    nr, nc = rh.shape; parts = 64
    for part in prange(parts):
        c0 = part * nc // parts; c1 = (part + 1) * nc // parts
        for q in range(len(T)):
            r = T[q, 0]; k = int(T[q, 3]); s = T[q, 2]; x0, x1, y0, y1 = box[k]; f = T[q, 4]; px = ppr / r * s
            mid = ((T[q, 1] - hdg0) % TAU) * ppr; w = (x1 - x0) * px; h = (y1 - y0) * px; lo = mid + (x0 if f > 0 else -x1) * px
            if h < .8: continue
            hit = False
            for turn in (-1, 0, 1):
                a0 = lo + turn * nc
                if a0 + w >= c0 and a0 < c1: lo = a0; hit = True; break
            if not hit: continue
            base = (math.atan((T[q, 5]) / r) - e0) * ppr + y0 * px; m = 0; I = info[k]
            while m < len(I) - 1 and I[m, 2] >= 0 and I[m, 0] > h * 1.25: m += 1
            sh, sw, o = I[m]; al = ((sunh - T[q, 1] + math.pi) % TAU) - math.pi                                 # slunce vůči pohledu: 0 = svítí proti nám
            a = al * f / 2.0943951; w0 = max(0., 1 - abs(a)); w1 = min(max(1 - abs(a - 1) if a > 0 else -a - 1, 0.), 1.); w2 = min(max(1 - abs(a + 1) if a < 0 else a - 1, 0.), 1.)
            he = max(T[q, 5], 0.); mist = M[0] * r * ((1 - math.exp(-he / M[1])) / (he / M[1]) if he > 1 else 1.) * (.45 + 1.1 * wrap(N, r * math.sin(T[q, 1]) / 60. + 11, r * math.cos(T[q, 1]) / 60. + 2)) * min(1., r / 700.)
            t0 = math.exp(-r / M[2] * M[4] - mist); t1 = math.exp(-r / M[2] * M[5] - mist); t2 = math.exp(-r / M[2] * M[6] - mist)
            for j in range(max(0, int(math.floor(base))), min(nr, int(math.ceil(base + h)) + 1)):
                v = (j + .5 - base) / h
                if v < 0 or v >= 1: continue
                sy = v * sh - .5; jy = int(math.floor(sy)); by = sy - jy; j0 = min(max(jy, 0), sh - 1); j1 = min(max(jy + 1, 0), sh - 1); sha = T[q, 7] * (T[q, 8] + (1 - T[q, 8]) * min(1., v * 1.25))
                for i in range(max(c0, int(math.floor(lo))), min(c1, int(math.ceil(lo + w)) + 1)):
                    rr = rh[j, i]
                    if rr > 0 and rr < r * .996: continue
                    u = (i + .5 - lo) / w
                    if u < 0 or u >= 1: continue
                    if f < 0: u = 1 - u
                    sx = u * sw - .5; ix = int(math.floor(sx)); bx = sx - ix; i0 = min(max(ix, 0), sw - 1); i1 = min(max(ix + 1, 0), sw - 1)
                    A = o + j0 * sw + i0; B = o + j0 * sw + i1; D = o + j1 * sw + i0; E = o + j1 * sw + i1; p = (1 - bx) * (1 - by); g = bx * (1 - by); z = (1 - bx) * by; y = bx * by; S = sp[k]
                    al_ = S[A, 9] * p + S[B, 9] * g + S[D, 9] * z + S[E, 9] * y
                    if al_ < .004: continue
                    lit = ((S[A, 6] * p + S[B, 6] * g + S[D, 6] * z + S[E, 6] * y) * w0 + (S[A, 7] * p + S[B, 7] * g + S[D, 7] * z + S[E, 7] * y) * w1 + (S[A, 8] * p + S[B, 8] * g + S[D, 8] * z + S[E, 8] * y) * w2) * T[q, 6]
                    for n in range(3):
                        am = S[A, n] * p + S[B, n] * g + S[D, n] * z + S[E, n] * y; su = S[A, 3 + n] * p + S[B, 3 + n] * g + S[D, 3 + n] * z + S[E, 3 + n] * y; t = t0 if n == 0 else t1 if n == 1 else t2
                        tone = 1 + (T[q, 9] - .5) * (.34 if n == 0 else .10 if n == 1 else -.1)
                        C[j, i, n] = ((am + su * lit) * sha * tone) * t + haze[i, n] * (1 - t) * al_ + C[j, i, n] * (1 - al_)
                    C[j, i, 3] = al_ + C[j, i, 3] * (1 - al_)

@njit(parallel=True, fastmath=True, cache=True)
def stand(P, F, E, W, N, forest, shF, shW, X, Y, rnd, r0, r1, dens, lim):
    """kde strom roste: podle lesa na snímku, šumu, sklonu a hranice lesa"""
    n = len(X); keep = np.zeros(n, np.bool_); out = np.zeros((n, 5), np.float32)
    for q in prange(n):
        x = X[q]; y = Y[q]; r = math.hypot(x, y)
        if r < r0 or r > r1: continue
        t = min(max((r - 700.) / 1800., 0.), 1.); clump = wrap(N, x / 14. + 31, y / 14. + 17)
        far = tap(forest, 40000, 20, x, y); p = min(1., max(dens[0] + (clump - dens[1]) * dens[2], 0.)) * (1 - t) + min(1., far * dens[3] + dens[4] * max(0., clump - .45) * 2) * t
        if rnd[q, 0] > p: continue
        e = 6.; sl = math.hypot(ground(P, F, E, W, N, x + e, y) - ground(P, F, E, W, N, x - e, y), ground(P, F, E, W, N, x, y + e) - ground(P, F, E, W, N, x, y - e)) / 12.
        if sl > .95 + .3 * rnd[q, 1]: continue
        h = ground(P, F, E, W, N, x, y)
        if h > lim * (.82 + .3 * clump): continue
        keep[q] = True; out[q, 0] = r; out[q, 1] = math.atan2(x, y); out[q, 2] = h; out[q, 3] = tap(shF, 4000, 8, x, y) if max(abs(x), abs(y)) < 3300 else tap(shW, 40000, 20, x, y); out[q, 3] = 1 - (1 - out[q, 3]) * min(max((r - P[0]) / (P[1] - P[0]), 0.), 1.); out[q, 4] = p
    return keep, out

# ---------- eroze: rokle a hřebínky stékající po svahu, které výškový model (30 m) nezná ----------
@njit(fastmath=True, cache=True)
def hash2(i, j):
    h = (i * 374761393 + j * 668265263) & 0x7fffffff; h = ((h ^ (h >> 13)) * 1274126177) & 0x7fffffff; h ^= h >> 16; return (h & 0xffff) / 65535., ((h >> 8) & 0xffff) / 65535.
@njit(parallel=True, fastmath=True, cache=True)
def erode(H, st, sizes, amp, sharp):
    n = H.shape[0]; O = np.empty_like(H)
    for j in prange(n):
        j0 = max(j - 1, 0); j1 = min(j + 1, n - 1)
        for i in range(n):
            i0 = max(i - 1, 0); i1 = min(i + 1, n - 1); gx = (H[j, i1] - H[j, i0]) / ((i1 - i0) * st); gy = (H[j1, i] - H[j0, i]) / ((j1 - j0) * st); sl = math.sqrt(gx * gx + gy * gy)
            if sl < .02: O[j, i] = H[j, i]; continue
            dx = gx / sl; dy = gy / sl; add = 0.; a = amp * min(1., sl * 1.55); x = i * st; y = j * st
            for q in range(len(sizes)):
                sz = sizes[q]; px = x / sz; py = y / sz; ix = int(math.floor(px)); iy = int(math.floor(py)); c = 0.; s = 0.; w = 1e-6; ox = -dy; oy = dx
                for b in range(-1, 3):
                    for e in range(-1, 3):
                        u, v = hash2(ix + e + q * 57, iy + b + q * 131); ex = px - (ix + e + (u - .5) * .8); ey = py - (iy + b + (v - .5) * .8); d2 = ex * ex + ey * ey
                        if d2 > 2.1: continue
                        k = math.exp(-2.1 * d2) - .012; t = (ex * ox + ey * oy) * 6.6; c += math.cos(t) * k; s += math.sin(t) * k; w += k
                m = math.sqrt(c * c + s * s) + 1e-6; mg = min(1., m / w * 1.5); tri = 1 - 2 * math.acos(min(1., max(-1., c / m))) / math.pi; tri = tri * sharp + (c / m) * (1 - sharp)
                add += a * sz * tri * mg; f = -s / m * mg * .62; dx += ox * f; dy += oy * f; l = 1 / math.sqrt(dx * dx + dy * dy); dx *= l; dy *= l; a *= .80
            O[j, i] = H[j, i] + add
    return O
def refine(H, k):
    from scipy.ndimage import zoom
    return H if k == 1 else zoom(H, k, order=3, mode='nearest', grid_mode=True).astype('f4')
def crisp(H, g, k): return np.clip(H + (H - gaussian_filter(H, g)) * k, minimum_filter(H, 5), maximum_filter(H, 5))                                   # zvýrazní hrany a hřebeny, které výškový model zaoblil

# ---------- krajiny ----------
from lands import LANDS, T, D
import times
from own import OWN, HIT, FLAT
@njit(parallel=True, fastmath=True, cache=True)
def zoomed(L, n, k):
    O = np.zeros((n, n), np.float32); m = L.shape[0]
    for j in prange(n):
        v = min(max((j + .5) / k - .5, 0.), m - 1.001); a = int(v); f = v - a
        for i in range(n): u = min(max((i + .5) / k - .5, 0.), m - 1.001); b = int(u); g = u - b; O[j, i] = (L[a, b] * (1 - g) + L[a, b + 1] * g) * (1 - f) + (L[a + 1, b] * (1 - g) + L[a + 1, b + 1] * g) * f
    return O
def terrain(src, spot, hero, ex, sky, q, at):
    """připravený terén jedné vyhlídky: výšky, barvy bez slunce ze snímku, les, vržené stíny a otevřenost k obloze"""
    D = np.load(f'{src}/{spot}.npz'); elev = math.radians(sky['height']); F, W = D['fine'].astype('f4'), D['wide'].astype('f4'); c = len(F) // 2; h0 = float(np.median(F[c - 8:c + 8, c - 8:c + 8])) + q.get('lift', 0)
    if q.get('flat'): F[:] = h0; W[:] = h0
    gy, gx = np.gradient(gaussian_filter(W, 1), ST_WIDE); az, el = map(math.radians, D['sun']); nn = 1 / np.sqrt(gx * gx + gy * gy + 1); ci = np.clip((-gx * math.sin(az) * math.cos(el) + gy * math.cos(az) * math.cos(el) + math.sin(el)) * nn, 0, 1)
    rgb = D['rgb'].astype('f4') / 10000; rgb = rgb * ((math.sin(el) + .30) / (ci + .30))[..., None]; lum = rgb.mean(2)
    forest = np.clip((q.get('dark', .075) - lum) / .022, 0, 1) * np.clip((rgb[..., 1] / (rgb[..., 0] + 1e-4) - .92) / .18, 0, 1); water = np.clip((rgb[..., 2] / (rgb[..., 0] + 1e-4) - 1.25) / .3, 0, 1) * (lum < .055); forest = np.ascontiguousarray((forest * (1 - water)).astype('f4'))
    sat, gain = q.get('sat', 1.25), q.get('gain', 1.5); grey = lum[..., None]; alb = np.clip(grey + (rgb - grey) * sat, .004, 1) * gain * np.array(q.get('tone', [1, 1, 1])); fm = (forest * q.get('wood', .8))[..., None]; alb = alb * (1 - fm) + np.array(q.get('woodtone', [.036, .050, .024])) * (.6 + lum[..., None] * 9) * fm; alb = np.ascontiguousarray(np.clip(alb, 0, .62).astype('f4').transpose(2, 0, 1))
    keep = f'{src}/ostre-{spot}-{ex}-{q.get("lift", 0)}-{int(bool(q.get("flat")))}-{q.get("gully", .085)}.npz'
    if os.path.exists(keep): K_ = np.load(keep); F, E, W, X = K_['F'], K_['E'], K_['W'], K_['X']
    else:
        gu = q.get('gully', .085); hard = q.get('hard', .6); W = gaussian_filter((W - h0) * ex, .7); F = gaussian_filter((F - h0) * ex, .8); c = len(W) // 2; h_ = 20000 // ST_WIDE; W = crisp(W, 2.4, hard); E = refine(W[c - h_:c + h_, c - h_:c + h_], 2); F = refine(crisp(F, 2.6, hard * .6), 2)
        z = np.array([430., 200, 96, 46, 24], 'f4'); W = erode(W, 20., z[:4], gu, .75); X = D['vast'].astype('f4') if 'vast' in D else np.zeros((2, 2), 'f4'); X = erode(crisp(gaussian_filter((X - h0) * ex, .6), 2.4, hard), 80., np.array([1500., 760, 390], 'f4'), gu, .75) if len(X) > 9 else X; E = erode(E, 10., z, gu, .75); F = erode(F, 4., np.array([190., 92, 44, 21, 11], 'f4'), gu * .8, .6); F, E, W, X = [np.ascontiguousarray(a.astype('f4')) for a in (F, E, W, X)]; np.savez(keep + '.tmp.npz', F=F, E=E, W=W, X=X); os.replace(keep + '.tmp.npz', keep)
    dl = (sky['sun'] - at + .5) % 1 - .5; dl = dl if sky.get('low') else max(-.265, min(.265, dl)); elev = elev if sky.get('low') else min(elev, math.radians(34)); sh = hero + dl * TAU          # odpoledne svítí na hory slunce ze strany, aby vynikly hřebeny a rokle
    Ls = np.array([math.sin(sh) * math.cos(elev), math.cos(sh) * math.cos(elev), math.sin(elev)], 'f4')
    shF, shW = [shade_grid(a, R, st, math.sin(sh), math.cos(sh), math.tan(elev), d) for a, R, st, d in ((F[::2, ::2].copy(), R_FINE, ST_FINE, 2500), (W, R_WIDE, ST_WIDE, 14000))]
    def wide(H, g):                                                             # široké rozostření přes zmenšeninu
        k = max(1, int(g / 3)); n = H.shape[0] // k * k; k = next(i for i in range(k, 0, -1) if H.shape[0] % i == 0); n = H.shape[0]; L = gaussian_filter(H.reshape(n // k, k, n // k, k).mean((1, 3)), g / k); return zoomed(L, n, k)
    def svf(H, st): v = np.zeros_like(H); [np.add(v, np.clip((wide(H, s / st) - H) / (s * .38), -.35, 1) * k, out=v) for s, k in ((60, .3), (220, .4), (700, .4))]; return np.ascontiguousarray(np.clip(1 - np.maximum(v, 0) * 1.35, .18, 1).astype('f4'))
    def cave(H, st): b = gaussian_filter(H, 34 / st); c_ = gaussian_filter(H, 100 / st); return np.ascontiguousarray(np.clip(1 - np.maximum((b - H) / 15, 0) * .62 - np.maximum((c_ - H) / 42, 0) * .5 + np.maximum((H - b) / 15, 0) * .32, .34, 1.3).astype('f4'))      # rokle tmavší, hřbítky světlejší
    return dict(X=X, h0=h0, dem=D['wide'], E=E, cvF=cave(F[::2, ::2], ST_FINE), cvE=cave(E[::2, ::2], 20.), F=F, W=W, alb=alb, forest=forest, shF=shF, shW=shW, svF=svf(F[::2, ::2].copy(), ST_FINE), svW=svf(W, ST_WIDE), L=Ls, sh=sh, hdg0=hero - at * TAU)
AT = (.24, .73)                                                                 # místa na obvodu, kam míří první a druhá vyhlídka; první záběr osad je kolem .24, slunce kolem .60
def sink(im, side):
    """pohoří se na kraji své části obzoru svažuje k zemi: sloupce se posouvají dolů"""
    n = im.shape[1]; u = (np.arange(n) + .5) / n; a0, a1, w = -.13, .545, .075; d = np.minimum((u - a0) % 1, 1); v = np.clip(d / w, 0, 1) * np.clip(((a1 - u) % 1) / w, 0, 1) * (((u - a0) % 1) < (a1 - a0) % 1)
    if side: v = np.clip(1.25 - 1.25 * v, 0, 1)
    v = v * v * (3 - 2 * v); H = im.shape[0]; base = int(H / 17); y = np.arange(H)[:, None] + (1 - v)[None] * (H - base) * (np.arange(H)[:, None] >= base); im = np.concatenate([im, np.zeros((2, n, 4), 'f4')]); i = np.clip(np.floor(y), 0, H).astype(int); f = (y - i)[..., None].clip(0, 1); x = np.arange(n)[None]; out = im[i, x] * (1 - f) + im[i + 1, x] * f; return out.astype('f4')
def low_sun(name, u, day, out=CAM):
    """místo, kde je hřeben hor poblíž zapadajícího slunce nejnižší, a výška slunce těsně nad ním"""
    p = f'{out}/horizon.json'; J = json.load(open(p if os.path.exists(p) else ROOT + 'data/horizon.json')); us = np.linspace(u - .024, u + .024, 25); h = np.zeros(25)
    for layer in ('far', 'near'):
        v = J.get(name, {}).get(layer) or J.get(day, {}).get(layer)
        if not v: continue
        n_ = f'{layer}-{name if layer in J.get(name, {}) else day}.webp'; a = np.asarray(Image.open(f'{out}/{n_}' if os.path.exists(f'{out}/{n_}') else CAM + n_))[..., 3]; H, W = a.shape
        for i, q in enumerate(us): c = a[:, np.arange(int((q - .004) * W), int((q + .004) * W)) % W]; r = np.argmax((c > 128).mean(1) > .3) if (c > 128).any() else H; h[i] = max(h[i], v[1] - r / H * (v[1] - v[0]))
    i = int(np.argmin(h + 60 * abs(us - u))); return round(float(us[i]), 4), round(max(4.2, float(h[i]) + 1.3), 2)
def over_ridge(name, sun, out):
    """stejné slunce, jaké má krajina, jen výš, kdyby ho v daném místě zakryl skutečný hřeben (podle už hotového denního pásu)"""
    p = next(p for p in (f'{out}/far-{name}.webp', f'{CAM}far-{name}.webp') if os.path.exists(p)); a = np.asarray(Image.open(p))[..., 3] > 128; H, W = a.shape; c = a[:, np.arange(int((sun[0] - .012) * W), int((sun[0] + .012) * W)) % W]
    r = (H - np.argmax(c, 0).min()) / W * 360 - 1 if c.any() else -1; return sun[0], round(max(sun[1], float(r) + 1.4), 2)
def true_land(name, S, when=None):
    """skutečný vzdálený obzor jedné osady: stejná krajina a světlo, ale hory z jejího místa a ve skutečné výšce"""
    o, (_, _, look, top, h0), c = OWN[name], HIT[name], S['camps'][name]; land = c['land']; q = {**LANDS[land], 'far': [(name, look, 1)], 'land': land, 'only': 'far', 'hills': 0, 'roll': 3, 'top': top + 2.2, 'q': o.get('q', 90)}
    q['at'] = (((c.get('times') or {}).get(when) or {}).get('sky', c.get('sky') or {}).get('turn', S['lands'][land]['sky']['turn']) + (c.get('yaw') or 0) / TAU) % 1; q['snow'] = o['snow'] - h0 if 'snow' in o else 9999; q['treeline'] = o['line'] - h0 if 'line' in o else 9999; q['clear'] = o.get('clear', max(q['clear'], 30000))
    w = c.get('water') or {}; q['wet'] = (q['at'] + (w['t'] - (c.get('yaw') or 0)) / TAU) % 1 if w.get('k') in ('sea', 'lake') and not w.get('far') else None; q['trees'] = q['trees'] if o.get('line') != 0 else []
    if 'wood' in o: q['trees'] = {'none': [], 'high': [T(['oak', 'pine_b', 'oak', ('oak', D), 'pine_a', ('sh2_a', D)], (160, 7000), 10, (.55, 1.05), (.02, .50, 2.6, 1.1, .3))]}[o['wood']]
    return q
def bake(src, name, fast=False, out=CAM, only=None, when=None, tmp=None):
    S = json.load(open(ROOT + 'data/scenes.json')); own = name in OWN; t0 = time.time(); q = true_land(name, S, when) if own else LANDS[name]; only = q.get('only', only); sc = S['lands'][q.get('land', name)]; sky = {**sc['sky'], **q.get('sky', {})}; tag = name + ('-' + when if when else ''); q = dict(q)
    HZ = json.load(open(ROOT + 'data/horizon.json'))
    if when: sky.update(times.sky(q.get('land', name), when)); sky['low'] = 1; sky['sun'], sky['height'] = HZ[f"{q.get('land', name)}-{when}"]['sun'] if f"{q.get('land', name)}-{when}" in HZ else low_sun(name, sky['sun'], q.get('land', name), out); q.update(haze=[1, 1, 1], hazesat=1.15, hz=(1.5, 7), mist=max(q.get('mist', 0) * (1.5 if when == 'dawn' else 1.1), .22 if when == 'dawn' else .08))
    if when and own: sky['sun'], sky['height'] = over_ridge(name, (sky['sun'], sky['height']), out)
    if when: print(tag, 'slunce', sky['sun'], sky['height'])
    book = json.load(open(CAM + 'plants.json')); air = np.array(sky.get('air', [0, 0, 0])); light = np.array(sky['light'], 'f4')
    far = q['far'] or [(q['spot'], 0, 1)]; ground_ = [terrain(src, s, math.radians(h), e, sky, q, at) for (s, h, e), at in zip(far[:1 if only == 'near' else 2], (q['at'],) if own else AT)]
    N, N2, N3 = noise(1024, 3.4, 3), noise(1024, 1.5, 5), np.random.default_rng(9).random((1024, 1024)).astype('f4'); P0 = np.array([*q.get('blend', (900, 2600)), q.get('roll', 9), q.get('hills', 60)], 'f4'); P1 = np.array([1300, 5200, P0[2], P0[3] * .6], 'f4'); eye = 1.2 + 1.66
    # obloha jako barva oparu
    dome, pan = [np.asarray(Image.open(f'{CAM}{n}-{sky["k"]}.webp').convert('RGB'), 'f4') / 255 for n in ('sky', 'pan')]; hz = q.get('hz', (2, 8))
    rows = [int((.5 - e / 180) * dome.shape[0]) for e in np.linspace(*hz, 5)]; ring = und(dome[rows]).mean(0); ring = ring.reshape(1024, -1, 3).mean(1); g_ = ring.mean(1, keepdims=True); ring = ring * np.minimum(1, np.median(g_) * 3.4 / g_); g_ = np.minimum(g_, np.median(g_) * 3.4)      # záře u slunce se ztlumí jako celek, aby nezměnila barvu
    ring = np.maximum(g_ + (ring - g_) * q.get('hazesat', .75), g_ * .22); ring = np.array([np.convolve(np.tile(ring[:, i], 3), np.hanning(121) / np.hanning(121).sum(), 'same')[len(ring):2 * len(ring)] for i in range(3)]).T + air * .8
    turf_ = sc.get('grass', {}); K = np.array([q.get('rough', 1), q.get('cliff', .22), q.get('rock', .8), q.get('snow', 9999), *q.get('stone', [.20, .19, .18]), q.get('mottle', 1), q.get('strata', 0), .10 if when else .40, q.get('treeline', q.get('snow', 9999) - 450), q.get('autumn', 0), 0 if q.get('nograss') else min(1, .25 + .75 * turf_.get('n', 1)) if turf_.get('n', 1) else 0, .72 * turf_.get('h', 1) * .62], 'f4'); M = np.array([q.get('mist', 0) / 1000 * (1 if when else .62), q.get('misth', 90), q.get('clear', 26000) * (1 if when else 1.7), 0, *q.get('scatter', [.8, 1, 1.3])], 'f4'); hzc = np.array(q.get('haze', [1, 1, 1])); near = np.array([sc['ground']['f1'], sc['ground']['f2']], 'f4') * np.array(q.get('field', [1, 1, 1])); amb = np.array(sky['amb'], 'f4') * 1.0 + air * .8; print(name, 'příprava', round(time.time() - t0), flush=True)
    res = {'sun': [sky['sun'], sky['height']]} if when else {}
    split = q.get('split', 2600); WF, WN = 12288, 16000
    for layer, (ra, rb, WD, e0, e1) in {'far': (split, 42000, WF, -1., q.get('top', 16)), 'near': (40, split, WN, -2.5, q.get('neartop', 15))}.items():
        if only and layer != only or layer == 'far' and q.get('nofar'): continue
        t0 = time.time(); layers = []; WD = WD // 3 if fast else WD; ppr = WD / TAU; HT = int(math.ceil(math.radians(e1 - e0) * ppr / 4) * 4); ss = 1 if fast else 2; e0r = math.radians(e0)
        for side, G in enumerate(ground_[:2 if layer == 'far' else 1]):
            P = P1 if side else P0; F, E, W, sh = G['F'], G['E'], (G['W'], G['X']), G['sh']; hdg0 = G['hdg0']; hdg = hdg0 + (np.arange(WD * ss) + .5) / (WD * ss) * TAU; tans = np.tan(e0r + (np.arange(HT * ss) + .5) / (ppr * ss)); R = np.geomspace(260 if layer == 'far' else ra, 150000 if own else rb,                              # vzdálená vrstva začíná blíž, aby u moře byly vidět i paty kopců
                900 if fast else 4200 if own else 3400)
            haze = np.array([np.interp(((np.arange(WD * ss) + .5) / (WD * ss)) * len(ring), np.arange(len(ring)) + .5, ring[:, i], period=len(ring)) for i in range(3)]).T.astype('f4') * hzc.astype('f4')
            mem = f'{tmp}/{name}-{layer}-{side}.npy' if tmp else ''                      # průsečíky paprsků jsou pro všechny denní doby stejné
            if mem and os.path.exists(mem): rh = np.load(mem)
            else:
                rh = march(P, F, E, W, N, hdg, R, tans, eye)
                if mem: np.save(mem, rh)
            print(' ', layer, 'paprsky', round(time.time() - t0, 1), flush=True); C = np.zeros((HT * ss, WD * ss, 4), 'f4'); paint_land(rh, hdg, P, F, E, W, N, N2, N3, G['alb'], G['forest'], G['shF'], G['shW'], G['svF'], G['svW'], G['cvF'], G['cvE'], G['L'], light, amb, haze, K, M, near, None, C, eye, tans)
            if own:                                                         # moře a voda před osadou: hladina až k obzoru, ne louka
                hx, hy = rh * np.sin(hdg)[None], rh * np.cos(hdg)[None]; n = len(G['dem']); ix, iy = np.clip(((hx + R_WIDE) / ST_WIDE).astype(int), 0, n - 1), np.clip(((R_WIDE - hy) / ST_WIDE).astype(int), 0, n - 1); wet = (G['dem'][iy, ix] <= .05) & (np.maximum(abs(hx), abs(hy)) < R_WIDE - 100) & (rh > 2300)
                if q['wet'] is not None: d_ = abs(((np.arange(WD * ss) + .5) / (WD * ss) - q['wet'] + .5) % 1 - .5); wet |= (d_ < .235)[None] & (rh > 0) & (rh < 2600)
                wet &= (tans < 0)[:, None]                                  # hladina nikdy není nad obzorem
                if wet.any(): rip = .9 + .2 * np.random.default_rng(3).random((HT * ss, 1)); C[..., :3] = np.where(wet[..., None], haze[None] * np.array([.50, .62, .70], 'f4') * rip[..., None], C[..., :3])
                del hx, hy, ix, iy, wet
            C = C.reshape(HT, ss, WD, ss, 4).mean((1, 3)); rh = np.ascontiguousarray(rh[::ss, ::ss]); haze = np.ascontiguousarray(haze[::ss]); print(' ', layer, 'terén', round(time.time() - t0, 1), flush=True)
            # stromy
            g = np.random.default_rng(q.get('seed', 11)); rows_ = []; kinds = []; sp = []; info = []; box = []
            for grp in q['trees']:
                if layer not in grp.get('in', ('near', 'far')): continue
                a, b = grp['r']; a, b = max(a, 160 if layer == 'near' else 1000), min(b, split if layer == 'near' else 7000)
                if b <= a: continue
                k0 = len(kinds); ks = grp['p']
                for k, tint in ks: kinds.append(k); S = sprite(k, book, np.array(tint, 'f4'), amb, light / math.pi); sp.append(S[0]); info.append(S[1]); box.append(S[2])
                for lo, hi in zip((a, 700, 1600, 3200), (700, 1600, 3200, b)):                                # dál od kamery řidší síť, větší skupiny
                    lo, hi = max(lo, a), min(hi, b)
                    if hi <= lo: continue
                    gap = grp['gap'] * (1 if hi <= 700 else 1.12 if hi <= 1600 else 1.4 if hi <= 3200 else 1.9); n = int(math.pi * (hi * hi - lo * lo) / gap ** 2); r = np.sqrt(g.uniform(lo * lo, hi * hi, n)); a_ = g.uniform(0, TAU, n); X, Y = r * np.sin(a_), r * np.cos(a_); rnd = g.random((n, 2)).astype('f4')
                    kp, o = stand(P, F, E, W, N, G['forest'], G['shF'], G['shW'], X, Y, rnd, lo, hi, np.array([*grp['dens']], 'f4'), grp.get('line', 9999)); o = o[kp]
                    if grp['r'][1] > 1000:                                          # ve výhledu za osadou les ustoupí, aby byly vidět hory
                        d_ = abs(((o[:, 1] - hdg0) / TAU) % 1 - q.get('at', AT[0])); sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); o = o[g.random(len(o)) > q.get('veil', .86) * (1 - sm(.08, .15, d_)) * (1 - sm(500, 1100, o[:, 0]))]
                    if own:                                                         # stromy jen na souši, ne ve vodě ani na jejím zakresleném okraji
                        n_ = len(G['dem']); lx, ly = o[:, 0] * np.sin(o[:, 1]), o[:, 0] * np.cos(o[:, 1]); dry = G['dem'][np.clip(((R_WIDE - ly) / ST_WIDE).astype(int), 0, n_ - 1), np.clip(((lx + R_WIDE) / ST_WIDE).astype(int), 0, n_ - 1)] > .8
                        if q['wet'] is not None: dry &= (o[:, 0] > 2600) | (o[:, 2] > eye) | (abs(((o[:, 1] - hdg0) / TAU - q['wet'] + .5) % 1 - .5) > .235)
                        o = o[dry]
                    m = len(o); s = g.uniform(*grp['s'], m) * (1 if hi <= 1600 else 1.12 if hi <= 3200 else 1.35)
                    T = np.zeros((m, 10), 'f4'); T[:, 0] = o[:, 0]; T[:, 1] = o[:, 1]; T[:, 2] = s; T[:, 3] = k0 + g.integers(0, len(ks), m); T[:, 4] = np.where(g.random(m) < .5, -1, 1); T[:, 5] = o[:, 2] - eye - o[:, 0] ** 2 * 6.8e-8; T[:, 6] = np.clip(o[:, 3], .04, 1); T[:, 7] = g.uniform(.72, 1.18, m) * q.get('leaf', 1.3); T[:, 8] = grp.get('deep', .35); T[:, 9] = g.random(m); rows_.append(T)
            if rows_:
                T = np.concatenate(rows_); T = T[np.argsort(-T[:, 0])]; L = max(len(i) for i in info); I = np.full((len(info), L, 3), -1, 'i8'); [I.__setitem__((j, slice(0, len(i))), i) for j, i in enumerate(info)]
                big = max(len(s) for s in sp); S = np.zeros((len(sp), big, 10), 'f4'); [S.__setitem__((j, slice(0, len(s))), s) for j, s in enumerate(sp)]
                plant(C, rh, T, S, I, np.array(box, 'f4'), hdg0, ppr, e0r, haze, M, N, sh); print(' ', layer, len(T), 'stromů', round(time.time() - t0, 1), flush=True)
            layers.append(C)
        if len(layers) > 1: a, b = sink(layers[0], 0), sink(layers[1], 1); C = a + b * (1 - a[..., 3:])
        else: C = layers[0]
        A = np.clip(C[..., 3:], 0, 1); col = C[..., :3] / np.maximum(A, 1e-4); im = np.dstack([enc(col), A])
        # doostření: drobná kresba o něco víc, velké tvary jen trochu; vážené krytím, aby obrys neměl lem
        def soft(g): w_ = gaussian_filter(im[..., 3], g, mode=('nearest', 'wrap')) + 1e-4; return np.dstack([gaussian_filter(im[..., i] * im[..., 3], g, mode=('nearest', 'wrap')) / w_ for i in range(3)])
        rgb_ = im[..., :3]; im[..., :3] = np.clip(rgb_ + (rgb_ - soft(1.2)) * .75 + (rgb_ - soft(16)) * (.12 if when else .30), rgb_ * .55, rgb_ * 1.5 + .02)
        # barva i za obrysem, aby na hraně nevznikl tmavý lem
        for _ in range(3):
            m = im[..., 3] > .02; up = np.roll(im[..., :3], 1, 0); im[..., :3] = np.where(m[..., None], im[..., :3], up)
        im = (np.clip(im[::-1], 0, 1) * 255 + .5).astype('u1'); top = int(np.argmax(im[..., 3].max(1) > 0)); top = max(0, top - 4); im = im[top:]; e1 = e0 + math.degrees(im.shape[0] / ppr)
        f = f'{out}/{layer}-{tag}.webp'; Image.fromarray(im).save(f, quality=q.get('q', 91 if layer == 'far' else 80), alpha_quality=90, method=4); res[layer] = [e0, round(e1, 4)]; print(' ', f, im.shape, os.path.getsize(f) // 1000, 'kB', round(time.time() - t0, 1), flush=True)
    return res
if __name__ == '__main__':
    a = sys.argv[1:]; fast = '--fast' in a; out = a[a.index('--out') + 1] if '--out' in a else CAM; only = a[a.index('--only') + 1] if '--only' in a else None; when = a[a.index('--time') + 1] if '--time' in a else None; tmp = a[a.index('--tmp') + 1] if '--tmp' in a else None; os.makedirs(out, exist_ok=True); ls = [x for x in a[1:] if not x.startswith('--') and x not in (out, only, when, tmp)]
    p = f'{out}/horizon.json' if '--out' in a else ROOT + 'data/horizon.json'
    for n in ls:
        r = bake(a[0], n, fast, out, only, when, tmp); J = json.load(open(p)) if os.path.exists(p) else {}; n += '-' + when if when else ''; J[n] = {**J.get(n, {}), **r}; json.dump(J, open(p, 'w'), separators=(',', ':'))
