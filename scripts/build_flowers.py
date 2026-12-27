"""Květiny severoamerické krajiny: každý stonek, list a okvětní lístek je prostorový model, žádná kresba.
   python scripts/build_flowers.py lupine_a paint_a …  → trees/<druh>/<druh>.blend, dál jako stromy (render_plants.py, pack_plants.py)
   lupine vlčí bob, paint kastileja, balsam balzamka a slunečnice, aster astra, poppy sluncovka, rod zlatobýl,
   fire vrbka, yarrow řebříček, tith tithonie, pick modráska (Pontederia)"""
import sys,os,math,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import build_plants as B
from build_plants import Mesh,tube,leafblade,mat,mix
R=B.R
G=(.10,.165,.05); GREY=(.165,.20,.10); W3=(1.15,1.15,1.15)
def start(seed): B.clean();B.rng=np.random.default_rng(seed);return Mesh()
def unit(v): v=np.asarray(v,'f');return v/(np.linalg.norm(v)+1e-9)
def petal(M,c,d,up,ln,wd,cup,mi,tone=1,seg=4,prof=lambda t:np.sin(np.clip(t*.86+.1,0,1)*np.pi)**.7,dish=.25):
    """okvětní lístek od bodu c směrem d, okraj se stáčí k up"""
    d=unit(d);up=unit(np.asarray(up)-d*np.dot(up,d));S=np.cross(d,up);t=np.linspace(0,1,seg+1);q=np.array([-1,0,1.]);w=wd*prof(t)
    P=np.asarray(c)[None,None]+(d[None]*(ln*t)[:,None]+up[None]*(cup*ln*t**2)[:,None])[:,None]+S[None,None]*(q[None]*w[:,None])[...,None]+up[None,None]*(np.abs(q)[None]*w[:,None]*dish)[...,None]
    M.grid(P,np.zeros(((seg+1)*3,2)),tone*(.8+.3*t[:,None]),mi)
def ball(M,c,r,mi,tone=1,flat=1.):
    a=np.linspace(0,2*np.pi,7);b=np.linspace(-1.5,1.5,5);P=np.stack([np.cos(b)[:,None]*np.cos(a)[None]*r,np.cos(b)[:,None]*np.sin(a)[None]*r,np.broadcast_to((np.sin(b)*r*flat)[:,None],(5,7))],2)+np.asarray(c)[None,None];M.grid(P,np.zeros((35,2)),tone,mi)
def stem(M,x,y,h,lean=.12,r=.0028,mi=0,n=9):
    a=R(0,6.28);l=R(0,lean)*h;t=np.linspace(0,1,n);P=np.stack([x+math.cos(a)*l*t**1.8,y+math.sin(a)*l*t**1.8,h*t*(1-.08*lean*t)],1);P[0,2]=-.03;tube(M,P,np.linspace(r,r*.55,n),5,mi=mi);return lambda q:np.array([np.interp(q,t,P[:,k]) for k in range(3)])
def spot(rx,ry): a=R(0,6.28);k=R(0,1)**.55;return rx*k*math.cos(a),ry*k*math.sin(a)
def grass(M,n,rx,ry,h,mi=0): [leafblade(M,(*spot(rx,ry),-.01),R(0,6.28),R(1.05,1.55),R(.4,1)*h,R(.002,.004),R(.2,1.3),tone=R(.7,1.25),seg=6,cross=2,mi=mi,prof=lambda q:np.clip((1-q)*3,0,1)) for _ in range(n)]
FRONT=np.array([0,-1.,0])
def daisy(M,c,d,r,n,wd,petals,disc,rd=.3,cup=.12,rows=1,dome=.6):
    d=unit(d);u=unit(np.cross(d,[.3,.2,1.]));v=np.cross(d,u)
    for k in range(rows):
        for i in range(n): a=i/n*6.283+R(-.08,.08)+k*.3;e=u*math.cos(a)+v*math.sin(a);petal(M,np.asarray(c)+e*r*rd*.7+d*.001*k,e+d*R(-.12,.16)+d*k*.25,d,r*(1-rd*.7)*R(.88,1.06)*(1-.2*k),wd,cup*R(-.6,1.2),petals,R(.82,1.15))
    m=46
    for i in range(m): a=i*2.39996;q=math.sqrt(i/m)*r*rd;ball(M,np.asarray(c)+(u*math.cos(a)+v*math.sin(a))*q+d*(r*rd*dome*(1-(i/m))+.001),r*rd*.13,disc,R(.6,1.25))
