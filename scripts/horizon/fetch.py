"""Podklady pro hory v pozadí osad: skutečné výšky a družicové barvy kolem vybraných vyhlídek.
   python scripts/horizon/fetch.py <pracovní složka> [vyhlídka …]     → <složka>/<vyhlídka>.npz
   Výšky: USGS 3DEP (volné dílo), Copernicus DEM GLO-30. Barvy: Copernicus Sentinel-2 L2A. Vše z veřejných úložišť na AWS.
   Potřebuje numpy, rasterio, mgrs."""
import sys, os, json, re, math, urllib.request, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, rasterio, mgrs
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from rasterio.transform import from_origin
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='1', VSI_CACHE='TRUE', GDAL_CACHEMAX='512')
# vyhlídka: (šířka, délka, rok-měsíce pro snímek)
SPOTS = {
    'teton': (43.758, -110.690, ['2023/8', '2023/9', '2022/8']),            # Tetony přes pláně se šalvějí
    'sneffels': (38.095, -107.880, ['2023/9', '2022/9', '2023/7']),         # San Juan, Colorado
    'front': (47.880, -112.560, ['2023/6', '2022/7', '2023/7']),            # stěna Skalnatých hor nad prérií, Montana
    'bighorn': (44.560, -107.080, ['2023/6', '2023/7', '2022/6']),          # Bighorn Mountains, Wyoming
    'presidential': (44.290, -71.420, ['2022/9', '2022/8', '2021/9', '2023/9', '2022/6', '2021/6', '2020/9', '2021/8']),     # White Mountains
    'katahdin': (45.835, -68.880, ['2023/9', '2022/9', '2023/6', '2022/8', '2021/9']),
    'smoky': (35.690, -83.760, ['2023/9', '2022/9', '2023/6', '2022/10', '2023/5']),
    'ojai': (34.440, -119.200, ['2023/7', '2023/8', '2022/7']),
    'superstition': (33.440, -111.510, ['2023/3', '2023/4', '2022/4']),
    'baboquivari': (31.790, -111.680, ['2023/3', '2023/4', '2022/4']),
    'monument': (36.955, -110.085, ['2023/6', '2023/9', '2022/6']),
    'vermilion': (36.740, -111.900, ['2023/6', '2023/9', '2022/6']),
    'chilkat': (59.170, -135.390, ['2023/7', '2022/7', '2023/8', '2023/6', '2021/7', '2022/6']),
    'denali': (63.395, -150.950, ['2023/7', '2022/7', '2023/8', '2022/8', '2021/8', '2023/6', '2021/7']),
    'baffin': (70.660, -71.200, ['2023/4', '2022/4', '2023/5', '2022/5']),
    'popo': (19.160, -98.780, ['2023/11', '2023/12', '2023/2', '2022/12']),
    'oaxaca': (17.040, -96.620, ['2023/11', '2023/12', '2023/2', '2022/12']),
}
from own import OWN, HIT, MONTHS                                             # vlastní vyhlídky osad v hornaté krajině
_L = {k: c['land'] for k, c in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../data/scenes.json')))['camps'].items()}
SPOTS.update({k: (*HIT[k][:2], MONTHS[_L[k]]) for k in HIT})
FINE, WIDE, VAST = (4000, 8), (40000, 20), (160000, 80)                      # poloměr a krok v metrech; nejširší kvůli horám, které jsou vidět z velké dálky
S2 = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/'

def get(u):
    for i in range(4):
        try: return urllib.request.urlopen(u, timeout=40).read()
        except Exception as e:
            if getattr(e, 'code', 0) in (403, 404): return b''
    return b''
def grid(lat, lon, R, st):
    return dict(crs=f'+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m', transform=from_origin(-R, R, st, st), width=2 * R // st, height=2 * R // st)
def read(url, g, how, nod=None):
    with rasterio.open('/vsicurl/' + url) as f, WarpedVRT(f, resampling=how, nodata=np.nan if nod is None else nod, src_nodata=f.nodata if f.nodata is not None else nod, dtype='float32', **g) as v: return v.read(1)
def corners(lat, lon, R):
    k = 111320; return [(lat + dy * R / k, lon + dx * R / k / math.cos(math.radians(lat))) for dy in (-1, -.5, 0, .5, 1) for dx in (-1, -.5, 0, .5, 1)]
def cells(lat, lon, R): return sorted({(math.floor(lat + dy * R / 111320 / 6), math.floor(lon + dx * R / 111320 / 6 / math.cos(math.radians(lat)))) for dy in range(-6, 7) for dx in range(-6, 7)})
def cop(a, b, arc): return 'https://copernicus-dem-%dm.s3.amazonaws.com/%s/%s.tif' % ((90 if arc == 30 else 30,) + (f"Copernicus_DSM_COG_{arc}_{'N' if a >= 0 else 'S'}{abs(a):02d}_00_{'E' if b >= 0 else 'W'}{abs(b):03d}_00_DEM",) * 2)
def vast(lat, lon, R, st):
    out = np.full((2 * R // st,) * 2, np.nan, 'f4'); g = grid(lat, lon, R, st)
    def one(c):
        try: return read(cop(*c, 30), g, Resampling.bilinear)
        except Exception: return None
    with cf.ThreadPoolExecutor(6) as p:
        for x in p.map(one, cells(lat, lon, R)):
            if x is not None: x[(x < -400) | (x > 9000)] = np.nan; m = np.isnan(out); out[m] = x[m]
    return np.nan_to_num(out, nan=0)
def dem(lat, lon, R, st):
    out = np.full((2 * R // st,) * 2, np.nan, 'f4'); g = grid(lat, lon, R, st); cells = {(math.floor(a), math.floor(b)) for a, b in corners(lat, lon, R)}
    for a, b in cells:
        us = lat < 49.2 and lat > 24 and lon > -125; n = f'n{a + 1:02d}w{-b:03d}'; cop = f"Copernicus_DSM_COG_10_{'N' if a >= 0 else 'S'}{abs(a):02d}_00_{'E' if b >= 0 else 'W'}{abs(b):03d}_00_DEM"
        for u in ([f'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/{n}/USGS_13_{n}.tif'] if us else []) + [f'https://copernicus-dem-30m.s3.amazonaws.com/{cop}/{cop}.tif']:
            try: x = read(u, g, Resampling.bilinear); x[(x < -400) | (x > 9000)] = np.nan; m = np.isnan(out); out[m] = x[m]; break
            except Exception as e: print('  bez', u.split('/')[-1], str(e)[:60])
    return np.nan_to_num(out, nan=0)
def tiles(lat, lon, R):
    M = mgrs.MGRS(); return sorted({(int(t[:-3]), t[-3], t[-2:]) for t in (M.toMGRS(a, b, MGRSPrecision=0) for a, b in corners(lat, lon, R * .92))})
def best(tile, months):
    z, b, s = tile; c = []
    for m in months:
        x = get(f'{S2}?list-type=2&prefix=sentinel-s2-l2a-cogs/{z}/{b}/{s}/{m}/&delimiter=/').decode()
        ps = re.findall(r'<Prefix>(sentinel-s2-l2a-cogs/\d+/\w/\w\w/\d+/\d+/[^<]+/)</Prefix>', x)
        with cf.ThreadPoolExecutor(8) as p:
            for q, j in zip(ps, p.map(lambda q: get(S2 + q + q.split('/')[-2] + '.json'), ps)):
                if j: r = json.loads(j)['properties']; c.append((r.get('eo:cloud_cover', 99) + .6 * r.get('s2:nodata_pixel_percentage', r.get('sentinel:data_coverage') and 100 - r['sentinel:data_coverage'] or 0), q, r.get('view:sun_azimuth'), r.get('view:sun_elevation')))
        if sum(x[0] < 3 for x in c) > 1: break
    return sorted(c)[:5]
def image(lat, lon, months, R, st):
    n = 2 * R // st; out = np.zeros((n, n, 3), 'f4'); have = np.zeros((n, n), bool); g = grid(lat, lon, R, st); sun = []
    for t in tiles(lat, lon, R):
        for score, q, az, el in best(t, months):
            if have.mean() > .995: break
            try:
                with cf.ThreadPoolExecutor(3) as p: x = np.stack(list(p.map(lambda b: read(S2 + q + b + '.tif', g, Resampling.average if st > 10 else Resampling.bilinear, 0), ('B04', 'B03', 'B02'))), 2)
            except Exception as e: print('  bez snímku', q, str(e)[:80]); continue
            m = (x.min(2) > 0) & ~have
            if m.sum() < 400: continue
            if have.any():                                                  # navázání jasu sousedních snímků podle společné části
                o = (x.min(2) > 0) & have
                if o.sum() > 4000: x *= np.median(out[o], 0) / np.median(x[o], 0)
            out[m] = x[m]; have |= m; az is not None and sun.append((int(m.sum()), az, el)); print('  snímek', q.split('/')[-2], round(score, 2), f'{have.mean():.2f}', flush=True)
            if m.mean() > .9: break
    s = max(sun, default=(0, 158, 48)); return np.clip(out, 0, 20000).astype('u2'), s[1:]
def one(dst, k):
    p = f'{dst}/{k}.npz'
    if os.path.exists(p): return
    lat, lon, months = SPOTS[k]; print(k, flush=True); a, b = dem(lat, lon, *FINE), dem(lat, lon, *WIDE); im, sun = image(lat, lon, months, *WIDE); far = vast(lat, lon, *VAST) if k in OWN else np.zeros((2, 2), 'f4')
    np.savez(p + '.tmp.npz', fine=a, wide=b, vast=far, rgb=im, sun=np.array(sun, 'f4')); os.replace(p + '.tmp.npz', p); print(k, 'hotovo', a.min(), a.max(), b.max(), sun, flush=True)
if __name__ == '__main__':
    dst = sys.argv[1]; os.makedirs(dst, exist_ok=True)
    with cf.ThreadPoolExecutor(int(os.environ.get('JOBS', 3))) as p:
        for f in [p.submit(one, dst, k) for k in (sys.argv[2:] or SPOTS)]:
            try: f.result()
            except Exception as e: print('CHYBA', repr(e))
