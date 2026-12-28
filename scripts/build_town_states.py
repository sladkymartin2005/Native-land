"""Ke každému městu v data/towns doplní zkratku státu nebo provincie (šestý údaj), aby se v hledání daly rozlišit stejnojmenné obce a fungovalo i „Phoenix AZ“.
Spustit po scripts/build_places.py:   python3 scripts/build_town_states.py cities500.json   (GeoNames, například z balíčku geonamescache na PyPI)
Bere se úřední zařazení z GeoNames, nic se neodhaduje podle polohy; město bez shody zůstane bez státu. Názvy států jsou z data/trips.json, chybějící doplňuje seznam níže."""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = R + '/data/towns/'
CA = dict(zip('01 02 03 04 05 07 08 09 10 11 12 13 14'.split(), 'AB BC MB NB NL NS ON PE QC SK YT NT NU'.split()))
MX = dict(zip([f'{i:02d}' for i in range(1, 33)], 'AGU BCN BCS CAM CHP CHH COA COL CMX DUR GUA GRO HID JAL MEX MIC MOR NAY NLE OAX PUE QUE ROO SLP SIN SON TAB TAM TLA VER YUC ZAC'.split()))
at = {}
for v in json.load(open(sys.argv[1], encoding='utf-8')).values():
    c = {'US': lambda a: a, 'CA': CA.get, 'MX': MX.get}.get(v['countrycode'])
    if c and c(v['admin1code']): at.setdefault((v['name'], round(v['longitude'], 2), round(v['latitude'], 2)), c(v['admin1code']))
names = {k.split('-')[1]: n[:2] for k, n in json.load(open(R + '/data/trips.json', encoding='utf-8'))['states'].items()}
names |= {k: v.split('/') if '/' in v else [v, v] for k, v in dict(AGU='Aguascalientes', AR='Arkansas', BCN='Dolní Kalifornie/Baja California', CMX='Ciudad de México/Mexico City', COA='Coahuila', COL='Colima', DE='Delaware', DUR='Durango',
    GRO='Guerrero', GUA='Guanajuato', HI='Havaj/Hawaii', JAL='Jalisco', KY='Kentucky', MD='Maryland', MI='Michigan', MO='Missouri', NAY='Nayarit', NB='Nový Brunšvik/New Brunswick', NE='Nebraska', NH='New Hampshire', NJ='New Jersey',
    NLE='Nuevo León', PE='Ostrov prince Edwarda/Prince Edward Island', QUE='Querétaro', RI='Rhode Island', SC='Jižní Karolína/South Carolina', SIN='Sinaloa', TAM='Tamaulipas', TLA='Tlaxcala', TN='Tennessee', VT='Vermont',
    WV='Západní Virginie/West Virginia', YT='Yukon', ZAC='Zacatecas').items()}; used, miss, n = set(), [], 0
def code(r):
    for dx in (0, .01, -.01):
        for dy in (0, .01, -.01):
            c = at.get((r[0], round(round(r[1], 2) + dx, 2), round(round(r[2], 2) + dy, 2)))
            if c: return c
for f in sorted(os.listdir(D)):
    j = json.load(open(D + f, encoding='utf-8')); rows = j['c'] if f == 'base.json' else j
    for r in rows:
        c = code(r); n += 1; del r[5:]
        if c: r.append(c); used.add(c)
        else: miss.append(r[0])
    json.dump(j, open(D + f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
b = json.load(open(D + 'base.json', encoding='utf-8')); b['s'] = {c: names[c] for c in sorted(used) if c in names}; json.dump(b, open(D + 'base.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('měst', n, 'bez státu', len(miss), miss[:8], 'bez názvu', sorted(used - set(names)), os.path.getsize(D + 'base.json') // 1000, 'kB')
