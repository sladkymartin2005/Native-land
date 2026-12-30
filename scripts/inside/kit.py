"""Společné díly pro vnitřky obydlí (scripts/inside/*.py): materiály z povrchů aplikace, kůly, kůže, rohože, srst, ohniště, nádoby a vykreslení.
   Obraz počítá Blender (Cycles, sledování paprsků) do dvou vrstev: denní světlo zvenku a světlo ohně. Aplikace je sčítá podle denní doby a oheň nechává mihotat."""
import bpy, json, math, os, sys, time, numpy as np
from mathutils import Vector as V, Matrix, Euler
from mathutils import noise as N
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); TEX = ROOT + '/media/camera/'
sin, cos, pi, TAU = math.sin, math.cos, math.pi, 2 * math.pi
rng = np.random.default_rng(7); R = lambda a, b: float(rng.uniform(a, b))
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
sc = None

def start(seed=7):
    global sc, rng
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; rng = np.random.default_rng(seed); sc.render.engine = 'CYCLES'
    for n in ('day', 'fire'): g = sc.view_layers[0].lightgroups.add(name=n) if hasattr(sc.view_layers[0].lightgroups, 'add') else None
    return sc

# ---------- materiály ----------
IMG = {}
def image(n, data=False):
    k = (n, data)
    if k not in IMG: i = bpy.data.images.load(TEX + n + '.webp', check_existing=False); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; IMG[k] = i
    return IMG[k]
def upright(new, L, rgb):
    """v modrém kanálu map povrchu je v aplikaci výška, ne směr: třetí složku směru je třeba dopočítat z prvních dvou, jinak vznikají černé skvrny"""
    def m(op, a, b=None, k=None):
        n = new('ShaderNodeMath'); n.operation = op; L(a, n.inputs[0])
        if b is not None: L(b, n.inputs[1])
        if k is not None: n.inputs[1].default_value = k
        return n.outputs[0]
    s = new('ShaderNodeSeparateColor'); L(rgb, s.inputs[0]); q = [m('POWER', m('ABSOLUTE', m('SUBTRACT', m('MULTIPLY', x, k=2), k=1)), k=2) for x in s.outputs[:2]]
    z = m('ADD', m('MULTIPLY', m('SQRT', m('MAXIMUM', m('SUBTRACT', m('ADD', m('MULTIPLY', q[0], k=-1), k=1), q[1]), k=.05)), k=.5), k=.5); j = new('ShaderNodeCombineColor'); L(s.outputs[0], j.inputs[0]); L(s.outputs[1], j.inputs[1]); L(z, j.inputs[2]); return j.outputs[0]
