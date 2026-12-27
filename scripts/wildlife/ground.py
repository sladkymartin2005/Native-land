import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
"""ground.py : ptáci na zemi a na vodě ze skenů muzejních exponátů (podstavec a nohy odříznuté, nohy nové s klouby), zajíc a aligátor"""
from build import *
S=W+'obj/an/'
W_=lambda *z:z
#   body, neck1, neck2, head, beak, tail; noha: koleno, kotník, prsty, x; povrch země
G=dict(
 goose=dict(s=.62,body=(0,.60),n1=(.44,.60),n2=(.455,.77),hd=(.50,.90),tip=(.68,.895),tail=(-.32,.60),tt=(-.55,.55),leg=[(.10,.47),(-.0,.30),(.07,.118)],x=.115,y0=.105,cut=lambda x,y,z:(y>.405),web=1,toe=.15,r=.022,squat=.05,col=(.10,.09,.085),n=3400,swim=.46),
 duck=dict(s=.36,body=(-.12,.42),n1=(.02,.63),n2=(.02,.74),hd=(.03,.87),tip=(.24,.80),tail=(-.35,.22),tt=(-.52,.08),leg=[(-.10,.22),(-.20,.14),(-.16,.07)],x=.10,y0=.06,cut=lambda x,y,z:(y>.165)|((z<-.29)&(y>.075)),web=1,toe=.13,r=.015,col=(.40,.42,.45),n=2600,swim=.3),
 swan=dict(s=1.02,body=(-.12,.42),n1=(.03,.50),n2=(.0,.70),hd=(.03,.90),tip=(.20,.93),tail=(-.35,.30),tt=(-.52,.20),leg=[(-.10,.30),(-.18,.19),(-.12,.075)],x=.085,y0=.062,cut=lambda x,y,z:((y>.268)|((z<-.27)&(y>.15)))&((z<.25)|(y>.4)),web=1,toe=.11,r=.013,col=(.08,.08,.08),n=2600,swim=.33),
 turkey=dict(s=1.0,body=(-.08,.55),n1=(.15,.70),n2=(.20,.80),hd=(.23,.92),tip=(.33,.965),tail=(-.33,.46),tt=(-.58,.34),leg=[(-.03,.41),(-.12,.29),(-.05,.142)],x=.07,y0=.13,cut=lambda x,y,z:(y>.385)|((z<-.17)&(y>.27)),toe=.085,r=.0095,col=(.42,.28,.25),n=5200),
 sagegrouse=dict(s=.40,body=(.0,.60),n1=(.40,.72),n2=(.60,.84),hd=(.74,.93),tip=(1.02,.90),tail=(-.42,.60),tt=(-.86,.54),leg=[(.15,.40),(-.05,.27),(.05,.10)],x=.10,y0=.08,cut=lambda x,y,z:(y>.352),toe=.15,r=.024,col=(.33,.28,.23),n=3000),
 gull=dict(s=.44,body=(-.05,.62),n1=(.30,.74),n2=(.36,.82),hd=(.40,.88),tip=(.62,.76),tail=(-.45,.40),tt=(-.66,.30),leg=[(.02,.46),(-.09,.32),(-.04,.12)],x=.09,y0=.105,cut=lambda x,y,z:(y>.425)|((z<-.17)&(y>.20)),web=1,toe=.12,r=.016,squat=.035,col=(.62,.45,.40),n=3000),
 crow=dict(s=.50,body=(.0,.72),n1=(.50,.76),n2=(.66,.78),hd=(.80,.74),tip=(1.09,.60),tail=(-.50,.62),tt=(-.92,.52),leg=[(.18,.62),(-.03,.47),(.08,.29)],x=.135,y0=.27,cut=lambda x,y,z:(y>.455-.085*z)&~((np.abs(z-.08)<.20)&(y<.60)),toe=.17,r=.022,col=(.05,.05,.05),n=2800),
 snowyowl=dict(s=.80,body=(.0,.60),n1=(.07,.78),n2=(.08,.82),hd=(.09,.86),tip=(.19,.86),tail=(-.15,.36),tt=(-.24,.20),leg=[(.05,.47),(.0,.43),(.04,.405)],x=.05,y0=.40,cut=lambda x,y,z:((y>.445)|((z<-.115)&(y>.17)))&(np.abs(x)<.30),toe=.05,r=.017,col=(.80,.77,.70),n=3000),
 hare=dict(s=.50,body=(-.08,.55),n1=(.14,.70),n2=(.18,.76),hd=(.17,.82),tip=(.29,.76),tail=(-.33,.40),tt=(-.42,.35),x=.1,y0=.115,cut=lambda x,y,z:(y>.165)&~((y<.20)&(z>.18)),n=3600),
)
GB=[('body',None),('neck1','body'),('neck2','neck1'),('head','neck2'),('tail','body'),('tibL','body'),('tarL','tibL'),('footL','tarL'),('tibR','body'),('tarR','tibR'),('footR','tarR')]
def heat2(v,f,g,x):
    B=[('body',g['tail'],g['n1']),('neck1',g['n1'],g['n2']),('neck2',g['n2'],g['hd']),('head',g['hd'],g['tip']),('tail',g['tail'],g['tt'])];o=np.zeros((len(v),len(GB)))
    A_=[];
    for b,p,q in B:
        p=np.array([0,p[1],p[0]]);q=np.array([0,q[1],q[0]]);d=q-p;t=np.clip(((v-p)@d)/(d@d),0,1);A_.append(np.linalg.norm(v-(p+t[:,None]*d),axis=1))
    D=np.array(A_).T;D[:,0]*=.62;w=1/(D+.012)**5;w/=w.sum(1,keepdims=True);w=smooth(w,f,3);ix=[0,1,2,3,4];o[:,ix]=w;return o/o.sum(1,keepdims=True)
