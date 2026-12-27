import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
"""flyers.py : druhy letících ptáků ze společného těla, liší se tvarem křídel, krkem, ocasem a zbarvením"""
from build import *
FB=[('body',None),('neck','body'),('head','neck'),('tail','body'),('armL','body'),('foreL','armL'),('handL','foreL'),('armR','body'),('foreR','armR'),('handR','foreR')]
D=np.load('fly.npz');V0,F0,C0,N0,T0,S0=[D[k] for k in 'VFCNTS'];lum=lambda c:(c@[.3,.6,.1])[:,None]
def fly(name,span,shape,paint,legs=None):
    V=V0.copy();x=V[:,0];ax=np.abs(x);w=np.isin(T0,['covert','flight']);V[:,2]-=np.where(w,.27*np.maximum(0,ax-.06),0);N=N0.copy();f=F0
    P=dict(wing=1.,chord=1.,body=1.,neck=0.,head=1.,tail=1.,point=0.,beak=1.,fan=1.,thin=1.);P.update(shape)
    # křídla: rozpětí, hloubka, zašpičatění
    z0=np.where(w,-.115,0);V[:,2]=np.where(w,z0+(V[:,2]-z0)*P['chord']*(1-P['point']*sm(.28,.5,ax)),V[:,2]);V[:,2]-=np.where(w,P.get('sweep',0)*np.maximum(0,ax-.24),0)
    tl=T0=='tail';bt=(~w)&(V0[:,2]<-.28);V[:,2]=np.where(tl|bt,-.28+(V[:,2]+.28)*P['tail'],V[:,2]);V[:,0]=np.where(tl|bt,V[:,0]*P['fan'],V[:,0])
    if P.get('wedge'): V[:,2]=np.where(tl|bt,V[:,2]-.055*np.maximum(0,1-np.abs(V[:,0])/.07)*sm(-.30,-.40,V[:,2]),V[:,2])
    h=~w&~tl;hz=sm(-.02,.04,V0[:,2])*h;nk=sm(-.045,.035,V0[:,2])*h;V[:,0]*=np.where(h,P['body'],1);V[:,1]=np.where(h,V[:,1]*P['body'],V[:,1]);feet=(V0[:,1]<-.042)&(V0[:,2]<-.15)&h;V[:,1]=np.where(feet,np.maximum(V[:,1],-.036*P['body']),V[:,1])
    c=np.array([0,.012,.03]);V=np.where((hz>0)[:,None],V+(V-c)*((P['head']-1)*hz)[:,None],V);bk=np.isin(T0,['beak']);b0=np.array([0,.006,.062]);V=np.where(bk[:,None],b0+(V-b0)*[P['thin'],P['thin'],P['beak']],V)
    if P['neck']: nw=np.exp(-((V0[:,2]-.0)/.030)**2)*h;V[:,0]*=1-P.get('slim',.45)*nw;V[:,1]=np.where(h,.004+(V[:,1]-.004)*(1-P.get('slim',.45)*nw),V[:,1]);V[:,2]+=P['neck']*nk
    V=np.where((w&(ax<.05))[:,None],V,V);ss=span;col,kind=paint(V,N,V0,T0,S0,ax)
    J_=dict(body=(0,0,-.12),neck=(0,0,-.03),head=(0,.008,.03+P['neck']),tail=(0,-.002,-.28),armL=(.045,.008,-.09),foreL=(.17,.004,-.05),handL=(.30,.006,-.07));
    for k in('arm','fore','hand'): a=J_[k+'L'];J_[k+'R']=(-a[0],a[1],a[2])
    ix={b:i for i,(b,_) in enumerate(FB)};W=np.zeros((len(V),len(FB)))
    for s,k in((1,'L'),(-1,'R')):
        q=w&(V0[:,0]*s>=0);a=ax[q];t1=sm(.02,.085,a);t2=sm(.13,.21,a);t3=sm(.25,.36,a);W[q,ix['body']]=1-t1;W[q,ix['arm'+k]]=t1*(1-t2);W[q,ix['fore'+k]]=t1*t2*(1-t3);W[q,ix['hand'+k]]=t1*t2*t3
    b=~w;z=V[:,2];nz=P['neck'];th=sm(.0+nz*.75,.03+nz,z);tn=sm(-.055,-.005+nz*.35,z);tt=sm(-.25,-.31,z);W[b,ix['head']]=th[b];W[b,ix['neck']]=(tn*(1-th))[b];W[b,ix['tail']]=tt[b];W[b,ix['body']]=(1-np.maximum(tn,th)-tt).clip(0)[b]
    if legs:
        vv=[];ff=[];o=0
        for s in(1,-1):
            v,g=tube([[.012*s,-.02,-.24],[.012*s,-.022,-.42],[.012*s,-.026,-.60]],[.0055,.0045,.004],6,2);vv.append(v);ff.append(g+o);o+=len(v)
        v=np.vstack(vv);g=np.vstack(ff);f=np.vstack([f,g+len(V)]);NN=normals(v,g);V=np.vstack([V,v]);N=np.vstack([N,NN]);col=np.vstack([col,np.tile(C(*legs),(len(v),1))]);kind=np.r_[kind,np.full(len(v),.5)];W=np.vstack([W,np.eye(len(FB))[np.full(len(v),0)]])
    bod=np.isin(T0,['body','beak','eye']);NB=normals(V,f);k=np.zeros(len(V),bool);k[:len(bod)]=bod;N[k]=NB[k]*np.sign((NB[k]*N[k]).sum(1,keepdims=True)+1e-9);N/=np.linalg.norm(N,axis=1,keepdims=True)
    fc=np.cross(V[f[:,1]]-V[f[:,0]],V[f[:,2]]-V[f[:,0]]);bad=(fc*N[f].sum(1)).sum(1)<0;f=f.copy();f[bad]=f[bad][:,::-1]
    I4,W4=four(W);vb,ib,ce,sc=pack((V,N,np.zeros_like(V),np.c_[col,np.clip(kind/3,0,1)],np.zeros(len(V)),np.ones(len(V)),I4,W4,f));info=dict(scale=span,fly=1,fur=0.,joints=[[round(float(q),4) for q in J_[b]] for b,_ in FB],lods=[dict(n=len(V),t=len(f)*3,body=len(f)*3,c=[round(q,5) for q in ce],s=round(sc,5))])
    open(f'out/f-{name}.bin','wb').write(vb+ib+(b'\0\0' if len(ib)%4 else b''));json.dump(info,open(f'out/{name}.json','w'));print('##',name,len(V),len(f),len(vb)+len(ib));return V,f,col
