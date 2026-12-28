#!/usr/bin/env python3
"""Z data/territories.geojson vyrobí data/base/glow.geojson (barevný lem uvnitř hranic území, bez mořských břehů a břehů jezer; tam hranici tvoří sama krajina)
a z obrysu pevniny data/base/sea.geojson (poledníky a rovnoběžky jen na moři).
Spusť po změně území: python3 scripts/build_glow.py   (potřebuje shapely)"""
import json, math, os
from shapely import make_valid
from shapely.geometry import LineString, MultiPolygon, Polygon, shape
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
B = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
read = lambda f: json.load(open(f'{B}/{f}', encoding='utf-8'))['features']
def save(f, feats): json.dump({'type': 'FeatureCollection', 'features': feats}, open(f'{B}/base/{f}', 'w', encoding='utf-8'), separators=(',', ':')); print(f, len(feats), os.path.getsize(f'{B}/base/{f}') // 1000, 'kB')
parts = lambda g: list(g.geoms) if hasattr(g, 'geoms') else [g]
rnd = lambda g, n: [[round(x, n), round(y, n)] for x, y, *_ in g.coords]
lakes = unary_union([make_valid(shape(f['geometry'])).buffer(0.05) for f in read('base/lakes.geojson')])
inland = unary_union([make_valid(shape(f['geometry'])).buffer(-0.12) for f in read('base/land.geojson')]).difference(lakes)
out = []
for f in read('territories.geojson'):
    lines = []
    for p in parts(make_valid(shape(f['geometry']))):
        if not isinstance(p, Polygon) or p.area < 0.01: continue
        q = orient(p.simplify(0.03))
        for r in [q.exterior, *q.interiors]:
            for ln in parts(LineString(r.coords).intersection(inland)):
                if ln.length > 0.8: lines.append(rnd(ln, 3))
    out.append({'type': 'Feature', 'properties': {k: f['properties'][k] for k in ('id', 'i')}, 'geometry': {'type': 'MultiLineString', 'coordinates': lines}})
save('glow.geojson', out)

land = unary_union([make_valid(shape(f['geometry'])).buffer(0) for f in read('base/land.geojson')]).simplify(0.05).buffer(0.05); sea = []
def add(pts, p={}):
    for q in parts(LineString(pts).difference(land)):
        if q.length > 0.6: sea.append({'type': 'Feature', 'properties': p, 'geometry': {'type': 'LineString', 'coordinates': rnd(q, 2)}})
for lo in range(-180, 0, 15): add([(lo, la) for la in range(-60, 84, 3)])
add([(-180, la) for la in range(-60, 61, 3)], {'s': 1})     # s = místo, kde se stýkají okraje mapy; mapa tam nechává vlasovou spáru, kterou čára zakryje
for la in range(-45, 76, 15): add([(lo, la) for lo in range(-180, 1, 3)])
save('sea.geojson', sea)
