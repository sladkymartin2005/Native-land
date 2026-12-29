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
def ray(a,z=0.): return np.array([math.cos(a),math.sin(a),z])
OBO=lambda t:np.clip(t*1.25+.10,0,1)**1.3*np.clip((1-t)*3.6,0,1)**.5                # obvejčitý lístek, nejširší před koncem
SPOON=lambda t:np.sin(np.clip(t*.80+.16,0,1)*np.pi)**.55
def bud(M,a,b,r,mi,tone=1):                                                      # poupě: vřeteno od a k b
    a,b=np.asarray(a),np.asarray(b);q=np.linspace(0,1,6);tube(M,a+(b-a)*q[:,None],r*np.array([.35,.85,1,.85,.5,.06]),6,mi=mi,tone=tone)
def fireweed(M,at,H,L,x,y):
    """hrozen vrbky: dole tobolky, uprostřed rozevřené čtyřčetné květy na stopkách, nahoře převislá a zmenšující se poupata"""
    n=int(R(58,74));pod=R(.10,.24);op=pod+R(.30,.42)
    for i in range(n):
        t=i/n;c=at(1-L*(1-t**.86)/H);a=i*2.39996+R(-.2,.2);e=ray(a)
        if t<pod:                                                                # tobolky a zavadlé květy
            k=R(.042,.066);p=c+e*.010+np.array([0,0,.004]);q=p+(e*R(.75,.95)+np.array([0,0,R(.35,.75)]))*k;tube(M,[c,p,(p+q)/2+np.array([0,0,-.003]),q],[.0007,.0012,.0013,.0006],5,mi=4,tone=R(.75,1.2))
        elif t<op:
            pd=R(.015,.024);f=unit(e+np.array([0,0,R(-.12,.22)]));q=c+e*pd+np.array([0,0,R(-.002,.006)]);tube(M,[c,(c+q)/2+np.array([0,0,.002]),q],[.0008,.0010,.0012],4,mi=4)
            u=unit(np.cross(f,[0,0,1.]));v=np.cross(u,f);r=R(.0125,.0165);sh=R(.72,1.18);w=R(-.12,.12)
            for ax,ay in ((.80,.62),(-.80,.62),(.86,-.42),(-.86,-.42)): petal(M,q,u*(ax+w)+v*ay+f*R(.12,.42),f,r*R(.92,1.06),r*.56,R(-.10,.16),1,sh*R(.90,1.12),5,OBO,dish=.12)
            for ax,ay in ((0,1),(1,.05),(-1,.05),(0,-1)): petal(M,q-f*.0008,u*ax+v*ay+f*.10,f,r*.92,.0013,0,2,R(.8,1.1),3)
            for _ in range(5): z=q+f*r*R(.45,.8)+u*R(-.4,.4)*r+v*R(-.75,.05)*r;tube(M,[q,z],[.00025,.0002],3,mi=3);ball(M,z,.0008,3)
        else:
            s=(1-(t-op)/(1-op))**.8;k=mix(.004,.017,s);p=c+e*mix(.002,.014,s)+np.array([0,0,mix(.002,-.002,s)]);bud(M,p,p+(e*.55+np.array([0,0,mix(.8,-.75,s)]))*k,mix(.0009,.0026,s),2,R(.75,1.2));tube(M,[c,p],[.0006,.0006],3,mi=4)
def pea(M,c,e,s,t,mi,tone):
    """květ vlčího bobu: nafouklá křídla a dozadu ohnutá pavéza se světlou skvrnou"""
    up=np.array([0,0,1.]);f=unit(e+up*mix(.10,1.1,t**2));u=unit(np.cross(f,up));v=np.cross(u,f);b=c+e*s*.42
    tube(M,[c,b],[.0005,.0006],3,mi=2);q=np.linspace(0,1,6);g=np.array([.22,.66,.86,.80,.52,.08])*s*.36
    a=np.linspace(0,6.283,8);P=np.stack([b+f*s*x+v*(-.10*s*math.sin(x*3.1))+(u[None]*np.cos(a)[:,None]*.72+v[None]*np.sin(a)[:,None])*r for x,r in zip(q,g)]);M.grid(P,np.zeros((48,2)),tone*R(.8,1.1),mi)      # křídla
    if t<.8:
        for sd in(-1,1): petal(M,b+f*s*.10,v*1.0+u*sd*.42+f*.12,f,s*.80,s*.34,-.30,mi,tone*R(.95,1.25),4,SPOON,dish=-.35)
        petal(M,b+f*s*.13+v*s*.10,v+f*.16,f,s*.42,s*.13,-.16,3,1.15,3,SPOON)
