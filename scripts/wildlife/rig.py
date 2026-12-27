import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
import sys,json;sys.dont_write_bytecode=True
import bpy,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from lib import *;from beasts import *
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
def weld(V,F,q=20000):
    k=np.round(V*q).astype(int);_,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);F=inv.reshape(-1)[F];V=V[ix];ok=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2]);return V,F[ok]
def label(V,F):
    n=len(V);g=coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),shape=(n,n));return connected_components(g,False)[1]
def pick(V,F,q): m=np.full(len(V),-1);m[q]=np.arange(q.sum());f=m[F];f=f[(f>=0).all(1)];return V[q],f
def normals(V,F):
    T=V[F];n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);N=np.zeros_like(V);[np.add.at(N,F[:,i],n) for i in range(3)];return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
def joints(a,V):
    """klouby končetin dostanou x podle skutečného středu nohy v daném místě"""
    j=J[a];mid=0.;P={}
    for b,_ in BONES:
        k=b[:-1] if b[-1] in 'LR' else b
        if k=='ear': z,y,x=j['ear'];P[b]=[x if b[-1]=='L' else -x,y,z];continue
        z,y=j[k][:2]
        if k in LIMB:
            s=1 if b[-1]=='L' else -1;lim=k in('can','toe','met','hto','tib') or k=='rad'
            q=(np.hypot(V[:,2]-z,V[:,1]-y)<.05)&(V[:,0]*s>.012);x=np.median(V[q,0]) if q.sum()>5 else s*.1
            if k in('hum','scap'): x=P_leg(V,j['can'],s)*(.9 if k=='hum' else .6)
            if k=='fem': x=P_leg(V,j['met'],s)*.85
            P[b]=[x,y,z]
        else: P[b]=[0,y,z]
    return P
def P_leg(V,zy,s): q=(np.hypot(V[:,2]-zy[0],V[:,1]-zy[1])<.05)&(V[:,0]*s>.01);return np.median(V[q,0])
def tip(a,P,b):
    j=J[a];nx={'pelvis':'loin','loin':'chest','chest':'neck1','neck1':'neck2','neck2':'head','tail1':'tail2'}
    if b in nx: return P[nx[b]]
    if b=='head': return [0,j['nose'][1],j['nose'][0]]
    if b=='tail2': return [0,j['tailTip'][1],j['tailTip'][0]]
    k,s=b[:-1],b[-1]
    if k=='ear': z,y,x=j['earTip'];return [x if s=='L' else -x,y,z]
    ch={'scap':'hum','hum':'rad','rad':'can','can':'toe','fem':'tib','tib':'met','met':'hto'}
    if k in ch: return P[ch[k]+s]
    t=j['toeTip' if k=='toe' else 'htoTip'];return [P[b][0],t[1]+.004,t[0]]
def heat(a,V,F,P):
    """automatické váhy podle vedení tepla od kostí"""
    reset();ob=obj(mesh(V*3,F));ar=bpy.data.armatures.new('a');ao=bpy.data.objects.new('a',ar);bpy.context.collection.objects.link(ao)
    bpy.context.view_layer.objects.active=ao;bpy.ops.object.mode_set(mode='EDIT')
    for b,_ in BONES: e=ar.edit_bones.new(b);e.head=Vector(P[b])*3;e.tail=Vector(tip(a,P,b))*3
    bpy.ops.object.mode_set(mode='OBJECT');bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);ao.select_set(True);bpy.context.view_layer.objects.active=ao
    bpy.ops.object.parent_set(type='ARMATURE_AUTO');W=np.zeros((len(V),len(BONES)));ix={b:i for i,(b,_) in enumerate(BONES)}
    gn={g.index:ix.get(g.name) for g in ob.vertex_groups}
    for v in ob.data.vertices:
        for g in v.groups:
            if gn.get(g.group) is not None: W[v.index,gn[g.group]]=g.weight
    return W
def smooth(W,F,n,k=.5):
    m=len(W);e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);e=np.vstack([e,e[:,::-1]]);A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(m,m)).tocsr();A.data[:]=1;d=np.asarray(A.sum(1)).ravel()+1e-9
    for _ in range(n): W=W*(1-k)+k*(A@W)/d[:,None]
    return W
