"""Vrstevnice pro otevírání osad: python scripts/build_lines.py   (numpy, pillow, scipy, contourpy)
   Skutečné výšky okolí každé osady (Terrain Tiles na s3.amazonaws.com, úrovně 9–11) → několik desítek hladkých vrstevnic do data/lines/<id>.json:
   m = okno v kilometrech, s = krok vrstevnic v metrech, l = [[číslo vrstevnice, "M… l…"], …] v rámečku 400 × 400,
   c = tři barvy krajiny (obloha, obzor, zem) z hotového snímku osady; do nich se obarví mlha."""
import io, json, math, os, sys, urllib.request, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from contourpy import contour_generator
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); CACHE = sys.argv[1] if len(sys.argv) > 1 else '/tmp/nl-lines'; os.makedirs(CACHE, exist_ok=True)
N = 260
def tile(x, y, Z):
    f = f'{CACHE}/{Z}_{x}_{y}.png'
    if not os.path.exists(f): open(f, 'wb').write(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png', timeout=40).read())
    a = np.asarray(Image.open(f).convert('RGB')).astype(float); return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
def ground(lo, la, KM, Z):
    n = 256 * 2 ** Z; cx = (lo + 180) / 360 * n; cy = (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n; half = KM / 2 / (156.543 * math.cos(math.radians(la)) / 2 ** Z)
    x0, y0, x1, y1 = [int(v // 256) for v in (cx - half - 1, cy - half - 1, cx + half + 1, cy + half + 1)]
    A = np.block([[tile(x, y, Z) for x in range(x0, x1 + 1)] for y in range(y0, y1 + 1)]); t = np.linspace(-half, half, N)
    X, Y = np.meshgrid(cx + t - x0 * 256 - .5, cy + t - y0 * 256 - .5); return map_coordinates(A, [Y, X], order=1, mode='nearest')
def dp(p, e):
    if len(p) < 3: return p
    a, b = p[0], p[-1]; d = b - a; L = math.hypot(*d); q = np.abs(d[0] * (p[:, 1] - a[1]) - d[1] * (p[:, 0] - a[0])) / L if L > 1e-9 else np.hypot(*(p - a).T); i = int(q.argmax())
    return np.array([a, b]) if q[i] < e else np.vstack([dp(p[:i + 1], e)[:-1], dp(p[i:], e)])
def lines(h):
    # v rovině jsou jen drobné rozdíly: výšky se víc vyhladí a krok se zmenší; hladina moře zůstane prázdná
    h = np.maximum(h, 0); a, b = np.percentile(h, [3, 97.5]); h = gaussian_filter(h, 9 if b - a < 12 else 4.2); lo, hi = np.percentile(h, [3, 97.5]); span = max(4, hi - lo)
    step = next(s for s in (.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500) if span / s <= 13); out = []
    g = contour_generator(np.linspace(0, 400, N), np.linspace(0, 400, N), h)
    for k in range(math.ceil(max(lo, step * .5) / step), int(h.max() / step) + 1):
        for p in g.lines(k * step):
            if np.hypot(*np.diff(p, axis=0).T).sum() < 70: continue
            q = np.round(dp(p, .55) * 2).astype(int); d = np.diff(q, axis=0); d = d[(d != 0).any(1)]
            out.append([k, f'M{q[0][0]} {q[0][1]}l' + ' '.join(f'{x} {y}' for x, y in d)])
    return step, out
def colours(i):
    im = Image.open(f'{ROOT}/media/camera/{i}.webp').convert('RGB'); w, h = im.size; a = np.asarray(im.resize((40, 25), Image.BOX)).astype(float)
    def soft(rows, light):
        c = np.median(a[rows].reshape(-1, 3), 0) / 255; c = c / max(c.max(), .05); m = c.mean(); c = m + (c - m) * min(.8, .15 / max(c.max() - c.min(), .01)); return '#' + ''.join(f'{round(v * 255):02x}' for v in np.clip(c * light, 0, 1))
    return [soft(slice(1, 6), .80), soft(slice(9, 13), .74), soft(slice(16, 24), .46)]
def one(kv):
    k, c = kv
    for KM, Z in ((16, 11), (30, 10), (60, 9)):                      # u moře a jezer se okno zvětšuje, dokud v něm není dost pevniny
        s, l = lines(ground(*c['p'], KM, Z)); hit = set()
        for _, d in l:
            q = np.array([float(v) for v in d[1:].replace('l', ' ').split()]).reshape(-1, 2).cumsum(0) / 2; hit |= {(int(x // 50), int(y // 50)) for x, y in q}
        if len(hit) >= 34: break
    f = f'{ROOT}/data/lines/{k}.json'; json.dump({'m': KM, 's': s, 'c': colours(k), 'l': l}, open(f, 'w'), separators=(',', ':')); return k, KM, s, len(l), os.path.getsize(f), colours(k)
if __name__ == '__main__':
    os.makedirs(f'{ROOT}/data/lines', exist_ok=True); r = list(ThreadPoolExecutor(6).map(one, json.load(open(f'{ROOT}/data/camps.json')).items()))
    for x in r: print(*x)
    print(sum(x[4] for x in r) // 1000, 'kB')
