"""Rostliny, které nejsou mezi skeny: kostra roste podle pravidel, listy a kůra jsou skeny Poly Haven (CC0).
   Spouští se z pracovní složky, kde je src/ s povrchy a trees/ se skeny; potřebuje Python s modulem bpy (Blender) a scipy.
   python scripts/build_plants.py oak maple …      → trees/<druh>/<druh>.blend
   python scripts/render_plants.py <model> <objekt> <název> …   → imp/<název>.npz
   python scripts/pack_plants.py imp               → media/camera/p-*.webp a plants.json"""
import bpy,sys,os,math,numpy as np
from mathutils import Vector,Matrix,Euler
from scipy.spatial import cKDTree
SP=''
rng=None
def R(a,b): return rng.uniform(a,b)
def clean(): bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name,col=None,tex=None,nrm=None,rough=.7,trans=0,tint=(1,1,1),noise=None,scale=(1,1,1),glow=(1.5,1.45,.7)):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];L=t.links.new;N=t.nodes.new
    b.inputs['Roughness'].default_value=rough;b.inputs['Specular IOR Level'].default_value=.25
    uv=N('ShaderNodeUVMap');mp=N('ShaderNodeMapping');mp.inputs['Scale'].default_value=scale;L(uv.outputs[0],mp.inputs[0]);out=None
    if tex:
        i=N('ShaderNodeTexImage');i.image=bpy.data.images.load(os.path.abspath('src/')+'/'+tex);L(mp.outputs[0],i.inputs[0]);out=i.outputs[0]
    else:
        c=N('ShaderNodeRGB');c.outputs[0].default_value=(*col,1);out=c.outputs[0]
    at=N('ShaderNodeAttribute');at.attribute_name='tone';x=N('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;L(out,x.inputs[6]);L(at.outputs[0],x.inputs[7]);out=x.outputs[2]
    y=N('ShaderNodeMix');y.data_type='RGBA';y.blend_type='MULTIPLY';y.inputs[0].default_value=1;L(out,y.inputs[6]);y.inputs[7].default_value=(*tint,1);out=y.outputs[2]
    if noise:
        n=N('ShaderNodeTexNoise');n.inputs['Scale'].default_value=noise;r=N('ShaderNodeMapRange');r.inputs[1].default_value=.3;r.inputs[2].default_value=.7;r.inputs[3].default_value=.62;r.inputs[4].default_value=1.25;L(n.outputs[0],r.inputs[0]);z=N('ShaderNodeVectorMath');z.operation='SCALE';L(out,z.inputs[0]);L(r.outputs[0],z.inputs[3]);out=z.outputs[0]
        bp=N('ShaderNodeBump');bp.inputs['Strength'].default_value=.25;L(n.outputs[0],bp.inputs['Height']);L(bp.outputs[0],b.inputs['Normal'])
    L(out,b.inputs['Base Color'])
    if nrm:
        i=N('ShaderNodeTexImage');i.image=bpy.data.images.load(os.path.abspath('src/')+'/'+nrm);i.image.colorspace_settings.name='Non-Color';L(mp.outputs[0],i.inputs[0]);n=N('ShaderNodeNormalMap');n.inputs[0].default_value=1.4;L(i.outputs[0],n.inputs[1]);L(n.outputs[0],b.inputs['Normal'])
    if trans:
        tr=N('ShaderNodeBsdfTranslucent');g=N('ShaderNodeVectorMath');g.operation='MULTIPLY';g.inputs[1].default_value=glow;L(out,g.inputs[0]);L(g.outputs[0],tr.inputs[0]);k=N('ShaderNodeMixShader');k.inputs[0].default_value=trans;L(b.outputs[0],k.inputs[1]);L(tr.outputs[0],k.inputs[2]);L(k.outputs[0],t.nodes['Material Output'].inputs[0])
    return m
class Mesh:
    def __init__(s): s.v=[];s.f=[];s.u=[];s.t=[];s.m=[];s.n=0
    def grid(s,P,U,tone=1,mi=0,closed=False):
        """P[j][i]"""
        P=np.asarray(P,'f');h,w=P.shape[:2];U=np.asarray(U,'f').reshape(-1,2);T=np.broadcast_to(np.asarray(tone,'f'),(h,w)).reshape(-1)
        s.v.append(P.reshape(-1,3));s.u.append(U);s.t.append(T);j,i=np.mgrid[0:h-1,0:w-1];a=(j*w+i+s.n).ravel();s.f.append(np.stack([a,a+1,a+w+1,a+w],1));s.m.append(np.full(len(a),mi));s.n+=h*w
    def obj(s,name,mats):
        V=np.concatenate(s.v);F=np.concatenate(s.f);U=np.concatenate(s.u);T=np.concatenate(s.t);M=np.concatenate(s.m)
        me=bpy.data.meshes.new(name);me.from_pydata(V.tolist(),[],F.tolist());uv=me.uv_layers.new(name='UVMap');uv.data.foreach_set('uv',U[F.ravel()].ravel());c=me.attributes.new('tone','FLOAT_COLOR','POINT');c.data.foreach_set('color',np.stack([T,T,T,np.ones_like(T)],1).ravel().astype('f'))
        for m in mats: me.materials.append(m)
        me.polygons.foreach_set('material_index',M.astype('i'));me.polygons.foreach_set('use_smooth',np.ones(len(F),bool));me.update();o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);return o
