"""Vnitřek obytné místnosti v pueblu (konec 17. až 19. století): omítnuté zdi, strop z trámů vigas a tyčí latillas pod vrstvou hlíny, vchod po žebříku otvorem ve střeše,
   rohový krb s dýmníkem (starší domy ho neměly, kouř odcházel otvorem se žebříkem), mlecí kameny, džbány, kukuřice. Není to kiva.   python pueblo.py nahled|celek … (viz tipi.py)"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
BX, Y0, Y1, H = 2.45, -3.2, 3.3, 2.46
HX, HY, HW, HL = -1.05, .55, .42, .50                                           # otvor ve střeše
def build():
    kit.start(55)
    floor = mat('zem', 'clay', (.92, .72, .55), .92, .35, sat=.75, vary=.16); wall = mat('omitka', None, (.72, .62, .49), .95, vary=.07, grain=.75, smoke=(1.9, 2.7, .28)); dado = mat('sokl', None, (.36, .20, .125), .95, vary=.14, grain=.75); viga = mat('viga', 'planks', (.84, .60, .42), .8, .5, vary=.15, smoke=(1.8, 3.0, .35)); pole = mat('latilla', 'bark', (1.35, 1.08, .82), .85, .5, vary=.15, smoke=(1.8, 3.0, .35)); rock = mat('kamen', 'cliff', (.74, .62, .52), .9, .8, sat=.55); slab = mat('deska', None, (.40, .285, .195), .92, vary=.20, grain=1.1); fine = mat('jemny', None, (.50, .39, .28), .85, vary=.12, grain=.5); lava = mat('cedic', None, (.105, .10, .10), .9, vary=.2, grain=1.6); skin = mat('kuze', 'skin', (1.35, 1.12, .84), .85, .35); clayp = mat('nadoba', None, (.56, .36, .22), .5, vary=.10, grain=.2); slip = mat('nadobas', None, (.66, .56, .44), .45, vary=.06, grain=.15); dark = mat('ocouzena', None, (.05, .038, .032), .65, vary=.25, grain=.4); reed = mat('kosik', 'mat', (1.10, .86, .56), .8, .5); knit = mat('houne', 'mat', (1.35, 1.35, 1.35), .95, .55, sat=.10); husk = mat('slupka', 'mat', (1.2, 1.04, .74), .8, .25, sat=.7); bowl = mat('misa', 'planks', (.72, .48, .3), .5, .3); cot = mat('nit', None, (.62, .56, .46), .9); flour = mat('mouka', None, (.42, .45, .55), .95, grain=.4); soot = mat('saze', None, (.030, .024, .021), .95, grain=.8)
    wool = fur('vlna', (.24, .185, .125), (.55, .475, .36), .6); brown = fur('vlnahneda', (.10, .062, .038), (.24, .155, .10), .6)
    rough = lambda x, y: .009 * N.noise(V((x * .9, y * .9, 2))) + .003 * N.noise(V((x * 4, y * 4, 4)))
    grid('zem', 130, 160, lambda u, v: V(((u - .5) * 5.4, -3.5 + v * 7.1, rough((u - .5) * 5.4, -3.5 + v * 7.1))), floor, 3.4)
    # zdi: jedna plocha dokola se zaoblenými rohy, ručně hlazená; dole tmavší pás
    def ring(u):
        t = (u % 1) * 4; i = int(t); f = t - i; r = .16; P = [(-BX, Y0), (-BX, Y1), (BX, Y1), (BX, Y0)]; a, b = P[i], P[(i + 1) % 4]; x = a[0] + (b[0] - a[0]) * f; y = a[1] + (b[1] - a[1]) * f
        dx, dy = max(0, abs(x) - (BX - r)), max(0, abs(y - (Y0 + Y1) / 2) - ((Y1 - Y0) / 2 - r)); k = min(dx, dy) ; return (x - (1 if x > 0 else -1) * k * .35, y - (1 if y > 0 else -1) * k * .35)
    nrm = lambda x, y: V((-(1 if x > 0 else -1) if abs(abs(x) - BX) < .1 else 0, -(1 if y > 0 else -1) if min(abs(y - Y0), abs(y - Y1)) < .1 else 0, 0))
    def surf(u, z): x, y = ring(u); w = .030 * N.noise(V((x * .8, y * .8, z * .9))) + .010 * N.noise(V((x * 3.2, y * 3.2, z * 3))); return V((x, y, z)) + nrm(x, y) * w
    # za ohněm jsou zdi začazené: nejvíc v rohu, do stran i nahoru saze řídnou
    def soot_(u, z, to):
        x, y = ring(u); d = (BX - x) + (Y1 - y) + .13 * N.noise(V((x * 3, y * 3, z * 2.2))); far = 1.22 if z < 1.2 else max(.05, .98 - (z - 1.2) * .66); k = (1 - smooth(far - .48, far, d)) * (1 - .35 * smooth(.9, 0, z)); return tuple(1 + (q - 1) * k for q in to)
    grid('zdi', 840, 120, lambda u, v: surf(u, -.05 + v * (H + .2)), wall, tone=lambda u, v: soot_(u, -.05 + v * (H + .2), (.022, .019, .018)))
    grid('pas', 420, 30, lambda u, v: surf(u, -.05 + v * (.74 + .012 * sin(u * 90) + .010 * sin(u * 37))) + nrm(*ring(u)) * .004, dado, tone=lambda u, v: soot_(u, v * .74, (.045, .055, .07)))
    # strop: vigas napříč, latillas podél, nad nimi proutí a hlína; otvor pro žebřík
    VY = [Y0 + .42 + i * .80 for i in range(8)]
    for i, y in enumerate(VY): rod(f'viga{i}', bend((-BX - .3, y, H + .02), (BX + .3, y, H + .03), .004, 14), .105, .094, viga, 18, R(.86, 1.06), .7, knots=.035)
    x = -BX - .05; k = 0
    while x < BX + .05:
        q = R(.022, .034); x += q
        inn = abs(x - HX) < HW + .03
        for a, b in ([(Y0 - .1, HY - HL), (HY + HL, Y1 + .1)] if inn else [(Y0 - .1, Y1 + .1)]): rod(f'lat{k}', bend((x, a, H + .125 + q), (x + R(-.015, .015), b, H + .125 + q), .002, 14), q, q * R(.8, 1), pole, 8, R(.72, 1.12), .4, knots=.06); k += 1
        x += q
    for n_, (a, b, c, d) in enumerate([(-BX - .1, HX - HW, Y0 - .1, Y1 + .1), (HX + HW, BX + .1, Y0 - .1, Y1 + .1), (HX - HW, HX + HW, Y0 - .1, HY - HL), (HX - HW, HX + HW, HY + HL, Y1 + .1)]): grid(f'hlst{n_}', 20, 20, lambda u, v: V((a + (b - a) * u, c + (d - c) * v, H + .178)), husk, .5, (.5, .42, .32))
    def curb(u, v): t = (u % 1) * 4; i = int(t); f = t - i; P = [(-HW, -HL), (-HW, HL), (HW, HL), (HW, -HL)]; a, b = P[i], P[(i + 1) % 4]; return V((HX + (a[0] + (b[0] - a[0]) * f), HY + (a[1] + (b[1] - a[1]) * f), H + .12 + v * .42))
    grid('lem', 80, 10, lambda u, v: curb(u, v) + V((.012 * N.noise(V((u * 20, v * 4, 0))), .012 * N.noise(V((u * 20, v * 4, 3))), 0)), wall)
    # žebřík otvorem vzhůru
    A, B = V((HX + .02, HY - .78, 0)), V((HX + .02, HY + .26, 3.75)); s_ = V((.21, 0, 0))
    for s in (-1, 1): rod(f'zeb{s}', bend(A + s_ * s, B + s_ * s * .9, .004, 14), .038, .030, viga, 12, 1.02, .6, knots=.04)
    for i in range(10): p = A.lerp(B, .075 + i * .098); rod(f'pric{i}', bend(p - s_ * 1.32 + V((0, -.03, 0)), p + s_ * 1.32 + V((0, -.03, 0)), .006, 5), .020, .018, viga, 9, 1.05, .4); [cord(f'pv{i}{s}', [p + s_ * s + V((.042 * cos(t), -.012 + .046 * sin(t), .010 * sin(t * 2))) for t in np.linspace(0, 2 * TAU, 22)], .0045, cot, (.6, .5, .4)) for s in (-1, 1)]
    # rohový krb: ohniště na nízkém stupni, dýmník z omítky, komín
    KX, KY = BX, Y1; RK = .98
    def cornr(a, r, z): return V((KX - r * sin(a), KY - r * cos(a), z))
    grid('krbst', 40, 8, lambda u, v: cornr(u * pi / 2, RK * (1.02 if v < .5 else 1.02 * (1 - (v - .5) * 2)) + .0, .10 * min(1, v * 2)), wall, tone=lambda u, v: (.62, .55, .49) if v < .6 else (.30, .26, .23))
    zh = 1.12
    def hood(u, v): r = RK * 1.0 * (1 - v) ** 1.0 * .74 + .28 - .02 * v; z = zh + .10 + v * (H - zh); return cornr(u * pi / 2, r + .010 * N.noise(V((u * 5, v * 6, 0))), z)
    grid('dymnik', 50, 40, hood, wall); grid('dymnikr', 50, 16, lambda u, v: cornr(u * pi / 2, RK * .74 + .28 + .045 * cos(v * TAU), zh + .05 + .065 * sin(v * TAU)), wall); grid('dymnikv', 40, 24, lambda u, v: cornr(u * pi / 2, (RK * (1 - v) * .74 + .24), zh + .05 + v * (H - zh)), soot)
    F = (KX - .46, KY - .46, .10); kit.hearth(F, .26, rock, 7, mat('poleno', 'bark', (.55, .5, .46), .9, .9), .03, 0, 260); [stone(f'krk{i}', cornr(a, .92, .13), .085, rock, .6) for i, a in enumerate(np.linspace(.25, pi / 2 - .25, 5))]; pot('hrnec', (KX - 1.02, KY - .62, .10), .125, dark, collar=False)
    # mlecí kameny ve schránkách z desek podél levé zdi: od hrubého k jemnému
    MX, MY = -1.98, -1.05
    for i in range(3):
        y = MY + i * .50
        g = lava if i == 0 else rock if i == 1 else fine
        grid(f'metat{i}', 26, 30, lambda u, v: V((MX - .22 + v * .52, y + (u - .5) * .30, .30 - .20 * v - .022 * (1 - (2 * u - 1) ** 2) * sin(pi * v))), g, .6); grid(f'metatp{i}', 26, 4, lambda u, v: V((MX + .30 + .02 * v, y + (u - .5) * .30, .10 - .09 * v)), g, .6)
        rod(f'mano{i}', [V((MX - .02, y - .125, .262)), V((MX - .02, y, .258)), V((MX - .02, y + .125, .262))], .030, .030, g, 12, 1.1, .4, knots=.03)
        grid(f'mouka{i}', 20, 12, lambda u, v: V((MX + .43 + .075 * v * cos(u * TAU), y + .11 * v * sin(u * TAU), .015 + .045 * (1 - v ** 1.4) + .003 * N.noise(V((u * 9, v * 9, i))))), flour, .3, (1.0 - .1 * i, 1.0 - .08 * i, 1.0) if i else (1.3, 1.1, .7))
    def upright(name, a, b, h, th=.035): a, b = V(a), V(b); d = (b - a); n = V((d.y, -d.x, 0)).normalized() * th / 2; P = [n, n, -n, -n]; grid(name, 16, 12, lambda u, v: a + d * u + (n if v < .5 else -n) + V((0, 0, h * (1 - abs(v - .5) * 2) ** .12 if .02 < v < .98 else -.02)) + V((0, 0, .008 * sin(u * 9))), slab, .8)
    for i in range(4): y = MY - .25 + i * .50; upright(f'des{i}', (MX - .34, y, 0), (MX + .56, y, 0), .335)
    upright('desv', (MX + .56, MY - .25, 0), (MX + .56, MY + 1.25, 0), .17); upright('desz', (MX - .34, MY - .25, 0), (MX - .34, MY + 1.25, 0), .40)
    # kukuřice srovnaná podle barev u zadní zdi, copy na vigách
    cols = [(.74, .60, .34), (.10, .10, .17), (.46, .12, .07), (.80, .72, .54)]; gr = [mat(f'zrno{k}', None, c, .42, spec=.45, vary=.18) for k, c in enumerate(cols)]
    ears = [corn(f'klas{k}', g, husk) for k, g in enumerate(gr)]
    def cob(name, g): o = grid(name, 40, 34, lambda u, v: (lambda a, r: V((r * cos(a), (v - .5) * .19, r * sin(a))))(u * TAU, .0205 * (max(0, 1 - abs(v * 2 - 1) ** 7)) ** .5 * (1.12 - .35 * v) * (1 + .10 * abs(sin(u * TAU * 6)) ** .6 * abs(sin(v * 50)) ** .4)), g, .3); o.hide_render = True; return o
    cobs = [cob(f'palice{k}', g) for k, g in enumerate(gr)]
    for k in range(4):
        x0 = -2.28 + k * .56
        top = [14.5 - 7 * (abs(i - 6) / 6.5) ** 4 + 1.6 * N.noise(V((i * .5, k * 3, 0))) for i in range(13)]                      # hromada je uprostřed vyšší a nikde nemá díry
        for j in range(17):
            for i in range(13 - (j % 2)):
                if j > (min(top[i], top[i + 1]) if j % 2 else top[i]): continue
                o = copy(cobs[k], (x0 + .021 + i * .041 + (.0205 if j % 2 else 0), Y1 - .16 + R(-.012, .012), .028 + j * .036), (0, R(0, TAU), R(-.03, .03) + (pi if R(0, 1) < .5 else 0)), R(.94, 1.06)); o.hide_render = False
    for i, (y, x) in enumerate([(VY[5], .25), (VY[5], .62), (VY[5], .96), (VY[6], -.4), (VY[6], -.02), (VY[4], 1.7), (VY[4], 1.35), (VY[3], 1.85)]): braid(f'cop{i}', (x, y - .11, H - .02), int(R(12, 20)), ears, husk)
    # lavice z hlíny podél pravé zdi, na ní džbány a koše
    grid('lavice', 14, 120, lambda u, v: (lambda t: V(((BX - .44 - .02 * sin(v * 9)) if t < 1 else BX - .44 + (t - 1) * .46, -2.4 + v * 3.9, (.36 * t if t < 1 else .36 + .02 * smooth(1.0, 1.1, t) - .012 * smooth(1.15, 1.0, t)) + .006 * N.noise(V((v * 20, t * 3, 0))))))(u * 2), wall)
    def jar(name, at, r, m, tn=1., neck=.52, h=1.75, sl=None): lathe(name, [(0, .02 * r), (r * .42, 0), (r * .80, r * .34 * h / 1.7), (r, r * .82 * h / 1.7), (r * .90, r * 1.22 * h / 1.7), (r * (neck + .10), r * 1.52 * h / 1.7), (r * neck, r * 1.66 * h / 1.7), (r * (neck + .05), r * 1.78 * h / 1.7), (r * (neck + .02), r * 1.79 * h / 1.7), (r * (neck - .06), r * 1.62 * h / 1.7), (r * .84, r * 1.18 * h / 1.7), (r * .90, r * .8 * h / 1.7), (0, r * .1)], m, at, 72, .008, .5, tn if isinstance(tn, tuple) else (tn,) * 3)
    for i, a in enumerate([((2.20, -1.70, .37), .185, slip), ((2.22, -1.24, .37), .15, clayp, 1.05, .6, 1.5), ((2.20, 1.10, .37), .19, clayp, .92), ((.06, 2.94, .0), .22, slip, .95, .45, 1.9), ((1.05, 2.92, .0), .24, clayp, 1., .42, 1.9), ((.58, 3.0, .0), .17, dark, 1., .5, 1.7)]): jar(f'dzban{i}', *a)
    for i, (x, y, z, r, h) in enumerate([(2.20, -.72, .37, .18, .15), (2.20, .62, .37, .16, .20), (-1.18, -1.42, .0, .22, .12)]): basket(f'kos{i}', (x, y, z), r, h, reed, .45, 14, (1, .82, .58))
    for i, (x, y, r) in enumerate([(.72, 1.85, .16), (-1.12, .28, .15)]): lathe(f'misa{i}', [(0, .01), (r * .4, 0), (r * .85, r * .36), (r, r * .62), (r * .95, r * .62), (r * .78, r * .34), (0, r * .09)], slip if i else clayp, (x, y, .005), 56, .01, .4)
    # lůžka na podlaze: ovčí kůže a složené houně; bidlo s přehozenými houněmi
    flat = lambda x, y: .010
    for i, (x, y, t, w, l, h, n) in enumerate([(1.25, -.55, .06, 1.0, 1.5, wool, 190000), (.42, .35, .5, .95, 1.4, brown, 170000), (1.30, .82, -.12, .95, 1.35, wool, 170000)]): robe(f'ovci{i}', x, y, t, w, l, .0, skin, h, n, .034, flat, .8, .0011)
    W, D, G, I, Rr = (.70, .64, .53), (.040, .030, .026), (.21, .17, .14), (.035, .055, .13), (.30, .055, .035)
    def stripe(q, plan):
        q = q % 1; s = 0
        for w, c in plan:
            s += w
            if q < s: return c
        return plan[-1][1]
    P1 = [(.12, W), (.08, I), (.12, W), (.03, D), (.10, W), (.10, I), (.10, W), (.03, D), (.12, W), (.08, I), (.12, W)]; P2 = [(.18, D), (.06, I), (.52, D), (.06, I), (.18, D)]; P3 = [(.20, W), (.04, G), (.05, W), (.04, G), (.34, W), (.04, G), (.05, W), (.04, G), (.20, W)]
    def fold(name, x, y, z0, t, w, l, n, plan):
        c, s = cos(t), sin(t)
        def f(u, v): k = v * n; i = min(n - 1, int(k)); q = k - i; Y = (q if i % 2 == 0 else 1 - q) * l - l / 2; X = (u - .5) * w; Z = z0 + .022 * k + .006 * N.noise(V((u * 4, k * 3, 0))) + .004 * sin(pi * q) - .02 * (abs(u - .5) * 2) ** 6; return V((x + X * c - Y * s, y + X * s + Y * c, Z))
        grid(name, 60, n * 26, f, knit, 1, lambda u, v: stripe(v * n * .31, plan))
    fold('deka1', 2.16, -.18, .37, 1.52, .56, .36, 7, P3); fold('deka2', 1.24, -1.12, .05, .1, .58, .42, 5, P1)
    bz, by = 1.80, Y1 - .34; rod('bidlo', bend((-2.2, by, bz), (.75, by, bz), .003, 12), .024, .022, viga, 10, 1, .5); [cord(f'bv{i}', [V((x, by, H + .02)), V((x, by, bz))], .007, cot, (.6, .5, .4)) for i, x in enumerate((-1.95, -.65, .60))]
    def hang(xm, w, drop, plan, name, ph):
        def f(u, v): s = (v - .45) * drop * 1.8; X = (u - .5) * w; g = .020 * sin(u * 14 + ph) * smooth(.02, .5, abs(s)); side = -1 if s > 0 else 1; dn = max(0, abs(s) - .05); return V((xm + X * (1 - .03 * dn), by + side * min(.030, abs(s)) + g, bz + .030 - dn - .02 * abs(u - .5) * dn))
        grid(name, 110, 100, f, knit, 1, lambda u, v: stripe(v * .999, plan))
    hang(-1.38, 1.05, .80, P1, 'hou1', 1); hang(-.10, .92, .74, P2, 'hou2', 3)
    kit.logs('drevo', (1.98, 1.62, .37), 1.45, 4, .42, mat('dr', 'bark', (1.0, .8, .64), .9, .9), (.022, .036), 3)
    outside('desert', (.95, .85, .70), at=2.9, start=6.0, hill=(.50, .30, .20)); sky((232, 58), 16, 9)
EYE = (.10, -2.35, 1.46); META = {'fire': (BX - .46, Y1 - .46, .14), 'size': .55, 'hole': (BX - .24, Y1 - .24, 1.75)}
if __name__ == '__main__':
    build(); a = sys.argv
    if a[1] == 'nahled': preview(a[2], EYE, tuple(float(v) for v in a[5].split(',')) if len(a) > 5 else (0, 1.6, 1.15), tuple(int(v) for v in a[3].split('x')), int(a[4]), 92)
    else: shoot(a[2], EYE, int(a[3]), int(a[4]), meta=META)
