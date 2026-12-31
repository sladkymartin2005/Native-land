"""Zabalí rostliny vykreslené seshora (above.py) pro let: media/fly/p/<druh>-a.webp a -b.webp, pro telefon media/fly/p/m, míry v data/fly/plants.json.
   Obrázek má 8 sloupců (směry po 45°) a 4 řádky (výška pohledu 5, 22, 42 a 66°). a = barva ve světle oblohy s průhledností,
   b = sluneční jas ze tří stran (odmocnina poměru, 4 = plná hodnota) a v průhlednosti hloubka (0,3 vzadu až 1 vpředu).
   python scripts/fly/pack_above.py <složka s nad-*.npz> [druh…]"""
import sys, os, json, glob, numpy as np, cv2
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); OUT = f'{R}/media/fly/p/'; os.makedirs(OUT + 'm', exist_ok=True)
S = sys.argv[1]; only = sys.argv[2:]; path = f'{R}/data/fly/plants.json'; done = {}
# stejné ladění barev jako v scripts/pack_plants.py, aby se strom v letu a ve webkameře nelišil
TONE = {'burch': (1.42, 1.48, 1.25), 'fern': (1.28, 1.32, 1.12), 'fire': (.68, .96, .88), 'oak': (1.12, 1.40, 1.02), 'cotton': (1.22, 1.46, 1.08), 'aspen': (1.22, 1.30, 1.16), 'maple': (1.22, 1.25, 1.12), 'isl1': (1.08, 1.28, 1.02), 'fir_': (1.2, 1.2, 1.15), 'firs': (1.2, 1.2, 1.15), 'pine': (1.3, 1.3, 1.2), 'lawn': (1.6, 1.6, 1.6)}
# o kolik je druh ve webkameře ze stejného místa tmavší (změřeno na všech 72 osadách, viz CLAUDE.md, „Okolí osad v letu“); poměr slunce a stínu se nemění
DIM = {'rooi': .62, 'yucca': .44, 'corn': .74, 'fern': .78, 'agave': .42, 'lucida_c': 1., 'lucida': .66, 'sh2_c': .66, 'sh2': .95, 'reeds': .72, 'tith': .52, 'fire_': .88, 'lupine': .70, 'aster': .76, 'rod': .78, 'yarrow': .52, 'balsam': 1.04, 'paint': .92, 'poppy': .90, 'burch': .74, 'opuntia': .62, 'oak': .88, 'cotton': .86, 'willow': .76, 'isl': .76, 'small': .88}
def spread(c, a):
    acc, w = c * a, a.copy()
    for k in (2, 6, 18):
        acc = acc + np.stack([cv2.GaussianBlur(v * m, (0, 0), k).reshape(v.shape) for v, m in zip(c, a)]) * .02; w = w + np.stack([cv2.GaussianBlur(m, (0, 0), k).reshape(m.shape) for m in a]) * .02
    return acc / np.maximum(w, 1e-4)
def sheet(v):          # 32 políček → 4 řádky po 8
    n, h, w, c = v.shape; return v.reshape(4, 8, h, w, c).transpose(0, 2, 1, 3, 4).reshape(4 * h, 8 * w, c)
