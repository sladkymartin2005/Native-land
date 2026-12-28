"""Hromádka mletého barviva na stránce krajiny: vypočítaný tvar a zrno, barvu dostane až ve stylu (var(--pig)).   python3 scripts/build_pigment.py → media/pigment.webp"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, zoom
N, S = 552, 184; r = np.random.default_rng(7); y, x = np.mgrid[-1.12:1.12:N * 1j, -1.12:1.12:N * 1j]; rad = np.hypot(x, y); a = np.arctan2(y, x)
def noise(s): n = G(r.standard_normal((N, N)), s, mode='wrap'); return n / n.std()
edge = .90 + .035 * np.sin(3 * a + 1) + .028 * np.sin(5 * a + 4) + .02 * np.sin(9 * a) + .016 * noise(9); cap = np.clip(1 - (rad / edge) ** 2, 0, 1) ** .8
h = cap * .42 + (.030 * noise(16) + .016 * noise(6) + .0065 * noise(2.2) + .003 * noise(1.1)) * np.clip(cap * 5, 0, 1); gy, gx = np.gradient(h, 2.24 / N); L = np.array([-.55, -.62, .72]); L /= np.linalg.norm(L); shade = (-gx * L[0] - gy * L[1] + L[2]) / np.sqrt(gx ** 2 + gy ** 2 + 1)
v = np.clip(.5 + .62 * (shade - .76), .06, .96); crumbs = (noise(1.6) > 3.0 - 1.1 * np.clip(1.3 - abs(rad - 1.0) * 6, 0, 1)) & (rad < 1.09) & (rad > .8); alpha = np.clip((edge - rad) * 34 + .5 * noise(1.4), 0, 1); alpha = np.maximum(alpha, G(crumbs.astype(float), 1) * 1.3).clip(0, 1)
f = np.dstack([v * 255] * 3 + [alpha * 255]).astype('uint8'); Image.fromarray(f, 'RGBA').resize((S, S), Image.LANCZOS).save(os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/media/pigment.webp', quality=88, method=6)
