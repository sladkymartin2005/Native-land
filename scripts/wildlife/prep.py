import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
# prep.py <id> <out> : načte glb, spojí, uloží npz (vrcholy, plochy, uv, textura) + pohledy
import bpy,sys,numpy as np,os
S=W+'obj/'
def load(i):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    f=[f for f in os.listdir(S+'glb') if f.startswith(i)][0];bpy.ops.import_scene.gltf(filepath=S+'glb/'+f)
    V=[];F=[];U=[];M=[];o=0;names=[]
    dg=bpy.context.evaluated_depsgraph_get()
    for ob in bpy.data.objects:
        if ob.type!='MESH': continue
        e=ob.evaluated_get(dg);m=e.to_mesh();m.calc_loop_triangles();n=len(m.vertices);v=np.zeros(n*3);m.vertices.foreach_get('co',v);v=v.reshape(-1,3);w=np.array(ob.matrix_world);v=v@w[:3,:3].T+w[:3,3]
        t=np.zeros(len(m.loop_triangles)*3,int);m.loop_triangles.foreach_get('vertices',t);l=np.zeros(len(m.loop_triangles)*3,int);m.loop_triangles.foreach_get('loops',l)
        if m.uv_layers: u=np.zeros(len(m.loops)*2);m.uv_layers.active.data.foreach_get('uv',u);u=u.reshape(-1,2)[l]
        else: u=np.zeros((len(l),2))
        V.append(v);F.append(t.reshape(-1,3)+o);U.append(u.reshape(-1,3,2));M.append(np.full(len(t)//3,len(names)));names.append(ob.name+'/'+','.join(s.name for s in ob.material_slots));o+=n
    return np.vstack(V),np.vstack(F),np.vstack(U),np.concatenate(M),names
if __name__=='__main__':
    for a in sys.argv[1:]:
        i,o=a.split(':');V,F,U,M,N=load(i);np.savez(S+'an/'+o+'.npz',V=V,F=F,U=U,M=M,N=N)
        ims=[(im.name,tuple(im.size)) for im in bpy.data.images if im.size[0]]
        for im in bpy.data.images:
            if im.size[0]: im.filepath_raw=S+f'an/{o}_{im.name[:14].replace("/","_")}.png';im.file_format='PNG';im.save()
        print('##',o,V.shape,F.shape,V.min(0).round(3),V.max(0).round(3),N[:8],ims)
