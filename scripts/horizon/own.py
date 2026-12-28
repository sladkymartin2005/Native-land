"""Skutečný obzor osad. Hory jsou jen tam, kde opravdu jsou: každá osada v hornaté krajině má vlastní vzdálený pás vykreslený z místa, kde na mapě leží,
   ve skutečném měřítku; osady v rovině žádný vzdálený pás nemají a kolem nich je rovný blízký pás (FLAT).
   python3 scripts/horizon/own.py          změří terén kolem osad z OWN, najde poblíž (do 4 km) místo s volným výhledem a zapíše scripts/horizon/own.json:
                                           {osada: [šířka, délka, kam se dívá první záběr (stupně od severu), nejvyšší úhel hor, výška místa]}
   Potom fetch.py <složka> <osada …>, bake.py <složka> <osada …> (i --time dawn|dusk) a build_scenes.py."""
import os, sys, json, math, concurrent.futures as cf
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); FILE = os.path.join(HERE, 'own.json')
# sea = otevřené moře po straně, over = na hory je vidět hlavně přes vodu
# osada: sníh a hranice lesa v metrech nad mořem (v ročním období, které osada ukazuje), případně jiná průzračnost vzduchu (clear), pevný směr pohledu (look) a jiný porost svahů (wood: none = bez stromů, high = mexická vysočina), q = kvalita obrázku (jinak 90)
OWN = {
    'sioux': dict(snow=2900, line=2900, clear=80000, wood='none'), 'comanche': {}, 'kiowa': {},
    'arapaho': dict(snow=3150, line=3350), 'apache': dict(line=3400), 'raramuri': {}, 'ute': dict(snow=3650, line=3500), 'nezperce': dict(line=2500, low=1, q=80),
    'crow': dict(snow=2750, line=2900), 'blackfoot': dict(snow=2450, line=2100, clear=45000, at=(48.467, -113.154), look=264),
    'navajo': {}, 'hopi': dict(snow=3300, line=3400, clear=90000), 'zuni': {}, 'pueblo': dict(snow=3500, line=3500, clear=60000, at=(35.5676, -106.2884), look=324), 'anasazi': dict(snow=3500, line=3500),
    'tohono': {}, 'yaqui': {}, 'seri': dict(sea=1), 'hohokam': {}, 'shoshone': dict(snow=2700, line=2800), 'paiute': dict(snow=2900, line=2700),
    'chumash': dict(sea=1), 'pomo': {}, 'tlingit': dict(snow=1300, line=750, over=1), 'haida': dict(line=800, over=1), 'kwakwakawakw': dict(snow=1800, line=1350, over=1),
    'coastsalish': dict(snow=1950, line=1650, clear=60000, over=1), 'chinook': dict(line=1500, over=1, at=(46.262, -123.945)), 'aleut': dict(snow=950, line=0, sea=1), 'gwichin': dict(snow=-99, line=600),
    'dorset': dict(snow=-99, line=0), 'iroquois': {}, 'abenaki': {}, 'cherokee': {}, 'beothuk': {},
    'aztec': dict(snow=4900, line=4000, clear=110000, wood='high', look=124, at=(19.285, -99.085)), 'purepecha': dict(wood='high'), 'zapotec': {}, 'mixtec': {}, 'otomi': {}, 'huichol': dict(q=80), 'toltec': {},
}
# osady v rovině a mezi nízkými kopci: žádné vzdálené hory, jen rovný blízký pás (krajiny s flat v lands.py)
FLAT = {
    'grove': 'huron wampanoag miami potawatomi hochunk', 'muskeg': 'mikmaq cree innu ojibwe', 'bottoms': 'powhatan muscogee choctaw chickasaw natchez caddo mississippian', 'swamp': 'seminole timucua',
    'prairie': 'sioux cheyenne pawnee osage assiniboine mandan', 'barrens': 'dene', 'delta': 'yupik', 'milpa': 'maya totonac', 'chinampa': 'aztec purepecha', 'sound': 'coastsalish chinook', 'mesa': 'hopi zuni pueblo navajo anasazi', 'bajada': 'tohono hohokam yaqui seri',
}
# roční období družicových barev podle krajiny
MONTHS = {
    'plains': ['2023/6', '2023/7', '2022/6'], 'pines': ['2023/9', '2022/9', '2023/7'], 'steppe': ['2023/9', '2022/9', '2023/7'], 'canyon': ['2023/6', '2023/9', '2022/6'], 'desert': ['2023/3', '2023/4', '2022/4'],
    'basin': ['2023/6', '2023/7', '2022/6'], 'oaks': ['2023/5', '2023/7', '2022/5'], 'rain': ['2023/7', '2022/7', '2023/8', '2021/7', '2022/8'], 'tundra': ['2023/7', '2022/7', '2023/8', '2022/8', '2021/8', '2021/7'],
    'ice': ['2023/4', '2022/4', '2023/5', '2022/5'], 'woods': ['2022/9', '2023/9', '2022/8', '2023/6', '2021/9'], 'boreal': ['2023/9', '2022/9', '2023/7', '2022/8', '2021/9'], 'south': ['2023/9', '2022/9', '2023/6', '2022/10'],
    'maize': ['2023/11', '2023/12', '2023/2', '2022/12'], 'agaves': ['2023/11', '2023/12', '2023/2', '2022/12'],
}
HIT = json.load(open(FILE)) if os.path.exists(FILE) else {}

