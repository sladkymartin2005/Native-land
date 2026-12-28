"""Zvuky osad: ze skutečných nahrávek vystřihne klidné úseky, uhladí je a uloží do media/sounds a data/sounds.json.
   Nic se nevytváří uměle. Dřívější zvuky (syntetický vítr, praskání a vlny) připomínaly výbuchy, proto tady platí:
     - pryč jde hluboké dunění (horní propust), prudké nárazy se ztiší (hlídač špiček), nic nezačíná ani nekončí naráz,
     - smyčka se překrývá sama se sebou, takže není slyšet konec,
     - všechny nahrávky mají podobnou hlasitost.
   python3 build_sounds.py <složka se staženými nahrávkami a meta.json> [jméno …]      potřebuje numpy, scipy a ffmpeg
   Která nahrávka je která, kdo ji pořídil a pod jakou licencí, je v data/sounds.json (credits) a v aplikaci v „O datech a zdrojích“."""
import sys, os, json, subprocess, numpy as np
from scipy import signal, ndimage
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); OUT = os.path.join(ROOT, 'media/sounds'); SR = 44100; PAD = .12
def read(path, ch=2):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True).stdout; return np.frombuffer(raw, np.float32).reshape(-1, ch).astype(np.float64)
def band(x, lo, hi=None):
    x = signal.sosfiltfilt(signal.butter(4, lo, 'highpass', fs=SR, output='sos'), x, axis=0)
    return signal.sosfiltfilt(signal.butter(4, hi, 'lowpass', fs=SR, output='sos'), x, axis=0) if hi else x
def env(x, ms): n = max(1, int(SR * ms / 1000)); p = (x ** 2).mean(1); return np.sqrt(np.maximum(signal.fftconvolve(p, np.hanning(n) / np.hanning(n).sum(), 'same'), 1e-12))
def quiet(x, k):
    """hlídač špiček: co krátce vyčnívá víc než k-krát nad okolí, se plynule ztiší"""
    fast, slow = env(x, 12), env(x, 900); g = np.minimum(1, k * slow / fast); n = int(SR * .03); g = signal.fftconvolve(np.pad(g, n, mode='edge'), np.hanning(n) / np.hanning(n).sum(), 'same')[n:-n]; return x * g[:, None]
def level(x, db): return x * 10 ** (db / 20) / np.sqrt((x ** 2).mean())
def limit(x, peak=.7): a = np.abs(x).max(); return x if a < peak else np.tanh(x / peak * 1.0) * peak
def cap(x, peak):
    """strop špiček s předstihem: praskání ohně a kapky zůstanou slyšet, ale žádné neudeří jako rána"""
    a = np.abs(x).max(1); n = int(SR * .006); a = ndimage.maximum_filter1d(a, 2 * n + 1); g = np.minimum(1, peak / np.maximum(a, 1e-9)) ** .9; k = np.hanning(2 * n + 1); g = signal.fftconvolve(np.pad(g, n, mode='edge'), k / k.sum(), 'same')[n:-n]; return x * g[:, None]
def save(x, name, rate):
    os.makedirs(OUT, exist_ok=True); p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(x.shape[1]), '-ar', str(SR), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', rate, os.path.join(OUT, name + '.mp3')], input=x.astype(np.float32).tobytes(), check=True); return os.path.getsize(os.path.join(OUT, name + '.mp3'))
