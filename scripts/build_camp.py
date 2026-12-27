"""Podklady pro 360° tábor (js/camp.js) ze skutečných fotografií a skenů Poly Haven (CC0).
Použití: python3 scripts/build_camp.py <složka se staženými zdroji>
Zdroje: rolling_hills (8k HDR), forrest_ground_01, grass_path_2, ganges_river_pebbles, bark_willow_02,
leather_white (1k Diffuse/nor_gl/Displacement/AO), island_tree_02 (1k listy). Kameny dělá scripts/build_rocks.mjs."""
import sys, json, os
import numpy as np, cv2
from PIL import Image

S, OUT = sys.argv[1] + '/', os.path.join(os.path.dirname(__file__), '../media/camera/')
rng = np.random.default_rng(1870)
def rd(n):
    a = cv2.imread(S + n, cv2.IMREAD_UNCHANGED); a = a.astype('float32') / (65535 if a.dtype == 'uint16' else 255)
    return a if a.ndim == 2 else a[:, :, ::-1]
def save(n, a, q=86):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')).save(OUT + n + '.webp', quality=q, method=6, exact=True)
    print(n, a.shape, os.path.getsize(OUT + n + '.webp') // 1000, 'kB')
def noise(h, w, cx, cy, octv=4, seed=0):
    r = np.random.default_rng(seed); o = np.zeros((h, w), 'float32'); s = 0
    for k in range(octv):
        gx, gy = cx * 2 ** k, cy * 2 ** k
        g = r.random((gy, gx)).astype('float32'); g = np.pad(g, ((2, 2), (2, 2)), 'wrap')
        big = cv2.resize(g, None, fx=w / gx, fy=h / gy, interpolation=cv2.INTER_CUBIC)
        y, x = int(2 * h / gy), int(2 * w / gx); o += big[y:y + h, x:x + w] * .5 ** k; s += .5 ** k
    return o / s

def panorama():
    a = cv2.imread(S + 'rolling8.hdr', cv2.IMREAD_UNCHANGED)[:, :, ::-1]
    H, W = a.shape[:2]; a = np.minimum(a, 1e6)
    # slunce: ozáření ze skutečných jasů
    y, x = np.mgrid[0:H, 0:W]; el = (0.5 - (y + .5) / H) * np.pi
    lum = a.sum(2) / 3; hot = lum > 60; dw = (np.pi / H) * (2 * np.pi / W) * np.cos(el)
    E = [(float((a[:, :, c] * dw)[hot].sum())) for c in range(3)]
    cy, cx = [float((v[hot] * lum[hot]).sum() / lum[hot].sum()) for v in (y, x)]
    sun = {'color': [round(e, 3) for e in E], 'u': round(cx / W, 4), 'el': round(90 - cy / H * 180, 2)}
    print(json.dumps(sun))
    enc = lambda v: (v / (1 + v)) ** (1 / 2.2)
    a = np.minimum(a, 40)
    sky = cv2.resize(a, (1024, 512), interpolation=cv2.INTER_AREA); save('sky', enc(sky), 90)
    t, b = int(H * (90 - 30) / 180), int(H * (90 + 4) / 180)
    p = enc(a[t:b]).astype('float32')
    # retuš sloupů, drátů a domů; souřadnice v dílech šířky a ve stupních výšky
    img = (np.clip(p, 0, 1) * 255).astype('uint8'); m = np.zeros(img.shape[:2], 'uint8')
    for u0, u1, e0, e1 in RETOUCH:
        m[max(0, int(H * (90 - e1) / 180) - t):max(0, int(H * (90 - e0) / 180) - t), int(u0 * W):int(u1 * W)] = 255
    r = cv2.inpaint(img, m, 5, cv2.INPAINT_TELEA).astype('float32') / 255
    k = cv2.GaussianBlur(m, (0, 0), 2)[..., None] / 255.
    grain = cv2.GaussianBlur(rng.normal(0, 1, p.shape[:2]).astype('float32'), (0, 0), .8)[..., None] * .012
    save('panorama', p * (1 - k) + (r + grain) * k, 93)

RETOUCH = json.loads(open(os.path.join(os.path.dirname(__file__), 'camp_retouch.json')).read())

def ground():
    def pack(name, out, tint, sat=1., gain=1.):
        d, n, h, ao = rd(name + '_d.jpg'), rd(name + '_n.jpg'), rd(name + '_h.jpg'), rd(name + '_a.jpg')
        h = h if h.ndim == 2 else h[..., 0]; ao = ao if ao.ndim == 2 else ao[..., 0]
        g = d.mean(2, keepdims=True); d = (g + (d - g) * sat) * np.array(tint) * gain * (.45 + .55 * ao[..., None])
        h = (h - np.percentile(h, 1)) / (np.percentile(h, 99) - np.percentile(h, 1))
        save(out, d); save(out + '-n', np.dstack([n[..., 0], n[..., 1], np.clip(h, 0, 1)]), 88)
    pack('forrest_ground_01', 'turf', (1.12, .95, .72), .7, 1.0)
    pack('grass_path_2', 'soil', (1.06, .97, .84), .9, 1.05)
    pack('ganges_river_pebbles', 'pebbles', (1.03, 1, .94), .9, 1.05)
    pack('bark_willow_02', 'bark', (1.04, .99, .92), .85, 1.05)

def paste(dst, src, cx, cy, ang, sc):
    """dst, src: RGBA premultiplikované"""
    h, w = src.shape[:2]; M = cv2.getRotationMatrix2D((w / 2, h * .96), ang, sc); M[0, 2] += cx - w / 2; M[1, 2] += cy - h * .96
    s = cv2.warpAffine(src, M, (dst.shape[1], dst.shape[0]), flags=cv2.INTER_AREA)
    dst[:] = s + dst * (1 - s[..., 3:])

def finish(c):
    """barvy pod průhledností rozlít, aby okraje listů netmavly"""
    a = c[..., 3:]; rgb = c[..., :3]; acc, w = rgb.copy(), a.copy()
    for k in (3, 9, 27, 81):
        acc += cv2.GaussianBlur(rgb, (0, 0), k) * .02; w += cv2.GaussianBlur(a, (0, 0), k)[..., None] * .02
    return np.dstack([acc / np.maximum(w, 1e-4), a])

def leaves():
    src = rd('island_tree_02/textures/island_tree_02_leaves_diff_1k.jpg'); L = []
    mask = (src.max(2) > .09).astype('uint8'); n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((5, 5))))
    for i in range(1, n):
        x, y, w, h, ar = st[i]
        if ar < 6000: continue
        m = cv2.GaussianBlur((lab[y:y + h, x:x + w] == i).astype('float32'), (0, 0), 1)
        c = src[y:y + h, x:x + w]; g = c.mean(2, keepdims=True); c = (g * .75 + c * .25) / max(.05, float(g[m > .9].mean()))
        im = np.dstack([c, m]); im[..., :3] *= m[..., None]
        # topol má list trojúhelníkový, se širokou základnou
        H, W = 200, 210; yy, xx = np.mgrid[0:H, 0:W].astype('float32'); t = yy / H
        half = W * .5 * np.clip(np.sin(np.clip(t * 1.06, 0, 1) * np.pi * .62) ** 1.15, .02, 1) * np.where(t > .86, np.sqrt(np.clip((1.0 - t) / .14, 0, 1)) + .03, 1)
        rowm = im[..., 3] > .5; lo = np.array([np.argmax(r) if r.any() else w / 2 for r in rowm], 'float32'); hi = np.array([w - np.argmax(r[::-1]) if r.any() else w / 2 for r in rowm], 'float32')
        sy = t * (h - 1); lo2, hi2 = np.interp(sy, np.arange(h), lo), np.interp(sy, np.arange(h), hi)
        s = (xx - W / 2) / np.maximum(half, 1) * .5 + .5
        leaf = cv2.remap(im.astype('float32'), (lo2 + s * (hi2 - lo2)).astype('float32'), sy.astype('float32'), cv2.INTER_LINEAR)
        leaf *= ((s > 0) & (s < 1))[..., None]; L.append(cv2.copyMakeBorder(leaf, 4, 34, 4, 4, cv2.BORDER_CONSTANT)); cv2.line(L[-1], (109, 200), (109, 238), (.75, .7, .3, 1), 3, cv2.LINE_AA)
    print('listů', len(L)); N = 1024; atlas = np.zeros((2 * N, 2 * N, 4), 'float32')
    for q in range(4):
        c = np.zeros((N, N, 4), 'float32'); P = []
        for b in range(11):
            a = np.radians((1 if b % 2 else -1) * rng.uniform(22, 66) if b else 4); ln = N * (rng.uniform(.3, .5) if b else .84); y0 = N * (.97 - (.062 * b if b else 0)); x0 = N / 2 + rng.uniform(-6, 6)
            pts = [(x0 + np.sin(a * (1 - .3 * t)) * ln * t, y0 - np.cos(a) * ln * t + 60 * t * t * abs(np.sin(a))) for t in np.linspace(0, 1, 12)]
            for i in range(11): cv2.line(c, tuple(map(int, pts[i])), tuple(map(int, pts[i + 1])), (.36, .29, .2, 1), max(2, int(7 - i * .55 - (3 if b else 0))), cv2.LINE_AA)
            P += [(p, a) for p in pts[2:] for _ in range(2)]
        rng.shuffle(P)
        for j, (p, a) in enumerate(P):
            lf = L[rng.integers(len(L))].copy(); d = .55 + .5 * j / len(P)
            tone = np.array([(.30, .33, .14), (.23, .29, .12), (.42, .43, .22), (.18, .235, .10)][rng.integers(4)]) * d * rng.uniform(.8, 1.15)
            lf[..., :3] *= tone; paste(c, lf, p[0] + rng.normal(0, 24), p[1] + rng.normal(0, 24), rng.uniform(-150, 150), rng.uniform(.17, .29))
        atlas[q // 2 * N:(q // 2 + 1) * N, q % 2 * N:(q % 2 + 1) * N] = c
    save('leaves', finish(cv2.resize(atlas, (1024, 1024), interpolation=cv2.INTER_AREA)), 86)

def grass():
    """trsy suché prérijní trávy: tenká ohnutá stébla a klásky; dole pelyněk"""
    N = 2048; at = np.zeros((N, N, 4), 'float32')
    def blade(c, x, y, ln, lean, bend, w, col, seed):
        t = np.linspace(0, 1, 26); X = x + (lean * t + bend * t ** 2.4) * ln; Y = y - ln * (t - .18 * abs(bend) * t ** 2.4)
        for i in range(25):
            s = (.42 + .75 * t[i]) if not seed else .5 + .6 * t[i]; f = 16
            cv2.line(c, (int(X[i] * f), int(Y[i] * f)), (int(X[i + 1] * f), int(Y[i + 1] * f)), tuple(float(v * s) for v in col) + (1.,), max(1, int(round(w * (1 - t[i] ** 1.6) + .7))), cv2.LINE_AA, 4)
        if seed:
            for i in range(16, 26):
                for _ in range(5):
                    a = rng.normal(0, 14) ; px, py = X[i], Y[i]; ang = rng.uniform(-.9, .9); l = rng.uniform(8, 22)
                    cv2.line(c, (int(px * 16), int(py * 16)), (int((px + np.sin(ang) * l) * 16), int((py - np.cos(ang) * l) * 16)), tuple(float(v * rng.uniform(.9, 1.35)) for v in col) + (1.,), 2, cv2.LINE_AA, 4)
    for q in range(3):
        y0, h = q * 560 + 556, 540; c = np.zeros((N, N, 4), 'float32')
        n = (620, 540, 400)[q]
        for j in range(n):
            x = rng.normal(.5, .23) * N if q < 2 else rng.normal(.5, .15) * N
            if not 90 < x < N - 90: continue
            pal = [(.60, .47, .25), (.52, .41, .21), (.66, .55, .33), (.44, .38, .19), (.38, .37, .17)]; col = np.array(pal[rng.choice(5, p=(.3, .25, .2, .13, .12) if q else (.22, .2, .13, .2, .25))])
            seed = rng.random() < (.12, .3, .05)[q]; edge = 1 - .5 * abs(x / N - .5) * 2
            blade(c, x, y0, h * edge * rng.uniform(.35, .82) * (1.12 if seed else 1), rng.normal(0, .16), rng.normal(.05, .28), 3 if seed else rng.uniform(3, 6), col * rng.uniform(.7, 1.1), seed)
        at[y0 - 556:y0 + 4] = c[y0 - 556:y0 + 4]
    c = np.zeros((N, N, 4), 'float32')                      # pelyněk: stříbřité lístky na větvičkách
    for q in range(4):
        cx, by = 256 + 512 * q, N - 4
        for b in range(26):
            a = rng.normal(0, .52); ln = rng.uniform(190, 340) * np.cos(a * .8); px, py = cx + rng.uniform(-10, 10), by
            for t in np.linspace(0, 1, 24):
                nx, ny = cx + np.sin(a) * ln * t * .72 + 8 * np.sin(t * 9 + b), by - np.cos(a) * ln * t
                cv2.line(c, (int(px), int(py)), (int(nx), int(ny)), (.3, .25, .19, 1), 3 if t < .5 else 2, cv2.LINE_AA); px, py = nx, ny
                if t > .3:
                    for _ in range(7):
                        an, l = rng.uniform(-1.5, 1.5) + a, rng.uniform(9, 24); s = rng.uniform(.55, 1.15) * (.55 + .5 * t)
                        cv2.line(c, (int(nx), int(ny)), (int(nx + np.sin(an) * l), int(ny - np.cos(an) * l)), (.47 * s, .5 * s, .38 * s, 1), int(rng.integers(2, 5)), cv2.LINE_AA)
    at[1690:] = c[1690:]
    save('grass', finish(cv2.resize(at, (1024, 1024), interpolation=cv2.INTER_AREA)), 86)

def hide():
    """plášť týpí: sešívané vyčiněné kůže, zašpinění dole, saze nahoře. Obvod = šířka, výška = výška."""
    W, H = 2048, 1024; yy, xx = np.mgrid[0:H, 0:W].astype('float32')
    lea = rd('leather_white_d.jpg').mean(2); lea = np.tile(lea / lea.mean(), (1, 2)); lh = rd('leather_white_h.jpg'); lh = lh if lh.ndim == 2 else lh[..., 0]; lh = np.tile(lh, (1, 2))
    pts = []
    for r, k in enumerate((9, 8, 7, 5, 4)):
        for i in range(k): pts.append(((i + .5 * (r % 2) + rng.uniform(-.17, .17)) * W / k, H - (r + .5 + rng.uniform(-.14, .14)) * H / 5))
    wx = (noise(H, W, 5, 3, 3, 1) - .5) * 90; wy = (noise(H, W, 5, 3, 3, 2) - .5) * 90
    D = []
    for px, py in pts:
        dx = np.abs(xx + wx - px); dx = np.minimum(dx, W - dx); D.append(np.hypot(dx * .92, (yy + wy - py) * 1.12))
    D = np.stack(D); o = np.argsort(D, 0)[:2]; d1, d2 = np.take_along_axis(D, o[:1], 0)[0], np.take_along_axis(D, o[1:2], 0)[0]; edge = (d2 - d1) / 2; ident = o[0]
    tone = rng.uniform(.9, 1.07, len(pts)); warm = rng.uniform(-.018, .02, len(pts))
    t, wm = tone[ident], warm[ident]
    col = np.dstack([.80 + wm, .70 + wm * .3, .555 - wm * .6]) * (t * lea)[..., None]
    blot = noise(H, W, 10, 6, 6, 3); vein = noise(H, W, 60, 8, 3, 4); fine = noise(H, W, 200, 100, 3, 9)
    col *= (.85 + .26 * blot + .14 * (vein - .5) + .16 * (fine - .5))[..., None]
    seam = np.exp(-(edge / 1.5) ** 2) * (.45 + .55 * fine); st = np.clip(np.sin((xx + yy) * .5), 0, 1) * np.exp(-((edge - 3) / 2.2) ** 2)
    col *= (1 - .24 * seam - .08 * st)[..., None]; col *= (1 - .07 * np.exp(-edge / 18))[..., None]
    v = 1 - yy / H; soot = np.clip((v - .55 + .28 * (blot - .5)) / .45, 0, 1) ** 1.5
    col = col * (1 - .72 * soot[..., None]) + np.array([.10, .075, .055]) * .6 * soot[..., None]
    run = noise(H, W, 130, 3, 3, 6); col *= (1 - .3 * np.clip(run - .52, 0, 1) * 2.4 * np.clip(v * 1.8, 0, 1))[..., None]
    dirt = np.clip(1 - v / (.10 + .13 * noise(H, W, 24, 2, 4, 5)), 0, 1)[..., None]; col = col * (1 - .62 * dirt) + np.array([.23, .17, .11]) * .62 * dirt
    pucker = np.sin(edge * .0 + (xx * .9 - yy * .5) * .2) * np.exp(-edge / 15)
    h = lh * .9 + noise(H, W, 26, 14, 5, 7) * 16 + (1 - np.exp(-edge / 9)) * 1.1 - seam * .9 + pucker * 1.1 + st * .7
    h = cv2.GaussianBlur(h.astype('float32'), (0, 0), 1.1); gx = cv2.Sobel(h, cv2.CV_32F, 1, 0) / 8; gy = cv2.Sobel(h, cv2.CV_32F, 0, 1) / 8
    n = np.dstack([-gx * 1.7, gy * 1.7, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    save('hide', col, 86); save('hide-n', np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, np.clip(1 - seam, 0, 1)]), 88)

only = sys.argv[2:] or ['panorama', 'ground', 'leaves', 'grass', 'hide']
for f in only: globals()[f]()
