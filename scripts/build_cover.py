#!/usr/bin/env python3
"""Příprava družicové mapy porostu a seznamu výšek pro scripts/build_tiles.py, build_water.py a build_fly.py.
Spuštění: python3 scripts/build_cover.py <pracovní složka> stahni | podily | vysky

  stahni – ESA WorldCover 2021 v200 (CC BY 4.0) s krokem 80 m, po čtvercích 3° do wc/<čtverec>.npz (jen Severní Amerika, asi 700 MB)
  podily – podíly druhů porostu v síti úrovně 8 (512 bodů na dlaždici), nižší úrovně průměrem čtyř → cov/<úroveň>/<x>_<y>.npz; města se počítají jako tráva
  vysky  – seznam výškových dlaždic (Terrain Tiles, AWS Open Data) do dem.cfg, stáhne se příkazem: curl --parallel --parallel-max 48 -s -K dem.cfg
Ve složce má být i ne10/ne_10m_land.geojson (Natural Earth, volné dílo). Potřebuje: numpy, rasterio, shapely."""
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
def podily():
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
def stahni():
    import time, urllib.request
    from concurrent.futures import ThreadPoolExecutor
    os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MULTIPLEX='YES', GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES', GDAL_HTTP_MAX_RETRY='5', GDAL_HTTP_RETRY_DELAY='1', VSI_CACHE='TRUE')
    import rasterio
    os.makedirs('wc',exist_ok=True); G='wc/grid.geojson'
    if not os.path.exists(G): urllib.request.urlretrieve('https://esa-worldcover.s3.eu-central-1.amazonaws.com/esa_worldcover_grid.geojson', G)
    ids=[]
    for f in json.load(open(G))['features']:
        k=f['properties']['ll_tile']; la=int(k[1:3])*(1 if k[0]=='N' else -1); lo=int(k[4:7])*(1 if k[3]=='E' else -1)
        if lo<-51 and la>=6: ids.append(k)
    def one(k):
        o=f'wc/{k}.npz'
        if os.path.exists(o): return 0
        for t in range(5):
            try:
                with rasterio.open(f'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{k}_Map.tif', overview_level=2) as d: a=d.read(1)
                np.savez_compressed(o,a=a); return 1
            except rasterio.errors.RasterioIOError as e:
                if '404' in str(e): return -1
                time.sleep(1+t)
        print('chyba',k,flush=True); return -2
    t=time.time()
    with ThreadPoolExecutor(24) as p: r=list(p.map(one,ids))
    print({v:r.count(v) for v in set(r)}, round(time.time()-t),'s')
def vysky():
    from shapely.geometry import box, shape
    from shapely.strtree import STRtree
    P=[]
    for f in json.load(open('ne10/ne_10m_land.geojson'))['features']:
        g=shape(f['geometry']); g=g if g.is_valid else g.buffer(0); g=g.intersection(box(-180,5,-50,84))
        for p in getattr(g,'geoms',[g]):
            if p.geom_type!='Polygon' or p.is_empty: continue
            b=p.bounds
            for i in range(math.floor(b[0]/3),math.ceil(b[2]/3)):
                for j in range(math.floor(b[1]/3),math.ceil(b[3]/3)):
                    q=p.intersection(box(i*3,j*3,i*3+3,j*3+3))
                    P+=[v for v in getattr(q,'geoms',[q]) if v.geom_type=='Polygon' and v.area>0]
    T=STRtree(P); out=[]
    la=lambda v,n: math.degrees(math.atan(math.sinh(math.pi*(1-2*v/n))))
    for z in (3,4): out+=[(z,x,y) for x in range(2**z) for y in range(2**z)]
    for z in (5,6,7): 
        n=2**z; X=lambda lo:(lo+180)/360*n; Y=lambda a:(1-math.asinh(math.tan(math.radians(a)))/math.pi)/2*n
        out+=[(z,x%n,y) for y in range(max(0,int(Y(84.5))),int(Y(-6))+1) for x in range(int(X(-181)),int(X(-10))+1)]
    for z,m in ((8,.02),(9,.02)):
        n=2**z; X=lambda lo:(lo+180)/360*n; Y=lambda a:(1-math.asinh(math.tan(math.radians(a)))/math.pi)/2*n; top=84 if z==8 else 72.5; k=0
        for y in range(int(Y(top)),int(Y(6))+1):
            for x in range(0,int(X(-50))+1):
                b=box(x/n*360-180-m,la(y+1,n)-m,(x+1)/n*360-180+m,la(y,n)+m)
                if any(P[i].intersects(b) for i in T.query(b)): out.append((z,x,y)); k+=1
        print(z,k)
    out=sorted(set(out)); 
    with open('dem.cfg','w') as f:
        for z,x,y in out:
            os.makedirs(f'dem{z}',exist_ok=True)
            if not os.path.exists(f'dem{z}/{x}_{y}.png'): f.write(f'url="https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"\noutput="dem{z}/{x}_{y}.png"\n')
    print(len(out))
if __name__=='__main__':
    os.chdir(sys.argv[1]); {'stahni': stahni, 'podily': podily, 'vysky': vysky}[sys.argv[2]]()