def calmest(x, d):
    """nejklidnější úsek dané délky: nejmenší kolísání hlasitosti a nejmenší špičky"""
    e = env(x, 60)[::SR // 50]; n = int(d * 50); best, at = 1e9, 0
    for i in range(10, max(11, len(e) - n - 10), 10): w = e[i:i + n]; s = np.log(w).std() + .5 * np.log(w.max() / np.median(w)); best, at = (s, i) if s < best else (best, at)
    return at / 50
def loop(x, a, d, cross):
    """d sekund smyčky; konec se prolíná se začátkem a kolem je rezerva, aby přehrávač mohl navázat přesně"""
    n, c, i = int(d * SR), int(cross * SR), int(a * SR); y = x[i:i + n + c].copy(); t = np.linspace(0, np.pi / 2, c)[:, None]; y[:c] = y[:c] * np.sin(t) + y[n:n + c] * np.cos(t); y = y[:n]; p = int(PAD * SR); return np.concatenate([y[-p:], y, y[:p]])

def once(x, a, b, lo, hi, db):
    """jedno zavolání: výřez s měkkým začátkem i koncem"""
    y = band(x[int(max(0, a - .3) * SR):int((b + .5) * SR)], lo, hi); i, n = int((a - max(0, a - .3)) * SR), int((b - a) * SR); y = quiet(y[i:i + n], 3); f0, f1 = int(.12 * SR), int(.45 * SR); w = np.ones(n); w[:f0] = np.sin(np.linspace(0, np.pi / 2, f0)) ** 2; w[-f1:] = np.cos(np.linspace(0, np.pi / 2, f1)) ** 2
    e = env(y, 120); loud = np.sort(e)[-max(1, len(e) // 3):].mean(); return limit(y * w[:, None] * 10 ** (db / 20) / loud, .6)

# podklady: jméno: (nahrávka, od nebo None = nejklidnější místo, délka, prolnutí, dolní a horní mez Hz, hlídač špiček, hlasitost dB)
BEDS = {
    'wind': ('wind', 17, 16, 4, 110, 8000, 2.2, -31), 'stream': ('stream', None, 24, 4, 160, 13000, 2.6, -27), 'lap': ('lake', 132, 24, 5, 180, 12000, 2.2, -32), 'sea': ('sea', 4.5, 28, 5, 240, 12000, 2.2, -30),
    'fire': ('fire', 13, 26, 4, 180, 12000, 1.9, -33), 'crickets': ('night', 9, 18, 4, 900, 14000, 2.5, -33),
}
# hlasy: jméno: (nahrávka, od, do, dolní a horní mez Hz, hlasitost dB)
VOICES = {
    'bison': ('bison', .1, 2.5, 90, 5000, -21), 'wolf': ('wolf', 3.2, 12.6, 220, 9000, -24), 'elk': ('elk', .05, 4.4, 300, 12000, -25), 'raven': ('raven', 3.7, 9.0, 300, 11000, -26), 'crow': ('crow', 2.0, 5.2, 600, 11000, -24),
    'geese': ('geese', 12.5, 21, 260, 11000, -27), 'baldeagle': ('baldeagle', 1.7, 6.6, 1500, 12000, -27), 'gull': ('gull1', 5.9, 9.2, 500, 12000, -25), 'gull2': ('gull1', 0.02, 3.2, 500, 12000, -26),
    'goldeneagle': ('goldeneagle', .5, 4.4, 1300, 12000, -32), 'cranes': ('cranes', 8.3, 13.3, 350, 11000, -25), 'swan': ('swan', 3, 9, 480, 11000, -26), 'gobbler': ('gobbler', 4.15, 5.5, 300, 11000, -25), 'owl': ('owl', .8, 4.2, 170, 900, -25), 'redtail': ('redtail', .05, 4.6, 900, 12000, -27),
    'loon': ('loon', 64.3, 71.2, 600, 9000, -25), 'loon2': ('loons', 11.9, 15.2, 420, 9000, -26), 'meadowlark': ('meadowlark', 34.8, 36.6, 1300, 13000, -28), 'meadowlark2': ('meadowlark', 24.0, 26.4, 1300, 13000, -28), 'robin': ('robin', 7.8, 13.6, 1300, 13000, -28), 'chickadee': ('chickadee', .1, 1.5, 2300, 14000, -29), 'sparrow': ('sparrow', 12.0, 15.6, 2200, 13000, -28),
    'thrush': ('thrush', 1.0, 2.7, 1600, 14000, -28), 'blackbird': ('blackbird', 9.0, 11.0, 1300, 13000, -29), 'magpie': ('magpie', 1, 5, 900, 13000, -27), 'killdeer': ('killdeer', 31, 36, 2000, 13000, -30),
    'cardinal': ('cardinal', .5, 4.0, 1300, 13000, -28), 'dove': ('dove', 2.2, 7.0, 380, 900, -30), 'tipdove': ('tipdove', 3.6, 5.5, 300, 700, -30),
}
# kdy se které zvíře ozývá, jak dlouhá je přestávka v sekundách a jak je hlasité; druhy bez nahrávky jsou v osadě potichu
CALLS = {
    'bison': (['bison'], 'dawn day dusk', [25, 70], .75), 'wolf': (['wolf'], 'dusk night', [45, 120], .8), 'elk': (['elk'], 'dawn dusk', [35, 90], .8), 'raven': (['raven'], 'dawn day dusk', [18, 50], .7), 'crow': (['crow'], 'dawn day dusk', [18, 50], .6),
    'goose': (['geese'], 'dawn day dusk', [35, 80], .6), 'geese': (['geese'], 'dawn day dusk', [30, 70], .7), 'baldeagle': (['baldeagle'], 'dawn day dusk', [30, 80], .7), 'gull': (['gull', 'gull2'], 'dawn day dusk', [16, 45], .6), 'gulls': (['gull2', 'gull'], 'dawn day dusk', [16, 45], .6), 'goldeneagle': (['goldeneagle'], 'dawn day', [40, 90], .5),
    'cranes': (['cranes'], 'dawn day dusk', [30, 70], .7), 'swan': (['swan'], 'dawn day dusk', [30, 70], .6), 'turkey': (['gobbler'], 'dawn day', [30, 80], .65), 'redtail': (['redtail'], 'dawn day', [40, 90], .6),
}
# zpěv ptáků, kteří v dané krajině žijí, i když zrovna nejsou vidět; at = jen u vody daného druhu
SONGS = {'loon': dict(g=.6, at=['lake', 'sea', 'river']), 'meadowlark': dict(g=.5), 'meadowlark2': dict(g=.5), 'loon2': dict(g=.6, at=['lake', 'sea', 'river']), 'robin': dict(g=.45), 'chickadee': dict(g=.4), 'sparrow': dict(g=.45), 'thrush': dict(g=.45), 'blackbird': dict(g=.4, at=['river', 'lake']), 'magpie': dict(g=.35), 'killdeer': dict(g=.35, at=['river', 'lake']), 'owl': dict(g=.55), 'cardinal': dict(g=.45), 'dove': dict(g=.5), 'tipdove': dict(g=.5)}
LANDS = {
    'plains': dict(wind=['wind', .55], day=['meadowlark', 'meadowlark2', 'killdeer'], dawn=['meadowlark', 'meadowlark2', 'robin', 'blackbird'], dusk=['meadowlark2'], night=['owl'], insects=dict(dusk=['crickets', .22], night=['crickets', .3])),
    'steppe': dict(wind=['wind', .55], day=['meadowlark', 'meadowlark2', 'magpie'], dawn=['meadowlark', 'meadowlark2'], dusk=['magpie'], night=['owl'], insects=dict(night=['crickets', .2])),
    'woods': dict(wind=['wind', .3], day=['chickadee', 'robin'], dawn=['robin', 'thrush'], dusk=['thrush', 'loon', 'loon2'], night=['owl', 'loon2'], insects=dict(night=['crickets', .25])),
    'boreal': dict(wind=['wind', .35], day=['sparrow', 'chickadee'], dawn=['sparrow', 'loon'], dusk=['loon', 'loon2', 'thrush'], night=['loon2', 'owl']),
    'south': dict(wind=['wind', .25], day=['cardinal', 'chickadee'], dawn=['cardinal', 'robin', 'dove'], dusk=['cardinal'], night=['owl'], insects=dict(night=['crickets', .3])),
    'swamp': dict(wind=['wind', .22], day=['cardinal', 'blackbird'], dawn=['cardinal', 'blackbird', 'dove'], dusk=['cardinal'], night=['owl'], insects=dict(dusk=['crickets', .2], night=['crickets', .32])),
    'desert': dict(wind=['wind', .4], day=['cardinal', 'dove'], dawn=['cardinal', 'dove'], dusk=['dove', 'cardinal'], night=['owl'], insects=dict(night=['crickets', .22])),
    'canyon': dict(wind=['wind', .45], day=['magpie', 'dove'], dawn=['dove', 'magpie'], dusk=['dove'], night=['owl'], insects=dict(night=['crickets', .18])),
    'basin': dict(wind=['wind', .5], day=['meadowlark', 'magpie'], dawn=['meadowlark', 'blackbird'], dusk=['meadowlark'], night=['owl'], insects=dict(night=['crickets', .2])),
    'pines': dict(wind=['wind', .45], day=['chickadee', 'robin'], dawn=['robin', 'thrush'], dusk=['thrush'], night=['owl']),
    'oaks': dict(wind=['wind', .3], day=['meadowlark', 'robin'], dawn=['meadowlark', 'robin', 'dove'], dusk=['dove'], night=['owl'], insects=dict(night=['crickets', .25])),
    'rain': dict(wind=['wind', .28], day=['robin'], dawn=['robin', 'thrush'], dusk=['thrush', 'loon'], night=['owl']),
    'tundra': dict(wind=['wind', .6], day=[], dawn=['loon', 'loon2'], dusk=['loon2'], night=[]),
    'ice': dict(wind=['wind', .65], day=[], dawn=[], dusk=[], night=[]),
    'maize': dict(wind=['wind', .25], day=['tipdove'], dawn=['tipdove'], dusk=['tipdove'], night=['owl'], insects=dict(dusk=['crickets', .2], night=['crickets', .28])),
    'agaves': dict(wind=['wind', .35], day=['tipdove', 'dove'], dawn=['tipdove', 'dove'], dusk=['tipdove'], night=['owl'], insects=dict(night=['crickets', .24])),
}
WHAT = {'wind': ('vítr', 'wind'), 'stream': ('potok', 'stream'), 'lake': ('vlny na jezeře', 'lake waves'), 'sea': ('mořský příboj', 'sea surf'), 'fire': ('táborák', 'campfire'), 'night': ('noční cvrčci', 'night crickets'), 'bison': ('bizon', 'bison'), 'wolf': ('vlk', 'wolf'), 'elk': ('wapiti', 'elk'),
    'raven': ('krkavec', 'raven'), 'crow': ('vrána americká', 'American crow'), 'geese': ('bernešky velké', 'Canada geese'), 'baldeagle': ('orel bělohlavý', 'bald eagle'), 'goldeneagle': ('orel skalní', 'golden eagle'), 'gull1': ('racek', 'gull'), 'cranes': ('jeřábi', 'sandhill cranes'), 'swan': ('labutě', 'tundra swans'), 'gobbler': ('krocan', 'turkey'), 'owl': ('výr virginský', 'great horned owl'),
    'loon': ('potáplice', 'common loon'), 'loons': ('potáplice (druhá nahrávka)', 'common loons (second recording)'), 'meadowlark': ('vlhovec západní', 'western meadowlark'), 'robin': ('drozd stěhovavý', 'American robin'), 'chickadee': ('sýkora černohlavá', 'black-capped chickadee'), 'sparrow': ('strnadec bělohrdlý', 'white-throated sparrow'), 'thrush': ('drozd poustevník', 'hermit thrush'), 'blackbird': ('vlhovec červenokřídlý', 'red-winged blackbird'),
    'magpie': ('straka americká', 'black-billed magpie'), 'killdeer': ('kulík křiklavý', 'killdeer'), 'cardinal': ('kardinál červený', 'northern cardinal'), 'dove': ('hrdlička karolinská', 'mourning dove'), 'tipdove': ('holub Leptotila verreauxi', 'white-tipped dove'), 'redtail': ('káně rudoocasá', 'red-tailed hawk')}

def main():
    src, only = sys.argv[1], sys.argv[2:]; meta = json.load(open(os.path.join(src, 'meta.json'), encoding='utf-8')); have = {f.rsplit('.', 1)[0]: os.path.join(src, f) for f in sorted(os.listdir(src)) if not f.endswith('.json')}; p = os.path.join(ROOT, 'data/sounds.json')
    old = json.load(open(p, encoding='utf-8')) if only and os.path.exists(p) else {'beds': {}}; beds, used, done = dict(old['beds']), set(), set(); total = 0
    for n, (f, a, d, c, lo, hi, k, db) in BEDS.items():
        if f not in have: print('chybí', n); beds.pop(n, None); continue
        used.add(f); done.add(n)
        if only and n not in only: continue
        x = quiet(band(read(have[f]), lo, hi), k); a = calmest(x[: SR * 420], d + c) if a is None else a; y = limit(cap(level(loop(x, a, d, c), db), 10 ** ((db + 17) / 20)), .45); b = save(y, n, '80k'); total += b; beds[n] = {'a': PAD, 'd': d}; print(n, f'od {a:.1f} s, {d} s, {b // 1000} kB, špička {np.abs(y).max():.2f}')
    for n, (f, a, b, lo, hi, db) in VOICES.items():
        if f not in have: print('chybí', n); continue
        used.add(f); done.add(n)
        if only and n not in only: continue
        y = once(read(have[f], 1), a, b, lo, hi, db); s = save(y, n, '56k'); total += s; print(n, f'{b - a:.1f} s, {s // 1000} kB, špička {np.abs(y).max():.2f}')
    calls = {k: dict(f=[x for x in f if x in done], when=w.split(), gap=g, g=v) for k, (f, w, g, v) in CALLS.items() if any(x in done for x in f)}; songs = {k: v for k, v in SONGS.items() if k in done}; lands = {}
    for k, l in LANDS.items():
        q = {t: [x for x in l[t] if x in songs] for t in ('dawn', 'day', 'dusk', 'night')}; q['wind'] = l['wind']; ins = {t: v for t, v in l.get('insects', {}).items() if v[0] in done}; lands[k] = dict(q, **({'insects': ins} if ins else {}))
    credits = [dict(n=WHAT[f], a=meta[f]['who'], t=meta[f]['title'], l=meta[f]['lic'], s=meta[f]['url']) for f in WHAT if f in used]
    json.dump(dict(beds=beds, calls=calls, songs=songs, lands=lands, credits=credits), open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    for f in os.listdir(OUT):
        if f[:-4] not in done: os.remove(os.path.join(OUT, f))
    print('celkem', sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1000, 'kB,', len(credits), 'nahrávek')
if __name__ == '__main__': main()
