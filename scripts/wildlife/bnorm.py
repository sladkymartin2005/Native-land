import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
import sys;from lib import *
for a in sys.argv[1:]:
    D=np.load(A+a+'.npz',allow_pickle=True);V,F,U,M=D['V'],D['F'],D['U'],D['M'];V=np.c_[V[:,0],V[:,2],-V[:,1]]   # y nahoru
    if len(F)>60000: V,F,U=decimate(V,F,U,60000,1e-5*(V[:,1].max()-V[:,1].min()))
    h=V[:,1].max()-V[:,1].min();y=(V[:,1]-V[:,1].min())/h;b=(y>.38);P=V[b][:,[0,2]];c=P.mean(0);w,E=np.linalg.eigh(np.cov((P-c).T));d=E[:,1];hd=V[y>.9][:,[0,2]].mean(0)-c;d=d*np.sign(d@hd)
    ang=np.arctan2(d[0],d[1]);R=lambda v:np.c_[v[:,0]*np.cos(ang)-v[:,2]*np.sin(ang),v[:,1],v[:,0]*np.sin(ang)+v[:,2]*np.cos(ang)];V=R(V);V-=[np.median(V[b][:,0]),V[:,1].min(),V[b][:,2].mean()];V/=h
    np.savez(A+'q_'+a+'.npz',V=V,F=F,U=U,M=M);v,f,u=decimate(V,F,None,9000,1e-5);s=view(v,f,(2,1,0),760,700,.1);t=view(v,f,(0,1,2),440,700,.1);o=Image.new('RGB',(1200,700));o.paste(s,(0,0));o.paste(t,(760,0));o.save(A+'B_'+a+'.jpg');print('##',a,V.min(0).round(2),V.max(0).round(2),round(np.degrees(ang)))
