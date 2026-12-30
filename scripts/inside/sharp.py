"""Doostří světlo ve vnitřcích: python sharp.py <složka s detail.exr> <název> [výstupní složka]   (numpy, opencv, OpenEXR; LAYERS=detail v kit.py)
   Dlouho počítané světlo (in-<název>-day.webp, in-<název>-fire.webp) je hrubší než povrchy, a proto v něm chybí stíny jednotlivých pramenů srsti, švů a kresby dřeva.
   Tady se dopočítají ze skutečného sklonu povrchu (vrstva Normal) a ze zastínění spár (AO, 7 cm): světlo z hrubého obrazu zůstane, jen se uvnitř každého jeho bodu rozdělí podle toho, kam se která ploška naklání.
   Původní soubory se berou z gitu, takže se dá spustit opakovaně."""
import sys, os, io, json, subprocess, numpy as np, cv2, OpenEXR
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
src, name = sys.argv[1:3]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OUT = sys.argv[3] if len(sys.argv) > 3 else ROOT + '/media/camera'; BASE = os.environ.get('BASE', '3a99837')      # poslední nahrání před doostřením
LIT = int(os.environ.get('LIT', '4096')); K, TOP = 60., 9.                                                                # stejný zápis světla jako v pack.py
def pick(g, names, axes='RGB'):
    v = next(v for k, v in g.items() if any(n in k for n in names)); ax = axes if all(a in v for a in axes) else 'XYZ'; return np.nan_to_num(np.dstack([v[a] for a in ax])).astype('f4')
def load(f):
    g = {}
    for q in OpenEXR.File(f, separate_channels=True).parts:
        for k, c in q.channels.items(): p = k.split('.'); g.setdefault(p[-2].replace(' ', '') if len(p) > 1 else '', {})[p[-1]] = c.pixels
    return pick(g, ('DiffCol', 'DiffuseColor')) + pick(g, ('TransCol', 'TransmissionColor')) + .35 * pick(g, ('GlossCol', 'GlossyColor')), pick(g, ('Normal',), 'XYZ'), pick(g, ('Position',), 'XYZ'), pick(g, ('AO', 'AmbientOcclusion'))[..., 0]
strips = [load(f'{src}/detail{i}.exr') for i in range(4)] if os.path.exists(f'{src}/detail3.exr') else [load(f'{src}/detail.exr')]          # počítá se po svislých pruzích
A, Nn, P, AO = (np.concatenate([s[k] for s in strips], 1) for k in range(4)); strips = None; H, W = A.shape[:2]; bare = A.max(2) < 1e-4
m = json.load(open(src + '/meta.json')); s = W / 6144
def old(k):
    b = subprocess.run(['git', '-C', ROOT, 'show', f'{BASE}:media/camera/in-{name}{k}.webp'], capture_output=True).stdout; return np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype('f4') / 255
blur = lambda x, r: cv2.GaussianBlur(x, (0, 0), r, borderType=cv2.BORDER_REPLICATE)
R = 2.4 * s * 1.15                                                                                                    # jeden bod hrubého světla na bodech povrchu
AO = cv2.bilateralFilter(np.clip(AO, 0, 1), 5, .12, 1.4 * s); AO[bare] = 1
nl = np.linalg.norm(Nn, axis=2, keepdims=True); Nn /= np.maximum(nl, 1e-4)
def shade(at, wrap):
    """kolik světla z místa at dopadne na plošku s daným sklonem; wrap = podíl světla odraženého od stěn, které jde ze všech stran"""
    d = np.array(at, 'f4') - P; d /= np.maximum(np.linalg.norm(d, axis=2, keepdims=True), 1e-3); c = (Nn * d).sum(2); back = c.copy(); return wrap + (1 - wrap) * np.maximum(c, 0) + .06 * np.minimum(back, 0)