def tube(M,pts,rad,side,vs=1.,mi=0,tone=1,rib=None):
    pts=np.asarray(pts,'f');d=np.gradient(pts,axis=0);d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9;up=np.array([0,1,0.]) if abs(d[0][2])>.8 else np.array([0,0,1.]);X=np.zeros_like(d);x=np.cross(up,d[0])
    for i in range(len(d)): x=x-d[i]*np.dot(x,d[i]);x=x/(np.linalg.norm(x)+1e-9);X[i]=x
    Y=np.cross(d,X);a=np.linspace(0,2*np.pi,side+1);L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))])
    r=np.asarray(rad)[:,None]*np.ones(side+1) if rib is None else np.asarray(rad)[:,None]*rib(a)[None]
    P=pts[:,None]+X[:,None]*(np.cos(a)[None,:,None]*r[...,None])+Y[:,None]*(np.sin(a)[None,:,None]*r[...,None]);U=np.stack([np.broadcast_to(a/6.283*max(1,round(float(np.max(rad))*5)),(len(pts),side+1)),np.broadcast_to(L[:,None]*vs,(len(pts),side+1))],2);M.grid(P,U,tone,mi)
def leafblade(M,base,yaw,tilt,ln,wd,droop,mi=0,tone=1,fold=.25,seg=12,cross=4,prof=None,wave=0):
    t=np.linspace(0,1,seg+1);ang=tilt-droop*t**1.5;dx=np.cos(ang);dz=np.sin(ang);s=np.concatenate([[0],np.cumsum((dx[1:]+dx[:-1])/2)])*ln/seg;z=np.concatenate([[0],np.cumsum((dz[1:]+dz[:-1])/2)])*ln/seg
    w=wd*(prof(t) if prof else np.sin(np.clip(t*.93+.07,0,1)*np.pi)**.6);c=np.linspace(-1,1,cross+1);F=np.array([math.cos(yaw),math.sin(yaw),0]);S=np.array([-F[1],F[0],0]);nx=-np.sin(ang);nz=np.cos(ang)
    P=np.zeros((seg+1,cross+1,3));lift=np.abs(c)[None]*w[:,None]*fold+(wave*np.sin(t*21+yaw*5)[:,None]*c[None]*w[:,None] if wave else 0)
    P+=np.asarray(base)[None,None]+F[None,None]*(s[:,None]+nx[:,None]*lift)[...,None]+S[None,None]*(c[None]*w[:,None])[...,None];P[...,2]+=z[:,None]+nz[:,None]*lift
    M.grid(P,np.stack(np.broadcast_arrays((c[None]+1)/2,t[:,None]*3),2),tone*(.75+.35*t[:,None]),mi)
