"""Vnitřek prkenného domu severozápadního pobřeží: mohutné sloupy a trámy z cedru, štípaná prkna, ohniště v písku uprostřed, nad ním prkna střechy odsunutá kvůli kouři, sušené lososy na bidlech,
   podél stěn plošiny na spaní i zásoby, ohýbané dřevěné truhly. Řezby, erby a obřadní věci se neukazují.   python plankhouse.py nahled|celek … (viz tipi.py)"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
BX, Y0, Y1, EAVE, RIDGE, BEAM = 5.0, -5.2, 7.4, 2.55, 4.55, 2.35               # půlšířka, konce, okap, hřeben, vzdálenost trámů od osy
FY = 1.35
zr = lambda x: EAVE + (RIDGE - EAVE) * (1 - abs(x) / BX)
def build():
    kit.start(41)
    earth = mat('zem', 'soil', (.60, .50, .42), .95, .6, sat=.6, vary=.25); cedar = mat('cedr', 'planks', (.86, .60, .42), .8, .7, vary=.22, smoke=(2.5, 4.7, .55)); silver = mat('cedrs', 'planks', (.74, .60, .48), .85, .75, sat=.7, vary=.22, smoke=(2.4, 4.7, .5)); beam = mat('tram', 'planks', (.92, .64, .44), .75, .6, vary=.15, smoke=(2.6, 4.4, .45)); peel = mat('bidla', 'planks', (.80, .60, .42), .8, .4, vary=.15, smoke=(2.4, 4.4, .5)); box = mat('truhla', 'planks', (.95, .62, .40), .55, .35, vary=.15); reed = mat('rohoz', 'mat', (1.10, .92, .62), .85, .7, sat=.8); barkm = mat('rohozl', 'mat', (.72, .46, .28), .85, .7); bast = mat('lyko', None, (.36, .24, .14), .85); rock = mat('kamen', 'cliff', (.46, .46, .47), .8, .8, sat=.2); sand = mat('pisek', 'sand', (.60, .55, .50), .95, .6, sat=.4); skin = mat('kuze', 'skin', (1.2, .96, .70), .8, .35); wool = mat('deka', 'mat', (1.35, 1.28, 1.12), .95, .6, sat=.12); bowl = mat('misa', 'planks', (.70, .44, .27), .45, .3)
    flesh = mat('losos', None, (.42, .115, .045), .5, spec=.4, vary=.35, grain=.5); fskin = mat('lososk', None, (.13, .115, .105), .4, spec=.5, vary=.3)
    bear = fur('medved', (.012, .009, .007), (.060, .040, .027), .38); elk = fur('jelen', (.20, .12, .07), (.44, .28, .16)); goat = fur('kamzik', (.16, .12, .075), (.40, .33, .245), .55)
    rough = lambda x, y: .012 * N.noise(V((x * .8, y * .8, 0))) + .006 * N.noise(V((x * 3.1, y * 3.1, 4)))
    PX, PA, PB, PH = 2.95, -3.0, 5.6, .52                                       # plošina: vnitřní hrana a výška
    grid('zem', 190, 210, lambda u, v: V(((u - .5) * 12, -9 + v * 18, rough((u - .5) * 12, -9 + v * 18) - .16 * smooth(1.5, 1.38, max(abs((u - .5) * 12), abs(-9 + v * 18 - FY) * .92)))), earth, 2.0)
    def plank(name, a, b, w, th, up, m, tone=None, seg=14, uvs=1.5):
        """štípané prkno: rovné konce, mírně zvlněná plocha, nepravidelné hrany"""
        a, b, up = V(a), V(b), V(up).normalized(); d = (b - a); L = d.length; d.normalize(); s = d.cross(up).normalized(); ph, q = R(0, 9), R(0, 9); t = tone or R(.72, 1.12); u0 = R(0, 1)
        def edge(e, x): return e * w / 2 * (1 + .05 * sin(x * 2.1 + ph) + .025 * sin(x * 6.3 + q))
        prof = [(-1, -.5), (-1, .5), (1, .5), (1, -.5), (-1, -.5)]
        def f(u, v): x = v * L; k = u * 4; i = min(3, int(k)); t_ = k - i; e = prof[i][0] * (1 - t_) + prof[i + 1][0] * t_; h = prof[i][1] * (1 - t_) + prof[i + 1][1] * t_; return a + d * x + s * edge(e, x) + up * (h * th + .006 * N.noise(V((e * 3 + ph, x * 1.4, q))))
        return grid(name, 16, seg, f, m, uvs, (t,) * 3 if not isinstance(t, tuple) else t, uv=lambda u, v: (u0 + (u * 2 * (w + th)) / uvs, q + v * L / uvs))
    # stěny ze svislých prken, dveře v čele
    k = 0
    for s in (-1, 1):
        y = Y0
        while y < Y1: w = R(.42, .78); plank(f'st{k}', (s * (BX + .03 * (k % 2)), y + w / 2, -.1), (s * (BX + .03 * (k % 2)), y + w / 2, EAVE + .04), w + .03, .045, (1, 0, 0), silver if k % 3 else cedar); y += w; k += 1
    for yy in (Y0, Y1):
        x = -BX
        while x < BX:
            w = R(.45, .82); c = x + w / 2
            if yy == Y0 and abs(c) < .62: x = .62 if x > -.62 else -.62 + .001; 
            if yy == Y0 and -.62 < x + .01 < .62: x = .62; continue
            w = min(w, (-.62 - x) if yy == Y0 and x < -.62 else 9); c = x + w / 2; plank(f'ce{k}', (c, yy + .03 * (k % 2), -.1), (c, yy + .03 * (k % 2), zr(max(0, abs(c) - w / 2)) + .02), w + .03, .045, (0, 1, 0), silver if k % 3 else cedar); x += w; k += 1
    plank('nadedv', (0, Y0, 1.80), (0, Y0, zr(0)), 1.28, .05, (0, 1, 0), cedar)
    # dvě řady mohutných sloupů a podélné trámy, tesané teslicí
    def adzed(name, a, b, r, m):
        a, b = V(a), V(b); d = (b - a); L = d.length; d.normalize(); X = (V((0, 0, 1)) if abs(d.z) < .9 else V((1, 0, 0))).cross(d).normalized(); Y = d.cross(X); ph = R(0, 9)
        grid(name, 140, int(L * 22), lambda u, v: (lambda t, x: a + d * x + (X * cos(t) + Y * sin(t)) * (r * (1 + .010 * abs(sin(t * 13)) ** .7 * (1 + .35 * sin(x * 9 + 1.3 * sin(t * 6.5))) + .012 * sin(t * 2 + ph + x * .4))))(u * TAU, v * L), m, 1.6, (R(.9, 1.05),) * 3)
    for s in (-1, 1):
        for j, y in enumerate((-3.6, 5.9)): adzed(f'sl{s}{j}', (s * BEAM, y, -.1), (s * BEAM, y, zr(BEAM) - .52), .33, beam)
        adzed(f'tr{s}', (s * BEAM, Y0 + .2, zr(BEAM) - .30), (s * BEAM, Y1 - .2, zr(BEAM) - .32), .25, beam)
    adzed('hreben', (0, Y0 + .1, RIDGE - .16), (0, Y1 - .1, RIDGE - .16), .11, beam)
    for y in np.linspace(Y0 + .5, Y1 - .5, 11):
        for s in (-1, 1): rod(f'krok{y:.1f}{s}', bend((s * (BX + .1), y, zr(BX) - .02), (0, y, RIDGE - .06), .004, 10), .062, .054, peel, 11, R(.85, 1.05), .6)
    # střešní prkna kladená od okapu k hřebeni; nad ohněm odsunutá stranou
    y = Y0 - .1; k = 0
    while y < Y1 + .1:
        w = R(.42, .62); c = y + w / 2; open_ = abs(c - FY) < .52
        for s in (-1, 1):
            hi = 0. if not open_ else 1.05; dy = 0
            a, b = V((s * (BX + .45), c, zr(BX) - .15)), V((s * hi, c, zr(hi) + .02)); up = V((s * (RIDGE - EAVE), 0, BX)); plank(f'str{k}{s}', a + V((0, 0, .06 + .035 * (k % 2))), b + V((0, 0, .06 + .035 * (k % 2))), w + .07, .035, up, silver if k % 2 else cedar)
        y += w; k += 1
    for j, s in ((0, -1), (1, 1)): plank(f'odsun{j}', (s * 3.2, FY - .1 + .2 * j, zr(3.2) + .19), (s * .95, FY - .1 + .2 * j, zr(.95) + .19), .55, .035, (s * 2, 0, 5), silver)
    # plošiny podél stěn, čelo z prken; mezi rodinami nízké zástěny z rohoží
    for s in (-1, 1):
        for j in range(5): plank(f'pl{s}{j}', (s * (PX + .20 + j * .41), PA - 1.6, PH), (s * (PX + .20 + j * .41), PB + 1.4, PH + R(-.008, .008)), .405, .05, (0, 0, 1), cedar if j % 2 else silver, seg=30)
        for j, (a, b) in enumerate(((PA - 1.6, 1.0), (1.0, PB + 1.4))): plank(f'cel{s}{j}', (s * PX, a, PH / 2 - .02), (s * PX, b, PH / 2 - .02), PH - .02, .05, (1, 0, 0), beam, seg=24)
        for j, y in enumerate((-.55, 3.65)):
            for x in (PX + .12, BX - .15): rod(f'zs{s}{j}{x}', bend((s * x, y, PH), (s * x, y, PH + 1.55), .005, 6), .030, .026, peel, 9, 1, .5)
            rod(f'zsh{s}{j}', bend((s * (PX + .05), y, PH + 1.50), (s * (BX - .1), y, PH + 1.50), .004, 6), .024, .022, peel, 9, 1, .5); grid(f'zast{s}{j}', 60, 40, lambda u, v: V((s * (PX + .14 + u * 1.72), y + .012 * sin(u * 9), PH + 1.50 - v * 1.42)), reed if j else barkm, .62, lambda u, v: (.55, .33, .20) if abs(v - .12) < .012 or abs(v - .88) < .012 else (1, 1, 1))
        grid(f'rohs{s}', 40, 120, lambda u, v: V((s * (PX + .10 + u * 1.72), -.40 + v * 3.9, PH + .034 + .006 * N.noise(V((u * 4, v * 12, s))))), reed, .62, lambda u, v: (.62, .36, .20) if min(abs(u - .08), abs(u - .92)) < .012 else (1, 1, 1))
    flat = lambda x, y: PH + .05
    for i, (x, y, t, w, l, h, n, q) in enumerate([(-3.95, .75, .06, 1.15, 1.85, bear, 190000, .05), (3.95, .55, -.08, 1.1, 1.8, elk, 160000, .025), (3.98, 2.55, .06, 1.1, 1.7, bear, 170000, .05), (-3.95, 2.6, -.05, 1.1, 1.6, elk, 140000, .025)]): robe(f'koz{i}', x, y, t, w, l, .0, skin, h, n, q, flat, .9, .0010)
    def fold(name, x, y, z0, t, w, l, n, tn):
        c, s = cos(t), sin(t)
        def f(u, v): k = v * n; i = min(n - 1, int(k)); q = k - i; Y = (q if i % 2 == 0 else 1 - q) * l - l / 2; X = (u - .5) * w; Z = z0 + .026 * k + .008 * N.noise(V((u * 4, k * 3, 0))) + .004 * sin(pi * q) - .02 * (abs(u - .5) * 2) ** 6; return V((x + X * c - Y * s, y + X * s + Y * c, Z))
        grid(name, 60, n * 26, f, wool, .5, tn)
    fold('deka1', 4.35, -.05, PH + .05, .1, .62, .44, 7, (1, 1, 1)); fold('deka2', -4.40, 3.25, PH + .05, -.1, .60, .44, 6, (.92, .86, .74)); fold('deka3', -4.35, -.10, PH + .05, .15, .58, .42, 5, (.86, .74, .58))
    # ohýbané truhly s víky
    def chest(name, x, y, z, w, d, h, t, tn=1.):
        c, s = cos(t), sin(t)
        def ring(a, W, D): e = .16; return (W / 2 * (1 if cos(a) > 0 else -1) * abs(cos(a)) ** e, D / 2 * (1 if sin(a) > 0 else -1) * abs(sin(a)) ** e)
        def at(X, Y, Z): return V((x + X * c - Y * s, y + X * s + Y * c, z + Z))
        grid(name, 96, 8, lambda u, v: at(*ring(u * TAU, w * (1 + .025 * sin(pi * v)), d * (1 + .025 * sin(pi * v))), v * h), box, 1.2, (tn,) * 3)
        P = [(0, h + .035), (.94, h + .035), (1.05, h + .030), (1.055, h + .004), (1.055, h - .035), (1.02, h - .036)]
        grid(name + 'v', 96, 15, lambda u, v: (lambda i, q: at(*[g * (P[i][0] * (1 - q) + P[i + 1][0] * q) for g in ring(u * TAU, w, d)], P[i][1] * (1 - q) + P[i + 1][1] * q))(min(4, int(v * 5)), v * 5 - min(4, int(v * 5))), box, 1.2, (tn * .92,) * 3); grid(name + 'z', 96, 3, lambda u, v: at(*ring(u * TAU, w * 1.03, d * 1.03), .0 + v * .035), box, 1.2, (tn * .8,) * 3)
    for i, a in enumerate([(-4.35, 1.95, PH + .03, .62, .50, .46, .1), (-4.40, 4.25, PH + .03, .72, .56, .52, -.06, .9), (4.38, 1.62, PH + .03, .60, .48, .44, -.1, 1.08), (4.35, 3.35, PH + .03, .74, .56, .54, .05, .92), (4.30, 4.25, PH + .03, .56, .46, .40, .12), (4.36, 3.36, PH + .61, .50, .42, .32, .16, 1.1), (-4.38, 4.28, PH + .59, .48, .40, .30, -.15, 1.12), (-1.95, 3.55, 0, .52, .46, .42, .3, .95), (1.98, 3.75, 0, .60, .50, .48, -.2, 1.05), (-4.30, -1.35, PH + .03, .60, .50, .44, .0, 1.), (4.32, -1.30, PH + .03, .64, .52, .48, .1, .95)]): chest(f'tr_{i}', *a)
    for i, (x, y, z, r, h) in enumerate([(-3.35, 1.95, PH + .03, .17, .22), (3.40, 1.55, PH + .03, .19, .26), (1.55, 2.95, 0, .22, .24), (-3.42, -1.25, PH + .03, .20, .24)]): basket(f'kos{i}', (x, y, z), r, h, barkm if i % 2 else reed, .5, 18, (1, .84, .62))
    # ohniště v písku lemovaném trámky
    for s in (-1, 1): plank(f'lem{s}', (s * 1.42, FY - 1.55, .01), (s * 1.42, FY + 1.55, .01), .20, .14, (0, 0, 1), beam); plank(f'lemy{s}', (-1.5, FY + s * 1.56, .01), (1.5, FY + s * 1.56, .01), .20, .14, (0, 0, 1), beam)
    grid('pisek', 70, 70, lambda u, v: V(((u - .5) * 2.75, FY + (v - .5) * 3.0, -.10 + .02 * N.noise(V((u * 6, v * 6, 0))) + .05 * smooth(.8, 0, math.hypot((u - .5) * 2.75, (v - .5) * 3.0)))), sand, 1.2)
    kit.hearth((0, FY, -.05), .55, rock, 11, mat('poleno', 'bark', (.55, .5, .46), .9, .9), .06, 17, 230)
    for i in range(16): a, r = R(0, TAU), R(.75, 1.2); stone(f'varny{i}', (r * cos(a), FY + r * sin(a) * .95, -.06), R(.045, .085), rock, .75)
    # bidla nad ohněm se sušenými lososy
    def fish(name):
        out = [(0, .0), (.055, .02), (.090, .10), (.105, .24), (.095, .40), (.062, .54), (.030, .61), (.075, .70), (.078, .72)]
        def f(u, v): k = v * 8; i = min(7, int(k)); q = k - i; w = out[i][0] * (1 - q) + out[i + 1][0] * q; z = out[i][1] * (1 - q) + out[i + 1][1] * q; X = (u - .5) * 2 * w; return V((X, .030 * (1 - (abs(u - .5) * 2) ** 2) * (1 if v < .85 else .3) + .010 * sin(z * 8), -.02 - z))
        a = grid(name, 24, 40, f, flesh, .4, lambda u, v: (.62, .42, .36) if abs(u - .5) < .035 else (1 - .25 * abs(sin(v * 40)) * (abs(u - .5) * 2), ) * 3); b = grid(name + 'k', 24, 40, lambda u, v: f(u, v) + V((0, .006, 0)), fskin, .4); cr = rod(name + 't', [V((-.10, -.004, -.14)), V((0, -.012, -.15)), V((.10, -.004, -.14))], .0045, .004, peel, 6); c2 = rod(name + 't2', [V((-.10, -.004, -.38)), V((0, -.012, -.39)), V((.10, -.004, -.38))], .0045, .004, peel, 6)
        bpy.ops.object.select_all(action='DESELECT'); [q.select_set(True) for q in (b, cr, c2, a)]; bpy.context.view_layer.objects.active = a; bpy.ops.object.join(); a.hide_render = True; return a
    fs = [fish('ryba0'), fish('ryba1')]; HZ = 2.72
    for s in (-1, 1): rod(f'nos{s}', bend((s * 1.15, FY - 1.5, HZ + .06), (s * 1.15, FY + 1.6, HZ + .06), .004, 10), .040, .036, peel, 10, 1, .5); [cord(f'zaves{s}{q}', [V((s * 1.15, FY + q, HZ + .06)), V((s * 1.15, FY + q, zr(1.15) - .04))], .010, bast) for q in (-1.3, 1.4)]
    for j, y in enumerate(np.linspace(FY - 1.25, FY + 1.35, 6)):
        rod(f'bid{j}', bend((-1.45, y, HZ + .12), (1.45, y, HZ + .12), .006, 12), .024, .021, peel, 9, 1, .4)
        for x in np.arange(-1.22, 1.24, .215):
            if R(0, 1) < .80: o = copy(fs[int(R(0, 1.99))], (x + R(-.02, .02), y, HZ + .10), (R(-.05, .05), R(-.05, .05), R(-.35, .35) + (pi if R(0, 1) < .5 else 0)), R(.80, 1.02)); o.hide_render = False
    # pádla opřená o stěnu, mísy, rohož na sezení u ohně
    for i, (x, y, l) in enumerate([(4.86, -.95, .1), (4.84, -.74, .22), (-4.86, 1.35, -.1)]):
        s = 1 if x > 0 else -1; top = V((x, y + l, PH + 1.75)); bot = V((x - s * .34, y, PH + .05)); rod(f'padlo{i}', [top, top.lerp(bot, .3), top.lerp(bot, .62)], .017, .016, box, 9); d = (bot - top); grid(f'list{i}', 12, 30, lambda u, v: top + d * (.60 + v * .40) + V((0, (u - .5) * .17 * sin(pi * (.10 + .90 * v)) ** .55 * 1.0, 0)) + V((-.004, 0, 0)), box, .8)
    for i, (x, y, r, z) in enumerate([(-1.75, .55, .17, .0), (1.80, .35, .14, .0), (-3.30, .10, .13, PH + .04)]): lathe(f'misa{i}', [(0, 0), (r * .5, .005), (r * .92, r * .42), (r, r * .62), (r * .93, r * .60), (r * .78, r * .36), (0, r * .12)], bowl, (x, y, z), 44, .02, .4, (R(.85, 1.1),) * 3)
    for i, (x, y, t) in enumerate([(-2.05, 1.6, .1), (2.1, 2.0, -.08)]): grid(f'sed{i}', 40, 50, lambda u, v: V((x + (u - .5) * .85, y + (v - .5) * 1.35 + t * (u - .5), .02 + .006 * N.noise(V((u * 5, v * 5, i))))), barkm if i else reed, .6)
    robe('koznz', -1.9, -.55, .3, 1.0, 1.35, .0, skin, goat, 170000, .05, lambda x, y: .02, .8, .0010); kit.logs('drevo', (1.75, -1.35, 0), 1.35, 8, 1.0, mat('dr', 'bark', (.95, .74, .58), .9, .9), (.04, .075))
    outside('moss', (.50, .62, .40), start=7.6, hill=(.10, .18, .13), hills=(26, 60, 160)); sky((196, 52), 1.7, 1.7)
EYE = (.30, -2.55, 1.58); META = {'fire': (0, FY, .02), 'size': .80, 'hole': (0, FY, 4.5)}
if __name__ == '__main__':
    build(); a = sys.argv
    if a[1] == 'nahled': preview(a[2], EYE, tuple(float(v) for v in a[5].split(',')) if len(a) > 5 else (0, 2.6, 1.5), tuple(int(v) for v in a[3].split('x')), int(a[4]), 88)
    else: shoot(a[2], EYE, int(a[3]), int(a[4]), meta=META)
