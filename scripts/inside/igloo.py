"""Vnitřek sněhového domu Inuitů. Ověřené prvky: vyvýšené lůžko ze sněhu s kožešinami soba karibu, mastková lampa qulliq na tulení olej (světlo, teplo, vaření i sušení oděvu),
   okénko ze sladkovodního ledu, otvor v klenbě, vchod níž než lůžko (drží chlad dole).   python igloo.py nahled|celek … (viz tipi.py)"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
RD, HT = 2.25, 2.42; PLAT = .62                                              # poloměr, výška klenby, výška lůžka
def dome(a, e, k=0.): c = cos(e) ** .92 if e < pi / 2 else 0; return V(((RD + k) * c * sin(a), (RD + k) * c * cos(a), (HT + k) * sin(e)))
def build():
    kit.start(5)
    snow = mat('snih', None, (.86, .89, .93), .85, through=.54, vary=.05, grain=.8); joint = mat('spara', None, (.88, .91, .95), .9, through=.42); floor = mat('podlaha', None, (.80, .82, .86), .85, vary=.08, grain=1.); stonem = mat('mastek', 'slab', (.42, .43, .42), .5, .35, sat=.3, vary=.15); wood = mat('naplav', 'planks', (.74, .62, .5), .7, .4, sat=.7); sinew = mat('slacha', None, (.46, .38, .28), .8); skin = mat('kuze', 'skin', (1.35, 1.12, .86), .8, .35); dark = mat('tuleni', 'skin', (.30, .27, .25), .55, .3, sat=.4); bone = mat('kost', None, (.72, .66, .54), .5, vary=.12)
    ice = bpy.data.materials.new('led'); ice.use_nodes = True; b = ice.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.86, .95, 1, 1); b.inputs['Transmission Weight'].default_value = 1; b.inputs['Roughness'].default_value = .16; b.inputs['IOR'].default_value = 1.05; t = ice.node_tree; tr = t.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (.80, .92, 1, 1); mx = t.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .22; t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(b.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], t.nodes['Material Output'].inputs[0])
    caribou = fur('sob', (.16, .115, .085), (.50, .43, .36), .5); pale = fur('sobsvetly', (.34, .29, .24), (.74, .68, .60), .5); seal = fur('tulen', (.10, .09, .08), (.30, .28, .25), .3)
    # klenba: kvádry ve šroubovici, spáry zatřené sněhem prosvítají víc než kvádry
    WIN, DOOR = (pi, .80), .36
    grid('spary', 180, 60, lambda u, v: dome(u * TAU, v * 1.545, .045), joint, 1.4)
    k = 0; h = .186; at = 0.; win = None                                  # souvislá šroubovice: po jedné otočce vystoupí přesně o výšku kvádru
    while True:
        e0 = -.03 - h + h * at / TAU; ec = e0 + h / 2
        if ec > 1.50: break
        w = max(.30, min(.60, .33 / max(.12, cos(ec) * 1.02))) * R(.9, 1.1) if ec < 1.25 else TAU / 5.3; a0, a1 = at, at + w; at = a1; ac = ((a0 + a1) / 2) % TAU; ph, bul, off = R(0, 99), R(.008, .022), R(-.008, .010)
        if ec < -.12 or abs(ac - pi) < .17 and ec < DOOR - .02: continue        # vchod
        if win is None and abs(ac - pi) < .17 and abs(ec - WIN[1]) < h * .55: win = (a0, a1, e0, h); continue      # ledové okénko
        def f(u, v):
            x, y = min(1, max(0, u)), min(1, max(0, v)); edge = (4 * x * (1 - x)) ** .22 * (4 * y * (1 - y)) ** .22; a = a0 + (a1 - a0) * (.008 + x * .984); e = min(1.545, e0 + h * (a - a0) / TAU + h * (.010 + y * .980)); p = dome(a, e, .040 - off - (bul + .030) * edge); return p + p.normalized() * (.010 * N.noise(p * 4 + V((ph, 0, 0))) + .005 * N.noise(p * 15))
        grid(f'kvadr{k}', 14, 12, f, snow, 1.6, (R(.95, 1.02),) * 3); k += 1
    a0, a1, e0, h = win; grid('okno', 6, 6, lambda u, v: dome(a0 + .02 + (a1 - a0 - .04) * u, e0 + .012 + (h - .024) * v, .02), ice, 1)
    # podlaha, snížený vchod a chodba
    rough = lambda x, y: .022 * N.noise(V((x * 1.6, y * 1.6, 0))) + .010 * N.noise(V((x * 6, y * 6, 3)))
    def ground(x, y): return rough(x, y) - .42 * smooth(-1.25, -1.62, y) * smooth(.62, .46, abs(x))
    grid('zem', 90, 110, lambda u, v: V(((u - .5) * 4.8, -5.2 + v * 7.6, ground((u - .5) * 4.8, -5.2 + v * 7.6))), floor, 1.1)
    grid('chodba', 40, 30, lambda u, v: (lambda a: V((.50 * cos(a) * (1.04 if a else 1), -2.02 - v * 2.6, -.44 + 1.02 * sin(a) ** .8 + .012 * N.noise(V((a * 3, v * 9, 1))))))(pi * min(1, max(0, u))), snow, 1.0)
    grid('oblouk', 40, 6, lambda u, v: (lambda a: V(((.50 + .20 * v) * cos(a), -2.03 + .10 * sin(pi * v) * -1 + .30 * v * sin(a) * .35, -.44 + (1.02 + .20 * v) * max(0, sin(a)) ** .8)))(pi * u), snow, 1.0)
    # lůžko: sněhový stupeň přes zadní polovinu, vpředu po stranách odkládací stupně pro lampu a nádobí
    def edge(x): return .12 - .62 * smooth(.72, 1.02, abs(x)) + .02 * sin(x * 5)
    def plat(u, v):
        x = (u - .5) * 4.5; y0 = edge(x); s = v * 1.4
        if s < .3: t = s / .3; return V((x, y0 - .03 * (1 - t) + .02 * N.noise(V((x * 4, t * 3, 0))), -.03 + (PLAT + .02) * t))
        t = (s - .3) / 1.1; return V((x, y0 + .03 * smooth(0, .1, t) + t * 2.6, PLAT + .012 * N.noise(V((x * 3, t * 7, 5))) - .02 * smooth(.06, 0, t)))
    grid('luzko', 130, 70, plat, snow, 1.1)
    # kožešiny: spodní vrstva přes celé lůžko a přes hranu, navrch pokrývky
    kit.strands('klest', *(lambda n: (np.stack([rng.uniform(-1.5, 1.5, n), rng.uniform(.10, .3, n), np.full(n, PLAT + .02)], 1), np.stack([rng.uniform(-.5, .5, n), rng.uniform(-1, -.2, n), rng.uniform(-.1, .1, n)], 1), rng.uniform(.06, .15, n)))(900), fur('vetvicky', (.10, .07, .04), (.20, .16, .09), .6), .0016, 4, curl=.1)
    for i, (x, y, t, w, l, h, n, q, z) in enumerate([(-.95, .98, .08, 1.15, 1.75, caribou, 200000, .032, 0), (.05, 1.02, -.05, 1.2, 1.85, pale, 230000, .032, .02), (1.02, .96, -.10, 1.15, 1.7, caribou, 200000, .032, 0), (-.42, 1.35, .5, 1.1, 1.3, caribou, 170000, .034, .05), (.62, 1.42, -.45, 1.1, 1.2, pale, 160000, .034, .05)]):
        def base(X, Y, z=z): e = edge(X); return PLAT + .025 + z - (.30 * smooth(e + .02, e - .20, Y))
        robe(f'koz{i}', x, y, t, w, l, .0, skin, h, n, q, base, 1.1, .0008)
    # stočené pokrývky u stěny jako polštáře
    for i, (x, y, t) in enumerate([(-.7, 1.78, .1), (.55, 1.80, -.06)]):
        c, s = cos(t), sin(t); o = grid(f'role{i}', 60, 30, lambda u, v: (lambda a, r: V((x + (v - .5) * .95 * c - r * cos(a) * s, y + (v - .5) * .95 * s + r * cos(a) * c, PLAT + .20 + r * sin(a) * .8)))(u * TAU, .125 * (1 - .5 * abs(v * 2 - 1) ** 8) * (1 + .06 * sin(v * 9 + i))), skin); pelt(o, pale if i else caribou, 90000, .032, .0008, flow=(c, s, -.2), lay=.8)
    # qulliq: půlměsícová lampa z mastku na podstavci, knot podél rovné hrany, řada nízkých plamenů
    lx, ly, lz = -1.42, -.22, PLAT + .02; T = .55
    def loc(p): c, s = cos(T), sin(T); return V((lx + p[0] * c - p[1] * s, ly + p[0] * s + p[1] * c, lz + p[2]))
    for q in (-.17, .17): stone(f'podst{q}', loc((q, .02, .05)), .075, stonem, .8)
    def lamp(u, v):
        a = u * TAU; X = .29 * cos(a); Y = (.17 if sin(a) > 0 else .035) * abs(sin(a)) ** .8 * (1 if sin(a) > 0 else -1); q = [1.0, 1.03, 1.0, .93, .86, 0][min(5, int(v * 5))]; q2 = [1.0, 1.03, 1.0, .93, .86, 0][min(5, int(v * 5) + 1)]; h = [.0, .045, .062, .062, .036, .030]; t = v * 5 - int(v * 5); r = q + (q2 - q) * t; z = h[min(5, int(v * 5))] * (1 - t) + h[min(5, int(v * 5) + 1)] * t; return loc((X * r, Y * r, .10 + z))
    grid('qulliq', 72, 30, lamp, stonem, .5); oil = mat('olej', None, (.20, .13, .05), .08, spec=.7); grid('olej', 40, 6, lambda u, v: loc((.27 * v * cos(u * TAU), (.15 if sin(u * TAU) > 0 else .03) * v * abs(sin(u * TAU)) ** .8 * (1 if sin(u * TAU) > 0 else -1), .148)), oil)
    wick = mat('zar_knot', None, (.12, .07, .04), .9, glow=(1, .20, .03, 2.0)); w = cord('knot', [loc((X, -.026, .163)) for X in np.linspace(-.25, .25, 30)], .008, wick); w.lightgroup = 'fire'
    fl = mat('zar_plamen', None, (0, 0, 0), 1, spec=0, glow=(1, .40, .09, 15))
    for i, X in enumerate(np.linspace(-.24, .24, 31)):
        h = .020 + .016 * N.noise(V((X * 21, 2, 0))) + R(0, .008); o = lathe(f'plamen{i}', [(0, 0), (.0042, h * .25), (.0036, h * .55), (.0012, h * .88), (0, h)], fl, loc((X, -.026, .168)), 10, .05); o.lightgroup = 'fire'
    for i, X in enumerate((-.18, -.06, .06, .18)):
        l = bpy.data.lights.new(f'svetlo{i}', 'POINT'); l.energy = 8.5; l.color = (1, .55, .24); l.shadow_soft_size = .035; o = bpy.data.objects.new(l.name, l); o.location = loc((X, -.045, .215)); kit.sc.collection.objects.link(o); o.lightgroup = 'fire'; o.visible_camera = False
    # kamenný hrnec nad lampou a sušák, na něm palčáky a boty
    def box(u, v): a = u * TAU; X = .185 * (1 if cos(a) > 0 else -1) * abs(cos(a)) ** .28; Y = .085 * (1 if sin(a) > 0 else -1) * abs(sin(a)) ** .28; P = [(0, 0), (.86, 0), (.92, .05), (1.0, .115), (1.02, .122), (.93, .122), (.84, .05), (.8, .016), (0, .016)]; k = min(7, int(v * 8)); t = v * 8 - k; r = P[k][0] * (1 - t) + P[k + 1][0] * t; z = P[k][1] * (1 - t) + P[k + 1][1] * t; return loc((X * r, .02 + Y * r, .30 + z))
    grid('hrnec', 72, 32, box, stonem, .5, (.62, .60, .58))
    rack = 1.52
    for i, (p, q) in enumerate([((-.42, -.16, rack - lz), (.50, -.16, rack - lz)), ((-.42, .22, rack - lz), (.50, .22, rack - lz))]): rod(f'susak{i}', bend(loc(p), loc(q), .01, 8), .012, .011, wood, 9, 1, .4)
    for i, X in enumerate(np.linspace(-.36, .44, 11)): cord(f'mriz{i}', [loc((X, -.17, rack - lz + .012)), loc((X + .01, .03, rack - lz + .002)), loc((X, .23, rack - lz + .012))], .004, sinew)
    for i, (X, Y) in enumerate([(-.40, -.16), (.48, -.16), (-.40, .22), (.48, .22)]): rod(f'nohas{i}', bend(loc((X, Y, 0)), loc((X * .98, Y, rack - lz + .10)), .008, 8), .013, .011, wood, 9, .95, .4)
    for i, (X, Y) in enumerate([(-.15, -.03), (.15, -.03), (-.15, .07), (.15, .07)]): cord(f'zav{i}', [loc((X, Y, rack - lz)), loc((X * 1.06, Y, .42))], .0026, sinew)
    def mitt(name, p, t, s=1.):
        c, q = cos(t), sin(t); f = lambda u, v: (lambda a, w: p + V(((v - .5) * .24 * s * c - w * cos(a) * q, (v - .5) * .24 * s * q + w * cos(a) * c, .022 + .020 * sin(a) * (1 if v < .97 else .5) + .008 * sin(v * 5))))(u * TAU, .052 * s * (min(1, (1 - v) * 6) ** .5) * (1 - .22 * smooth(.35, .1, v))); return grid(name, 26, 22, f, dark, .5)
    for i, (X, Y, t) in enumerate([(-.25, .03, 1.4), (-.10, .04, 1.7), (.10, .02, 1.5)]): o = mitt(f'palcak{i}', loc((X, Y, rack - lz + .014)), T + t); pelt(o, seal, 26000, .012, .0006, flow=(0, 1, 0), lay=.9)
    # drobnosti: ulu, nůž na sníh zaražený ve stěně, dřevěná miska, vak
    p = V((1.40, -.30, PLAT + .03)); grid('ulu', 24, 4, lambda u, v: p + V(((.075 - .035 * v) * cos(pi * u), .0 + .012 * v, .002 + (.055 - .055 * v) * sin(pi * u) * .15 + (1 - v) * .0 + .001)) + V((0, -.05 * sin(pi * u) * (1 - v), 0)), stonem, .3); rod('ulud', [p + V((-.045, .02, .012)), p + V((0, .022, .014)), p + V((.045, .02, .012))], .011, .011, bone, 10)
    q = dome(2.12, .52, -.02); rod('nuz', [q + V((.10, 0, .02)), q + V((-.02, .0, .0)), q + V((-.14, 0, -.03))], .012, .013, bone, 10); lathe('miska', [(0, 0), (.09, .004), (.115, .045), (.12, .055), (.108, .054), (.085, .02), (0, .014)], wood, (1.62, -.02, PLAT + .02), 40, .03, .4)
    o = grid('vak', 48, 34, lambda u, v: (lambda a, r: V((1.55 + r * cos(a) * 1.1, .34 + r * sin(a) * .75, PLAT + .02 + v * .34 + .01 * sin(a * 3))))(u * TAU, .16 * sin(pi * min(1, .12 + v * .84)) ** .6), dark, .6); pelt(o, seal, 60000, .012, .0007, flow=(0, 0, -1), lay=.95); cord('vaks', [V((1.55 + .07 * cos(a), .34 + .05 * sin(a), PLAT + .335)) for a in np.linspace(0, TAU, 24)], .006, sinew)
    grid('stinitko', 8, 4, lambda u, v: V((.1 * 0 + .26 * sin(math.radians(196)) , .26 * cos(math.radians(196)) , HT + .22)) + V((.16 * v * cos(u * TAU), .16 * v * sin(u * TAU), 0)), snow)                       # slunce nesvítí větracím otvorem přímo dovnitř
    outside('snow', (1.02, 1.04, 1.08), hills=(7, 70, 180), hill=(.72, .78, .86), start=5.5, at=-.45); sky((196, 24), 1.05, .8)
EYE = (.16, -1.30, 1.40); META = {'hole': (.0, .12, 2.42), 'calm': 1}
if __name__ == '__main__':
    build(); a = sys.argv
    if a[1] == 'nahled': preview(a[2], EYE, tuple(float(v) for v in a[5].split(',')) if len(a) > 5 else (-.15, .9, .95), tuple(int(v) for v in a[3].split('x')), int(a[4]), 88)
    else: shoot(a[2], EYE, int(a[3]), int(a[4]), meta=META)