def mat(name, tex=None, tone=(1, 1, 1), rough=.85, bump=.6, through=0, scale=1, sat=1, spec=.25, glow=None, vary=0, turn=0, smoke=0, grain=0):
    """tex = povrch z aplikace, tone = násobek barvy, through = prosvítání, vary = skvrnitost, smoke = očazení směrem nahoru (výška v m, kde začíná)"""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes.get('Principled BSDF'); out = t.nodes.get('Material Output'); L = t.links.new; new = t.nodes.new
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec
    if tex:
        uv = new('ShaderNodeUVMap'); mp = new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, 1) if not isinstance(scale, tuple) else (*scale, 1); mp.inputs['Rotation'].default_value[2] = turn; L(uv.outputs[0], mp.inputs[0])
        i = new('ShaderNodeTexImage'); i.image = image(tex); L(mp.outputs[0], i.inputs[0]); col = i.outputs[0]
        n = new('ShaderNodeTexImage'); n.image = image(tex + '-n', True); L(mp.outputs[0], n.inputs[0]); nm = new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = bump; L(upright(new, L, n.outputs[0]), nm.inputs['Color']); L(nm.outputs[0], b.inputs['Normal'])
    else:
        c = new('ShaderNodeRGB'); c.outputs[0].default_value = (1, 1, 1, 1); col = c.outputs[0]
        if grain:                                                      # zrnitý povrch bez obrázku (sníh, omítka): hrubé stopy a jemné zrno
            ge = new('ShaderNodeNewGeometry'); h0 = None
            for sc_, k, det in ((9, .010, 6), (150, .0012, 3)): no = new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = sc_; no.inputs['Detail'].default_value = det; L(ge.outputs['Position'], no.inputs['Vector']); bu = new('ShaderNodeBump'); bu.inputs['Strength'].default_value = grain; bu.inputs['Distance'].default_value = k; L(no.outputs[0], bu.inputs['Height']); (h0 and L(h0, bu.inputs['Normal'])); h0 = bu.outputs[0]
            L(h0, b.inputs['Normal'])
    h = new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = sat; L(col, h.inputs['Color']); col = h.outputs[0]
    mu = new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs['Factor'].default_value = 1; L(col, mu.inputs['A']); mu.inputs['B'].default_value = (*tone, 1); col = mu.outputs['Result']
    if vary:
        ge = new('ShaderNodeNewGeometry'); no = new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 2.3; no.inputs['Detail'].default_value = 5; L(ge.outputs['Position'], no.inputs['Vector'])
        ma = new('ShaderNodeMapRange'); ma.inputs['From Min'].default_value = .3; ma.inputs['From Max'].default_value = .7; ma.inputs['To Min'].default_value = 1 - vary; ma.inputs['To Max'].default_value = 1 + vary; L(no.outputs[0], ma.inputs[0]); q = new('ShaderNodeVectorMath'); q.operation = 'SCALE'; L(col, q.inputs[0]); L(ma.outputs[0], q.inputs['Scale']); col = q.outputs[0]
    if smoke:
        ge = new('ShaderNodeNewGeometry'); se = new('ShaderNodeSeparateXYZ'); L(ge.outputs['Position'], se.inputs[0]); ma = new('ShaderNodeMapRange'); ma.interpolation_type = 'SMOOTHSTEP'; ma.inputs['From Min'].default_value = smoke[0]; ma.inputs['From Max'].default_value = smoke[1]; ma.inputs['To Min'].default_value = 0; ma.inputs['To Max'].default_value = smoke[2]; L(se.outputs[2], ma.inputs[0])
        q = new('ShaderNodeMix'); q.data_type = 'RGBA'; L(ma.outputs[0], q.inputs['Factor']); L(col, q.inputs['A']); q.inputs['B'].default_value = (.035, .026, .02, 1); col = q.outputs['Result']
    at = new('ShaderNodeAttribute'); at.attribute_name = 'tone'; q = new('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = 'MULTIPLY'; L(at.outputs['Alpha'], q.inputs['Factor']); L(col, q.inputs['A']); L(at.outputs['Color'], q.inputs['B']); col = q.outputs['Result']
    L(col, b.inputs['Base Color'])
    if through:
        tr = new('ShaderNodeBsdfTranslucent'); L(col, tr.inputs[0]); mx = new('ShaderNodeMixShader'); mx.inputs[0].default_value = through; L(b.outputs[0], mx.inputs[1]); L(tr.outputs[0], mx.inputs[2]); L(mx.outputs[0], out.inputs[0])
    if glow: b.inputs['Emission Color'].default_value = (*glow[:3], 1); b.inputs['Emission Strength'].default_value = glow[3]
    return m
def fur(name, root, tip, rough=.42, through=.2):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; L = t.links.new; new = t.nodes.new; b = t.nodes.get('Principled BSDF'); h = new('ShaderNodeHairInfo'); r = new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*root, 1); r.color_ramp.elements[1].color = (*tip, 1); L(h.outputs['Intercept'], r.inputs[0])
    ran = new('ShaderNodeMapRange'); ran.inputs['To Min'].default_value = .62; ran.inputs['To Max'].default_value = 1.35; L(h.outputs['Random'], ran.inputs[0]); s = new('ShaderNodeVectorMath'); s.operation = 'SCALE'; L(r.outputs[0], s.inputs[0]); L(ran.outputs[0], s.inputs['Scale']); ge = new('ShaderNodeNewGeometry'); no = new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 7; no.inputs['Detail'].default_value = 4; L(ge.outputs['Position'], no.inputs['Vector']); mr = new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = .7; mr.inputs['To Min'].default_value = .45; mr.inputs['To Max'].default_value = 1.55; L(no.outputs[0], mr.inputs[0]); s2 = new('ShaderNodeVectorMath'); s2.operation = 'SCALE'; L(s.outputs[0], s2.inputs[0]); L(mr.outputs[0], s2.inputs['Scale']); s = s2
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .35; L(s.outputs[0], b.inputs['Base Color']); return m

# ---------- sítě ----------
def mesh(name, P, F, m, UV=None, tone=None, soft=True, group=None):
    d = bpy.data.meshes.new(name); d.from_pydata([tuple(p) for p in P], [], F); o = bpy.data.objects.new(name, d); sc.collection.objects.link(o)
    if UV is not None:
        l = d.uv_layers.new(name='UVMap'); idx = np.empty(len(d.loops), int); d.loops.foreach_get('vertex_index', idx); l.data.foreach_set('uv', np.asarray(UV, float)[idx].ravel())
    if tone is None: tone = np.ones((len(P), 3))
    if tone is not None:
        a = d.color_attributes.new('tone', 'FLOAT_COLOR', 'POINT'); q = np.ones((len(P), 4)); q[:, :3] = np.asarray(tone, float).reshape(len(P), -1); a.data.foreach_set('color', q.ravel())
    if soft: d.polygons.foreach_set('use_smooth', [True] * len(d.polygons))
    d.materials.append(m); d.update(); return o
