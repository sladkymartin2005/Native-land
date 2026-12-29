"""Seznam souborů pro použití bez internetu (data/offline.json): cesta, otisk a velikost. Podle otisku se po vydání nové verze stáhne jen to, co se změnilo.
   Spouští se při KAŽDÉM vydání, nejlépe přes scripts/release.py, který zároveň zvýší číslo verze.
   app = mapa (bez nejpodrobnějších dlaždic, vody zblízka a krajiny pro let orla, ty by zabraly přes 150 MB), profily, příběhy, fotografie a program; camps = co navíc potřebuje která osada (scripts/offline/camps.json, vnitřky obydlí, zvuky)."""
import os, json, hashlib, re
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); J = lambda p: json.load(open(os.path.join(R, p), encoding='utf-8'))
def main():
    prints()
    files, index = [], {}
    def add(p):
        if p not in index:
            d = open(os.path.join(R, p), 'rb').read(); index[p] = len(files); files.append([p, hashlib.sha256(d).hexdigest()[:16], len(d)])
        return index[p]
    app = ['index.html', 'version.json', 'manifest.webmanifest']
    for top in ('js', 'css', 'vendor', 'data', 'media'):
        for d, _, fs in os.walk(os.path.join(R, top)):
            for f in fs:
                p = os.path.relpath(os.path.join(d, f), R).replace(os.sep, '/')
                if f.startswith('.') or p == 'data/offline.json' or p.startswith(('media/camera/', 'media/sounds/', 'data/lines/', 'data/tiles/8/', 'data/water/', 'data/fly/', 'media/fly/')) and p not in ('data/water/names.json', 'media/fly/let.webp') or re.search(r'\.(map|md|txt)$', f): continue
                app.append(p)
    out = {'v': str(J('version.json')['v']), 'tiles': J('data/tiles/index.json')['v'], 'app': sorted(add(p) for p in sorted(app))}
    need, scenes = J('scripts/offline/camps.json'), J('data/scenes.json')['camps']; inner = J('data/inside.json') if os.path.exists(os.path.join(R, 'data/inside.json')) else {}; snd = J('data/sounds.json') if os.path.exists(os.path.join(R, 'data/sounds.json')) else None; camps = {}
    for k, c in scenes.items():
        l = ['media/camera/' + n for n in need[k]] + [f'data/lines/{k}.json']
        if c.get('inside') in inner: fire = 'fire' in inner[c['inside']]; l += [f"media/camera/in-{c['inside']}{s}.webp" for s in ('', '-day', '-fire') + (('-front',) if fire else ())] + (['media/camera/flame.webp', 'media/camera/flame.json', 'media/camera/smoke.webp'] if fire else [])   # iglú svítí jen lampou
        if snd: l += [f'media/sounds/{n}.mp3' for n in sounds(snd, c)]
        miss = [p for p in l if not os.path.exists(os.path.join(R, p))]
        if miss: print('CHYBÍ', k, miss)
        camps[k] = sorted({add(p) for p in l if p not in miss})
    light = {files[i][0]: i for i in range(len(files))}; out['light'] = {light[p]: add('media/camera/m/' + p[13:]) for p in list(light) if p.startswith('media/camera/') and os.path.exists(os.path.join(R, 'media/camera/m/' + p[13:]))}          # telefon: menší podklady
    out['camps'] = camps; out['files'] = files; json.dump(out, open(os.path.join(R, 'data/offline.json'), 'w'), separators=(',', ':'))
    mb = lambda l: round(sum(files[i][2] for i in set(l)) / 1e6, 1); every = [i for l in camps.values() for i in l]; print('verze', out['v'], '| aplikace', len(out['app']), 'souborů', mb(out['app']), 'MB | osady dohromady', mb(every), 'MB | jedna', min(mb(l) for l in camps.values()), '–', max(mb(l) for l in camps.values()), 'MB')
def prints():
    """data/camera.json: h = otisky podkladů osad (js/stock.js je dává do adresy, aby se po nové verzi nestahovalo znovu, co se nezměnilo), first = co osada potřebuje hned po otevření; nejdřív drobné soubory, na které se čeká"""
    d = os.path.join(R, 'media/camera'); P = {os.path.relpath(os.path.join(a, f), d).replace(os.sep, '/'): hashlib.sha256(open(os.path.join(a, f), 'rb').read()).hexdigest()[:8] for a, _, fs in os.walk(d) for f in fs if not f.startswith('.')}
    F = {k: sorted(l, key=lambda n: 0 if n.endswith(('.bin', '.json')) else 1 if n[:4] in ('pan-', 'sky-') else 2) for k, l in J('scripts/offline/first.json').items()}
    json.dump({'h': dict(sorted(P.items())), 'first': F}, open(os.path.join(R, 'data/camera.json'), 'w'), separators=(',', ':'))
def sounds(s, c):
    l = s['lands'].get(c['land'], {}); o = {'fire'}; w = c.get('water'); o.add((l.get('wind') or ['wind'])[0])
    if w: o.add('stream' if w['k'] == 'river' else 'sea' if w['k'] == 'sea' else 'lap'); w['k'] == 'river' and o.add('lap')
    for t in ('dawn', 'day', 'dusk', 'night'): o |= set(l.get(t, [])); i = (l.get('insects') or {}).get(t); i and o.add(i[0])
    for e in c.get('wild') or []: o |= set(s['calls'].get(e[0], {}).get('f', []))
    return sorted(n for n in o if n in s['beds'] or n in s['songs'] or any(n in v['f'] for v in s['calls'].values()))
if __name__ == '__main__': main()