def regions(V,V0,T,ax): z=V0[:,2];n=noise(V0,60,1);return z,n,T=='flight',T=='covert',T=='tail',np.isin(T,['body']),T=='beak',T=='eye',sm(-.045,-.02,z+.02*(n-.5))
K=lambda T:np.where(T=='eye',2.99,np.where(T=='beak',.8,0.))
def bald(V,N,V0,T,S,ax):
    z,n,fl,cv,tl,bd,bk,ey,hd=regions(V,V0,T,ax);c=np.tile(C(.20,.15,.11),(len(V),1))*(.75+.5*n)[:,None];c[fl]=(C(.17,.14,.12)*(.75+.5*n)[:,None]+C(.10,.09,.08)*(1-S)[:,None]*.6)[fl];c=np.where(bd[:,None],mx(c,C(.93,.91,.87),hd),c);w=np.where(tl,1.,np.where(bd,sm(-.31,-.35,z),0));c=mx(c,C(.92,.90,.86),w);c[bk]=C(.93,.68,.12);c[ey]=C(.70,.55,.15);return c,K(T)
def golden(V,N,V0,T,S,ax):
    c,k=bald(V,N,V0,T,S,ax);z,n,fl,cv,tl,bd,bk,ey,hd=regions(V,V0,T,ax);c=np.where(bd[:,None],mx(C(.21,.15,.10)*(.75+.5*n)[:,None],C(.50,.36,.19),hd*.85),c);c=np.where(tl[:,None],mx(C(.42,.38,.33),C(.13,.10,.08),sm(.4,.6,S)),c);c[bk]=mx(C(.75,.58,.12),C(.10,.09,.09),sm(.06,.08,z))[bk];return c,k
def hawk(V,N,V0,T,S,ax):
    z,n,fl,cv,tl,bd,bk,ey,hd=regions(V,V0,T,ax);dn=sm(.1,-.3,N[:,1]);c=mx(C(.30,.21,.145),C(.85,.79,.68),dn)*(.8+.4*n)[:,None];bar=.5+.5*np.sin(S*26);c=np.where(fl[:,None],mx(C(.80,.75,.66),C(.45,.38,.31),bar*.55)*(1-.72*sm(.86,.95,S))[:,None],c);c=np.where((cv&(ax<.30)&(V0[:,2]>-.02+.2*ax))[:,None],C(.34,.24,.17),c);c=np.where((tl|(bd&(z<-.33)))[:,None],C(.62,.30,.16)*(1-.6*np.exp(-((S-.88)/.04)**2))[:,None],c);c=np.where(bd[:,None],mx(c,C(.34,.23,.15),hd*.9),c);c[bk]=C(.16,.15,.15);c[ey]=C(.3,.2,.08);return c,K(T)
def vult(V,N,V0,T,S,ax):
    z,n,fl,cv,tl,bd,bk,ey,hd=regions(V,V0,T,ax);c=np.tile(C(.085,.07,.06),(len(V),1))*(.8+.4*n)[:,None];c=np.where(fl[:,None],mx(C(.36,.345,.33),C(.22,.20,.19),n),c);c=np.where(tl[:,None],C(.24,.22,.20),c);c=np.where(bd[:,None],mx(c,C(.55,.20,.17),sm(-.012,.0,z)),c);c[bk]=C(.80,.72,.62);c[ey]=C(.1,.07,.05);return c,K(T)
