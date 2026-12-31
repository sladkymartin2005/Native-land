/* Osada pod letícím orlem, stejná jako ve webkameře: tytéž domy, řeka, břehy, stromy, keře, louka i kameny na týchž místech (plán počítá js/hamlet.js mimo hlavní program).
   Kolem ní je skutečná krajina: výšky z téhož zdroje jako celý let, řeka pokračuje údolím dál (data/fly/sites.json), les se zahušťuje podle druhů, které u osady rostou (js/woods.js).
   Slunce stojí, proto se stíny spočítají jednou při příletu a za letu se jen čtou. Povrchy jsou letecké skeny (media/fly/glade.webp), nic není malované. */
import { V } from 'nl/core';
import { FAR, shade } from 'nl/base';
import { mx, my, program, FIRN, SEA } from 'nl/land';
import { compose } from 'nl/layout';
import { garden, photos } from 'nl/sprout';
import { createGrove, WOODED } from 'nl/grove';
import { path, prints } from 'nl/stock';

const { sin, cos, hypot, max, min, floor, abs, PI } = Math, CIRC = 40075016, NEAR = 132, WIDE = 760;
export const HOLE = 244, SPAN = 256, REACH = 1500;                                         // poloměr vlastní země osady, její okraj a kam až sahá její okolí (metry)

/* ---------- společné výpočty: kde osada leží, výšky, voda, stíny ---------- */
export const PLACE = `uniform vec4 site;uniform vec2 spin;uniform vec3 skyAt;uniform highp sampler2D relief,shoreT;uniform float watery;
vec2 turn2(vec2 q){return vec2(q.x*spin.x-q.y*spin.y,-(q.x*spin.y+q.y*spin.x));}          // osy scény ↔ východ a sever
vec4 lie(vec2 g){return textureLod(relief,vec2(g.x,-g.y)/3072.+.5,0.);}
vec4 coast(vec2 g){return watery>.5?textureLod(shoreT,vec2(g.x,-g.y)/4096.+.5,0.):vec4(140.,0.,0.,0.);}
/* blízko platí přesný terén scény, od 135 m výšky okolí (ty na scénu samy plynule navazují, js/hamlet.js) */
vec3 seat(vec3 q){vec2 g=turn2(q.xz);float k=smoothstep(105.,135.,length(q.xz)),h=k>0.?mix(q.y,lie(g).r,k):q.y;vec3 p=site.xyz+vec3(g,h);p.z-=dot(p.xy,p.xy)/12742000.;return p;}
vec2 over(vec3 p){return skyAt.xy+(p.xy-site.xy)*vec2(1.,-1.)*skyAt.z;}
`;
/* břeh podle osady i pro rostliny z okolní krajiny: kde osada ukazuje původní jezero, neplatí dnešní hladina z mapy (přehrady, vyschlá voda). lake_ = osada vůči kameře, její výška nad mořem a jestli má vlastní břeh */
export const LAKE = `uniform highp sampler2D shoreT;uniform vec4 lake_;
bool ours(vec2 p,out vec4 c){vec2 q=p-lake_.xy;c=vec4(0.);if(lake_.w<.5||max(abs(q.x),abs(q.y))>1365.)return false;c=textureLod(shoreT,vec2(q.x,-q.y)/4096.+.5,0.);return true;}
`;
export const SHADE = `uniform highp sampler2DShadow sunN,sunW;uniform mat4 mN,mW;
float shadow(vec3 p){vec3 q=p-site.xyz;vec3 a=(mN*vec4(q,1.)).xyz;if(max(abs(a.x-.5),abs(a.y-.5))<.49)return texture(sunN,a-vec3(0.,0.,.0004));a=(mW*vec4(q,1.)).xyz;return max(abs(a.x-.5),abs(a.y-.5))<.49?texture(sunW,a-vec3(0.,0.,.0008)):1.;}
`;
export const SOFT = (taps) => `const vec2 PO[8]=vec2[8](vec2(-.326,-.406),vec2(.519,.767),vec2(-.840,-.074),vec2(.962,-.195),vec2(-.203,.621),vec2(.473,-.480),vec2(-.696,.457),vec2(.185,-.893));
/* měkký okraj stínu z několika vzorků; daleko od osady hrubší mapa */
float soft(vec3 q,vec3 n,float wide_,float d){vec3 a=(mN*vec4(q+n*.10,1.)).xyz;float e=max(abs(a.x-.5),abs(a.y-.5)),s=0.;if(e<.49){for(int i=0;i<${taps};i++)s+=texture(sunN,vec3(a.xy+PO[i]*vec2(wide_,wide_*1.4),a.z-.0005));return s*${(1 / taps).toFixed(4)};}
  a=(mW*vec4(q+n*.7,1.)).xyz;e=max(abs(a.x-.5),abs(a.y-.5));if(e>.495)return 1.;if(d>420.)s=texture(sunW,vec3(a.xy,a.z-.0010))*4.;else for(int i=0;i<4;i++)s+=texture(sunW,vec3(a.xy+PO[i]*.0006,a.z-.0010));return mix(s*.25,1.,smoothstep(.44,.495,e));}
`;
/* louka: kolik jí tu roste a jak je zelená (u osady podle plánu, dál podle stejných pravidel); stejný výpočet má země i jednotlivé trsy, proto spolu barvou souhlasí */
export const SWARD = `uniform vec3 gD,gL;uniform vec4 gQ;
float ns(vec2 q,float l){return textureLod(grain,q,l).r;}
float sat(float v){return clamp(v,0.,1.);}
/* dvě různě velké a pootočené nepravidelnosti přes sebe: samotná by se po pár desítkách metrů viditelně opakovala */
float ns2(vec2 q,float a,float b){return ns(q/a,0.)*.5+ns(vec2(.8*q.x+.6*q.y,.8*q.y-.6*q.x)/b+.37,0.)*.5;}
vec2 sward(vec2 X,float b){float pat=sat((ns2(X,61.,457.)-.38)*3.6);return vec2(smoothstep(gQ.x,gQ.x+1.4,b)*(1.-pow(1.-min(1.,.30+.6*gQ.y+pat),1.6))*min(1.,1.15*gQ.z),sat(gQ.w+.55*(1.-smoothstep(6.,70.,b))*step(b,130.)+.85*smoothstep(.46,.62,ns2(X+90.,140.,1130.))));}
/* zelené pruhy z plánu osady jsou při pohledu shora moc pravidelné, roztrhá je nepravidelnost ze skenu */
float fresh(vec2 X,float a){return mix(a*min(1.,1.7*smoothstep(.40,.60,ns2(X+37.,53.,389.))),sat(gQ.w+.85*smoothstep(.46,.62,ns2(X+90.,140.,1130.))),.42);}
vec3 mead(vec2 X,float gr){return mix(gD,gL,gr)*(.62+.76*mix(ns2(X,83.,611.),ns2(X+7.,19.,143.),.45));}
`;
/* ---------- povrch: hlína, louka, štěrk, vyšlapaná zem; barvy jsou z webkamery, kresba z leteckých skenů ---------- */
/* předpis pro předem namalovanou zem. A = louka a kolik jí roste, B = ostatní zem, C = kolik z ní je štěrk, skála a vyšlapaná hlína a který výřez skenu se použije.
   g = metry od osady (východ, sever), X = totéž v osách scény, b = metry od vody, mk = vyšlapáno, šero, porost, zelenost, sl = sklon, wood = koruny nad zemí */