for f in sorted(glob.glob(S + '/nad-*.npz')):
    n = os.path.basename(f)[4:-4]
    if only and n not in only: continue
    z = np.load(f); A = z['a'].astype('f4'); L = z['s'].astype('f4'); a = np.clip(A[..., 3:], 0, 1); on = a > .004; rgb = A[..., :3] / np.maximum(a, 1e-3) * on; s = L / np.maximum(a, 1e-3) * on; rgb = rgb * np.array(next((v for p, v in TONE.items() if n.startswith(p)), (1, 1, 1)), 'f4')
    if n.startswith('pine_'): g_ = np.maximum(rgb[..., 1:2], 1e-4); m = np.clip((1.38 - rgb[..., :1] / g_) / .2, 0, 1); rgb = rgb * (1 + m * np.array([-.26, .08, -.02], 'f4'))          # jehlice borovic do zelena, kůra zůstane
    if n.startswith('paint'): r_ = rgb[..., :1]; m = np.clip((r_ - 1.8 * rgb[..., 1:2]) / np.maximum(r_, 1e-3), 0, 1); rgb = rgb * (1 - m * np.array([.10, 0, 0], 'f4')) + m * r_ * np.array([0, .072, .026], 'f4')
    if n.startswith('isl'): lo, hi = rgb.min(-1, keepdims=True), rgb.max(-1, keepdims=True); m = np.clip((lo / np.maximum(hi, 1e-3) - .60) / .18, 0, 1) * np.clip((hi - .10) / .16, 0, 1); rgb = rgb * (1 + m * np.array([-.66, -.71, -.79], 'f4')); s = s * (1 - .73 * m)          # bílý kámen u kořenů má barvu země
    if n.startswith('isl1'):          # plochý kámen pod kmenem se vynechá, ze vzduchu svítil jako bílý talíř: všechno níž než 22 cm nad zemí
        ppm, near, far, top, half, *mid = [float(v) for v in z['size']]; N_, h, w = a.shape[:3]; t = np.radians(np.repeat([5, 22, 42, 66], 8))[:, None, None]; y = np.repeat(mid, 8)[:, None, None] + (h / 2 - .5 - np.arange(h)[None, :, None]) / ppm
        high = y * np.cos(t) + (far + z['z'].astype('f4') * (near - far)) * np.sin(t); k = np.clip((high - .14) / .12, 0, 1)[..., None]; a = a * k; s = s * k; print(n, 'pod 22 cm', round(float((k < .5).mean()), 3), 'výšky', high[on[..., 0]].min().round(2), high[on[..., 0]].max().round(2))
    if n.startswith(('oak', 'maple', 'cotton', 'aspen', 'willow', 'isl', 'small')): g_ = rgb @ np.array([[.3], [.6], [.1]], 'f4'); rgb = (rgb * .88 + g_ * .12) * .66; s = s * .66          # koruna je seshora tmavší než louka pod ní
    if n.startswith(('saguaro', 'opuntia')): rgb = rgb * .74; s = s * .62          # dužnina kaktusů na slunci nesmí vybělet
    if n.startswith(('palm', 'sabal')): g_ = np.maximum(rgb[..., 1:2], 1e-4); m = np.clip((1.02 - rgb[..., :1] / g_) / .12, 0, 1); rgb = rgb * (.52 - m * np.array([.16, .06, .10], 'f4')); s = s * (.50 - .06 * m)          # palmy jsou ve webkameře tmavé, s hnědošedým kmenem
    if n in ('oak', 'maple', 'cotton') or n.startswith('isl'): g_ = np.maximum(rgb[..., 1:2], 1e-4); m = np.clip(1 - (g_ - np.maximum(rgb[..., :1], rgb[..., 2:3])) / g_ / .06, 0, 1); rgb = rgb * (1 - .52 * m); s = s * (1 - .52 * m)          # kmen a větve listnáčů ve skutečné tmavosti kůry
    k_ = next((v for p, v in DIM.items() if n.startswith(p)), 1); rgb = rgb * k_; s = s * k_
    lum = rgb.mean(-1, keepdims=True); q = np.clip(s / np.maximum(lum, .004), 0, 4); d = z['z'].astype('f4')[..., None]; ppm, near, far, top, half, *mid = [float(v) for v in z['size']]
    tree = top > 3.5          # u stromů musí být hloubka jemná: při 14 stupních (kvalita 60) se kmen zblízka rozpadl na kousky
    if tree: d = np.stack([(cv2.GaussianBlur(x * m, (0, 0), 1.) / np.maximum(cv2.GaussianBlur(m, (0, 0), 1.), 1e-3)).reshape(x.shape) for x, m in zip(d, a + 1e-3)])
    rgb, q, d = spread(np.clip(rgb, 0, 1.5), a), spread(q, a), spread(d, a); h, w = a.shape[1:3]; mean = (rgb * a).sum((0, 1, 2)) / a.sum(); sun = (q * a).sum((0, 1, 2)) / a.sum()
    sharp = lambda v: np.stack([np.maximum(x + .55 * (x - cv2.GaussianBlur(x, (0, 0), .9).reshape(x.shape)), x * .55) for x in v]); rgb = np.minimum(sharp(rgb), 1)
    im = [np.concatenate([np.clip(sheet(rgb), 0, 1) ** (1 / 2.2), np.clip(sheet(a) * 1.05, 0, 1)], -1), np.concatenate([np.sqrt(np.clip(sheet(q), 0, 4) / 4), .3 + .7 * np.clip(sheet(d), 0, 1)], -1)]
    small = min(1, (15 if ppm < 30 else 28 if ppm < 60 else 32 if ppm < 90 else 56 if ppm < 100 else 46) / ppm); W, H = (max(4, int(round(v * small / 2) * 2)) for v in (w, h)); size = 0
    for name, v, dim in (('', im, (w * 8, h * 4)), ('m/', im, (W * 8, H * 4))):
        for e, x in zip('ab', v):
            if dim != (w * 8, h * 4):
                cells = x.reshape(4, h, 8, w, 4); x = np.concatenate([np.concatenate([cv2.resize(cells[j, :, i].copy(), (W, H), interpolation=cv2.INTER_AREA) for i in range(8)], 1) for j in range(4)], 0)
            p = f'{OUT}{name}{n}-{e}.webp'; Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype('u1')).save(p, quality=80 if e == 'a' else 74, alpha_quality=82 if e == 'a' else 100 if tree else 60, method=6, exact=True); size += os.path.getsize(p)
    if n.startswith('isl1'): mid = [v - .18 * np.cos(np.radians(t)) for v, t in zip(mid, (5, 22, 42, 66))]          # uříznutý kmen se zapustí do země
    done[n] = {'c': [w, h], 'm': [W, H], 'q': [round(v, 3) for v in (ppm, near, far, top, half, *mid)], 'k': [round(float(v), 4) for v in mean], 's': [round(float(v), 3) for v in sun]}; print(n, (w * 8, h * 4), (W * 8, H * 4), size // 1000, 'kB', done[n]['k'], done[n]['s'], flush=True)
book = {**(json.load(open(path)) if os.path.exists(path) else {}), **done}          # čte se až teď, aby se dva běhy naráz nepřepsaly
open(path, 'w').write('{\n' + ',\n'.join(f'"{k}": ' + json.dumps(v, separators=(',', ':')) for k, v in sorted(book.items())) + '\n}\n')
