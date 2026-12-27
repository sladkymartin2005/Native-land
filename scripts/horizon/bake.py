"""Hory a lesy v pozadí osad. Ze skutečných výšek a družicových barev (scripts/horizon/fetch.py) vykreslí celý obzor dokola,
   nasvícený sluncem a oblohou dané krajiny, a osází ho stejnými předem vykreslenými stromy, jaké stojí v osadě.
   python scripts/horizon/bake.py <složka s podklady> <krajina …> [--fast] [--out složka]
   → media/camera/near-<krajina>.webp (kopce a les od 160 m), far-<krajina>.webp (pohoří) a data/horizon.json (rozsah výšek ve stupních)
   Obraz drží jas ve formátu c/(1+c) s gamou 2,2 jako fotografie oblohy; průhlednost je obrys proti nebi. Potřebuje numpy, numba, pillow, scipy."""
import sys, os, json, math, time
import numpy as np, numba as nb
from numba import njit, prange
from PIL import Image
from scipy.ndimage import gaussian_filter
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../'); CAM = ROOT + 'media/camera/'; TAU = 2 * math.pi
R_WIDE, ST_WIDE, R_FINE, ST_FINE = 40000, 20, 4000, 8
und = lambda c: (lambda q: q / (1 - q))(np.minimum(np.power(np.maximum(c, 0), 2.2), .976))
enc = lambda c: np.power(np.clip(c / (1 + c), 0, 1), 1 / 2.2)

# ---------- vzorkování ----------
@njit(fastmath=True, cache=True)
def tap(A, R, st, x, y):
    n = A.shape[0]; u = (x + R) / st - .5; v = (R - y) / st - .5; u = min(max(u, 0.), n - 1.001); v = min(max(v, 0.), n - 1.001); i = int(u); j = int(v); a = u - i; b = v - j
    return (A[j, i] * (1 - a) + A[j, i + 1] * a) * (1 - b) + (A[j + 1, i] * (1 - a) + A[j + 1, i + 1] * a) * b
@njit(fastmath=True, cache=True)
def wrap(N, x, y):                                                            # opakovatelný šum
    n = N.shape[0]; fx = math.floor(x); fy = math.floor(y); a = x - fx; b = y - fy; i = int(fx) % n; j = int(fy) % n; i1 = (i + 1) % n; j1 = (j + 1) % n
    return (N[j, i] * (1 - a) + N[j, i1] * a) * (1 - b) + (N[j1, i] * (1 - a) + N[j1, i1] * a) * b
def noise(n=1024, beta=1.9, seed=1):
    g = np.random.default_rng(seed); f = np.fft.fft2(g.normal(size=(n, n))); k = np.hypot(*np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n))); k[0, 0] = 1; x = np.fft.ifft2(f / k ** (beta / 2)).real; x -= x.mean(); r = np.argsort(np.argsort(x.ravel())).reshape(n, n) / (n * n); return r.astype('f4')
@njit(fastmath=True, cache=True)
def ground(P, F, W, N, x, y):
    """výška nad vyhlídkou: blízko mírné zvlnění, dál skutečný terén"""
    r = math.hypot(x, y); m = max(abs(x), abs(y)); w = min(max((m - 3300.) / 600., 0.), 1.)
    h = tap(W, 40000, 20, x, y) if w >= 1 else tap(F, 4000, 8, x, y) * (1 - w) + (tap(W, 40000, 20, x, y) * w if w > 0 else 0.)
    t = min(max((r - P[0]) / (P[1] - P[0]), 0.), 1.); t = t * t * (3 - 2 * t); s = min(max((r - 60.) / 500., 0.), 1.)
    base = 1.2 + P[2] * s * (wrap(N, x / 1.1 + 70, y / 1.1 + 30) + .4 * wrap(N, x / .42 + 7, y / .42 + 3) - .62)
    if P[3] > 0: f = min(max((r - 420.) / 1500., 0.), 1.); base += P[3] * f * f * (3 - 2 * f) * max(0., wrap(N, x / 2.7 + 410, y / 2.7 + 222) - .25) * 1.35     # předhůří
    return base + (h - base) * t