def whorls(M,at,H,L,size):
    """hrozen vlčího bobu v přeslenech; dole řidší, k vrcholu stříbřitá poupata"""
    z=0.;w=0;tn=R(.82,1.15)
    while z<L-.004:
        t=z/L;c=at(1-(L-z)/H);s=size*(1-.72*t**2.1);k=int(round(mix(7,4,t)))
        for j in range(k): e=ray(j/k*6.283+w*.61+R(-.16,.16));pea(M,c+np.array([0,0,R(-.003,.003)]),e,s*R(.88,1.08),t,1 if t<.86 else 2,tn*R(.85,1.15))
        z+=size*mix(1.02,.34,t)*R(.9,1.1);w+=1
def palmleaf(M,at,H,L):
    for _ in range(int(R(11,15))):
        q=R(.04,max(.08,1-L/H-.05));b=at(q);a=R(0,6.28);e=ray(a);k=R(.05,.12);c=b+e*k+np.array([0,0,k*R(.5,1.)]);tube(M,[b,b+(c-b)*.5+np.array([0,0,.008]),c],[.0014,.0012,.0009],4,mi=0)
        n=int(R(7,10));ln=R(.034,.052);tl=R(-.75,.75);ya=R(0,6.28);tn=R(.75,1.25)      # list je celý nakloněný, proto je zblízka vidět hvězda, ne čárka
        for j in range(n): y=ya+j/n*6.283;leafblade(M,c,y,.30+tl*math.cos(y-a),ln*R(.85,1.1),.0062,R(.1,.6),tone=tn*R(.9,1.1),fold=.55,seg=5,cross=2,prof=OBO)
def lances(M,at,H,L):
    n=int((H-L)/.0125);h=R(.85,1.15)
    for i in range(n): q=mix(.07,1-L/H+.01,i/n);leafblade(M,at(q),i*2.39996+R(-.15,.15),R(.15,.7),R(.085,.135)*h*(1-.45*(i/n)**2)*min(1,.45+q*3),R(.0062,.0092),R(.5,1.2),tone=R(.72,1.2),fold=.22,seg=7,cross=2)
def lupine(name='lupine_a'):
    M=start(3)
    for _ in range(19): x,y=spot(.40,.28);H=R(.40,.72);at=stem(M,x,y,H,.20,.0032);L=R(.12,.23);palmleaf(M,at,H,L);whorls(M,at,H,L,R(.0135,.0160))
    grass(M,70,.5,.34,.4)
    M.obj(name,[mat('list',col=(.115,.18,.07),trans=.3),mat('kvet',col=(.150,.105,.42),rough=.55,trans=.32,glow=(1.3,1.1,1.5)),mat('poupe',col=(.24,.27,.27),trans=.2),mat('skvrna',col=(.62,.55,.70),trans=.3,glow=(1.2,1.1,1.2))]);B.save(name)
def fire(name='fire_a'):
    M=start(5)
    for _ in range(17): x,y=spot(.46,.30);H=R(.85,1.42);at=stem(M,x,y,H,.15,.0034);L=R(.24,.38);lances(M,at,H,L);fireweed(M,at,H,L,x,y)
    grass(M,60,.5,.32,.5)
    M.obj(name,[mat('list',col=(.095,.165,.055),trans=.3),mat('kvet',col=(.56,.125,.40),rough=.55,trans=.38,glow=(1.35,1.05,1.35)),mat('poupe',col=(.30,.040,.13),trans=.15),mat('nitky',col=(.72,.62,.62)),mat('stopka',col=(.24,.070,.085),trans=.1)]);B.save(name)
