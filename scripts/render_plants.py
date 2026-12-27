"""render_plants.py <model> <objekt> <název> [otočení°] [vzdálenost m] [výška px] – pohled na skenovaný strom: okolní světlo + slunce ze tří stran"""
import bpy,sys,math,numpy as np,os,time
from mathutils import Vector
a=sys.argv[1:]; model,objn,out=a[:3]; rot=float(a[3]) if len(a)>3 else 0; dist=float(a[4]) if len(a)>4 else 24; HP=int(a[5]) if len(a)>5 else 900; SP=int(a[6]) if len(a)>6 else 40
t0=time.time(); bpy.ops.wm.open_mainfile(filepath=f'trees/{model}/{model}.blend'); sc=bpy.context.scene
o=bpy.data.objects[objn]
for x in list(bpy.data.objects):
    if x is not o and x.type in('MESH','LIGHT','CAMERA','EMPTY','CURVE') and x.parent is not o: 
        x.hide_render=True
o.hide_render=False;o.hide_viewport=False;o.parent=None;o.matrix_world.identity();o.location=(0,0,0);o.rotation_euler=(0,0,math.radians(rot));o.scale=(1,1,1)
if o.name not in sc.collection.objects: sc.collection.objects.link(o)
for c in bpy.data.collections: c.hide_render=False
bpy.context.view_layer.update()
me=o.data; v=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',v);v=v.reshape(-1,3)
R=np.array(o.matrix_world.to_3x3());w=v@R.T; cx,cy=(np.percentile(w[:,0],50) if 0 else 0),0; w0=w[:,2].min()
if abs(w[:,0].mean())>3 or abs(w[:,1].mean())>3: o.location=(-w[:,0].mean(),-w[:,1].mean(),0); w=w+np.array(o.location)
ch=[c for c in bpy.data.objects if c.parent is o]
if ch: k=np.array([list(o.matrix_world@c.matrix_local.translation) for c in ch]);w=np.concatenate([w,k+[.45,0,.4],k-[.45,0,.3]])
base=max(w0,-.05); H=w[:,2].max()-base; e=1.6 if H>3 else .8
# promítnutí na svislou rovinu stromu, kamera ve výšce očí
d=dist+w[:,1]; X=w[:,0]*dist/d; Z=e+(w[:,2]-base-e)*dist/d
x0,x1,z0,z1=X.min(),X.max(),max(Z.min(),-.15),Z.max(); m=.015*(z1-z0); x0-=m;x1+=m;z1+=m
W=int(round(HP*(x1-x0)/(z1-z0)/4)*4)
cam=bpy.data.objects.new('C',bpy.data.cameras.new('C'));sc.collection.objects.link(cam);sc.camera=cam
cam.location=(0,-dist,base+e);cam.rotation_euler=(math.pi/2,0,0);cd=cam.data;cd.sensor_fit='HORIZONTAL';cd.sensor_width=36;cd.lens=36*dist/(x1-x0);cd.shift_x=((x0+x1)/2)/(x1-x0);cd.shift_y=((z0+z1)/2-e)/(x1-x0);cd.clip_start=.05
sc.render.engine='CYCLES';cy=sc.cycles;cy.device='CPU';cy.samples=SP;cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.use_adaptive_sampling=True;cy.adaptive_threshold=.04;cy.adaptive_min_samples=3;cy.max_bounces=6;cy.transparent_max_bounces=18;cy.transmission_bounces=4
r=sc.render;r.resolution_x=W;r.resolution_y=HP;r.resolution_percentage=100;r.film_transparent=True;r.image_settings.file_format='OPEN_EXR';r.image_settings.color_mode='RGBA';r.image_settings.color_depth='32';r.threads_mode='AUTO';r.use_persistent_data=True;r.use_compositing=False;r.use_sequencer=False
wl=bpy.data.worlds.new('W');sc.world=wl;wl.use_nodes=True;nt=wl.node_tree;nt.nodes.clear();N=nt.nodes.new;L=nt.links.new
g=N('ShaderNodeTexCoord');s=N('ShaderNodeSeparateXYZ');L(g.outputs['Generated'],s.inputs[0]);mr=N('ShaderNodeMapRange');L(s.outputs[2],mr.inputs[0]);mr.inputs[1].default_value=-.15;mr.inputs[2].default_value=.8;mr.inputs[3].default_value=.32;mr.inputs[4].default_value=1.25;bg=N('ShaderNodeBackground');L(mr.outputs[0],bg.inputs[0]);ow=N('ShaderNodeOutputWorld');L(bg.outputs[0],ow.inputs[0])
sun=bpy.data.objects.new('S',bpy.data.lights.new('S','SUN'));sc.collection.objects.link(sun);sun.data.energy=math.pi;sun.data.angle=.02
def shot(n):
    p=os.path.abspath(f'imp/_{out}_{n}.exr');r.filepath=p;bpy.ops.render.render(write_still=True);im=bpy.data.images.load(p);q=np.empty(W*HP*4,'f');im.pixels.foreach_get(q);bpy.data.images.remove(im);os.remove(p);return q.reshape(HP,W,4)[::-1]
sun.hide_render=True;A=shot('a');S=[]
sun.hide_render=False;bg.inputs[1].default_value=0
el=math.radians(26)
for az in (0,120,-120):   # 0 = slunce za kamerou, + = zprava
    t=math.radians(az);D=Vector((math.sin(t)*math.cos(el),-math.cos(t)*math.cos(el),math.sin(el)));sun.rotation_euler=D.to_track_quat('Z','Y').to_euler();S.append(shot('s')[...,:3].mean(2))
np.savez_compressed(f'imp/{out}.npz',a=A.astype('float16'),s=np.stack(S,2).astype('float16'),size=np.array([x0,x1,z0,z1]))
print('OK',out,W,HP,'m',[round(float(k),2) for k in(x0,x1,z0,z1)],round(time.time()-t0),'s')