def save(name): os.makedirs(f'trees/{name}',exist_ok=True);bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(f'trees/{name}/{name}.blend'),compress=False);print('uloženo',name,flush=True)
# ---------- listnáče: prostorová kolonizace ----------
def broad(name,H=14,crown=(5.2,5.2,5),cz=8.6,trunk=3,seed=1,att=4200,twigsrc='island_tree_01',twigs=('a','b','c'),bark='bark_willow_02',tw=2.6,rb=.30,lean=.03,tintbark=(1,1,1),dens=1.5,shell=.35,kill=.45):
    global rng;clean();rng=np.random.default_rng(seed)
    p=rng.normal(size=(att*3,3));p/=np.linalg.norm(p,axis=1,keepdims=True);p*=rng.uniform(shell,1,(len(p),1))**.6;lob=1+.22*np.sin(p[:,0]*4+seed)*np.cos(p[:,1]*5+seed*2)+.15*np.sin(p[:,2]*6+p[:,0]*3);p=p*lob[:,None]*np.array(crown);p=p[(p[:,2]>-crown[2]*.8)][:att];A=p+np.array([0,0,cz])
    nodes=[np.array([0,0,-.3])];par=[-1];st=.28;x=nodes[0].copy();d=np.array([R(-lean,lean),R(-lean,lean),1.])
    while x[2]<trunk: d+=np.array([R(-.05,.05),R(-.05,.05),.06]);d/=np.linalg.norm(d);x=x+d*st;nodes.append(x);par.append(len(nodes)-2)
    alive=np.ones(len(A),bool)
    for it in range(140):
        T=cKDTree(np.array(nodes));dd,ii=T.query(A[alive]);ok=dd<(9 if it<25 else 3.2)
        if not ok.any(): break
        G={}
        for a,i in zip(A[alive][ok],ii[ok]): v=a-nodes[i];G.setdefault(i,[]).append(v/np.linalg.norm(v))
        n0=len(nodes)
        for i,l in G.items():
            v=np.sum(l,0);
            if par[i]>=0: v=v/len(l)+.35*(nodes[i]-nodes[par[i]])/st
            v=v+np.array([R(-.12,.12),R(-.12,.12),.05]);n=nodes[i]+v/np.linalg.norm(v)*st;nodes.append(n);par.append(i)
        dd,_=cKDTree(np.array(nodes[n0:])).query(A[alive]);k=np.where(alive)[0];alive[k[dd<kill]]=False
        if not alive.any() or len(nodes)>15000: break
    N=np.array(nodes);par=np.array(par);kids=[[] for _ in N]
    for i,q in enumerate(par):
        if q>=0: kids[q].append(i)
    r=np.zeros(len(N));
    for i in range(len(N)-1,-1,-1): r[i]=.011 if not kids[i] else sum(r[k]**2.35 for k in kids[i])**(1/2.35)
    k=rb/r[1];r=np.where(r<.02,r,.02+(r-.02)*(rb-.02)/(r[1]-.02))
    M=Mesh();seen=set()
    def chain(i):
        c=[i]
        while kids[c[-1]]: c.append(max(kids[c[-1]],key=lambda q:r[q]))
        return c
    todo=[0]
    while todo:
        s=todo.pop();c=chain(s);pts=[N[par[s]]] if par[s]>=0 else [];pts+=[N[q] for q in c];ra=[min(r[par[s]],r[s]*1.15)] if par[s]>=0 else [];ra+=[r[q] for q in c]
        if s==0: ra=[v*(1+1.0*math.exp(-max(0,q[2])*2.2)) for v,q in zip(ra,pts)]
        P=np.array(pts);
        if len(P)>3: P[1:-1]=(P[:-2]+2*P[1:-1]+P[2:])/4
        if len(P)>1: tube(M,P,ra,14 if ra[0]>.09 else 8 if ra[0]>.035 else 5,vs=.6)
        for a,q in enumerate(c):
            for w in kids[q]:
                if a+1>=len(c) or w!=c[a+1]: todo.append(w)
    o=M.obj(name,[mat('kura',tex=bark+'_d.jpg',nrm=bark+'_n.jpg',rough=.9,tint=tintbark)])
    f=f'trees/{twigsrc}/{twigsrc}.blend';pre={'island_tree_01':'island_tree_01_leaves_','tree_small_02':'tree_small_02_leaves_','island_tree_03':'island_tree_leaves_'}[twigsrc]
    with bpy.data.libraries.load(f) as (a,b): b.objects=[pre+t+'_LOD0' for t in twigs]
    src=[q.data for q in b.objects];cnt=0
    for i in range(len(N)):
        if r[i]>.03 or N[i][2]<trunk*.8: continue
        for _ in range(int(dens*(3 if r[i]<.014 else 1.6)+rng.random())):
            d=N[i]-N[par[i]];d/=np.linalg.norm(d)+1e-9;v=d*.7+rng.normal(size=3)*.75;v[2]+=.25;q=Vector(v).to_track_quat('Z','Y')@Euler((0,0,R(0,6.28))).to_quaternion();t=bpy.data.objects.new('t',src[rng.integers(len(src))]);s=tw*R(.75,1.25);t.matrix_world=Matrix.LocRotScale(Vector(N[i]+rng.normal(size=3)*.09),q,Vector((s,s,s)));t.parent=o;bpy.context.scene.collection.objects.link(t);cnt+=1
    print(name,'uzlů',len(N),'větviček',cnt);save(name)
