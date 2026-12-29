"""Povrchy země pro let orla: letecké skeny (Poly Haven, CC0) a porost seshora (canopy.py) → media/fly/ground.webp, 2048 × 4096 bodů = osm čtverců 1024 (dva vedle sebe).
   Každý bod je poměr k průměrné barvě (v² × 4 = kolikrát je světlejší), skutečnou barvu místa dodá družice. Světlo je už v nich, od stejného slunce jako při letu.
   Z pracovní složky s ph/<jméno>-d.jpg a -h.png a tr/imp/top-*.npy: python scripts/fly/ground.py"""
import numpy as np, cv2, math, os, sys
from PIL import Image
from scipy import ndimage as ndi
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); N = 1024; g = lambda a, s: ndi.gaussian_filter(a, s, mode='wrap')
def norm(c, keep=.25, chroma=.7, contrast=1.):
    """c = lineární barva; velké skvrny pryč (jinak je vidět opakování), drobná kresba zůstane"""
    l = c @ np.array([.3, .6, .1]); big = np.stack([g(c[..., i], N / 14) for i in range(3)], -1); c = c / (big / big.mean((0, 1))) ** (1 - keep); l = c @ np.array([.3, .6, .1]); m = c.mean((0, 1)); hue = (c / l[..., None]) / (m / l.mean()); k = (l / l.mean()) ** contrast; r = k[..., None] * (1 + chroma * (hue - 1)); r = np.clip(r, .02, 4)
    for _ in range(3): r /= np.sqrt(r).mean((0, 1)) ** 2          # zdálky se slije přesně do průměru
    return np.clip(r, 0, 4)
def scan(name, rough, light=(252, 34), side=False, **k):
    d = cv2.resize(cv2.imread(f'ph/{name}-d.jpg')[..., ::-1].astype('f4') / 255, (N, N), interpolation=cv2.INTER_AREA) ** 2.2; h = cv2.imread(f'ph/{name}-h.png', cv2.IMREAD_UNCHANGED).astype('f4'); h = h[..., 0] if h.ndim == 3 else h; h = cv2.resize(h / h.max(), (N, N), interpolation=cv2.INTER_AREA); h = h - g(h, N / 10)
    dx, dy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0); q = rough / np.sqrt((dx * dx + dy * dy).mean()); nx, ny = -dx * q, -dy * q; l = 1 / np.sqrt(1 + nx * nx + ny * ny); a, e = map(math.radians, light); s = (-.45, -.62, .64) if side else (math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))
    lit = np.clip((nx * s[0] + ny * s[1] + s[2]) * l, 0, 3) / s[2]; ao = np.clip(1 + (h - g(h, 6)) / (h.std() + 1e-6) * .16 + (h - g(h, 22)) / (h.std() + 1e-6) * .10, .35, 1.5); return norm(d * (ao * (.30 + .70 * lit))[..., None], **k)
def top(name, **k): a = np.load(f'tr/imp/top-{name}.npy').astype('f4'); a = cv2.resize(a, (N, N), interpolation=cv2.INTER_AREA) if a.shape[0] != N else a; return norm(np.maximum(a, 0), **k)
L = [lambda: top('jehlicnaty', keep=.6, chroma=.8), lambda: top('listnaty', keep=.6, chroma=.8), lambda: scan('rocky_terrain_02', .30, chroma=.16, contrast=1.15), lambda: scan('aerial_rocks_04', .42, chroma=.18),
     lambda: scan('aerial_rocks_01', .40, chroma=.16), lambda: scan('marble_cliff_05', .42, side=True, chroma=.45, contrast=1.1), lambda: top('kere', keep=.12, chroma=.75), lambda: scan('snow_field_aerial', .22, chroma=.3, contrast=.8)]
if __name__ == '__main__':
    o = np.zeros((4 * N, 2 * N, 3), 'u1')
    for i, f in enumerate(L):
        try: r = f()
        except FileNotFoundError as e: print('chybí', e); r = np.ones((N, N, 3), 'f4')
        o[i // 2 * N:i // 2 * N + N, i % 2 * N:i % 2 * N + N] = np.sqrt(r / 4) * 255 + .5; print(i, r.std().round(2), r.max((0, 1)).round(2))
    os.makedirs(f'{R}/media/fly', exist_ok=True); im = Image.fromarray(o); im.save(f'{R}/media/fly/ground.webp', quality=72, method=5); im.resize((N, 2 * N), Image.LANCZOS).save(f'{R}/media/fly/ground-m.webp', quality=74, method=5); print([os.path.getsize(f'{R}/media/fly/{f}.webp') // 1024 for f in ('ground', 'ground-m')], 'kB')