def spikes(name,seed,n,h,spike,size,bloom,tip,leaf,flower,rx=.42,ry=.3,base=0):
    M=start(seed)
    for _ in range(n):
        x,y=spot(rx,ry);H=R(*h);at=stem(M,x,y,H,.16,.0036);L=R(*spike);leaf(M,at,H,L);m=int(L/ (size*.62))
        for i in range(m):
            t=i/m;z=1-(1-t)*L/H;c=at(z);s=size*(1-.72*t**1.6);k=max(3,int(7-3*t))
            for j in range(k): a=j/k*6.283+i*.9+R(-.2,.2);e=np.array([math.cos(a),math.sin(a),0]);flower(M,c+e*s*.35,e,s,t,bloom if t<.78 else tip)
    return M
def bobs(M,c,e,s,t,mi):                                                         # květ vlčího bobu: pavéza a člunek
    up=np.array([0,0,1.]);petal(M,c,e*.5+up*.8,-e,s*.85,s*.42,.35,mi if B.rng.random()<.75 else 3,R(.75,1.25),3);petal(M,c,e+up*.25,up,s*.95,s*.30,.45,mi,R(.6,1.05),3,dish=.8)
def cross(M,c,e,s,t,mi):                                                        # čtyři lístky vrbky, nahoře poupata
    if t>.55: petal(M,c,e*.7+np.array([0,0,R(-.2,.7)]),[0,0,1],s*.9,s*.16,.1,2,R(.7,1.1),3);return
    f=unit(e+np.array([0,0,.25]));u=unit(np.cross(f,[0,0,1.]));v=np.cross(f,u);q=c+f*s*.55;tube(M,[c,q],[.0012,.0012],4,mi=2)
    for a in (.5,1.9,3.6,5.2): petal(M,q,u*math.cos(a)+v*math.sin(a)+f*.15,f,s*.72,s*.34,.1,1,R(.8,1.2),3)
    for a in range(4): petal(M,q,f+u*R(-.4,.4)+v*R(-.6,.1),u,s*.6,.0008,0,3,1,2)
def palmleaf(M,at,H,L):
    for _ in range(int(R(9,13))):
        q=R(.08,1-L/H-.04);b=at(q);a=R(0,6.28);e=np.array([math.cos(a),math.sin(a),0]);k=R(.05,.10);c=b+e*k+np.array([0,0,k*.7]);tube(M,[b,c],[.0014,.001],4,mi=0)
        for j in range(8): y=j/8*6.283;leafblade(M,c,y,R(.1,.55),R(.034,.055),.0062,R(.1,.5),tone=R(.8,1.2),fold=.35,seg=4,cross=2)
def lances(M,at,H,L):
    n=int((H-L)/.016)
    for i in range(n): q=mix(.10,1-L/H,i/n);leafblade(M,at(q),i*2.39996,R(.2,.8),R(.09,.14)*(1-.45*(i/n)),R(.007,.010),R(.5,1.1),tone=R(.75,1.2),fold=.2,seg=6,cross=2)
def lupine(name='lupine_a'):
    M=spikes(name,3,21,(.42,.74),(.13,.24),.0155,1,2,palmleaf,bobs);grass(M,50,.5,.34,.4)
    M.obj(name,[mat('list',col=(.11,.17,.075),trans=.3),mat('kvet',col=(.17,.125,.42),rough=.6,trans=.3,glow=(1.3,1.1,1.5)),mat('spicka',col=(.22,.27,.30),trans=.2),mat('svetly',col=(.42,.32,.64),trans=.3,glow=(1.3,1.1,1.4))]);B.save(name)
