"""Vnitřek irokézského dlouhého domu (kolem roku 1600). Uspořádání podle Státního muzea v New Yorku: oddíly dlouhé kolem 6 m, ulička široká kolem 3 m, uprostřed oheň společný dvěma rodinám,
   po stranách plošina asi 30 cm nad zemí na spaní i práci, nad ní police, nahoře zásoby, otvor pro kouř nad každým ohněm.   python longhouse.py nahled|celek … (viz tipi.py)"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
A, B, H, TOP = 1.52, 3.08, 2.55, 5.1                                       # okraj uličky, stěna, výška stěny, vrchol klenby
L0, L1 = -4.2, 21.
def vault(t): a = pi * min(1, max(0, t)); return V((-B * cos(a), 0, H + (TOP - H) * sin(a) ** .86))              # klenba střechy, t = 0 levá stěna, 1 pravá
FIRES = [2.3, 8.4, 14.5]; HOLE = lambda y: min(abs(y - f) for f in FIRES)
def build():
    kit.start(11)
    earth = mat('zem', 'clay', (.52, .43, .36), .95, .6, sat=.7, vary=.30); rock = mat('kamen', 'cliff', (.55, .53, .52), .85, .8, sat=.3); pole = mat('kul', 'bark', (.86, .72, .58), .85, .7, smoke=(2.4, 5.2, .55)); peel = mat('oloup', 'planks', (.62, .46, .32), .75, .35, vary=.15, smoke=(2.4, 5.2, .5)); elm = mat('jilm', 'bark', (.95, .74, .56), .95, 1, vary=.25, smoke=(2.2, 5.0, .6)); inner = mat('lyko', 'planks', (1.0, .72, .48), .85, .55, vary=.2, smoke=(2.2, 5.0, .62)); bast = mat('lykovy', None, (.40, .29, .17), .85); reed = mat('rohoz', 'mat', (.95, .80, .56), .85, .6, sat=.9); husk = mat('slupka', 'mat', (1.2, 1.04, .74), .8, .25, sat=.7); clayp = mat('hlina', 'clay', (.60, .42, .32), .85, .45, sat=.8, vary=.25); bowl = mat('misa', 'planks', (.72, .48, .3), .5, .3); skin = mat('kuze', 'skin', (1.15, .92, .68), .8, .35)
    bear = fur('medved', (.012, .009, .007), (.055, .038, .026), .38); deer = fur('jelen', (.20, .11, .06), (.44, .27, .15)); beaver = fur('bobr', (.05, .026, .014), (.19, .105, .058))
    rough = lambda x, y: .018 * N.noise(V((x * .8, y * .8, 0))) + .008 * N.noise(V((x * 3.1, y * 3.1, 4)))
    grid('zem', 60, 240, lambda u, v: V(((u - .5) * 7, L0 - 1 + v * (L1 - L0 + 2), rough((u - .5) * 7, L0 - 1 + v * (L1 - L0 + 2)))), earth, 2.2)
    # plášť z desek jilmové kůry, vnitřní stranou dovnitř, přes sebe jako tašky; nad ohni otvory
    y = L0
    k = 0
    while y < L1:
        w = 1.02
        for s in (-1, 1):
            for z0, z1 in ((-.02, 1.34), (1.22, H + .12)):
                ph = R(0, 9); q = R(0, .03)
                grid(f'stena{k}', 10, 10, lambda u, v: V((s * (B + .05 + q + .018 * sin(u * 5 + ph) + .02 * sin(v * 4 + ph) - .02 * (1 - v)), y + u * (w + .10), z0 + v * (z1 - z0))), inner, 1.3, (R(.78, 1.12),) * 3); k += 1
        n = 7
        for i in range(n):
            t0, t1 = i / n - .012, (i + 1) / n + .012; ph = R(0, 9); q = R(0, .03)
            if i == 3 and HOLE(y + w / 2) < .56: continue
            grid(f'strecha{k}', 10, 10, lambda u, v: (lambda p: V((p.x * 1.02, y + u * (w + .10), p.z + .05 + q + .02 * sin(u * 5 + ph) + .015 * sin(v * 5 + ph * 2))))(vault(t0 + (t1 - t0) * v)), inner, 1.3, (R(.74, 1.10),) * 3); k += 1
        y += w
    # konce domu
    for yy, d in ((L1, 0), (L0, 1)):
        for i in range(7):
            x = -3.3 + i * .95
            if d and abs(x + .47) < .3: continue
            grid(f'celo{k}', 6, 10, lambda u, v: V((x + u * 1.02, yy + R(0, .01) + .03 * (i % 2), -.02 + v * 5.4)), inner, 1.3, (R(.75, 1.05),) * 3); k += 1
    # žebra klenby a podélné latě
    y = L0 + .2; j = 0
    while y < L1:
        for s in (-1, 1): rod(f'sloupek{j}{s}', bend((s * (B - .02), y, -.1), (s * (B - .02), y, H + .1), .006, 8), .045, .038, pole, 9, R(.8, 1.05), .5)
        rod(f'zebro{j}', [vault(t) * 1 + V((0, y + .03 * sin(t * 7 + j), 0)) for t in np.linspace(.0, 1, 34)], .036, .036, pole, 9, R(.8, 1.05), .5); y += 1.02; j += 1
    for t in (.03, .13, .23, .33, .41, .59, .67, .77, .87, .97): rod(f'lat{t}', bend(vault(t) * .985 + V((0, L0, 0)), vault(t) * .985 + V((0, L1, 0)), .0025, 60), .026, .024, peel, 8, R(.8, 1.05), .6)
    for s in (-1, 1):
        for z in (.72, 1.42, 2.1): rod(f'latst{s}{z}', bend((s * (B - .07), L0, z), (s * (B - .07), L1, z), .0025, 60), .024, .022, peel, 8, R(.8, 1), .6)
    # nosné sloupy uličky s vidlicí, podélné a příčné trámy
    ys = [f + d for f in FIRES for d in (-3.05, 0.)] + [FIRES[-1] + 3.05]; ys = sorted(set(round(v, 3) for v in ys))
    for i, yy in enumerate([v for v in ys]):
        for s in (-1, 1):
            x = s * A; rod(f'sloup{i}{s}', bend((x, yy, -.1), (x + s * .02, yy, 3.34), .008, 14), .088, .072, pole, 14, R(.85, 1.05), .55, knots=.05)
            for q in (-1, 1): rod(f'vidlice{i}{s}{q}', bend((x, yy, 3.12), (x, yy + q * .13, 3.52), .01, 5), .052, .036, pole, 9, .95, .5)
            cord(f'vaz{i}{s}', [V((x + .085 * cos(a), yy + .085 * sin(a), 3.30 + .012 * a)) for a in np.linspace(0, 5 * TAU, 60)], .008, bast)
        rod(f'pricny{i}', bend((-A - .35, yy, 3.52), (A + .35, yy, 3.52), .006, 12), .058, .052, pole, 11, R(.85, 1.05), .55)
    for s in (-1, 1): rod(f'podelny{s}', bend((s * A, L0, 3.42), (s * A, L1, 3.42), .0018, 60), .062, .058, pole, 11, .95, .55)
    # plošiny a police po obou stranách; mezi rodinami přepážka z kůry a zásobní komora
    for s in (-1, 1):
        for i, f in enumerate(FIRES):
            a, b = f - 2.35, f + 2.35
            for x in (A + .10, B - .16): rod(f'hrana{s}{i}{x}', bend((s * x, a, .30), (s * x, b, .30), .004, 12), .042, .040, pole, 10, .95, .5)
            for q in np.linspace(a + .15, b - .15, 6): rod(f'nozka{s}{i}{q}', [(s * (A + .10), q, -.02), (s * (A + .10), q, .30)], .036, .034, pole, 9, .9, .4)
            n = 6
            for m in range(n): ph = R(0, 9); y0 = a + (b - a) * m / n; grid(f'plos{s}{i}{m}', 8, 12, lambda u, v: V((s * (A + .04 + v * (B - A - .10)), y0 + u * ((b - a) / n + .05), .345 + .008 * sin(u * 6 + ph) + .008 * sin(v * 5 + ph) + .006 * (m % 2))), elm if m % 3 else inner, 1.0, (R(.75, 1.0),) * 3)
            grid(f'roh{s}{i}', 60, 40, lambda u, v: V((s * (A + .10 + v * 1.30), a + .25 + u * 3.6, .372 + .010 * N.noise(V((u * 5, v * 3, i))) + .012 * smooth(.02, 0, v))), reed, .55, (R(.85, 1.05),) * 3)
            # police nad hlavou s nádobami z kůry
            for x in (A + .10, B - .16): rod(f'polh{s}{i}{x}', bend((s * x, a, 2.02), (s * x, b, 2.02), .004, 12), .040, .038, pole, 10, .95, .5)
            for m in range(n): ph = R(0, 9); y0 = a + (b - a) * m / n; grid(f'pol{s}{i}{m}', 8, 10, lambda u, v: V((s * (A + .02 + v * (B - A - .08)), y0 + u * ((b - a) / n + .05), 2.065 + .008 * sin(u * 6 + ph) + .008 * sin(v * 5 + ph))), inner, 1.0, (R(.75, 1.05),) * 3)
            # přepážka
            for yy in (a - .06, b + .06):
                for m in range(2): ph = R(0, 9); grid(f'prep{s}{i}{yy}{m}', 8, 12, lambda u, v: V((s * (A + .05 + (m * .5 + u * .54) * (B - A)), yy + .02 * m + .012 * sin(v * 5 + ph), v * 2.05)), inner, 1.2, (R(.75, 1.05),) * 3)
    # kožešiny na spaní
    def flat(X, Y): return .385
    for i, (s, yy, t, w, l, h, n, q, c) in enumerate([(-1, 2.55, .05, 1.15, 1.75, bear, 210000, .05, 0), (1, 2.05, -.06, 1.15, 1.7, bear, 210000, .05, 0), (-1, .95, .1, 1.0, 1.3, deer, 130000, .022, 0), (1, 3.75, .04, 1.05, 1.35, beaver, 170000, .026, 0), (1, .55, -.1, 1.0, 1.2, deer, 120000, .022, 0), (-1, 8.6, 0, 1.1, 1.8, bear, 60000, .06, 0), (1, 8.2, 0, 1.1, 1.8, deer, 50000, .03, 0)]):
        robe(f'koz{i}', s * (A + .80), yy, t, w, l, .0, skin, h, n, q, flat, 1.0, .0009 if i < 5 else .002)
    # kukuřice spletená do copů, sušené svazky a rohože srolované pod stropem
    ears = [corn(f'klas{k}', mat(f'zrno{k}', None, c, .42, spec=.45, vary=.12), husk) for k, c in enumerate([(.80, .56, .20), (.78, .60, .30), (.62, .24, .10), (.84, .74, .52)])]
    k = 0
    for s in (-1, 1):
        rod(f'bidlo{s}', bend((s * .92, L0, 3.62), (s * .92, L1, 3.62), .002, 50), .032, .030, peel, 9, .95, .5)
        for yy in np.arange(-2.6, 17, .42):
            if HOLE(yy) < .95: continue
            if R(0, 1) < .82: braid(f'cop{k}', (s * .92 + R(-.03, .03), yy + R(-.08, .08), 3.60), int(R(14, 25)) if yy < 10 else 12, ears, husk); k += 1
    for s in (-1, 1):
        for yy in np.arange(.4, 5.4, .30):
            if R(0, 1) < .6: braid(f'copek{k}', (s * (A + .02), yy, 3.36), int(R(8, 13)), ears, husk); k += 1
    # nádoby z kůry a koše na policích i na plošinách
    def tub(name, at, r, h, tn=1.): lathe(name, [(0, .01), (r * .97, 0), (r, h * .5), (r * 1.01, h), (r * .97, h), (r * .95, h * .5), (0, .03)], elm, at, 40, .02, .7, (tn,) * 3); [cord(f'{name}o{q}', [V((at[0] + r * 1.015 * cos(a), at[1] + r * 1.015 * sin(a), at[2] + h * q)) for a in np.linspace(0, TAU, 40)], .010, bast) for q in (.06, .95)]
    for i, (s, x, yy, z, r, h) in enumerate([(-1, 2.35, 4.35, .36, .26, .62), (-1, 2.62, 3.75, .36, .20, .44), (1, 2.45, -.05, .36, .26, .58), (-1, 2.3, .4, 2.07, .20, .34), (-1, 2.4, 1.1, 2.07, .16, .28), (1, 2.35, 2.9, 2.07, .22, .36), (1, 2.3, 4.1, 2.07, .18, .30), (-1, 2.3, 3.4, 2.07, .21, .32), (1, 2.4, 7.0, 2.07, .22, .36), (-1, 2.4, 7.5, 2.07, .22, .36), (-1, 2.4, 9.6, .36, .26, .6)]): tub(f'sud{i}', (s * x, yy, z), r, h, R(.8, 1.05))
    for i, (x, yy, z, r, h) in enumerate([(2.2, 1.2, 2.07, .17, .22), (-2.2, 2.2, 2.07, .17, .20), (2.0, 4.5, .375, .19, .24), (-1.85, -.1, .375, .18, .22)]): basket(f'kos{i}', (x, yy, z), r, h, reed, .55, 18, (1.0, .84, .62))
    # hmoždíř z kmene s paličkou na kukuřici
    lathe('hmozdir', [(0, 0), (.19, 0), (.185, .16), (.165, .30), (.185, .50), (.175, .52), (.13, .50), (.08, .34), (0, .30)], bowl, (1.02, 3.72, .0), 44, .015, .5, (.85,) * 3); rod('palicka', [(1.02, 3.72, .36), (1.10, 3.80, .82), (1.14, 3.84, 1.02), (1.18, 3.88, 1.22), (1.30, 4.0, 1.72)], .042, .042, bowl, 12, .9, .5, knots=.16)
    # ohně uprostřed uličky
    for i, f in enumerate(FIRES):
        if i == 0: kit.hearth((0, f, .0), .40, rock, 9, mat('poleno', 'bark', (.55, .5, .46), .9, .9), .04, 11, 74)
        else: kit.hearth((0, f, .0), .36, rock, 7, None, .04, 9, 74)
    # hliněný hrnec na třech kamenech u ohně, mísy a naběračka
    for a in (.4, 2.5, 4.6): stone(f'trojnoz{a:.1f}', (.52 + .13 * cos(a), 1.72 + .13 * sin(a), .05), .075, rock, .9)
    pot('hrnec', (.52, 1.72, .10), .165, clayp, (.62, .50, .44)); pot('hrnec2', (-1.18, 3.35, .0), .15, clayp, (.9, .8, .72))
    for i, (x, yy, r, z) in enumerate([(-.72, 1.36, .15, .01), (-1.02, 1.62, .11, .01), (2.0, 1.62, .13, .385)]): lathe(f'misa{i}', [(0, 0), (r * .5, .005), (r * .92, r * .42), (r, r * .62), (r * .93, r * .60), (r * .78, r * .36), (0, r * .12)], bowl, (x, yy, z), 40, .02, .4, (R(.85, 1.1),) * 3)
    rod('naber', [(-.60, 1.30, .11), (-.50, 1.20, .13), (-.38, 1.10, .17)], .010, .008, bowl, 8, .9, .3); kit.logs('drevo', (-1.05, 4.55, 0), .06, 6, .85, pole); kit.logs('drevo2', (1.06, .15, 0), -.05, 5, .8, pole)
    outside('turf', (.52, .60, .36), at=0., start=26., hill=(.20, .28, .14)); sky((128, 62), 1.25, 1.5)
EYE = (.16, -.35, 1.42); META = {'fire': (0, 2.3, .06), 'size': .56, 'hole': (0, 2.3, 5.1), 'more': [(0, 8.4, .06), (0, 14.5, .06)]}
if __name__ == '__main__':
    build(); a = sys.argv
    if a[1] == 'nahled': preview(a[2], EYE, tuple(float(v) for v in a[5].split(',')) if len(a) > 5 else (0, 3.4, 1.5), tuple(int(v) for v in a[3].split('x')), int(a[4]), 84)
    else: shoot(a[2], EYE, int(a[3]), int(a[4]), meta=META)
