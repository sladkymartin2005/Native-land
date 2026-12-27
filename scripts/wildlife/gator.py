import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
"""aligátor: tělo položené na břicho, kosti páteře a ocasu, čelist"""
from build import *
S=W+'obj/an/'
D=np.load(S+'q_gator.npz',allow_pickle=True);V,F,U=D['V'].copy(),D['F'],D['U'];x,y,z=V.T
k=sm(-2.2,-.5,z);V[:,1]=np.maximum(y*.22,y-.36*k);V[:,2]=z;hz=2.95
J_=[(0,.55,.6),(0,.62,2.2),(0,.62,2.6),(0,.62,2.95),(0,.60,-.5),(0,.42,-1.4),(0,.28,-2.2),(0,.18,-3.0),(0,.50,3.0),(0,.5,.6),(0,.5,.6)];B=len(J_)
def wts(v):
    z=v[:,2];W=np.zeros((len(v),B));f=[(2.0,2.4,1),(2.45,2.75,2),(2.8,3.05,3)];b=[(-.25,-.75,4),(-1.1,-1.7,5),(-1.9,-2.5,6),(-2.7,-3.3,7)];c=np.ones(len(v))
    prev=np.ones(len(v));cur=0;acc=np.ones(len(v))
    for a,e,i in f: t=sm(a,e,z);W[:,i]=t
    W[:,1]-=W[:,2];W[:,2]-=W[:,3];s=[sm(a,e,z) for a,e,i in b]
    for i,t in enumerate(s): W[:,4+i]=t-(s[i+1] if i<3 else 0)
    W[:,0]=1-W[:,1:].sum(1);line=.80-.36-.27*(z-3.0);j=sm(2.92,3.12,z)*(v[:,1]<line+.10-.06*sm(3,3.3,z));W[:,8]=W[:,3]*j;W[:,3]*=1-j;return W.clip(0)
im=Image.open(S+'gator_Image_0.png').convert('RGB').resize((768,768),Image.LANCZOS);A=np.asarray(im)/255.;im=Image.fromarray((np.clip(A*1.12,0,1)*255).astype(np.uint8));im.save('out/t-alligator.webp',quality=80);lods=[];blob=b''
for nf in(9000,2400):
    v,f,u=decimate(V,F,U,nf,1e-5);uq=np.unique(f);m=np.full(len(v),-1);m[uq]=np.arange(len(uq));v=v[uq];f=m[f];N=normals(v,f);key=np.c_[f.reshape(-1),np.round(u.reshape(-1,2)*4096).astype(int)];_,ix,iv=np.unique(key,axis=0,return_index=True,return_inverse=True);vi=f.reshape(-1)[ix];uv=u.reshape(-1,2)[ix];ff=iv.reshape(-1,3);w=wts(v)[vi];vv=v[vi];n=N[vi]
    if not lods: O=.25+.75*ao(vv/4,n,vv/4,ff,.3,40);v1=vv
    else: O=O[cKDTree(v1).query(vv)[1]]
    I4,W4=four(w);vb,ib,ce,sc=pack((vv,n,n*0,np.c_[np.ones((len(vv),3)),np.zeros(len(vv))],np.zeros(len(vv)),O,I4,W4,ff));uu=np.round(np.clip(uv,0,1)*65535).astype('<u2');uu[:,1]=65535-uu[:,1];lods.append(dict(n=len(vv),t=len(ff)*3,body=len(ff)*3,uv=1,c=[round(q,5) for q in ce],s=round(sc,5)));blob+=vb+uu.tobytes()+ib+(b'\0\0' if len(ib)%4 else b'')
open('out/f-alligator.bin','wb').write(blob);json.dump(dict(scale=.40,ground=1,fur=0,y0=0,long=1,joints=[list(map(float,j)) for j in J_],lods=lods),open('out/alligator.json','w'));print('##',len(blob),[(l['n'],l['t']//3) for l in lods])
o=Image.new('RGB',(1500,500));o.paste(view(v1,ff if False else np.zeros((1,3),int)+[[0,1,2]],(2,1,0),1500,500,.1),(0,0))
