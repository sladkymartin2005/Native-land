#!/usr/bin/env python3
"""Zjednodušené obrysy pro malé mapky v panelu: Severní Amerika (mapa objevů), Česko a ostrov Irsko (srovnání rozlohy).
Vyrobí data/base/outline.json. Vstup: složka s ne_50m_land.geojson a ne_50m_admin_0_boundary_lines_land.geojson (Natural Earth, volné dílo).
Potřebuje shapely. Spuštění: python3 scripts/build_outline.py <složka>. Souřadnice jsou v setinách stupně, ukládají se rozdíly."""
import json, os, sys
from shapely.geometry import Point, box, shape
from shapely.ops import polygonize, unary_union
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); load = lambda n: json.load(open(f'{sys.argv[1]}/{n}.geojson'))['features']
land = unary_union([shape(f['geometry']).buffer(0) for f in load('ne_50m_land')])
def parts(g): return list(g.geoms) if hasattr(g, 'geoms') else [g]
def flat(ring):
    o = []; px = py = 0
    for x, y in ring.coords: a, b = round(x * 100), round(y * 100); o += [a - px, b - py]; px, py = a, b
    return o
def pack(g, tol, least): return [flat(p.simplify(tol).exterior) for p in sorted(parts(g), key=lambda p: -p.area) if p.area >= least and not p.simplify(tol).is_empty]
na = land.intersection(box(-172, 7.2, -52, 76)).difference(box(-73, 58.5, -52, 76).difference(box(-90, 50, -61, 73.9))).difference(box(-78.5, 0, -52, 12.8))
lines = unary_union([l for f in load('ne_50m_admin_0_boundary_lines_land') for l in parts(shape(f['geometry']))])
cze = next(p for p in polygonize(lines) if p.contains(Point(15.4, 49.8)))
ire = max((p for p in parts(land.intersection(box(-11, 51, -5, 56)))), key=lambda p: p.area)
out = {'na': pack(na, 0.16, 0.5), 'cs': pack(cze, 0.02, 0), 'en': pack(ire, 0.03, 0)}
json.dump(out, open(f'{R}/data/base/outline.json', 'w'), separators=(',', ':'))
print({k: (len(v), sum(len(r) // 2 for r in v)) for k, v in out.items()}, os.path.getsize(f'{R}/data/base/outline.json') // 1000, 'kB')