const PLAN = SWARD + `uniform vec3 sA,sB,sW,sC,sF,hue;uniform vec4 gP,gR;
void plot(vec2 X,float r,float b,vec4 mk,float sl,float wood,out vec4 A,out vec4 B,out vec4 C){
  float big=ns2(X,83.,611.),low=ns(X/310.+.37,0.),mid=ns2(X+7.,19.,143.);vec3 soil=mix(sA,sB,smoothstep(.36,.64,low*.6+big*.4))*(.66+.68*big);
  vec2 sw=sward(X,b);float k=smoothstep(104.,124.,r),cv=mix(mk.b,sw.x,k),gr=mix(fresh(X,mk.a),sw.y,k),wo=wood*.72,c=cv*(1.-wo);
  vec3 lawn=mix(gD,gL,gr)*(.62+.76*mix(big,mid,.45)),base=(soil*(1.-cv)*(1.-wo)+sF*(.7+.6*mid)*wo)/max(1.-c,.001);          // pod stromy leží jehličí a listí
  C=vec4(0.,0.,0.,ns(X/47.+.6,0.));if(c>.999)base=soil;
  float t=sat(mk.r*1.15)*.86;c*=1.-t;t=t/max(1.-c,.001);base=mix(base,sW*(.8+.4*mid),t);C.b=t;
  /* skála má odstín místních kamenů; v zelených krajích drží tráva i na prudkém svahu a holé jsou jen stěny s nepravidelným okrajem a zarostlými lávkami */
  float wet=smoothstep(.30,.70,gQ.z);t=smoothstep(mix(.62,.86,wet),mix(1.05,1.22,wet),sl+(mid-.5)*mix(.2,.75,wet)+(ns(X/11.+.3,0.)-.5)*.55*wet);c*=1.-t;t=t/max(1.-c,.001);base=mix(base,mix(soil*.8,hue*dot(soil,vec3(.4))/dot(hue,vec3(.3,.6,.1)),.72)*mix(1.,.50+.36*big,wet),t);C.g=t;
 C.b*=1.-t;
  t=1.-smoothstep(gP.x,gP.y,b+(mid-.5)*2.4);c*=1.-t;t=t/max(1.-c,.001);base=mix(base,sC*(.78+.44*mid),t);C.r=t;C.gb*=1.-t;
  if(gR.z>.5){c=0.;base=mix(sA,sB,.5)*(.88+.24*big);C.rgb=vec3(0.);}
  float dark=mix(.40,1.,smoothstep(gP.z*.12,gP.z,b+(mid-.5)*gP.z*.55))*mix(.30,1.,mk.g);A=vec4(sqrt(lawn*dark),c);B=vec4(sqrt(base*dark),1.);}
`;
/* namalovaná zem se za letu jen přečte a přidá se kresba ze skenů, čím blíž, tím drobnější */
export const GROUND = `uniform mediump sampler2DArray G,S;uniform vec4 gR;
float sat(float v){return clamp(v,0.,1.);}
float ns(vec2 q,float l){return textureLod(grain,q,l).r;}
/* sken dává kresbu, barvu určuje krajina: jeho vlastní odstín se tlumí */
vec3 gone(float l,vec2 q,vec2 a,vec2 b){vec3 v=textureGrad(G,vec3(q,l),a,b).rgb;v*=v*4.;v=mix(vec3(dot(v,vec3(.3,.6,.1))),v,l>5.5&&l<6.5?.10:.45);return v/(1.+.42*max(0.,v.g-1.));}
/* sken se nikde viditelně neopakuje: každé místo si vybere jiný jeho výřez */
vec3 gcut(float l,vec2 q,vec2 a,vec2 b,float s){float v=s*13.+l*.7,i=floor(v),f=v-i;if(f<.36)return gone(l,q+sin(vec2(3.,7.)*i),a,b);if(f>.64)return gone(l,q+sin(vec2(3.,7.)*(i+1.)),a,b);vec3 x=gone(l,q+sin(vec2(3.,7.)*i),a,b),y=gone(l,q+sin(vec2(3.,7.)*(i+1.)),a,b);return mix(x,y,smoothstep(.38,.62,f-.10*(x.g-y.g)));}
/* strmá skála: sken skutečné stěny promítnutý z boku, pohled shora by se na svahu roztáhl do skvrn.
   bank = sklon v osách scény, výška a jak moc je to stěna; lift = o kolik se výška změní mezi body obrazovky */
vec4 bank=vec4(0.);vec2 lift=vec2(0.);
vec3 face(vec2 q,vec2 a,vec2 b,float K){vec3 v=textureGrad(S,vec3(q*K,5.),a*K,b*K).rgb;return v*v*4.;}
vec3 crag_(vec2 q,vec2 a,vec2 b,float s,float px){float v=s*11.,i=floor(v);vec3 r=mix(face(q+80.*sin(vec2(3.,7.)*i),a,b,.024),face(q+80.*sin(vec2(3.,7.)*(i+1.)),a,b,.024),smoothstep(.34,.66,v-i))*mix(vec3(1.),face(q+17.,a,b,.0043),.75);return px>5.?r*mix(vec3(1.),face(q,a,b,.13),smoothstep(5.,14.,px)*.55):r;}
vec3 crag(vec2 X,vec2 ax,vec2 ay,float s,float px){float e=smoothstep(.40,.60,abs(bank.x)/(abs(bank.x)+abs(bank.y)+.0001));vec3 r=vec3(0.);if(e>.01)r+=e*crag_(vec2(X.y,-bank.z),vec2(ax.y,-lift.x),vec2(ay.y,-lift.y),s,px);if(e<.99)r+=(1.-e)*crag_(vec2(X.x,-bank.z),vec2(ax.x,-lift.x),vec2(ay.x,-lift.y),s,px);return r;}
vec3 plain_(vec4 a,vec4 b,vec4 w,vec2 X,float F,vec2 ax,vec2 ay){
  vec3 dM=vec3(1.),dS=vec3(1.);float px=1./F;const mat2 T=mat2(.8,.6,-.6,.8);vec2 Y=T*X,bx=T*ax,by=T*ay;a.rgb*=a.rgb;b.rgb*=b.rgb;
  if(gR.z>.5){vec3 v=textureGrad(S,vec3(X/26.,7.),ax/26.,ay/26.).rgb;return b.rgb*mix(vec3(1.),v*v*4.,.45*smoothstep(.3,1.2,px));}
  if(px>.55){float k=smoothstep(.55,1.4,px),n=smoothstep(11.,24.,px)*.62;
    if(a.a>.10){dM=mix(dM,gcut(gR.x,X/15.,ax/15.,ay/15.,w.a),k);if(n>0.)dM*=mix(vec3(1.),gone(gR.x,Y/3.9,bx/3.9,by/3.9),n);}
    if(a.a<.90){if(w.x+w.y+w.z<.95)dS=gcut(gR.y,Y/21.,bx/21.,by/21.,w.a);
      if(w.b>.03)dS=mix(dS,gone(4.,X/19.,ax/19.,ay/19.),w.b);if(w.g>.03){vec3 r=vec3(1.);if(bank.w<.99)r=gcut(6.,X/42.,ax/42.,ay/42.,w.a);if(bank.w>.01)r=mix(r,crag(X,ax,ay,w.a,px),bank.w);dS=mix(dS,r,w.g*(1.-.75*(1.-bank.w)*smoothstep(500.,1150.,length(X))));}if(w.r>.03)dS=mix(dS,gone(gR.w,X/8.,ax/8.,ay/8.),w.r);
      dS=mix(vec3(1.),dS,k);n*=1.-w.g*bank.w;if(n>0.)dS*=mix(vec3(1.),gone(w.r>.5?gR.w:gR.y,X/4.7,ax/4.7,ay/4.7),n);}}
  else{if(a.a>.12)dM=mix(dM,gone(gR.x,X/96.,ax/96.,ay/96.),.6);if(a.a<.88)dS=mix(dS,gone(gR.y,Y/110.,bx/110.,by/110.),.6);}
  return mix(b.rgb*dS,a.rgb*dM,sat((a.a-.5)*1.7+.5+(dM.g-1.)*.55-(dS.g-1.)*.25));}
`;
/* ---------- voda: dno prosvítá podle hloubky, hladina odráží oblohu, proud nese vlnky a pěnu ---------- */
export const RIVER = `uniform vec4 body;uniform float swell;
/* bed = barva dna, h = hloubka, fl = směr proudu, Q = metry na zemi, b = metry od břehu (záporné ve vodě) */
vec3 stream(vec3 bed,float h,vec2 fl,vec2 Q,float b,vec3 v,float d,float lit,float cl){
  float run=length(fl);vec2 f=run>.2?fl/run:vec2(.8,.6),s=vec2(-f.y,f.x),q=vec2(dot(Q,f),dot(Q,s));float t=time;
  vec2 a1=texture(waves,(q-vec2(1.1*t*run,0.))/vec2(19.,9.)).xy-.5,a2=texture(waves,(q.yx+vec2(.4*t,-.7*t*run))/7.3).xy-.5,a3=texture(waves,Q/31.+t*vec2(.012,-.017)).xy-.5,a4=texture(waves,Q/3.1+t*vec2(-.13,.09)).xy-.5;
  float far=1.-exp(-d/420.),rough=mix(run>.2?.55+1.05*exp(-d/90.):.55,1.,swell);vec2 e=(f*a1.x+s*a1.y)*.34+(f*a2.y+s*a2.x)*.26+a3*.30*(1.+swell)+a4*(run>.2?.24:.10)*(1.-far);e*=rough*mix(1.,.5,far);
  vec3 n=normalize(vec3(e,1.)),R=reflect(v,n);R.z=abs(R.z)+.01;R=normalize(R);float c0=max(.0,dot(-v,n)),fr=.02+.98*pow(1.-c0,5.);fr*=1.-.35*far;
  float ct=sqrt(1.-(1.-v.z*v.z)*.565),len=h/ct*(1.+.6*(1.-abs(v.z)));vec3 T=exp(-len*vec3(1.45,1.02,1.22)*body.a);
  vec3 sunl=SUN*lit*cl,deep=mix(vec3(dot(body.rgb,vec3(.33))),body.rgb,.55)*(sunl*.52+AMB*.9)*clamp(1.+(run>.2?2.6:2.)*dot(e,sunD.xy)+.9*(ns(Q/97.+t*.0013,0.)-.5)*(1.-smoothstep(150.,600.,d)),.45,1.8),c=bed*T*(sunl*(.62+1.6*dot(e,sunD.xy))+AMB)+deep*(1.-T);
  /* drobné vlnky odraz oblohy rozmažou; ostrý odraz mraků dělal na hladině tvrdé světlé skvrny */
  vec3 up_=pure(textureLod(dome,at(vec3(R.xy,max(R.z,.004))),mix(run>.2?4.4:5.8,6.8,far)).rgb);up_=run>.2?mix(vec3(dot(up_,vec3(.3,.6,.1))),up_,.48)*mix(vec3(.19,.20,.15),vec3(1.02,.98,.90),smoothstep(.10,.52,R.z)):up_*mix(vec3(.44,.49,.52),vec3(1.),smoothstep(0.,.6,R.z));          // při pohledu podél hladiny se v řece zrcadlí tmavé břehy a stromy, ne obloha
  c=mix(c,up_,fr);float g=max(0.,dot(R,sunD));c+=sunl*fr*(pow(g,mix(420.,70.,far))*mix(9.,3.,far)+pow(g,24.)*.18);
  /* pěna: na mělčině řeky, u moře v pásech, které běží ke břehu; okraje trhá skutečný sken */
  float fm=0.,tx=texture(waves,Q/5.3+e*.2).x;if(run>.2)fm=smoothstep(.66,.90,texture(waves,(q-vec2(1.3*t,0.))/vec2(23.,4.)).x*.70+tx*.12+texture(waves,Q/1.7-e*.4).x*.18)*smoothstep(.34,.06,h)*.5;
  if(swell>.05){float z=-b,ns_=ns(Q/37.,0.),ph=fract((z*.42/(1.+z*.03)+t*.62)/6.2832+ns_*1.7),I=smoothstep(0.,.05,ph)*exp(-ph*4.6)*smoothstep(23.,4.,z)*(.55+.9*ns(Q/83.+.4,0.)),lace=tx*.55+texture(waves,Q.yx/1.9-e*.3).x*.45;
    fm=max(fm,smoothstep(.66-.36*I,.84-.36*I,lace)*min(1.,I*2.2)*min(1.,swell*1.7));fm=max(fm,smoothstep(1.3,.1,z+(lace-.5)*3.2)*(.55+.45*sin(t*.62+ns_*10.7))*.8*swell);}
  return mix(c,vec3(.80,.84,.86)*(sunl*.62+AMB*1.1),sat(fm));}
`;

