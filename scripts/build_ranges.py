"""Čáry, podle kterých se na mapě sázejí názvy řek: z řek Natural Earth 1 : 50 mil. (GeoJSON, vlastnost n = jméno řeky) vyhladí tok a najde na něm nejrovnější úseky.
Výsledek zapíše do data/base/names.json (řeky pole l). Pohoří mají čáry zadané ručně tamtéž.   python3 scripts/build_ranges.py <řeky.geojson>
(soubor data/base/rivers.geojson jména nemá; ten, ze kterého jsou dnešní čáry, vypíše: git show 0d38786:data/base/rivers.geojson)"""
import json, math, os, sys
import numpy as np
from shapely.geometry import shape
from shapely.ops import linemerge, unary_union
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/data/base/'; names = json.load(open(R + 'names.json')); G = {}
for f in json.load(open(sys.argv[1]))['features']: G.setdefault(f['properties'].get('n'), []).append(shape(f['geometry']))
STEP, WIDE, SMOOTH = .08, {4: 7.5, 4.8: 4.6, 5: 4.2, 5.2: 4.2, 5.4: 3.6}, .34
for x in names:
    if not x.get('r'): continue
    m = linemerge(unary_union(G[x['r']])) if len(G[x['r']]) > 1 or G[x['r']][0].geom_type != 'LineString' else G[x['r']][0]; line = max(m.geoms, key=lambda g: g.length) if m.geom_type != 'LineString' else m
    n = max(8, int(line.length / STEP)); P = np.array([line.interpolate(i / n, normalized=True).coords[0] for i in range(n + 1)]); s = SMOOTH / (line.length / n); w = int(3 * s); K = np.exp(-.5 * (np.arange(-w, w + 1) / s) ** 2); K /= K.sum()
    Q = np.stack([np.convolve(np.pad(P[:, i], w, mode='edge'), K, 'valid') for i in (0, 1)], 1); cos = math.cos(math.radians(Q[:, 1].mean())); M = Q * [1, 1 / cos]
    k = int(min(WIDE.get(x['z'], 4), line.length * .8) / (line.length / n)); a = np.unwrap(np.arctan2(*np.diff(M, axis=0).T[::-1])); bend = lambda i: np.abs(np.diff(a[i:i + k - 1])).sum() + 1.2 * np.ptp(a[i:i + k - 1])
    out, free = [], list(range(0, len(Q) - k, 3))
    while free and len(out) < 3:
        i = min(free, key=bend); out.append(i); free = [j for j in free if abs(j - i) > k * 1.15]
    # čte se zleva doprava
    L = [Q[i:i + k + 1:max(1, k // 16)] for i in out]; x['l'] = [[[round(float(u), 2), round(float(v), 2)] for u, v in (q if q[0][0] <= q[-1][0] else q[::-1])] for q in L]; print(x['en'], len(line.coords), [round(float(bend(i)), 1) for i in out])
open(R + 'names.json', 'w').write(json.dumps(names, ensure_ascii=False, separators=(',', ':')))
