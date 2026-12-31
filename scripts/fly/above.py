"""Rostliny z osad, jak je vidí orel: stejné modely jako ve webkameře (scripts/build_plants.py, build_flowers.py, skeny Poly Haven CC0) z osmi stran a ze čtyř výšek pohledu.
   Slunce svítí ze tří stran vůči pohledu (zezadu, zprava, zleva), takže se každá rostlina smí libovolně otočit a stejný strom nevypadá všude stejně.
   Ke každému bodu se ukládá i hloubka: podle ní se obrázek při kroužení plynule natáčí a nepřeskakuje.
   Z pracovní složky, kde je trees/:  python scripts/fly/above.py fir_a oak …   → imp/nad-<druh>.npz
                                      python scripts/fly/pack_above.py          → media/fly/p, data/fly/plants.json"""
import bpy, sys, math, numpy as np, os, time
from mathutils import Vector
SCAN = {'fir_a': ('fir_tree_01', 'fir_tree_01_a_LOD1'), 'fir_b': ('fir_tree_01', 'fir_tree_01_b_LOD1'), 'fir_c': ('fir_tree_01', 'fir_tree_01_c_LOD1'), 'pine_a': ('pine_tree_01', 'pine_tree_01_a_LOD2'), 'pine_b': ('pine_tree_01', 'pine_tree_01_b_LOD2'),
        'firs_a': ('fir_sapling_medium', 'fir_sapling_medium_a_LOD0'), 'firs_c': ('fir_sapling_medium', 'fir_sapling_medium_c_LOD0'), 'pines_a': ('pine_sapling_small', 'pine_sapling_small_a'), 'isl1_a': ('island_tree_01', 'island_tree_01_LOD1'), 'isl3_a': ('island_tree_03', 'island_tree_03_LOD1'),
        'small_a': ('tree_small_02', 'tree_small_02_LOD1'), 'burch_a': ('searsia_burchellii', 'searsia_burchellii_large_LOD1'), 'burch_b': ('searsia_burchellii', 'searsia_burchellii_medium_LOD1'), 'lucida_a': ('searsia_lucida', 'searsia_lucida_a_LOD1'), 'lucida_c': ('searsia_lucida', 'searsia_lucida_c_LOD1'),
        'sh2_a': ('shrub_02', 'shrub_02_a_LOD0'), 'sh2_c': ('shrub_02', 'shrub_02_c_LOD0'), 'rooi_a': ('wild_rooibos_bush', 'wild_rooibos_bush_a'), 'rooi_b': ('wild_rooibos_bush', 'wild_rooibos_bush_b'), 'fern_b': ('fern_02', 'fern_02_b'), 'dead': ('dead_tree_trunk_02', 'dead_tree_trunk_02_LOD1')}
