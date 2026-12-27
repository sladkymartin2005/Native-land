import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
import sys;from lib import *
for a in sys.argv[1:]:
    D=np.load(A+a+'.npz',allow_pickle=True);V,F,U,M=D['V'],D['F'],D['U'],D['M'];V=np.c_[V[:,0],V[:,2],-V[:,1]]
    if a=='gullfly': k=M==1;F=F[k];U=U[k];M=M[k]
    print('##',a,V[np.unique(F)].min(0).round(3),V[np.unique(F)].max(0).round(3),np.bincount(M))
    m=np.abs(V[:,0]).max();u_=np.unique(F);lo,hi=V[u_].min(0),V[u_].max(0);V=(V-(lo+hi)/2)/(hi[0]-lo[0])
    np.savez(A+'q_'+a+'.npz',V=V,F=F,U=U,M=M);v,f,u=decimate(V,F,None,9000,0)
    o=Image.new('RGB',(1500,560));o.paste(view(v,f,(0,2,1),800,560,.1),(0,0));o.paste(view(v,f,(0,1,2),700,280,.1),(800,0));o.paste(view(v,f,(2,1,0),700,280,.1),(800,280));o.save(A+'B_'+a+'.jpg')