/* ---------- vlastní zem osady ---------- */
const NEARBY = 264, WIDELY = 3072;          // strana blízkého a širokého plátna v metrech
const LAND_V = (air, top) => `#version 300 es
precision highp float;precision highp sampler2D;layout(location=0) in vec3 a;layout(location=1) in vec4 b;uniform mat4 VP;${air}${PLACE}
out vec3 p,N;out vec2 g,X;out vec4 w,far_;out float cl;
void main(){g=turn2(a.xz);X=a.xz;float r=length(a.xz),k=smoothstep(105.,135.,r),q=smoothstep(95.,150.,r);vec4 L=lie(g),C=coast(g);vec3 n=vec3(turn2(b.xz),b.y);n=normalize(mix(n,vec3(-L.gb,1.),k));
  float h=mix(a.y,L.r,k),bk=mix(b.w*15.875,min(C.r,140.),q),lv=C.a*k;w=vec4(h,bk,lv-h,k);N=n;p=site.xyz+vec3(g,bk<0.4?max(h,lv):h);${top ? `gl_Position=vec4(X/${(NEARBY / 2).toFixed(1)},0.,1.);` : `if(r>${SPAN - 3}.)p.z-=6.;p.z-=dot(p.xy,p.xy)/12742000.;far_=vec4(haze(normalize(p)),air(length(p),p.z));cl=cloud(over(p));gl_Position=VP*vec4(p,1.);`}}`;