def lawn(seed, count=300, spread=.95, thick=.0050):
    """trs trávy: stejná stébla jako ve webkameře (tuft v js/camp.js), jen víc pohromadě; barvu dostane každý trs až za letu"""
    rnd = np.random.default_rng(seed); Q = rnd.uniform; P, C, I = [], [], []; sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (v - a) / (b - a))))
    for k in range(count):
        q, rr = Q(0, 2 * math.pi), spread * Q(0, 1) ** .62; h = Q(.30, 1) ** 1.2 * (1 - .22 * (rr / spread) ** 2) * .80; a = q + Q(-1, 1); bow = h * (Q(.30, .55) if Q(0, 1) < .10 else Q(.03, .24)); droop = Q(.12, .34) if Q(0, 1) < .2 else Q(0, .06); wide = thick * Q(.7, 1.3); tint = Q(.52, 1.30); warm = Q(-.13, .17); old = Q(0, 1) < .15
        bx, by, dx, dy = rr * math.cos(q), rr * math.sin(q), math.cos(a), math.sin(a); f = a + math.pi / 2 + Q(-.9, .9); sx, sy = math.cos(f), math.sin(f); was = None
        for j in range(6):
            t = j / 5; w = wide * min(1, .62 + 1.6 * t) * (1 - t ** 2.4); g = (.12 + .88 * sm(0, .62, t) + .20 * t) * tint; wm = warm + .10 * t * t; c = [g * 1.42, g * 1.06, g * 1.30] if old else [g * (1 + wm), g, g * (1 - wm * 1.3)]; x, y, z = bx + dx * bow * t * t, by + dy * bow * t * t, h * (t - droop * t ** 3); n = len(P)
            P += [(x - sx * w, y - sy * w, z), (x, y, z + w * .5), (x + sx * w, y + sy * w, z)]; C += [[v * .74 for v in c], c, [v * 1.16 for v in c]]
            if was is not None: I += [(was, was + 1, n + 1, n), (was + 1, was + 2, n + 2, n + 1)]
            was = n
    me = bpy.data.meshes.new('lawn'); me.from_pydata(P, [], I); at = me.color_attributes.new('C', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.array([[*(v * .5 for v in c), 1] for c in C], 'f').ravel())
    m = bpy.data.materials.new('lawn'); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'C'; nt.links.new(v.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .8; b.inputs['Specular IOR Level'].default_value = .2
    tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); nt.links.new(v.outputs[0], tr.inputs[0]); mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .3; nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0]); me.materials.append(m)
    o = bpy.data.objects.new('lawn', me); bpy.context.scene.collection.objects.link(o); return o