# ---------- poušť, tropy, pole ----------
def saguaro(seed=1,arms=3,H=6.5,name='saguaro_a'):
    global rng;clean();rng=np.random.default_rng(seed);M=Mesh();rib=lambda a:1+.13*np.abs(np.cos(a*10))**.7-.09;ribn=20
    def col(pts,r0):
        n=len(pts);t=np.linspace(0,1,n);r=r0*np.minimum(1,np.sqrt(np.clip(1-((t-.93)/.07).clip(0,1)**2,0,1))+.02)*(1+.05*np.sin(t*9+R(0,6)));r[0]*=.8;tube(M,pts,r,120,mi=0,rib=rib,tone=(.62+.38*np.clip(t*4,0,1))[:,None]*(.62+.5*np.abs(np.cos(np.linspace(0,2*np.pi,121)*10))[None]))
        P=np.array(pts);d=np.gradient(P,axis=0);d/=np.linalg.norm(d,axis=1,keepdims=True);L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))])
        for h in np.arange(.1,L[-1],.045):
            c=np.array([np.interp(h,L,P[:,k]) for k in range(3)]);dd=np.array([np.interp(h,L,d[:,k]) for k in range(3)]);X=np.array([-dd[1]-1e-3,dd[0]+2e-3,0]);X/=np.linalg.norm(X);Y=np.cross(dd,X);rr=np.interp(h,L,r)
            for k in range(ribn):
                a=k/ribn*2*np.pi;n=X*math.cos(a)+Y*math.sin(a);b=c+n*rr*1.04
                for _ in range(3): v=n+rng.normal(size=3)*.7;v/=np.linalg.norm(v);s=np.cross(v,rng.normal(size=3));s/=np.linalg.norm(s);e=R(.025,.055);M.grid([[b-s*.0016,b+s*.0016],[b+v*e-s*.0004,b+v*e+s*.0004]],[[0,0],[1,0],[0,1],[1,1]],1,1)
    z=np.linspace(-.1,H,60);col(np.stack([.04*np.sin(z*.8),.03*np.cos(z*.7),z],1),.24)
    for k in range(arms):
        a=k*2.3+R(-.4,.4);h=R(.32,.52)*H;out=R(.5,.75);ln=R(.28,.5)*H;t=np.linspace(0,np.pi/2,16);P=[(math.cos(a)*(.15+out*math.sin(q)),math.sin(a)*(.15+out*math.sin(q)),h+out*.75*(1-math.cos(q))) for q in t];P+=[(P[15][0]+.03*math.sin(q*3),P[15][1],P[15][2]+q) for q in np.linspace(.05,ln,28)];col(P,R(.15,.19))
    M.obj(name,[mat('zelen',col=(.12,.17,.075),rough=.65,noise=5),mat('trny',col=(.55,.48,.36),rough=.8)]);save(name)
