"""Mozaika Sentinel-2 po 120 m: střední hodnota tří termínů pro každou zónu → s2/out/<zóna>.tif (3 pásma, odmocnina odrazivosti)"""
import os,sys,time,json,math,subprocess,numpy as np,multiprocessing as mp
import rasterio
from shapely.geometry import box,shape
from shapely.strtree import STRtree
B='https://sentinel-s2-l2a-mosaic-120.s3.eu-central-1.amazonaws.com'
BAND='CDEFGHJKLMNPQRSTUVWX'
def zones():
    P=[]
    for f in json.load(open('geo/ne10/ne_10m_land.geojson'))['features']:
        g=shape(f['geometry']); P+=[p for p in getattr(g,'geoms',[g])]
    T=STRtree(P); o=[]
    for z in range(1,24):
        for b in 'NPQRSTUVW':
            la=-80+8*BAND.index(b); q=box(-180+6*(z-1),la,-174+6*(z-1),la+8)
            if q.bounds[0]>=-54 or b=='N' and not 16<z<22: continue
            if any(P[i].intersects(q) for i in T.query(q)): o.append(f'{z:02d}{b}')
    return o
def get(u,f):
    for k in range(4):
        r=subprocess.run(['curl','-s','-f','--retry','3','-o',f,u]); 
        if r.returncode==0: return True
        if r.returncode==22: return False
        time.sleep(2)
    return False
def one(z):
    out=f's2/out/{z}.tif'
    if os.path.exists(out): return z,0
    D=['11/11','11/21','12/12'] if z[2] in 'NPQ' else ['7/22','8/12','9/1'] if z[2]!='W' else ['7/12','7/22','8/12']
    t=time.time(); R=[]; prof=None; n=0
    J=[(d,b,f's2/tmp/{z}-{i}-{b}.tif') for i,d in enumerate(D) for b in('B04','B03','B02')]
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(9) as p: ok=list(p.map(lambda j:get(f'{B}/2020/{j[0]}/{z}/{j[1]}.tif',j[2]),J))
    for b in range(3):
        S=[]
        for i in range(3):
            q=i*3+b
            if not ok[q]: continue
            with rasterio.open(J[q][2]) as d: S.append(d.read(1)); prof=prof or dict(d.profile)
        if not S: break
        S=np.stack(S); S.sort(0); n=(S>0).sum(0); k=S.shape[0]; idx=np.where(n>0,k-n+(n-1)//2,0); a=np.take_along_axis(S,idx[None],0)[0]
        R.append(np.where(n>0,np.maximum(1,np.sqrt(np.clip(a/5000,0,1))*255+.5),0).astype('u1')); del S
    for j in J:
        if os.path.exists(j[2]): os.remove(j[2])
    if len(R)<3: return z,-1
    prof={'driver':'GTiff','width':prof['width'],'height':prof['height'],'crs':prof['crs'],'transform':prof['transform'],'count':3,'dtype':'uint8','nodata':0,'tiled':True,'blockxsize':512,'blockysize':512,'compress':'deflate','zlevel':1,'interleave':'pixel'}
    with rasterio.open(out+'.t','w',**prof) as d: d.write(np.stack(R))
    os.rename(out+'.t',out); return z,round(time.time()-t)
if __name__=='__main__':
    Z=zones(); print(len(Z),' '.join(Z),flush=True)
    with mp.get_context('fork').Pool(4) as p:
        for i,r in enumerate(p.imap_unordered(one,Z)): print(i+1,*r,flush=True)
    print('HOTOVO')
