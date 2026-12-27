"""Mléčná dráha pro noc v osadách: NASA Deep Star Maps 2020 (NASA/Goddard Space Flight Center Scientific Visualization Studio, volné dílo),
   mapa složená z 1,7 miliardy hvězd družice Gaia, tady bez jasných hvězd; ty kreslí aplikace ostře z katalogu (scripts/build_stars.py).
   python3 scripts/build_milkyway.py <milkyway_2020_8k.exr z https://svs.gsfc.nasa.gov/4851>
   → media/camera/milkyway.webp (vodorovně rektascenze 0–360°, svisle deklinace 90° až −60°, odmocnina jasu); jemná a tlumená podle přání majitele 27. 12. 2026"""
import os, sys
import cv2, numpy as np, OpenEXR                                                 # pip install OpenEXR
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../media/camera/milkyway.webp')
c = OpenEXR.File(sys.argv[1]).channels(); a = (c['RGB'].pixels if 'RGB' in c else c['RGBA'].pixels[..., :3] if 'RGBA' in c else np.dstack([c[k].pixels for k in 'RGB'])).astype('f4'); H, W = a.shape[:2]
a = np.roll(a[:, ::-1], W // 2, 1)                                             # předloha má střed na 0 h a rektascenzi doleva
a = a[:int(H * 150 / 180)]; g = a.mean(2, keepdims=True); print('jas', [round(float(np.percentile(g, p)), 5) for p in (5, 50, 90, 99, 99.9, 100)])
dark = np.percentile(a.reshape(-1, 3), 8, 0); a = np.maximum(a - dark, 0); g = a.mean(2, keepdims=True); a = g + (a - g) * .8
a = a / np.percentile(a.mean(2), 99.6); Z = W / 4096                                # jemné detaily se počítají ve stupních, ne v pixelech
def soft(v, s):                                                                  # rozmazání, které navazuje na 0 a 24 h; velké poloměry stačí na zmenšeném obrazu
    k = 8 if s * Z > 40 else 1; v = v if k == 1 else cv2.resize(v, (W // k, len(a) // k), interpolation=cv2.INTER_AREA); n = v.shape[1] // 16
    v = cv2.GaussianBlur(np.concatenate([v[:, -n:], v, v[:, :n]], 1), (0, 0), s * Z / k)[:, n:-n]; return v if k == 1 else cv2.resize(v, (W, len(a)), interpolation=cv2.INTER_CUBIC)
g = a.mean(2); wide, mid, fine = soft(g, 44), soft(g, 9), soft(g, 1.6); e = .012
# široká záře se ztlumí, prachové pruhy, oblaka a zrno vzdálených hvězd naopak vystoupí
L = .45 * (wide / (wide + .42)) * np.clip((mid + e) / (wide + e), .02, 3.2) ** .95 * np.clip((fine + e) / (mid + e), .05, 3) ** 1.25 * np.clip((g + e) / (fine + e), .2, 5) ** .85
band = np.clip((wide - .035) / .16, 0, 1); band = band * band * (3 - 2 * band); L = L * (.10 + .90 * band) * (band > 0) + 0; L = np.where(band < .999, L * band + soft(L, 6) * (1 - band), L)     # mimo pás zůstane čistá tma, hvězdy tam kreslí aplikace
hue = np.stack([soft(a[..., i], 5) for i in range(3)], 2); hue = hue / np.maximum(hue.mean(2, keepdims=True), 1e-4); hue = 1 + (np.clip(hue, .5, 1.8) - 1) * .42      # oko vidí Mléčnou dráhu skoro šedě
a = L[..., None] * hue; print('po', [round(float(np.percentile(L, p)), 3) for p in (50, 90, 99, 99.9, 100)])
a = a / (1 + .35 * a.max(2, keepdims=True)); Image.fromarray((np.sqrt(np.clip(a, 0, 1)) * 255 + .5).astype('u1')).save(OUT, quality=62, method=6); print(a.shape, os.path.getsize(OUT) // 1000, 'kB')
