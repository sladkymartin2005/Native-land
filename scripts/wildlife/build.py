import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
"""build.py <druh…> : tvar, zbarvení, srst, váhy a úrovně detailu -> out/f-<druh>.bin + out/<druh>.json"""
import struct,os
from rig import *
rs=np.random.RandomState
def noise(P,f,seed=0):
    """hladký 3D šum 0..1"""
    q=P*f+seed*7.13;i=np.floor(q).astype(int);t=q-i;t=t*t*(3-2*t);r=np.zeros(len(P))
    h=lambda a:(np.sin(a[:,0]*127.1+a[:,1]*311.7+a[:,2]*74.7+seed)*43758.5453)%1
    for x in(0,1):
        for y in(0,1):
            for z in(0,1): r+=h(i+[x,y,z])*(t[:,0] if x else 1-t[:,0])*(t[:,1] if y else 1-t[:,1])*(t[:,2] if z else 1-t[:,2])
    return r
def tube(pts,rad,n=8,sub=5):
    p=np.array(pts,float);r=np.array(rad,float);t=np.linspace(0,len(p)-1,(len(p)-1)*sub+1);i=np.clip(t.astype(int),0,len(p)-2);u=(t-i)[:,None]
    g=lambda k:p[np.clip(k,0,len(p)-1)];a,b,c,d=g(i-1),g(i),g(i+1),g(i+2);q=.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u**2+(3*b-a-3*c+d)*u**3);R=np.interp(t,np.arange(len(r)),r)
    V=[];F=[];T=np.gradient(q,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);x=np.cross(T[0],[.3,.9,.2]);x/=np.linalg.norm(x)
    for k in range(len(q)):
        x=x-T[k]*(x@T[k]);x/=np.linalg.norm(x);y=np.cross(T[k],x)
        for m in range(n): w=m/n*2*np.pi;V.append(q[k]+R[k]*(np.cos(w)*x+np.sin(w)*y))
        if k:
            for m in range(n): e=(k-1)*n+m;f=(k-1)*n+(m+1)%n;F+=[[e,f,e+n],[f,f+n,e+n]]
    V.append(q[-1]+T[-1]*R[-1]);k=(len(q)-1)*n;F+=[[k+m,k+(m+1)%n,len(V)-1] for m in range(n)];return np.array(V),np.array(F)
def mirrored(tubes):
    V=[];F=[];o=0
    for p,r in tubes:
        for s in(1,-1):
            v,f=tube([[s*a,b,c] for a,b,c in p],r);f=f if s>0 else f[:,::-1];V.append(v);F.append(f+o);o+=len(v)
    return np.vstack(V),np.vstack(F)
