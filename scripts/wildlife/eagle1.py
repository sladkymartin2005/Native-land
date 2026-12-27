import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
import sys;sys.dont_write_bytecode=True;import bpy,os,numpy as np;from lib import *
S=W+'obj/glb/'
bpy.ops.wm.read_factory_settings(use_empty=True);f=[f for f in os.listdir(S) if f.startswith('9f25')][0];bpy.ops.import_scene.gltf(filepath=S+f)
V=[];F=[];Cc=[];G=[];o=0
for k,ob in enumerate([o for o in bpy.data.objects if o.type=='MESH']):
    m=ob.data;m.calc_loop_triangles();mat=ob.material_slots[0].material;img=al=None;fac=[1,1,1,1]
    for nd in mat.node_tree.nodes:
        if nd.type=='BSDF_PRINCIPLED':
            fac=list(nd.inputs['Base Color'].default_value)
            def src(n):
                if n.type=='TEX_IMAGE': return n
                for i in n.inputs:
                    for l in i.links:
                        r=src(l.from_node)
                        if r: return r
            for l in nd.inputs['Base Color'].links: img=src(l.from_node)
            for l in nd.inputs['Alpha'].links: al=src(l.from_node)
    n=len(m.vertices);v=np.zeros(n*3);m.vertices.foreach_get('co',v);v=v.reshape(-1,3);w=np.array(ob.matrix_world);v=v@w[:3,:3].T+w[:3,3];t=np.zeros(len(m.loop_triangles)*3,int);m.loop_triangles.foreach_get('vertices',t);l=np.zeros_like(t);m.loop_triangles.foreach_get('loops',l)
    u=np.zeros(len(m.loops)*2);m.uv_layers.active.data.foreach_get('uv',u);u=u.reshape(-1,2)[l];c=np.tile(np.array(fac[:3]),(n,1));al_=None
    if img:
        im=img.image;W,H=im.size;p=np.zeros(W*H*4,np.float32);im.pixels.foreach_get(p);p=p.reshape(H,W,4);x=np.clip((u[:,0]%1*W).astype(int),0,W-1);y=np.clip((u[:,1]%1*H).astype(int),0,H-1);q=p[y,x];c=np.zeros((n,3));cn=np.zeros(n);np.add.at(c,t,q[:,:3]);np.add.at(cn,t,1);c/=cn[:,None]+1e-9;al_=q[:,3].min()
    print('##',k,ob.name,mat.name,n,len(t)//3,'obr',img.image.name if img else None,'alfa',al.image.name if al else None,al_,np.round(c.mean(0),2),v.min(0).round(),v.max(0).round())
    V.append(v);F.append(t.reshape(-1,3)+o);Cc.append(c);G.append(np.full(len(t)//3,k));o+=n
V=np.vstack(V);F=np.vstack(F);C=np.vstack(Cc);G=np.concatenate(G);V=np.c_[V[:,0],V[:,2],-V[:,1]];np.savez('eagle.npz',V=V,F=F,C=C,G=G)
