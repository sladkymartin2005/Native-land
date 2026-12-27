import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
"""letící ptáci: tělo z modelu orla, každé pero zjednodušené na pásek se skutečným tvarem -> fly.npz"""
from rig import *
D=np.load('eagle.npz');V,F,C,G=D['V'],D['F'],D['C'],D['G'];S=1/(2*1480.65);V=V*S;V[:,2]-=.05;out=[]   # rozpětí = 1, hlava +z
def feathers(k,typ,secs,minsize=0):
    q=np.isin(G,k);f=F[q];u=np.unique(f);m=np.full(len(V),-1);m[u]=np.arange(len(u));v=V[u];c=C[u];f=m[f];vw,fw=weld(v,f,200000);tr=cKDTree(vw).query(v)[1];l=label(vw,fw);n=0
    for i in range(l.max()+1):
        a=np.where(l==i)[0]
        if len(a)<4: continue
        p=vw[a];cc=c[np.isin(tr,a)] ;pp=v[np.isin(tr,a)];o=p.mean(0);E=np.linalg.eigh(np.cov((p-o).T))[1];ax=E[:,2];wd=E[:,1]
        if (ax@np.array([np.sign(o[0])*.35,0,-1]))<0: ax=-ax
        t=(p-o)@ax;w=(p-o)@wd;nr=np.cross(wd,ax);nr*=np.sign(nr[1]+1e-9);P=[];Cn=[];L=t.max()-t.min()
        if L<minsize: continue
        for s in secs:
            x=t.min()+s*L;b=np.abs(t-x)<L*.13;b=b if b.sum()>2 else np.argsort(np.abs(t-x))[:4];h=((p[b]-o)@nr).mean();lo,hi=w[b].min(),w[b].max();
            if s>.98: k_=.35;mid=(lo+hi)/2;lo,hi=mid+(lo-mid)*k_,mid+(hi-mid)*k_
            for e in(lo,hi): P.append(o+ax*x+wd*e+nr*h);Cn.append(cc[np.argsort(((pp-P[-1])**2).sum(1))[:3]].mean(0))
        P=np.array(P);n+=1;ff=[]
        for j in range(len(secs)-1): e=2*j;ff+=[[e,e+1,e+2],[e+1,e+3,e+2]]
        out.append((P,np.array(ff),np.array(Cn),np.tile(nr,(len(P),1)),typ,np.repeat(secs,2)))
    print('##',typ,'per',n)
feathers([8,9],'flight',[0,.4,.8,.95,1.]);feathers([7],'tail',[0,.5,.93,1.])
q=np.unique(F[np.isin(G,[3,4,5])]);cv=V[q];cc=C[q]
for s in(1,-1):
    a=cv[:,0]*s;P=[];Cn=[];Nn=[];xs=np.r_[.02,np.linspace(.05,.41,15)];cs=[0,.12,.35,.65,1.]
    for xi in xs:
        b=np.abs(a-max(xi,.055))<.016;zl,zt=np.percentile(cv[b,2],[99.3,2.5])
        for up in(1,-1):
            for t in cs:
                z=zl+(zt-zl)*t;d=np.argsort(np.abs(cv[b,2]-z))[:160];y=np.percentile(cv[b][d,1],88 if up>0 else 12);m=np.median(cv[b][d,1]);k=[.0,.8,1,.7,.1][cs.index(t)];P.append([xi*s,m+(y-m)*k+up*.0012*k,z]);Cn.append(cc[b][d].mean(0));Nn.append([0,up,0])
    f=[]
    for i in range(len(xs)-1):
        for u in(0,1):
            for j in range(4): e=i*10+u*5+j;f+=[[e,e+1,e+10],[e+1,e+11,e+10]]
    P=np.array(P);f=np.array(f);NN=normals(P,f);NN*=np.sign((NN*np.array(Nn)).sum(1,keepdims=True)+1e-9);out.append((P,f,np.array(Cn),NN,'covert',np.tile(cs*2,len(xs))))
for k,typ,n in((0,'body',1500),(1,'beak',160),(2,'beak',90),(10,'eye',90)):
    f=F[G==k];u=np.unique(f);m=np.full(len(V),-1);m[u]=np.arange(len(u));v,ff=weld(V[u],m[f],200000);v2,f2,_=decimate(v,ff,None,n,0);v2,f2=weld(v2,f2,200000);N=normals(v2,f2);N*=1 if ((v2-v2.mean(0))*N).sum()>0 else -1;c=C[u][cKDTree(V[u]).query(v2)[1]];out.append((v2,f2,c,N,typ,np.zeros(len(v2))));print('##',typ,len(f2))
o=0;R=[[],[],[],[],[],[]]
for p,f,c,n,t,s in out: R[0].append(p);R[1].append(f+o);R[2].append(c);R[3].append(n);R[4]+= [t]*len(p);R[5].append(s);o+=len(p)
v,f=np.vstack(R[0]),np.vstack(R[1]);np.savez('fly.npz',V=v,F=f,C=np.vstack(R[2]),N=np.vstack(R[3]),T=np.array(R[4]),S=np.concatenate(R[5]));print('##',len(v),len(f))
