"""Vnitřek zemního domu Pawneeů a Mandanů. Ověřené prvky: čtyři střední sloupy s trámy, vnější kruh sloupů, krokve pod vrstvou proutí, trávy a hlíny, ohniště uprostřed a nad ním otvor pro kouř
   (za špatného počasí ho kryli převráceným člunem z kůže), lůžka po obvodu mezi sloupy, osobní věci pod nimi, zásobní jámy. Oltáře a obřadní věci se neukazují.   python earthlodge.py nahled|celek … (viz tipi.py)"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
RO, RI, RW, HO, HI, HOLE = 4.75, 1.95, 6.1, 2.05, 3.35, .72                    # vnější kruh sloupů, střední sloupy, pata stěny, výšky, poloměr otvoru
ZT = 3.35 + (3.35 - 2.05) / (4.75 - 1.95 * 1.0) * (1.95 - .72) * .80
def roof(r): return HO + (HI - HO) * (RO - r) / (RO - RI) if r > RI else HI + (ZT - HI) * (RI - r) / (RI - HOLE)
def build():
    kit.start(33)
    earth = mat('zem', 'clay', (.56, .46, .38), .95, .55, sat=.7, vary=.28); post = mat('sloup', 'bark', (1.15, .92, .72), .85, .8, vary=.15, smoke=(2.4, 4.2, .5)); peel = mat('oloup', 'planks', (.86, .66, .47), .78, .45, vary=.18, smoke=(2.2, 4.0, .6)); grass = mat('trava', 'thatch', (1.0, .80, .52), .95, .9, vary=.2, smoke=(2.3, 4.1, .6)); wil = mat('prouti', 'mat', (.80, .58, .38), .7, .4, sat=.8, smoke=(2.3, 4.1, .55)); rock = mat('kamen', 'cliff', (.56, .54, .53), .85, .8, sat=.3); skin = mat('kuze', 'skin', (1.30, 1.06, .80), .85, .35, vary=.1); hide = mat('zavesy', 'hide', (.90, .76, .58), .85, .5, through=.06, vary=.1); raw = mat('surovice', 'skin', (1.75, 1.5, 1.08), .55, .35, vary=.10); clayp = mat('nadoba', None, (.115, .085, .07), .7, vary=.25, grain=.5); bowl = mat('misa', 'planks', (.72, .48, .3), .5, .3); bast = mat('lyko', None, (.36, .27, .17), .85); husk = mat('slupka', 'mat', (1.2, 1.04, .74), .8, .25, sat=.7); reed = mat('kosik', 'mat', (.98, .76, .50), .8, .5)
    bison = fur('bizon', (.050, .029, .017), (.27, .155, .080)); elk = fur('wapiti', (.20, .12, .07), (.46, .30, .17))
    rough = lambda x, y: .018 * N.noise(V((x * .7, y * .7, 0))) + .007 * N.noise(V((x * 3.1, y * 3.1, 4)))
    grid('zem', 200, 220, lambda u, v: V(((u - .5) * 14, -9.5 + v * 17, rough((u - .5) * 14, -9.5 + v * 17))), earth, 2.3)
    P = lambda a, r, z=0.: V((r * sin(a), r * cos(a), z)); n = 12; DOOR = pi
    # vnější kruh sloupů s vaznicemi, za ním šikmá stěna z kůlů, trávy a hlíny
    for i in range(n):
        a, b = (i + .5) / n * TAU, (i + 1.5) / n * TAU; rod(f'vnejsi{i}', bend(P(a, RO, -.1), P(a, RO, HO - .08), .006, 10), .098, .084, post, 14, R(.85, 1.05), .6, knots=.05); rod(f'vaznice{i}', bend(P(a, RO, HO) - (P(b, RO) - P(a, RO)).normalized() * .16, P(b, RO, HO + .03) + (P(b, RO) - P(a, RO)).normalized() * .16, .006, 8), .082, .076, post, 12, R(.85, 1.05), .6)
    k = 0
    for i in range(170):
        a = i / 170 * TAU
        if abs(a - DOOR) < .145: continue
        rod(f'stenak{k}', bend(P(a, RW + R(-.03, .03), -.1), P(a + R(-.006, .006), RO + .12, HO + .16), .005, 6), R(.036, .056), R(.030, .044), peel if i % 3 else post, 8, R(.7, 1.08), .5, knots=.07); k += 1
    grid('stenat', 200, 14, lambda u, v: (lambda a: P(a, RW + .16 + (RO + .30 - RW - .16) * v, -.1 + (HO + .36) * v) if abs(a - DOOR) > .14 else P(DOOR + .14 * (1 if a > DOOR else -1), RW + .16 + (RO + .30 - RW - .16) * v, -.1 + (HO + .36) * v))(u * TAU), grass, 1.3)
    # čtyři střední sloupy s vidlicí a trámy
    C = [P(pi / 4 + j * pi / 2, RI * sqrt2) for j in range(4)]
    for j, c in enumerate(C):
        rod(f'stred{j}', bend(c + V((0, 0, -.1)), c * .985 + V((0, 0, HI - .10)), .006, 16), .158, .132, post, 20, R(.9, 1.05), .8, knots=.05); d = C[(j + 1) % 4]; e = (d - c).normalized()
        rod(f'tram{j}', bend(c - e * .30 + V((0, 0, HI + (.03 if j % 2 else 0))), d + e * .30 + V((0, 0, HI + (.03 if j % 2 else 0))), .004, 12), .125, .115, post, 16, R(.88, 1.05), .7, knots=.05)
    # krokve od vaznic k otvoru, na nich proutí napříč a tráva
    m = 84
    for i in range(m):
        a = (i + .5) / m * TAU; long = i % 3 == 0; r1 = HOLE + .02 if long else RI + .35 if i % 3 == 1 else 1.25; q0 = R(.046, .062)
        pts = [P(a, r, roof(r) + .10) for r in (RO + .32, 3.9, 3.0, 2.3, 1.95, 1.5, 1.0, HOLE)]; pts = [p for p in pts if math.hypot(p.x, p.y) >= r1 - .05]
        rod(f'krokev{i}', [p + V((R(-.012, .012), R(-.012, .012), R(-.01, .01))) for p in pts], q0, q0 * .72, peel if i % 4 else post, 9, R(.72, 1.08), .5, knots=.06)
    for j, r in enumerate(np.arange(HOLE + .08, RO + .25, .092)): rod(f'prut{j}', [P(a, r + R(-.012, .012), roof(r) + .168 + R(-.006, .006)) for a in np.linspace(R(0, 1), TAU + R(0, .6), int(26 + r * 16))], .013, .012, wil, 6, R(.75, 1.15), .3)
    grid('stresni', 180, 30, lambda u, v: (lambda r: P(u * TAU, r, roof(r) + .20 + .012 * N.noise(V((r * 3, u * 40, 0)))))(HOLE + .02 + (RO + .35 - HOLE) * v), grass, 1.4)
    for j in range(5): rod(f'obruc{j}', [P(a, HOLE - .01 + .015 * (j % 2), roof(HOLE) + .12 + j * .065) for a in np.linspace(0, TAU, 50)], .035, .033, wil, 8, R(.8, 1.05), .4)
    grid('drn', 90, 4, lambda u, v: P(u * TAU, HOLE + .02 + v * .9, roof(HOLE) + .44 - .25 * v), earth, 1.2)
    # vchod: krátká krytá chodba
    for s in (-1, 1):
        for j in range(16): y = -5.25 - j * .20; rod(f'chod{s}{j}', bend((s * .82, y, -.1), (s * .80, y, 1.95), .005, 6), .055, .048, peel if j % 2 else post, 9, R(.75, 1.05), .5)
        rod(f'chodv{s}', bend((s * .80, -5.1, 1.98), (s * .80, -8.4, 1.98), .003, 10), .062, .058, post, 10, .9, .5); grid(f'chodt{s}', 14, 8, lambda u, v: V((s * .90, -5.05 - u * 3.4, -.1 + v * 2.2)), grass, 1.2)
    for j in range(20): y = -5.1 - j * .17; rod(f'chods{j}', bend((-.98, y, 2.08), (.98, y, 2.08), .004, 6), .046, .042, peel, 9, R(.75, 1.05), .5)
    grid('chodst', 14, 6, lambda u, v: V((-1. + 2 * v, -5.0 - u * 3.5, 2.17)), grass, 1.2)
    rod('zaved', bend((-.80, -5.02, 1.9), (.80, -5.02, 1.9), .003, 6), .035, .033, peel, 9, 1, .5); grid('dvere', 50, 40, lambda u, v: V((-.80 + .46 * u + .02 * sin(v * 4), -4.98 + .05 * sin(u * 19) * (.4 + .6 * v), 1.92 - v * 1.72 + .05 * sin(u * 3))), hide, uv=lambda u, v: (.2 + u * .3, .2 + v * .4))
    # lůžka mezi vnějšími sloupy: rošt na vidlicích, bizoní kůže, závěs z kůží stažený stranou
    for i, a in enumerate([(j + 1) / n * TAU for j in (0, 1, 2, 8, 9, 10)] + [0.]):
        X, Y = V((cos(a), -sin(a), 0)), V((sin(a), cos(a), 0)); near = i in (1, 2, 3, 4); c = Y * (RO + .34); L, W = 1.05, .46; Z = .42; q = lambda x, y, z: c + X * x + Y * y + V((0, 0, z))
        for s in (-1, 1):
            rod(f'lb{i}{s}', bend(q(-L, s * W, Z), q(L, s * W, Z), .004, 8), .036, .033, peel, 9, 1, .5)
            for t in (-1, 1): rod(f'ln{i}{s}{t}', bend(q(t * L * .93, s * W, -.05), q(t * L * .93, s * W, Z + .06), .006, 5), .040, .036, peel, 9, .92, .4)
        for j in range(24): x = -L * .95 + j * L * 1.9 / 23; cord(f'lr{i}{j}', [q(x, -W - .05, Z + .03), q(x + .01, 0, Z + .022), q(x, W + .05, Z + .03)], .013, wil)
        ang = -a; T = [.0, .1][i % 2]; cc = q(0, -.02, 0)
        robe(f'kuz{i}', cc.x, cc.y, ang + pi / 2 + T * .3, .98, 2.02, .0, skin, bison if i % 2 == 0 else elk, (170000 if near else 60000) if i % 2 == 0 else (130000 if near else 50000), .05 if i % 2 == 0 else .026, lambda x, y: Z + .055, .9, .0009 if near else .0018)
        e = q(-L * .72, .02, Z + .17); grid(f'pol{i}', 36, 24, lambda u, v: (lambda b, r: e + X * ((v - .5) * .30) + Y * (r * cos(b) * 1.9) + V((0, 0, r * sin(b) * .8)))(u * TAU, .115 * sin(pi * min(1, max(0, .04 + v * .92))) ** .35), skin, .6, (.9, .74, .54))
        # závěs
        rod(f'zt{i}', bend(P(a - TAU / n / 2, RO - .02, 1.86), P(a + TAU / n / 2, RO - .02, 1.86), .004, 8), .024, .022, peel, 8, 1, .4)
        for s in (-1, 1): grid(f'zav{i}{s}', 90, 36, lambda u, v: P(a + s * (TAU / n / 2 - .03 - u * (.115 - .03 * sin(pi * v))), RO - .03, 1.86 - v * 1.62 + .03 * sin(u * 5)) + Y * (.050 * sin(u * 26 + v * 1.2) * (.5 + .5 * v)), hide, uv=lambda u, v: (.1 + i * .13 % .5 + u * .22, .1 + v * .36))
        for j in range(3): p = q(-.6 + j * .62, -.18, .02); w, h = R(.36, .46), R(.20, .26); t = -a + R(-.1, .1); grid(f'pod{i}{j}', 40, 12, lambda u, v: (lambda b: p + V(((abs(cos(b)) ** .3 * (1 if cos(b) > 0 else -1) * w / 2) * cos(t) - (abs(sin(b)) ** .5 * (1 if sin(b) > 0 else -1) * .09 * sin(pi * min(1, .1 + v * .85)) ** .5) * sin(t), (abs(cos(b)) ** .3 * (1 if cos(b) > 0 else -1) * w / 2) * sin(t) + (abs(sin(b)) ** .5 * (1 if sin(b) > 0 else -1) * .09 * sin(pi * min(1, .1 + v * .85)) ** .5) * cos(t), v * h)))(u * TAU), raw, 1.0, (R(.8, 1.05),) * 3)
    # ohniště v mělké jámě, kotlík na háku z příčky
    kit.hearth((0, 0, -.02), .52, rock, 10, mat('poleno', 'bark', (.55, .5, .46), .9, .9), .06, 15, 190)
    iron = mat('kov', 'slab', (.28, .25, .23), .45, .25, sat=.3, spec=.6); T = [(.95, .10), (-.80, .62), (-.32, -.92)]; top = V((0, 0, 1.75))
    for i, (x, y) in enumerate(T): d = V((x, y, 0)); rod(f'troj{i}', bend(d, top + (top - d) * .08 + V((.02 * i, 0, 0)), .007, 10), .024, .018, peel, 10, .95, .4)
    kettle((0, 0, .60), .19, iron); cord('drzadlo', [V((.19 * cos(t), 0, .85 + .15 * sin(t))) for t in np.linspace(0, pi, 18)], .006, iron); cord('lano', [top, V((0, 0, 1.0))], .009, bast)
    # sušák s kukuřicí, hmoždíř, zásobní jáma s víkem, nádoby, koše
    ears = [corn(f'klas{k}', mat(f'zrno{k}', None, c, .42, spec=.45, vary=.12), husk) for k, c in enumerate([(.80, .56, .20), (.70, .62, .46), (.50, .16, .09), (.10, .09, .16)])]
    for j in range(4):
        c, d = C[j], C[(j + 1) % 4]
        if j == 1: continue
        for t in np.linspace(.16, .84, 7 if j != 3 else 6):
            if R(0, 1) < .85: p = c.lerp(d, t); braid(f'cop{j}{t:.2f}', p * .985 + V((0, 0, HI - .10)), int(R(11, 20)), ears, husk)
    lathe('hmozdir', [(0, 0), (.20, 0), (.195, .16), (.17, .30), (.19, .52), (.18, .54), (.135, .52), (.08, .36), (0, .32)], bowl, (2.45, .95, .0), 44, .015, .5, (.85,) * 3); rod('palicka', [(2.45, .95, .4), (2.52, 1.02, .9), (2.60, 1.10, 1.45), (2.68, 1.18, 1.95)], .036, .050, bowl, 12, .9, .5, knots=.12)
    lathe('viko', [(0, .05), (.40, .045), (.46, .02), (.46, 0), (0, 0)], reed, (-2.55, -1.15, .015), 60, .02, .5); rod('vikoo', [P(0, .47) * 0 + V((-2.55 + .48 * cos(t), -1.15 + .48 * sin(t), .03)) for t in np.linspace(0, TAU, 50)], .022, .022, wil, 8)
    for i, (x, y, r, tn) in enumerate([(-1.55, 1.55, .19, 1), (-1.92, 1.22, .14, 1.3), (1.25, 1.60, .16, 1.15)]): pot(f'hrnec{i}', (x, y, 0), r, clayp, tn, collar=False)
    for i, (x, y, r, h) in enumerate([(-2.75, -.35, .24, .26), (2.75, .35, .22, .24)]): basket(f'kos{i}', (x, y, 0), r, h, reed, .45, 16, (1, .82, .58))
    for i, (x, y, r) in enumerate([(-.92, -1.02, .15), (.98, -.86, .13)]): lathe(f'misa{i}', [(0, 0), (r * .5, .005), (r * .92, r * .42), (r, r * .62), (r * .93, r * .60), (r * .78, r * .36), (0, r * .12)], bowl, (x, y, .01), 40, .02, .4, (R(.85, 1.1),) * 3)
    robe('sedak', 1.55, -1.35, .5, 1.05, 1.45, .0, skin, bison, 170000, .05, lambda x, y: .01, .8, .0009); robe('sedak2', -1.72, -1.95, -.4, 1.0, 1.35, .0, skin, elk, 140000, .026, lambda x, y: .01, .8, .0008); kit.logs('drevo', (2.55, -2.10, 0), .7, 7, .95, post, (.035, .065))
    outside('turf', (.62, .62, .42), start=9.); sky((205, 66), 1.5, 2.2)
sqrt2 = 2 ** .5
EYE = (.35, -2.75, 1.52); META = {'fire': (0, 0, .06), 'size': .74, 'hole': (0, 0, 4.1)}
if __name__ == '__main__':
    build(); a = sys.argv
    if a[1] == 'nahled': preview(a[2], EYE, tuple(float(v) for v in a[5].split(',')) if len(a) > 5 else (0, 1.6, 1.35), tuple(int(v) for v in a[3].split('x')), int(a[4]), 88)
    else: shoot(a[2], EYE, int(a[3]), int(a[4]), meta=META)
