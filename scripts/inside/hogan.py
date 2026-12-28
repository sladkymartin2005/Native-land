"""Vnitřek rodinného hoganu Navahů: stěny z klád, střecha z klád kladených přes rohy do nízké klenby, otvor pro kouř, dveře na východ. Ověřené prvky: ovčí kůže na udusané zemi jako lůžka,
   oheň na podlaze pod otvorem, stupeň podél stěn jako police na věci. Hogan je i místem obřadů, ty se tu neukazují.   python hogan.py nahled|celek … (viz tipi.py)"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
N8, RW, HW = 8, 3.05, 1.72                                                     # počet stěn, vzdálenost stěny od středu, výška stěn
CO = RW / cos(pi / N8)
def corner(i, r=CO): a = (i + .5) / N8 * TAU; return V((r * sin(a), r * cos(a), 0))
def build():
    kit.start(21)
    earth = mat('zem', 'clay', (.86, .60, .43), .95, .6, sat=.85, vary=.28); log = mat('klada', 'bark', (1.35, 1.04, .76), .9, .9, vary=.2, smoke=(1.7, 3.3, .55)); peel = mat('oloupana', 'planks', (1.05, .80, .56), .8, .5, vary=.18, smoke=(1.7, 3.3, .6)); mud = mat('hlina', 'reddirt', (.92, .78, .64), .95, .7, sat=.75, vary=.2, smoke=(1.8, 3.2, .4)); rock = mat('kamen', 'cliff', (.70, .56, .46), .9, .8, sat=.6); skin = mat('kuze', 'skin', (1.35, 1.12, .84), .85, .35); clayp = mat('nadoba', None, (.27, .13, .08), .55, vary=.18, grain=.35); dark = mat('ocouzena', None, (.05, .038, .032), .6, vary=.25, grain=.35); reed = mat('kosik', 'mat', (1.05, .82, .54), .8, .5); bowl = mat('misa', 'planks', (.72, .48, .3), .5, .3); cotton = mat('nit', None, (.62, .56, .46), .9)
    wool = fur('vlna', (.46, .39, .29), (.80, .74, .62), .6); brown = fur('vlnahneda', (.10, .062, .038), (.24, .155, .10), .6)
    rough = lambda x, y: .016 * N.noise(V((x * .9, y * .9, 2))) + .007 * N.noise(V((x * 3.4, y * 3.4, 4)))
    def ledge(x, y): d = max(x * sin(i / N8 * TAU) + y * cos(i / N8 * TAU) for i in range(N8)); on = 0 if y < -2.2 and abs(x) < .75 else 1; return .26 * on * smooth(2.42, 2.50, d + .03 * N.noise(V((x * 3, y * 3, 0))))
    grid('zem', 190, 190, lambda u, v: V(((u - .5) * 8, (v - .5) * 8, rough((u - .5) * 8, (v - .5) * 8) + ledge((u - .5) * 8, (v - .5) * 8))), earth, 1.9)
    # stěny: vodorovné klády v rozích přeložené přes sebe, spáry vymazané hlínou
    r0 = .098; k = 0; rows = 10; DOORW, DOORH = .46, 1.58
    for j in range(rows):
        z = .08 + j * .176
        for i in range(N8):
            a, b = corner(i - 1), corner(i); d = (b - a).normalized(); o = .30; zz = z + (.088 if i % 2 else 0); q = r0 * R(.86, 1.12)
            if i == 4 and zz < DOORH:                                         # dveře v jižní straně obrazu = východ hoganu
                for s, p in ((-1, b), (1, a)): e = V((s * DOORW, p.y, 0)); rod(f'kl{k}', bend((p.x * 1.09, p.y, zz), (e.x, e.y, zz), .005, 5), q, q * .97, log if j % 3 else peel, 13, R(.75, 1.1), .6, knots=.06); k += 1
                continue
            rod(f'kl{k}', bend(a - d * o + V((0, 0, zz)), b + d * o + V((0, 0, zz)), .0032, 9), q, q * R(.88, 1), log if (i + j) % 3 else peel, 13, R(.72, 1.12), .6, knots=.06); k += 1
    for i in range(N8):
        a, b = corner(i - 1, CO + .05), corner(i, CO + .05)
        if i == 4:
            for s, p in ((-1, b), (1, a)): grid(f'maz{i}{s}', 10, 40, lambda u, v: V((s * DOORW + (p.x - s * DOORW) * u, p.y + .012 * N.noise(V((u * 5, v * 20, i))), v * 1.9)), mud, 1.1)
            grid('mazn', 14, 8, lambda u, v: V((-DOORW + 2 * DOORW * u, a.y, DOORH + .02 + v * .4)), mud, 1.1); continue
        grid(f'maz{i}', 34, 44, lambda u, v: a.lerp(b, u) + V((0, 0, v * 1.95)) + V((sin(i / N8 * TAU), cos(i / N8 * TAU), 0)) * (.018 * N.noise(V((u * 9, v * 16, i)))), mud, 1.1)
    # zárubeň, práh a houně odhrnutá stranou
    for s in (-1, 1): rod(f'zarub{s}', bend((s * DOORW, -RW + .02, -.05), (s * DOORW, -RW + .02, DOORH + .08), .005, 8), .062, .058, peel, 12, .95, .5)
    rod('nadprazi', bend((-DOORW - .25, -RW + .02, DOORH + .05), (DOORW + .25, -RW + .02, DOORH + .05), .004, 6), .07, .066, peel, 12, .95, .5); rod('prah', bend((-DOORW, -RW, .04), (DOORW, -RW, .04), .003, 5), .05, .05, peel, 10, .85, .5)
    # střecha: řady klád přes rohy, každá vyšší řada blíž ke středu, nahoře otvor
    ring = [corner(i) for i in range(N8)]; z = HW + .17; r = CO; lvl = 0; layers = []
    while r > .62 and lvl < 15:
        t = lvl / 14; q = .092 - .030 * t; n = N8; off = (.5 if lvl % 2 else 0)
        pts = [V((r * sin((i + off) / n * TAU + .5 / n * TAU), r * cos((i + off) / n * TAU + .5 / n * TAU), z)) for i in range(n)]
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]; d = (b - a).normalized(); e = .16 + .10 * R(0, 1); zz = V((0, 0, .02 * (i % 2)))
            rod(f'st{lvl}{i}', bend(a - d * e + zz, b + d * e + zz, .0035, 7), q * R(.88, 1.12), q * R(.80, 1), log if (i + lvl) % 4 else peel, 12, R(.7, 1.1), .55, knots=.07)
        layers.append((r, z, q)); r = r - (.085 + .135 * t + .06); z += q * 1.62 * (1 - .28 * t); lvl += 1
    top = (r, z)
    prof = [(CO + .5, HW)] + [(a + .10, b + .05) for a, b, c in layers] + [(max(.5, r + .16), z + .05)]
    grid('hlinas', 90, len(prof) * 3, lambda u, v: (lambda k: (lambda i, t: (lambda R0, Z: V((R0 * sin(u * TAU), R0 * cos(u * TAU), Z + .02 * N.noise(V((u * 20, k, 0))))))(prof[i][0] * (1 - t) + prof[i + 1][0] * t, prof[i][1] * (1 - t) + prof[i + 1][1] * t))(min(len(prof) - 2, int(k)), k - min(len(prof) - 2, int(k))))(v * (len(prof) - 1)), mud, 1.2)
    grid('kryt', 60, 4, lambda u, v: V(((.52 + v * .6) * sin(u * TAU), (.52 + v * .6) * cos(u * TAU), z + .09 + .05 * sin(v * 3))), mud, 1.)
    print('střecha', round(r, 2), round(z, 2), lvl)
    # oheň, hliněný hrnec s kónickým dnem v popelu, kotlík, mísy
    F = (0, .10, 0); kit.hearth(F, .38, rock, 8, mat('poleno', 'bark', (.55, .5, .46), .9, .9), .05, 11, 92)
    pot('hrnec', (.56, -.02, .0), .135, dark, collar=False); pot('dzban', (-2.62, .75, .27), .17, clayp, collar=False); pot('dzban2', (-2.72, .28, .27), .12, dark, collar=False)
    for i, (x, y, r1, zz) in enumerate([(-.62, -.42, .14, .01), (-.86, -.18, .10, .01), (2.72, -.62, .15, .27)]): lathe(f'misa{i}', [(0, 0), (r1 * .5, .005), (r1 * .92, r1 * .42), (r1, r1 * .62), (r1 * .93, r1 * .60), (r1 * .78, r1 * .36), (0, r1 * .12)], bowl, (x, y, zz), 40, .02, .4, (R(.85, 1.1),) * 3)
    for i, (x, y, r1, h) in enumerate([(2.70, .25, .19, .17), (2.62, .78, .15, .22), (-1.95, 2.05, .2, .2)]): basket(f'kos{i}', (x, y, .27), r1, h, reed, .5, 16, (1.0, .84, .62))
    # mlecí kámen s ručním kamenem na kůži
    c = V((1.32, 1.36, .02)); grid('metat', 40, 20, lambda u, v: (lambda a, e: c + V((.17 * abs(cos(a)) ** .5 * (1 if cos(a) > 0 else -1) * e * .9 - .10, .27 * abs(sin(a)) ** .5 * (1 if sin(a) > 0 else -1) * e, .065 * (1 if v < .5 else 0) + (0 if v > .5 else -.022 * (1 - (e) ** 2)))))(u * TAU, (v * 2 if v < .5 else 1.0 + .04 * (v - .5))), rock, .6)
    grid('metatb', 40, 4, lambda u, v: (lambda a: c + V((.17 * abs(cos(a)) ** .5 * (1 if cos(a) > 0 else -1) * .9 * (1 + .04 * sin(v * 3)) - .10, .27 * abs(sin(a)) ** .5 * (1 if sin(a) > 0 else -1) * (1 + .03 * sin(v * 3)), .066 * (1 - v) - .01)))(u * TAU), rock, .6); stone('mano', (c.x - .10, c.y - .02, c.z + .075), .075, rock, .45)
    # lůžka: ovčí kůže na zemi, složené přikrývky
    flat = lambda x, y: .012
    for i, (x, y, t, w, l, h, n) in enumerate([(-1.62, .25, .18, 1.05, 1.45, wool, 190000), (-1.45, 1.42, .75, 1.0, 1.4, wool, 170000), (1.72, .02, -.12, 1.05, 1.45, wool, 190000), (.15, 1.86, 1.5, 1.0, 1.45, brown, 170000), (-1.72, -.95, -.15, .95, 1.25, brown, 150000)]): robe(f'ovci{i}', x, y, t, w, l, .0, skin, h, n, .036, flat, .8, .0011)
    # pruhované tkané houně z přírodně barevné vlny: složené a přehozené
    knit = mat('houne', 'mat', (1.35, 1.35, 1.35), .95, .55, sat=.10, scale=(3.2, 3.2)); W, D, G, I = (.70, .64, .53), (.040, .030, .026), (.21, .17, .14), (.035, .055, .13)
    def stripe(q, plan):
        q = q % 1; s = 0
        for w, c in plan:
            s += w
            if q < s: return c
        return plan[-1][1]
    P1 = [(.10, D), (.10, W), (.10, D), (.10, W), (.04, I), (.12, D), (.04, I), (.10, W), (.10, D), (.10, W), (.10, D)]; P2 = [(.22, W), (.05, G), (.05, W), (.05, G), (.26, W), (.05, G), (.05, W), (.05, G), (.22, W)]
    def fold(name, x, y, z0, t, w, l, n, plan):
        c, s = cos(t), sin(t)
        def f(u, v): k = v * n; i = min(n - 1, int(k)); q = k - i; Y = (q if i % 2 == 0 else 1 - q) * l - l / 2; bulge = .012 * sin(pi * q); X = (u - .5) * w; Z = z0 + .022 * k + .006 * N.noise(V((u * 4, k * 3, 0))) + bulge * .3 - .02 * (abs(u - .5) * 2) ** 6; return V((x + X * c - Y * s, y + X * s + Y * c, Z))
        grid(name, 60, n * 26, f, knit, 1, lambda u, v: stripe(v * n * .31, plan))
    fold('deka1', -2.05, 2.12, .275, .78, .62, .44, 7, P1); fold('deka2', 2.02, 2.05, .275, -.80, .60, .42, 6, P2)
    bz = 1.66; rod('bidlo', bend((1.16, 2.70, bz), (2.72, 1.14, bz), .004, 10), .030, .028, peel, 10, 1, .5)                                   # bidlo u stěny s přehozenou houní
    ax = V((2.86 - 1.30, 1.28 - 2.84, 0)).normalized(); nx = V((ax.y, -ax.x, 0)) * -1; mid = V((1.94, 1.92, bz))
    def hang(u, v):
        s = (v - .42) * 1.75; X = (u - .5) * 1.12; g = .022 * sin(u * 15 + 1) * smooth(.02, .5, abs(s)); side = 1 if s > 0 else -1; dn = max(0, abs(s) - .05); return mid + ax * (X * (1 - .03 * dn)) + nx * (side * min(.036, abs(s)) + g) + V((0, 0, .036 - dn - .02 * abs(u - .5) * dn))
    grid('prehoz', 110, 90, hang, knit, 1, lambda u, v: stripe(v * .999, P1)); [cord(f'bidv{i}', [p + V((0, 0, .5)), p], .006, cotton) for i, p in enumerate([V((1.28, 2.58, bz)), V((2.60, 1.26, bz))])]
    def door(u, v): X = -DOORW - .02 + .34 * u; return V((X + .03 * sin(v * 3) * u, -RW + .16 + .055 * sin(u * 17) * (.4 + .6 * v), DOORH + .02 - v * 1.5 + .06 * sin(u * 3)))
    grid('zaves', 70, 60, door, knit, 1, lambda u, v: stripe(v * .999, P2))
    # přadeno vlny, vřeteno, svazek roští
    for i, (x, y) in enumerate([(-2.05, 2.05), (-2.25, 1.86)]):
        for j in range(5): cord(f'prad{i}{j}', [V((x + (.085 + .01 * j) * cos(a), y + (.06 + .008 * j) * sin(a), .46 + .012 * j + .008 * sin(a * 3 + j))) for a in np.linspace(0, TAU, 36)], .009, cotton, (1, .97, .9) if i else (.42, .32, .26))
    kit.logs('drevo', (1.25, -1.72, 0), .9, 6, .72, log); kit.logs('drevo2', (-2.45, -1.32, .26), .3, 4, .5, log)
    outside('reddirt', (.95, .80, .62), hills=(26, 90, 200), hill=(.52, .27, .17), start=5., seed=8, at=-.02); sky((258, 61), 1.3, 1.5)
EYE = (.10, -1.62, 1.34); META = {'fire': (0, .10, .07), 'size': .52, 'hole': (0, 0, 3.1)}
if __name__ == '__main__':
    build(); a = sys.argv
    if a[1] == 'nahled': preview(a[2], EYE, tuple(float(v) for v in a[5].split(',')) if len(a) > 5 else (0, .9, .95), tuple(int(v) for v in a[3].split('x')), int(a[4]), 88)
    else: shoot(a[2], EYE, int(a[3]), int(a[4]), meta=META)