# ---------- viditelnost: v každém sloupci první bod, kterého se paprsek dotkne ----------
@njit(parallel=True, fastmath=True, cache=True)
def march(P, F, W, N, hdg, R, tans, eye):
    nc = len(hdg); nr = len(tans); out = np.zeros((nr, nc), np.float32)
    for c in prange(nc):
        s = math.sin(hdg[c]); k = math.cos(hdg[c]); top = -9.; row = 0; pr = R[0]; pe = -9.
        for q in range(len(R)):
            r = R[q]; e = (ground(P, F, W, N, r * s, r * k) - eye - r * r * 6.8e-8) / r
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
def paint_land(rh, hdg, P, F, W, N, N2, alb, shF, shW, svF, svW, L, light, amb, haze, K, M, near, tex, out, eye, tans):
    """barva dopadu: družicové barvy + kámen, sníh a jemná kresba, slunce, stín, vzdušný opar"""
    nr, nc = rh.shape
    for c in prange(nc):
        s = math.sin(hdg[c]); k = math.cos(hdg[c])
        for q in range(nr):
            r = rh[q, c]
            if r <= 0: continue
            x = r * s; y = r * k; e = max(5., r * .0016 + (4. if r < 3300 else 9.)); h = ground(P, F, W, N, x, y)
            nx = ground(P, F, W, N, x - e, y) - ground(P, F, W, N, x + e, y); ny = ground(P, F, W, N, x, y - e) - ground(P, F, W, N, x, y + e); nz = 2 * e
            inn = max(abs(x), abs(y)) < 3300
            sh = tap(shF, 4000, 8, x, y) if inn else tap(shW, 40000, 20, x, y); sv = tap(svF, 4000, 8, x, y) if inn else tap(svW, 40000, 20, x, y)
            rt = min(max((r - P[0]) / (P[1] - P[0]), 0.), 1.); sh = 1 - (1 - sh) * rt; sv = 1 - (1 - sv) * rt        # blízko je krajina přidaná, stíny velkých hor tam nepatří
            fine = min(1., 5200. / r); steep = 1 - nz / math.sqrt(nx * nx + ny * ny + nz * nz)
            # jemné rýhy: na srázu svislé, na mírném svahu skvrnité
            g1 = wrap(N2, x / 11., y / 11.); g2 = wrap(N2, (x + y) / 6. + 40, h / 14.); g3 = wrap(N, x / 38. + 9, y / 38.); g4 = wrap(N2, x / 2.3 + 9, y / 2.3); st_ = min(1., steep * 3.2); rough = (g1 * (1 - st_) + g2 * st_) - .5
            nx += nz * rough * (.35 + 1.5 * st_) * fine * K[0]; ny += nz * (g3 - .5) * (.3 + 1.1 * st_) * fine * K[0]
            l = 1 / math.sqrt(nx * nx + ny * ny + nz * nz); nx *= l; ny *= l; nz *= l
            rock = min(max((steep - K[1]) / .16, 0.), 1.) * K[2]; snow = 0.
            if K[3] < 9000: snow = min(max((h - K[3] + 420 * (g3 - .5) + 260 * (ny * .7 - nx * .2)) / 260., 0.), 1.) * min(max((.52 - steep + .3 * (g1 - .5)) / .14, 0.), 1.)
            v = min(max((nx * L[0] + ny * L[1] + nz * L[2]), 0.), 1.); lit = v * sh
            t = min(max((r - 900.) / 2600., 0.), 1.); mot = .3 + 1. * wrap(N, x / .5 + 5, y / .5)
            for i in range(3):
                a = tap(alb[i], 40000, 20, x, y); a0 = (near[0, i] * (1 - mot + .3) + near[1, i] * (mot - .3)) * (.62 + .5 * g1 + .26 * g4)
                a = a0 * (1 - t) + a * t; lum = K[4 + i]; a = a * (1 - rock) + (a * .35 + lum * .65) * (.35 + 1.15 * g2) * rock; a *= 1 + (g1 - .5) * .75 * fine * K[7]
                a = a * (1 - snow) + (.86 if i < 2 else .90) * snow
                col = a * (light[i] / math.pi * lit + amb[i] * (.32 + .68 * sv) + light[i] * .035 * L[2] * (.4 + .6 * nz))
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
def stand(P, F, W, N, forest, shF, shW, X, Y, rnd, r0, r1, dens, lim):
    """kde strom roste: podle lesa na snímku, šumu, sklonu a hranice lesa"""
    n = len(X); keep = np.zeros(n, np.bool_); out = np.zeros((n, 5), np.float32)
    for q in prange(n):
        x = X[q]; y = Y[q]; r = math.hypot(x, y)
        if r < r0 or r > r1: continue
        t = min(max((r - 700.) / 1800., 0.), 1.); clump = wrap(N, x / 14. + 31, y / 14. + 17)
        far = tap(forest, 40000, 20, x, y); p = min(1., max(dens[0] + (clump - dens[1]) * dens[2], 0.)) * (1 - t) + min(1., far * dens[3] + dens[4] * max(0., clump - .45) * 2) * t
        if rnd[q, 0] > p: continue
        e = 6.; sl = math.hypot(ground(P, F, W, N, x + e, y) - ground(P, F, W, N, x - e, y), ground(P, F, W, N, x, y + e) - ground(P, F, W, N, x, y - e)) / 12.
        if sl > .95 + .3 * rnd[q, 1]: continue
        h = ground(P, F, W, N, x, y)
        if h > lim * (.82 + .3 * clump): continue
        keep[q] = True; out[q, 0] = r; out[q, 1] = math.atan2(x, y); out[q, 2] = h; out[q, 3] = tap(shF, 4000, 8, x, y) if max(abs(x), abs(y)) < 3300 else tap(shW, 40000, 20, x, y); out[q, 3] = 1 - (1 - out[q, 3]) * min(max((r - P[0]) / (P[1] - P[0]), 0.), 1.); out[q, 4] = p
    return keep, out