def raven(V,N,V0,T,S,ax):
    z,n,*_=regions(V,V0,T,ax);c=np.tile(C(.105,.105,.12),(len(V),1))*(.7+.6*n)[:,None];return c,np.where(T=='eye',2.99,np.where(T=='beak',.8,.32))
def goose(V,N,V0,T,S,ax):
    z,n,fl,cv,tl,bd,bk,ey,hd=regions(V,V0,T,ax);dn=sm(.2,-.3,N[:,1]);c=mx(C(.36,.30,.235),C(.60,.55,.48),dn)*(.8+.4*n)[:,None];c=np.where(fl[:,None],C(.25,.215,.18)*(.8+.4*n)[:,None],c);c=np.where((tl)[:,None],C(.08,.07,.07),c);r=bd*sm(-.27,-.285,z)*sm(-.345,-.33,z);c=mx(c,C(.93,.91,.88),r);c=mx(c,C(.92,.90,.86),bd*dn*sm(-.17,-.22,z)*sm(-.345,-.33,z));zz=V[:,2];nk=bd*sm(-.02,.0,zz);c=mx(c,C(.045,.042,.045),nk);hz=.03+.17;c=mx(c,C(.92,.90,.87),bd*np.exp(-((zz-hz+.004)/.010)**2)*sm(.012,-.002,V[:,1]));c[bk]=C(.05,.05,.05);c[ey]=C(.05,.04,.03);return c,K(T)
def gull(V,N,V0,T,S,ax):
    z,n,fl,cv,tl,bd,bk,ey,hd=regions(V,V0,T,ax);dn=sm(.2,-.2,N[:,1]);c=mx(C(.60,.63,.66),C(.93,.93,.92),dn);c=np.where((fl|cv)[:,None],mx(c,C(.10,.10,.11),sm(.37,.43,ax)*np.where(fl,1,.4)),c);c=np.where((tl|bd)[:,None],C(.95,.95,.94)*(.95+.08*n)[:,None],c);c=mx(c,C(.66,.68,.71),bd*sm(.3,.7,N[:,1])*sm(-.03,-.06,z)*sm(-.27,-.24,z));c[bk]=C(.90,.68,.18);c[ey]=C(.75,.65,.35);return c,K(T)
def crane(V,N,V0,T,S,ax):
    z,n,fl,cv,tl,bd,bk,ey,hd=regions(V,V0,T,ax);c=np.tile(C(.56,.545,.525),(len(V),1))*(.82+.36*n)[:,None];c=np.where(fl[:,None],mx(C(.42,.41,.40),C(.16,.15,.15),sm(.30,.42,ax)),c);zz=V[:,2];c=mx(c,C(.62,.16,.13),bd*sm(.03+.27,.045+.27,zz)*sm(.0,.02,V[:,1]));c[bk]=C(.20,.19,.18);c[ey]=C(.7,.4,.1);return c,K(T)
if __name__=='__main__':
    B=dict(baldeagle=(2.1,{},bald),goldeneagle=(2.1,dict(chord=.96,head=.92),golden),redtail=(1.25,dict(chord=1.12,head=.80,body=1.05,beak=.62,thin=.62,tail=.82,fan=1.25),hawk),turkeyvulture=(1.75,dict(chord=.98,head=.56,body=.86,beak=.75,thin=.6,tail=1.2,fan=.8),vult),raven=(1.2,dict(chord=.90,head=.86,body=.95,beak=.98,thin=.62,tail=1.1,fan=.72,wedge=1,point=.35),raven),
     geese=(1.55,dict(chord=.74,point=.50,sweep=.42,neck=.17,head=.66,body=1.2,slim=.56,beak=.85,thin=.7,tail=.45,fan=.9),goose),gulls=(1.38,dict(chord=.60,point=.62,sweep=.40,head=.74,body=.88,beak=.80,thin=.45,tail=.72,fan=.8),gull),cranes=(1.95,dict(chord=.84,point=.18,neck=.27,head=.52,body=.95,slim=.62,beak=1.35,thin=.45,tail=.45,fan=.8),crane,(.12,.115,.11)))
    ims=[]
    for k,a in B.items(): V,f,c=fly(k,*a[:3],*(a[3:]));ims.append((k,view(V,f,(0,2,1),640,430,.1,(),c[f].mean(1)),view(V,f,(0,2,1),640,430,.1,(),c[f].mean(1),1)))
    o=Image.new('RGB',(2560,860))
    for i,(k,a,b) in enumerate(ims): o.paste(a,(i%4*640,i//4*430))
    o.save('a.jpg')
