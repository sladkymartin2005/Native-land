"""Zvuky přírody do osad: python scripts/build_sounds.py <složka s nahrávkami NPS>   (numpy, ffmpeg)
   Volání zvířat a voda jsou z nahrávek americké Správy národních parků (NPS, volné dílo, https://www.nps.gov/subjects/sound/gallery.htm),
   vítr, oheň a tropický hmyz jsou vypočítané. Výsledek: media/camera/a-<název>.mp3 (mono). Smyčky mají periodu P a přesah: přehrávají se od .25 do .25 + P."""
import subprocess, sys, os, json, numpy as np
SRC, OUT, SR = sys.argv[1], os.path.join(os.path.dirname(__file__), '../media/camera/'), 32000
r = np.random.default_rng(11)
def read(n): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(SRC, n + '.mp3'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype('float64')
def band(a, lo, hi, soft=.25):                     # propust ve frekvenci s měkkými kraji
    F = np.fft.rfft(a); f = np.fft.rfftfreq(len(a), 1 / SR); x = np.log2(np.maximum(f, 1))
    g = 1 / (1 + np.exp(-(x - np.log2(lo)) / soft * 4)) / (1 + np.exp((x - np.log2(hi)) / soft * 4)); return np.fft.irfft(F * g, len(a))
def clean(a, k=1.6):                               # potlačí stálý šum pozadí
    n, h = 1024, 256; w = np.hanning(n); a = np.pad(a, n); T = range(0, len(a) - n, h); S = np.array([np.fft.rfft(a[i:i + n] * w) for i in T]); m = np.abs(S)
    g = np.clip(1 - k * np.percentile(m, 25, 0) / np.maximum(m, 1e-9), .05, 1); g = (np.roll(g, 1, 0) + g + np.roll(g, -1, 0)) / 3; o = np.zeros(len(a))
    for i, s in zip(T, S * g): o[i:i + n] += np.fft.irfft(s, n) * w
    return o[n:-n] / 1.5
def calm(a):                                       # z hukotu moře odstraní tóny (racek v pozadí by se ve smyčce opakoval)
    n, h = 2048, 512; w = np.hanning(n); a = np.pad(a, n); T = range(0, len(a) - n, h); o = np.zeros(len(a))
    for i in T:
        S = np.fft.rfft(a[i:i + n] * w); m = np.abs(S); q = np.array([np.median(m[max(0, j - 24):j + 25]) for j in range(len(m))]) * 1.35; o[i:i + n] += np.fft.irfft(S * np.minimum(1, q / np.maximum(m, 1e-9)), n) * w
    return o[n:-n] / 1.5
def save(n, a, rate=64):
    a = np.clip(a, -1, 1); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', f'{rate}k', OUT + f'a-{n}.mp3'], input=a.astype('<f4').tobytes(), check=True)
    print(n, round(len(a) / SR, 1), 's', os.path.getsize(OUT + f'a-{n}.mp3') // 1000, 'kB')
def level(a, rms, peak=.85): a = a * rms / np.sqrt(np.mean(a ** 2)); return a * min(1, peak / np.abs(a).max())
def loop(n, a, P, rms, rate=64):                   # a má délku P (vzorek se už sám uzavírá do kruhu)
    a = level(a, rms); save(n, np.concatenate([a[-int(.25 * SR):], a, a[:int(.5 * SR)]]), rate)
def grains(src, P, size, every, wander=.06):       # z krátké nahrávky dlouhá smyčka bez poznatelného opakování
    N = int(P * SR); o, g = np.zeros(N), np.zeros(N)
    for t in np.arange(0, P, every):
        L = int(size * r.uniform(.8, 1.2) * SR); k = r.uniform(1 - wander, 1 + wander); at = r.uniform(0, len(src) - L * k - 2); s = np.interp(at + np.arange(L) * k, np.arange(len(src)), src); w = np.sin(np.linspace(0, np.pi, L)); ix = (int(t * SR) + np.arange(L)) % N; o[ix] += s * w; g[ix] += w * w
    return o / np.sqrt(np.maximum(g, .05))
def ring(P, lo, hi, tilt=0):                       # šum, který se po P sekundách plynule opakuje
    N = int(P * SR); f = np.fft.rfftfreq(N, 1 / SR); F = np.exp(1j * r.uniform(0, 6.283, len(f))) * ((f > lo) & (f < hi)) * np.maximum(f, lo) ** tilt; F[0] = 0; a = np.fft.irfft(F, N); return a / a.std()

# ---------- smyčky ----------
P = 22; t = np.arange(P * SR) / SR; slow = lambda lo, hi: ring(P, lo, hi)
g1, g2 = 1 / (1 + np.exp(-1.3 * slow(.04, .32))), 1 / (1 + np.exp(-1.4 * slow(.05, .6)))
loop('wind', ring(P, 60, 420, -.75) * (.25 + g1) + .34 * ring(P, 420, 1500, -1.1) * (.08 + g1 * g2) + .10 * ring(P, 1500, 6500, -.6) * (.1 + g2 * g1), P, .085, 48)
loop('stream', grains(band(read('StreamMUWO'), 170, 12000), P, 1.5, .45), P, .10)
sea = read('OceanOlympicNP'); sea = calm(band(sea[int(.4 * SR):int(6.1 * SR)], 90, 9500)); swell = sum((np.maximum(0, np.sin(np.pi * ((t - c) % P) / w)) ** 1.7) * (((t - c) % P) < w) * h for c, w, h in [(0, 7.4, 1), (5.2, 6.4, .7), (10.3, 7.8, .95), (16.1, 7, .8)])
loop('waves', grains(sea, P, 1.8, .5) * (.32 + swell) + .25 * ring(P, 2500, 9000, -.5) * swell ** 2.4 * .12, P, .10)
loop('lake', band(grains(sea, P, 1.1, .35, .1), 220, 5200) * (.25 + 1 / (1 + np.exp(-2.6 * slow(.25, 1.1)))), P, .05, 48)
cr = clean(band(read('Cricket')[int(3 * SR):int(27 * SR)], 3600, 5400, .12), 1.1); loop('cricket', grains(cr, P, 5, 1.8, .01), P, .032, 48)
fr = read('GreenTreeFrogEvergladesNP')[int(.1 * SR):int(9.8 * SR)]; loop('treefrog', band(grains(fr, P, 4, 1.6, .03), 500, 7500), P, .05)
hop = np.zeros(P * SR)
for c, w, f, a in [(.6, 1.9, 6900, 1), (4.4, 2.3, 7600, .6), (8.5, 1.6, 6900, .9), (11.4, 2.6, 7300, .5), (15.2, 2, 6700, 1), (18.6, 2.2, 7500, .55)]:
    q = (t - c) / w; hop += a * np.clip(np.minimum(q * 5, (1 - q) * 5), 0, 1) ** 2 * (1 / (1 + np.exp(-9 * (np.sin(2 * np.pi * 23 * t) + .1)))) * band(r.normal(size=len(t)), f * .86, f * 1.16, .08)
loop('hopper', hop, P, .016, 48)
ins = sum(a * np.sin(2 * np.pi * f * t + 2.2 * np.sin(2 * np.pi * v * t)) * (.5 + .5 * np.sin(2 * np.pi * m * t)) ** 2 * (.55 + .45 * np.sin(2 * np.pi * k / P * t + f)) for f, v, m, k, a in [(4810, 7, 31, 2, 1), (5630, 5, 47, 3, .7), (6480, 9, 62, 1, .5), (3900, 3, 12, 4, .45)])
loop('insects', ins + 2.6 * band(ring(P, 3500, 9000), 4200, 8000, .1) * (.6 + .4 * np.sin(2 * np.pi * 26 * t)), P, .022, 48)
fire = .5 * ring(P, 50, 320, -.7) * (.7 + .3 * slow(.5, 3)) + .05 * ring(P, 900, 6000, -.6)
for _ in range(260): i = r.integers(0, len(fire)); L = int(SR * r.uniform(.002, .016)); fire[(i + np.arange(L)) % len(fire)] += r.normal(size=L) * np.exp(-np.linspace(0, 6, L)) * r.pareto(1.8) * .9
loop('fire', np.tanh(fire * .5), P, .06, 48)

# ---------- volání: (nahrávka, od, do, propust, kolik potlačit šum) ----------
CALLS = dict(robin=('AmericanRobinYELL', 0, 3.4, 1200, 7500, 1.4), thrush=('HermitThrushYOSE', .8, 6.4, 1500, 9000, 1.6), flicker=('NorthernFlickerYOSE', 0, 4.2, 900, 9000, 1.0), raven=('CommonRavenGRTE', .1, 5.2, 260, 4500, 1.6),
 eagle=('BaldEagleYELL', 0, 2.4, 900, 8500, 1.8), osprey=('OspreyGRTE', 0, 3.5, 1500, 9500, 1.6), goose=('CanadaGoose', 0, 3.2, 200, 7500, 1.2), crane=('SandhillCranesDENA', 0, 6.2, 300, 5000, 1.0), ptarmigan=('PtarmaginDENA', .3, 7, 300, 8000, 1.4),
 poorwill=('CommonPoorwillGRBA', .8, 6.2, 600, 5000, 1.8), killdeer=('KILLDEER1', 0, 3.45, 900, 11000, 1.4), anhinga=('AnhingaEVER', 0, 2.2, 250, 3400, 1.3), pigfrog=('PigFrogEvergladesNP', .5, 1.6, 120, 4000, 1.2), coyote=('CoyotesMOJA', 0, 9.8, 350, 2600, 1.2),
 wolf=('WolfDENA', 0, 8.2, 180, 3200, 1.6), bison=('BisonYELL', .8, 6.1, 70, 3000, 1.3), elk=('ElkBuglingGRSA', .6, 4.2, 500, 7000, 1.6), nutcracker=('ClarksNutcrackerYOSE', 0, 2.8, 900, 8000, 1.0), jay=('StellerJay2', 0, 3.9, 900, 7500, 1.0), sparrow=('SparrowGRTE', 0, 3, 1500, 11000, 1.6),
 warbler=('YellowRumpedWarblerGRTE', 0, 1.9, 1700, 6500, 1.2), nuthatch=('RedbreastedNuthatchYOSE', .5, 3.8, 1500, 5200, 1.4), gull=('WesternGull', 0, 6, 700, 7000, 1.5))
for n, (f, a, b, lo, hi, k) in CALLS.items():
    s = clean(band(read(f), lo, hi), k)[int(a * SR):int(b * SR)]; e = np.minimum(1, np.minimum(np.arange(len(s)) / (.04 * SR), (len(s) - np.arange(len(s))) / (.35 * SR))); s = s * e / np.abs(s).max() * .6
    tail = np.zeros(len(s) + int(1.2 * SR)); tail[:len(s)] = s                                   # slabý dozvuk otevřené krajiny
    L = int(1.1 * SR); imp = r.normal(size=L) * np.exp(-np.linspace(0, 6.5, L)) * np.minimum(1, np.arange(L) / (.03 * SR)); M = len(tail) + L; wet = np.fft.irfft(np.fft.rfft(s, M) * np.fft.rfft(imp, M), M)[:len(tail)]
    save(n, tail + band(wet, lo, min(hi, 4000)) / np.abs(wet).max() * .11, 48)