def opuntia(seed=2,name='opuntia_a'):
    global rng;clean();rng=np.random.default_rng(seed);M=Mesh()
    def pad(b,d,n,s,l):
        d=d/np.linalg.norm(d);n=n-d*np.dot(n,d);n/=np.linalg.norm(n);S=np.cross(d,n);t=np.linspace(0,np.pi,15);a=np.linspace(0,2*np.pi,25);P=[]
        for q in t:
            h=(1-math.cos(q))/2*s*2.1;w=math.sin(q)**.8*s*(.72+.3*(1-math.cos(q))/2);P.append([b+d*h+S*math.cos(k)*w+n*math.sin(k)*w*.17 for k in a])
        M.grid(P,np.zeros((15*25,2)),R(.8,1.15),0)
        for _ in range(60):
            u,v=R(-.8,.8),R(.1,.95);h=v*s*2.1;w=math.sin(math.acos(1-2*v))**.8*s*(.72+.3*v);sg=1 if rng.random()<.5 else -1;c=b+d*h+S*u*w+n*sg*w*.17*math.sqrt(1-u*u)
            for _ in range(3): q=n*sg+rng.normal(size=3)*.6;q/=np.linalg.norm(q);k=np.cross(q,rng.normal(size=3));k/=np.linalg.norm(k);e=R(.02,.045);M.grid([[c-k*.0012,c+k*.0012],[c+q*e,c+q*e+k*.0003]],[[0,0],[1,0],[0,1],[1,1]],1,1)
        if l<4:
            for _ in range(rng.integers(1,4) if l else 3): u=R(-.9,.9);h=(.72+.28*math.sqrt(1-u*u*.9))*s*2.05;c=b+d*h+S*u*s*.7;pad(c,d*.8+S*u*.9+np.array([0,0,.5])+rng.normal(size=3)*.2,n+rng.normal(size=3)*.7,s*R(.8,1.02),l+1)
    for k in range(7): a=k*.9;pad(np.array([math.cos(a)*R(.05,.5),math.sin(a)*R(.05,.5),-.03]),np.array([math.cos(a)*.6,math.sin(a)*.6,1.]),rng.normal(size=3)*np.array([1,1,.1]),R(.13,.17),0)
    M.obj(name,[mat('pad',col=(.16,.23,.10),rough=.55,noise=9),mat('trny',col=(.6,.52,.38))]);save(name)
def agave(seed=3,name='agave_a',n=46,ln=1.1,wd=.10,col=(.20,.27,.20)):
    global rng;clean();rng=np.random.default_rng(seed);M=Mesh()
    for i in range(n): t=i/n;leafblade(M,(0,0,.05+.12*t),i*2.39996,mix(.12,1.42,t**.8)+R(-.06,.06),ln*(1-.25*t)*R(.88,1.08),wd,mix(-.35,.02,t),tone=R(.8,1.12),fold=.45,seg=16,prof=lambda q:(.62+.5*np.sin(np.clip(q*1.25,0,1)*np.pi))*np.clip((1-q)*3.2,0,1)**.8)
    M.obj(name,[mat('list',col=col,rough=.5,trans=.06,noise=4)]);save(name)
def mix(a,b,t): return a+(b-a)*t
def yucca(seed=4,name='yucca_a'):
    global rng;clean();rng=np.random.default_rng(seed);M=Mesh();tops=[(0,0,.55)]+[(R(-.4,.4),R(-.4,.4),R(.3,1.1)) for _ in range(3)]
    for x,y,z in tops:
        tube(M,[(x*.4,y*.4,-.1),(x*.8,y*.8,z*.5),(x,y,z)],[.08,.075,.07],10,mi=1)
        for i in range(120): t=i/120;leafblade(M,(x,y,z-.12+.16*t),i*2.39996+R(-.1,.1),mix(-.7,1.45,t**.75),R(.5,.68),.014,R(.0,.25),tone=R(.7,1.2)*(1 if t>.18 else .9),fold=.3,seg=5,cross=2,mi=0 if t>.2 else 2,prof=lambda q:np.clip((1-q)*2.5,0,1)**.7)
    M.obj(name,[mat('list',col=(.19,.25,.12),rough=.5,trans=.1),mat('kmen',tex='palm_tree_bark_d.jpg',nrm='palm_tree_bark_n.jpg',tint=(.7,.6,.5)),mat('suche',col=(.42,.33,.2))]);save(name)