/* namalovat zem: blízké plátno podle sítě osady, široké podle výšek a vody okolí; kinds = druhý průchod s druhy povrchů */
const PAINT_V = `#version 300 es
out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const PAINT_F = (air, wide, kinds) => `#version 300 es
precision highp float;precision highp sampler2D;precision highp sampler2DShadow;layout(location=0) out vec4 o;${kinds ? '' : 'layout(location=1) out vec4 u;'}uniform sampler2D marks;${air}${PLACE}${SHADE}${PLAN}${WOODED}${wide ? 'in vec2 uv;' : 'in vec3 N;in vec2 g,X;in vec4 w;'}
/* stín s měkkým okrajem z mnoha vzorků: počítá se jen jednou */
float dusk(vec3 q){vec3 a=(mN*vec4(q,1.)).xyz;if(max(abs(a.x-.5),abs(a.y-.5))>.485){float s=0.;for(int i=0;i<4;i++)s+=shadow(q+site.xyz+vec3(float(i&1)-.5,float(i>>1)-.5,0.)*1.6);return s*.25;}float s=0.;for(int i=0;i<20;i++){float f=float(i),r=sqrt((f+.5)/20.)*.0011,e=f*2.39996;s+=texture(sunN,vec3(a.xy+vec2(cos(e),sin(e)*1.4)*r,a.z-.0005));}return s/20.;}
void main(){vec4 A,B,C;
  ${wide ? `vec2 g=vec2(uv.x-.5,.5-uv.y)*${WIDELY.toFixed(1)},X=turn2(g);float r=length(g);vec4 L=lie(g),K=coast(g);float dep=K.a-L.r,wd=min(1.,wooded(g,r,L)*gT.x+gT.y*step(K.r,gT.z)*step(1.,K.r))*smoothstep(130.,300.,r);
  plot(X,r,dep>0.&&K.r<.4?-dep*4.:K.r,vec4(0.,1.,0.,0.),length(L.gb),wd,A,B,C);B.a=mix(max(0.,dot(normalize(vec3(-L.gb,1.)),sunD)),1.-.62*wd,smoothstep(600.,750.,r));C.b=1.-smoothstep(.40,1.,(r-${HOLE.toFixed(1)})/${(REACH - HOLE).toFixed(1)}+(ns(g/430.,0.)-.5)*.5);`
  : `vec3 n=normalize(N);float r=length(X);vec4 mk=r>124.?vec4(0.,1.,0.,0.):texture(marks,X/256.+.5);plot(X,r,w.z>0.&&w.y<.4?-w.z*4.:w.y,mk,length(n.xy)/n.z,0.,A,B,C);B.a=dusk(vec3(g,w.x)+n*.10);`}
  ${kinds ? 'o=C;' : 'o=A;u=B;'}}`;
/* obě plátna; kde leží bod v širokém */
export const PAINT = `uniform sampler2D wA,wB,wC;
vec2 wide_(vec2 g){return vec2(g.x,-g.y)/${WIDELY.toFixed(1)}+.5;}
`;
const LAND_F = (air, small) => `#version 300 es
precision highp float;precision highp sampler2D;precision highp sampler2DShadow;precision mediump sampler2DArray;in vec3 p,N;in vec2 g,X;in vec4 w,far_;in float cl;out vec4 o;uniform sampler2D waves,pA,pB,pC;${air}${PLACE}${SHADE}${SOFT(4)}${GROUND}${RIVER}${PAINT}${FIRN}${SEA}
void main(){vec3 n=normalize(N);vec2 ax=dFdx(X),ay=dFdy(X),bx=vec2(dFdx(g.x),-dFdx(g.y))/${WIDELY.toFixed(1)},by=vec2(dFdy(g.x),-dFdy(g.y))/${WIDELY.toFixed(1)};float F=sqrt(max(1e-8,min(dot(ax,ax),dot(ay,ay)))),k=smoothstep(117.,130.,max(abs(X.x),abs(X.y)));
  vec4 a=vec4(0.),b=a,c=a;if(k<1.){vec2 q=X/${NEARBY.toFixed(1)}+.5;float l=log2(F*${((small ? 2048 : 3072) / NEARBY).toFixed(3)});a=textureLod(pA,q,l);b=textureGrad(pB,q,ax/${NEARBY.toFixed(1)},ay/${NEARBY.toFixed(1)});c=textureLod(pC,q,l-1.);}
  if(k>0.){vec2 q=wide_(g);float l=log2(F*${((small ? 1024 : 2048) / WIDELY).toFixed(4)});vec4 e=textureGrad(wB,q,bx,by),f=textureLod(wC,q,l);e.a=soft(vec3(g,w.x),n,.0006,length(p));f.b=0.;a=mix(a,textureLod(wA,q,l),k);b=mix(b,e,k);c=mix(c,f,k);}
  if(gR.z>.5)n=normalize(vec3(n.xy/n.z-drift(g),1.));float s=b.a,L=max(0.,dot(n,sunD));bank=vec4(turn2(n.xy/n.z),w.x,smoothstep(.5,.95,length(n.xy)/n.z));lift=vec2(dFdx(w.x),dFdy(w.x));vec3 e=plain_(a,b,c,X,F,ax,ay),col=e*(SUN*L*s*cl+AMB*(.86+.14*s));
  if(w.z>0.&&w.y<.4){float d=length(p);vec4 C=coast(g);vec2 fl=C.gb;if(watery<.5||dot(fl,fl)<.01)fl=vec2(0.);float far2=smoothstep(350.,1300.,d);if(far2<1.)col=stream(e*1.41,w.z,fl,g,min(w.y,C.r),p/d,d,mix(s,1.,.12),cl);if(far2>0.){float K=2.*skyAt.z*${WIDELY.toFixed(1)};col=mix(col,sea_(deep_(e,w.z),p/d,over(p)*2.,bx*K,by*K,cl*mix(s,1.,.3)),far2);}}
  o=vec4(film(mix(col,far_.rgb,far_.a)),1.);}`;

/* ---------- domy a věci ---------- */
/* výřez povrchu se svisle překlápí, protože webkamera obrázky při nahrání otáčí; bez toho by došky braly kresbu z listí keřů */
const HOME_V = (air) => `#version 300 es
precision highp float;precision highp sampler2D;layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec2 c;layout(location=3) in vec4 e;layout(location=4) in vec2 f;uniform mat4 VP;${air}${PLACE}
out vec3 p,n,tone,q;out vec2 uv,aux;void main(){q=a;n=vec3(turn2(b.xz),b.y);tone=e.rgb*2.;uv=vec2(c.x,1.-c.y);aux=f*32.767;p=seat(a);gl_Position=VP*vec4(p,1.);}`;
const HOME_F = (air, taps) => `#version 300 es
precision highp float;precision highp sampler2D;precision highp sampler2DShadow;in vec3 p,n,tone,q;in vec2 uv,aux;out vec4 o;uniform sampler2D skin;uniform int mode;uniform float fired;uniform vec3 dull;${air}${PLACE}${SHADE}${SOFT(taps)}
void main(){float d=length(p);vec3 v=p/d,N=normalize(n),t=vec3(1.);if(dot(N,v)>0.)N=-N;float a=1.;
  if(mode==5){vec3 k=pow(abs(vec3(turn2(N.xy),N.z)),vec3(5.));k/=k.x+k.y+k.z;vec2 g=vec2(q.x+q.z*.7,q.y);float h=texture(grain,g/vec2(71.,53.)).r,m=smoothstep(.44,.56,h+(texture(grain,g/9.).r-.5)*.3),st=smoothstep(.47,.64,texture(grain,vec2(g.x/19.+(h-.5)*.12,g.y/330.+.4)).r)*smoothstep(5.,13.,q.y+2.*h),big=dot(texture(skin,g/vec2(29.,23.)).rgb,vec3(.33))/max(.03,dot(textureLod(skin,vec2(.5),9.).rgb,vec3(.33)));
    vec3 s=q/5.3,e=q.yzx/7.9+.37;vec2 A=vec2(1.,.93);t=mix(texture(skin,s.zy*A).rgb*k.x+texture(skin,s.xy*A).rgb*k.y+texture(skin,s.xz).rgb*k.z,texture(skin,e.xy).rgb*k.x+texture(skin,e.xz).rgb*k.y+texture(skin,e.yz).rgb*k.z,m);t=mix(dot(t,vec3(.3,.6,.1))*vec3(.86,.64,.41),t*vec3(.66,.58,.46),.28)*vec3(.70,.69,.70)*clamp(big,.5,1.5)*mix(1.,.44,st);}
  else if(mode!=1&&mode!=2){vec4 x=texture(skin,uv);t=x.rgb;if(mode==4)a=clamp((x.a-.34)/max(fwidth(x.a),.02)+.5,0.,1.);}
  if(mode==4)t=mix(vec3(dot(t,vec3(.33,.55,.12)))*vec3(1.19,1.,.74),t,.64);vec3 c=t*tone*dull;float amb=1.;
  if(mode==3){vec2 dr=vec2(aux.x/.36,(aux.y-.78)/.66);float open=smoothstep(1.10,.92,length(dr));open=max(open,smoothstep(.12,.03,abs(aux.x)-.02*aux.y+.09)*smoothstep(3.9,4.2,aux.y)*step(aux.y,8.));c*=mix(vec3(1.),vec3(.76,.70,.65),1.-smoothstep(0.,.5,aux.y));c=mix(c,vec3(.022,.014,.009),open);}
  else{amb=mix(.62,1.,smoothstep(0.,1.1,aux.y));if(mode==1)c=tone*1.4;if(mode==6)c=mix(vec3(dot(c,vec3(.33))),c,.8)*1.25;if(mode==7)c=mix(c,vec3(.60),smoothstep(.56,.26,dot(c,vec3(.333)))*.72)*vec3(1.5,1.55,1.62);if(mode==8)c=mix(c,tone*vec3(.40,.33,.26),.8);if(mode==10)c*=vec3(.67,.61,.64)*(.45+2.4*dot(t,vec3(.3,.6,.1)));          // mezi kameny je stín, zdivo je proto tmavší než omítka
   if(mode==9)c*=.42;}
  if(a<.08)discard;vec3 s=p-site.xyz;float sh=soft(s,N,.0006,d)*cloud(over(p)),L=max(mode==4?.32:0.,dot(N,sunD));
  vec3 col=c*(SUN*(L*sh+(1.-N.z)*mix(.065,.10,sh))+AMB*(1.02+.30*N.z)*amb);
  if(mode==5)col+=c*SUN*vec3(.125,.062,.018)*(.65+.35*smoothstep(-.3,.6,-N.z+.4));          // převis: rozpálená země před ním svítí zpátky do stínu, jinak je skála šedá
  if(mode==9){float e=fired*smoothstep(.55,.0,abs(aux.y-.18))*smoothstep(.45,.9,texture(skin,uv*3.).r*2.);col+=vec3(2.4,.62,.10)*e*(.75+.25*sin(time*9.+q.x*7.)*sin(time*5.3+q.z*9.));}
  o=vec4(film(mix(col,haze(v),air(d,p.z))),a);}`;

/* ---------- kameny ---------- */
const TURN4 = `vec3 roll(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
/* o tom, jestli se vzdálený kámen kreslí, rozhoduje jeho střed; kdyby každý bod zvlášť, natáhl by se zbytek kamene do šikmé tyče */
const ROCK_V = (air) => `#version 300 es
precision highp float;precision highp sampler2D;layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec2 c;layout(location=3) in vec3 loc;layout(location=4) in vec3 sz;layout(location=5) in vec4 qt;uniform mat4 VP;uniform float focal,least;${air}${PLACE}${TURN4}
out vec3 p,n;out vec2 uv;out float up;void main(){vec3 s=loc+roll(qt,a*sz);p=seat(s);if(least>0.&&focal*max(sz.x,sz.z)<least*length(seat(loc))){gl_Position=vec4(2.,2.,2.,1.);return;}vec3 m=normalize(roll(qt,b/sz));n=vec3(turn2(m.xz),m.y);uv=c;up=s.y;gl_Position=VP*vec4(p,1.);}`;
const ROCK_F = (air) => `#version 300 es
precision highp float;precision highp sampler2D;precision highp sampler2DShadow;in vec3 p,n;in vec2 uv;in float up;out vec4 o;uniform sampler2D skin;uniform vec3 hue;uniform float snowy;${air}${PLACE}${SHADE}${SOFT(4)}
void main(){float d=length(p);vec3 v=p/d,N=normalize(n);vec3 c=texture(skin,uv).rgb*hue;float wet=1.-smoothstep(.04,.24,up);if(watery>.5)c*=mix(1.,.5,wet);if(snowy>0.)c=mix(mix(c,vec3(.40,.55,.66)*(.6+.8*dot(c,vec3(.8))),snowy),vec3(.80,.85,.91),smoothstep(.2,.6,N.z));
  float sh=soft(p-site.xyz,N,.0006,d)*cloud(over(p)),L=max(0.,dot(N,sunD));vec3 col=c*(SUN*L*sh+AMB*(.72+.38*N.z));o=vec4(film(mix(col,haze(v),air(d,p.z))),1.);}`;
const BLACK = `#version 300 es
precision highp float;out vec4 o;void main(){o=vec4(1.);}`;
/* výšky okolí jako síť, jen pro stín hřebenů a stěn */
const HILL_V = `#version 300 es
precision highp float;precision highp sampler2D;uniform mat4 VP;${PLACE}
void main(){int n=${160};int c=gl_VertexID/6,k=gl_VertexID%6;ivec2 i=ivec2(c%n,c/n)+ivec2(k==1||k==3||k==4?1:0,k==2||k==4||k==5?1:0);vec2 g=(vec2(i)/float(n)-.5)*${(WIDE * 2.1).toFixed(1)};gl_Position=VP*vec4(g,lie(g).r-mix(5.,.6,smoothstep(90.,135.,length(g))),1.);gl_Position.z=max(gl_Position.z,-gl_Position.w);}`;

/* ---------- kouř z ohnišť a střech ---------- */
const PLUME_V = `#version 300 es
uniform mat4 VP;uniform vec4 from[8];uniform float time;out vec2 uv;out float opacity;
void main(){int i=gl_InstanceID/24;float t=fract(float(gl_InstanceID%24)/24.+time*.13+.37*float(i)),a=time-7.69*t+float(i)*3.,k=from[i].w,size=(.24+t*(1.63+.35*sin(a*2.7)))*k;uv=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec3 right=normalize(vec3(VP[0].x,VP[1].x,VP[2].x)),up=normalize(vec3(VP[0].y,VP[1].y,VP[2].y)),p=from[i].xyz+vec3(t*(5.6*t+.65*sin(1.7*a)),t*(1.5+sin(a*1.3)),8.*t)*k;opacity=.23*smoothstep(0.,.09,t)*pow(1.-t,1.35);gl_Position=VP*vec4(p+(uv.x*right+uv.y*up)*size,1.);}`;
const PLUME_F = `#version 300 es
precision highp float;in vec2 uv;in float opacity;uniform float mist;out vec4 o;void main(){float a=max(0.,1.-dot(uv,uv));o=vec4(.91,.875,.80,opacity*a*a*(1.-mist));}`;

/* ---------- plameny: snímky z téže simulace hoření jako ve webkameře (js/fire.js), třikrát přes sebe s jiným posunem ---------- */
const FLAME_V = (air, b) => `#version 300 es
precision highp float;uniform mat4 VP;uniform vec4 from[8];${air}
out vec2 q;out vec3 p;flat out vec3 fr;
void main(){int i=gl_InstanceID/3,j=gl_InstanceID-i*3;vec3 k=j==0?vec3(0.,1.,1.):j==1?vec3(-.15,.66,1.13):vec3(.17,.74,.91),c=from[i].xyz-vec3(0.,0.,.4);vec2 e=vec2(gl_VertexID&1,gl_VertexID>>1),to=normalize(-c.xy),rx=vec2(-to.y,to.x);q=vec2(j==1?1.-e.x:e.x,e.y);
  float t=mod(time*${b.fps.toFixed(1)}*k.z+float(i)*34.+float(j)*28.4,${b.n}.),h=e.y*${b.h.toFixed(4)}*k.y,g=.5+.3*sin(time*1.3+float(i))+.2*sin(time*3.1);fr=vec3(floor(t),mod(floor(t)+1.,${b.n}.),fract(t));p=c+vec3(rx*(k.x+(e.x-.5)*${b.w.toFixed(3)}*k.y)+to*.12+vec2(.34,.10)*g*h*h*.35,${b.y0.toFixed(3)}*k.y+h);gl_Position=VP*vec4(p,1.);}`;
const FLAME_F = (air, b) => `#version 300 es
precision highp float;in vec2 q;in vec3 p;flat in vec3 fr;out vec4 o;uniform sampler2D skin;${air}
vec3 glow(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);return pow(clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.),vec3(1./2.2));}
vec2 at(vec2 a,float i){a=clamp(a,vec2(.02,.012),vec2(.98,.988));return texture(skin,vec2((mod(i,${b.cols}.)+a.x)/${b.cols}.,(floor(i/${b.cols}.)+1.-a.y)/${b.rows}.)).rg;}
void main(){float v=${b.rise[0].toFixed(5)}+${b.rise[1].toFixed(5)}*q.y;vec2 s=mix(at(q-vec2(0.,v*fr.z),fr.x),at(q+vec2(0.,v*(1.-fr.z)),fr.y),smoothstep(.15,.85,fr.z));float E=max(s.r-.035,0.);E*=E*1.07;if(E<.0004)discard;
  float d=length(p),a=1.-exp(-E*4.2);vec3 c=vec3(1.,.125+.30*s.g*s.g,.004+.075*s.g*s.g*s.g)*E*8.5;o=vec4(glow(c*(1.-air(d,p.z))),a);}`;

/* průměrná barva povrchů z webkamery (lineárně): z výšky je z povrchu vidět hlavně ona, kresbu dodá letecký sken */
const MEAN = { turf: [.166, .105, .037], soil: [.272, .189, .086], pebbles: [.202, .164, .116], litter: [.114, .058, .017], moss: [.071, .063, .019], green: [.173, .155, .046], reddirt: [.188, .087, .038], desert: [.362, .179, .072], tundra: [.045, .036, .014], sand: [.423, .295, .152], snow: [.261, .261, .262], clay: [.345, .215, .118] };
const FROST = [.44, .475, .535];          // sníh; shodná hodnota jako FIRN v js/land.js
const SKIN = { logs2: 'planks', straw: 'grass', dark: '', flesh: '', coal: 'bark', ware: 'clay', buff: 'cliff', tent: 'hide' }, MODE = { dark: 1, flesh: 2, tent: 3, straw: 4, buff: 5, bark: 6, snow: 7, ware: 8, coal: 9, stones: 10 }, DULL = { tent: [1.27, 1.08, .86], clay: [1.12, .97, 1.06], soil: [.80, .76, .84], reddirt: [.86, .82, 1.1], cliff: [.73, .67, .74], mat: [.92, .79, .70], straw: [.52, .57, .98], slab: [.72, .69, .66], logs2: [.66, .60, .74], bark: [.76, .72, .74] };          // DULL = o kolik jsou povrchy ve webkameře tmavší než jejich obrázek

export async function village(gl, { signal, air, sun, fill, small, lean }) {
  const json = (f) => fetch(f + '?v=' + V, { signal }).then((r) => { if (!r.ok) throw Error(f + ' ' + r.status); return r.json(); }), [scenes, book, places, burn] = await Promise.all([json('data/scenes.json'), json('media/camera/plants.json'), json('data/fly/sites.json'), json('media/camera/flame.json'), prints()]);
  const taps = small ? 5 : 8, A = fill(air), P = { land: program(gl, LAND_V(A), fill(LAND_F(air, small))), paint: [0, 1].map((k) => [program(gl, LAND_V(A, true), fill(PAINT_F(air, false, k))), program(gl, PAINT_V, fill(PAINT_F(air, true, k)))]), home: program(gl, HOME_V(A), fill(HOME_F(air, taps))), rock: program(gl, ROCK_V(A), fill(ROCK_F(air))), homeS: program(gl, HOME_V(A), BLACK), rockS: program(gl, ROCK_V(A), BLACK), hill: program(gl, HILL_V, BLACK), plume: program(gl, PLUME_V, PLUME_F), flame: program(gl, FLAME_V(A, burn), fill(FLAME_F(air, burn))) };
  const beds = garden(gl, { small, lean, air, fill, seat: PLACE, sward: SWARD, shade: 'precision highp sampler2DShadow;' + SHADE }), trees = createGrove(gl, { small, lean, air, fill, place: PLACE, shade: SHADE }), aniso = gl.getExtension('EXT_texture_filter_anisotropic'), bare = gl.createVertexArray(), sites = Object.entries(places).map(([id, s]) => ({ id, s, u: mx(s.p[0]), v: my(s.p[1]), metre: CIRC * cos(s.p[1] * PI / 180) }));
  const site = new Float32Array(4), spin = new Float32Array(2), skyAt = new Float32Array(3), beat = () => new Promise((r) => { requestAnimationFrame(r); });
  const tex = (unit, target = gl.TEXTURE_2D) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); return t; }, flat = (target, a, b, wrap = gl.CLAMP_TO_EDGE) => { gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, a); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, b); gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap); };
  const raw = () => { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); };
  /* letecké skeny okolí osad: osm čtverců z jednoho obrázku */
  const glade = tex(13, gl.TEXTURE_2D_ARRAY); {
    const n = small ? 512 : 1024, im = await fetch(`media/fly/glade${small ? '-m' : ''}.webp?v=${V}`, { signal }).then((r) => { if (!r.ok) throw Error('glade'); return r.blob(); }).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' })), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true });
    gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D_ARRAY, glade); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(n) + 1, gl.RGBA8, n, n, 8); raw(); for (let i = 0; i < 8; i++) { g.drawImage(im, (i & 1) * n, (i >> 1) * n, n, n, 0, 0, n, n); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, n, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); } im.close(); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, small ? 2 : 6); c.width = 0;
  }
  /* stínové mapy: blízká s domy a rostlinami osady, široká i s lesem a hřebeny */
  const shadowMap = (unit, n, f) => { const t = tex(unit); gl.texStorage2D(gl.TEXTURE_2D, 1, f, n, n); flat(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, b, n }; };
  const nearS = shadowMap(14, small ? 2048 : 4096, gl.DEPTH_COMPONENT16), wideS = shadowMap(15, small ? 2048 : 4096, gl.DEPTH_COMPONENT24);

  /* ---------- výpočet osady mimo hlavní program ---------- */
  let hand = null, count = 0; const asked = new Map(), work = (job, move) => new Promise((done, fail) => {
    const own = () => Promise.all([import('nl/hamlet'), import('nl/layout'), import('nl/homes')]).then(([h, a, b]) => done(h.build(job, { ...a, ...b })), fail), id = ++count;
    try { if (!hand) { hand = new Worker(new URL('js/hamlet.js?v=' + V, document.baseURI), { type: 'module' }); hand.onmessage = ({ data }) => { const j = asked.get(data.id); asked.delete(data.id); if (j) data.bad ? j[1](Error(data.bad)) : j[0](data.o); }; hand.onerror = () => { hand.dead = true; for (const j of asked.values()) j[2](); asked.clear(); }; } if (hand.dead) return own(); asked.set(id, [done, fail, own]); hand.postMessage({ id, ...job }, move); } catch { own(); }
  });
  const picture = async (url, w, h) => { const b = await fetch(url, { signal }).then((r) => { if (!r.ok) throw Error(url + ' ' + r.status); return r.blob(); }); return createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...(w ? { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' } : {}) }); };
  /* skutečné výšky kolem osady: dílky úrovně 14 v okruhu 1,6 km */
  async function heights(s, stop) { const z = 14, n = 2 ** z, r = 1650 / s.metre, x = floor((s.u - r) * n), y = floor((s.v - r) * n), k = max(floor((s.u + r) * n) - x, floor((s.v + r) * n) - y) + 1, jobs = []; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) jobs.push(shade({ fly: 1, z, x: x + i, y: y + j, dem: `${FAR}${z}/${x + i}/${y + j}.png`, water: [] }, stop)); const h = (await Promise.all(jobs)).map((q) => { if (q.no || !q.h) throw Error('výšky'); return q.h; }); return { n: k, z, x, y, u: s.u, v: s.v, metre: s.metre, h }; }

  let cur = null, clock = 0, rest = {};
  async function open(s) {
    const stop = new AbortController(), me = cur = { ...s, stop, ready: 0, trash: [], beds: [], skins: [] }; signal.addEventListener('abort', () => stop.abort()); const gone = () => { if (stop.signal.aborted) throw Error('pryč'); };
    const d = compose(scenes, s.id, 'day'), dir = (f) => path(f, true), side = small ? 1024 : 1536;
    const map = await picture(`data/fly/site/${s.id}.webp?v=${V}`).then((im) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close(); return g.getImageData(0, 0, 256, 256).data; }), [dem, bin] = await Promise.all([heights(s, stop.signal), fetch(dir('rocks.bin'), { signal }).then((r) => r.arrayBuffer())]); gone();
    const o = await work({ d, lite: small, book, site: s.s, lake: map, dem, bin, turf: small ? 15000 : 42000, span: SPAN }, [...new Set(dem.h.map((h) => h.buffer))]); gone();
    /* les opodál: kde začínají světliny (nepravidelnost od–do, víc na svazích, nejmíň) a kolikrát je hustší než v zahradě kolem kamery; jen stromy, keře zůstávají */
    const wild = me.wild = { woods: [.24, .42, .10, .08, 2.2], boreal: [.26, .44, .10, .08, 2.4], rain: [.16, .34, .12, .20, 2], pines: [.33, .49, .16, .05, 2.4], south: [.28, .46, .08, .06, 2], oaks: [.40, .56, .08, .08, 1.3], swamp: [.28, .46, 0, .10, 1.6], maize: [.30, .48, .08, .08, 1.8] }[d.land] ?? [.40, .60, .05, .15, 1]; for (const w of o.woods) if (w.b[1] >= 95 && w.h * w.s[1] > 4.5) w.n *= w.real ? 1 : wild[4];
    me.crown = max(0, ...o.woods.filter((w) => w.n > 2e-5).map((w) => w.h * w.s[1])); me.o = o; me.d = d; const buffer = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); me.trash.push(() => gl.deleteBuffer(b)); return b; }, vao = () => { const v = gl.createVertexArray(); gl.bindVertexArray(v); me.trash.push(() => gl.deleteVertexArray(v)); return v; }, attr = (i, n, t, norm, stride, off, div) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, stride, off); if (div) gl.vertexAttribDivisor(i, div); }, own = (t) => { me.trash.push(() => gl.deleteTexture(t)); return t; };
    raw(); me.relief = own(tex(11)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 512, 512, 0, gl.RGBA, gl.HALF_FLOAT, o.relief); flat(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR);
    if (o.shore) { me.shore = own(tex(12)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 1024, 1024, 0, gl.RGBA, gl.HALF_FLOAT, o.shore); flat(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR); }
    me.marks = own(tex(16)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, o.marks); gl.generateMipmap(gl.TEXTURE_2D); flat(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
    await beat(); gone();
    me.land = vao(); buffer(o.land); attr(0, 3, gl.FLOAT, false, 16, 0); attr(1, 4, gl.BYTE, true, 16, 12); buffer(o.landI, gl.ELEMENT_ARRAY_BUFFER); me.landN = o.landI.length;
    me.home = vao(); buffer(o.home); attr(0, 3, gl.FLOAT, false, 32, 0); attr(1, 3, gl.BYTE, true, 32, 12); attr(2, 2, gl.FLOAT, false, 32, 16); attr(3, 4, gl.UNSIGNED_BYTE, true, 32, 24); attr(4, 2, gl.SHORT, true, 32, 28); buffer(o.homeI, gl.ELEMENT_ARRAY_BUFFER);
    me.rocks = []; (o.lumps ?? []).forEach((l, k) => { const n = o.rocks[k].length / 10; if (!n) return; const at = buffer(o.rocks[k]), L = l.map(([p, i]) => { const v = vao(); buffer(p); attr(0, 3, gl.FLOAT, false, 32, 0); attr(1, 3, gl.FLOAT, false, 32, 12); attr(2, 2, gl.FLOAT, false, 32, 24); gl.bindBuffer(gl.ARRAY_BUFFER, at); attr(3, 3, gl.FLOAT, false, 40, 0, 1); attr(4, 3, gl.FLOAT, false, 40, 12, 1); attr(5, 4, gl.FLOAT, false, 40, 24, 1); buffer(i, gl.ELEMENT_ARRAY_BUFFER); return { v, n: i.length }; }); me.rocks.push({ L, n }); });
    (o.lumps ?? []).forEach((l, k) => { const f = o.stray?.[k]; if (!f?.length) return; const at = buffer(f), [p, i] = l[1], v = vao(); buffer(p); attr(0, 3, gl.FLOAT, false, 32, 0); attr(1, 3, gl.FLOAT, false, 32, 12); attr(2, 2, gl.FLOAT, false, 32, 24); gl.bindBuffer(gl.ARRAY_BUFFER, at); attr(3, 3, gl.FLOAT, false, 40, 0, 1); attr(4, 3, gl.FLOAT, false, 40, 12, 1); attr(5, 4, gl.FLOAT, false, 40, 24, 1); buffer(i, gl.ELEMENT_ARRAY_BUFFER); me.rocks.push({ L: [{ v, n: i.length }, { v, n: i.length }], n: f.length / 10 }); });          // balvany dál od osady, vždy hrubší síť
    gl.bindVertexArray(null);
    await beat(); gone();
    /* povrchy domů: menší verze z webkamery, z výšky stačí */
    const names = [...new Set([...o.skins.map(([k]) => SKIN[k] ?? k), ...(me.rocks.length ? ['rocks'] : [])])].filter(Boolean), pics = {}; await Promise.all(names.map(async (n) => {
      const wide = n === 'hide', im = await picture(dir(n + '.webp'), min(side, 1024) * (wide ? 2 : 1), min(side, 1024)).catch(() => picture(dir(n + '.webp'))); if (stop.signal.aborted) return im.close(); await beat(); raw(); const t = own(tex(17)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, im); im.close(); gl.generateMipmap(gl.TEXTURE_2D); flat(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, small ? 4 : 8); pics[n] = t;
    })); gone(); me.pics = pics; me.skins = o.skins.map(([k, from, n]) => ({ t: pics[SKIN[k] ?? k] ?? null, mode: MODE[k] ?? 0, dull: DULL[k] ?? [1, 1, 1], from, n }));
    /* rostliny */
    const crisp = !small && !lean, looks = new Map(); await Promise.all(o.greens.map(async ([k, list]) => { const look = await photos(gl, k, crisp, stop.signal).catch((e) => { if (!stop.signal.aborted) console.warn(e); return null; }); if (!look) return; looks.set(k, look); me.trash.push(() => { gl.deleteTexture(look.T); gl.deleteTexture(look.L); }); if (stop.signal.aborted) return; me.beds.push(beds.plant(k, list, look)); })); gone(); await trees.sow(me, looks, stop.signal).catch((e) => { if (!stop.signal.aborted) console.warn(e); }); gone(); me.trash.push(() => beds.clear(me.beds));
    me.beds.sort((a, b) => b.tall - a.tall); style(me); spin[0] = cos(s.s.a); spin[1] = sin(s.s.a); await beat(); gone(); shadows(me); await beat(); gone(); await paint(me, gone); me.born = clock; me.ready = 1;
    if (o.fires.length) picture(dir('flame.webp'), small ? 640 : 1280, small ? 800 : 1600).then((im) => { if (stop.signal.aborted || gl.isContextLost()) return im.close(); raw(); const t = own(tex(17)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, im); im.close(); gl.generateMipmap(gl.TEXTURE_2D); flat(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3); me.flame = t; }).catch(() => {});
  }
  /* barvy země z předpisu krajiny */
  function style(me) {
    const mix1 = (a, b, t) => a + (b - a) * t, { d, o } = me, G = d.ground, mul = (a, b, k = 1) => a.map((v, i) => v * (b?.[i] ?? 1) * k), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), W = d.water, snowy = G.a === 'snow';
    const L = o.lawn, wild = { turf: 0, green: 0, moss: 1, litter: 1, tundra: 2, desert: 3, reddirt: 3, snow: 0 }[G.a] ?? 0, dim = [.72, .85, .72, .46][wild], red = G.a === 'reddirt', soil = (g, f) => (snowy ? FROST : mul(mix(mul(mul(MEAN[G.a], G.ta), g, .97), mul(f, null, .73), .5), red ? [.78, .70, .84] : null, dim));          // jas podle webkamery: ta má na zemi méně světla než pohled seshora
    const lum = (c) => .3 * c[0] + .6 * c[1] + .1 * c[2], cov = min(1, .75 + .6 * L.even) * min(1, 1.15 * (snowy ? 0 : L.n)), mean = mix(mix(soil(G.g1, G.f1), soil(G.g2, G.f2), .5), mix(mul(L.dry, null, .27), mul(L.lush, null, .30), min(1, L.green + .3)), cov); me.hue = mean.map((v) => v / lum(mean)); me.lum = lum(mean);
    me.style = { sA: soil(G.g1, G.f1), sB: soil(G.g2, G.f2), sW: mul(mul(MEAN[G.b], G.tb, .92 * mix1(dim, 1, .4)), red ? [.88, 1, 1.5] : null), sC: mul(MEAN[G.c], G.tc, (G.c === 'pebbles' ? .78 : .95) * mix1(dim, 1, .4)), sF: mix(mul(MEAN.litter, null, .8), MEAN.moss, .5), gD: mul(L.dry, null, .27), gL: mul(L.lush, null, .30), gP: [...(G.strand ?? [.6, 3.4]), W?.k === 'river' ? 1.9 : 4.2, 0], gQ: [L.from, L.even, snowy ? 0 : L.n, L.green], gR: [wild === 3 ? 1 : wild === 2 ? 2 : 0, wild === 3 ? 3 : wild === 2 ? 2 : 1, snowy ? 1 : 0, G.c === 'pebbles' ? 7 : 5], body: [...(W?.body ?? [.028, .05, .045]), W?.k === 'sea' ? .8 : W?.k === 'lake' ? 1.15 : 1], gW: me.wild.slice(0, 4), gT: canopy(o.woods), swell: W?.k === 'sea' ? W.rough ?? .5 : W?.k === 'lake' ? (W.rough ?? .2) * .35 : 0, hue: d.rocks?.tint ?? [1.18, 1.12, 1.02], snowy: d.rocks?.snow ?? 0 };
  }
  /* jaký podíl země zakryjí koruny: v lese a v pásu u vody */
  const canopy = (list) => { const s = [0, 0, 0, 0]; for (const w of list) if (!w.real) { const b = book[w.p], r = (b[1] - b[0]) * .32 * (w.s[0] + w.s[1]) / 2, a = w.n * PI * r * r; if (w.b[1] < 95) { s[1] += a; s[2] = max(s[2], w.b[1]); } else s[0] += a; } return [min(.95, s[0] * 1.2), min(.8, s[1]), s[2] || 1, 0]; };
  /* pohled od slunce: pravoúhlý, jednou při příletu */
  const sv = sun.map((v) => -v), sr = [sv[1], -sv[0], 0].map((v) => v / hypot(sv[0], sv[1])), su = [sr[1] * sv[2] - sr[2] * sv[1], sr[2] * sv[0] - sr[0] * sv[2], sr[0] * sv[1] - sr[1] * sv[0]];
  function lens(R, lo, hi) { const y = [], z = []; for (const e of [-1, 1]) for (const h of [lo, hi]) { y.push(e * R * abs(sun[2]) + h * su[2]); z.push(e * R * hypot(sun[0], sun[1]) + h * sv[2]); } const [y0, y1, z0, z1] = [min(...y), max(...y), min(...z), max(...z)], k = [1 / R, 2 / (y1 - y0), 2 / (z1 - z0)], o = [0, -(y0 + y1) / (y1 - y0), -(z0 + z1) / (z1 - z0)], M = new Float32Array(16), T = new Float32Array(16); [sr, su, sv].forEach((a, j) => { for (let i = 0; i < 3; i++) { M[i * 4 + j] = a[i] * k[j]; T[i * 4 + j] = M[i * 4 + j] / 2; } M[12 + j] = o[j]; T[12 + j] = o[j] / 2 + .5; }); M[15] = T[15] = 1; return { M, T }; }
  function shadows(me) {
    const a = lens(NEAR, min(-7, me.o.near[0] - 3), max(34, me.o.near[1] + 12)), b = lens(WIDE, me.o.span[0] - 4, me.o.span[1] + 30); me.mN = a.T; me.mW = b.T; const keep = [...site], seat = (u, M) => { place(u); if (u.site) gl.uniform4f(u.site, 0, 0, 0, HOLE); gl.uniformMatrix4fv(u.VP, false, M); };
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL);
    for (const [map, M, wide] of [[nearS, a.M, 0], [wideS, b.M, 1]]) {
      units(); for (const i of [14, 15]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, lit); } gl.bindFramebuffer(gl.FRAMEBUFFER, map.b); gl.viewport(0, 0, map.n, map.n); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.polygonOffset(1.5, 2);
      gl.useProgram(P.homeS.p); seat(P.homeS.u, M); gl.bindVertexArray(me.home); gl.drawElements(gl.TRIANGLES, me.o.homeI.length, gl.UNSIGNED_INT, 0);
      gl.useProgram(P.rockS.p); seat(P.rockS.u, M); gl.uniform1f(P.rockS.u.least, 0); for (const { L, n } of me.rocks) { gl.bindVertexArray(L[1].v); gl.drawElementsInstanced(gl.TRIANGLES, L[1].n, gl.UNSIGNED_SHORT, 0, n); }
      gl.polygonOffset(3, 4); gl.useProgram(P.hill.p); seat(P.hill.u, M); gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLES, 0, 160 * 160 * 6); gl.polygonOffset(1.5, 2);
      beds.draw(me.beds, (u) => seat(u, M), { aim: sv, focal: map.n / 2 / (wide ? WIDE : NEAR) }); if (wide) trees.cast(me, (u) => seat(u, M), sv, map.n / 2 / WIDE);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); site.set(keep);
  }
  /* jemnější čtení potřebuje jen plátno se stíny, zbytek je plynulý */
  /* zem se namaluje po pruzích, aby let ani při příletu neškubl: barvy a stíny ve velkém plátnu, druhy povrchů v polovičním */
  async function paint(me, gone) {
    const n = small ? 2048 : 3072, m = small ? 1024 : 2048, sheets = [0, 1].map((wide) => [0, 1].flatMap((kinds) => { const size = (wide ? m : n) >> (kinds && !wide ? 1 : 0); return (kinds ? [2] : [0, 1]).map((i) => { const t = tex(18 + i + wide * 3); me.trash.push(() => gl.deleteTexture(t)); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(size)) + 1, gl.RGBA8, size, size); flat(gl.TEXTURE_2D, i === 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR_MIPMAP_NEAREST, gl.LINEAR); if (aniso && i === 1) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, small ? 2 : 6); return { t, size }; }); }));
    for (const wide of [1, 0]) for (const kinds of [0, 1]) {
      const own = kinds ? sheets[wide].slice(2) : sheets[wide].slice(0, 2), { p, u } = P.paint[kinds][wide], size = own[0].size, b = gl.createFramebuffer(), parts = max(1, size * size * (kinds ? .4 : 1) >> 19), list = own.map((_, i) => gl.COLOR_ATTACHMENT0 + i);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b); own.forEach(({ t }, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, list[i], gl.TEXTURE_2D, t, 0)); gl.drawBuffers(list); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      try { for (let i = 0; i < parts; i++) {
        units(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.viewport(0, 0, size, size); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, floor(size * i / parts), size, floor(size * (i + 1) / parts) - floor(size * i / parts));
        gl.useProgram(p); place(u); gl.uniform1i(u.grain, 3); gl.uniform3fv(u.sunD, sun); gl.bindVertexArray(wide ? bare : me.land); if (wide) gl.drawArrays(gl.TRIANGLES, 0, 3); else gl.drawElements(gl.TRIANGLES, me.landN, gl.UNSIGNED_INT, 0);
        gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); await beat(); gone();
      } } finally { gl.deleteFramebuffer(b); }
      for (const { t } of own) { gl.activeTexture(gl.TEXTURE18); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); } await beat(); gone();
    }
    me.paint = sheets.flat().map(({ t }) => t);
  }
  function close() { if (!cur) return; cur.stop.abort(); for (const f of cur.trash) f(); cur = null; site[3] = 0; }
  /* vše, co výpočty osady potřebují; nastaví se jen to, co daný program používá */
  const none = tex(12); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 0, 0])); flat(gl.TEXTURE_2D, gl.NEAREST, gl.NEAREST);
  const lit = tex(14); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, 1, 1); flat(gl.TEXTURE_2D, gl.NEAREST, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);          // náhradní mapa, než se skutečná spočítá
  let common = null; function units() { common?.(); const put = (i, t, k = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(k, t); }; put(11, cur.relief); put(12, cur.shore ?? none); put(13, glade, gl.TEXTURE_2D_ARRAY); put(14, nearS.t); put(15, wideS.t); put(16, cur.marks); if (cur.paint) cur.paint.forEach((t, i) => put(18 + i, t)); }
  function place(u) {
    const s = cur.style, i = (n, v) => u[n] && gl.uniform1i(u[n], v), f = (n, v) => u[n] && gl.uniform1f(u[n], v), v3 = (n, v) => u[n] && gl.uniform3fv(u[n], v), v4 = (n, v) => u[n] && gl.uniform4fv(u[n], v); v4('site', site); if (u.spin) gl.uniform2fv(u.spin, spin); v3('skyAt', skyAt); i('relief', 11); i('shoreT', 12); i('G', 13); i('S', 6); i('waves', 7); i('sunN', 14); i('sunW', 15); i('marks', 16); i('skin', 17); ['pA', 'pB', 'pC', 'wA', 'wB', 'wC'].forEach((n, k) => i(n, 18 + k)); f('watery', cur.shore ? 1 : 0);
    if (u.mN && cur.mN) gl.uniformMatrix4fv(u.mN, false, cur.mN); if (u.mW && cur.mW) gl.uniformMatrix4fv(u.mW, false, cur.mW); for (const k of ['sA', 'sB', 'sW', 'sC', 'sF', 'gD', 'gL', 'hue']) v3(k, s[k]); for (const k of ['gP', 'gQ', 'gR', 'gW', 'gT', 'body']) v4(k, s[k]); f('swell', s.swell); f('snowy', s.snowy);
  }

  /* les v širokém okolí je stejný jako u osady a do 9 km plynule přejde v to, co tam roste podle kraje: podíl listnáčů a borovic, mezi listnáči dubů a javorů (mix), podíl stromů s podzimním listím a jejich tři barvy
     pro břízy a osiky, javory a duby (js/woods.js) a jejich průměr pro vzdálené koruny (js/land.js). Počítá se z předpisu krajiny, takže je hotový dřív, než se k osadě doletí */
  const autumn = { of: null, first: true, k: 0, x: 0, y: 0, dyes: new Float32Array(36), mean: [1, 1, 1, 0], mix: [-1, -1, .66, .86] };
  function hues(id) {
    const d = compose(scenes, id, 'day'), trees = d.plants.map((k) => { const h = (book[k.p]?.[3] ?? 0) * (k.s?.[1] ?? 1), y = d.dyes?.[k.p]; return { p: k.p, h, n: k.n * h * h, part: (y?.part ?? 0) * (d.fall ?? 1), c: y?.c, wide: k.r && k.r[1] > 60 && (k.b?.[1] ?? 999) > 95 ? 1 / (k.r[1] ** 2 - k.r[0] ** 2) : 0 }; }).filter((k) => k.h > 1.3);
    const sum = (re, f) => trees.reduce((v, k) => v + (re.test(k.p) ? k.n * f(k) : 0), 0), one = () => 1, wide = (k) => k.wide, LEAFY = /^(aspen|birch|maple|small|cotton|willow|oak|isl|sabal|palm)/, whole = sum(LEAFY, one), dyes = new Float32Array(36), mean = [0, 0, 0, 0];
    /* druh, který u osady skoro neroste, dostane barvy těch ostatních */
    const KIND = [/^(aspen|birch)/, /^(maple|small|cotton|willow)/, /^(oak|isl|sabal|palm)/], much = whole ? KIND.map((re) => sum(re, one) / whole) : [.14, .2, .66];
    KIND.forEach((re, i) => {
      const w = much[i], from = w > .12 ? re : LEAFY, c = trees.filter((k) => from.test(k.p) && k.part > .02).sort((a, b) => b.n * b.part - a.n * a.part)[0]?.c ?? [[1, 1, 1]], part = whole ? sum(from, (k) => k.part) / sum(from, one) : 0;
      for (let j = 0; j < 3; j++) { const e = c[j % c.length], y = .3 * e[0] + .6 * e[1] + .1 * e[2]; dyes.set([...e, part], (i * 3 + j) * 4); e.forEach((v, a) => { mean[a] += v / y * part * w / 3; }); mean[3] += part * w / 3; }
    });
    const leaf = sum(LEAFY, wide), pine = sum(/^pine/, wide), firs = sum(/^fir/, wide), all = leaf + pine + firs; return { dyes, mean: mean[3] > .01 ? [...mean.slice(0, 3).map((v) => v / mean[3]), mean[3]] : [1, 1, 1, 0], mix: [all ? leaf / all : -1, all && pine + firs ? pine / (pine + firs) : -1, much[2], much[2] + much[1]] };
  }
  function season(v, dt, s, d) {
    const a = autumn, from = d < 14000 ? s : null; if (a.of !== from) { a.k = a.of ? max(0, a.k - dt / 2) : 0; if (a.k <= 0) { a.of = from; if (from) { Object.assign(a, hues(from.id)); a.k = +a.first; } } } else if (from) a.k = min(1, a.k + dt / 2); a.first = false; if (a.of) { a.x = (a.of.u - v.u) * v.metre; a.y = (v.v - a.of.v) * v.metre; }
  }
  return {
     autumn(u) { const a = autumn; if (u.turn_) gl.uniform3f(u.turn_, a.x, a.y, a.k); if (u['dyes[0]']) gl.uniform4fv(u['dyes[0]'], a.dyes); if (u.fall) gl.uniform4f(u.fall, a.mean[0], a.mean[1], a.mean[2], a.mean[3] * a.k); if (u.mix_) gl.uniform4fv(u.mix_, a.mix); },
     site, place, units, glade, atlas: { scenes, book, sites }, set common(f) { common = f; }, get on() { return !!cur?.ready; }, get busy() { return !!cur && !cur.ready && !cur.failed; }, get now() { return cur; }, get crown() { return cur?.ready ? cur.crown * max(0, min(1, (2200 - hypot(site[0], site[1])) / 700)) : 0; }, lake(u) { if (u.lake_) { gl.uniform4f(u.lake_, site[0], site[1], cur?.s?.z ?? 0, cur?.ready && cur.shore ? 1 : 0); gl.uniform1i(u.shoreT, 12); } }, tone(u) { if (!u.town) return; const k = cur?.ready ? min(1, (clock - cur.born) / 1.5) : 0; gl.uniform4f(u.town, site[0], site[1], cur?.style?.gR[2] ? -k : k, cur?.lum ?? 0); gl.uniform3fv(u.hue_, cur?.hue ?? [1, 1, 1]); }, get count() { return trees.count; },
    /* výška země v okolí osady (metry nad mořem), jinak nic */
    height(u, v) { if (!cur?.o) return null; const e = (u - cur.u) * cur.metre, n = (cur.v - v) * cur.metre; if (abs(e) > 1300 || abs(n) > 1300) return null; const x = (e + 1536) / 6 - .5, y = (1536 - n) / 6 - .5, a = floor(x), b = floor(y), s = x - a, t = y - b, H = cur.o.tall, i = b * 512 + a; return (H[i] * (1 - s) + H[i + 1] * s) * (1 - t) + (H[i + 512] * (1 - s) + H[i + 513] * s) * t + cur.s.z; },
    update(v, dt) {
      clock += dt; let best = 1e9, next = null; for (const s of sites) { const d = hypot(s.u - v.u, s.v - v.v) * v.metre; if (d < best) { best = d; next = s; } }
      if (cur && (best > 9000 || cur.id !== next.id && best < 5000)) close(); if (!cur && best < 6500 && v.agl < 4500 && clock > (rest[next.id] ?? 0)) { const id = next.id; open(next).catch((e) => { if (cur?.id === id && !cur.stop.signal.aborted) { console.warn(e); rest[id] = clock + 20; close(); } }); }
      season(v, dt, next, best); if (!cur?.ready) { site[3] = 0; return; } const { s, u, metre } = cur; site[0] = (u - v.u) * v.metre; site[1] = (v.v - cur.v) * v.metre; site[2] = s.z - v.z; site[3] = HOLE; spin[0] = cos(s.a); spin[1] = sin(s.a); const k = 2048; skyAt[0] = (u * k % 2) * .5; skyAt[1] = (cur.v * k % 2) * .5; skyAt[2] = k * .5 / metre;
    },
    draw(day, focal, planes) {
      if (!cur?.ready) return; const range = hypot(site[0], site[1], site[2]); units(); const go = (q) => { gl.useProgram(q.p); day(q.u); place(q.u); return q.u; }; gl.disable(gl.CULL_FACE);
      let u = go(P.home); gl.bindVertexArray(cur.home); gl.uniform1f(u.fired, 1); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); for (const q of cur.skins) { gl.uniform1i(u.mode, q.mode); gl.uniform3fv(u.dull, q.dull); if (q.t) { gl.activeTexture(gl.TEXTURE17); gl.bindTexture(gl.TEXTURE_2D, q.t); } gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, q.from * 4); } gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      if (cur.rocks.length && range < 1400) { u = go(P.rock); gl.uniform1f(u.focal, focal); gl.uniform1f(u.least, 1.2); gl.activeTexture(gl.TEXTURE17); gl.bindTexture(gl.TEXTURE_2D, cur.pics.rocks); const l = range > (small ? 120 : 220) ? 1 : 0; for (const { L, n } of cur.rocks) { gl.bindVertexArray(L[l].v); gl.drawElementsInstanced(gl.TRIANGLES, L[l].n, gl.UNSIGNED_SHORT, 0, n); } }
      const set = (q) => { day(q); place(q); }; if (range < 2600) { beds.draw(cur.beds, set, { focal }); beds.meadow(cur.beds, set, { focal, planes, site, h: cur.o.lawn }); } trees.draw(cur, set, { focal, planes, site });
      go(P.land); gl.bindVertexArray(cur.land); gl.drawElements(gl.TRIANGLES, cur.landN, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null);
    },
    falls(day, focal) { if (!cur?.ready || !cur.grove) return; units(); trees.fall(cur, (q) => { day(q); place(q); }, focal); },
    smoke(day) {
      const range = cur?.ready ? hypot(site[0], site[1], site[2]) : 1e9; if (range > 900) return; const f = cur.o.fires.slice(0, 8).map((p) => [...p, 1]), l = [...f, ...cur.o.smoke.map(([x, y, z, k]) => [x, y, z, .8 * (k ?? 1)])].slice(0, 8); if (!l.length) return;
      const go = (q, list) => { gl.useProgram(q.p); day(q.u); gl.uniform4fv(q.u['from[0]'], list.flatMap(([x, y, z, k]) => [site[0] + x * spin[0] - z * spin[1], site[1] - x * spin[1] - z * spin[0], site[2] + y + .4, k])); }; gl.bindVertexArray(bare); gl.enable(gl.BLEND); gl.depthMask(false);
      if (cur.flame && f.length && range < 450) { go(P.flame, f); gl.activeTexture(gl.TEXTURE17); gl.bindTexture(gl.TEXTURE_2D, cur.flame); gl.uniform1i(P.flame.u.skin, 17); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.length * 3); }
      go(P.plume, l); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.length * 24); gl.depthMask(true); gl.disable(gl.BLEND);
    },
    dispose() { close(); hand?.terminate(); beds.dispose(); trees.dispose(); for (const q of Object.values(P).flat(2)) gl.deleteProgram(q.p); gl.deleteTexture(glade); gl.deleteTexture(none); gl.deleteTexture(lit); for (const m of [nearS, wideS]) { gl.deleteTexture(m.t); gl.deleteFramebuffer(m.b); } gl.deleteVertexArray(bare); }
  };
}
