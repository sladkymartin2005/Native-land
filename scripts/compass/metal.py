"""Kompas na mapě: mosazné pouzdro se sklem a střelka, vypočítané v Blenderu (Cycles). Číselník kreslí dial.cjs, dohromady to skládá pack.py.
Použití: python3 metal.py výstupní_složka     (Python s modulem bpy)"""
import math, os, sys
import bpy
from mathutils import Vector as V, noise as N

OUT = os.path.abspath(sys.argv[-1]); PX = 768; TAU = math.tau
def start():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 110; s.cycles.use_denoising = True; s.cycles.device = 'CPU'; s.render.threads_mode = 'AUTO'
    s.render.resolution_x = s.render.resolution_y = PX; s.render.film_transparent = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 2.06; o = bpy.data.objects.new('c', c); o.location = (0, 0, 6); s.collection.objects.link(o); s.camera = o
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; n = w.node_tree.nodes; l = w.node_tree.links; bg = n['Background']
    # obloha jako v odpoledních osadách: světlá nahoře vlevo, teplá země dole; kov v ní má co odrážet
    co, ra, gr = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeValToRGB'), n.new('ShaderNodeSeparateXYZ'); mix = n.new('ShaderNodeMath'); mix.operation = 'MULTIPLY_ADD'; mix.inputs[1].default_value = .42; mix.inputs[2].default_value = .5; sub = n.new('ShaderNodeMath'); sub.operation = 'SUBTRACT'
    l.new(co.outputs['Generated'], gr.inputs[0]); l.new(gr.outputs[1], sub.inputs[0]); l.new(gr.outputs[0], sub.inputs[1]); l.new(sub.outputs[0], mix.inputs[0]); l.new(mix.outputs[0], ra.inputs[0]); l.new(ra.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.25
    e = ra.color_ramp.elements; e[0].position = .12; e[0].color = (.018, .014, .010, 1); e[1].position = .97; e[1].color = (1, .97, .92, 1)
    for p, k in ((.38, (.085, .055, .034, 1)), (.52, (.36, .29, .22, 1)), (.60, (.16, .20, .23, 1)), (.80, (.52, .60, .66, 1))): e.new(p).color = k
    for loc, size, power, col in (((-2.6, 2.9, 3.4), 1.7, 290, (1, .95, .88)), ((3.2, -1.6, 2.2), 1.2, 46, (1, .80, .58))):
        d = bpy.data.lights.new('l', 'AREA'); d.size = size; d.energy = power; d.color = col; o = bpy.data.objects.new('l', d); o.location = loc; o.rotation_euler = (-V(loc)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o)
def metal(name, col, rough, wear=.0, grain=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']; b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = rough
    co = n.new('ShaderNodeTexCoord'); a = n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = 7; a.inputs['Detail'].default_value = 9; l.new(co.outputs['Object'], a.inputs[0])
    r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .34; r.color_ramp.elements[1].position = .66; r.color_ramp.elements[0].color = (*[c * (1 - wear) for c in col], 1); r.color_ramp.elements[1].color = (*col, 1); l.new(a.outputs[0], r.inputs[0])
    ao = n.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .028; ao.samples = 16; mu = n.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.inputs[6].default_value = (.045, .026, .012, 1); l.new(ao.outputs['AO'], mu.inputs[0]); l.new(r.outputs[0], mu.inputs[7]); l.new(mu.outputs[2], b.inputs['Base Color'])      # patina v drážkách
    if grain:
        s = n.new('ShaderNodeTexNoise'); s.inputs['Scale'].default_value = 90; s.inputs['Detail'].default_value = 3; mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 6, 1); l.new(co.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], s.inputs[0]); bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = grain; bu.inputs['Distance'].default_value = .002; l.new(s.outputs[0], bu.inputs['Height']); l.new(bu.outputs[0], b.inputs['Normal'])
    return m
def grid(name, nu, nv, f, m, wrap=True, smooth=True):
    vs = [f(i / nu * TAU if wrap else i / nu, j) for i in range(nu if wrap else nu + 1) for j in range(nv)]; fs = [(i * nv + j, ((i + 1) % nu if wrap else i + 1) * nv + j, ((i + 1) % nu if wrap else i + 1) * nv + j + 1, i * nv + j + 1) for i in range(nu) for j in range(nv - 1)]
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); me.materials.append(m); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); d = o.modifiers.new('e', 'EDGE_SPLIT'); d.split_angle = math.radians(32)
    return o
