"""Stromy pro let orla: skeny (Poly Haven, CC0) vykreslené z 8 světových stran a 4 výšek pohledu pod sluncem, jaké svítí při letu (SUN v js/fly.js).
   Spouští se z pracovní složky, kde je trees/ (viz scripts/build_plants.py); potřebuje Python s modulem bpy.
   python scripts/fly/trees.py <model> <objekt> <název> <šířka políčka> <výška políčka>   → imp/fly-<název>.npz
   python scripts/fly/pack.py                                                             → media/fly/trees.webp …
   a = barva pod oblohou s průhledností, s = kolikrát víc světla přidá slunce"""
import bpy, sys, math, numpy as np, os, time
from mathutils import Vector
model, objn, out, CW, CH = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); SP = int(sys.argv[6]) if len(sys.argv) > 6 else 40
AZ, EL, SUN = 8, (8, 26, 46, 68), (252, 21); t0 = time.time(); bpy.ops.wm.open_mainfile(filepath=f'trees/{model}/{model}.blend'); sc = bpy.context.scene; o = bpy.data.objects[objn]
for x in bpy.data.objects:
    if x is not o and x.parent is not o: x.hide_render = True
o.hide_render = False; o.hide_viewport = False; o.parent = None; o.matrix_world.identity(); o.rotation_euler = (0, 0, 0); o.scale = (1, 1, 1); o.location = (0, 0, 0)
if o.name not in sc.collection.objects: sc.collection.objects.link(o)
for c in bpy.data.collections: c.hide_render = False
bpy.context.view_layer.update(); me = o.data; v = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
if abs(v[:, 0].mean()) > 2.5 or abs(v[:, 1].mean()) > 2.5: o.location = (-v[:, 0].mean(), -v[:, 1].mean(), 0); v = v + np.array(o.location)
ch = [c for c in bpy.data.objects if c.parent is o]
if ch: k = np.array([list(o.matrix_world @ c.matrix_local.translation) for c in ch]); v = np.concatenate([v, k + [.4, .4, .4], k - [.4, .4, .3]])
top, rad = v[:, 2].max(), np.percentile(np.hypot(v[:, 0], v[:, 1]), 99.7); mid = top / 2
need = max(top * math.cos(math.radians(e)) + 2 * rad * math.sin(math.radians(e)) * .8 for e in EL) * 1.02; H = max(need, 2 * rad * 1.02 * CH / CW); W = H * CW / CH
cam = bpy.data.objects.new('C', bpy.data.cameras.new('C')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.sensor_fit = 'VERTICAL'; cam.data.ortho_scale = H; cam.data.clip_end = 400
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = SP; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.use_adaptive_sampling = False; cy.max_bounces = 5; cy.transparent_max_bounces = 16; cy.transmission_bounces = 3
r = sc.render; r.resolution_x = CW; r.resolution_y = CH; r.resolution_percentage = 100; r.film_transparent = True; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '32'; r.use_persistent_data = True; r.use_compositing = False; r.use_sequencer = False
r.threads_mode = 'FIXED'; r.threads = 2
wl = bpy.data.worlds.new('W'); sc.world = wl; wl.use_nodes = True; nt = wl.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
g = N('ShaderNodeTexCoord'); s = N('ShaderNodeSeparateXYZ'); L(g.outputs['Generated'], s.inputs[0]); mr = N('ShaderNodeMapRange'); L(s.outputs[2], mr.inputs[0]); mr.inputs[1].default_value = -.15; mr.inputs[2].default_value = .8; mr.inputs[3].default_value = .22; mr.inputs[4].default_value = 1.25; bg = N('ShaderNodeBackground'); L(mr.outputs[0], bg.inputs[0]); ow = N('ShaderNodeOutputWorld'); L(bg.outputs[0], ow.inputs[0])
sun = bpy.data.objects.new('S', bpy.data.lights.new('S', 'SUN')); sc.collection.objects.link(sun); sun.data.energy = math.pi; sun.data.angle = .02; a, e = map(math.radians, SUN); sun.rotation_euler = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))).to_track_quat('Z', 'Y').to_euler()
os.makedirs('imp', exist_ok=True)
def shot():
    p = os.path.abspath(f'imp/_{out}.exr'); r.filepath = p; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(p); q = np.empty(CW * CH * 4, 'f'); im.pixels.foreach_get(q); bpy.data.images.remove(im); os.remove(p); return q.reshape(CH, CW, 4)[::-1]
A = np.zeros((4, AZ, CH, CW, 4), 'f4'); S = np.zeros((4, AZ, CH, CW), 'f4')
for lit in (0, 1):
    sun.hide_render = not lit; bg.inputs[1].default_value = 0 if lit else 1
    for j, el in enumerate(EL):
        for i in range(AZ):
            h, e = i * 2 * math.pi / AZ, math.radians(el); f = Vector((math.sin(h) * math.cos(e), math.cos(h) * math.cos(e), -math.sin(e))); cam.location = Vector((0, 0, mid)) - f * 150; cam.rotation_euler = f.to_track_quat('-Z', 'Y').to_euler(); q = shot()      # h = směr, kam se kamera dívá
            if lit: S[j, i] = q[..., :3] @ np.array([.3, .6, .1], 'f4')
            else: A[j, i] = q
np.savez_compressed(f'imp/fly-{out}.npz', a=A.astype('float16'), s=S.astype('float16'), size=np.array([W, H, mid, top, rad])); print('OK', out, CW, CH, 'm', round(W, 2), round(H, 2), 'strom', round(float(top), 2), round(float(rad), 2), round(time.time() - t0), 's')