def fire(name='fire_a'):
    M=spikes(name,5,15,(.85,1.4),(.26,.42),.030,1,2,lances,cross,.45,.3)
    M.obj(name,[mat('list',col=G,trans=.3),mat('kvet',col=(.43,.085,.30),rough=.6,trans=.35,glow=(1.4,1,1.4)),mat('poupe',col=(.32,.045,.13),trans=.15),mat('nitky',col=(.75,.6,.7))]);B.save(name)
def pick(name='pick_a'):
    def big(M,at,H,L):
        for _ in range(3): a=R(0,6.28);x,y,_z=at(0);k=R(.5,.85)*H;c=np.array([x+math.cos(a)*.13,y+math.sin(a)*.1,k]);tube(M,[(x,y,-.05),(x+math.cos(a)*.06,y+math.sin(a)*.05,k*.6),c],[.006,.005,.004],5);leafblade(M,c,a,R(.6,1.2),R(.15,.21),R(.045,.06),R(.6,1.2),tone=R(.85,1.2),fold=.22,seg=10,cross=4,prof=lambda q:np.clip(q*7+.3,0,1)*np.clip((1-q)*1.25,0,1)**.75)
    M=spikes(name,7,13,(.62,.95),(.09,.15),.017,1,2,big,bobs,.48,.3)
    M.obj(name,[mat('list',col=(.09,.19,.05),rough=.35,trans=.25),mat('kvet',col=(.20,.15,.62),trans=.3,glow=(1.3,1.1,1.5)),mat('spicka',col=(.24,.24,.42),trans=.2),mat('svetly',col=(.40,.32,.80),trans=.3,glow=(1.3,1.1,1.4))]);B.save(name)
def paint(name='paint_a'):
    M=start(11)
    for _ in range(30):
        x,y=spot(.36,.26);H=R(.24,.48);at=stem(M,x,y,H,.18,.003);n=int(H/.02)
        for i in range(n): leafblade(M,at(mix(.05,.75,i/n)),i*2.4,R(.5,1.1),R(.035,.055),.0034,R(-.1,.4),tone=R(.8,1.2),seg=4,cross=2)
        L=R(.055,.095)/H
        for i in range(54):
            t=i/54;c=at(1-L*(1-t));a=i*2.39996;e=np.array([math.cos(a),math.sin(a),0]);k=mix(.75,1.5,t);d=e*math.cos(k)+np.array([0,0,math.sin(k)]);petal(M,c,d,-e,R(.022,.034),R(.0036,.0056),-.15,1 if t>.12 else 2,R(.72,1.3),4,lambda q:np.clip(q*3+.45,0,1)*np.clip((1-q)*3.4,0,1)**.6)
    grass(M,60,.42,.3,.34);M.obj(name,[mat('list',col=(.13,.17,.075),trans=.25),mat('listeny',col=(.62,.075,.03),rough=.6,trans=.3,glow=(1.4,1.1,.9)),mat('prechod',col=(.42,.12,.03),trans=.2)]);B.save(name)
def balsam(name='balsam_a',seed=13):
    M=start(seed)
    for _ in range(38): x,y=spot(.30,.22);leafblade(M,(x,y,-.01),math.atan2(y,x)+R(-.7,.7),R(.75,1.4),R(.17,.29),R(.024,.036),R(.5,1.2),tone=R(.75,1.2),fold=.3,seg=9,cross=4,wave=.12,prof=lambda q:np.clip((q-.22)*6,.06,1)*np.clip((1-q)*1.7,0,1)**.8)
    for _ in range(24):
        x,y=spot(.36,.26);H=R(.28,.56);at=stem(M,x,y,H,.3,.0036);d=np.array([R(-.7,.7),R(-1.1,-.05),R(.35,1.)]);daisy(M,at(1),d,R(.034,.046),int(R(13,19)),.0078,1,2,.30)
    grass(M,40,.45,.3,.4);M.obj(name,[mat('list',col=GREY,trans=.25),mat('kvet',col=(.80,.44,.03),rough=.55,trans=.3,glow=(1.25,1.15,.8)),mat('terc',col=(.40,.17,.02),rough=.9)]);B.save(name)
