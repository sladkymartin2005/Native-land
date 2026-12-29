"""Podíly druhů porostu v síti úrovně 8 (512 bodů na dlaždici) z ESA WorldCover; nižší úrovně průměrem čtyř."""
import functools, math, os, sys, json, multiprocessing as mp
import numpy as np
T=512; OUT='cov'; KIND=[10,20,30,40,60,70,80,90,100]     # les, keře, tráva, pole, holá země, sníh, voda, mokřad, mech; 50 (města) → tráva, 95 (mangrovy) → les
LUT=np.full(256,255,'u1')
for i,k in enumerate(KIND): LUT[k]=i
LUT[50]=2; LUT[95]=0; LUT[0]=6
@functools.lru_cache(8)
def wc(la,lo):
    f=f"wc/{'N' if la>=0 else 'S'}{abs(la):02d}{'W' if lo<0 else 'E'}{abs(lo):03d}.npz"
    return LUT[np.load(f)['a']] if os.path.exists(f) else None
def tile(q):
    x,y=q; f=f'{OUT}/8/{x}_{y}.npz'
    if os.path.exists(f): return 0
    n=2**8*T; ss=4; X=(x*T*ss+np.arange(T*ss)+.5)/(n*ss)*360-180; Y=np.degrees(np.arctan(np.sinh(math.pi*(1-2*(y*T*ss+np.arange(T*ss)+.5)/(n*ss)))))
    c=np.full((T*ss,T*ss),6,'u1'); A=np.floor(Y/3).astype(int)*3; O=np.floor(X/3).astype(int)*3
    for a in np.unique(A):
        for o in np.unique(O):
            w=wc(int(a),int(o)); 
            if w is None: continue
            i=np.where(A==a)[0]; j=np.where(O==o)[0]; N=w.shape[0]
            r=np.clip(((a+3-Y[i])/3*N).astype(int),0,N-1); s=np.clip(((X[j]-o)/3*N).astype(int),0,N-1); c[np.ix_(i,j)]=w[np.ix_(r,s)]
    o=np.stack([(c==k).reshape(T,ss,T,ss).sum((1,3)) for k in range(9)],-1).astype('u1')     # 0–16
    np.savez_compressed(f,a=o); return 1
def lower(L,q):
    x,y=q; o=np.zeros((T,T,9),'f4'); o[...,6]=16
    for i in (0,1):
        for j in (0,1):
            a=load(L+1,2*x+i,2*y+j)
            if a is not None: o[j*256:j*256+256,i*256:i*256+256]=a.astype('f4').reshape(256,2,256,2,9).mean((1,3))
    np.savez_compressed(f'{OUT}/{L}/{x}_{y}.npz',a=(np.round(o*10)/1).astype('u1') if False else np.round(o).astype('u1')); return 1
def load(L,x,y):
    f=f'{OUT}/{L}/{x}_{y}.npz'; return np.load(f)['a'] if os.path.exists(f) else None
if __name__=='__main__':
    for L in range(2,9): os.makedirs(f'{OUT}/{L}',exist_ok=True)
    X=lambda lo:(lo+180)/360*256; Y=lambda a:(1-math.asinh(math.tan(math.radians(a)))/math.pi)/2*256
    Q=set()
    for f in os.listdir('wc'):
        if not f.endswith('.npz'): continue
        la=int(f[1:3])*(1 if f[0]=='N' else -1); lo=int(f[4:7])*(1 if f[3]=='E' else -1)
        for x in range(int(X(lo)),int(X(lo+3)-1e-6)+1):
            for y in range(int(Y(min(la+3,84))),int(Y(la)-1e-6)+1): Q.add((x,y))
    Q=sorted(Q); print(len(Q),flush=True)
    with mp.Pool(4) as p:
        p.map(tile,Q,chunksize=8); print('8 hotovo',flush=True)
        for L in (7,6,5,4,3,2):
            q=sorted({(x>>(8-L),y>>(8-L)) for x,y in Q}); p.starmap(lower,[(L,v) for v in q],chunksize=4); print(L,len(q),flush=True)
