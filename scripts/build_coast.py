#!/usr/bin/env python3
"""Podrobné pobřeží pro velké přiblížení: moře po čtvercích 5° a čára břehu. Vyrobí data/base/shore.json (načítá se až od přiblížení 5,6).
Vstup: ne_10m_land.geojson (Natural Earth, volné dílo). Potřebuje shapely. Spuštění: python3 scripts/build_coast.py <soubor>"""
import json, math, os, sys
from shapely.geometry import box, shape, MultiLineString, LineString
from shapely.ops import unary_union
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); W, S, E, N, C, Q = -180, 5, -50, 84, 5, 500
land = []
for f in json.load(open(sys.argv[1]))['features']:
    g = shape(f['geometry']); g = g if g.is_valid else g.buffer(0)
    for p in getattr(g, 'geoms', [g]):
        if p.bounds[0] < E and p.bounds[2] > W and p.bounds[3] > S and p.bounds[1] < N: land.append(p.intersection(box(W, S, E, N)))
tol = lambda la: .0022 if la < 60 else .005
def ring(c):                                                          # body jako rozdíly v 1/500 stupně: soubor je malý a rychle se čte
    o, a, b = [], 0, 0
    for x, y in c:
        x, y = round(x * Q), round(y * Q)
        if o and x == a and y == b: continue
        o += [x - a, y - b]; a, b = x, y
    return o
whole = unary_union(land); sea, line = [], []
for i in range(W, E, C):
    for j in range(S, N, C):
        b = box(i, j, i + C, min(N, j + C)); w = whole.intersection(b)
        if w.is_empty: sea.append([ring(b.exterior.coords)]); continue                       # i širé moře, pod ním má mapa zblízka barvu pevniny
        s = b.difference(w).simplify(tol(j), preserve_topology=True)
        for p in getattr(s, 'geoms', [s]):
            if p.geom_type == 'Polygon' and p.area > 2e-5: sea.append([ring(p.exterior.coords)] + [ring(r.coords) for r in p.interiors if abs(r.envelope.area) > 1e-5])
        l = w.boundary.difference(b.boundary.buffer(1e-6)).simplify(tol(j))
        for p in getattr(l, 'geoms', [l]):
            if p.geom_type == 'LineString' and p.length > .02: line.append(ring(p.coords))
P = f'{R}/data/base/shore.json'; json.dump({'q': Q, 'sea': sea, 'line': line}, open(P, 'w'), separators=(',', ':')); print(len(sea), len(line), os.path.getsize(P) // 1000, 'kB')
