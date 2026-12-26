#!/usr/bin/env python3
"""Připraví podklad mapy z volných dat Natural Earth (volné dílo): pevnina, jezera, řeky, hranice.

Použití: python3 scripts/build_base.py <složka se soubory ne_*.geojson> <výstupní složka data/base>
Soubory: https://github.com/nvkelso/natural-earth-vector (geojson/). Vyžaduje balíček shapely.
"""
import json, sys
from shapely.geometry import shape, mapping, box
from shapely.validation import make_valid

src, out = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'
NA = box(-180, 5, -30, 85)

def rd(o, n=3):
    if isinstance(o, (list, tuple)):
        if o and isinstance(o[0], (int, float)): return [round(o[0], n), round(o[1], n)]
        return [rd(x, n) for x in o]
    return o

def load(name): return json.load(open(f'{src}ne_{name}.geojson'))['features']

def save(name, feats):
    json.dump({'type': 'FeatureCollection', 'features': feats}, open(f'{out}{name}.geojson', 'w'), separators=(',', ':'), ensure_ascii=False)
    print(name, len(feats))

def feat(g, tol, props=None, clip=NA):
    g = make_valid(g)
    if clip is not None: g = g.intersection(clip)
    g = g.simplify(tol)
    if g.is_empty: return None
    m = mapping(g)
    if m['type'] == 'GeometryCollection': return None
    return {'type': 'Feature', 'properties': props or {}, 'geometry': {'type': m['type'], 'coordinates': rd(m['coordinates'])}}

save('land', [f for f in (feat(shape(x['geometry']), .03, clip=None) for x in load('50m_land') if shape(x['geometry']).area > .15) if f])

lakes, big = [], []
for x in load('50m_lakes'):
    g = shape(x['geometry'])
    if g.intersects(NA):
        f = feat(g, .012, {'z': 0 if g.area > .5 else 3}); big.append(g)
        if f: lakes.append(f)
for x in load('10m_lakes_north_america'):
    g = shape(x['geometry'])
    if g.area > .035 and not any(g.intersects(b) for b in big):
        f = feat(g, .01, {'z': 5})
        if f: lakes.append(f)
save('lakes', lakes)

rivers = []
for x in load('50m_rivers_lake_centerlines'):
    p = x['properties']
    if not x['geometry'] or p.get('featurecla') == 'Lake Centerline': continue
    f = feat(shape(x['geometry']), .02, {'r': p.get('scalerank', 6), 'n': p.get('name') or ''})
    if f: rivers.append(f)
save('rivers', rivers)

lines = []
for x in load('50m_admin_0_boundary_lines_land'):
    f = feat(shape(x['geometry']), .01, {'k': 0})
    if f: lines.append(f)
for x in load('50m_admin_1_states_provinces_lines'):
    if (x['properties'].get('ADM0_A3') or x['properties'].get('adm0_a3')) in ('USA', 'CAN', 'MEX'):
        f = feat(shape(x['geometry']), .01, {'k': 1})
        if f: lines.append(f)
save('borders', lines)
