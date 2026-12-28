"""Složí vrstvy z Blenderu do obrázků pro aplikaci: python pack.py <složka s EXR> <název> [šero] [šero u ohně] [strop]   (numpy, opencv, OpenEXR)
   šero = kolikrát zesílit denní světlo v nejtmavších koutech, jako když si oko zvykne (dlouhý dům 9 a 2, hliněný dům 14, vigvam 3.5, prkenný dům 12 a 2.6); světlo pod otvorem ve střeše zůstane, jak je.
   strop = nejvyšší světlo ohně na stěně těsně za ním; bez něj krb v rohu přezáří plameny (pueblo 5, 2 a 2.4).
   in-<název>.webp = barvy povrchů v plném rozlišení, in-<název>-day.webp a in-<název>-fire.webp = kolik na ně dopadá denního světla a světla ohně (logaritmicky, až po žhavé uhlíky)."""
import sys, os, json, numpy as np, cv2, OpenEXR
from PIL import Image
src, name = sys.argv[1:3]; CAP = float(sys.argv[5]) if len(sys.argv) > 5 else 0; DIM = {k: float(v) for k, v in zip(('day', 'fire'), sys.argv[3:] + ['1', '1'])} if len(sys.argv) > 4 else {'day': float(sys.argv[3]) if len(sys.argv) > 3 else 1, 'fire': 1}; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'media/camera/'); K, TOP = 60., 9.                    # E = (2^(v·TOP) − 1) / K
def read(f):
    ch = OpenEXR.File(f'{src}/{f}.exr', separate_channels=True).parts; g = {}
    for k, c in [x for q in ch for x in q.channels.items()]:
        p = k.split('.'); g.setdefault('.'.join(p[-2:-1]) if len(p) > 1 else '', {})[p[-1]] = c.pixels
    return {k: np.nan_to_num(np.dstack([v[x] for x in 'RGB'])).astype('f4') for k, v in g.items() if all(x in v for x in 'RGB')}
a = read('albedo'); print({k: v.shape for k, v in a.items()})
pick = lambda *s: next(v for k, v in a.items() if any(x in k.replace(' ', '') for x in s))
A = pick('DiffCol', 'DiffuseColor') + pick('TransCol', 'TransmissionColor') + .35 * pick('GlossCol', 'GlossyColor'); H, W = A.shape[:2]
bare = A.max(2) < 1e-4; A = np.clip(A, .018, 1); A[bare] = .5                                                        # průhled do nebe a na plameny nemá barvu povrchu
def ratio(what):
    L = np.maximum(read(what)['Combined'], 0); h, w = L.shape[:2]; low = cv2.resize(A, (w, h), interpolation=cv2.INTER_AREA); E = L / low
    if what == 'day':                                                                                                # škvírky mezi kládami, kterými prosvítá nebe, byly ve skutečnosti ucpané a kryté hlínou
        m = E.max(2); r = max(9, w // 170) | 1; near = cv2.dilate(cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r, r))), np.ones((5, 5))); spot = cv2.dilate((m > 5 * near + .12).astype('u1'), np.ones((3, 3))) > 0; E[spot] = np.minimum(E[spot], near[spot][:, None]); print('škvírky', int(spot.sum()))
    if DIM[what] > 1:
        e = E.max(2, keepdims=True); lo = float(np.median(e)); E = E * DIM[what] ** (1 - np.clip(np.log(np.maximum(e, 1e-6) / lo) / np.log(1.3 / lo), 0, 1))
    if what == 'fire' and CAP: e = np.maximum(E.max(2, keepdims=True), 1e-6); E = E * (CAP * (1 - np.exp(-e / CAP)) / e)       # odstín zůstane, jen jas se zmírní
    v = np.log2(1 + E * K) / TOP; print(what, 'světlo', *np.percentile(E, [1, 50, 99, 99.9]).round(3), 'nad rozsah', round(float((v > 1).mean()) * 100, 3), '%'); return np.clip(v, 0, 1)
def save(v, f, q): Image.fromarray((np.clip(v, 0, 1) * 255 + .5).astype('u1')).save(f, quality=q, method=6); print(f.split('/')[-1], v.shape[1::-1], os.path.getsize(f) // 1000, 'kB')
save(np.where(A <= .0031308, A * 12.92, 1.055 * A ** (1 / 2.4) - .055), OUT + f'in-{name}.webp', 84)
for k in ('day', 'fire'): save(ratio(k), OUT + f'in-{name}-{k}.webp', 88)

# co stojí před ohněm: maska výřezu kolem plamenů (bílá = plamen je vidět), aby ho zakryl kotlík a tyče trojnožky
m = json.load(open(src + '/meta.json')); e = np.array(m['eye']); info = {}
if m.get('fire'):
    f = np.array(m['fire']) - e; D = np.hypot(*f[:2]); az = np.arctan2(f[0], f[1]); half = .62; u0, u1 = .5 + (az - half) / 2 / np.pi, .5 + (az + half) / 2 / np.pi; lo, hi = np.arctan2(f[2] - .15, D) - .12, np.arctan2(f[2] + 1.9 * m['size'], D) + .1; v0, v1 = .5 - hi / np.pi, .5 - lo / np.pi
    z = next(c.pixels for q in OpenEXR.File(f'{src}/albedo.exr', separate_channels=True).parts for k, c in q.channels.items() if 'Depth' in k or k.endswith('.Z')).astype('f4').reshape(H, W); x0, x1, y0, y1 = int(u0 * W), int(u1 * W), int(v0 * H), int(v1 * H); z = z[y0:y1, x0:x1]
    a = ((np.arange(x0, x1) + .5) / W - .5) * 2 * np.pi - az; b = (.5 - (np.arange(y0, y1) + .5) / H) * np.pi; far = D / np.maximum(np.cos(a)[None] * np.cos(b)[:, None], .05)          # vzdálenost svislé roviny, ve které plameny jsou
    s = cv2.GaussianBlur((z > far - .10).astype('f4'), (0, 0), W / 6144 * 1.2); save(np.dstack([s] * 3), OUT + f'in-{name}-front.webp', 86); info['front'] = [round(v, 5) for v in (x0 / W, y0 / H, x1 / W, y1 / H)]
    info.update(fire=[round(float(v), 3) for v in f], size=m['size'])
if m.get('calm'): info['calm'] = 1
if m.get('hole'): info['hole'] = [round(float(v), 3) for v in np.array(m['hole']) - e]
J = os.path.join(OUT, '..', '..', 'data/inside.json'); d = json.load(open(J)) if os.path.exists(J) else {}; d[name] = info; json.dump(d, open(J, 'w'), separators=(',', ':')); print(info)
