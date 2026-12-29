"""Složí obrázky stromů pro let orla (imp/fly-*.npz ze scripts/fly/trees.py) do media/fly/trees.webp (barva pod oblohou, průhlednost) a trees-s.webp (kolikrát víc světla přidá slunce),
   telefon dostane poloviční. Sloupce = 8 směrů pohledu, řádky = 4 výšky pohledu. Rozměry a místa zapíše do media/fly/trees.json.
   Z pracovní složky: python3 scripts/fly/pack.py"""
import numpy as np, json, os, cv2
from PIL import Image
from scipy import ndimage as ndi
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); W = 2048
ROWS = [['fir', 'firb'], ['pine', 'aspen'], ['maple'], ['oak']]; meta = {}; H = 4 * 4 * 224 + 2 * 96; A = np.zeros((H, W, 4), 'f4'); S = np.zeros((H, W), 'f4')
def put(n, x0, y0, wrap=False):
    f = f'imp/fly-{n}.npz'
    if not os.path.exists(f): print('chybí', n); return x0
    d = np.load(f); a, s = d['a'].astype('f4'), d['s'].astype('f4'); _, _, ch, cw, _ = a.shape; al = a[..., 3]; keep = al > .5; l = a[..., :3] @ np.array([.3, .6, .1], 'f4'); ok = al > .03; mean = (a[..., :3][ok] * 1).sum(0) / al[ok].sum(); sm = s[ok].sum() / l[ok].sum()          # barva je vynásobená průhledností
    meta[n] = {'x': x0, 'y': y0, 'w': cw, 'h': ch, 'size': [round(float(v), 3) for v in d['size'][:4]], 'mean': [round(float(v), 4) for v in mean], 'sun': round(float(sm), 3)}; rowlen = 8 * cw
    for j in range(4):
        for i in range(8):
            q, k = a[j, i], al[j, i]; w = np.maximum(k, 1e-4)[..., None]; c = q[..., :3] / w; r = np.clip(s[j, i] / np.maximum(l[j, i], 1e-4), 0, 4); near = ndi.distance_transform_edt(k < .25, return_distances=False, return_indices=True); c = c[near[0], near[1]]; r = r[near[0], near[1]]          # průhledné body převezmou barvu nejbližšího listí
            if wrap: x, y = x0 + i * cw + (j & 1) * rowlen, y0 + (j >> 1) * ch
            else: x, y = x0 + i * cw, y0 + j * ch
            A[y:y + ch, x:x + cw, :3] = np.sqrt(np.clip(c * 2.5, 0, 1)); A[y:y + ch, x:x + cw, 3] = np.clip(k * 1.15, 0, 1); S[y:y + ch, x:x + cw] = np.sqrt(r / 4)
    return x0 + rowlen
for g, names in enumerate(ROWS):
    x = 0
    for n in names: x = put(n, x, g * 4 * 224)
put('bush', 0, 16 * 224, True); a = (A * 255 + .5).astype('u1'); s = (S * 255 + .5).astype('u1'); o = f'{R}/media/fly'; os.makedirs(o, exist_ok=True); print(json.dumps(meta))
for k, e, q in ((1, '', 78), (2, '-m', 82)):
    w, h = W // k, H // k; c = Image.fromarray(a[..., :3]).resize((w, h), Image.BOX); al = Image.fromarray(a[..., 3]).resize((w, h), Image.BOX); im = c.copy(); im.putalpha(al); im.save(f'{o}/trees{e}.webp', quality=q, alpha_quality=80, method=6, exact=True); Image.fromarray(s).resize((w, h), Image.BOX).save(f'{o}/trees-s{e}.webp', quality=q - 6, method=6); print([os.path.getsize(f'{o}/{n}{e}.webp') // 1024 for n in ('trees', 'trees-s')], 'kB')
json.dump({'w': W, 'h': H, 'kinds': meta}, open(f'{o}/trees.json', 'w'), separators=(',', ':'))