def cone(a,b,r0,r1,n=6): return tube([a,(np.array(a)+b)/2,b],[r0,(r0+r1)/2,r1],n,1)
def make(name):
    g=G[name];src={'hare':'hare2','turkey':'turkey2'}.get(name,name);D=np.load(S+{'hare':'q_hare','turkey':'q_turkey2'}.get(name,'q_'+name)+'.npz',allow_pickle=True);V,F,U=D['V'],D['F'],D['U'];x,y,z=V.T;k=g['cut'](x,y,z);F_=k[F].all(1);F,U=F[F_],U[F_]
    # největší souvislý díl
    k=np.round(V*50000).astype(int);inv=np.unique(k,axis=0,return_inverse=True)[1].reshape(-1);l=label(V[np.unique(inv,return_index=True)[1]],inv[F])[inv];big=np.argmax(np.bincount(l[F[:,0]]));q=l[F[:,0]]==big;F,U=F[q],U[q]
    lods=[];blob=b'';J_=dict(body=g['body'],neck1=g['n1'],neck2=g['n2'],head=g['hd'],tail=g['tail']);jt=[]
    for b,_ in GB:
        if b in J_: jt.append([0,J_[b][1],J_[b][0]])
        elif 'leg' in g: i=dict(tib=0,tar=1,foot=2)[b[:-1]];s=1 if b[-1]=='L' else -1;jt.append([s*g['x'],g['leg'][i][1],g['leg'][i][0]])
        else: jt.append([0,0,0])
    # dlaždice s barvou nohou v rohu textury
    im=Image.open(S+src+'_Image_0.png').convert('RGB');W,H=im.size;tw=512;im=im.resize((tw,tw*H//W),Image.LANCZOS);A=np.asarray(im)/255.
    if name=='crow': g_=A.mean(2,keepdims=True);A=np.clip(g_*.62,.028,.17)*[.94,.97,1.09]
    if name in('goose','duck','gull','swan','snowyowl'): g_=dict(goose=1.25,duck=1.22,gull=1.28,swan=1.22,snowyowl=1.15)[name];A=1-(1-np.clip(A,0,1))**g_
    if name=='goose': g_=A.mean(2,keepdims=True);A=A*.45+.55*g_*[1.07,1.0,.90]
    im=Image.fromarray((np.clip(A,0,1)*255).astype(np.uint8))
    for nf in(g['n'],g['n']//4):
        v,f,u=decimate(V,F,U,nf,1e-6);uq=np.unique(f);m=np.full(len(v),-1);m[uq]=np.arange(len(uq));v=v[uq];f=m[f];N=normals(v,f)
        # vrcholy na švech textury rozdělit
        key=np.c_[f.reshape(-1),np.round(u.reshape(-1,2)*4096).astype(int)];_,ix,iv=np.unique(key,axis=0,return_index=True,return_inverse=True);vi=f.reshape(-1)[ix];uv=u.reshape(-1,2)[ix];w=heat2(v,f,g,0)[vi];ff=iv.reshape(-1,3);vv=v[vi];nn=N[vi];co=np.ones((len(vv),3));kd=np.zeros(len(vv))
        if name=='hare':
            pass
        P=[(vv,ff,nn,w,uv,co,kd)]
        if 'leg' in g:
            for s,q in((1,'L'),(-1,'R')):
                kn,an,to=[np.array([s*g['x'],p[1],p[0]]) for p in g['leg']];ii={b:i for i,(b,_) in enumerate(GB)};r=g['r'];n=7 if nf>1500 else 4
                def ad(a,b,r0,r1,bone,col=None):
                    p,t=cone(a,b,r0,r1,n);nm=normals(p,t);P.append((p,t,nm,np.eye(len(GB))[np.full(len(p),ii[bone+q])],np.zeros((len(p),2)),np.tile(C(*(col or g['col'])),(len(p),1)),np.full(len(p),.5)))
                ad(kn,an,r*(2.6 if name!='snowyowl' else 1.6),r*1.05,'tib');ad(an,to,r*1.0,r*.85,'tar')
                g0=np.array([to[0],g['y0']+.006,to[2]]);L_=g['toe'];tips=[]
                for a in(-.42,0,.42): e=g0+np.array([np.sin(a+.12*s),0,np.cos(a)])*L_*(1 if a==0 else .88);tips.append(e);ad(to+[0,-.002,0],e,r*.75,r*.3,'foot')
                ad(to,g0+np.array([0,0,-L_*.35]),r*.6,r*.25,'foot')
                if g.get('web'):
                    p=np.array([to]+[t*.96+to*.04 for t in tips]);t=np.array([[0,1,2],[0,2,3]]);P.append((p,t,np.tile([0,1.,0],(4,1)),np.eye(len(GB))[np.full(4,ii['foot'+q])],np.zeros((4,2)),np.tile(C(*g['col'])*.9,(4,1)),np.full(4,.5)))
        o=0;A_=[[] for _ in range(7)]
        for p in P:
            for i,e in enumerate(p): A_[i].append(e+o if i==1 else e)
            o+=len(p[0])
        v,f,N,w,uv,co,kd=[np.vstack(e) if e[0].ndim>1 else np.concatenate(e) for e in A_];Vw=v;O=np.ones(len(v))
        if nf==g['n']: O=.25+.75*ao(v,N,v,f,.3,48);v1=v
        else: O=O1[cKDTree(v1).query(v)[1]]
        O1=O if nf==g['n'] else O1
        L=np.zeros(len(v));fur=.0
        if name=='hare': L=np.full(len(v),.045)*(1-.7*sm(.12,.2,v[:,2])*sm(.72,.78,v[:,1]))*(1-.75*sm(.86,.92,v[:,1]));fur=.045
        K=np.zeros_like(v);K+=[0,-.35,-1];K-=N*(K*N).sum(1,keepdims=True);K/=np.linalg.norm(K,axis=1,keepdims=True)+1e-6
        I4,W4=four(w);vb,ib,ce,sc=pack((v,N,K if fur else K*0,np.c_[co,np.clip(kd/3,0,1)],L/(fur or 1),O,I4,W4,f));uu=np.round(np.clip(uv,0,1)*65535).astype('<u2');uu[:,1]=65535-uu[:,1];lods.append(dict(n=len(v),t=len(f)*3,body=len(f)*3,uv=1,c=[round(q,5) for q in ce],s=round(sc,5)));blob+=vb+uu.tobytes()+ib+(b'\0\0' if len(ib)%4 else b'')
    im.save(f'out/t-{name}.webp',quality=82);open(f'out/f-{name}.bin','wb').write(blob);info=dict(scale=g['s'],ground=1,fur=fur,y0=g['y0'],toe=g.get('toe',0),swim=g.get('swim'),squat=g.get('squat',0),joints=[[round(float(c),4) for c in j] for j in jt],tips=dict(head=[0,g['tip'][1],g['tip'][0]]),lods=lods);json.dump(info,open(f'out/{name}.json','w'))
    print('##',name,len(blob),[(l['n'],l['t']//3) for l in lods],os.path.getsize(f'out/t-{name}.webp'))
for a in sys.argv[1:]: make(a)