def ball(c,r,n=12):
    V=[];F=[]
    for j in range(n//2+1):
        for i in range(n): a=j/(n//2)*np.pi;b=i/n*2*np.pi;V.append([c[0]+r*np.sin(a)*np.cos(b),c[1]+r*np.cos(a),c[2]+r*np.sin(a)*np.sin(b)])
    for j in range(n//2):
        for i in range(n): e=j*n+i;f=j*n+(i+1)%n;F+=[[e,f,e+n],[f,f+n,e+n]]
    return np.array(V),np.array(F)
# ---------- parohy a rohy ----------
ELK=[([(.028,.80,.375),(.07,.90,.33),(.135,1.02,.24),(.16,1.14,.14),(.15,1.24,.03),(.13,1.31,-.05)],[.014,.013,.012,.011,.008,.003]),
 ([(.03,.815,.372),(.045,.835,.44),(.06,.88,.50)],[.010,.008,.002]),([(.045,.855,.352),(.075,.875,.42),(.09,.93,.465)],[.009,.007,.002]),([(.105,.965,.285),(.145,.99,.345),(.155,1.05,.375)],[.009,.007,.002]),
 ([(.15,1.075,.195),(.185,1.13,.27),(.18,1.21,.295)],[.010,.008,.002]),([(.156,1.18,.10),(.175,1.27,.14),(.165,1.34,.14)],[.008,.006,.002])]
MULE=[([(.024,.80,.372),(.05,.86,.335),(.095,.915,.32),(.115,.955,.33)],[.010,.009,.008,.007]),([(.115,.95,.33),(.13,.99,.37),(.125,1.04,.39)],[.007,.005,.002]),([(.113,.95,.33),(.15,.99,.31),(.155,1.05,.315)],[.007,.005,.002]),
 ([(.125,.98,.358),(.10,1.02,.36),(.09,1.05,.37)],[.005,.004,.0015]),([(.142,.98,.314),(.175,1.01,.29),(.185,1.05,.295)],[.005,.004,.0015])]
WHITE=[([(.024,.80,.375),(.06,.86,.33),(.115,.90,.325),(.15,.935,.38),(.14,.955,.45)],[.010,.009,.008,.006,.002]),([(.04,.835,.35),(.045,.87,.37),(.04,.895,.38)],[.006,.004,.0015]),([(.105,.893,.325),(.115,.96,.32),(.11,1.02,.335)],[.007,.005,.002]),([(.14,.92,.36),(.145,.985,.37),(.13,1.03,.385)],[.006,.005,.0015])]
CARI=[([(.026,.80,.37),(.07,.87,.29),(.15,.97,.20),(.185,1.09,.18),(.16,1.20,.25),(.12,1.27,.33)],[.012,.011,.010,.009,.007,.003]),([(.03,.815,.375),(.035,.84,.45),(.03,.85,.52)],[.008,.008,.004]),([(.033,.843,.47),(.034,.88,.50),(.03,.90,.53)],[.006,.004,.0015]),
 ([(.055,.85,.32),(.085,.89,.40),(.09,.95,.45)],[.009,.007,.003]),([(.082,.91,.42),(.11,.94,.46),(.12,.97,.48)],[.005,.004,.0015]),([(.178,1.05,.18),(.19,1.08,.11),(.18,1.10,.07)],[.006,.004,.002]),
 ([(.168,1.17,.23),(.165,1.25,.19),(.155,1.30,.18)],[.007,.005,.002]),([(.145,1.23,.285),(.14,1.30,.26),(.13,1.35,.27)],[.006,.004,.002]),([(.18,1.13,.19),(.18,1.20,.13),(.175,1.25,.11)],[.007,.005,.002])]
PRONG=[([(.030,.795,.395),(.042,.86,.40),(.055,.915,.395),(.058,.955,.38),(.045,.965,.36)],[.013,.013,.010,.007,.002]),([(.050,.895,.402),(.053,.915,.43),(.054,.935,.445)],[.011,.008,.002])]
HORN=[([(.12,.785,.555),(.215,.77,.545),(.272,.81,.54),(.283,.87,.548),(.262,.925,.555)],[.040,.038,.030,.018,.004])]
# ---------- úpravy tvaru ----------
def thick(V,c,axis_r,k,pow_=1.):
    """rozšíří okolí úsečky c=(a,b) o násobek k"""
    a,b=np.array(c[0],float),np.array(c[1],float);d=b-a;t=np.clip(((V-a)@d)/(d@d),0,1);q=a+t[:,None]*d;w=1-sm(axis_r*.55,axis_r,np.linalg.norm(V-q,axis=1));return q+(V-q)*(1+(k-1)*w[:,None])
def rot(V,c,ang,w):
    """otočení kolem příčné osy v bodě c=(z,y) o ang·w"""
    a=ang*w;z=V[:,2]-c[0];y=V[:,1]-c[1];R=V.copy();R[:,2]=c[0]+z*np.cos(a)-y*np.sin(a);R[:,1]=c[1]+z*np.sin(a)+y*np.cos(a);return R
def shape_bison(V):
    x,y,z=V.T;V=V.copy()
    V=rot(V,(.30,.80),-.62,sm(.16,.52,z)*sm(.30,.52,y+.25*(z-.2)))                       # hlava dolů
    x,y,z=V.T;hd=sm(.38,.56,z);c=np.array([0,.62,.56]);V=V+(V-c)*[.34,.17,.13]*hd[:,None]     # mohutná hlava
    x,y,z=V.T;top=sm(.55,1.,y);hp=np.exp(-((z-.13)/np.where(z>.13,.21,.46))**2);V[:,1]+=top*(.150*hp-.03*np.exp(-((z+.45)/.22)**2)-.13*np.exp(-((z+.80)/.17)**2));V[:,0]*=1-.30*hp*sm(.88,1.2,V[:,1])   # hrb
    x,y,z=V.T;V[:,0]*=1-.20*sm(-.05,-.45,z)*sm(.35,.6,y)+.10*np.exp(-((z-.12)/.2)**2)*sm(.4,.6,y)
    V[:,1]-=.045*np.exp(-((z-.16)/.17)**2)*sm(.62,.45,y)*sm(.36,.45,y);V[:,1]+=.075*np.exp(-((z+.30)/.17)**2)*sm(.62,.42,y)*sm(-.52,-.44,z)      # hluboká hruď, vtažené břicho
    b=np.exp(-((z-.60)/.07)**2-((y-.40)/.06)**2)*(np.abs(x)<.1);V[:,1]-=.11*b               # vous
    return V
def shape_elk(V): V=thick(V,((0,.50,.12),(0,.72,.30)),.22,1.22);V=thick(V,((0,.49,-.3),(0,.48,.1)),.30,1.07);return V
def shape_cari(V): V=thick(V,((0,.52,.14),(0,.70,.29)),.20,1.18);V=thick(V,((0,.49,-.3),(0,.48,.1)),.30,1.09);return thick(V,((0,.745,.42),(0,.73,.5)),.09,1.22)
def shape_prong(V): V=thick(V,((0,.49,-.32),(0,.48,.12)),.30,1.12);V=thick(V,((0,.52,.14),(0,.70,.29)),.20,1.10);return V
def shape_coyote(V):
    V=V.copy();x,y,z=V.T;m=sm(.62,.80,z);V[:,0]*=1-.28*m;V[:,1]+=(0.762-V[:,1])*.18*m;V=thick(V,((0,.66,.36),(0,.80,.55)),.30,.84);leg=sm(.42,.3,y)*(z>-.7)*(np.abs(x)>.03)
    s=np.where(z>0,1,-1);c=np.where(z>0,.235,-.42);V[:,2]=np.where(leg>0,c+(V[:,2]-c)*(1-.12*leg),V[:,2]);e=sm(.90,1.0,y)*(np.abs(x)>.05);V[:,1]+=.05*e;return V
def shape_black(V): V=V.copy();x,y,z=V.T;V[:,1]-=.075*np.exp(-((z-.2)/.17)**2)*sm(.75,.98,y);return V
# ---------- barvy (sRGB 0-1) ----------
def base(V,N,k): return np.zeros((len(V),3)),np.full(len(V),k)
def limb(V): return sm(.42,.30,V[:,1])
def paint_deer(kind):
    P=dict(white=dict(back=C(.285,.195,.125),side=C(.375,.262,.168),belly=C(.72,.67,.59),leg=C(.41,.295,.19),neck=C(.345,.245,.16)),mule=dict(back=C(.25,.20,.155),side=C(.335,.27,.205),belly=C(.64,.59,.51),leg=C(.375,.29,.205),neck=C(.305,.25,.19)),
      elk=dict(back=C(.40,.305,.205),side=C(.455,.35,.24),belly=C(.27,.20,.145),leg=C(.25,.18,.125),neck=C(.22,.145,.095)),prong=dict(back=C(.43,.275,.145),side=C(.50,.33,.18),belly=C(.93,.90,.84),leg=C(.64,.475,.31),neck=C(.60,.42,.25)),
      cari=dict(back=C(.30,.235,.185),side=C(.385,.31,.245),belly=C(.66,.62,.55),leg=C(.21,.165,.13),neck=C(.70,.66,.59)))[kind]
    def f(V,N):
        x,y,z=V.T;n=noise(V,9,1)*.6+noise(V,23,2)*.4;c=mx(P['side'],P['back'],sm(.56,.62,y+.02*(n-.5))*sm(.25,.1,z));L=np.full(len(V),.018)
        neck=sm(.15,.26,z)*(y>.42);c=mx(c,P['neck'],neck*(1 if kind in('elk','cari') else .8))
        under=sm(.40,.355,y+.03*(n-.5))*(z>-.31)*(z<.10)*(np.abs(x)<.12);c=mx(c,P['belly'],under)
        leg=limb(V)*((z>.06)|(z<-.24))*(np.abs(x)>.035);c=mx(c,P['leg'],leg);L=mx(L[:,None],C(.007),leg)[:,0]
        inner=leg*sm(.0,-.6,N[:,0]*np.sign(x))*sm(.18,.3,y);
        if kind!='elk': c=mx(c,P['belly'],inner*.8)
        head=sm(.345,.39,z);L=L*(1-head)+.007*head;tl=(z<-.415)&(y<.53)&(np.abs(x)<.045)
        if kind=='white':
            c=mx(c,P['belly'],sm(.31,.28,z-.42*(y-.62))*0+sm(.30,.37,z)*sm(.715,.695,y)*.95);c=mx(c,C(.40,.29,.195),tl*1.);c=mx(c,C(.95,.93,.89),tl*sm(-.1,.45,N[:,2]));L=np.where(tl,.035,L)
            c=mx(c,C(.30,.225,.165),head*sm(.755,.80,y)*.8);c=mx(c,C(.88,.84,.77),head*sm(.487,.478,z)*sm(.462,.472,z));c=mx(c,C(.82,.78,.70),head*np.exp(-(((z-.408)/.022)**2+((y-.772)/.022)**2)*.9)*.75)
        if kind=='mule':
            r=sm(-.395,-.44,z)*sm(.33,.40,y);c=mx(c,C(.88,.85,.78),r);c=mx(c,C(.90,.87,.81),tl*1.);c=mx(c,C(.07,.06,.055),tl*sm(.445,.425,y));L=np.where(tl,.012,L);c=mx(c,C(.84,.81,.75),head*sm(.41,.45,z)*.85);c=mx(c,C(.20,.165,.14),head*sm(.785,.805,y)*.85);c=mx(c,C(.84,.80,.73),sm(.28,.36,z)*sm(.71,.69,y)*.8)
        if kind=='elk':
            r=sm(-.35,-.41,z+.10*(y-.5))*sm(.36,.42,y);c=mx(c,C(.80,.68,.50),r);L=L+.055*neck*sm(.02,-.4,N[:,1]-.4*N[:,2]-.25)*(1-head);c=mx(c,C(.30,.21,.145),head*.75);L=np.where(tl,.018,L);c=mx(c,C(.78,.66,.48),tl*1.);c=mx(c,C(.42,.31,.215),neck*sm(.2,.8,N[:,1])*.7)
        if kind=='prong':
            c=mx(c,P['belly'],sm(.50,.455,y+.02*(n-.5))*sm(.10,.05,z)*sm(-.30,-.25,z));r=sm(-.375,-.425,z)*sm(.34,.42,y);c=mx(c,C(.96,.94,.90),r);L=L+.02*r
            for q in(.655,.585): c=mx(c,C(.95,.92,.86),neck*np.exp(-(((y-q-.35*(z-.30)*-1)/.018)**2))*sm(-.1,.5,N[:,2]))
            c=mx(c,C(.13,.09,.07),head*sm(.42,.46,z)*sm(.742,.76,y)*.9);c=mx(c,C(.94,.91,.85),head*sm(.75,.72,y)*sm(.36,.385,z));c=mx(c,C(.11,.08,.06),np.exp(-(((z-.365)/.014)**2+((y-.715)/.02)**2)));c=mx(c,C(.95,.92,.86),tl*1.)
        if kind=='cari':
            L=L+.012;c=mx(c,C(.33,.265,.21),sm(.32,.38,z)*.95);c=mx(c,C(.82,.79,.73),head*sm(.47,.495,z));L=L+.06*neck*sm(.1,-.5,N[:,1]-.3*N[:,2])*(1-head);r=sm(-.39,-.44,z)*sm(.33,.40,y);c=mx(c,C(.90,.88,.83),r);c=mx(c,C(.92,.90,.86),tl*1.);c=mx(c,C(.82,.79,.72),leg*np.exp(-((y-.065)/.018)**2));c=mx(c,C(.60,.55,.48),sm(.45,.40,y)*sm(.52,.42,y)*sm(-.28,-.2,z)*sm(.1,.02,z)*.5)
        lip=sm(.495,.502,z)*sm(.75,.735,y);nose=sm(.493,.499,z)*sm(.722,.728,y);c=mx(c,C(.05,.045,.045),nose);L=np.where(nose>.5,0,L)
        hoof=sm(.036,.030,y);c=mx(c,C(.085,.075,.07),hoof);L=np.where(hoof>.3,0,L);return c*(.90+.2*n)[:,None],L,np.where((hoof>.5)|(nose>.5),1.,0.)
    return f
def paint_ear(kind):
    def f(V,N,c0):
        inside=sm(.1,.6,N[:,2]);return mx(c0*.92,C(.74,.67,.59),inside*.85),np.full(len(V),.009),np.zeros(len(V))
    return f
def paint_bison(V,N):
    x,y,z=V.T;n=noise(V,6,1)*.5+noise(V,17,2)*.5;fr=sm(-.16,.10,z+.10*(n-.5));c=mx(C(.325,.245,.18),C(.335,.245,.17),fr);c=mx(c,C(.47,.36,.25),fr*sm(.72,1.1,y)*sm(.5,.2,z)*.8);c=mx(c,C(.225,.165,.12),sm(.36,.48,z)*.95);c=mx(c,C(.185,.13,.095),sm(.58,.42,y)*fr*.9)
    c=mx(c,C(.23,.165,.12),sm(.45,.3,y)*.8);L=.022+.075*fr+.05*sm(.42,.55,z)*sm(.55,.75,y);L=L*(1-.85*sm(.62,.70,z)*sm(.62,.5,y));chap=fr*sm(.56,.48,y)*sm(.24,.32,y);L=L+.055*chap;L=np.where(y<.24,.012,L);beard=np.exp(-((z-.60)/.08)**2-((y-.30)/.10)**2);L=L+.05*beard
    nose=sm(.735,.755,z)*sm(.47,.44,y);c=mx(c,C(.055,.05,.05),nose);L=np.where(nose>.4,0,L);hoof=sm(.052,.044,y);c=mx(c,C(.06,.05,.045),hoof);L=np.where(hoof>.3,0,L);tl=(z<-.745)&(y<.80);L=np.where(tl,.012+.05*sm(.42,.33,y),L);L=np.minimum(L,.105);return c*(.78+.44*n)[:,None],L,np.where((hoof>.5)|(nose>.5),1.,0.)
def paint_bear(kind):
    P=dict(brown=(C(.235,.175,.125),C(.36,.285,.21),C(.155,.115,.085),C(.33,.255,.185)),black=(C(.058,.050,.048),C(.085,.07,.062),C(.045,.04,.04),C(.42,.29,.18)))[kind]
    def f(V,N):
        x,y,z=V.T;n=noise(V,5,1)*.5+noise(V,15,2)*.5;c=mx(P[0],P[1],sm(.55,1.,y+.25*(n-.5))*sm(.72,.4,z)*.9);c=mx(c,P[2],sm(.42,.22,y)*.9);mz=sm(.70,.77,z+.05*(n-.5));c=mx(c,P[3],mz*(1 if kind=='black' else .55));L=.052+.02*sm(.5,1.,y)*sm(.0,.25,z)*sm(.5,.35,z)+.018*sm(.5,.35,y)*sm(.2,.3,y)
        L=L*(1-.80*sm(.60,.74,z));L=np.where(y<.12,.02,L);nose=sm(.852,.862,z)*sm(.67,.69,y);c=mx(c,C(.03,.03,.03),nose);pad=sm(.022,.012,y);claw=sm(.385,.395,z)*(y<.05)+sm(-.43,-.42,z)*(y<.05)*(z<0);c=mx(c,C(.10,.08,.065),np.clip(claw,0,1));L=np.where((nose>.4)|(pad>.6)|(claw>.5),0,L);return c*(.82+.36*n)[:,None],L,np.where(nose>.4,1.,0.)
    return f
def paint_wolf(kind):
    P=dict(wolf=dict(back=C(.17,.155,.14),side=C(.355,.32,.275),low=C(.58,.54,.475),leg=C(.47,.405,.32),muz=C(.66,.62,.56),ear=C(.36,.30,.24)),coyote=dict(back=C(.29,.245,.195),side=C(.45,.375,.285),low=C(.82,.77,.68),leg=C(.62,.46,.30),muz=C(.60,.45,.31),ear=C(.52,.36,.22)))[kind]
    def f(V,N):
        x,y,z=V.T;n=noise(V,7,1)*.5+noise(V,21,2)*.5;q=y+.10*(n-.5);c=mx(P['side'],P['back'],sm(.70,.83,q)*sm(.62,.40,z));c=mx(c,P['low'],sm(.56,.44,q)*sm(-.42,-.3,z)*(np.abs(x)<.14)*.9);leg=sm(.50,.40,y);c=mx(c,P['leg'],leg*((z<-.22)|(z>.14))*(z>-.56));L=np.full(len(V),.042);ruff=sm(.24,.40,z)*sm(.62,.54,z);L=L+.040*ruff;L=mx(L[:,None],C(.012),sm(.42,.32,y)*(z>-.56))[:,0]
        tl=(z<-.50)&(y<.76);c=mx(c,mx(P['side'],P['back'],sm(-.1,.7,N[:,1]+.4*n)),tl*1.);c=mx(c,C(.06,.055,.05),tl*sm(-.76,-.80,z));L=np.where(tl,.065,L)
        head=sm(.55,.62,z);c=mx(c,mx(P['side'],P['ear'],.4),head*sm(.80,.90,y)*.8);c=mx(c,P['low'],head*sm(.80,.755,y)*.95);c=mx(c,P['muz'],sm(.70,.75,z)*sm(.79,.765,y));c=mx(c,mx(P['side'],P['ear'],.5),sm(.70,.76,z)*sm(.77,.79,y)*.8);c=mx(c,C(.85,.81,.74),np.exp(-(((z-.655)/.016)**2+((y-.862)/.014)**2))*.6);L=L*(1-head)+head*(.020*sm(.78,.66,z)+.004)
        ear=(y>.905)&(np.abs(x)>.055)&(z<.63);c=mx(c,P['ear'],ear*1.);c=mx(c,C(.80,.75,.67),ear*sm(.2,.7,N[:,2])*.8);L=np.where(ear,.010,L);nose=sm(.803,.812,z)*sm(.735,.75,y);mouth=np.exp(-(((y-.722-.10*(.80-z)*-0)/.006)**2))*sm(.70,.74,z)*.0;c=mx(c,C(.035,.035,.035),np.clip(nose+mouth,0,1));L=np.where((nose>.4)|(y<.012),0,L);return c*(.84+.32*n)[:,None],L,np.where(nose>.4,1.,0.)
    return f
EYE=dict(deer=[.0372,.774,.409,.0122],wolf=[None,.826,.678,.0125],bear=[None,.795,.772,.0135],bison=[None,.665,.655,.017])
#        zdroj, tvar, barva, ozdoby na hlavě, měřítko (metry na jednotku), největší délka srsti
SP=dict(whitetail=('deer',None,paint_deer('white'),WHITE,1.53),muledeer=('deer',None,paint_deer('mule'),MULE,1.62),elk=('deer',shape_elk,paint_deer('elk'),ELK,2.30),caribou=('deer',shape_cari,paint_deer('cari'),CARI,1.80),pronghorn=('deer',shape_prong,paint_deer('prong'),PRONG,1.42),
 bison=('bison',shape_bison,paint_bison,HORN,1.42),brownbear=('bear',None,paint_bear('brown'),None,1.12),blackbear=('bear',shape_black,paint_bear('black'),None,.88),wolf=('wolf',None,paint_wolf('wolf'),None,.96),coyote=('wolf',shape_coyote,paint_wolf('coyote'),None,.70))
def comb(a,V,W,P):
    """směr, kam srst leží: od čumáku k ocasu, na nohách dolů"""
    T={}
    for b,_ in BONES:
        k=b[:-1] if b[-1] in 'LR' else b;t=np.array(tip(a,P,b))-np.array(P[b]);t/=np.linalg.norm(t)+1e-9;T[b]=t if (k in LIMB or k in('ear','tail1','tail2')) else -t+np.array([0,-.35,0])
    d=sum(W[:,i:i+1]*T[b][None] for i,(b,_) in enumerate(BONES));return d
def ao(V,N,Vh,Fh,dist=.35,n=72):
    b=BVHTree.FromPolygons(Vh.tolist(),Fh.tolist());r=rs(5);D=r.normal(size=(n,3));D/=np.linalg.norm(D,axis=1,keepdims=True);o=np.ones(len(V))
    up=.62+.38*D[:,1]
    for i in range(len(V)):
        s=t=0
        for d,u in zip(D,up):
            k=d@N[i]
            if k<=.05: continue
            t+=k*u;h=b.ray_cast(Vector(V[i]+N[i]*.006),Vector(d),dist);s+=k*u*(1 if h[0] is None else (h[3]/dist)**.8*.6)
        g=0 if V[i,1]>.5 else 0;o[i]=s/(t+1e-9)
    return o
SHAGGY=0
def lod(V,F,n,det):
    """méně ploch na trupu, více na hlavě a nohách"""
    reset();ob=obj(mesh(V,F));md=ob.modifiers.new('a','DECIMATE');md.ratio=min(1,n*2.2/len(F));e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get());m=bpy.data.meshes.new_from_object(e);ob=obj(m)
    v=arrays(ob)[0];g=ob.vertex_groups.new(name='g');w=1-(.45 if len(F)>20000 and SHAGGY else .75)*det(v)
    for i,k in enumerate(w): g.add([i],float(k),'REPLACE')
    md=ob.modifiers.new('b','DECIMATE');md.ratio=n/len(m.polygons);md.vertex_group='g';md.vertex_group_factor=1.2;e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get());o2=obj(bpy.data.meshes.new_from_object(e));v,f,_=arrays(o2);return weld(v,f)
def pack(parts):
    out=b'';V,N,K,Co,L,Ao,I4,W4,F=parts
    lo,hi=V.min(0),V.max(0);s=(hi-lo).max()/2;c=(hi+lo)/2;q=np.round((V-c)/s*32767).astype('<i2');b=np.zeros((len(V),28),'u1')
    b[:,0:6]=q.view('u1').reshape(-1,6);b[:,6]=np.round(Ao*255);b[:,8:11]=np.round(N*127).astype('i1').view('u1');b[:,15]=np.round(L*127);b[:,12:15]=np.round(K*127).astype('i1').view('u1');b[:,16:20]=np.round(np.clip(Co,0,1)*255);b[:,20:24]=I4;b[:,24:28]=W4
    return b.tobytes(),F.astype('<u2').tobytes(),c.tolist(),float(s)
def four(W):
    i=np.argsort(-W,axis=1)[:,:4];w=np.take_along_axis(W,i,1);w/=w.sum(1,keepdims=True);q=np.floor(w*255).astype(int);q[:,0]+=255-q.sum(1);return i,q
def make(name):
    global SHAGGY;SHAGGY=name=='bison'
    src,sh,paint,deco,scale=SP[name];rk='bison' if src=='bison' else src;D=np.load(A+'q_'+('cow' if src=='bison' else src)+'.npz',allow_pickle=True);V,F=weld(D['V'],D['F']);l=label(V,F);bi=np.argmax(np.bincount(l));ears=None
    if src=='deer':
        V0=V;Vb,Fb=pick(V,F,l==bi);cs=[(k,V[l==k]) for k in range(l.max()+1) if k!=bi];hv=[k for k,v in cs if v[:,1].max()<.06];er=[k for k,v in cs if .80<v[:,1].max()<.84];ears=pick(V,F,np.isin(l,er));hoof=pick(V,F,np.isin(l,hv))
    elif src=='bison': Vb,Fb=pick(V,F,(l==bi));tail=pick(V,F,np.isin(l,[k for k in range(l.max()+1) if k!=bi and V[l==k][:,2].max()<-.61 and np.abs(V[l==k][:,0]).max()<.03]))
    else: Vb,Fb=V,F
    if len(Fb)>60000: Vb,Fb,_=decimate(Vb,Fb,None,60000,0);Vb,Fb=weld(Vb,Fb)
    if src=='bison':
        reset();ob=obj(mesh(Vb,Fb));md=ob.modifiers.new('s','SUBSURF');md.levels=md.render_levels=1;e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get());m_=bpy.data.meshes.new_from_object(e);m_.calc_loop_triangles();Vb=np.array([v.co for v in m_.vertices]);Fb=np.array([t.vertices for t in m_.loop_triangles]);print('##',len(Vb),len(Fb),Vb.min(0),Vb.max(0))
    shp=sh or (lambda v:v);Vs=shp(Vb)
    if src=='bison': Vs=smooth(Vs,Fb,5,.5)
    P=joints(rk,Vs if src=='bison' else Vb)
    for s in 'LR':
        if src!='bear': P['rad'+s][0]=mx(C(P['hum'+s][0]),C(P['can'+s][0]),np.array([.6]))[0,0];P['tib'+s][0]=mx(C(P['fem'+s][0]),C(P['met'+s][0]),np.array([.5]))[0,0]
        else: P['rad'+s][0]=P['can'+s][0]*1.12;P['tib'+s][0]=P['hto'+s][0]*1.06
    v0,f0,_=decimate(Vs,Fb,None,14000,0);v0,f0=weld(v0,f0);W0=smooth(heat(rk,v0,f0,P),f0,2);t0=cKDTree(v0);Nh=normals(Vs,Fb);th=cKDTree(Vs);j=J[rk];ix={b:i for i,(b,_) in enumerate(BONES)}
    ey=list(EYE[src]);
    if ey[0] is None: q=(np.hypot(Vs[:,2]-ey[2],Vs[:,1]-ey[1])<.012)&(Vs[:,0]>0);ey[0]=np.median(Vs[q,0])-.0035
    det=lambda v:np.clip(sm(j['head'][0]-.03,j['head'][0]+.02,v[:,2])+sm(j['met'][1]+.10,j['met'][1],v[:,1]),0,1)
    info=dict(scale=scale,joints=[[round(float(c),4) for c in P[b]] for b,_ in BONES],tips={b:[round(float(c),4) for c in tip(rk,P,b)] for b in('head','tail2','toeL','toeR','htoL','htoR')},lods=[]);blob=b''
    fm=0
    for nf in((8800,3800) if SHAGGY else (6800,1900)):
        v,f=lod(Vs,Fb,nf,det);S=[]
        def part(v,f,c,L,g,W,N): S.append((v,f,c,L,g,W,N))
        _,k=th.query(v);N=Nh[k];N=smooth(N,f,1,.3);N/=np.linalg.norm(N,axis=1,keepdims=True)
        dw,ki=t0.query(v,k=4);wi=1/(dw+1e-5);W=(W0[ki]*wi[...,None]).sum(1);W/=W.sum(1,keepdims=True)
        c,L,g=paint(v,N);part(v,f,c,L,g,W,N);rig=lambda n,b:np.eye(len(BONES))[np.full(n,ix[b])]
        if src=='deer':
            for vv,ff,w in((ears,)and[(ears[0],ears[1],'ear'),(hoof[0],hoof[1],'hoof')]):
                vv,ff,_=decimate(vv,ff,None,(420 if w=='ear' else 260)//(1 if nf>3000 else 2),0);vv,ff=weld(vv,ff);NN=normals(vv,ff)
                if w=='ear':
                    k2=dict(muledeer=1.795,whitetail=1.3,pronghorn=1.22).get(name,1.)
                    ce=np.array([[np.sign(q[0])*j['ear'][2],j['ear'][1],j['ear'][0]] for q in vv]);vv=ce+(vv-ce)*k2;c0=paint(np.tile([[.03,.79,.36]],(len(vv),1)),NN)[0];c,L,g=paint_ear(name)(vv,NN,c0);Wp=np.where(vv[:,:1]>0,rig(len(vv),'earL'),rig(len(vv),'earR'));part(vv,ff,c,L,g,Wp,NN)
                else: vv[:,1]=np.maximum(vv[:,1],0);part(vv,ff,np.tile(C(.085,.075,.07),(len(vv),1)),np.zeros(len(vv)),np.ones(len(vv)),np.where(vv[:,:1]>-.012,rig(len(vv),'htoL'),rig(len(vv),'htoR')),NN)
        if src=='bison':
            vv,ff=tail;vv,ff,_=decimate(vv,ff,None,300 if nf>3000 else 160,0);vv,ff=weld(vv,ff);vv=vv.copy();vv[:,1]=.80+(vv[:,1]-.95)*.66;vv[:,0]*=2.;vv[:,2]-=.012;NN=normals(vv,ff);c,L,g=paint(vv,NN);q=sm(j['tail2'][1]+.06,j['tail2'][1]-.06,vv[:,1])[:,None];part(vv,ff,c,np.where(vv[:,1]<.42,.05,.012),g,rig(len(vv),'tail1')*(1-q)+rig(len(vv),'tail2')*q,NN)
        for s in(1,-1):
            vv,ff=ball([ey[0]*s,ey[1],ey[2]],ey[3],12 if nf>3000 else 8);NN=normals(vv,ff);NN*=np.sign(((vv-[ey[0]*s,ey[1],ey[2]])*NN).sum(1,keepdims=True)+1e-9);g=2+np.clip((vv[:,1]-ey[1])/ey[3]*.5+.5,0,1);part(vv,ff,np.tile(C(.055,.035,.022) if src!='wolf' else C(.42,.28,.10),(len(vv),1)),np.zeros(len(vv)),g,rig(len(vv),'head'),NN)
        fb=sum(len(p[1]) for p in S)
        if deco:
            vv,ff=mirrored(deco);
            if nf<3000: vv,ff,_=decimate(vv,ff,None,len(ff)//3,0);vv,ff=weld(vv,ff)
            NN=normals(vv,ff);n=noise(vv,60,3);e=(vv[:,1]-.8)/.45
            if src=='bison': c=np.tile(C(.23,.21,.19),(len(vv),1))*(.8+.4*n)[:,None]
            elif name=='pronghorn': c=np.tile(C(.07,.06,.055),(len(vv),1))
            else: c=mx(C(.36,.265,.175),C(.72,.62,.48),np.clip(e*1.1,0,1)**1.3)*(.75+.5*n)[:,None]
            part(vv,ff,c,np.zeros(len(vv)),np.full(len(vv),.5),rig(len(vv),'head'),NN)
        o=0;FF=[]
        for p in S: FF.append(p[1]+o);o+=len(p[0])
        v=np.vstack([p[0] for p in S]);f=np.vstack(FF);c=np.vstack([p[2] for p in S]);L=np.concatenate([p[3] for p in S]);g=np.concatenate([p[4] for p in S]);W=np.vstack([p[5] for p in S]);N=np.vstack([p[6] for p in S])
        T=v[f];s=np.einsum('ij,ij->i',np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),N[f].sum(1));f=np.where(s[:,None]<0,f[:,::-1],f)
        K=comb(rk,v,W,P);K-=N*(K*N).sum(1,keepdims=True);K/=np.linalg.norm(K,axis=1,keepdims=True)+1e-6
        O=ao(v,N,Vs,Fb) if nf>3000 else O[cKDTree(v1).query(v)[1]]
        if nf>3000: v1=v
        fm=max(fm,L.max());I4,W4=four(W);kd=np.clip(g/3,0,1)
        vb,ib,ce,sc=pack((v,N,K,np.c_[c,kd],L/fm,O,I4,W4,f));info['lods'].append(dict(n=len(v),t=len(f)*3,body=fb*3,c=[round(q,5) for q in ce],s=round(sc,5)));blob+=vb+ib+(b'\0\0' if len(ib)%4 else b'')
    info['fur']=round(float(fm),4);os.makedirs('out',exist_ok=True);open(f'out/f-{name}.bin','wb').write(blob);json.dump(info,open(f'out/{name}.json','w'));print('##',name,len(blob),info['lods'],'srst',info['fur'],'oko',np.round(ey,4))
    # kontrolní obrázek
    np.savez(f'out/{name}.npz',v=v1);D0=blob
    return
if __name__=='__main__':
    for a in sys.argv[1:]: make(a)
