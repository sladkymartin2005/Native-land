import os;W=os.environ.get('WILD','wild').rstrip('/')+'/'   # pracovní složka s podklady
"""Kostry a zbarvení čtvernožců. Souřadnice kloubů jsou (z, y) v jednotkách modelu (země y = 0, čumák +z)."""
import numpy as np
def sm(a,b,v): t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
def mx(a,b,t): return a+(b-a)*np.asarray(t)[...,None]
def C(*v): return np.array(v,float)
# pořadí kostí, rodič
BONES=[('pelvis',None),('loin','pelvis'),('chest','loin'),('neck1','chest'),('neck2','neck1'),('head','neck2'),('earL','head'),('earR','head'),('tail1','pelvis'),('tail2','tail1'),
 ('scapL','chest'),('humL','scapL'),('radL','humL'),('canL','radL'),('toeL','canL'),('scapR','chest'),('humR','scapR'),('radR','humR'),('canR','radR'),('toeR','canR'),
 ('femL','pelvis'),('tibL','femL'),('metL','tibL'),('htoL','metL'),('femR','pelvis'),('tibR','femR'),('metR','tibR'),('htoR','metR')]
J=dict(
 deer=dict(pelvis=(-.33,.55),loin=(-.13,.55),chest=(.05,.53),neck1=(.17,.53),neck2=(.255,.635),head=(.345,.765),nose=(.503,.725),ear=(.345,.79,.045),earTip=(.35,.835,.11),tail1=(-.425,.52),tail2=(-.462,.42),tailTip=(-.475,.33),
   scap=(.07,.575),hum=(.165,.465),rad=(.112,.405),can=(.135,.225),toe=(.163,.062),toeTip=(.195,.0),fem=(-.33,.49),tib=(-.27,.385),met=(-.425,.25),hto=(-.44,.06),htoTip=(-.415,.0)),
 wolf=dict(pelvis=(-.38,.73),loin=(-.12,.72),chest=(.14,.70),neck1=(.36,.70),neck2=(.47,.765),head=(.57,.835),nose=(.82,.745),ear=(.545,.89,.09),earTip=(.59,.995,.135),tail1=(-.455,.715),tail2=(-.63,.49),tailTip=(-.80,.21),
   scap=(.24,.76),hum=(.35,.56),rad=(.225,.455),can=(.22,.135),toe=(.285,.035),toeTip=(.38,.01),fem=(-.39,.63),tib=(-.275,.455),met=(-.468,.205),hto=(-.415,.04),htoTip=(-.32,.01)),
 bear=dict(pelvis=(-.45,.78),loin=(-.15,.75),chest=(.14,.74),neck1=(.37,.73),neck2=(.47,.745),head=(.575,.765),nose=(.87,.68),ear=(.60,.84,.15),earTip=(.60,.93,.20),tail1=(-.80,.68),tail2=(-.83,.60),tailTip=(-.85,.53),
   scap=(.20,.85),hum=(.29,.64),rad=(.17,.40),can=(.225,.115),toe=(.33,.04),toeTip=(.40,.01),fem=(-.50,.62),tib=(-.42,.375),met=(-.555,.11),hto=(-.46,.035),htoTip=(-.41,.01)),
 bison=dict(pelvis=(-.58,.79),loin=(-.28,.80),chest=(.02,.78),neck1=(.26,.76),neck2=(.38,.74),head=(.50,.73),nose=(.74,.42),ear=(.50,.79,.15),earTip=(.46,.79,.24),tail1=(-.74,.78),tail2=(-.79,.58),tailTip=(-.80,.33),
   scap=(.08,.86),hum=(.21,.56),rad=(.10,.47),can=(.125,.225),toe=(.14,.075),toeTip=(.18,.0),fem=(-.60,.66),tib=(-.53,.47),met=(-.685,.335),hto=(-.655,.08),htoTip=(-.60,.0)),
)
LIMB={'scap','hum','rad','can','toe','fem','tib','met','hto'}