def fine(x):
    """rozdělení světla uvnitř hrubého bodu; přes hrany věcí se neprůměruje"""
    z = np.linalg.norm(P - np.array(m['eye'], 'f4'), axis=2); lz = np.log(np.maximum(z, .05)); w = np.exp(-((lz - blur(lz, R)) / .05) ** 2) + 1e-3; mean = blur(x * w, R * 1.5) / blur(w, R * 1.5); q = np.clip(x / np.maximum(mean, .02), .42, 1.9); q[bare] = 1; return q
hole = m.get('hole') or [m['eye'][0], m['eye'][1], 3]; ember = m.get('fire'); lift = [ember[0], ember[1], ember[2] + .45 * m['size']] if ember else [*m['eye'][:2], .4]
rf, rd = fine(shade(lift, .30)), fine(shade(hole, .42)); a = np.clip(AO / np.maximum(blur(AO, 7 * s), .3), .45, 1.12) * (.72 + .28 * AO); a[bare] = 1; a /= np.clip(blur(a, 9 * s), .4, 1.1) ** .85                 # stíny ve srsti ji nesmějí ztmavit celou
common = np.sqrt(rf * rd); print('kresba', *[np.percentile(x, [1, 50, 99]).round(2) for x in (rf, rd, a)])
srgb = lambda A: np.where(A <= .0031308, A * 12.92, 1.055 * np.maximum(A, 1e-6) ** (1 / 2.4) - .055); lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def save(v, f, q): Image.fromarray((np.clip(v, 0, 1) * 255 + .5).astype('u1')).save(f, quality=q, method=6); print(f.split('/')[-1], v.shape[1::-1], os.path.getsize(f) // 1000, 'kB')
A = np.clip(A, .018, 1); A[bare] = .5; was = lin(old('')); now = cv2.resize(A, was.shape[1::-1], interpolation=cv2.INTER_AREA); print('shoda s původním obrazem', round(float(np.corrcoef(was[::7, ::7].ravel(), now[::7, ::7].ravel())[0, 1]), 4)); was = None
save(srgb(A * (common * a)[..., None]), f'{OUT}/in-{name}.webp', int(os.environ.get('Q', '84')))
def grow(E):
    """hrubé světlo se zvětší podle hran: každý bod si vezme světlo od sousedů, kteří leží stejně daleko a stejně se naklánějí."""
    h, w = E.shape[:2]; X, Y = LIT, LIT // 2; small = lambda x, sz: cv2.resize(x, sz, interpolation=cv2.INTER_AREA); z = np.log(np.maximum(np.linalg.norm(P - np.array(m['eye'], 'f4'), axis=2), .05)); z[bare] = 3
    zl, nlow, zh, nh = small(z, (w, h)), small(Nn, (w, h)), small(z, (X, Y)), small(Nn, (X, Y)); u, v = (np.arange(X) + .5) * w / X - .5, (np.arange(Y) + .5) * h / Y - .5; x0, y0 = np.floor(u).astype(int), np.floor(v).astype(int); out = np.zeros((Y, X, 3), 'f4'); sw = np.zeros((Y, X), 'f4')
    for j in (-1, 0, 1, 2):
        for i in (-1, 0, 1, 2):
            xi, yi = (x0 + i) % w, np.clip(y0 + j, 0, h - 1); gx, gy = np.exp(-(u - x0 - i) ** 2 / .9), np.exp(-(v - y0 - j) ** 2 / .9); ix = np.ix_(yi, xi)
            k = (gy[:, None] * gx[None]).astype('f4') * np.exp(-((zl[ix] - zh) / .03) ** 2) * np.exp(-((nlow[ix] - nh) ** 2).sum(2) / .35) + 1e-6 * (gy[:, None] * gx[None]); out += E[ix] * k[..., None]; sw += k
    return (out / sw[..., None]).astype('f4')
for k, r in (('-day', rd), ('-fire', rf)):
    E = (2 ** (old(k) * TOP) - 1) / K; E = grow(E) * cv2.resize(r / common, (LIT, LIT // 2), interpolation=cv2.INTER_AREA)[..., None]; save(np.log2(1 + E * K) / TOP, f'{OUT}/in-{name}{k}.webp', 88)
