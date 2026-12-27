import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
"""krocan: roztříštěný sken převedený na jednu souvislou plochu (voxely) a barvy znovu zapečené do nové textury"""
from build import *
import bpy
S=W+'obj/an/'
D=np.load(S+'q_turkey.npz',allow_pickle=True);V,F,U,M=D['V'],D['F'],D['U'],D['M'];print('##',V.shape,F.shape,U.shape,np.bincount(M)[:20])
ims=[np.asarray(Image.open(S+f'turkey_Image_{i}.png').convert('RGB'))/255. for i in(0,1)];print('##',[i.shape for i in ims],[i.mean((0,1)).round(2) for i in ims])
# barva v husté síti bodů na povrchu
r=np.random.default_rng(1);T=V[F];a=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1);n=600000;f=r.choice(len(F),n,p=a/a.sum());u,v=r.random((2,n));k=u+v>1;u[k]=1-u[k];v[k]=1-v[k];w=np.c_[1-u-v,u,v][:,:,None]
P=(T[f]*w).sum(1);uv=(U.reshape(-1,3,2)[f]*w).sum(1);print('##uv',uv.min(0),uv.max(0))
def sm_(im,uv): H,W=im.shape[:2];return im[np.clip(((1-uv[:,1]%1)*H).astype(int),0,H-1),np.clip((uv[:,0]%1*W).astype(int),0,W-1)]
c0,c1=sm_(ims[0],uv),sm_(ims[1],uv);np.savez(W+'fa/turkey_pts.npz',P=P,c0=c0,c1=c1,m=M[f])
o=Image.new('RGB',(1400,1400))
for i,(c,ax) in enumerate(((c0,2),(c1,2))):
    for j,s in enumerate((1,-1)):
        q=P[:,0]*s>0;im=np.zeros((700,700,3));x=((P[q,2]+.65)*700).astype(int).clip(0,699);y=((1-P[q,1])*690).astype(int).clip(0,699);od=np.argsort(P[q,0]*s);im[y[od],x[od]]=c[q][od];o.paste(Image.fromarray((im*255).astype(np.uint8)),(j*700,i*700))
o.save(W+'fa/a.jpg')
