#!/usr/bin/env python3
"""Zjednodušené obrysy pro malé mapky v panelu: Severní Amerika (mapa objevů) a padesát států USA (srovnání rozlohy domovin).
Vyrobí data/base/outline.json a data/base/states.json. Vstup: složka s ne_50m_land.geojson a ne_50m_admin_1_states_provinces_lakes.geojson (Natural Earth, volné dílo;
varianta „lakes“ má státy bez plochy Velkých jezer, takže rozloha odpovídá nakreslenému tvaru).
Potřebuje shapely. Spuštění: python3 scripts/build_outline.py <složka>. Souřadnice jsou v setinách stupně, ukládají se rozdíly."""
import json, math, os, sys
from shapely.geometry import box, shape
from shapely.ops import unary_union
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); load = lambda n: json.load(open(f'{sys.argv[1]}/{n}.geojson'))['features']
land = unary_union([shape(f['geometry']).buffer(0) for f in load('ne_50m_land')])
def parts(g): return list(g.geoms) if hasattr(g, 'geoms') else [g]
def flat(ring):
    o = []; px = py = 0
    for x, y in ring.coords: a, b = round(x * 100), round(y * 100); o += [a - px, b - py]; px, py = a, b
    return o
def pack(g, tol, least): return [flat(p.simplify(tol).exterior) for p in sorted(parts(g), key=lambda p: -p.area) if p.area >= least and not p.simplify(tol).is_empty]
na = land.intersection(box(-172, 7.2, -52, 76)).difference(box(-73, 58.5, -52, 76).difference(box(-90, 50, -61, 73.9))).difference(box(-78.5, 0, -52, 12.8))
json.dump({'na': pack(na, 0.16, 0.5)}, open(f'{R}/data/base/outline.json', 'w'), separators=(',', ':'))

# státy: [zkratka, česky, anglicky, km² nakresleného tvaru, obrysy]
CS = {'California': 'Kalifornie', 'New Mexico': 'Nové Mexiko', 'North Carolina': 'Severní Karolína', 'South Carolina': 'Jižní Karolína', 'North Dakota': 'Severní Dakota', 'South Dakota': 'Jižní Dakota',
      'Pennsylvania': 'Pensylvánie', 'West Virginia': 'Západní Virginie', 'Virginia': 'Virginie', 'Louisiana': 'Louisiana', 'Alaska': 'Aljaška', 'Hawaii': 'Havaj', 'Georgia': 'Georgie', 'Florida': 'Florida'}
def km2(g):
    t = 0
    for p in parts(g):
        for k, r in enumerate([p.exterior, *p.interiors]):
            c = list(r.coords); a = sum((c[i + 1][0] - c[i][0]) * (math.sin(math.radians(c[i][1])) + math.sin(math.radians(c[i + 1][1]))) for i in range(len(c) - 1)); t += (-1 if k else 1) * abs(a) / 2 * math.pi / 180 * 6371 ** 2
    return t
out = []
for f in load('ne_50m_admin_1_states_provinces_lakes'):
    p = f['properties']
    if p['iso_a2'] != 'US' or p['postal'] == 'DC': continue
    g = shape(f['geometry']).buffer(0)
    if p['postal'] == 'AK': g = unary_union([q for q in parts(g) if q.bounds[0] < 0])                                  # konec Aleut za 180. poledníkem by mapku roztáhl
    a = km2(g); big = max(q.area for q in parts(g))
    out.append([p['postal'], CS.get(p['name'], p['name']), p['name'], round(a), pack(g, max(.008, min(.05, a ** .5 / 111 / 90)), big * (.004 if p['postal'] in ('HI', 'AK') else .01))])
out.sort(key=lambda s: s[3]); assert len(out) == 50, len(out)
json.dump(out, open(f'{R}/data/base/states.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'států', os.path.getsize(f'{R}/data/base/states.json') // 1000, 'kB', [(s[0], s[3]) for s in out[:3] + out[-3:]])