def bush(M,n,rx,ry,h,heads,leaf,spread=.28):
    """keřík s větvemi, na konci každé květ"""
    for _ in range(n):
        x,y=spot(rx*.5,ry*.5);H=R(*h);at=stem(M,x,y,H*.62,.25,.004)
        for i in range(int(H/.035)): leafblade(M,at(R(.1,1)),R(0,6.28),R(.1,.9),R(*leaf[0]),leaf[1],R(.2,.9),tone=R(.7,1.2),seg=5,cross=2)
        for _ in range(heads): q=R(.35,1);b=at(q);a=R(0,6.28);k=R(.3,1)*spread;e=b+np.array([math.cos(a)*k,math.sin(a)*k*.75,(1-q)*H*.62+H*.38*R(.55,1.05)-k*.25]);tube(M,[b,mix(b,e,.5)+np.array([0,0,-.015]),e],[.0024,.0019,.0014],4);[leafblade(M,mix(b,e,R(.2,.9)),R(0,6.28),R(.2,.9),leaf[0][0]*.7,leaf[1]*.7,.4,tone=R(.8,1.2),seg=3,cross=2) for _ in range(3)];yield e
def aster(name='aster_a'):
    M=start(17)
    for e in bush(M,12,.7,.5,(.45,.85),13,((.05,.09),.007)): daisy(M,e,[R(-.7,.7),R(-1.2,.2),R(.35,1.)],R(.015,.021),22,.0021,1,2,.28)
    grass(M,50,.45,.3,.5);M.obj(name,[mat('list',col=(.095,.15,.055),trans=.3),mat('kvet',col=(.30,.115,.56),rough=.6,trans=.3,glow=(1.35,1.1,1.5)),mat('terc',col=(.72,.40,.03),rough=.9)]);B.save(name)
def tith(name='tith_a'):
    M=start(19)
    for e in bush(M,9,.9,.6,(.9,1.5),9,((.12,.19),.026),.36): daisy(M,e,[R(-.7,.7),R(-1.2,.0),R(.3,.9)],R(.034,.044),12,.0105,1,2,.28)
    M.obj(name,[mat('list',col=(.10,.175,.045),trans=.3),mat('kvet',col=(.86,.16,.012),rough=.55,trans=.3,glow=(1.3,1.2,.8)),mat('terc',col=(.62,.26,.02),rough=.9)]);B.save(name)
def poppy(name='poppy_a'):
    M=start(23)
    for _ in range(170):                                                         # jemně dělené listy
        x,y=spot(.40,.28);b=np.array([x,y,0]);a=R(0,6.28);h=R(.06,.17);c=b+np.array([math.cos(a)*.05,math.sin(a)*.05,h]);tube(M,[b,c],[.0014,.001],4)
        for _ in range(9): leafblade(M,mix(b,c,R(.6,1)),R(0,6.28),R(.1,1.2),R(.02,.042),.0016,R(0,.6),tone=R(.8,1.2),seg=3,cross=2)
    for i in range(58):
        x,y=spot(.42,.30);H=R(.17,.36);at=stem(M,x,y,H,.35,.0021);c=at(1);d=unit([R(-.45,.45),R(-.55,.2),1.]);u=unit(np.cross(d,[.3,1,.1]));v=np.cross(d,u);r=R(.021,.031)
        if i%6==0: tube(M,[c,c+d*.012,c+d*.03],[.003,.0045,.0006],6,mi=0,tone=1.2);continue
        o=R(.35,1.15)
        for j in range(4): a=j*1.571+R(-.1,.1);e=u*math.cos(a)+v*math.sin(a);petal(M,c,e*o+d,-e*.3+d*.6,r*1.15,r*.80,.16,1,R(.85,1.15),5,lambda q:np.clip(q*1.5+.16,0,1)*np.clip((1-q)*4.5,0,1)**.45,dish=.32)
        for j in range(8): ball(M,c+d*R(.006,.012)+u*R(-.003,.003)+v*R(-.003,.003),.0012,2)
    grass(M,40,.5,.3,.3);M.obj(name,[mat('list',col=(.145,.195,.095),trans=.25),mat('kvet',col=(.90,.235,.008),rough=.5,trans=.4,glow=(1.25,1.15,.7)),mat('tycinky',col=(.75,.40,.03))]);B.save(name)
