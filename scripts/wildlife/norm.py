import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
# norm.py jméno výška_v_kohoutku osy : srovná směr (čumák +z, nahoru +y), měřítko a zem; uloží n_<jméno>.npz a pohledy
import sys,numpy as np;from lib import *
CFG=dict(wolf=('y+',1.18,22000),bear=('x-',1.0,16000),deer=('y-',1.0,30000),caribou=('y-',1.0,40000),horse=('y-',1.0,16000),cow=('y+',1,16000),cow2=('y-',1,16000),hare=('x-',1,16000),gator=('x-',1,21000))
for a in sys.argv[1:]:
    D=np.load(A+a+'.npz',allow_pickle=True);V,F,U,M=D['V'],D['F'],D['U'],D['M'];ax,_,n=CFG[a]
    x,y,z=V.T;P={'y+':np.c_[-x,z,y],'y-':np.c_[x,z,-y],'x+':np.c_[y,z,x],'x-':np.c_[-y,z,-x]}[ax];P=P-np.r_[(P[:,0].min()+P[:,0].max())/2,P[:,1].min(),(P[:,2].min()+P[:,2].max())/2]
    P/=P[:,1].max() if a!='gator' else P[:,2].max()*.25
    np.savez(A+'n_'+a+'.npz',V=P,F=F,U=U,M=M)
    v,f,u=decimate(P,F,None,9000,1e-4 if a!='cow2' else 1e-3)
    s=view(v,f,(2,1,0),1000,640);t=view(v,f,(0,1,2),420,640);o=Image.new('RGB',(1420,640));o.paste(s,(0,0));o.paste(t,(1000,0));o.save(A+'v_'+a+'.jpg');print('##',a,P.min(0).round(2),P.max(0).round(2),len(f))
