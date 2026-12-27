import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
from build import *
import bpy
S=W+'obj/an/'
D=np.load('turkey_pts.npz');P,C=D['P'],D['c0'];q=np.load(S+'q_turkey.npz',allow_pickle=True);V,F=q['V'],q['F']
# jen pták bez podstavce; hustá síť → voxely → jedna plocha
reset();vw,fw=weld(V,F,4000);ob=obj(mesh(vw*10,fw));bpy.context.view_layer.objects.active=ob;ob.select_set(True)
m=ob.modifiers.new('s','SOLIDIFY');m.thickness=.10;m.offset=0;m=ob.modifiers.new('r','REMESH');m.mode='VOXEL';m.voxel_size=.075;m=ob.modifiers.new('g','SMOOTH');m.iterations=4;m.factor=.5
for k in('s','r','g'): bpy.ops.object.modifier_apply(modifier=k)
me=ob.data;me.calc_loop_triangles();print('##voxel',len(me.vertices),len(me.loop_triangles))
def arr(me):
    me.calc_loop_triangles();n=len(me.vertices);v=np.zeros(n*3);me.vertices.foreach_get('co',v);t=np.zeros(len(me.loop_triangles)*3,int);me.loop_triangles.foreach_get('vertices',t);return v.reshape(-1,3)/10,t.reshape(-1,3)
v,f=arr(me);l=label(v,f);b=np.argmax(np.bincount(l));v,f=pick(v,f,l==b)
# vnitřní stěny pryč: jen to, co je vidět zvenku, je v největším dílu; zjednodušit
k=G=lambda x,y,z:(y>.385)|((z<-.17)&(y>.27));keep=k(*v.T);f=f[keep[f].all(1)];v,f=pick(v,f,np.isin(np.arange(len(v)),np.unique(f)));l=label(v,f);v,f=pick(v,f,l==np.argmax(np.bincount(l)))
v,f,_=decimate(v,f,None,5200,1e-6);v,f=weld(v,f,200000);print('##',len(v),len(f))
reset();ob=obj(mesh(v,f));bpy.context.view_layer.objects.active=ob;ob.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.25,island_margin=.006);bpy.ops.object.mode_set(mode='OBJECT')
me=ob.data;n=len(me.loops);u=np.zeros(n*2);me.uv_layers.active.data.foreach_get('uv',u);u=u.reshape(-1,2);t=np.zeros(n,int);me.loops.foreach_get('vertex_index',t);f=t.reshape(-1,3);U=u.reshape(-1,3,2);vv=np.zeros(len(me.vertices)*3);me.vertices.foreach_get('co',vv);v=vv.reshape(-1,3)
# zapečení: pro každý bod textury nejbližší místo skenu
Z=1024;pos=np.full((Z,Z,3),np.nan);T=v[f]
for i in range(len(f)):
    p=U[i]*Z;lo=np.floor(p.min(0)-1.5).astype(int).clip(0,Z-1);hi=np.ceil(p.max(0)+1.5).astype(int).clip(0,Z-1);X,Y=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1));a,b_,c=p;d=(b_[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b_[1]-a[1])
    if abs(d)<1e-9: continue
    px,py=X+.5-a[0],Y+.5-a[1];s=(px*(c[1]-a[1])-(c[0]-a[0])*py)/d;r=((b_[0]-a[0])*py-px*(b_[1]-a[1]))/d;e=.15;ok=(s>-e)&(r>-e)&(s+r<1+e);
    w=np.stack([1-s-r,s,r],-1)[ok];pos[Y[ok],X[ok]]=np.where(np.isnan(pos[Y[ok],X[ok]]),w@T[i],pos[Y[ok],X[ok]])
g=~np.isnan(pos[...,0]);Q=pos[g];hd=(Q[:,1]>.80);Q[hd,0]=-np.abs(Q[hd,0]);good=C.max(1)>.02;d,ix=cKDTree(P[good]).query(Q,k=3);col=C[good][ix].mean(1);im=np.zeros((Z,Z,3));im[g]=np.clip(col*1.25,0,1);
from scipy.ndimage import distance_transform_edt as E
im=im[tuple(E(~g,return_indices=True)[1])];Image.fromarray((im[::-1]*255).astype(np.uint8)).save(S+'turkey2_Image_0.png');np.savez(S+'q_turkey2.npz',V=v,F=f,U=U,M=np.zeros(len(f),int));print('##',len(v),len(f),g.mean(),d.mean())
