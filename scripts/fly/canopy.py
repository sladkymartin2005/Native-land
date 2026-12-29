"""Porost seshora pro let orla: čtverec lesa nebo keřů ze skenů (Poly Haven, CC0), který na sebe na okrajích navazuje, pod sluncem ze SUN v js/fly.js.
   Spouští se z pracovní složky s trees/ a ph/ (povrchy): python scripts/fly/canopy.py jehlicnaty|listnaty|kere   → imp/top-<název>.npy"""
import bpy, sys, math, numpy as np, os, time
from mathutils import Vector, Matrix, Euler
KIND = sys.argv[1]; PX = 1024; SP = int(sys.argv[2]) if len(sys.argv) > 2 else 48; t0 = time.time(); rng = np.random.default_rng(5); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
SET = {'jehlicnaty': (150, 4.4, [('fir_tree_01', 'fir_tree_01_a_LOD1', 5), ('fir_tree_01', 'fir_tree_01_b_LOD1', 5), ('fir_tree_01', 'fir_tree_01_c_LOD1', 3), ('pine_tree_01', 'pine_tree_01_b_LOD2', .7)], (.66, 1.12), 60),
       'listnaty': (110, 7.0, [('oak', 'oak', 6), ('maple', 'maple', 2)], (.62, 1.15), 45), 'kere': (40, 1.75, [('searsia_lucida', f'searsia_lucida_{k}_LOD2', 1) for k in 'abcd'], (.35, .85), 8)}[KIND]
P, gap, kinds, scale, edge = SET; objs = []; ws = []
for model, name, w in kinds:
    with bpy.data.libraries.load(os.path.abspath(f'trees/{model}/{model}.blend')) as (a, b): b.objects = [name]
    o = b.objects[0]; col = bpy.data.collections.new(name); col.objects.link(o); o.parent = None; o.matrix_world = Matrix.Identity(4); me = o.data; v = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    if model in ('oak', 'maple'):                                      # koruna je z větviček, které jsou samostatné objekty
        with bpy.data.libraries.load(os.path.abspath(f'trees/{model}/{model}.blend')) as (a, b): b.collections = []; b.scenes = a.scenes[:1]
        root = next(x for x in b.scenes[0].collection.all_objects if x.name.split('.')[0] == name); col = bpy.data.collections.new(name + '_all'); [col.objects.link(x) for x in b.scenes[0].collection.all_objects if x is root or x.parent is root]; off = (0, 0, 0)
    else: off = (-v[:, 0].mean(), -v[:, 1].mean(), 0) if max(abs(v[:, 0].mean()), abs(v[:, 1].mean())) > 1 else (0, 0, 0)
    objs.append((col, off)); ws.append(w)
# rozestup: nejbližší soused aspoň gap × velikost, okraje na sebe navazují
pts = []; hole = [(rng.uniform(0, P, 2), rng.uniform(5, 10) * (P / 150)) for _ in range(3)] if KIND != 'kere' else []
for _ in range(60000):
    p = rng.uniform(0, P, 2); s = rng.uniform(*scale) if KIND != 'kere' else scale[0] + (scale[1] - scale[0]) * rng.random() ** 1.6
    if any(np.hypot(*((p - c + P / 2) % P - P / 2)) < r for c, r in hole) and rng.random() < .985: continue
    if pts:
        q = np.array([a[0] for a in pts]); d = (q - p + P / 2) % P - P / 2; r = np.array([a[1] for a in pts])
        if (np.hypot(d[:, 0], d[:, 1]) < gap * (r + s) / 2).any(): continue
    pts.append((p, s, rng.choice(len(objs), p=np.array(ws) / sum(ws)), rng.uniform(0, 6.283)))
    if KIND == 'kere' and len(pts) > 230: break
for p, s, k, a in pts:
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            x, y = p[0] + i * P, p[1] + j * P
            if not (-edge < x < P + 12 and -edge < y < P + edge / 2): continue
            e = bpy.data.objects.new('i', None); e.instance_type = 'COLLECTION'; e.instance_collection = objs[k][0]; sc.collection.objects.link(e); R = Matrix.LocRotScale(Vector((x, y, 0)), Euler((0, 0, a)).to_quaternion(), Vector((s, s, s))); e.matrix_world = R @ Matrix.Translation(objs[k][1])
G = 400; me = bpy.data.meshes.new('g'); me.from_pydata([(-G, -G, 0), (G, -G, 0), (G, G, 0), (-G, G, 0)], [], [(0, 1, 2, 3)]); gr = bpy.data.objects.new('g', me); sc.collection.objects.link(gr); m = bpy.data.materials.new('g'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 1
if KIND == 'kere':
    uv = me.uv_layers.new(); D = 20; [setattr(uv.data[i], 'uv', (c[0] / D, c[1] / D)) for i, c in enumerate([(-G, -G), (G, -G), (G, G), (-G, G)])]
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath('../ph/aerial_ground_rock-d.jpg')); nt.links.new(t.outputs[0], b.inputs['Base Color'])
else: b.inputs['Base Color'].default_value = (.012, .017, .007, 1)
me.materials.append(m)
cam = bpy.data.objects.new('C', bpy.data.cameras.new('C')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = P; cam.location = (P / 2, P / 2, 200); cam.data.clip_end = 500
sun = bpy.data.objects.new('S', bpy.data.lights.new('S', 'SUN')); sc.collection.objects.link(sun); a, e = math.radians(252), math.radians(30 if KIND != 'kere' else 26); sun.rotation_euler = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))).to_track_quat('Z', 'Y').to_euler(); sun.data.energy = math.pi * 3.5; sun.data.color = (1.15, 1, .76); sun.data.angle = .01
wl = bpy.data.worlds.new('W'); sc.world = wl; wl.use_nodes = True; bg = wl.node_tree.nodes.get('Background') or wl.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (.40, .54, .78, 1); bg.inputs[1].default_value = 1.3
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = SP; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 4; cy.transparent_max_bounces = 14; r = sc.render; r.resolution_x = r.resolution_y = PX; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '32'; r.threads_mode = 'FIXED'; r.threads = 3; p = os.path.abspath(f'imp/_top{KIND}.exr'); r.filepath = p
bpy.ops.render.render(write_still=True); im = bpy.data.images.load(p); q = np.empty(PX * PX * 4, 'f'); im.pixels.foreach_get(q); np.save(f'imp/top-{KIND}.npy', q.reshape(PX, PX, 4)[::-1, :, :3]); print('OK', KIND, len(pts), round(time.time() - t0), 's')