def palm(seed=5,name='palm_a',H=9,fan=False):
    global rng;clean();rng=np.random.default_rng(seed);M=Mesh();z=np.linspace(-.2,H,40);cx=.9*(z/H)**2*R(-1,1);cy=.7*(z/H)**2*R(-1,1);tube(M,np.stack([cx,cy,z],1),(.17+.13*np.exp(-np.maximum(z,0)*1.6))*(1+.05*np.sign(np.sin(z*24))),18,vs=.7,mi=1);top=np.array([cx[-1],cy[-1],H])
    n=34 if fan else 26
    for i in range(n):
        t=i/n;yaw=i*2.39996;tilt=mix(-.75,1.35,t**.85)+R(-.1,.1);dry=t<.12
        if fan:
            L=R(1.0,1.4);an=np.linspace(tilt,tilt-.35,8);F=np.array([math.cos(yaw),math.sin(yaw),0]);P=[top];
            for a in an[1:]: P.append(P[-1]+(F*math.cos(a)+np.array([0,0,math.sin(a)]))*L/7)
            tube(M,P,np.linspace(.02,.012,8),5,mi=0);c=P[-1];S=np.array([-F[1],F[0],0]);D=F*math.cos(an[-1])+np.array([0,0,math.sin(an[-1])]);U=np.cross(D,S)
            for k in np.linspace(-2.1,2.1,44):
                d=D*math.cos(k)+S*math.sin(k)+U*.18*abs(math.sin(k));ln=R(.7,.85)*(1-.12*abs(k));pt=[c+d*ln*q+np.array([0,0,-.42*q**2.6*ln]) for q in np.linspace(0,1,7)];w=np.cross(d,U);w/=np.linalg.norm(w)+1e-6;wd=np.sin(np.linspace(.12,1,7)*np.pi*.97)**.7*.021
                M.grid([[p-w*q+U*q*.5,p,p+w*q+U*q*.5] for p,q in zip(pt,wd)],np.zeros((21,2)),R(.75,1.15),2 if dry else 0)
        else:
            L=R(3.0,3.8);m=26;P=[top];a=tilt;F=np.array([math.cos(yaw),math.sin(yaw),0])
            for q in range(m): a-=.075*(1+q/m)*(1 if tilt>-.2 else .4);P.append(P[-1]+(F*math.cos(a)+np.array([0,0,math.sin(a)]))*L/m)
            tube(M,P,np.linspace(.035,.006,m+1),6,mi=0);S=np.array([-F[1],F[0],0])
            for q in np.arange(3,m,.42):
                i0=int(q);c=P[i0]*(1-(q-i0))+P[min(m,i0+1)]*(q-i0);D=P[min(m,i0+1)]-P[i0];D/=np.linalg.norm(D);ln=.85*math.sin(min(1,(q-2)/m*1.05)*np.pi*.86+.25)*R(.9,1.08);U=np.cross(S,D)
                for s in(-1,1):
                    d=S*s*.8+D*.55+U*(.12+R(-.1,.1));d/=np.linalg.norm(d);pt=[c+d*ln*e+np.array([0,0,-.5*ln*e**2]) for e in np.linspace(0,1,5)];w=np.cross(d,U+rng.normal(size=3)*.25);w/=np.linalg.norm(w);wd=np.array([.6,1,.9,.6,.05])*.022;M.grid([[p-w*e,p+w*e] for p,e in zip(pt,wd)],np.zeros((10,2)),R(.75,1.15),2 if dry else 0)
    M.obj(name,[mat('list',col=(.11,.17,.045),rough=.42,trans=.3),mat('kmen',tex='palm_tree_bark_d.jpg',nrm='palm_tree_bark_n.jpg',tint=(.62,.56,.48),scale=(1,1,1)),mat('suche',col=(.36,.26,.14),trans=.1)]);save(name)
def corn(seed=6,name='corn_a',k=5,spread=.35):
    global rng;clean();rng=np.random.default_rng(seed);M=Mesh()
    for j in range(k):
        x,y=(R(-spread,spread),R(-spread,spread));H=R(1.75,2.25);l=(R(-.06,.06),R(-.06,.06));z=np.linspace(-.05,H,14);tube(M,np.stack([x+l[0]*z,y+l[1]*z,z],1),np.linspace(.017,.007,14),8,mi=0);y0=R(0,6)
        for i in range(12): h=.12+i*(H-.35)/12;leafblade(M,(x+l[0]*h,y+l[1]*h,h),y0+i*math.pi+R(-.4,.4),R(.95,1.25),R(.65,.95)*(1-.35*abs(i/12-.5)),.042,R(1.5,2.6),tone=R(.8,1.15)*(.8 if i<3 else 1),fold=.35,seg=14,mi=1 if i<2 else 0,wave=.35,prof=lambda q:np.clip(q*9+.5,0,1)*np.clip((1-q)*1.5,0,1)**.8)
        for i in range(9): leafblade(M,(x+l[0]*H,y+l[1]*H,H-.05),i*2.4,1.45-.09*i,R(.18,.3),.006,R(.2,.6),mi=1,seg=6,cross=2)
        if rng.random()<.8: h=H*R(.42,.52);a=y0;b=np.array([x+l[0]*h,y+l[1]*h,h]);d=np.array([math.cos(a)*.35,math.sin(a)*.35,1.]);d/=np.linalg.norm(d);tube(M,[b,b+d*.06,b+d*.14,b+d*.21,b+d*.25],[.012,.028,.03,.02,.004],10,mi=0,tone=1.3)
    M.obj(name,[mat('list',col=(.13,.21,.05),rough=.45,trans=.35),mat('suche',col=(.42,.33,.16),trans=.2)]);save(name)
