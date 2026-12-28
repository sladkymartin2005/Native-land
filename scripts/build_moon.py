"""Měsíc na noční obloze osad: skutečná mapa povrchu a výšek (NASA SVS, CGI Moon Kit, volné dílo) promítnutá tak, jak ho vidíme ze Země,
a nasvícená ze strany, takže u rozhraní světla a stínu vystupují krátery. Vyrobí media/camera/moon.webp.
Vstup: složka se soubory lroc_color_poles (barva) a ldem (výšky) z https://svs.gsfc.nasa.gov/4720
Spusť: python3 -I scripts/build_moon.py <barva> <výšky>"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); N, K = 640, 3; M = N * K                                  # počítá se ve trojnásobku a zmenší
col = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype('float32') / 255; hgt = np.asarray(Image.open(sys.argv[2]).convert('L').filter(ImageFilter.GaussianBlur(1.1))).astype('float32')
y, x = np.mgrid[0:M, 0:M].astype('float32'); x = (x + .5) / M * 2 - 1; y = 1 - (y + .5) / M * 2; r2 = x * x + y * y; z = np.sqrt(np.clip(1 - r2, 0, 1))
lon, lat = np.arctan2(x, z), np.arcsin(np.clip(y, -1, 1))
def at(a):
    h, w = a.shape[:2]; u = (lon / (2 * np.pi) + .5) * w - .5; v = (.5 - lat / np.pi) * h - .5; i, j = np.floor(u).astype(int), np.floor(v).astype(int); f, g = u - i, v - j
    if a.ndim == 3: f, g = f[..., None], g[..., None]
    p = lambda a_, b_: a[np.clip(b_, 0, h - 1), a_ % w]
    return (p(i, j) * (1 - f) + p(i + 1, j) * f) * (1 - g) + (p(i, j + 1) * (1 - f) + p(i + 1, j + 1) * f) * g
A = at(col) ** 2.2; H = at(hgt)
gy, gx = np.gradient(H, 2 / M); k = .0010; n = np.dstack([x - gx * k * z, y + gy * k * z, z]); n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-6
phase, tilt = np.radians(58), np.radians(14); s = np.array([np.sin(phase) * np.cos(tilt), np.sin(phase) * np.sin(tilt), np.cos(phase)])                 # dorůstající Měsíc, osvětlené asi tři čtvrtiny
m0 = np.clip((n * s).sum(2), 0, 1); ball = np.clip(x * s[0] + y * s[1] + z * s[2], -1, 1); m0 = m0 * np.clip((ball + .10) / .16, 0, 1)                   # za rozhraním už svítí jen vrcholky
lit = 1.35 * m0 / (m0 + np.clip(n[..., 2], .05, 1)) + .35 * m0
g = A.mean(2, keepdims=True); A = g * (g / g[r2 < .9].mean()) ** .35 * (.8 + .2 * A / g)                                                               # moře o trochu tmavší, barva skoro šedá
o = A * (lit[..., None] + .006 * np.array([.8, .95, 1.2])); o = o / np.percentile(o[r2 < .9], 99.6)
o = np.sqrt(np.clip(o, 0, 1)) * (r2 < 1)[..., None]
Image.fromarray((o * 255).astype('uint8')).resize((N, N), Image.LANCZOS).save(f'{R}/media/camera/moon.webp', quality=88, method=6)
print(os.path.getsize(f'{R}/media/camera/moon.webp') // 1000, 'kB')
