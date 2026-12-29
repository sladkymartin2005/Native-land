"""Zabalí vykreslené rostliny (scripts/build_plants.py) pro aplikaci.
   python scripts/pack_plants.py <složka s .npz>
   Obrázek má dvě poloviny: vlevo barva v okolním světle s průhledností, vpravo sluneční jas ze tří stran (R zezadu, G zprava, B zleva)
   jako odmocnina poměru k okolnímu světlu (4 = plná hodnota). Rozměry v metrech a ohebnost jsou v plants.json."""
import sys, os, json, glob, numpy as np, cv2
from PIL import Image
S = sys.argv[1]; OUT = os.path.join(os.path.dirname(__file__), '../media/camera/'); only = sys.argv[2:]
FLEX = {'saguaro': 0, 'opuntia': 0, 'agave': .01, 'yucca': .05, 'dead': 0, 'corn': .22, 'reeds': .30, 'fern': .08, 'rooi': .12, 'ocotillo': .15, 'palm': .55, 'sabal': .4, 'sh2': .12, 'lucida': .16, 'lupine': .10, 'paint': .08, 'balsam': .12, 'poppy': .12, 'aster': .14, 'rod': .16, 'fire': .18, 'yarrow': .10, 'tith': .16, 'pick': .08}
TONE = {'burch': (1.42, 1.48, 1.25), 'fern': (1.28, 1.32, 1.12), 'fire': (.68, .96, .88), 'oak': (1.12, 1.40, 1.02), 'cotton': (1.22, 1.46, 1.08), 'aspen': (1.22, 1.30, 1.16), 'maple': (1.22, 1.25, 1.12), 'isl1': (1.08, 1.28, 1.02), 'fir_': (1.2, 1.2, 1.15), 'firs': (1.2, 1.2, 1.15), 'pine': (1.3, 1.3, 1.2)}   # listí ze skenu ostrovního stromu je do hněda
FLOWERS = ('lupine', 'paint', 'balsam', 'poppy', 'aster', 'rod', 'fire', 'yarrow', 'tith', 'pick')
path = OUT + 'plants.json'; book = json.load(open(path)) if os.path.exists(path) else {}
def spread(c, a):
    acc, w = c * a, a.copy()
    for k in (2, 6, 18, 54):
        acc = acc + cv2.GaussianBlur(c * a, (0, 0), k).reshape(c.shape) * .02; w = w + cv2.GaussianBlur(a, (0, 0), k).reshape(a.shape) * .02
    return acc / np.maximum(w, 1e-4)
for f in sorted(glob.glob(S + '/*.npz')):
    n = os.path.basename(f)[:-4]
    if only and n not in only: continue
    z = np.load(f); A = z['a'].astype('float32'); L = z['s'].astype('float32'); a = np.clip(A[..., 3:], 0, 1); rgb = A[..., :3] / np.maximum(a, 1e-3) * (a > .004); s = L / np.maximum(a, 1e-3) * (a > .004)
    rgb = rgb * np.array(next((v for p, v in TONE.items() if n.startswith(p)), (1, 1, 1)), 'float32')
    if n.startswith('paint'):                               # kastileja: šarlatová do oranžova, ne čistá počítačová červená
        r_ = rgb[..., :1]; m = np.clip((r_ - 1.8 * rgb[..., 1:2]) / np.maximum(r_, 1e-3), 0, 1); rgb = rgb * (1 - m * np.array([.10, 0, 0], 'float32')) + m * r_ * np.array([0, .072, .026], 'float32')
    h, w = a.shape[:2]; k = min(1, 1400 / h, 1700 / w)      # plné rozlišení i pro velký monitor; telefon si obrázek při načítání zmenší (js/camp.js)
    lum = rgb.mean(2, keepdims=True); q = np.clip(s / np.maximum(lum, .004), 0, 4)
    rgb, q = spread(np.clip(rgb, 0, 1.5), a), spread(q, a)
    size = (int(round(w * k / 4) * 4), int(round(h * k / 4) * 4)); R = lambda v: cv2.resize(v.astype('float32'), size, interpolation=cv2.INTER_AREA).reshape(size[1], size[0], -1)
    rgb, q, al = R(rgb), R(q), R(a)
    sharp = lambda v: np.maximum(v + .7 * (v - cv2.GaussianBlur(v, (0, 0), 1.1)), v * .55); rgb = np.minimum(sharp(rgb), 1); q = np.clip(sharp(q), 0, 4)      # listy a žilky ostře
    al = np.clip(al * 1.06, 0, 1); out = np.zeros((size[1], size[0] * 2, 4), 'float32')
    out[:, :size[0], :3] = np.clip(rgb, 0, 1) ** (1 / 2.2); out[:, :size[0], 3:] = al; out[:, size[0]:, :3] = np.sqrt(q / 4); out[:, size[0]:, 3] = 1
    Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype('uint8')).save(OUT + f'p-{n}.webp', quality=80 if n.split('_')[0] in FLOWERS else 78, alpha_quality=80, method=6, exact=True)
    x0, x1, y0, y1 = [round(float(v), 3) for v in z['size']]; sink = -.28 if n.startswith(('fir_', 'firs')) else -.05
    book[n] = [x0, x1, round(y0 + sink, 3), round(y1 + sink, 3), next((v for p, v in FLEX.items() if n.startswith(p)), .22)]
    print(n, out.shape, os.path.getsize(OUT + f'p-{n}.webp') // 1000, 'kB', book[n])
json.dump(dict(sorted(book.items())), open(path, 'w'), separators=(',', ':'))