def shoot(name): bpy.context.scene.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)

def case():
    start(); brass = metal('mosaz', (.95, .67, .30), .22, .20, .14)
    # řez obroubou zevnitř ven: stěna, sražená hrana, schůdek, drážka, plochý prstenec, oblý vroubkovaný okraj
    P = [(.795, 0), (.795, .115), (.802, .128), (.835, .150), (.842, .150), (.846, .139), (.856, .139), (.860, .152), (.902, .158), (.908, .153), (.912, .140), (.918, .140), (.924, .156), (.948, .160), (.972, .150), (.988, .128), (.994, .10), (.994, 0)]
    def rim(a, j):
        r, z = P[j]
        if j >= 13: r *= 1 - .0105 * (.5 + .5 * math.cos(a * 96)) ** 3 * (1 if j > 13 else .4)                          # vroubky, aby pouzdro neklouzalo v prstech
        return (r * math.sin(a), r * math.cos(a), z)
    grid('obruba', 1920, len(P), rim, brass)
    # značka nahoře: vsazený tmavý klínek, podle kterého se odečítá směr
    ink = metal('klin', (.05, .035, .022), .5); me = bpy.data.meshes.new('k'); me.from_pydata([(-.022, .897, .1605), (.022, .897, .1605), (0, .852, .1555)], [], [(0, 2, 1)]); me.materials.append(ink); o = bpy.data.objects.new('k', me); bpy.context.collection.objects.link(o)
    # stín obruby na číselníku
    bpy.ops.mesh.primitive_circle_add(vertices=256, radius=.80, fill_type='NGON', location=(0, 0, .012)); bpy.context.object.is_shadow_catcher = True
    # sklo: jen slabý odraz oblohy
    g = bpy.data.materials.new('sklo'); g.use_nodes = True; n = g.node_tree.nodes; l = g.node_tree.links; n.remove(n['Principled BSDF']); gl, tr, mx = n.new('ShaderNodeBsdfGlossy'), n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeMixShader'); gl.inputs['Roughness'].default_value = .03; mx.inputs[0].default_value = .075; l.new(tr.outputs[0], mx.inputs[1]); l.new(gl.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], n['Material Output'].inputs[0])
    dome = grid('sklo', 256, 24, lambda a, j: ((r := .80 * j / 23) * math.sin(a), r * math.cos(a), .118 + .085 * (1 - (j / 23) ** 2)), g); dome.visible_shadow = False
    shoot('case')
def needle():
    start(); steel = metal('ocel', (.62, .64, .66), .22, .12, .10); brass = metal('mosaz', (.88, .62, .28), .20, .15)
    red = bpy.data.materials.new('sever'); red.use_nodes = True; b = red.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.36, .030, .018, 1); b.inputs['Roughness'].default_value = .28; b.inputs['Coat Weight'].default_value = .6
    for s, m in ((1, red), (-1, steel)):
        L, W, H = .665, .060, .030; vs = [(0, 0, H), (-W, 0, .004), (0, s * L, .010), (W, 0, .004), (-W, 0, -.01), (0, s * L, -.004), (W, 0, -.01)]
        fs = [(0, 1, 2), (0, 2, 3), (1, 4, 5, 2), (2, 5, 6, 3)]; fs = fs if s > 0 else [f[::-1] for f in fs]; me = bpy.data.meshes.new('n'); me.from_pydata([(-x if s > 0 else x, y, z) for x, y, z in vs], [], fs); me.materials.append(m); o = bpy.data.objects.new('n', me); bpy.context.collection.objects.link(o); d = o.modifiers.new('b', 'BEVEL'); d.width = .004; d.segments = 3
    C = [(.0001, .072), (.020, .070), (.034, .060), (.040, .046), (.052, .044), (.062, .036), (.064, 0)]
    grid('cep', 192, len(C), lambda a, j: (C[j][0] * math.sin(a), C[j][0] * math.cos(a), C[j][1]), brass); shoot('needle')
os.makedirs(OUT, exist_ok=True); case(); needle()
