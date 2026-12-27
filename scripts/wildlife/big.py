import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
import sys;from lib import *
R=dict(deer=1,cow=1,wolf=-1,bear=-1,hare=1,gator=-1,caribou=1)
for a in sys.argv[1:]:
    D=np.load(A+'n_'+a+'.npz',allow_pickle=True);V,F=D['V'],D['F'];r=R[a];V=V*[r,1,r];np.savez(A+'q_'+a+'.npz',V=V,F=F,U=D['U'],M=D['M'])
    v,f,u=decimate(V,F,None,16000,1e-4);view(v,f,(2,1,0),1000,820,.05).save(A+'V_'+a+'.jpg');view(v,f,(0,1,2),420,820,.05).save(A+'W_'+a+'.jpg')