# ---------- krajiny ----------
from lands import LANDS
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
    F, W = (F - h0) * ex, (W - h0) * ex; W = np.ascontiguousarray(gaussian_filter(W, .6)); F = np.ascontiguousarray(gaussian_filter(F, .7))
    sh = hero + (sky['sun'] - at) * TAU; Ls = np.array([math.sin(sh) * math.cos(elev), math.cos(sh) * math.cos(elev), math.sin(elev)], 'f4')
    shF, shW = [shade_grid(a, R, st, math.sin(sh), math.cos(sh), math.tan(elev), d) for a, R, st, d in ((F, R_FINE, ST_FINE, 2500), (W, R_WIDE, ST_WIDE, 14000))]
    def wide(H, g):                                                             # široké rozostření přes zmenšeninu
        k = max(1, int(g / 3)); n = H.shape[0] // k * k; k = next(i for i in range(k, 0, -1) if H.shape[0] % i == 0); n = H.shape[0]; L = gaussian_filter(H.reshape(n // k, k, n // k, k).mean((1, 3)), g / k); return zoomed(L, n, k)
    def svf(H, st): v = np.zeros_like(H); [np.add(v, np.clip((wide(H, s / st) - H) / (s * .38), -.35, 1) * k, out=v) for s, k in ((60, .3), (220, .4), (700, .4))]; return np.ascontiguousarray(np.clip(1 - np.maximum(v, 0) * 1.35, .18, 1).astype('f4'))
    return dict(F=F, W=W, alb=alb, forest=forest, shF=shF, shW=shW, svF=svf(F, ST_FINE), svW=svf(W, ST_WIDE), L=Ls, sh=sh, hdg0=hero - at * TAU)
