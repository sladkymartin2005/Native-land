"""Vnitřek vigvamu (lesní národy východu a Velkých jezer): klenba z ohnutých mladých kmínků, venku březová kůra, uvnitř rohože z orobince, ohniště uprostřed, otvor pro kouř ve vrcholu,
   po stranách nízké lavice s kožešinami na sezení a spaní.   python wigwam.py nahled|celek … (viz tipi.py)"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
AX, AY, HT = 2.25, 2.75, 2.45                                                  # půdorys je mírně protáhlý, výška klenby
def shell(a, e, k=0.): c = max(0., cos(e)) ** .72; return V(((AX + k) * c * sin(a), (AY + k) * c * cos(a), (HT + k) * max(0, sin(e)) ** .92))
HE = 1.40                                                                       # odtud výš je otvor pro kouř
def build():
    kit.start(17)
    earth = mat('zem', 'soil', (.62, .52, .44), .95, .6, sat=.7, vary=.28); pole = mat('kmen', 'bark', (1.15, .94, .74), .85, .6, vary=.12, smoke=(1.7, 2.6, .5)); birch = mat('briza', 'birch', (1.0, .72, .46), .8, .4, through=.05, sat=1.05, vary=.15, smoke=(1.9, 2.6, .45)); reed = mat('rohoz', 'mat', (1.08, .92, .62), .85, .7, sat=.9, vary=.08, smoke=(1.7, 2.5, .3)); rush = mat('rohoz2', 'mat', (.86, .58, .36), .85, .7, sat=1.0); bast = mat('lyko', None, (.40, .29, .17), .85); rock = mat('kamen', 'cliff', (.56, .54, .53), .85, .8, sat=.3); skin = mat('kuze', 'skin', (1.2, .96, .70), .8, .35); bowl = mat('misa', 'planks', (.80, .56, .36), .5, .3); clayp = mat('nadoba', None, (.20, .125, .085), .75, vary=.25, grain=.5); hide = mat('dvere', 'hide', (.9, .74, .54), .85, .5, through=.05)
    bear = fur('medved', (.012, .009, .007), (.060, .040, .027), .38); deer = fur('jelen', (.20, .11, .06), (.44, .27, .15)); beaver = fur('bobr', (.05, .026, .014), (.20, .110, .060)); rabbit = fur('zajic', (.36, .31, .26), (.72, .67, .60), .5); fir = fur('jedle', (.018, .030, .012), (.055, .085, .030), .5)
    rough = lambda x, y: .016 * N.noise(V((x * .9, y * .9, 0))) + .007 * N.noise(V((x * 3.4, y * 3.4, 4)))
    grid('zem', 170, 190, lambda u, v: V(((u - .5) * 7, -4.6 + v * 8.4, rough((u - .5) * 7, -4.6 + v * 8.4))), earth, 1.9)
    DW, DH = .43, 1.42                                                        # dveře v čele
    ain = lambda a: abs((a % TAU) - pi)
    def gone(p): return p.y < -1.2 and abs(p.x) < DW and p.z < DH
    # březová kůra venku: pásy sešité z archů, přes sebe jako tašky
    k = 0; rows = [(-.03, .36), (.32, .72), (.68, 1.03), (.97, 1.24), (1.19, HE + .03)]
    for j, (e0, e1) in enumerate(rows):
        n = [16, 14, 11, 8, 6][j]
        for i in range(n):
            a0 = (i + .5 * (j % 2)) / n * TAU; w = TAU / n * 1.10; ph, q = R(0, 9), R(0, .02)
            mid = shell(a0 + w / 2, (e0 + e1) / 2)
            if ain(a0 + w / 2) < w * .5 and mid.z < DH: continue
            grid(f'kura{k}', 12, 10, lambda u, v: (lambda p: p if not gone(p) else V((DW * (1 if p.x > 0 else -1), p.y, p.z)))(shell(a0 + u * w, e0 + v * (e1 - e0), .10 + q + .012 * (i % 2) + .012 * sin(u * 6 + ph) + .010 * sin(v * 5 + ph))), birch, 1.5, (R(.80, 1.10),) * 3); k += 1
    # ohnuté kmínky: oblouky napříč a podél, spojené lýkem, vodorovné obruče
    def arch(name, f, r=.024): pts = [f(t) for t in np.linspace(0, 1, 44)]; rod(name, [p + V((R(-.004, .004), R(-.004, .004), 0)) for p in pts], r, r * .9, pole, 10, R(.85, 1.08), .5, knots=.07)
    lines = []
    for i, yy in enumerate(np.linspace(-.80, .80, 6)):
        f = lambda t, yy=yy: (lambda s, c: V((AX * c * math.sqrt(max(0, 1 - yy ** 2)) ** .8, AY * yy * .98, HT * (max(0, s) ** .92) * (1 - .34 * abs(yy) ** 2.4))))(sin(pi * t), (1 if cos(pi * t) > 0 else -1) * abs(cos(pi * t)) ** .72); lines.append(f); arch(f'napric{i}', f)
    for i, xx in enumerate((-.62, -.21, .21, .62)):
        f = lambda t, xx=xx: (lambda s, c: V((AX * xx, AY * c * math.sqrt(max(0, 1 - xx ** 2)) ** .8, .03 + HT * (max(0, s) ** .92) * (1 - .34 * abs(xx) ** 2.4))))(sin(pi * t), (1 if cos(pi * t) > 0 else -1) * abs(cos(pi * t)) ** .72); arch(f'podel{i}', f)
    for j, e in enumerate((.26, .52, .80, 1.08, 1.28, HE)):
        A = [a for a in np.linspace(pi + .2, pi + TAU - .2, 90)] if shell(pi, e).z < DH + .05 else list(np.linspace(0, TAU, 100)); rod(f'obruc{j}', [shell(a, e, -.012) for a in A], .019, .018, pole, 9, R(.85, 1.05), .5, knots=.06)
        for q in range(16): a = q / 16 * TAU + .1; p = shell(a, e, -.012); (ain(a) > .25) and cord(f'uz{j}{q}', [p + V((.030 * cos(t), .030 * sin(t), .016 * sin(t * 2.3))) for t in np.linspace(0, 2 * TAU, 26)], .0042, bast)
    for s in (-1, 1): rod(f'dv{s}', bend((s * DW, -AY * .985, -.05), (s * DW, -AY * .955, DH + .06), .006, 8), .030, .027, pole, 10, 1, .5)
    rod('dvn', bend((-DW - .1, -AY * .95, DH + .02), (DW + .1, -AY * .95, DH + .02), .004, 6), .028, .026, pole, 10, 1, .5)
    # rohože uvnitř: zavěšené mezi kmínky do výšky ramen, s barevnými pruhy z tmavších stvolů
    band = lambda v: (.52, .30, .18) if min(abs(v - q) for q in (.16, .22, .80, .86)) < .013 else (.70, .42, .22) if abs(v - .50) < .028 else (1, 1, 1)
    for i in range(7):
        a0 = pi + .24 + i * (TAU - .48) / 7; w = (TAU - .48) / 7 + .035; ph = R(0, 9)
        grid(f'zavroh{i}', 60, 60, lambda u, v: shell(a0 + u * w, .02 + v * .56, .035 + .010 * (i % 2) + .010 * sin(u * 9 + ph) + .012 * sin(v * 4 + ph)), reed, .62, lambda u, v: tuple(c * R(.94, 1.05) for c in band(v)))
    # lavice po obou stranách, vzadu úložný stupeň
    for s in (-1, 1):
        x0, x1 = 1.02, 1.98; ya, yb = -1.25, 1.45; Z = .30
        for x in (x0, x1): rod(f'lh{s}{x}', bend((s * x, ya * (1 if x < 1.5 else .78), Z), (s * x, yb * (1 if x < 1.5 else .78), Z), .004, 10), .032, .030, pole, 10, 1, .5)
        for q in np.linspace(ya + .1, yb - .1, 4): rod(f'ln{s}{q}', [(s * x0, q, -.05), (s * x0, q, Z)], .032, .030, pole, 9, .95, .4)
        for j in range(26): y = ya + .06 + j * (yb - ya - .12) / 25; g = 1 - .22 * abs(y / 1.45) ** 3; cord(f'lp{s}{j}', [V((s * (x0 - .05), y, Z + .03)), V((s * (x0 + x1) / 2, y + .01, Z + .022)), V((s * x1 * g, y * .9, Z + .03))], .013, pole)
        n1 = 2600; ro = np.stack([s * rng.uniform(x0 - .02, x1 * .92, n1), rng.uniform(ya, yb, n1), np.full(n1, Z + .045)], 1); g = rng.uniform(0, TAU, n1); kit.strands(f'chvoj{s}', ro, np.stack([np.cos(g), np.sin(g), rng.uniform(-.05, .2, n1)], 1), rng.uniform(.05, .12, n1), fir, .0016, 4, curl=.12)
        grid(f'lr{s}', 50, 70, lambda u, v: V((s * (x0 - .03 + u * (x1 * (1 - .20 * abs((v - .5) * 2) ** 3) - x0 + .02)), ya + .05 + v * (yb - ya - .1), Z + .072 + .006 * N.noise(V((u * 4, v * 9, s))) - .02 * smooth(.04, 0, u))), rush, .5, (R(.95, 1.05),) * 3)
    flat = lambda x, y: .385
    for i, (x, y, t, w, l, h, n, q) in enumerate([(-1.48, .42, .04, .92, 1.62, bear, 200000, .050), (1.46, .55, -.05, .92, 1.6, deer, 170000, .024), (-1.42, -.78, .1, .82, .92, beaver, 130000, .026), (1.44, -.72, -.08, .84, .95, bear, 130000, .048)]): robe(f'koz{i}', x, y, t, w, l, .0, skin, h, n, q, flat, .9, .0009)
    for i, (x, y, h) in enumerate([(-1.52, 1.18, rabbit), (1.50, 1.20, beaver)]): o = grid(f'role{i}', 50, 26, lambda u, v: (lambda a, r: V((x + (v - .5) * .66, y + r * cos(a), .50 + r * sin(a) * .85)))(u * TAU, .105 * (1 - .6 * abs(v * 2 - 1) ** 8)), skin); pelt(o, h, 80000, .026, .0008, flow=(1, 0, -.2), lay=.7)
    # u ohně: rohož na sezení, kotlík z kůry a hrnec, nádoby
    grid('sedroh', 50, 60, lambda u, v: V((-.42 + u * .95, 1.18 + v * .78, .016 + .006 * N.noise(V((u * 5, v * 5, 0))))), reed, .62, lambda u, v: band(v))
    kit.hearth((0, .05, 0), .37, rock, 8, mat('poleno', 'bark', (.55, .5, .46), .9, .9), .05, 12, 52); [stone(f'tk{a:.1f}', (.60 + .11 * cos(a), -.16 + .11 * sin(a), .045), .065, rock, .9) for a in (.4, 2.5, 4.6)]; pot('hrnec', (.60, -.16, .085), .145, clayp, (1, .9, .8), collar=True)
    def makuk(name, at, w, d, h, t, tn=1.):                                     # skládaná nádoba z březové kůry, u okraje prošitá kořínky
        c, s = cos(t), sin(t); at = V(at)
        def f(u, v): a = u * TAU; e = .22 + .55 * v; X = w / 2 * (1.16 - .24 * v) * (1 if cos(a) > 0 else -1) * abs(cos(a)) ** e; Y = d / 2 * (1.16 - .30 * v) * (1 if sin(a) > 0 else -1) * abs(sin(a)) ** e; return at + V((X * c - Y * s, X * s + Y * c, v * h))
        grid(name, 72, 16, f, birch, .7, (tn, tn * .95, tn * .88)); grid(name + 'd', 72, 16, lambda u, v: at + (f(u, v) - at) * .97 + V((0, 0, .002)), birch, .7, (.6, .5, .4)); cord(name + 'o', [f(u, .985) for u in np.linspace(0, 1, 60)], .0085, bast, (.8, .6, .45)); [cord(f'{name}s{i}', [f(u, .985) * 1 + V((0, 0, .010)), f(u + .004, .93)], .0022, bast) for i, u in enumerate(np.linspace(0, 1, 46)[:-1])]
    for i, a in enumerate([((-.42, 2.18, .0), .42, .34, .40, .1, 1.1), ((.18, 2.28, .0), .34, .28, .30, -.2, .95), ((.66, 2.10, .0), .28, .24, .24, .3, 1.15), ((-.92, 1.98, .0), .26, .22, .22, .5, 1.), ((-.60, -.52, .0), .24, .20, .13, .4, 1.1)]): makuk(f'mak{i}', *a)
    for i, (x, y, r) in enumerate([(-.74, -.16, .13), (.30, 1.42, .11)]): lathe(f'misa{i}', [(0, 0), (r * .5, .005), (r * .92, r * .42), (r, r * .62), (r * .93, r * .60), (r * .78, r * .36), (0, r * .12)], bowl, (x, y, .02), 40, .02, .4, (R(.85, 1.1),) * 3)
    kit.logs('drevo', (.98, -1.78, 0), 1.2, 5, .62, pole)
    # svazky sušených bylin a pletený vak pod klenbou
    for i, (x, y) in enumerate([(-.9, .6), (-.72, .95), (.85, .8), (1.02, .35), (.62, 1.25)]):
        z = shell(math.atan2(x / AX, y / AY), math.acos(min(1, math.hypot(x / AX, y / AY)) ** (1 / .72))).z - .06; cord(f'bs{i}', [V((x, y, z)), V((x, y, z - .14))], .004, bast); n1 = 320; g = rng.uniform(0, TAU, n1); q = rng.uniform(.0, .30, n1); kit.strands(f'byl{i}', np.stack([x + .012 * np.cos(g), y + .012 * np.sin(g), np.full(n1, z - .13)], 1), np.stack([np.cos(g) * q, np.sin(g) * q, -np.ones(n1)], 1), rng.uniform(.16, .30, n1), fur(f'bylina{i}', (.12, .10, .04), (.26, .22, .09) if i % 2 else (.30, .20, .10), .6), .0016, 5, curl=.12)
    grid('zavd', 50, 40, lambda u, v: V((-DW - .04 + .30 * u, -AY * .93 + .045 * sin(u * 17) * (.4 + .6 * v), DH + .03 - v * 1.38 + .05 * sin(u * 3))), hide, uv=lambda u, v: (.3 + u * .2, .2 + v * .35))
    outside('litter', (.70, .66, .48), start=4.6, hill=(.16, .24, .11), hills=(16, 40, 120)); sky((214, 60), 1.4, 1.5)
EYE = (.06, -1.60, 1.26); META = {'fire': (0, .05, .07), 'size': .50, 'hole': (0, 0, 2.45)}
if __name__ == '__main__':
    build(); a = sys.argv
    if a[1] == 'nahled': preview(a[2], EYE, tuple(float(v) for v in a[5].split(',')) if len(a) > 5 else (0, .9, .85), tuple(int(v) for v in a[3].split('x')), int(a[4]), 88)
    else: shoot(a[2], EYE, int(a[3]), int(a[4]), meta=META)
