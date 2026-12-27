"""Oblohy pro ráno a západ slunce v osadách, z fotografií Poly Haven (CC0, HDR 8k):
   fire = The Sky Is On Fire (Greg Zaal), rose = Kiara 1 Dawn (Greg Zaal), surf = Umhlanga Sunrise (Greg Zaal)
   python3 scripts/build_times.py <složka s .hdr>   → media/camera/sky-<klíč>.webp, pan-<klíč>.webp, údaje v data/skies.json
   Domy, lampy a kopce u obzoru zmizí tak, že se obloha nad nimi plynule protáhne k zemi; hory tam dodá scripts/horizon/bake.py.
   Snímek je pootočený, aby slunce vycházelo a zapadalo v prvním záběru osady (ten je na .225 obvodu). Kotouč slunce kreslí js/camp.js."""
import json, os, sys
import cv2, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); CAM = HERE + '/../media/camera/'
# soubor, kde je na snímku slunce, kam patří, sytost, co zakrývá obzor (díl obvodu, výška ve stupních), co vyretušovat (díly obvodu, výšky), jas
SKIES = {
    'fire': ('the_sky_is_on_fire', .6677, .262, 1.22, '0 10 .03 16 .1 16 .12 13.5 .185 13.5 .195 17 .245 17 .27 13.5 .3 12.5 .33 11 .385 11.5 .42 7 .46 2 .49 .4 .84 .4 .88 2 .92 5.5 .95 11 .985 10.5 1 10', [(.2245, .2375, 0, 33), (.936, .942, 0, 15), (.893, .8975, 0, 9)], .46),
    'rose': ('kiara_1_dawn', .626, .165, 1.30, '0 7 .04 7.8 .12 5 .15 3 .2 4 .25 5.3 .31 4.5 .36 6.5 .42 8.8 .48 7.4 .505 7.3 .55 4.8 .61 5.5 .65 4 .7 5 .76 6.8 .8 7 .83 8.5 .88 10.4 .92 9.6 .95 10.8 1 7', [], .40),
    'surf': ('umhlanga_sunrise', .5999, .165, 1.15, '0 5 .05 7 .1 9.5 .2 10.2 .3 8 .33 11 .385 11 .415 7 .44 2.5 .47 0 .55 -4 .65 -4 .75 -3 .88 .6 .94 3 1 5', [], .50),
}
enc = lambda v: (v / (1 + v)) ** (1 / 2.2)
def build(key, src):
    name, sun, at, sat, cut, spots, mid = SKIES[key]; a = np.minimum(cv2.imread(f'{src}/{name}.hdr', cv2.IMREAD_UNCHANGED)[:, :, ::-1], 40); H, W = a.shape[:2]; el = 90 - (np.arange(H) + .5) / H * 180
    up = a[el > 3]; g = a.mean(2, keepdims=True); a = np.maximum(g + (a - g) * sat, 0) * (np.array([1.12, .88, 1.]) if key == 'fire' else 1); p = enc(a * mid / np.median(up.mean(2))).astype('f4'); row = lambda e: int((90 - e) / 180 * H)
    if key == 'rose':                                                          # přesvětlená záře kolem slunce dostane barvu svítání, aby nebyla bílá
        v = a * mid / np.median(up.mean(2)); l = cv2.GaussianBlur(v.mean(2), (0, 0), 28)[..., None]; t = np.clip((l - .55) / 2.6, 0, 1); t = t * t * (3 - 2 * t); w = np.clip((l - 1.6) / 6, 0, 1)
        warm = np.array([1.10, .62, .56]) * (1 - w) + np.array([1.16, .72, .34]) * w; p = enc(v / (1 + .42 * np.maximum(l - .5, 0)) * (1 - t + warm * t)).astype('f4')
    if key == 'surf':                                                          # přepálený kotouč pryč, skutečný kotouč dodá aplikace
        m = np.zeros((H, W), 'u1'); m[row(4.6):row(.2), int(.583 * W):int(.617 * W)] = 255; p = cv2.inpaint((p * 255).astype('u1'), m, 18, cv2.INPAINT_TELEA).astype('f4') / 255 * (m > 0)[..., None] + p * (m == 0)[..., None]
    for u0, u1, e0, e1 in spots:
        i, j, t, b = int(u0 * W), int(u1 * W), row(e1), row(e0); s = np.linspace(0, 1, j - i)[None, :, None]; p[t:b, i:j] = p[t:b, i - 6:i].mean(1, keepdims=True) * (1 - s) + p[t:b, j:j + 6].mean(1, keepdims=True) * s
    c = np.array(cut.split(), 'f4').reshape(-1, 2); x = (np.arange(W) + .5) / W; low = cv2.GaussianBlur(np.tile(np.interp(x, c[:, 0], c[:, 1]), 3)[None].astype('f4'), (0, 0), W * .006)[0, W:2 * W] + .5
    e = np.maximum(el, 0)[:, None]; top = 46.; ey = np.where(e < top, low[None] + e * (top - low[None]) / top, e); ey = np.where(el[:, None] < 0, low[None], ey); ey = np.maximum(ey, .45)
    q = np.concatenate([p, p[:, :8]], 1); mx = np.tile(np.arange(W, dtype='f4'), (H, 1)); p = cv2.remap(q, mx, ((90 - ey) / 180 * H - .5).astype('f4'), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); p = np.clip(p, 0, .995)
    n = row(1.2); base = cv2.GaussianBlur(np.tile(p[n - 6:n].mean(0), (3, 1))[None], (0, 0), W * .012)[0, W:2 * W]; t = np.clip((3.2 - el) / 3.6, 0, 1)[:, None, None]; t = t * t * (3 - 2 * t); p = p * (1 - t) + base[None] * t      # u samého obzoru se obloha rozplyne
    roll = int(round((at - sun) * W)); p = np.roll(p, roll, 1)
    lin = np.minimum(p, .99) ** 2.2; lin = lin / (1 - lin); r = np.deg2rad(el); dw = (np.pi / H) * (2 * np.pi / W) * np.cos(r) * np.maximum(np.sin(r), 0); amb = [round(float((np.minimum(lin[..., i], 6) * dw[:, None]).sum() / np.pi), 3) for i in range(3)]
    m = sum(amb) / 3; amb = [round(m + (v - m) * .55, 3) for v in amb]      # odraz od země a mraků barvu stínů zjemní, jinak by zdi zčervenaly
    out = lambda n, im, k: (Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype('u1')).save(CAM + n + '.webp', quality=k, method=6), print(n, im.shape, os.path.getsize(CAM + n + '.webp') // 1000, 'kB'))
    out('sky-' + key, cv2.resize(p, (4096, 2048), interpolation=cv2.INTER_AREA), 92); out('pan-' + key, p[int(H * 60 / 180):int(H * 94 / 180)], 93)
    f = HERE + '/../data/skies.json'; J = json.load(open(f)); J[key] = dict(sun=at, height=7, amb=amb); json.dump(J, open(f, 'w'), indent=1); print(key, 'světlo oblohy', amb)
for k in sys.argv[2:] or SKIES: build(k, sys.argv[1])
