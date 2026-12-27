"""Okolí skenů v textuře kamenů: místo rozmazaných pruhů zrcadlený obraz nejbližšího kamene, aby na zjednodušených tvarech nebyly bílé skvrny.
python3 scripts/build_rocks_pad.py <vstup.webp> media/camera/rocks.webp <složka zdrojů>"""
import json,numpy as np,sys
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import distance_transform_edt as edt,binary_erosion
SAT,GAIN=(.55,1.015) if sys.argv[1].endswith('.jpg') else (1,1)          # původní fotografie (2k) se ztlumí do šeda, hotový .webp už ne
d=sys.argv[3]+'/rock_moss_set_01/';g=json.load(open(d+'m.gltf'));b=open(d+g['buffers'][0]['uri'],'rb').read()
def rd(i):
    a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']];t={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']];return np.frombuffer(b,t,a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
im=Image.open(sys.argv[1]).convert('RGB');w,h=im.size;m=Image.new('L',(w,h));dr=ImageDraw.Draw(m)
for M in g['meshes']:
    p=M['primitives'][0];uv=rd(p['attributes']['TEXCOORD_0'])*[w,h];I=rd(p['indices']).reshape(-1,3)
    for t in I: dr.polygon([tuple(uv[k]) for k in t],fill=255)
A=np.asarray(im).astype(float);A=A.mean(2,keepdims=True)+(A-A.mean(2,keepdims=True))*SAT;A*=GAIN;k=binary_erosion(np.asarray(m)>0,iterations=1);print('ostrovy',k.mean())
out=A.copy()
for step in range(6):                                   # okraje mimo sken: zrcadlený obraz nejbližšího kousku kamene
    D,(iy,ix)=edt(~k,return_indices=True);yy,xx=np.mgrid[:h,:w];ry,rx=np.clip(2*iy-yy,0,h-1),np.clip(2*ix-xx,0,w-1);good=~k&k[ry,rx];out[good]=out[ry,rx][good];k=k|good
    if k.all(): break
D,(iy,ix)=edt(~k,return_indices=True);out[~k]=out[iy,ix][~k];print('zbylo',(~k).mean())
Image.fromarray(np.clip(out,0,255).astype('u1')).save(sys.argv[2],quality=80,method=6)
