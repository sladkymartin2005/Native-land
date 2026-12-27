import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
import bpy,numpy as np
from PIL import Image,ImageDraw
A=W+'obj/an/'
def mesh(V,F,U=None):
    m=bpy.data.meshes.new('m');m.from_pydata(V.tolist(),[],F.tolist());
    if U is not None: l=m.uv_layers.new();l.data.foreach_set('uv',U.reshape(-1))
    m.update();return m
def arrays(ob):
    m=ob.data;m.calc_loop_triangles();n=len(m.vertices);v=np.zeros(n*3);m.vertices.foreach_get('co',v);t=np.zeros(len(m.loop_triangles)*3,int);m.loop_triangles.foreach_get('vertices',t);l=np.zeros_like(t);m.loop_triangles.foreach_get('loops',l)
    u=np.zeros((len(l),2))
    if m.uv_layers: q=np.zeros(len(m.loops)*2);m.uv_layers.active.data.foreach_get('uv',q);u=q.reshape(-1,2)[l]
    return v.reshape(-1,3),t.reshape(-1,3),u.reshape(-1,3,2)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(m):
    o=bpy.data.objects.new('o',m);bpy.context.collection.objects.link(o);bpy.context.view_layer.objects.active=o;o.select_set(True);return o
def decimate(V,F,U,n,weld=0):
    reset();o=obj(mesh(V,F,U))
    if weld: md=o.modifiers.new('w','WELD');md.merge_threshold=weld
    if n and len(F)>n: md=o.modifiers.new('d','DECIMATE');md.ratio=n/len(F)
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());o2=obj(bpy.data.meshes.new_from_object(e));return arrays(o2)
def comps(F,n):
    p=np.arange(n)
    def f(a):
        while p[a]!=a: p[a]=p[p[a]];a=p[a]
        return a
    for a,b,c in F:
        x,y,z=f(a),f(b),f(c);p[y]=x;p[f(z)]=x
    return np.array([f(i) for i in range(n)])
def view(V,F,ax,W=900,H=700,step=.1,marks=(),col=None,flip=1):
    """ax=(vodorovná osa, svislá osa, hloubka)"""
    a,b,c=ax;P=V[:,[a,b]]*[flip,1];lo=P.min(0);hi=P.max(0);k=min((W-60)/(hi[0]-lo[0]),(H-60)/(hi[1]-lo[1]));to=lambda p:(30+(p[...,0]-lo[0])*k,H-30-(p[...,1]-lo[1])*k)
    im=Image.new('RGB',(W,H),'#9aa59a');d=ImageDraw.Draw(im);T=V[F];N=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12
    s=np.clip(.35+.65*np.abs(N@(np.array([.35,.6,.72]) if c==2 else np.array([.72,.6,.35]))),0,1);z=T[:,:,c].mean(1)*(flip if c==0 else flip)
    X,Y=to(P[F]);o=np.argsort(z)
    C=np.repeat(s[:,None],3,1)*235 if col is None else s[:,None]*col*255
    for i in o: d.polygon([(X[i,q],Y[i,q]) for q in range(3)],fill=tuple(int(v) for v in C[i]))
    g=np.arange(np.floor(lo[0]/step)*step,hi[0]+step,step)
    for v in g: x=30+(v-lo[0])*k;d.line([(x,0),(x,H)],fill='#c33' if abs(v)<1e-6 else '#6a7a6a',width=1);d.text((x+1,2),f'{v*flip:.1f}',fill='black')
    for v in np.arange(np.floor(lo[1]/step)*step,hi[1]+step,step): y=H-30-(v-lo[1])*k;d.line([(0,y),(W,y)],fill='#6a7a6a');d.text((2,y-10),f'{v:.1f}',fill='black')
    for m in marks: x,y=to(np.array([m[a]*flip,m[b]]));d.ellipse([x-4,y-4,x+4,y+4],outline='red',width=2)
    return im