def rod(name='rod_a'):
    M=start(29)
    for _ in range(17):
        x,y=spot(.42,.28);H=R(.6,1.1);at=stem(M,x,y,H,.2,.0036);n=int(H/.022)
        for i in range(n): leafblade(M,at(mix(.06,.82,i/n)),i*2.39996,R(.35,.95),R(.06,.10)*(1-.5*i/n),.0065,R(.3,.9),tone=R(.75,1.2),seg=5,cross=2)
        for k in range(15):
            t=k/15;b=at(mix(.76,.995,t));a=k*2.39996;L=R(.07,.13)*(1-.65*t);P=[b+np.array([math.cos(a)*L*q,math.sin(a)*L*q,L*(.75*q-.62*q*q)]) for q in np.linspace(0,1,6)];tube(M,P,np.linspace(.0014,.0007,6),4)
            for q in np.linspace(.12,1,int(L/.0036)): c=np.array([np.interp(q,np.linspace(0,1,6),[p[j] for p in P]) for j in range(3)]);ball(M,c+np.array([R(-.004,.004),R(-.004,.004),R(.001,.007)]),R(.0024,.0040),1,R(.7,1.25),1.3)
    grass(M,40,.45,.3,.5);M.obj(name,[mat('list',col=(.105,.165,.05),trans=.3),mat('kvet',col=(.80,.45,.02),rough=.7,trans=.3,glow=(1.2,1.15,.8))]);B.save(name)
def yarrow(name='yarrow_a'):
    M=start(31)
    for _ in range(30):
        x,y=spot(.38,.27);H=R(.32,.62);at=stem(M,x,y,H,.2,.0028);c=at(1);r=R(.026,.044)
        for i in range(15): b=at(R(.02,.7));a=R(0,6.28);L=R(.05,.10);e=np.array([math.cos(a),math.sin(a),R(.3,1.1)]);[leafblade(M,b+e*L*q,a+s*1.2,R(.1,.6),.014*(1.15-q),.0013,.2,tone=R(.8,1.2),seg=2,cross=2) for q in np.linspace(.1,1,9) for s in(-1,1)];tube(M,[b,b+e*L],[.0012,.0007],4)
        for i in range(62): a=i*2.39996;q=math.sqrt(i/62)*r;p=c+np.array([math.cos(a)*q,math.sin(a)*q,R(-.002,.003)-q*q*4]);ball(M,p,R(.0032,.0045),1 if i%4 else 2,R(.8,1.1),.55);i%5 or tube(M,[c-np.array([0,0,.035]),p],[.0011,.0008],4)
    grass(M,60,.45,.3,.4);M.obj(name,[mat('list',col=(.13,.18,.085),trans=.25),mat('kvet',col=(.78,.76,.68),rough=.7,trans=.2,glow=W3),mat('stred',col=(.62,.56,.34),rough=.8)]);B.save(name)
if __name__=='__main__':
    for k in sys.argv[1:]: globals()[k.split('_')[0]]()