def grid(name, nu, nv, fn, m, size=1.6, tone=None, uv=None, thick=0, loop=False, uoff=None):
    """plocha fn(u, v) → bod; textura jde po skutečné délce v metrech (size = metrů na opakování)"""
    P = [V(fn(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]; W = nu + 1; UV = []; o = (R(0, 1), R(0, 1)) if uoff is None else uoff
    if uv: UV = [uv(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    else:
        for j in range(nv + 1):
            s = 0
            for i in range(W): e = j * W + i; s += (P[e] - P[e - 1]).length if i else 0; UV.append((s / size + o[0], (UV[e - W][1] + (P[e] - P[e - W]).length / size) if j else o[1]))
    T = [tone(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)] if callable(tone) else tone and [tone] * len(P)
    F = [(j * W + i, j * W + i + 1, j * W + i + W + 1, j * W + i + W) for j in range(nv) for i in range(nu)]
    ob = mesh(name, P, F, m, UV, T)
    if thick: k = ob.modifiers.new('t', 'SOLIDIFY'); k.thickness = thick; k.offset = 0
    return ob
def rod(name, pts, r0, r1, m, side=9, tone=1, size=.6, cap=True, knots=.04):
    """kůl nebo prut po dané čáře, mírně nerovný"""
    pts = [V(p) for p in pts]; n = len(pts) - 1; P, UV, F, X = [], [], [], None; u0 = R(0, 1); s = 0; ph = R(0, 9)
    for i, p in enumerate(pts):
        d = (pts[min(n, i + 1)] - pts[max(0, i - 1)]).normalized()
        if X is None: X = (V((1, 0, 0)) if abs(d.z) > .9 else V((0, 0, 1))).cross(d).normalized()
        X = (X - d * X.dot(d)).normalized(); Y = d.cross(X); q = r0 + (r1 - r0) * i / n; s += (p - pts[i - 1]).length if i else 0
        for j in range(side + 1):
            a = j / side * TAU; k = q * (1 + knots * sin(s * 7 + ph + a) + knots * .8 * sin(s * 17 + a * 2 + ph)); P.append(p + (X * cos(a) + Y * sin(a)) * k); UV.append((u0 + j / side * max(.12, TAU * r0 / size), s / size))
    W = side + 1; F = [(i * W + j, i * W + j + 1, i * W + j + W + 1, i * W + j + W) for i in range(n) for j in range(side)]
    if cap: F += [tuple(range(side))[::-1], tuple(n * W + j for j in range(side))]
    return mesh(name, P, F, m, UV, [tone if isinstance(tone, tuple) else (tone,) * 3] * len(P))
def bend(a, b, amp=.01, n=10):
    a, b = V(a), V(b); d = (b - a).normalized(); x = d.cross(V((.3, .5, .8))).normalized(); y = d.cross(x); p, q = R(0, 9), R(0, 9); L = (b - a).length
    return [a.lerp(b, i / n) + (x * sin(i / n * 5 + p) + y * sin(i / n * 7 + q)) * amp * L * sin(pi * i / n) ** .5 for i in range(n + 1)]
def cord(name, pts, r, m, tone=1): return rod(name, pts, r, r, m, 6, tone, .1, knots=.12)
def lathe(name, prof, m, at=(0, 0, 0), seg=48, wob=.01, size=.5, tone=None, tilt=(0, 0, 0)):
    """rotační nádoba z profilu [(poloměr, výška), …], ručně tvarovaná = mírně nerovná"""
    M = Matrix.Translation(at) @ Euler(tilt).to_matrix().to_4x4(); ph = R(0, 9); n = len(prof) - 1
    def f(u, v): k = v * n; i = min(n - 1, int(k)); t = k - i; r = prof[i][0] * (1 - t) + prof[i + 1][0] * t; z = prof[i][1] * (1 - t) + prof[i + 1][1] * t; a = u * TAU; q = r * (1 + wob * sin(2 * a + ph) + wob * .6 * sin(3 * a + ph * 2 + z * 9)); return M @ V((q * cos(a), q * sin(a), z))
    return grid(name, seg, n * 3, f, m, size, tone)
def stone(name, at, r, m, flat=.7, tone=1, seg=18):
    ph = R(0, 99)
    def f(u, v): a, b = u * TAU, (v - .5) * pi; d = V((cos(a) * cos(b), sin(a) * cos(b), sin(b))); k = r * (1 + .30 * (N.noise(d * 1.1 + V((ph, 0, 0)))) + .10 * N.noise(d * 3.1 + V((0, ph, 0)))); return V(at) + V((d.x * k, d.y * k * .86, d.z * k * flat))
    return grid(name, seg, seg // 2, f, m, r * 5, (tone,) * 3 if not isinstance(tone, tuple) else tone)
def strands(name, roots, dirs, lens, m, r=.0011, seg=4, lean=None, curl=.25):
    """srst: skutečné chlupy jako křivky; roots, dirs = pole N×3, lens = délky, lean = směr slehnutí"""
    n = len(roots); c = bpy.data.hair_curves.new(name); c.add_curves([seg + 1] * n); t = np.linspace(0, 1, seg + 1)[None, :, None]; d = np.asarray(dirs); L = np.asarray(lens)[:, None, None]
    ln = np.asarray(lean) if lean is not None else np.zeros((n, 3)); w = rng.normal(size=(n, 3)) * curl; w2 = rng.normal(size=(n, 3)) * curl * .5
    P = np.asarray(roots)[:, None] + L * (t * d[:, None] * (1 - .35 * t * np.linalg.norm(ln, axis=1)[:, None, None]) + t ** 1.8 * ln[:, None] + t ** 2 * w[:, None] + np.sin(t * 6) * .16 * w2[:, None])
    c.attributes['position'].data.foreach_set('vector', P.astype('f4').ravel()); a = c.attributes.get('radius') or c.attributes.new('radius', 'FLOAT', 'POINT')
    rr = (r * np.linspace(1, .22, seg + 1)[None] * rng.uniform(.7, 1.2, (n, 1))); a.data.foreach_set('value', rr.astype('f4').ravel()); o = bpy.data.objects.new(name, c); c.materials.append(m); sc.collection.objects.link(o); return o
def pelt(ob, m, n, length, r=.0011, flow=(0, 0, 0), lay=.8, up=None, keep=None, curl=.25, clump=.35):
    """porost srstí po ploše sítě: hustota podle velikosti plošek, slehlá ve směru flow, v chomáčcích"""
    dg = bpy.context.evaluated_depsgraph_get(); d = ob.evaluated_get(dg).to_mesh(); d.calc_loop_triangles(); tr = np.array([t.vertices for t in d.loop_triangles]); P = np.array([v.co for v in d.vertices]); A, B, C = P[tr[:, 0]], P[tr[:, 1]], P[tr[:, 2]]
    nn = np.cross(B - A, C - A); ar = np.linalg.norm(nn, axis=1); nn /= np.maximum(ar, 1e-12)[:, None]; w = ar.copy()
    if up is not None: w *= np.clip((nn @ np.array(up)), 0, 1) ** .3
    k = rng.choice(len(tr), n, p=w / w.sum()); a, b = np.sqrt(rng.random(n)), rng.random(n); X = A[k] * (1 - a)[:, None] + B[k] * (a * (1 - b))[:, None] + C[k] * (a * b)[:, None]; q = nn[k]
    if keep is not None: ok = keep(X); X, q = X[ok], q[ok]
    f = np.array(flow, float); swirl = np.array([N.noise_vector(V(x) * 3.1) for x in X]) if len(X) < 400000 else np.zeros_like(X); tuft = np.array([N.noise_vector(V(x) * 34) + N.noise_vector(V(x) * 13) * 1.1 for x in X]); g = f + swirl * .55; g -= (g * q).sum(1)[:, None] * q
    L = length * rng.uniform(.65, 1.15, len(X)) * (1 + .35 * np.array([N.noise(V(x) * 5 + V((9, 0, 0))) for x in X])); return strands(ob.name + '-srst', X, q, L, m, r, lean=(g * lay + tuft * clump), curl=curl, seg=5)

# ---------- věci ----------
def robe(name, cx, cy, turn, w, l, z0, skin, hair, n=90000, length=.05, base=lambda x, y: 0., rumple=1., r=.0011, over=None):
    """kožešina rozprostřená na lůžku: měkké přehyby, nepravidelný okraj; base = podklad, over = přehnutí přes hranu"""
    ph = V((R(0, 99), R(0, 99), 0)); c, s = cos(turn), sin(turn)
    def f(u, v):
        x, y = (u - .5), (v - .5); a = math.atan2(y, x); q = 1 + .16 * N.noise(V((cos(a) * 1.7, sin(a) * 1.7, 0)) + ph) + .07 * sin(a * 4 + .8) + .03 * sin(a * 9 + ph.x); e = max(abs(x), abs(y)) * 2; k = 1 - .16 * max(0, (abs(x) + abs(y)) * 2 - 1.35)
        X, Y = x * w * q * k, y * l * q * k; X, Y = cx + X * c - Y * s, cy + X * s + Y * c; p = V((X * 2.6, Y * 2.6, 0)) + ph
        fold = .030 * rumple * (N.noise(p) + .45 * N.noise(p * 2.7) + .25 * abs(N.noise(p * 5.5))) ; return V((X, Y, base(X, Y) + z0 + max(-.004, fold + .018) * smooth(1, .82, e) + .024))
    o = grid(name, 60, 60, f, skin, 1.2, thick=.004); pelt(o, hair, n, length, r, flow=(-s * .8, c * .8, -.15), lay=.75, up=(0, 0, 1)); return o
def copy(o, at, turn=(0, 0, 0), size=1., name=None):
    """další kus téže věci (sdílí síť, takže nestojí paměť)"""
    n = bpy.data.objects.new(name or o.name + '+', o.data); sc.collection.objects.link(n); n.location = at; n.rotation_euler = turn; n.scale = (size,) * 3 if not isinstance(size, tuple) else size; n.lightgroup = o.lightgroup; return n
def corn(name, m, husk):
    """jeden klas kukuřice slupkami vzhůru; kreslí se v počátku, na místo se dává přes copy"""
    def f(u, v): a = u * TAU; r = .021 * (min(1, (1 - v) * 7) ** .5) * (.80 + .28 * smooth(0, .3, v) - .30 * v) * (1 + .10 * abs(sin(a * 7)) ** .6 * abs(sin(v * 58)) ** .4); return V((r * cos(a), r * sin(a), -.03 - v * .19))
    o = grid(name, 84, 90, f, m, .3, uv=lambda u, v: (u, v)); h = [cord(name + f's{k}', [V((.004 * cos(a), .004 * sin(a), .10)), V((.012 * cos(a), .012 * sin(a), .02)), V((.022 * cos(a), .022 * sin(a), -.05)), V((.027 * cos(a), .027 * sin(a), -.075))], .006, husk) for k, a in enumerate(np.linspace(0, TAU, 7)[:-1])]
    bpy.ops.object.select_all(action='DESELECT'); [q.select_set(True) for q in h + [o]]; bpy.context.view_layer.objects.active = o; bpy.ops.object.join(); o.hide_render = True; return o
def braid(name, top, n, ears, m, spread=.055):
    """cop kukuřice zavěšený na bidle: klasy ve spirále kolem spleteného lýka"""
    top = V(top); cord(name, [top + V((R(-.006, .006), R(-.006, .006), -t * n * .034)) for t in np.linspace(0, 1, 12)], .012, m)
    for i in range(n): a = i * 2.4 + R(-.3, .3); o = copy(ears[int(R(0, len(ears) - .01))], top + V((.014 * cos(a), .014 * sin(a), -.06 - i * .034)), (R(.42, .75), 0, a + pi / 2), R(.86, 1.12)); o.hide_render = False
def pot(name, at, r, m, tone=1, collar=True): return lathe(name, [(0, 0), (r * .45, .02 * r), (r * .82, r * .30), (r, r * .78), (r * .92, r * 1.16), (r * .70, r * 1.40), (r * .69, r * 1.48)] + ([(r * .80, r * 1.52), (r * .84, r * 1.78), (r * .78, r * 1.80)] if collar else [(r * .80, r * 1.60), (r * .76, r * 1.61)]) + [(r * .64, r * 1.42), (r * .84, r * 1.05), (r * .86, r * .5), (0, r * .12)], m, at, 56, .012, .5, (tone,) * 3 if not isinstance(tone, tuple) else tone)
def basket(name, at, r, h, m, dark=.6, rows=16, tone=(1, .9, .7)):
    x, y, z = at
    for i in range(rows): q = i / rows; k = r * (.72 + .34 * sin(q * 2.2 + .25)); cord(f'{name}{i}', [(x + k * cos(a / 40 * TAU), y + k * sin(a / 40 * TAU), z + q * h + .004 * sin(a * 1.9)) for a in range(41)], h / rows * .62, m, tuple(t * (dark if i % 5 == 3 else R(.85, 1.1)) for t in tone))
    lathe(name + 'in', [(.02, z * 0 + .005), (r * .74, .01), (r * .86, h * .45), (r * .8, h * .97)], m, at, 32, .01, .3, (.35, .28, .2))
def logs(name, at, turn, n, L, m, r=(.03, .055), rows=3, tone=(.7, 1.1)):
    x, y, z = at; c, s = cos(turn), sin(turn); k = 0; h = 0
    for j in range(rows):
        for i in range(n - j):
            q = R(*r); o = (i - (n - j - 1) / 2) * r[1] * 2.05 + R(-.01, .01); e = R(-.06, .06); l = L * R(.85, 1.08); a = V((x + o * c - (e - l / 2) * s, y + o * s + (e - l / 2) * c, z + r[1] * (1 + j * 1.72))); b = V((x + (o + R(-.02, .02)) * c - (e + l / 2) * s, y + o * s + (e + l / 2) * c, a.z + R(-.012, .012))); rod(f'{name}{k}', bend(a, b, .008, 6), q, q * R(.75, 1), m, 10, R(*tone), .45, knots=.09); k += 1
def hearth(at, r, rock=None, sticks=9, wood=None, pit=.05, stones=13, power=60, flames=True, ash=None):
    """ohniště: popel, žhavé uhlíky, hořící dřevo a světlo plamenů"""
    x, y, z = at
    ashm = ash or mat('popel', 'soil', (.95, .93, .92), .95, .7, sat=.12); grid('popel', 70, 26, lambda u, v: V((x + r * 1.02 * v * cos(u * TAU), y + r * 1.02 * v * sin(u * TAU), z + .012 + pit * (.5 * (1 - v * v)) + .014 * N.noise(V((v * 7 * cos(u * TAU), v * 7 * sin(u * TAU), 3))) - .004 * v)), ashm, uv=lambda u, v: (.5 + r * v * cos(u * TAU) * 1.4, .5 + r * v * sin(u * TAU) * 1.4))
    if rock:
        for i in range(stones): a = (i + R(-.18, .18)) / stones * TAU; q = r * R(1.02, 1.12); k = TAU * r / stones * R(.40, .56); stone(f'kamen{i}', (x + q * cos(a), y + q * sin(a), z + k * .32), k, rock, R(.6, .85), R(.55, 1.05))
    coal = mat('uhlik', 'bark', (.10, .09, .09), .9, .8); hot = mat('zar', 'bark', (.10, .06, .05), .9, .8, glow=(1, .13, .012, 5)); tt = hot.node_tree; ge = tt.nodes.new('ShaderNodeNewGeometry'); no = tt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 42; no.inputs['Detail'].default_value = 5; cr = tt.nodes.new('ShaderNodeValToRGB')  # žhne jen v puklinách, zbytek je pod popelem
    for e, (q, k) in zip([cr.color_ramp.elements[0], cr.color_ramp.elements[1], cr.color_ramp.elements.new(.5)], [(.40, (.02, .0012, 0, 1)), (.68, (1, .24, .035, 1)), (.53, (.40, .035, .003, 1))]): e.position = q; e.color = k
    tt.links.new(ge.outputs['Position'], no.inputs['Vector']); tt.links.new(no.outputs[0], cr.inputs[0]); tt.links.new(cr.outputs[0], tt.nodes['Principled BSDF'].inputs['Emission Color'])
    for i in range(110): a, q = R(0, TAU), r * .55 * math.sqrt(R(0, 1)); h = R(0, 1) < .42 * (1 - q / r); o = stone(f'uhl{i}', (x + q * cos(a), y + q * sin(a), z + .03 + pit * .5 + R(0, .02)), R(.012, .026), hot if h else coal, .8, 1, 8); o.lightgroup = 'fire'
    wood = wood or mat('poleno', 'bark', (.55, .5, .46), .9, .9)
    for i in range(sticks):
        a = i / sticks * TAU + R(-.25, .25); q0, q1 = R(.02, .06), r * R(.85, 1.35); lift = R(.05, .12); p = [V((x + (q0 + (q1 - q0) * t) * cos(a + .06 * t), y + (q0 + (q1 - q0) * t) * sin(a + .06 * t), z + .05 + pit * .5 + lift * (1 - t) ** 1.2 + .01)) for t in np.linspace(0, 1, 8)]; k = R(.018, .034)
        rod(f'pol{i}', p, k * .82, k, wood, 9, 1, .4, knots=.10); g = rod(f'zhne{i}', p[:3], k * .86, k * .9, hot, 9, 1, .4, cap=False, knots=.14); g.lightgroup = 'fire'
    if flames:                                                         # světlo dávají tři koule nad sebou, samotné plameny dokreslí aplikace
        for i, (h, k, w) in enumerate([(.24, .11, .45), (.34, .09, .35), (.45, .06, .20)]):
            l = bpy.data.lights.new(f'plamen{i}', 'POINT'); l.energy = power * w; l.color = (1, .43, .13); l.shadow_soft_size = k; o = bpy.data.objects.new(l.name, l); o.location = (x, y, z + h); sc.collection.objects.link(o); o.lightgroup = 'fire'; o.visible_camera = False
def kettle(at, r, m, tone=1): lathe('kotlik', [(.0, 0), (r * .7, .01), (r * .96, r * .35), (r, r * .8), (r * .93, r * 1.25), (r * 1.04, r * 1.34), (r * .99, r * 1.33), (r * .88, r * 1.22), (r * .9, r * .5), (0, r * .3)], m, at, 48, .006, .5, (tone,) * 3)
def willow(name, foot, head, w0, w1, m, tie, n=46, dip=.05):
    """opěradlo z vrbových prutů navlečených na šňůry, dole širší"""
    a, b = V(foot), V(head); d = b - a; side = d.cross(V((0, 0, 1))).normalized(); nrm = side.cross(d).normalized()
    pos = lambda t: a.lerp(b, t) - nrm * dip * sin(pi * t) + (V((d.x, d.y, 0)).normalized() * -.16 * (1 - t) ** 6)
    for i in range(n): t = i / (n - 1); w = w0 + (w1 - w0) * t; c = pos(t); rod(f'{name}{i}', [c - side * w / 2 * R(.98, 1.02), c + V((0, 0, R(-.002, .002))), c + side * w / 2 * R(.98, 1.02)], .0052, .0048, m, 6, R(.78, 1.12), .2)
    for k in (-.42, 0, .42): cord(f'{name}s{k}', [pos(t) + side * (w0 + (w1 - w0) * t) * k + nrm * .006 * (-1) ** int(t * n) for t in np.linspace(0, 1, n)], .0022, tie)
    return pos

# ---------- světlo zvenku a kamera ----------
def sky(sun=(200, 34), strength=1., sunk=1., ground=None):
    """obloha se sluncem: sun = azimut a výška ve stupních"""
    w = bpy.data.worlds.new('svet'); sc.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes.get('Background') or t.nodes.new('ShaderNodeBackground'); s = t.nodes.new('ShaderNodeTexSky')
    try: s.sky_type = 'MULTIPLE_SCATTERING'
    except TypeError: s.sky_type = 'NISHITA'
    s.sun_disc = False; s.sun_elevation = math.radians(sun[1]); s.sun_rotation = math.radians(sun[0]); t.links.new(s.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .22 * strength; w.lightgroup = 'day'
    l = bpy.data.lights.new('slunce', 'SUN'); l.energy = 6.5 * sunk; l.angle = .012; l.color = (1, .90, .76); o = bpy.data.objects.new('slunce', l); sc.collection.objects.link(o); az, el = math.radians(sun[0]), math.radians(sun[1]); d = V((sin(az) * cos(el), cos(az) * cos(el), sin(el))); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.lightgroup = 'day'; return o
def outside(tex='turf', tone=(.75, .72, .5), hills=(9, 60, 170), hill=(.34, .36, .24), seed=3, at=0., start=6.):
    """krajina za dveřmi: louka a oblé hřbety v oparu, vidět je jen výřezem"""
    m = mat('venku', tex, tone, .95, .6, vary=.25); grid('venku', 60, 40, lambda u, v: (lambda r: V((r * cos(u * TAU), r * sin(u * TAU), at - .06 + .5 * smooth(8, 60, r) * N.noise(V((r * cos(u * TAU) * .04, r * sin(u * TAU) * .04, seed))))))(start + (hills[2] + 40 - start) * v ** 2.2), m, 3.)
    for k, (r, h) in enumerate([(hills[1], hills[0] * .45), (hills[2], hills[0])]):
        q = tuple(a * (1 - .45 * k) + b * .45 * k for a, b in zip(hill, (.46, .54, .62))); g = mat(f'hrbet{k}', None, q, 1, spec=0, vary=.18); grid(f'hrbet{k}', 220, 6, lambda u, v: (lambda a: V(((r - v * 6) * cos(a), (r - v * 6) * sin(a), at - 1 + (1 - v) * h * max(.05, .55 + .75 * N.noise(V((cos(a) * 2.1, sin(a) * 2.1, seed + k * 5))) + .16 * N.noise(V((cos(a) * 9, sin(a) * 9, seed)))))))(u * TAU), g)
def door(at, turn, w, h, power=30, colour=(.86, .93, 1)):
    """otvor, kterým proudí denní světlo: pomáhá sledování paprsků najít cestu dovnitř"""
    l = bpy.data.lights.new('otvor', 'AREA'); l.shape = 'RECTANGLE'; l.size = w; l.size_y = h; l.energy = power; l.color = colour; l.cycles.is_portal = False; o = bpy.data.objects.new('otvor', l); o.location = at; o.rotation_euler = turn; o.lightgroup = 'day'; o.visible_camera = False; sc.collection.objects.link(o); return o
def shoot(out, eye, size, samples, look=0, meta=None):
    """rozhlížecí obraz do složky out: albedo.exr (barva povrchů v plném rozlišení), day.exr a fire.exr (světlo v polovičním); složí je pack.py. Vrstva detail (LAYERS=detail) k tomu dá sklon,
       polohu a zastínění spár; sharp.py z ní dopočítá drobné stíny ve srsti, švech a dřevě, na které je hrubší světlo příliš hladké."""
    os.makedirs(out, exist_ok=True); json.dump({'eye': eye, **(meta or {})}, open(f'{out}/meta.json', 'w')); c = bpy.data.cameras.new('oko'); o = bpy.data.objects.new('oko', c); sc.collection.objects.link(o); sc.camera = o; o.location = eye; o.rotation_euler = (pi / 2, 0, look); c.clip_start = .02; c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'
    r = sc.render; r.resolution_percentage = 100; q = sc.cycles; q.max_bounces = 8; q.diffuse_bounces = 5; q.transmission_bounces = 4; q.sample_clamp_indirect = 5; q.caustics_reflective = q.caustics_refractive = False; r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('CPU', '4')); r.use_persistent_data = True; vl = sc.view_layers[0]
    s = r.image_settings
    if hasattr(s, 'media_type'): s.media_type = 'MULTI_LAYER_IMAGE'
    s.file_format = 'OPEN_EXR_MULTILAYER'; s.color_depth = '16'; s.exr_codec = 'ZIP'; vl.use_pass_diffuse_color = vl.use_pass_transmission_color = vl.use_pass_glossy_color = True; vl.use_pass_combined = vl.use_pass_z = True
    if os.environ.get('VYREZ'): r.use_border = True; r.border_min_x, r.border_min_y, r.border_max_x, r.border_max_y = (float(v) for v in os.environ['VYREZ'].split())      # jen část obrazu na zkoušku
    lamps = [x for x in bpy.data.objects if x.lightgroup]; world = sc.world.node_tree.nodes['Background'].inputs[1]; full = world.default_value; hot = [m for m in bpy.data.materials if m.name.startswith('zar')]; glow = [m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value for m in hot]
    for what in os.environ.get('LAYERS', 'day fire albedo').split():
        t = time.time(); big = what in ('albedo', 'detail'); fine = what == 'detail'; r.resolution_x, r.resolution_y = (size, size // 2) if big else (size * 5 // 12 // 4 * 4, size * 5 // 12 // 4 * 2); q.samples = (12 if fine else 10) if big else samples; vl.use_pass_normal = vl.use_pass_position = vl.use_pass_ambient_occlusion = fine; sc.world.light_settings.distance = .07; q.use_adaptive_sampling = not big; q.adaptive_threshold = float(os.environ.get('NOISE', '.012')); q.use_denoising = not big; q.max_bounces = 0 if big else 8
        for x in lamps:
            if x.type == 'LIGHT': x.hide_render = big or x.lightgroup != what
        world.default_value = full if what == 'day' else 0
        for m, g in zip(hot, glow): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = g if what == 'fire' else 0
        parts = 4 if fine and not os.environ.get('VYREZ') else 1          # nejpodrobnější vrstva má tolik údajů, že by se celá nevešla do paměti: počítá se po svislých pruzích
        for i in range(parts):
            if parts > 1: r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = i / parts, (i + 1) / parts, 0, 1
            r.filepath = f'{out}/{what}{i if parts > 1 else ""}.exr'; bpy.ops.render.render(write_still=True); print(out, what, i, round(time.time() - t), 's', flush=True)
        r.use_border = r.use_crop_to_border = False
def preview(out, eye, target, size=(1100, 800), samples=48, fov=75):
    """rychlý náhled běžnou kamerou s obojím světlem"""
    c = bpy.data.cameras.new('nahled'); o = bpy.data.objects.new('nahled', c); sc.collection.objects.link(o); sc.camera = o; o.location = eye; o.rotation_euler = (V(target) - V(eye)).to_track_quat('-Z', 'Y').to_euler(); c.angle = math.radians(fov); c.clip_start = .02; r = sc.render; r.resolution_x, r.resolution_y = size; q = sc.cycles; q.samples = samples; q.use_denoising = True; q.max_bounces = 7; q.sample_clamp_indirect = 6; q.caustics_reflective = q.caustics_refractive = False
    r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('CPU', '4')); sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = float(os.environ.get('EXPO', '0')); r.image_settings.file_format = 'PNG'; r.filepath = out; t = time.time(); bpy.ops.render.render(write_still=True); print(out, round(time.time() - t), 's')
