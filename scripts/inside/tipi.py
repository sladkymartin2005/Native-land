"""Vnitřek týpí Plání: ohniště uprostřed, lůžka z bizoních kožešin podél stěn, vrbová opěradla, závěs za tyčemi, kouřový otvor nahoře. Dveře míří na jih v souřadnicích scény (−Y)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit
def build():
    kit.start(11); RB, H, OFF = 2.75, 4.55, .28                                   # poloměr dole, výška vrcholu, naklonění dozadu
    apex = V((0, -OFF, H)); hide = mat('plast', 'hide', (1.02, .92, .78), .8, .5, through=.34, smoke=(2.6, 4.3, .62)); wood = mat('tyc', 'planks', (1.25, 1.06, .82), .7, .35, smoke=(2.4, 4.4, .72)); lin = mat('zaves', 'hide', (.98, .86, .68), .85, .5, through=.10, vary=.10); bagm = mat('vak', 'skin', (1.42, 1.22, .94), .85, .35, vary=.12)
    earth = mat('zem', 'clay', (.60, .50, .42), .95, .7, sat=.75, vary=.30); rock = mat('kamen', 'cliff', (.62, .60, .60), .8, .8, sat=.35); wil = mat('vrba', 'mat', (.95, .74, .5), .6, .2, sat=.8); sinew = mat('slacha', None, (.42, .33, .22), .8); raw = mat('surovice', 'skin', (1.75, 1.5, 1.08), .55, .35, vary=.10); bark = mat('kura', 'bark', (.8, .72, .64), .9, .9); iron = mat('kov', 'slab', (.28, .25, .23), .45, .25, sat=.3, spec=.6)
    skin = mat('ruse', 'skin', (.9, .72, .52), .9, .4); bison = fur('bizon', (.050, .029, .017), (.27, .155, .080)); calf = fur('tele', (.07, .036, .016), (.33, .17, .075)); elk = fur('jelen', (.13, .08, .045), (.42, .30, .19))
    ph = V((3.1, 7.7, 0)); rough = lambda x, y: .018 * N.noise(V((x * 2.1, y * 2.1, 0)) + ph) + .006 * N.noise(V((x * 9, y * 9, 1)))
    grid('zem', 150, 150, lambda u, v: V(((u - .5) * 14, (v - .5) * 14, rough((u - .5) * 14, (v - .5) * 14) - .02 * smooth(2.7, 3.4, math.hypot((u - .5) * 14, (v - .5) * 14)))), earth, 2.4)
    rim = lambda a, z, k=1.: V((RB * k * sin(a), -RB * k * cos(a) * 1.02, 0)).lerp(apex, z / H)                 # a = 0 ve dveřích
    # plášť: napnutý mezi tyčemi, prohnutý dovnitř; dveřní otvor vpředu a kouřový otvor nad ním
    n = 15; A = [(i + .5) / n * TAU for i in range(n)]
    def cover(u, v):
        a = .115 + u * (TAU - .23); z = .02 + v * 3.72; k = 1 + .012 - .030 * sin(pi * (((a / TAU * n) - .5) % 1)) ** 1.5 * (1 - .4 * v) + .006 * N.noise(V((a * 6, z * 3, 2))); p = rim(a, z, k); return p
    grid('plast', 260, 90, cover, hide, uv=lambda u, v: (u * 2, .02 + v * .9))
    # přední šev nad dveřmi: okraje kůže sepnuté dřevěnými kolíčky
    for s in (-1, 1): grid(f'sev{s}', 6, 60, lambda u, v, s=s: rim(s * (.125 - .14 * u) * 1.0, 1.42 + v * 1.62, 1.016 + .004 * s), hide, uv=lambda u, v: (.3 + u * .04, .4 + v * .4))
    for i in range(9): z = 1.52 + i * .175; p = rim(0, z, 1.03); rod(f'kolik{i}', bend(p + V((-.10, 0, R(-.01, .01))), p + V((.10, 0, R(-.01, .01))), .01, 4), .005, .0045, wood, 7)
    # kouřové klapky a jejich tyče venku
    for s in (-1, 1):
        a0 = rim(s * .15, 3.05, 1.02); b0 = rim(s * .3, 3.74, 1.05)
        grid(f'klapka{s}', 14, 14, lambda u, v, s=s: a0.lerp(b0, v) + V((s * .46 * u * (.35 + .65 * v), -.34 * u, .10 * u * v + .02 * sin(u * 7 + v * 5))), hide, uv=lambda u, v: (.1 + u * .1, .75 + v * .2))
        rod(f'vnejsi{s}', bend((s * 1.9, -3.2, 0), a0.lerp(b0, .95) + V((s * .42, -.3, .1)), .006, 12), .03, .02, wood)
    # závěs dveří odhrnutý ke straně, venku
    grid('dvere', 24, 24, lambda u, v: rim(-.12 - .22 * u, .10 + (1 - v) * 1.30 + .0, 1.06) + V((0, -.03 - .05 * abs(sin(u * 9 + .8)) * v, 0)), hide, uv=lambda u, v: (.6 + u * .1, .3 + v * .3))
    for i, a in enumerate(A):                                                       # tyče, u vrcholu se kříží a pokračují ven
        p, q = rim(a, 0, .985), apex + V((.05 * cos(a * 3), .05 * sin(a * 5), 0)); e = p + (q - p) * 1.24; rod(f'tyc{i}', bend(p + (p - q) * .02, e, .0035, 22), .040 + .006 * sin(i * 2.3), .021, wood, 12, R(.8, 1.08), .55, knots=.045)
    for k in range(9): cord(f'uvaz{k}', [apex + V(((.085 + .006 * k) * cos(t), (.085 + .006 * k) * sin(t), -.05 + k * .011 + .008 * sin(t * 3))) for t in np.linspace(0, TAU, 26)], .007, sinew)
    # závěs uvnitř: přivázaný k šňůře na tyčích, mezi nimi mírně prověšený, dole přehnutý na zem
    Z = 1.52
    def liner(u, v):
        a = .20 + u * (TAU - .40); t = ((a / TAU * n) - .5) % 1; z = v * (Z - .05 * sin(pi * t)); fold = .016 * sin(a * 31 + 2 * sin(a * 7)) * (1 - .35 * v) + .010 * sin(a * 57 + 3); p = rim(a, z, .932 - .010 * sin(pi * t) * (1 - v)); d = V((p.x, p.y, 0)).normalized(); return p + d * fold + (-d) * .17 * max(0, 1 - v * 9) ** 1.4 + V((0, 0, .012))
    grid('zaves', 420, 60, liner, lin, uv=lambda u, v: (.13 + u * 2.6, .14 + v * .34))
    cord('snura', [rim(a, Z + .015 - .02 * sin(pi * (((a / TAU * n) - .5) % 1)), .945) for a in np.linspace(.2, TAU - .2, 220)], .0055, sinew)
    for a in A[0:]:
        if .2 < a < TAU - .2: p = rim(a, Z + .01, .955); cord(f'pout{a:.2f}', [p + V((.03 * cos(t), .03 * sin(t), .02 * sin(t * 2))) for t in np.linspace(0, TAU, 12)], .005, sinew)
    # ohniště kousek za středem, tam kde nad ním otvor táhne kouř
    F = (0, .12, .0); kit.hearth(F, .36, rock, 9, bark, .05, 13, 62)
    # kotlík na trojnožce
    top = V((.0, .12, 1.46)); T = [(.78, -.28), (-.70, -.42), (-.06, 1.02)]
    for i, (x, y) in enumerate(T): d = V((F[0] + x, F[1] + y, 0)); rod(f'troj{i}', bend(d, top + (top - d) * .09 + V((.02 * i, 0, 0)), .008, 10), .019, .014, bark, 9, .9, .4)
    cord('retez', [top + V((0, 0, -.02)), top + V((.004, 0, -.45)), V((0, .12, .86))], .004, iron); kettle((0, .12, .53), .155, iron); cord('drzadlo', [V((.155 * cos(t), .12, .735 + .125 * sin(t))) for t in np.linspace(0, pi, 18)], .005, iron)
    # lůžka: dvě po stranách, jedno vzadu; pod kožešinami sušená tráva
    straw = fur('slama', (.20, .13, .06), (.36, .25, .12), .6)
    beds = [(-1.72, .28, .06, .92, 1.95, bison), (1.72, .22, -.06, .92, 1.95, bison), (.02, 1.86, pi / 2, .86, 1.9, calf)]
    for i, (x, y, t, w, l, h) in enumerate(beds):
        c, s = cos(t), sin(t)
        def mound(X, Y, x=x, y=y, c=c, s=s, w=w, l=l): dx, dy = X - x, Y - y; u, v = abs(dx * c + dy * s) / (w * .53), abs(-dx * s + dy * c) / (l * .53); return .10 * smooth(1.08, .62, (u ** 3 + v ** 3) ** (1 / 3))
        # suchá tráva pod kožešinou, stébla vyčnívají po stranách
        N1 = 2600; e = rng.uniform(0, TAU, N1); rr = rng.uniform(.93, 1.06, N1); px, py = np.sign(np.cos(e)) * np.abs(np.cos(e)) ** .45 * w * .52 * rr, np.sign(np.sin(e)) * np.abs(np.sin(e)) ** .45 * l * .52 * rr; root = np.stack([x + px * c - py * s, y + px * s + py * c, np.full(N1, .012) + rng.uniform(0, .03, N1)], 1); g = rng.uniform(0, TAU, N1)
        strands(f'seno{i}', root, np.stack([np.cos(g), np.sin(g), rng.uniform(-.02, .22, N1)], 1), rng.uniform(.08, .24, N1), straw, .0014, 5, curl=.10)
        robe(f'kuze{i}', x, y, t, w, l, .0, skin, h, 260000 if h is bison else 200000, .066 if h is bison else .034, mound, 1.0, .0008)
        # druhá kožešina srolovaná u nohou jako přikrývka
        e = -1 if i < 2 else 1; q = l * .36 * e; cx, cy = x - q * s, y + q * c
        if i < 2: ph2 = R(0, 9); o = grid(f'role{i}', 110, 30, lambda u, v: (lambda a, k: V((cx + (v - .5) * w * .86 * c - (k * cos(a)) * s, cy + (v - .5) * w * .86 * s + (k * cos(a)) * c, .215 + k * sin(-a) * .86 + .01 * sin(v * 7 + ph2))))(u * TAU * 2.6 + .4, (.036 + .082 * u) * (1 + .08 * sin(u * TAU * 5 + v * 5) + .05 * sin(v * 11 + ph2))), skin); pelt(o, elk, 90000, .024, .0007, flow=(-s, c, 0), lay=.7)
    # opěradla v hlavách postranních lůžek (blíž ke dveřím a vzadu)
    for i, (f, h, t) in enumerate([((-1.52, 1.02, .17), (-1.36, 1.62, 1.18), 0), ((1.52, .98, .17), (1.34, 1.58, 1.18), 0)]):
        f, h = V(f), V(h); d = (h - f); d.z = 0; d.normalize(); side = V((-d.y, d.x, 0)); willow(f'operadlo{i}', f, h, .66, .40, wil, sinew, 58, .07)
        for k, g in enumerate([h * 1 + d * .42 + side * .0, f.lerp(h, .55) + side * .40 + d * .16, f.lerp(h, .55) - side * .40 + d * .16]): g = V((g.x, g.y, 0)); rod(f'noha{i}{k}', bend(g, h + (h - g).normalized() * .10, .006, 8), .013, .010, bark, 8, .95, .3)
    # torby ze surové kůže u stěny, složené jako obálka
    def parf(k, x, y, t, w=.62, h=.36, d=.10, lean=.28, z=0.):
        c, s = cos(t), sin(t); q = R(0, 9)
        def f(u, v): a = u * TAU; px = abs(cos(a)) ** .35 * (1 if cos(a) > 0 else -1) * w / 2; py = abs(sin(a)) ** .6 * (1 if sin(a) > 0 else -1) * d / 2 * (sin(pi * min(1, max(0, .06 + v * .9))) ** .5) * (1 + .15 * sin(px * 9 + q)); zz = v * h; X, Y = px, py + lean * zz; return V((x + X * c - Y * s, y + X * s + Y * c, z + zz * (1 - lean * .25) + .012))
        o = grid(f'torba{k}', 48, 16, f, raw, 1.1, (R(.85, 1.05),) * 3)
        for e in (-.24, .24): cord(f'remen{k}{e}', [f((.25 + e * (.62 / w) * .5 * -1) , .97) , f(.25 - e * .31, .5) + V((s * .012, -c * .012, 0)), f(.25 - e * .31, .06)], .006, sinew)
    parf(0, -.80, 2.22, .34, z=.0); parf(1, .86, 2.18, -.36); parf(2, -.98, 2.05, .46, .5, .3, .09, .5, .0)
    # měkké vaky zavěšené na tyčích
    for i, (a, z, w, h, t) in enumerate([(2.42, 1.30, .26, .34, (.92, .72, .5)), (3.9, 1.34, .30, .30, (.75, .58, .42)), (1.72, 1.28, .22, .30, (1, .82, .6))]):
        p = rim(a, z, .915); d = V((p.x, p.y, 0)).normalized(); e = V((-d.y, d.x, 0)); q = R(0, 9)
        prof = lambda v: .20 + .80 * smooth(0, .34, v) - .10 * smooth(.8, 1, v)                    # stažené hrdlo na řemínku, dole rovný šev s třásněmi
        def bag(b, v, k=1.): th = (.012 + .062 * sin(pi * min(1, v * 1.02)) ** .7) * k; return p + e * (cos(b) * w / 2 * prof(v) + .008 * sin(v * 9 + q)) - d * (.055 + sin(b) * th + .010 * sin(b * 7 + q) * (1 - v)) + V((0, 0, .03 * smooth(.12, 0, v) - v * h))
        grid(f'vak{i}', 48, 26, lambda u, v: bag(u * TAU, v), bagm, .7, t); cord(f'hrdlo{i}', [bag(a, .10, 1.05) for a in np.linspace(0, TAU, 30)], .004, sinew, .7)
        for k in range(22): b = bag(0, 1) .lerp(bag(pi, 1), k / 21); cord(f'trasen{i}{k}', [b, b + V((R(-.006, .006), R(-.006, .006), -.05)), b + V((R(-.012, .012), R(-.012, .012), -R(.08, .11)))], .0018, bagm, t)
        cord(f'zavesv{i}', [p + e * .05 - d * .05, rim(a, z + .16, .96), p - e * .05 - d * .05], .005, sinew)
    # dřevo u dveří, vydlabaná mísa, koš, lžíce
    kit.logs('drevo', (1.30, -1.42, .0), 1.02, 5, .52, bark); bowl = mat('misa', 'planks', (.75, .5, .3), .5, .3)
    lathe('misa', [(0, .0), (.07, .004), (.13, .05), (.15, .085), (.14, .088), (.12, .055), (.05, .022), (0, .02)], bowl, (-.62, -.52, .015), 40, .02); lathe('misa2', [(0, .0), (.06, .004), (.11, .045), (.125, .07), (.116, .072), (.09, .04), (0, .02)], bowl, (.60, .66, .015), 36, .025, tone=(1.2, 1, .8))
    # u dveří: kožešina na sezení, měkké mokasíny, měch na vodu
    robe('predlozka', .92, -.82, .5, .95, 1.25, .0, skin, calf, 150000, .03, lambda x, y: 0., .7, .0008); robe('predlozka2', -.95, -.98, -.35, .85, 1.15, .0, skin, elk, 130000, .022, lambda x, y: 0., .7, .0007)
    for k, (x, y, t) in enumerate([(-1.52, -1.30, .5), (-1.40, -1.36, .34)]):
        c, s = cos(t), sin(t); grid(f'mokasin{k}', 26, 30, lambda u, v: (lambda a, e: V((x + (e - .5) * .26 * c - .045 * (.55 + .5 * sin(pi * min(1, e * 1.05 + .12))) * cos(a) * s, y + (e - .5) * .26 * s + .045 * (.55 + .5 * sin(pi * min(1, e * 1.05 + .12))) * cos(a) * c, .012 + max(0, sin(a)) * (.030 + .055 * smooth(.62, .1, e)) * (1 if e > .42 or abs(cos(a)) > .45 else .45))))(u * TAU, .02 + v * .96), bagm, .6, (.82, .66, .46))
    outside('turf', (.62, .62, .42)); sky((158, 46), 1.0, 1.0)
EYE = (0.02, -1.52, 1.18); META = {'fire': (0, .12, .07), 'size': .52, 'hole': (.0, .55, 4.6)}                      # odkud se díváme, kde a jak velký je oheň, kudy odchází kouř
if __name__ == '__main__':
    build(); a = sys.argv
    if a[1] == 'nahled': preview(a[2], EYE, tuple(float(v) for v in a[5].split(',')) if len(a) > 5 else (0, .9, .95), tuple(int(v) for v in a[3].split('x')), int(a[4]), 84)
    else: shoot(a[2], EYE, int(a[3]), int(a[4]), meta=META)