def reeds(seed=7,name='reeds_a',n=150):
    global rng;clean();rng=np.random.default_rng(seed);M=Mesh()
    for j in range(n): leafblade(M,(R(-.8,.8),R(-.35,.35),0),R(0,6.28),R(1.25,1.55),R(1.1,1.9),.008,R(.1,.7),tone=R(.7,1.2),seg=8,cross=2,mi=0 if rng.random()<.7 else 1,prof=lambda q:np.clip((1-q)*3,0,1))
    for j in range(16): x,y=R(-.7,.7),R(-.3,.3);h=R(1.3,1.8);tube(M,[(x,y,0),(x,y,h)],[.005,.004],5,mi=1);tube(M,[(x,y,h-.2),(x,y,h-.19),(x,y,h-.03),(x,y,h-.02)],[.004,.013,.013,.004],8,mi=2)
    M.obj(name,[mat('list',col=(.17,.22,.07),rough=.5,trans=.3),mat('suche',col=(.4,.31,.15),trans=.2),mat('palice',col=(.10,.05,.025),rough=.95)]);save(name)
def ocotillo(seed=8,name='ocotillo_a'):
    global rng;clean();rng=np.random.default_rng(seed);M=Mesh()
    for j in range(19):
        a=R(0,6.28);t=np.linspace(0,1,16);L=R(2.6,3.9);o=R(.12,.5);P=np.stack([np.cos(a)*o*L*t**1.2,np.sin(a)*o*L*t**1.2,L*t*(1-.1*o)],1);tube(M,P,np.linspace(.022,.007,16),7,mi=0,vs=2)
        for q in np.linspace(.08,.97,120): c=np.array([np.interp(q,t,P[:,k]) for k in range(3)]);leafblade(M,c,R(0,6.28),R(.2,1.1),R(.02,.036),.006,.2,mi=1,seg=2,cross=2)
    M.obj(name,[mat('kura',col=(.20,.17,.12),rough=.9,noise=20),mat('list',col=(.16,.22,.07),trans=.3)]);save(name)
J={'oak':lambda:broad('oak',H=14,crown=(5.6,5.4,4.6),cz=8.4,trunk=2.3,seed=11,tintbark=(.62,.58,.52)),'maple':lambda:broad('maple',crown=(4.3,4.4,5.6),cz=9,trunk=2.4,seed=23,tintbark=(.6,.57,.54),rb=.26,twigsrc='tree_small_02',tw=2.0),
'cotton':lambda:broad('cotton',crown=(6.6,6.2,5.2),cz=9.6,trunk=1.8,seed=31,tintbark=(.75,.72,.66),rb=.42,lean=.12,dens=1.4),'aspen':lambda:broad('aspen',crown=(2.0,2.0,4.9),cz=9,trunk=4,seed=43,rb=.13,att=2200,kill=.36,shell=.1,bark='palm_tree_bark',tintbark=(1.05,1.03,.95),tw=2.0),
'willow':lambda:broad('willow',crown=(3.6,3.4,2.9),cz=4.4,trunk=.9,seed=53,rb=.2,att=1500,twigsrc='island_tree_03',tw=2.2),
'saguaro_a':saguaro,'saguaro_b':lambda:saguaro(5,1,4.6,'saguaro_b'),'opuntia_a':opuntia,'agave_a':agave,'yucca_a':yucca,'palm_a':palm,'sabal_a':lambda:palm(9,'sabal_a',7,True),'corn_a':corn,'corn_b':lambda:corn(16,'corn_b',6,.45),'reeds_a':reeds,'ocotillo_a':ocotillo}
if __name__=='__main__':
    for k in sys.argv[1:]: J[k]()
