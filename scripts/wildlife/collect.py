import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
import json,os,shutil
o=W+'fa/out/';d=os.path.dirname(os.path.abspath(__file__))+'/../../media/camera/';B={}
for f in sorted(os.listdir(o)):
    if f.endswith('.json'): B[f[:-5]]=json.load(open(o+f))
    elif f.endswith(('.bin','.webp')): shutil.copy(o+f,d+f)
json.dump(B,open(d+'fauna.json','w'),separators=(',',':'));print(len(B),os.path.getsize(d+'fauna.json'))