def near_spot(k):
    """místo do 4 km od značky na mapě: dno údolí nebo rovina, odkud je nejlépe vidět na hory, a směr, kterým jsou nejhezčí"""
    import numpy as np, fetch as F
    from rasterio.enums import Resampling
    from scipy.ndimage import gaussian_filter
    C = json.load(open(ROOT + '/data/camps.json')); S = json.load(open(ROOT + '/data/scenes.json')); lon, lat = C[k]['p'] if 'at' not in OWN[k] else OWN[k]['at'][::-1]; sc = S['camps'][k]; H, st = {}, {}
    for n, R, s in (('a', 48000, 100), ('b', 160000, 400)):
        o = np.full((2 * R // s,) * 2, np.nan, 'f4'); g = F.grid(lat, lon, R, s)
        for a, b in F.cells(lat, lon, R):
            try: x = F.read(F.cop(a, b, 30), g, Resampling.bilinear); m = np.isnan(o); o[m] = x[m]
            except Exception: pass
        H[n], st[n] = np.nan_to_num(o, nan=0), (R, s)
    A = np.radians(np.arange(0, 360, 2.)); a = H['a']; best = None; sm = gaussian_filter(a, 2); gy, gx = np.gradient(sm, 100); slope = np.hypot(gx, gy)
    def look(x0, y0, h0, all=0):
        v = np.full(len(A), -9.); w = np.full(len(A), -9.)                     # w = totéž, ale vzdálené pohoří má přednost před blízkým kopcem
        for n, lo, hi, d in (('a', 2600, 43000, 120.), ('b', 43000, 150000, 400.))[:1 + all]:
            R, s = st[n]; D = np.arange(lo, hi, d); X = x0 + D[None] * np.sin(A)[:, None]; Y = y0 + D[None] * np.cos(A)[:, None]; Z = H[n]; m = Z.shape[0]; i = np.clip(((X + R) / s).astype(int), 0, m - 1); j = np.clip(((R - Y) / s).astype(int), 0, m - 1)
            e = np.degrees(np.arctan((Z[j, i] - h0 - D * D * 6.8e-8) / D)); v = np.maximum(v, e.max(1)); w = np.maximum(w, (np.maximum(e, 0) * (1 + np.minimum(D / 25000, 1))[None]).max(1))
        return v, w
    R, s = st['a']; reach = 0 if 'at' in OWN[k] else 15200 if OWN[k].get('sea') or OWN[k].get('over') else 4000      # osady na břehu: nejbližší vhodný břeh
    for y0 in range(-reach, reach + 1, 800):
        for x0 in range(-reach, reach + 1, 800):
            j, i = int((R - y0) / s), int((x0 + R) / s); h = sm[j, i]
            if (OWN[k].get('sea') or OWN[k].get('over')) and not (.5 < h < 30 and (a[j - 9:j + 10, i - 9:i + 10] <= 1).mean() > .12): continue
            if a[j, i] <= .5 or slope[j - 3:j + 4, i - 3:i + 4].mean() > (.05 if reach < 9999 else .09): continue
            v = look(x0, y0, h + 3)[1]; q = np.percentile(v, 90) + .6 * np.percentile(v, 60) - .10 * math.hypot(x0, y0) / 1000 - max(0, h - np.percentile(sm[j - 20:j + 21, i - 20:i + 21], 20)) / 60
            if best is None or q > best[0]: best = (q, x0, y0, h)
    if OWN[k].get('low'):                                                   # kaňon řeky: nejnižší místo v okolí
        c = R // s; b = a[c - 40:c + 41, c - 40:c + 41]; j, i = np.unravel_index(int(np.argmin(b)), b.shape); best = (0, (i - 40) * s, (40 - j) * s, float(b[j, i]))
    if best is None: j = i = R // s; best = (0, 0, 0, float(sm[j, i]))
    _, x0, y0, h = best; v, w = look(x0, y0, h + 3, 1); W = sc.get('water') or {}; yaw = sc.get('yaw') or 0; score = np.zeros(len(A)); D = np.arange(700, 5000, 100.); wet = (a[np.clip(((R - y0 - D[None] * np.cos(A)[:, None]) / s).astype(int), 0, len(a) - 1), np.clip(((x0 + D[None] * np.sin(A)[:, None] + R) / s).astype(int), 0, len(a) - 1)] <= 1.5).mean(1)      # kolik vody je kterým směrem
    for t, c in enumerate(A):                                                  # záběr osady je široký asi 70 stupňů
        d = (A - c + math.pi) % (2 * math.pi) - math.pi; score[t] = (w * np.exp(-(d / .42) ** 2)).sum() / np.exp(-(d / .42) ** 2).sum()
        if W.get('t') is not None and (OWN[k].get('sea') or OWN[k].get('over')):
            e = (A - (c - yaw + W['t']) + math.pi) % (2 * math.pi) - math.pi; g = np.exp(-(e / .6) ** 2); g /= g.sum(); score[t] = (w * wet * g).sum() + 2 * (wet * g).sum() + .2 * score[t] if OWN[k].get('over') else .5 * score[t] + 5 * (wet * g).sum() - .5 * (v.clip(0) * g).sum()
    t = int(np.argmax(score)); return k, [round(float(lat + y0 / 111320), 4), round(float(lon + x0 / 111320 / math.cos(math.radians(lat))), 4), OWN[k].get('look', int(round(math.degrees(A[t])))), round(float(v.max()), 2), round(float(h))]
if __name__ == '__main__':
    sys.path.insert(0, HERE); ks = sys.argv[1:] or list(OWN)
    with cf.ProcessPoolExecutor(4) as p:
        for k, r in p.map(near_spot, ks): HIT[k] = r; print(k, r, flush=True)
    json.dump(HIT, open(FILE, 'w'), separators=(',', ':'), sort_keys=True)