AT = (.24, .73)                                                                 # místa na obvodu, kam míří první a druhá vyhlídka; první záběr osad je kolem .24, slunce kolem .60
def sink(im, side):
    """pohoří se na kraji své části obzoru svažuje k zemi: sloupce se posouvají dolů"""
    n = im.shape[1]; u = (np.arange(n) + .5) / n; a0, a1, w = -.13, .545, .075; d = np.minimum((u - a0) % 1, 1); v = np.clip(d / w, 0, 1) * np.clip(((a1 - u) % 1) / w, 0, 1) * (((u - a0) % 1) < (a1 - a0) % 1)
    if side: v = np.clip(1.25 - 1.25 * v, 0, 1)
    v = v * v * (3 - 2 * v); H = im.shape[0]; base = int(H / 17); y = np.arange(H)[:, None] + (1 - v)[None] * (H - base) * (np.arange(H)[:, None] >= base); im = np.concatenate([im, np.zeros((2, n, 4), 'f4')]); i = np.clip(np.floor(y), 0, H).astype(int); f = (y - i)[..., None].clip(0, 1); x = np.arange(n)[None]; out = im[i, x] * (1 - f) + im[i + 1, x] * f; return out.astype('f4')
def bake(src, name, fast=False, out=CAM, only=None):
    t0 = time.time(); q = LANDS[name]; only = q.get('only', only); sc = json.load(open(ROOT + 'data/scenes.json'))['lands'][q.get('land', name)]; sky = {**sc['sky'], **q.get('sky', {})}; book = json.load(open(CAM + 'plants.json')); air = np.array(sky.get('air', [0, 0, 0])); light = np.array(sky['light'], 'f4')
    far = q['far'] or [(q['spot'], 0, 1)]; ground_ = [terrain(src, s, math.radians(h), e, sky, q, at) for (s, h, e), at in zip(far[:1 if only == 'near' else 2], AT)]
    N, N2 = noise(1024, 3.4, 3), noise(1024, 1.5, 5); P0 = np.array([*q.get('blend', (900, 2600)), q.get('roll', 9), q.get('hills', 60)], 'f4'); P1 = np.array([1300, 5200, P0[2], P0[3] * .6], 'f4'); eye = 1.2 + 1.66
    # obloha jako barva oparu
    dome, pan = [np.asarray(Image.open(f'{CAM}{n}-{sky["k"]}.webp').convert('RGB'), 'f4') / 255 for n in ('sky', 'pan')]; hz = q.get('hz', (2, 8))
    rows = [int((.5 - e / 180) * dome.shape[0]) for e in np.linspace(*hz, 5)]; ring = und(dome[rows]).mean(0); ring = np.minimum(ring, np.median(ring, 0) * 4); g_ = ring.mean(1, keepdims=True); ring = g_ + (ring - g_) * q.get('hazesat', .75); ring = np.array([np.convolve(np.tile(ring[:, i], 3), np.hanning(121) / np.hanning(121).sum(), 'same')[len(ring):2 * len(ring)] for i in range(3)]).T + air * .8
    K = np.array([q.get('rough', 1), q.get('cliff', .22), q.get('rock', .8), q.get('snow', 9999), *q.get('stone', [.20, .19, .18]), q.get('mottle', 1)], 'f4'); M = np.array([q.get('mist', 0) / 1000, q.get('misth', 90), q.get('clear', 26000), 0, *q.get('scatter', [.8, 1, 1.3])], 'f4'); hzc = np.array(q.get('haze', [1, 1, 1])); near = np.array([sc['ground']['f1'], sc['ground']['f2']], 'f4') * np.array(q.get('field', [1, 1, 1])); amb = np.array(sky['amb'], 'f4') * 1.0 + air * .8; print(name, 'příprava', round(time.time() - t0), flush=True)
    res = {}
    split = q.get('split', 2600)
    for layer, (ra, rb, WD, e0, e1) in {'far': (split, 42000, 6144, -1., q.get('top', 16)), 'near': (40, split, 8192, -2.5, q.get('neartop', 15))}.items():
        if only and layer != only or layer == 'far' and q.get('nofar'): continue
        t0 = time.time(); layers = []; WD = WD // 3 if fast else WD; ppr = WD / TAU; HT = int(math.ceil(math.radians(e1 - e0) * ppr / 4) * 4); ss = 1 if fast else 2; e0r = math.radians(e0)
        for side, G in enumerate(ground_[:2 if layer == 'far' else 1]):
            P = P1 if side else P0; F, W, sh = G['F'], G['W'], G['sh']; hdg0 = G['hdg0']; hdg = hdg0 + (np.arange(WD * ss) + .5) / (WD * ss) * TAU; tans = np.tan(e0r + (np.arange(HT * ss) + .5) / (ppr * ss)); R = np.geomspace(260 if layer == 'far' else ra, rb,                              # vzdálená vrstva začíná blíž, aby u moře byly vidět i paty kopců
                900 if fast else 2200)
            haze = np.array([np.interp(((np.arange(WD * ss) + .5) / (WD * ss)) * len(ring), np.arange(len(ring)) + .5, ring[:, i], period=len(ring)) for i in range(3)]).T.astype('f4') * hzc.astype('f4')
            rh = march(P, F, W, N, hdg, R, tans, eye); C = np.zeros((HT * ss, WD * ss, 4), 'f4'); paint_land(rh, hdg, P, F, W, N, N2, G['alb'], G['shF'], G['shW'], G['svF'], G['svW'], G['L'], light, amb, haze, K, M, near, None, C, eye, tans)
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
                    kp, o = stand(P, F, W, N, G['forest'], G['shF'], G['shW'], X, Y, rnd, lo, hi, np.array([*grp['dens']], 'f4'), grp.get('line', 9999)); o = o[kp]
                    if grp['r'][1] > 1000:                                          # ve výhledu za osadou les ustoupí, aby byly vidět hory
                        d_ = abs(((o[:, 1] - hdg0) / TAU) % 1 - AT[0]); sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); o = o[g.random(len(o)) > q.get('veil', .86) * (1 - sm(.08, .15, d_)) * (1 - sm(500, 1100, o[:, 0]))]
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
        # barva i za obrysem, aby na hraně nevznikl tmavý lem
        for _ in range(3):
            m = im[..., 3] > .02; up = np.roll(im[..., :3], 1, 0); im[..., :3] = np.where(m[..., None], im[..., :3], up)
        im = (np.clip(im[::-1], 0, 1) * 255 + .5).astype('u1'); top = int(np.argmax(im[..., 3].max(1) > 0)); top = max(0, top - 4); im = im[top:]; e1 = e0 + math.degrees(im.shape[0] / ppr)
        f = f'{out}/{layer}-{name}.webp'; Image.fromarray(im).save(f, quality=q.get('q', 74 if layer == 'far' else 70), alpha_quality=80, method=4); res[layer] = [e0, round(e1, 4)]; print(' ', f, im.shape, os.path.getsize(f) // 1000, 'kB', round(time.time() - t0, 1), flush=True)
    return res
if __name__ == '__main__':
    a = sys.argv[1:]; fast = '--fast' in a; out = a[a.index('--out') + 1] if '--out' in a else CAM; only = a[a.index('--only') + 1] if '--only' in a else None; ls = [x for x in a[1:] if not x.startswith('--') and x not in (out, only)]
    p = f'{out}/horizon.json' if '--out' in a else ROOT + 'data/horizon.json'
    for n in ls:
        r = bake(a[0], n, fast, out, only); J = json.load(open(p)) if os.path.exists(p) else {}; J[n] = {**J.get(n, {}), **r}; json.dump(J, open(p, 'w'), separators=(',', ':'))