AZ, EL, SUNEL, APART = 8, (5, 22, 42, 66), 38, 60; OUT = os.environ.get('OUT', 'imp'); Q = float(os.environ.get('Q', 1))
def shoot(name, dots=None):
    t0 = time.time(); model, objn = SCAN.get(name, (name, name)); path = os.path.abspath(f'trees/{model}/{model}.blend')
    if name.startswith('lawn'): bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; o = lawn(ord(name[-1]))
    elif name in SCAN:                                      # ze skenu jen ta jedna rostlina, ostatní by zdržovaly
        bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
        with bpy.data.libraries.load(path) as (a, b): b.objects = [objn]
        o = b.objects[0]
    else: bpy.ops.wm.open_mainfile(filepath=path); sc = bpy.context.scene; o = bpy.data.objects[objn]
    for x in list(bpy.data.objects):
        if x is not o and x.parent is not o: bpy.data.objects.remove(x)
    if o.name not in sc.collection.objects: sc.collection.objects.link(o)
    o.hide_render = False; o.hide_viewport = False; o.parent = None; o.matrix_world.identity(); o.rotation_euler = (0, 0, 0); o.scale = (1, 1, 1); o.location = (0, 0, 0)
    bpy.context.view_layer.update(); kids = [c for c in bpy.data.objects if c.parent is o]
    if len(kids) > 9500:                                    # nejhustší koruna: každou pátou větvičku vynechat a ostatní zvětšit, jinak nestačí paměť
        for c in kids[::5]: bpy.data.objects.remove(c)
        kids = [c for c in bpy.data.objects if c.parent is o]
        for c in kids: c.scale *= 1.10
    if kids:                                                # tisíce větviček do jednoho tvaru, jinak by je každý snímek znovu chystal
        bpy.ops.object.select_all(action='DESELECT')
        for c in kids: c.select_set(True)
        o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
    me = o.data; v = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); move = np.zeros(3, 'f')
    if name != 'dead' and not name.startswith('lawn') and (abs(v[:, 0].mean()) > 2.5 or abs(v[:, 1].mean()) > 2.5): move[:2] = -v[:, :2].mean(0)
    v = v + move; base = max(v[:, 2].min(), -.05 * max(1, v[:, 2].max() / 4)); move[2] = -base; v[:, 2] -= base; me.vertices.foreach_set('co', (np.array([0, 0, 0], 'f') + v).ravel()); me.update(); v = v[v[:, 2] >= -.02]; top = float(v[:, 2].max()); d = dots or (96 if name.startswith('lawn') else 120 if top < 1.7 else 80 if top < 4 and not name.startswith(('burch', 'ocotillo', 'isl')) else 48 if top < 4 else 18 if np.hypot(v[:, 0], v[:, 1]).max() > 5.4 else 22)
    if len(v) > 400000: v = v[:: len(v) // 400000 + 1]
    print('model', name, len(me.polygons), round(time.time() - t0), 's', flush=True); hs = [i * 2 * math.pi / AZ for i in range(AZ)]; turn = [np.stack([v[:, 0] * math.cos(h) - v[:, 1] * math.sin(h), v[:, 0] * math.sin(h) + v[:, 1] * math.cos(h), v[:, 2]], 1) for h in hs]
    F = [np.array([0, math.cos(math.radians(e)), -math.sin(math.radians(e))]) for e in EL]; U = [np.array([0, math.sin(math.radians(e)), math.cos(math.radians(e))]) for e in EL]
    X = max(np.abs(q[:, 0]).max() for q in turn) * 1.01; lo = [min((q @ u).min() for q in turn) for u in U]; hi = [max((q @ u).max() for q in turn) for u in U]; near = max((q @ -f).max() for f in F for q in turn) * 1.02; far = min((q @ -f).min() for f in F for q in turn) * 1.02
    PAD = 4; CW = int(math.ceil((2 * X * d + 2 * PAD) / 8) * 8); CH = int(math.ceil((max(b - a for a, b in zip(lo, hi)) * d + 2 * PAD) / 8) * 8); mid = [(a + b) / 2 for a, b in zip(lo, hi)]
    trees = [o]
    for i in range(1, AZ): c = bpy.data.objects.new(f'z{i}', me); sc.collection.objects.link(c); trees.append(c)
    cam = bpy.data.objects.new('C', bpy.data.cameras.new('C')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.sensor_fit = 'HORIZONTAL'; cam.data.ortho_scale = CW * AZ / d; cam.data.clip_end = 2000
    sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.use_denoising = False; cy.use_adaptive_sampling = False; cy.max_bounces = 4; cy.diffuse_bounces = 3; cy.glossy_bounces = 1; cy.transparent_max_bounces = 14; cy.transmission_bounces = 3; cy.sample_clamp_indirect = 4
    r = sc.render; r.resolution_x = CW * AZ; r.resolution_y = CH; r.resolution_percentage = 100; r.film_transparent = True; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '32'; r.use_persistent_data = True; r.use_compositing = False; r.use_sequencer = False; r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('T', 3))
    wl = bpy.data.worlds.new('W'); sc.world = wl; wl.use_nodes = True; nt = wl.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    g = N('ShaderNodeTexCoord'); s = N('ShaderNodeSeparateXYZ'); L(g.outputs['Generated'], s.inputs[0]); mr = N('ShaderNodeMapRange'); L(s.outputs[2], mr.inputs[0]); mr.inputs[1].default_value = -.15; mr.inputs[2].default_value = .8; mr.inputs[3].default_value = .27; mr.inputs[4].default_value = 1.25; bg = N('ShaderNodeBackground'); L(mr.outputs[0], bg.inputs[0]); ow = N('ShaderNodeOutputWorld'); L(bg.outputs[0], ow.inputs[0])
    sun = bpy.data.objects.new('S', bpy.data.lights.new('S', 'SUN')); sc.collection.objects.link(sun); sun.data.energy = math.pi; sun.data.angle = .02
    # hloubka: každý povrch svítí tím, jak daleko je od svislé osy rostliny, druhý kanál je jednička (kvůli průsvitným listům)
    glow = []
    for m in {m for m in me.materials if m}:
        nt = m.node_tree
        for b in [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED']:
            for l in list(nt.links):
                if l.to_socket in (b.inputs['Emission Color'], b.inputs['Emission Strength']): nt.links.remove(l)
            ge = nt.nodes.new('ShaderNodeNewGeometry'); oi = nt.nodes.new('ShaderNodeObjectInfo'); mi = nt.nodes.new('ShaderNodeVectorMath'); mi.operation = 'SUBTRACT'; nt.links.new(ge.outputs['Position'], mi.inputs[0]); nt.links.new(oi.outputs['Location'], mi.inputs[1]); dt = nt.nodes.new('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'; nt.links.new(mi.outputs[0], dt.inputs[0])
            mp = nt.nodes.new('ShaderNodeMapRange'); nt.links.new(dt.outputs['Value'], mp.inputs[0]); mp.inputs[1].default_value = far; mp.inputs[2].default_value = near; co = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(mp.outputs[0], co.inputs[0]); co.inputs[1].default_value = 1; nt.links.new(co.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0; glow.append((b, dt))
    os.makedirs(OUT, exist_ok=True); p = os.path.abspath(f'{OUT}/_{name}.exr'); r.filepath = p; n = AZ * 4; A = np.zeros((n, CH, CW, 4), 'f4'); S = np.zeros((n, CH, CW, 3), 'f4'); Z = np.zeros((n, CH, CW), 'f4')
    def shot(spp):
        cy.samples = max(1, int(spp * Q)); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(p); q = np.empty(CW * AZ * CH * 4, 'f'); im.pixels.foreach_get(q); bpy.data.images.remove(im); return q.reshape(CH, AZ, CW, 4)[::-1].transpose(1, 0, 2, 3)
    def aim(j):                                             # osm natočení vedle sebe, za sebou daleko, aby si navzájem nestínila
        f = Vector(F[j]); u = Vector(U[j])
        for i, c in enumerate(trees): c.rotation_euler = (0, 0, hs[i]); c.location = Vector(((i - (AZ - 1) / 2) * CW / d, 0, 0)) + f * (i * APART)
        cam.location = u * mid[j] - f * 100; cam.rotation_euler = f.to_track_quat('-Z', 'Y').to_euler(); return f
    big = CW * CH > 20000; cy.seed = 1; sun.hide_render = True; bg.inputs[1].default_value = 1
    for j in range(4): aim(j); A[j * AZ:j * AZ + AZ] = shot(56 if big else 96); print('  ', name, 'obloha', j, round(time.time() - t0), 's', flush=True)
    sun.hide_render = False; bg.inputs[1].default_value = 0; cy.max_bounces = 3; el = math.radians(SUNEL)
    for j in range(4):
        aim(j)
        for k, a in enumerate((0, 120, -120)):              # 0 = slunce za kamerou, 120 = zprava, −120 = zleva
            t_ = math.pi - math.radians(a); D = Vector((math.sin(t_) * math.cos(el), math.cos(t_) * math.cos(el), math.sin(el))); sun.rotation_euler = D.to_track_quat('Z', 'Y').to_euler(); S[j * AZ:j * AZ + AZ, ..., k] = shot(32 if big else 64)[..., :3] @ np.array([.3, .6, .1], 'f4')
    sun.hide_render = True; cy.max_bounces = 0
    for b, _ in glow: b.inputs['Emission Strength'].default_value = 1
    for j in range(4):
        f = aim(j)
        for _, dt in glow: dt.inputs[1].default_value = -f
        q = shot(8 / Q); Z[j * AZ:j * AZ + AZ] = np.where(q[..., 1] > .02, q[..., 0] / np.maximum(q[..., 1], .02), .5)
    os.remove(p); np.savez_compressed(f'{OUT}/nad-{name}.npz', a=A.astype('float16'), s=S.astype('float16'), z=Z.astype('float16'), size=np.array([d, near, far, top, X, *mid])); print('OK', name, CW, CH, 'výška', round(top, 2), 'hloubka', round(float(far), 2), round(float(near), 2), round(time.time() - t0), 's', flush=True)
for k in sys.argv[1:]:
    if not os.path.exists(f'{OUT}/nad-{k}.npz'): shoot(k)