def pick(name='pick_a'):
    def big(M,at,H,L):
        for _ in range(3):
            a=R(0,6.28);x,y,_z=at(0);k=R(.5,.85)*H;T=np.linspace(0,1,8);w=R(.09,.16);P=np.stack([x+math.cos(a)*w*T**1.7,y+math.sin(a)*w*.75*T**1.7,-.05+(k+.05)*T],1);tube(M,P,np.linspace(.0058,.0032,8),6)
            leafblade(M,P[-1],a+R(-.3,.3),R(.7,1.25),R(.15,.21),R(.044,.058),R(.6,1.3),tone=R(.75,1.2),fold=.22,seg=14,cross=6,prof=lambda q:np.clip(q*9+.30,0,1)**.6*np.clip((1-q)*1.18,0,1)**.72)      # srdčitý list
    def star(M,c,e,s,t,mi):                                                     # drobný šestičetný květ
        f=unit(e+np.array([0,0,R(-.1,.4)]));u=unit(np.cross(f,[0,0,1.]));v=np.cross(u,f);q=c+f*s*.5;tn=R(.75,1.2)
        if t>.74: bud(M,c,c+f*s*1.1,s*.16,2,tn);return
        for i in range(6): a=i*1.047+.5;petal(M,q,u*math.cos(a)+v*math.sin(a)+f*.35,f,s*.62,s*.17,.1,3 if i==1 else mi,tn*R(.9,1.1),3)
    M=spikes(name,7,13,(.62,.95),(.09,.15),.0165,1,2,big,star,.48,.3)
    M.obj(name,[mat('list',col=(.09,.19,.05),rough=.35,trans=.25),mat('kvet',col=(.20,.15,.62),trans=.3,glow=(1.3,1.1,1.5)),mat('spicka',col=(.24,.24,.42),trans=.2),mat('svetly',col=(.40,.32,.80),trans=.3,glow=(1.3,1.1,1.4))]);B.save(name)
def paint(name='paint_a'):
    M=start(11)
    for _ in range(30):
        x,y=spot(.36,.26);H=R(.24,.48);at=stem(M,x,y,H,.18,.003);n=int(H/.02)
        for i in range(n): leafblade(M,at(mix(.05,.75,i/n)),i*2.4,R(.5,1.1),R(.035,.055),.0034,R(-.1,.4),tone=R(.8,1.2),seg=4,cross=2)
        L=R(.055,.095)/H
        tn=R(.78,1.18);sl=R(.8,1.15)
        for i in range(46):                                                      # listeny jsou trojklané, dole zelené, konce šarlatové
            t=i/46;c=at(1-L*(1-t));a=i*2.39996+R(-.15,.15);e=np.array([math.cos(a),math.sin(a),0]);k=mix(.45,1.45,t)+R(-.14,.14);d=e*math.cos(k)+np.array([0,0,math.sin(k)]);s=unit(np.cross(d,[0,0,1.]) if abs(d[2])<.98 else [1,0,0]);ln=R(.021,.032)*sl*(1-.25*t);b=c+d*ln*.34
            petal(M,c,d,-e,ln*.55,.0036,-.05,2 if t<.7 else 1,tn*R(.8,1.15),3,lambda q:np.clip(q*2+.5,0,1))
            for y,g in ((0,1.),(.42,.74),(-.42,.74)): petal(M,b,unit(d+s*y),-e,ln*.80*g,.0021 if y else .0030,R(-.22,-.05),1,tn*R(.75,1.3),4,lambda q:np.clip(q*3+.5,0,1)*np.clip((1-q)*2.6,0,1)**.6,dish=.3)
            if t>.35 and i%4==0: tube(M,[c,c+d*ln*1.12],[.0009,.0006],4,mi=2)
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
        for _ in range(heads):
            q=R(.30,1);b=at(q);a=R(0,6.28);k=R(.3,1)*spread;e=b+np.array([math.cos(a)*k,math.sin(a)*k*.75,(1-q)*H*.62+H*.38*R(.55,1.05)-k*.25]);T=np.linspace(0,1,8);o=b+np.array([math.cos(a)*k*.75,math.sin(a)*k*.55,(e[2]-b[2])*.30])      # větvička vyrůstá do strany a obrací se vzhůru
            P=((1-T)**2)[:,None]*b+(2*T*(1-T))[:,None]*o+(T**2)[:,None]*e;tube(M,P,np.linspace(.0019,.0009,8),5)
            for g in np.linspace(.12,.94,7): w=np.array([np.interp(g,T,P[:,m]) for m in range(3)]);leafblade(M,w,R(0,6.28),R(.2,.95),leaf[0][0]*R(.45,.85)*(1.1-.5*g),leaf[1]*.72,R(.3,.9),tone=R(.8,1.25),fold=.3,seg=4,cross=2)
            yield e
def aster(name='aster_a'):
    M=start(17)
    for e in bush(M,12,.7,.5,(.45,.85),13,((.05,.09),.007)): daisy(M,e,[R(-.7,.7),R(-1.2,.2),R(.35,1.)],R(.0165,.0225),24,.0019,1,2,.27)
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
