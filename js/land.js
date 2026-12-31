/* Krajina pod letícím orlem: skutečné výšky (Terrain Tiles), skutečné barvy ze Sentinelu-2 a porost (data/fly, scripts/build_fly.py), břehy a řeky (data/water).
   Území se dělí na dlaždice, blízko podrobné, daleko hrubší. Každá se jednou „upeče“ na grafické kartě: kraje lesa, skály, sníh, zákryty a stíny vržené sluncem.
   Za letu se k tomu přidávají letecké skeny skutečných povrchů (media/fly/ground.webp) v několika velikostech a zblízka stromy, js/woods.js.
   Všechno je ve skutečném měřítku, hory se nepřevyšují a země se k obzoru zakřivuje. Nic se nekreslí: každá skvrna je z družice nebo ze skenu. */
import { V } from 'nl/core';
import { shade, FAR } from 'nl/base';
import { village, PLACE, SHADE, SOFT, GROUND, RIVER, PAINT, HOLE } from 'nl/village';
import { createWoods } from 'nl/woods';
import { FALLS } from 'nl/grove';
import { createWilds } from 'nl/wilds';

const { sin, cos, tan, atan, sinh, asinh, PI, min, max, floor, hypot, exp, sqrt } = Math, CIRC = 40075016;
export const mx = (lo) => (lo + 180) / 360, my = (la) => (1 - asinh(tan(la * PI / 180)) / PI) / 2, lon = (x) => x * 360 - 180, lat = (y) => atan(sinh(PI * (1 - 2 * y))) * 180 / PI;
const inRow = (r, x) => { if (r) for (let i = 0; i < r.length; i += 2) if (x >= r[i] && x <= r[i + 1]) return true; return false; };

/* ---------- upečení dlaždice ---------- */
const FULL = `#version 300 es
out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,1.,1.);}`;
const BAKE = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision mediump sampler2DArray;
uniform sampler2D H0,H1,H2,H3,C,W;uniform sampler2DArray S;uniform vec3 T1,T2,T3,crop,cl;uniform float px,wet,lvl;uniform vec3 sun;in vec2 uv;layout(location=0) out vec4 o;layout(location=1) out vec4 kinds;
float two(sampler2D s,vec2 p){vec2 q=p*256.-.5,f=fract(q);ivec2 i=ivec2(floor(q)),a=clamp(i,0,255),b=clamp(i+1,0,255);return mix(mix(texelFetch(s,a,0).r,texelFetch(s,ivec2(b.x,a.y),0).r,f.x),mix(texelFetch(s,ivec2(a.x,b.y),0).r,texelFetch(s,b,0).r,f.x),f.y);}
/* za okrajem dlaždice se čte z hrubších rodičů (1–3); jejich výšky bývají z jiného měření, proto se na okraji srovnají, jinak by tam vznikla falešná stěna a stín */
int rank(vec2 q){vec2 a=T1.xy+q*T1.z;if(a==clamp(a,0.,1.))return 1;a=T2.xy+q*T2.z;if(a==clamp(a,0.,1.))return 2;a=T3.xy+q*T3.z;return a==clamp(a,0.,1.)?3:0;}
float lay(int l,vec2 q){return l==1?two(H1,T1.xy+q*T1.z):l==2?two(H2,T2.xy+q*T2.z):two(H3,T3.xy+q*T3.z);}
float land(vec2 q){vec2 e=clamp(q,0.,1.);if(q==e)return two(H0,q);int l=rank(q);return l==0?-1e4:lay(l,q)+(two(H0,e)-lay(l,e))*max(0.,1.-2.*distance(q,e));}
float dot_(ivec2 i){ivec2 c=clamp(i,0,255);float h=texelFetch(H0,c,0).r;if(i==c)return h;vec2 q=(vec2(i)+.5)/256.;int l=rank(q);return l==0?h:h+lay(l,q)-lay(l,(vec2(c)+.5)/256.);}
/* výška a sklon; mezi hladkou a ostrou křivkou, aby hřebeny zůstaly ostré a schody ve výškách nebyly vidět */
vec3 bend(vec2 p){vec2 q=p*256.-.5,f=fract(q);ivec2 i=ivec2(floor(q));float a=f.x,b=f.y;vec4 wx,wy,dx,dy;
  wx=mix(vec4((1.-a)*(1.-a)*(1.-a),3.*a*a*a-6.*a*a+4.,-3.*a*a*a+3.*a*a+3.*a+1.,a*a*a)/6.,vec4(-.5*a+a*a-.5*a*a*a,1.-2.5*a*a+1.5*a*a*a,.5*a+2.*a*a-1.5*a*a*a,-.5*a*a+.5*a*a*a),CRISP);
  wy=mix(vec4((1.-b)*(1.-b)*(1.-b),3.*b*b*b-6.*b*b+4.,-3.*b*b*b+3.*b*b+3.*b+1.,b*b*b)/6.,vec4(-.5*b+b*b-.5*b*b*b,1.-2.5*b*b+1.5*b*b*b,.5*b+2.*b*b-1.5*b*b*b,-.5*b*b+.5*b*b*b),CRISP);
  dx=mix(vec4(-(1.-a)*(1.-a),3.*a*a-4.*a,-3.*a*a+2.*a+1.,a*a)/2.,vec4(-.5+2.*a-1.5*a*a,-5.*a+4.5*a*a,.5+4.*a-4.5*a*a,-a+1.5*a*a),CRISP);
  dy=mix(vec4(-(1.-b)*(1.-b),3.*b*b-4.*b,-3.*b*b+2.*b+1.,b*b)/2.,vec4(-.5+2.*b-1.5*b*b,-5.*b+4.5*b*b,.5+4.*b-4.5*b*b,-b+1.5*b*b),CRISP);vec3 r=vec3(0.);
  for(int j=0;j<4;j++)for(int k=0;k<4;k++){float h=dot_(i+ivec2(k-1,j-1));r+=h*vec3(wx[k]*wy[j],dx[k]*wy[j],wx[k]*dy[j]);}return r;}
/* nepravidelnost z leteckých skenů: skutečné okraje kamení a trávy místo vymyšlených skvrn; kolem nuly */
float bit(float l,vec2 q){return clamp((texture(S,vec3(q,l)).g-.5)*2.6,-1.,1.);}
vec4 big(vec2 q,float k){return texture(C,vec2((8.+q.x*512.+k*528.)/1056.,(8.+q.y*512.)/792.));}
float low(vec2 q,float k){return min(1.,texture(C,vec2((4.+q.x*256.+k*264.)/1056.,(532.+q.y*256.)/792.)).g*2.5);}
void main(){vec2 q=uv,Q=cl.xy+uv*cl.z;vec3 h=bend(q);vec2 g=vec2(h.y,-h.z)/px;float steep=length(g),slope=1.-1./sqrt(1.+dot(g,g));                 // sklon k východu a k severu
  float n1=bit(4.,Q*9.),n2=bit(3.,Q*31.+.3),n3=bit(2.,Q*97.+.7),n=n1*.5+n2*.32+n3*.24;vec2 wob=vec2(bit(3.,Q*23.+.1),bit(4.,Q*21.+.55))*46.+vec2(bit(2.,Q*90.),bit(2.,Q.yx*90.+.4))*20.;          // o kolik metrů se posunou hranice, které družice zná jen po 80–120 m
  vec2 z=clamp(crop.xy+(q+wob/(256.*px))*crop.z,-.015,1.015);float sharp=smoothstep(9.5,12.5,lvl);
  float t=min(1.,big(z,1.).g/.3),w=low(z,0.),sn=low(z,1.),bare=low(z,2.),bush=low(z,3.);
  float alp=smoothstep(.03,.30,sn);t*=1.-smoothstep(.15,.5,sn);          // mezi sněhem les neroste a skála tam má šedou barvu, družicový podklad by jí dal odstín údolí
  float m=mix(t,smoothstep(.30,.70,t+n*.42-slope*.14),sharp),crag=bit(5.,Q*7.+.2)*.6+bit(5.,Q*29.)*.4,snow=mix(sn,smoothstep(.40,.60,sn+n*.22+crag*.34*smoothstep(.10,.30,slope)-max(0.,slope-.16)*1.9),sharp);
  /* jak daleko je břeh: všude stejných asi 110 metrů, jinak mají sousední dlaždice různě širokou mělčinu a na jezeře je rovná hrana */
  float deepw=w;if(wet>.5){vec2 e=q+vec2(n3,bit(2.,Q.yx*97.))*5./(256.*px);w=texture(W,e).a;float o_=lvl-14.;deepw=max(textureLod(W,q,max(0.,5.+o_)).a*.6+textureLod(W,q,max(0.,3.5+o_)).a*.4,low(clamp(crop.xy+q*crop.z,0.,1.),0.));}else w=mix(w,smoothstep(.36,.64,w),sharp);
  vec3 c=big(z,0.).rgb;c=c*c*.5;c=mix(c,vec3(.088,.081,.073)*(1.+.30*crag+.22*n),alp*(1.-.4*smoothstep(.10,.02,slope)));float l=dot(c,vec3(.3,.6,.1));c=max(vec3(.003),mix(vec3(l),c,1.12));c/=1.+.55*l;
  /* družicový bod je směs stromů a mýtin; podle podílu lesa se rozdělí zpátky */
  c*=exp((t-m)*.75);{vec3 pine=vec3(.022,.034,.017);c=mix(c,mix(pine*(.6+l*9.),c,.62),.8*m*step(.02,t))*(1.+.3*m);float v=dot(c,vec3(.3,.6,.1));c=mix(c,mix(vec3(v),c,.66)*vec3(1.13,.955,.80)*.93,m);}          // družice vidí les do smaragdova, z letadla je olivový
  float red=clamp((c.r-c.b)/(c.r+c.b+.01)*1.6-.35,0.,1.),r=clamp(smoothstep(.15,.40,slope+n*.05)+bare*smoothstep(.035,.13,slope+n*.02),0.,1.)*(1.-.85*m);
  float y=dot(c,vec3(.3,.6,.1));c=mix(c,mix(vec3(y),c,.80+.35*red)*mix(1.,.88,smoothstep(.3,.6,slope)),r);                                // holá skála je šedší než tráva kolem
  float dry=clamp(bush*1.1+bare*.8+smoothstep(.12,.3,y)*(1.-m)*.8,0.,1.)*(1.-m)*(1.-r*.8);
  c=mix(c,vec3(.66,.71,.78)*(.94+.12*n),snow);
  /* výšky znají skálu po desítkách metrů; menší hrany, žlábky a římsy jí dodá sken skutečné stěny ve třech velikostech */
  float rocky=max(r*(1.-snow*.75),snow*(.12+.42*smoothstep(.10,.34,slope)))*(1.-m)*smoothstep(10.5,12.,lvl);vec2 rg=vec2(0.);if(rocky>.02){float px_=length(dFdx(Q));for(int i=0;i<3;i++){float f=i==0?5.3:i==1?17.:53.,e=max(.016,px_*f);vec2 u=Q*f+float(i)*.37;rg+=vec2(bit(5.,u+vec2(e,0.))-bit(5.,u-vec2(e,0.)),bit(5.,u-vec2(0.,e))-bit(5.,u+vec2(0.,e)))*(i==0?.62:i==1?.50:.36);}rg*=rocky*(.35+.65*smoothstep(.1,.45,slope));}
  vec3 N=normalize(vec3(-g-rg,1.));float L=max(0.,dot(N,sun));c*=1.+rocky*clamp(dot(rg,vec2(-.5,.35)),-.28,.28);          // i ve stínu dopadá světlo oblohy na hrany nestejně
  L=mix(L,max(L,L*.5+sun.z*.5),m*.9);          // koruny stromů chytí slunce i na odvráceném svahu
  /* zákryt oblohy: jak moc bod leží v údolí nebo pod stěnou */
  float ao=0.;for(int i=0;i<12;i++){float a=float(i)*2.4,d=(1.5+float(i)*1.7)/256.;vec2 u=vec2(cos(a),sin(a))*d;ao+=clamp((land(q+u)-h.x)/(d*256.*px),-.25,1.);}ao=clamp(1.08-ao*.125,.40,1.14);
  /* stín: cesta ke slunci přes skutečné hřebeny */
  float k=sun.z/length(sun.xy),far=1.;vec2 dir=vec2(sun.x,-sun.y)/length(sun.xy)/(256.*px);
  if(L>0.){float off=0.,d0=-1.;int was=0;for(float d=px*1.3;d<26000.;d=d*1.14+px*.45){float ray=h.x+k*d,H;if(ray>6300.)break;vec2 p=q+dir*d,e=clamp(p,0.,1.);if(p==e)H=two(H0,p);else{int l=rank(p);if(l==0)break;if(d0<0.)d0=d;if(l!=was){was=l;off=two(H0,e)-lay(l,e);}H=lay(l,p)+off*max(0.,1.-(d-d0)/(128.*px));}far=min(far,(ray-H)/(d*.016+px*.28)+.5);if(far<0.)break;}}
  far=smoothstep(0.,1.,clamp(far,0.,1.));
  /* voda: na mělčině prosvítá dno, na hloubce tmavne */
  float shore=smoothstep(.02,.6,w);vec3 deep=mix(mix(c*vec3(.42,.50,.42)+vec3(.0,.008,.008),vec3(.020,.042,.036),smoothstep(.42,.70,deepw)),vec3(.008,.023,.030),smoothstep(.62,1.,deepw));c=mix(c*ao,deep,shore);
  o=vec4(sqrt(clamp(c,0.,1.)),mix(.5+.5*L*far,0.,shore));kinds=vec4(m,r,dry,snow)*(1.-shore);}`;

/* ---------- země a obloha ---------- */
export const AIR = `uniform sampler2D dome;uniform vec3 sunD;uniform float turnS;
const float PI=3.14159265;
/* fotografie oblohy; svisle je posunutá tak, aby slunce stálo stejně vysoko jako to, které vrhá stíny */
vec2 at(vec3 d){float a=atan(d.x,d.y)-turnS,e=asin(clamp(d.z,-1.,1.));float k=e/(PI*.5);e=e*(1.+HIGH*exp(-pow(max(0.,e-SUNEL)/.55,2.))*smoothstep(0.,SUNEL,e));return vec2(fract(a/(2.*PI)),.5-min(e,PI*.5)/PI);}
/* fotografie má modrou do fialova; ve skutečnosti je obloha v poledne čistší a u obzoru světlá */
vec3 pure(vec3 c){c=pow(c,vec3(2.2));float l=dot(c,vec3(.3,.6,.1));return mix(vec3(l),c,.80)*mix(vec3(.90,1.30,1.62),vec3(1.40,1.44,1.42),smoothstep(.24,.52,l));}
vec3 sky(vec3 d){return pure(textureLod(dome,at(vec3(d.xy,max(d.z,.004))),0.).rgb);}
vec3 haze(vec3 d){vec3 e=normalize(vec3(d.xy,.045));vec2 q=at(e);vec3 c=pure(textureLod(dome,q,5.5).rgb)*.86;float s=max(0.,dot(normalize(d.xy+1e-5),normalize(sunD.xy)));return mix(c,vec3(.62,.72,.84),.42)*mix(vec3(.92,.98,1.06),vec3(1.24,1.08,.88),s*s*s);}
vec3 film(vec3 c){c*=EXPO;c=max(vec3(0.),c-.004);c=(c*(6.2*c+.5))/(c*(6.2*c+1.7)+.06);return mix(c,c*c*(3.-2.*c),.30);}
`;
/* slunce, stíny mraků a vzduch jsou stejné pro zemi i stromy */
export const DAY = `uniform sampler2D grain;uniform float time,eye,mist,dew;
float cloud(vec2 s){s+=vec2(time*.0006,0.);float n=textureLod(grain,s,0.).b*.62+textureLod(grain,s*3.+.3,0.).b*.38;return 1.-.62*smoothstep(CLOUD,CLOUD+.09,n);}
/* čím dál a níž, tím hustší opar */
float air(float d,float z){float mid=(eye+max(0.,eye+z))*.5;return max(1.-exp(-pow(d/FOG,1.25)*exp(-mid/3800.)-dew*(1.-exp(-pow(d/2100.,1.4)))),mist);}
`;
const GROUND_V = (air, plot) => `#version 300 es
precision highp float;precision highp sampler2D;layout(location=0) in vec3 g;layout(location=1) in vec2 hh;uniform vec3 org;uniform vec4 side;uniform float size,m,skirt;uniform mat4 VP;centroid out vec3 p;centroid out vec2 uv;centroid out vec4 far_;${air}${plot ? `centroid out vec3 n;uniform sampler2D HX;uniform float pit;${PLACE}
float at_(ivec2 i){return texelFetch(HX,clamp(i,0,255),0).r;}` : 'centroid out float rise;'}
/* na hraně s hrubší dlaždicí přejde výška plynule na její, jinak tam zůstane schod */
float hem(float a){return 1.-smoothstep(0.,.16,a);}
void main(){float e=max(max(side.x*hem(g.x),side.y*hem(1.-g.x)),max(side.z*hem(g.y),side.w*hem(1.-g.y))),h=mix(hh.y,hh.x,min(m,1.-e));p=vec3(org.x+g.x*size,org.y-g.y*size,h+org.z-g.z*skirt);
p.z-=dot(p.xy,p.xy)/12742000.;uv=g.xy;
  ${plot ? `ivec2 i=ivec2(g.xy*255.);n=vec3(vec2(at_(i-ivec2(2,0))-at_(i+ivec2(2,0)),at_(i+ivec2(0,2))-at_(i-ivec2(0,2)))*64./size,h);vec2 G=p.xy-site.xy;float K=1.-smoothstep(1250.,1480.,max(abs(G.x),abs(G.y)));if(K>0.){vec4 L=lie(G),C=coast(G);float z=site.z+(C.r<.4?max(L.r,C.a):L.r)-g.z*skirt-dot(p.xy,p.xy)/12742000.;p.z=mix(p.z,z,K)-8.*(1.-smoothstep(pit-14.,pit,length(G)));n=mix(n,vec3(-L.gb,h),K);}` : 'rise=h;'}far_=vec4(haze(normalize(p)),air(length(p),p.z));gl_Position=VP*vec4(p,1.);}`;
/* plot = dlaždice, na které leží osada: povrch, voda a stíny jejího okolí (js/village.js) plynule přecházejí do družicových barev */
const GROUND_F = (a, plot, taps) => `#version 300 es
precision highp float;precision highp sampler2D;precision mediump sampler2DArray;precision highp sampler2DShadow;centroid in vec3 p;centroid in vec2 uv;centroid in vec4 far_;${plot ? 'centroid in vec3 n;' : 'centroid in float rise;uniform sampler2D NX;uniform mediump sampler2DArray G;'}out vec4 o;uniform sampler2D A,B,MA,MB,waves;uniform sampler2DArray S;uniform vec3 up,cl,air_,hue_,turn_;uniform vec4 town,fall;uniform vec2 cs;uniform vec4 mix_;uniform float m,leaf;${a}${plot ? PLACE + SHADE + SOFT(taps) + GROUND.replace('G,S;', 'G;') + RIVER + PAINT : ''}
vec2 Q,DX,DY;float SHIFT,FOOT;
vec3 one(float l,vec2 q,vec2 a,vec2 b){vec3 v=textureGrad(S,vec3(q,l),a,b).rgb;return v*v*4.;}
/* sken se nikde viditelně neopakuje: každé místo si podle pomalé nepravidelnosti vybere jiný jeho výřez */
${FIRN}${SEA}
vec3 cut(float l,vec2 q,vec2 a,vec2 b){float v=SHIFT*9.+l*.7,i=floor(v),f=v-i;vec3 x=one(l,q+sin(vec2(3.,7.)*i),a,b),y=one(l,q+sin(vec2(3.,7.)*(i+1.)),a,b);return mix(x,y,smoothstep(.25,.75,f-.12*(x.g-y.g)));}
/* kolik bodů obrazovky zabere jeden výřez: co by se slilo do průměru, se vůbec nečte */
vec3 scan(float l,float K){float w=1./(FOOT*K);if(w<7.)return vec3(1.);vec3 r=w>26.?cut(l,Q*K,DX*K,DY*K):one(l,Q*K,DX*K,DY*K);return w<12.?mix(vec3(1.),r,(w-7.)/5.):r;}
/* zblízka dodá drobnou kresbu druhá sada skenů, 1,5 cm na bod; barvu má místo dál z družice */
vec3 tiny_(float l,vec2 q,vec2 a,vec2 b){vec3 v=textureGrad(G,vec3(q,l),a,b).rgb;v*=v*4.;v=mix(vec3(dot(v,vec3(.3,.6,.1))),v,.40);return v/(1.+.42*max(0.,v.g-1.));}
vec3 fine_(float l,float K,float k){float v=SHIFT*13.+l*.7,i=floor(v),f=v-i;vec2 q=Q*K,a=DX*K,b=DY*K;vec3 x=tiny_(l,q+sin(vec2(3.,7.)*(f<.5?i:i+1.)),a,b);if(abs(f-.5)<.14)x=mix(x,tiny_(l,q+sin(vec2(3.,7.)*(f<.5?i+1.:i)),a,b),.5-abs(f-.5)*3.571);return mix(vec3(1.),x,k);}
vec3 plain(float l,float K){float w=1./(FOOT*K);if(w<7.)return vec3(1.);vec3 r=one(l,Q*K+l*.31,DX*K,DY*K);return w<12.?mix(vec3(1.),r,(w-7.)/5.):r;}
void main(){${plot ? '' : 'vec3 n=vec3(texture(NX,uv).rg*2.-1.,rise);n.xy/=1.02-abs(n.xy);'}vec4 t=texture(A,uv),k=texture(MA,uv);if(m<1.){t=mix(texture(B,up.xy+uv*up.z),t,m);k=mix(texture(MB,up.xy+uv*up.z),k,m);}
 float own2_=turn_.z*(1.-smoothstep(1500.,9000.,distance(p.xy,turn_.xy))),leaf_=mix_.x<0.?leaf:mix(leaf,mix_.x,own2_);          // kolem osady stejný les jako u ní
 float d=length(p),lit=mix(.42,clamp((t.a-.5)*2.,0.,1.),smoothstep(.45,.5,t.a)),w=1.-smoothstep(.18,.30,t.a);          // průhlednost: 0 = voda, 0,5 až 1 = stín až plné slunce; mezi tím je jen břeh
 vec3 v=p/d,c=t.rgb*t.rgb;Q=cl.xy+uv*cl.z;DX=dFdx(Q);DY=dFdy(Q);FOOT=sqrt(min(dot(DX,DX),dot(DY,DY)))+1e-9;vec2 ZX=vec2(dFdx(n.z),dFdy(n.z));
 ${plot ? `vec2 rel=p.xy-site.xy;float range=length(rel);if(range<${HOLE.toFixed(1)})discard;vec2 at_=wide_(rel),wx=dFdx(rel),wy=dFdy(rel);float F=sqrt(max(1e-8,min(dot(wx,wx),dot(wy,wy)))),lw=log2(F*${((taps < 6 ? 1024 : 2048) / 3072).toFixed(4)});vec4 kind_=textureLod(wC,at_,lw);float near_=range<1500.?kind_.b:0.;` : ''}
 if(w<.99&&d<REACH${plot ? '&&near_<1.' : ''}){SHIFT=textureLod(grain,Q*5.,0.).b;float f=k.r,sn=k.a*(1.-f),s=length(n.xy),wall=smoothstep(.62,1.05,s)*(1.-f*.7)*(1.-sn*.6);
   vec3 r=vec3(0.);float sum=.0001;
   if(f>.05){vec3 a=leaf_<.95?scan(0.,96.):vec3(0.),b=leaf_>.05?scan(1.,130.):vec3(0.),e=mix(a,b,leaf_);e=mix(e,vec3(dot(e,vec3(.3,.6,.1))),.8*smoothstep(.95,1.12,c.r/max(c.g,.001)));f=clamp(f+(e.g-1.)*.22*(1.-abs(2.*f-1.)),0.,1.);r+=f*e*mix(vec3(1.),plain(0.,17.),.35);sum+=f;}
   float left=1.-f;sn*=left/max(.001,1.-k.r);if(sn>.05){r+=sn*(1.-wall)*plain(7.,130.)*mix(vec3(1.),plain(7.,19.),.5);sum+=sn*(1.-wall);}left-=sn;float ro=k.g*left*(1.-wall),dr=k.b*max(0.,left-k.g*left)*(1.-wall),gr=max(0.,left-k.g*left)*(1.-k.b)*(1.-wall);wall*=1.-f;ro=max(0.,ro-.13);dr=max(0.,dr-.13);gr=max(0.,gr-.13);wall=max(0.,wall-.13);          // slabé příměsi se vynechají: ostřejší přechody a méně počítání
   if(ro>0.){r+=ro*scan(4.,140.)*mix(vec3(1.),plain(3.,31.),.7);sum+=ro;}
   if(dr>0.){r+=dr*scan(6.,250.)*mix(vec3(1.),plain(6.,47.),.7)*mix(vec3(1.),plain(4.,9.),.35);sum+=dr;}
   if(gr>0.){r+=gr*scan(2.,150.)*mix(vec3(1.),plain(2.,23.),.5);sum+=gr;}
   if(wall>0.){float e=smoothstep(.42,.58,abs(n.x)/(abs(n.x)+abs(n.y)+.0001));vec3 y=vec3(0.);
     if(e>.01){vec2 q=vec2(Q.y*cs.x,-n.z*cs.y);vec2 a=vec2(DX.y*cs.x,-ZX.x*cs.y),b=vec2(DY.y*cs.x,-ZX.y*cs.y);y+=e*WALL(5.,q,a,b)*mix(vec3(1.),one(5.,q*vec2(.13,.25),a*vec2(.13,.25),b*vec2(.13,.25)),.8);}
     if(e<.99){vec2 q=vec2(Q.x*cs.x,-n.z*cs.y);vec2 a=vec2(DX.x*cs.x,-ZX.x*cs.y),b=vec2(DY.x*cs.x,-ZX.y*cs.y);y+=(1.-e)*WALL(5.,q,a,b)*mix(vec3(1.),one(5.,q*vec2(.13,.25),a*vec2(.13,.25),b*vec2(.13,.25)),.8);}
     r+=wall*y;sum+=wall;}
   r/=sum;{float e=smoothstep(40.,150.,1./(FOOT*900.))*(1.-wall)*(1.-k.a)*.9;if(e>.01){r*=fine_(dr>gr?3.:0.,900.,e);float e2=smoothstep(110.,300.,1./(FOOT*900.))*e*.6;if(e2>.01)r*=fine_(ro>.3?6.:1.,3370.,e2);}}c*=mix(1.,.70,k.r*(1.-smoothstep(700.,2200.,d)));c*=mix(mix(vec3(1.),r,.62),r,smoothstep(0.,.25,lit));}                      // ve stínu je kresba povrchu slabší
 // Směr sklonu ze skutečných výšek. Drobné terénní zlomy se ukáží
 // v bočním světle, bez přidávání hor nebo změny výšky řek.
 if(d<12000.&&w<.99){
   float sideLight=dot(normalize(vec3(n.xy,1.)),sunD)-sunD.z;
   lit=clamp(lit+sideLight*.34*(1.-smoothstep(2300.,12000.,d)),0.,1.);
 }
 // Jemnější modelování skutečných svahů. Barva se opírá o normálu z DEM,
 // takže se zvýrazní sklon terénu a světlo zůstane přirozené i v dálce.
 if(d<12000.&&w<.99){
   vec3 slopeNormal=normalize(vec3(n.xy,1.));
   float slope=clamp(length(n.xy)*.62,0.,1.);
   float slopeLight=clamp(.84+.20*dot(slopeNormal,sunD),.72,1.08);
   c*=mix(vec3(1.),vec3(.94,.955,.92),slope*.24)*slopeLight;
 }
 /* krajina kolem osady přechází do jejích barev pozvolna: družicový snímek je dnešní, vysušený nebo zoraný */
 if(town.z>0.){float e=town.z*(1.-smoothstep(1300.,9000.,length(p.xy-town.xy)))*(1.-w)*(1.-k.a)*(1.-.55*k.r);if(e>0.)c=mix(c,mix(dot(c,vec3(.3,.6,.1)),town.w,.5)*hue_,e*.85);}
 /* podzimní les kolem osady: vzdálené koruny splynou v průměrnou barvu, stejně jich do dálky ubývá (js/woods.js) */
 if(fall.a>0.){float e=fall.a*k.r*leaf_*(1.-w)*own2_;c=mix(c,fall.rgb*dot(c,vec3(.3,.6,.1)),e);}
 /* zimní osada: sníh leží v celém okolí a led na vodě; dál od ní přechází do letního snímku z družice */
 if(town.z<0.){vec2 g=p.xy-town.xy;float e=-town.z*(1.-smoothstep(13000.,30000.,length(g)+(textureLod(grain,g/41000.,0.).r-.5)*26000.))*(1.-.8*k.r);vec2 s=drift(g);lit=mix(lit,clamp((sunD.z-dot(s,sunD.xy))/sqrt(1.+dot(s,s)),0.,1.)*mix(1.,clamp(lit/sunD.z,0.,1.),smoothstep(.5,.62,t.a)),e);w*=1.-e;c=mix(c,FROST*(.88+.24*textureLod(grain,g/2300.,0.).r),e);}
 /* holá zem Jihozápadu má i v dálce teplou barvu; snímek z družice je kvůli prachu ve vzduchu bledší */
 {float e=smoothstep(.03,.13,c.r-c.b)*smoothstep(1.12,1.32,c.r/max(c.g,.001))*(1.-w)*(1.-k.a)*(1.-smoothstep(.04,.30,k.r));c=mix(c,max(vec3(0.),mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.18)*vec3(1.,.90,1.02))*.86,e);}
 float shade_=cloud(air_.xy+uv*air_.z);${plot ? BLEND.replace('FALLS', FALLS(taps < 6).toFixed(1)) : ''}
 vec3 col=c*(SUN*lit*shade_+AMB${plot ? '*open_' : ''});
 if(w>.001)col=mix(col,sea_(c,v,Q,DX,DY,shade_),w);
 ${plot ? 'if(near_>0.&&coast_.r<.4&&dep>0.){float e=smoothstep(350.,1300.,d);vec3 x=e<1.?stream(own_*1.41,dep,coast_.gb,rel,coast_.r,v,d,max(.12,sh_),shade_):vec3(0.);if(e>0.)x=mix(x,sea_(deep_(own_,dep),v,Q,DX,DY,shade_*max(.3,sh_)),e);col=mix(col,x,near_);}' : ''}col=mix(col,far_.rgb,far_.a);o=vec4(film(col),1.);}`;
/* okolí osady do 1,5 km: barvy a louky scény, stíny lesa a hřebenů; kousek po kousku je střídají družicové snímky */
/* hladina jezer, moří a řek; dál od osady i nad vodou v ní (js/village.js), aby z výšky nebylo vidět, kde končí. Q = místo ve čtverci úrovně 11, na kterém na sebe vlnky navazují.
   Vlnky mají čtyři velikosti (vzor dlouhý asi 35, 100, 10 a 450 m). Co je menší než bod obrazovky, rozmaže odraz oblohy a zeslabí ho, jinak jsou na vodě tvrdé modré a bílé skvrny */
export const SEA = `vec3 sea_(vec3 c,vec3 v,vec2 q,vec2 a,vec2 b,float cl_){float gust=mix(.55,1.3,smoothstep(.36,.62,textureLod(grain,q*3.+time*.0004,0.).b));
 vec2 f1=textureGrad(waves,q*430.+time*vec2(.062,.036),a*430.,b*430.).xy-.5,f2=textureGrad(waves,q.yx*150.-time*vec2(.019,.026),a.yx*150.,b.yx*150.).xy-.5,f3=textureGrad(waves,q*1500.+time*vec2(-.09,.13),a*1500.,b*1500.).xy-.5,f4=textureGrad(waves,q*31.+time*vec2(.003,-.002),a*31.,b*31.).xy-.5,r=(f1*.60+f2.yx*.38+f3*.55+f4*.14)*WAVE*gust;
 vec3 un=smoothstep(vec3(-1.),vec3(5.),log2(sqrt(max(dot(a,a),dot(b,b)))*256.*vec3(430.,150.,1500.)+1e-9)),nn=normalize(vec3(r,1.)),f=reflect(v,nn);float s2=.027*gust*gust*dot(un,vec3(.36,.144,.30)),sg=sqrt(s2),n_=.5/(s2+.0007),g=max(0.,dot(f,sunD)),fr=.02+.98*pow(1.-max(0.,dot(-v,nn)),5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
 f.z=abs(f.z)+.01+.8*sg;vec3 e=pure(textureLod(dome,at(normalize(f)),mix(5.6,7.,smoothstep(.02,.14,sg))).rgb);return mix(c*(SUN*(.42+.9*dot(r,sunD.xy))*cl_+AMB*1.3),e,fr)+SUN*cl_*fr*(pow(g,n_)*n_*.030+pow(g,36.)*.22);}
/* barva vody nad dnem v hloubce h metrů, stejná jako u dlaždic krajiny */
vec3 deep_(vec3 bed,float h){return mix(mix(bed*vec3(.42,.50,.42)+vec3(0.,.008,.008),vec3(.020,.042,.036),smoothstep(.3,1.4,h)),vec3(.008,.023,.030),smoothstep(1.4,4.5,h));}
`;
/* sníh kolem zimních osad: hřebínky, které vyrývá vítr, mělké vlny pod nimi a dlouhé závěje. Sklony se čtou z vln napočítaných pro vodu, protažených po větru */
export const FIRN = `vec2 drift(vec2 p){vec2 q=vec2(p.x*.94+p.y*.34,p.y*.94-p.x*.34);q.y+=14.*textureLod(grain,q/230.,0.).r;
 vec2 a=texture(waves,q/vec2(88.,21.)).xy-.5,b=texture(waves,q/vec2(27.,6.7)+.37).xy-.5,c=texture(waves,q/vec2(430.,160.)+.61).xy-.5,s=vec2(a.x*.22+b.x*.16+c.x*.3,a.y*1.05+b.y*.62+c.y*.75);return vec2(s.x*.94-s.y*.34,s.x*.34+s.y*.94);}
const vec3 FROST=vec3(.44,.475,.535);
`;
/* mapa břehů a výšky se místy o desítky metrů rozcházejí: kde tvar země určuje osada, platí i její břeh, jinak by na kopci ležela voda */
const BLEND = `float ow_=w,open_=1.,sh_=1.,dep=0.;vec4 coast_=vec4(140.,0.,0.,0.);vec3 own_=vec3(0.);
 if(watery>.5&&range<2100.){float K=1.-smoothstep(1250.,1480.,max(abs(rel.x),abs(rel.y)));if(K>0.){coast_=coast(rel);float up_=p.z+dot(p.xy,p.xy)/12742000.-site.z-coast_.a,dry_=coast_.r<.4?0.:smoothstep(.5,.75,up_+(textureLod(grain,rel/90.,0.).r-.5)*1.1);
   if(dry_>0.&&t.a<.86){vec2 e=vec2(3./512.,0.);ow_=max(w,smoothstep(.50,.36,min(min(textureLod(A,uv+e,1.).a,textureLod(A,uv-e,1.).a),min(textureLod(A,uv+e.yx,1.).a,textureLod(A,uv-e.yx,1.).a))));}
   near_=max(near_,coast_.r<.4?(1.-w)*K:ow_*dry_);}}
 if(near_>0.){vec2 X=turn2(rel),ax=turn2(wx),ay=turn2(wy);vec4 b=textureGrad(wB,at_,vec2(wx.x,-wx.y)/3072.,vec2(wy.x,-wy.y)/3072.);if(kind_.r>.4){coast_=coast(rel);dep=coast_.a-lie(rel).r;}
  bank=vec4(turn2(n.xy),n.z,smoothstep(.5,.95,length(n.xy)));lift=ZX;own_=plain_(textureLod(wA,at_,lw),b,vec4(kind_.rg,0.,kind_.a),X,F,ax,ay);vec3 q=p-site.xyz;q.z+=dot(p.xy,p.xy)/12742000.;sh_=soft(q,vec3(0.,0.,1.),.0008,d);
  /* kde byla ve snímku voda a osada tam má zem, není ve snímku ani světlo: vezme se ze sklonu, jinak by v krajině ležela tmavá plocha */
  b.a=mix(b.a,1.,smoothstep(610.,745.,range)*(1.-smoothstep(.6,1.,d/FALLS)));          // blízko kamery leží stín každého stromu zvlášť (js/grove.js)
  float l=b.a*mix(sh_,mix(lit,clamp(dot(normalize(vec3(n.xy,1.)),sunD),0.,1.),ow_),smoothstep(600.,750.,range));l=mix(l,lit,.75*kind_.g*bank.w*(1.-ow_));
  /* kde je voda i podle osady, přechází hladina v hladinu; kdyby se do ní míchala barva dna, ležel by kolem osady hnědý prstenec */
  if(coast_.r>=.4||dep<=0.){c=mix(c,own_,near_);lit=mix(lit,l,near_);open_=mix(1.,.86+.14*sh_,near_);w*=1.-near_*watery;}else sh_=mix(sh_,1.,smoothstep(480.,680.,range));}`;          // na vodě se stíny z mapy stínů před jejím okrajem vytratí
const SKY_F = (a) => `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform mat3 look;uniform vec2 fov;uniform float eye,mist;${a}
void main(){vec3 d=normalize(look*vec3((uv*2.-1.)*fov,1.));float dip=-sqrt(2.*eye/6371000.);vec3 u=vec3(d.xy,d.z-dip);vec3 c=mix(haze(d),sky(normalize(u)),smoothstep(-.004,.13,u.z)*(1.-mist));o=vec4(film(c),1.);}`;

export function program(gl, vs, fs, names) {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); gl.deleteShader(h); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u };
}

/* pomalé nepravidelnosti (stíny mraků, výběr výřezu skenu); na okrajích na sebe navazují */
function grain(gl) {
  const n = 256, d = new Uint8Array(n * n * 4), rnd = ((s) => () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; })(7);
  const wave = (f) => { const m = new Float32Array(f * f).map(rnd); return (x, y) => { const u = x * f / n, v = y * f / n, a = floor(u), b = floor(v), p = u - a, q = v - b, s = p * p * (3 - 2 * p), t = q * q * (3 - 2 * q), A = a % f, B = (a + 1) % f, C = (b % f) * f, D = ((b + 1) % f) * f; return (m[C + A] * (1 - s) + m[C + B] * s) * (1 - t) + (m[D + A] * (1 - s) + m[D + B] * s) * t; }; };
  const W = [4, 8, 16, 32].map(wave); for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const v = W.map((f) => f(x, y)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255 * (.5 * v[0] + .27 * v[1] + .15 * v[2] + .08 * v[3]); d[i * 4 + 3] = 255; }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t;
}
/* sklony hladiny ze skutečného spektra větrných vln (Phillips), jedna Fourierova transformace při startu */
function waves(gl) {
  const n = 256, re = new Float32Array(n * n), im = new Float32Array(n * n), rnd = ((s) => () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; return (((s ^ s >>> 13) >>> 0) + 1) / 4294967297; })(11);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const kx = x < n / 2 ? x : x - n, ky = y < n / 2 ? y : y - n, k = hypot(kx, ky); if (!k || k > 110) continue; const c = (kx * .8 + ky * .6) / k, a = sqrt(exp(-28 / (k * k)) / k ** 3.6) * (.25 + .75 * c * c) * sqrt(-2 * Math.log(rnd())), f = rnd() * 2 * PI, i = y * n + x, r = a * cos(f), s = a * sin(f); re[i] = -(kx * s + ky * r); im[i] = kx * r - ky * s; }          // sx + i·sy najednou
  const fft = (R, I, o, st) => { for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const p = o + i * st, q = o + j * st; let t = R[p]; R[p] = R[q]; R[q] = t; t = I[p]; I[p] = I[q]; I[q] = t; } } for (let l = 2; l <= n; l <<= 1) { const w = 2 * PI / l; for (let i = 0; i < n; i += l) for (let j = 0; j < l / 2; j++) { const c = cos(w * j), s = sin(w * j), p = o + (i + j) * st, q = p + l / 2 * st, a = R[q] * c - I[q] * s, b = R[q] * s + I[q] * c; R[q] = R[p] - a; I[q] = I[p] - b; R[p] += a; I[p] += b; } } };
  for (let i = 0; i < n; i++) fft(re, im, i * n, 1); for (let i = 0; i < n; i++) fft(re, im, i, n); let v = 0; for (let i = 0; i < n * n; i++) v += re[i] * re[i] + im[i] * im[i]; v = sqrt(v / (2 * n * n)); const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = max(0, min(255, 127.5 + re[i] / v * 42)); d[i * 4 + 1] = max(0, min(255, 127.5 + im[i] / v * 42)); d[i * 4 + 3] = 255; }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t;
}
/* letecké skeny povrchů: osm čtverců z jednoho obrázku */
async function scans(gl, small, aniso, signal) {
  const b = await fetch(`media/fly/ground${small ? '-m' : ''}.webp?v=${V}`, { signal }).then((r) => { if (!r.ok) throw Error(r.status); return r.blob(); }), n = small ? 512 : 1024, im = await createImageBitmap(b, { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true });
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(n) + 1, gl.RGBA8, n, n, 8); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); for (let i = 0; i < 8; i++) { g.drawImage(im, (i & 1) * n, (i >> 1) * n, n, n, 0, 0, n, n); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, n, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); } im.close(); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, small ? 2 : 8); return t;
}

/* podíl listnatých lesů podle kraje: východ listnatý, na severovýchodě smíšený, sever a západ jehličnatý, podél řek Velkých plání topoly a osiky, na severu prérií osikové háje, jihovýchodní nížina borová, Mexiko smíšené.
   V nízkých pouštích, v tropické nížině a v dubových lesích Kalifornie jehličnany nerostou vůbec (hodnota nad 1) */
const ramp = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function broad(lo, la, h) {
  const east = ramp(-101, -94, lo) * ramp(49.5, 45, la) * (1 - .45 * ramp(-71, -67, lo) * ramp(43, 45, la)), river = ramp(-107, -103, lo) * ramp(-92, -96, lo) * ramp(1250, 950, h) * ramp(55, 52.5, la) * ramp(28, 30, la), south = ramp(34.5, 32, la) * ramp(-96, -92, lo), mexico = ramp(31, 27, la) * max(ramp(-98, -100, lo), ramp(27.5, 25.5, la) * ramp(-84, -86, lo)),
    desert = ramp(37.6, 36.2, la) * ramp(-99.5, -102, lo) * ramp(-121, -118.6, lo) * ramp(1500, 1000, h), oaks = ramp(40.6, 39.4, la) * ramp(-117, -118.4, lo) * ramp(-123.6, -122.9, lo) * ramp(1100, 600, h), aspens = ramp(49.5, 51, la) * ramp(56.5, 54, la) * ramp(-115, -112.5, lo) * ramp(-99, -102, lo) * ramp(1250, 950, h);
  return max(river * .92, east * (1 - .6 * south) * (1 - ramp(900, 1700, h) * .7), mexico * (.45 + .5 * ramp(1200, 500, h)), .85 * aspens, 1.45 * desert, 1.25 * oaks, 1.45 * mexico * ramp(900, 400, h), 1.45 * ramp(21, 18, la) * ramp(1400, 700, h));
}
/* podíl vysokých borovic mezi jehličnany: jihovýchod, suchý jihozápad a Mexiko; na severu smrky a jedle */
const pine = (lo, la) => min(.85, .12 + ramp(37, 33, la) * .7 + ramp(-104, -109, lo) * ramp(41, 37, la) * .4);

/* sun = směr ke slunci [východ, sever, vzhůru] */
export async function createLand(gl, { small, lean, signal, sun, look, dome, turn }) {
  const [idx, cells] = await Promise.all([fetch('data/fly/index.json?v=' + V, { signal }).then((r) => r.json()), fetch('data/water/names.json?v=' + V, { signal }).then((r) => r.json()).then((d) => new Set(d.c)).catch(() => new Set())]);
  const TOP = 14, REACH = (small ? 1.45 : 2.1) * (lean ? .75 : 1), KEEP = (small ? 100 : 210) * (lean ? .5 : 1), RES = 512, KR = small ? 256 : 512, el = Math.asin(sun[2]);
  const vec = (a) => `vec3(${a.map((v) => v.toFixed(4)).join(',')})`, air = AIR.replace(/HIGH/g, look.lift.toFixed(3)).replace(/SUNEL/g, el.toFixed(4)).replace('EXPO', look.expo.toFixed(3));
  const fill = (t) => t.replace(/SUN\*/g, vec(look.sun) + '*').replace(/AMB/g, vec(look.amb)).replace('FOG', look.fog.toFixed(1)).replace(/CLOUD/g, look.cloud.toFixed(3)).replace('REACH', small ? '34000.' : '60000.').replace('WAVE', '1.0').replace(/WALL/g, small ? 'one' : 'cut'), aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const [camp, skin, woods] = await Promise.all([village(gl, { signal, air: air + DAY, sun, fill, small, lean }), scans(gl, small, aniso, signal), createWoods(gl, { small, signal, air: air + DAY, fill, sun, turn }).catch((e) => { if (signal.aborted) throw e; console.warn(e); return null; })]);
  const wilds = await createWilds(gl, { small, lean, air: air + DAY, fill, signal, camp }).catch((e) => { if (signal.aborted) throw e; console.warn(e); return null; });
  const G = program(gl, GROUND_V(fill(air + DAY), false), fill(GROUND_F(air + DAY, false))), GP = program(gl, GROUND_V(fill(air + DAY), true), fill(GROUND_F(air + DAY, true, small ? 5 : 8))), SK = program(gl, FULL, SKY_F(air)), B = program(gl, FULL, BAKE.replace(/CRISP/g, look.crisp.toFixed(2))), fbo = gl.createFramebuffer(), dots = grain(gl), sea = waves(gl), blank = gl.createVertexArray();
  const plain = (d) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d)); return t; }, empty = plain([90, 95, 70, 0]), none = plain([0, 0, 0, 0]);
  /* obloha, nepravidelnosti, vlnky a skeny: potřebují je všechny programy krajiny i osady */
  const common = () => { for (const [i, t, k] of [[2, dome], [3, dots], [7, sea], [6, skin, gl.TEXTURE_2D_ARRAY], [13, camp.glade, gl.TEXTURE_2D_ARRAY]]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(k ?? gl.TEXTURE_2D, t); } }; camp.common = common;
  /* společná síť: čtyři čtvrtiny (rodič se kreslí jen tam, kde děti ještě nejsou) a svislý okraj, který zakryje spáry */
  function terrainGrid(N) {
    const W = N + 3, grid = new Float32Array(W * W * 3), at = new Uint16Array(W * W * 2); for (let j = 0, i = 0; j < W; j++) for (let k = 0; k < W; k++, i++) { const x = min(N, max(0, k - 1)), y = min(N, max(0, j - 1)); grid.set([x / N, y / N, +(k === 0 || j === 0 || k === W - 1 || j === W - 1)], i * 3); at[i * 2] = x; at[i * 2 + 1] = y; }
    /* tatáž síť pětkrát, pokaždé z polovičního počtu bodů; vybere se ta nejřidší, u které by rozdíl nebyl na obrazovce vidět */
    const list = [], parts = []; for (const s of [1, 2, 4, 8, 16]) { const from = list.length, line = (a) => { const l = a ? [] : [0]; for (let x = a * N / 2; x <= (a + 1) * N / 2; x += s) l.push(x + 1); if (a) l.push(N + 2); return l; };
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const K = line(a), J = line(b).map((j) => j * W); for (let j = 1; j < J.length; j++) for (let k = 1; k < K.length; k++) { const i = J[j - 1] + K[k - 1], e = J[j - 1] + K[k], f = J[j] + K[k - 1]; list.push(i, f, e, e, f, J[j] + K[k]); } } parts.push({ s, from, n: (list.length - from) / 4 }); }
    const gb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(list), gl.STATIC_DRAW);
    return { N, W, at, gb, ib, parts };
  }
  /* o kolik metrů se každá řidší síť nejvíc odchýlí od skutečných výšek */
  function stray(H, { N, W, parts }, k = 2) {
    return parts.map(({ s }) => { let m = 0; if (s > 1) for (let y = 0; y < N; y++) { const b = y - y % s, q = (y - b) / s, r0 = ((b + 1) * W + 1) * k, r1 = r0 + s * W * k, r = ((y + 1) * W + 1) * k; for (let x = 0; x < N; x += s > 4 ? 2 : 1) { const a = x - x % s, p = (x - a) / s, e = a * k, f = e + s * k, h = p + q <= 1 ? H[r0 + e] * (1 - p - q) + H[r0 + f] * p + H[r1 + e] * q : H[r1 + f] * (p + q - 1) + H[r1 + e] * (1 - p) + H[r0 + f] * (1 - q), d = h - H[r + x * k]; if (d > m) m = d; else if (-d > m) m = -d; } } return m; });
  }
  // Hustší síť jen pro nejbližší výškové dlaždice. V úsporném režimu
  // zůstává jediná mřížka. Výšky řek i hřebenů vycházejí ze stejných dat.
  const distant = terrainGrid(small ? 96 : 128);
  const close = lean ? distant : terrainGrid(small ? 128 : 192);
  const all = new Map(), busy = new Set(), want = [], ripe = []; let made = 0, clock = 0, rest = 0;
  const has = (z, x, y) => (z < 5 ? false : inRow(idx[z]?.[y], x));
  /* barvy z družice: jeden obrázek slouží mnoha dlaždicím, proto zůstává v grafické paměti */
  const pics = new Map(); function pic(url) {
    let j = pics.get(url); if (j) { pics.delete(url); pics.set(url, j); return j; }
    j = shade({ fly: 1, z: 0, x: 0, y: 0, pic: url, water: [] }, signal).then((r) => { if (!r.pic) throw Error('pic'); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); const t = tex(r.pic, 0, gl.LINEAR); r.pic.close(); return t; });
    j.catch(() => pics.delete(url)); pics.set(url, j); if (pics.size > (small ? 10 : 20)) { const [k, old] = pics.entries().next().value; pics.delete(k); old.then((t) => { old.gone = true; if (!old.held) gl.deleteTexture(t); }).catch(() => {}); } return j;
  }
  const hold = (j, n) => { if (!j) return; j.held = (j.held || 0) + n; if (j.gone && !j.held) j.then((t) => gl.deleteTexture(t)); };
  function tile(z, x, y) { const k = z + '/' + x + '/' + y; let t = all.get(k); if (!t) { t = { z, x, y, k, state: 0, used: 0, born: 0 }; t.mum = z > 5 ? tile(z - 1, x >> 1, y >> 1) : null; all.set(k, t); } return t; }
  /* výška v síti dlaždice, u okraje se pokračuje stejným sklonem */
  function sample(h, u, v) { const X = u * 256 - .5, Y = v * 256 - .5, a = max(0, min(254, floor(X))), b = max(0, min(254, floor(Y))), p = X - a, q = Y - b, i = b * 256 + a; return max(0, (h[i] * (1 - p) + h[i + 1] * p) * (1 - q) + (h[i + 256] * (1 - p) + h[i + 257] * p) * q); }
  async function fetchTile(t) {
    t.state = 1; busy.add(t); const stop = new AbortController(), s = () => stop.abort(); signal.addEventListener('abort', s); t.stop = stop;
    let L = min(9, t.z); while (L > 5 && !has(L, t.x >> t.z - L, t.y >> t.z - L)) L--; const n = t.z - L, ok = has(L, t.x >> n, t.y >> n), water = [];
    if (t.z >= 9) { const e = 1 / 2 ** t.z, a = lon(t.x * e), b = lon((t.x + 1) * e), c = lat((t.y + 1) * e), d = lat(t.y * e); for (let x = floor(a / 3) * 3; x < b; x += 3) for (let y = floor(c / 3) * 3; y < d; y += 3) if (cells.has(x + '_' + y)) water.push(new URL(`data/water/${x}_${y}.json?v=${V}`, document.baseURI).href); }
    const url = ok ? new URL(`data/fly/${L}/${t.x >> n}_${t.y >> n}.webp?v=${idx.v}`, document.baseURI).href : null;
    const r = await shade({ fly: 1, z: t.z, x: t.x, y: t.y, dem: `${FAR}${t.z}/${t.x}/${t.y}.png`, water }, stop.signal), from = url && pic(url); hold(from, 1); const img = from && await from.catch(() => null); signal.removeEventListener('abort', s); busy.delete(t);
    if (signal.aborted || stop.signal.aborted) { t.state = 0; hold(from, -1); r.mask?.close(); return; }
    if (r.no || !r.h || url && !img) { hold(from, -1); t.fails = (t.fails || 0) + 1; t.state = 0; t.wait = clock + min(20, 2 ** t.fails); rest = clock; r.mask?.close(); return; }
    t.h = r.h; t.pic = img; t.from = from; t.mask = r.mask; t.crop = [(t.x - (t.x >> n << n)) / 2 ** n, (t.y - (t.y >> n << n)) / 2 ** n, 1 / 2 ** n]; t.state = 2; ripe.push(t);
  }
  const tex = (img, w, f, wrap = gl.CLAMP_TO_EDGE) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, f); return t; };
  const ranks = (t) => { const a = []; for (const k of [1, 3, 5]) { let p = t, n = 0; while (n < k && p.mum) { p = p.mum; n++; } const e = 1 / 2 ** n; a.push([p, [(t.x - (p.x << n)) * e, (t.y - (p.y << n)) * e, e]]); } return a; };
  const pines = (t) => t.pine ??= pine(lon((t.x + .5) / 2 ** t.z), lat((t.y + .5) / 2 ** t.z));
  const leafy = (t) => t.leaf ??= broad(lon((t.x + .5) / 2 ** t.z), lat((t.y + .5) / 2 ** t.z), (t.lo + t.hi) / 2);
  const cell = (t) => { const k = 2 ** (t.z - 11), n = max(1, k); return [(t.x % n) / k, (t.y % n) / k, 1 / k]; };          // kde dlaždice leží ve čtverci úrovně 11, podle něj na sebe skeny navazují
  const clouds = (t) => { const k = 2 ** (t.z - 11), n = 2 * max(1, k); return [(t.x % n) / k / 2, (t.y % n) / k / 2, .5 / k]; };          // totéž pro stíny mraků, jejich mapa se opakuje po dvou čtvercích
  const fbo2 = gl.createFramebuffer(), spare = KR < RES ? tex(null, 0, gl.LINEAR) : null; if (spare) gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, RES, RES);
  const slopes = new Uint8Array(256 * 256 * 2);
  function bake(t) {
    const net = t.net = t.z === TOP ? close : distant, { N, W, at, gb, ib } = net;
    const e = 1 / 2 ** t.z, m = t.mum, H = new Float32Array(W * W * 2); t.hx = tex(null, 0, gl.NEAREST); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 256, 256, 0, gl.RED, gl.FLOAT, t.h);
    let lo = 1e9, hi = 0; for (let i = 0; i < W * W; i++) { const u = at[i * 2] / N, v = at[i * 2 + 1] / N, a = sample(t.h, u, v); H[i * 2] = a; H[i * 2 + 1] = m?.h ? sample(m.h, (t.x & 1) / 2 + u / 2, (t.y & 1) / 2 + v / 2) : a; if (a < lo) lo = a; if (a > hi) hi = a; } t.lo = lo; t.hi = hi; t.stray = stray(H, net);
    /* sklony z těchže výšek jako obrázek, aby stínování svahů nezáviselo na hustotě sítě */
    const h = t.h, k = 64 / (CIRC * cos(lat((t.y + .5) * e) * PI / 180) * e), tilt = (v) => 127.5 + 127.5 * v / (1 + (v < 0 ? -v : v)) + .5; for (let y = 0, i = 0; y < 256; y++) { const r = y * 256, up = max(0, y - 2) * 256, dn = min(255, y + 2) * 256; for (let x = 0; x < 256; x++, i += 2) { slopes[i] = tilt((h[r + (x < 2 ? 0 : x - 2)] - h[r + (x > 253 ? 255 : x + 2)]) * k); slopes[i + 1] = tilt((h[dn + x] - h[up + x]) * k); } }
    t.nx = tex(null, 0, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 256, 256, 0, gl.RG, gl.UNSIGNED_BYTE, slopes);
    t.vao = gl.createVertexArray(); t.vb = gl.createBuffer(); gl.bindVertexArray(t.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, t.vb); gl.bufferData(gl.ARRAY_BUFFER, H, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bindVertexArray(blank);
    const pic = t.pic || empty, mask = t.mask ? tex(t.mask, 0, gl.LINEAR) : none; if (t.mask) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); t.mask.close(); }
    t.mx = tex(null, 0, gl.LINEAR); gl.texStorage2D(gl.TEXTURE_2D, small ? 9 : 10, gl.RGBA8, KR, KR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    t.tx = tex(null, 0, gl.LINEAR); gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, RES, RES); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, small ? 4 : 12);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tx, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, KR < RES ? spare : t.mx, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, RES, RES); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(B.p); const u = B.u, R = ranks(t);
    [[t.hx, 'H0'], [R[0][0].hx, 'H1'], [R[1][0].hx, 'H2'], [R[2][0].hx, 'H3'], [pic, 'C'], [mask, 'W']].forEach(([x, n], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u[n], i); }); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D_ARRAY, skin); gl.uniform1i(u.S, 6); gl.uniform3fv(u.cl, cell(t));
    R.forEach(([, v], i) => gl.uniform3fv(u['T' + (i + 1)], v)); gl.uniform3fv(u.crop, t.crop); gl.uniform1f(u.px, CIRC * cos(lat((t.y + .5) * e) * PI / 180) * e / 256); gl.uniform1f(u.wet, t.mask ? 1 : 0); gl.uniform1f(u.lvl, t.z); gl.uniform3fv(u.sun, sun); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (KR < RES) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, spare, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, null, 0); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo2); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.mx, 0); gl.blitFramebuffer(0, 0, RES, RES, 0, 0, KR, KR, gl.COLOR_BUFFER_BIT, gl.LINEAR); }          // telefon má druhy porostu v poloviční velikosti, šetří paměť
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.mx); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D, t.tx); gl.generateMipmap(gl.TEXTURE_2D); if (mask !== none) gl.deleteTexture(mask); gl.bindFramebuffer(gl.FRAMEBUFFER, null); hold(t.from, -1); t.pic = t.mask = t.from = null; if (woods && t.z >= TOP - 1) sow(t); t.state = 3; t.born = clock; made++;
  }
  /* kolik stromů a keřů roste v každém z 8 × 8 lánů dlaždice; čte se se zpožděním, aby grafika nemusela čekat */
  const asked = []; function sow(t) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo2); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.mx, Math.log2(KR / 8)); const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, 256, gl.STREAM_READ); gl.readPixels(0, 0, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); asked.push([t, b, gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)]);
  }
  function reap() { while (asked.length) { const [t, b, s] = asked[0]; if (!gl.isContextLost() && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED) return; const d = new Uint8Array(256); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(b); gl.deleteSync(s); t.sown = d; asked.shift(); } }
  function drop(t) { t.stop?.abort(); hold(t.from, -1); t.from = null; t.mask?.close?.(); if (t.mx) gl.deleteTexture(t.mx); if (t.hx) gl.deleteTexture(t.hx); if (t.tx) gl.deleteTexture(t.tx); if (t.nx) gl.deleteTexture(t.nx); if (t.gx) gl.deleteTexture(t.gx); if (t.vb) { gl.deleteBuffer(t.vb); gl.deleteVertexArray(t.vao); } all.delete(t.k); }
  /* pit = pod vlastní zemí osady se krajina propadne, aby ji grafika vůbec nepočítala */
  /* nejřidší síť, která se od skutečnosti liší o méně než půl bodu obrazovky; u osady platí její vlastní výšky, ty se proměří postupně */
  let fresh = 0; function sparse(t, own, size, focal, pit) {
    const { parts, N, W, at } = t.net, id = own && camp.now?.id; if (own && t.seat !== id) { if (fresh-- <= 0) return parts[0]; const H = new Float32Array(W * W), e = 1 / 2 ** t.z; for (let i = 0; i < W * W; i++) { const u = at[i * 2] / N, v = at[i * 2 + 1] / N; H[i] = camp.height((t.x + u) * e, (t.y + v) * e) ?? sample(t.h, u, v); } t.seat = id; t.home = stray(H, t.net, 1); }
    if (pit) return parts[0]; const off = own ? t.home : t.stray, room = .5 * t.far / focal, cell = max(50, t.far * .3) * N / size; let l = 0; while (l + 1 < parts.length && off[l + 1] < room && parts[l + 1].s < cell) l++; return parts[l];
  }
  /* výšky vrcholů sítě jako obrázek: trsy a keře podle něj sedí přesně na nakreslené zemi; jen u dlaždic kolem kamery */
  function net(t) { if (!t.gx) { const n = t.net.N, H = new Float32Array((n + 1) * (n + 1)); for (let j = 0, i = 0; j <= n; j++) for (let k = 0; k <= n; k++) H[i++] = sample(t.h, k / n, j / n); t.gx = tex(null, 0, gl.NEAREST); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, n + 1, n + 1, 0, gl.RED, gl.FLOAT, H); } return t.gx; }
  /* co kreslit: plan = [dlaždice, které čtvrtiny] */
  let plan = [], cam = null;
  function walk(t, c) {
    const e = 1 / 2 ** t.z, size = c.metre * e, x0 = (t.x * e - c.u) * c.metre, y1 = -(t.y * e - c.v) * c.metre, dx = max(0, x0, -(x0 + size)), dy = max(0, y1 - size, -y1), d = hypot(dx, dy, c.agl * .8); t.used = c.n; t.far = d;
    const R = size * .74 + 1500, X = x0 + size / 2, Y = y1 - size / 2, Z = (t.lo + t.hi) / 2 - c.z - (X * X + Y * Y) / 12742000; let seen = true; for (const p of c.planes) if (p[0] * X + p[1] * Y + p[2] * Z + p[3] < -R) { seen = false; break; }
    const ask = seen || d < size * .4; if (!ask) return; if (d > 330000) return; let q = 15;
    if (t.z < TOP && d < REACH * size) for (let i = 0; i < 4; i++) { const k = tile(t.z + 1, t.x * 2 + (i & 1), t.y * 2 + (i >> 1)); k.used = c.n; if (k.state === 3) { q &= ~(1 << i); k.shown = c.n; walk(k, c); } else if (!k.state && clock > (k.wait || 0)) want.push([d / size, k]); }
    if (q && seen) { for (let i = 0; i < 4; i++) if (q >> i & 1) { const X = x0 + size * (.25 + .5 * (i & 1)), Y = y1 - size * (.25 + .5 * (i >> 1)), Z = (t.lo + t.hi) / 2 - c.z - (X * X + Y * Y) / 12742000, R = size * .37 + (t.hi - t.lo) / 2 + 60 + size * .02; for (const p of c.planes) if (p[0] * X + p[1] * Y + p[2] * Z + p[3] < -R) { q &= ~(1 << i); break; } } if (q) plan.push([t, q, x0, y1, size]); }
  }
  return {
    get made() { return made; }, get waiting() { return busy.size + ripe.length + want.length + camp.busy; }, get failed() { return rest && clock - rest < 4 && !made; },
    /* v = místo a pohled: u, v (Mercator), z, agl, planes; budget = kolik dlaždic smí upéct */
    update(v, dt, budget) {
      clock += dt; cam = v; camp.update(v, dt); wilds?.update(v, dt); plan = []; want.length = 0; reap(); const s = 2 ** 5, r = 300000 / v.metre; for (let x = floor((v.u - r) * s); x <= floor((v.u + r) * s); x++) for (let y = floor((v.v - r) * s); y <= floor((v.v + r) * s); y++) { if (y < 0 || y >= s || x < 0) continue; const t = tile(5, x, y); if (t.state === 3) { t.shown = v.n; walk(t, v); } else { t.used = v.n; if (!t.state && clock > (t.wait || 0)) want.push([-1, t]); } }
      for (const [t] of plan) { const f = t.side ??= [0, 0, 0, 0], k = t.sided ? min(1, dt / .7) : 1; t.sided = 1; [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([i, j], s) => { const x = t.x + i, y = t.y + j, a = all.get(t.z + '/' + x + '/' + y), b = all.get(t.z - 1 + '/' + (x >> 1) + '/' + (y >> 1)); if (a?.shown === v.n) f[s] = max(0, f[s] - k); else if (b?.shown === v.n) f[s] = min(1, f[s] + k); }); }
      ripe.sort((a, b) => a.z - b.z); while (budget-- > 0 && ripe.length) { const t = ripe.shift(); if (all.get(t.k) === t) bake(t); }
      want.sort((a, b) => a[0] - b[0]); const room = (small ? 6 : 10) - busy.size - max(0, ripe.length - 4); for (let i = 0; i < min(room, want.length); i++) fetchTile(want[i][1]).catch(() => {});
      if (all.size > KEEP) { const old = [...all.values()].filter((t) => t.used < v.n - 40 && t.z > 5 && t.state !== 1 && !kidsOf(t)).sort((a, b) => a.used - b.used); for (const t of old.slice(0, all.size - KEEP)) drop(t); }
    },
    draw(VP, look3, fov, time, mist = 0) {
      const focal = gl.drawingBufferHeight / (2 * fov[1]), day = (u) => { gl.uniform1i(u.dome, 2); gl.uniform1i(u.grain, 3); gl.uniform3fv(u.sunD, sun); gl.uniform1f(u.turnS, turn); gl.uniform1f(u.time, time); gl.uniform1f(u.eye, cam.z); gl.uniform1f(u.mist, mist); gl.uniform1f(u.dew, .76 * exp(-max(0, cam.agl) / 800)); gl.uniformMatrix4fv(u.VP, false, VP); };
      common();
      gl.bindVertexArray(blank); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); if (camp.on) camp.units();
      plan.sort((a, b) => a[0].far - b[0].far); const put = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }, st = camp.site, off_ = (x, y, size) => hypot(max(x - st[0], 0, st[0] - x - size), max(st[1] - y, 0, y - size - st[1])), by = (x, y, size) => camp.on && off_(x, y, size) < 2100;
      camp.draw(day, focal, cam.planes); fresh = 1;
      for (const own of camp.on ? [true, false] : [false]) {
        const { p, u } = own ? GP : G; gl.useProgram(p); day(u); camp.tone(u); camp.autumn(u); if (own) camp.place(u); gl.uniform1i(u.A, 0); gl.uniform1i(u.B, 1); gl.uniform1i(u.MA, 4); gl.uniform1i(u.MB, 5); gl.uniform1i(u.S, 6); gl.uniform1i(u.G, 13); gl.uniform1i(u.waves, 7); gl.uniform1i(own ? u.HX : u.NX, own ? 8 : 24);
        for (const [t, q, x, y, size] of plan) {
          if (by(x, y, size) !== own) continue; const m = t.mum ? min(1, (clock - t.born) / .7) : 1, s = m * m * (3 - 2 * m); gl.uniform3f(u.org, x, y, -cam.z); gl.uniform1f(u.size, size); gl.uniform4fv(u.side, t.side); gl.uniform1f(u.m, s); gl.uniform1f(u.skirt, size * .02 + 30); const c = cell(t); gl.uniform3fv(u.cl, c); gl.uniform3fv(u.air_, clouds(t)); gl.uniform2f(u.cs, 220, 220 * c[2] / size); gl.uniform1f(u.leaf, min(1, leafy(t))); put(0, t.tx); put(4, t.mx); put(8, t.hx); if (s < 1) { put(1, t.mum.tx); put(5, t.mum.mx); gl.uniform3f(u.up, (t.x & 1) / 2, (t.y & 1) / 2, .5); }
          const in_ = own && off_(x, y, size) < 250, { from, n } = sparse(t, own, size, focal, in_); if (own) gl.uniform1f(u.pit, in_ ? 242 - 1.6 * size / t.net.N : -99); put(24, t.nx); gl.bindVertexArray(t.vao); if (q === 15) gl.drawElements(gl.TRIANGLES, n * 4, gl.UNSIGNED_SHORT, from * 2); else for (let i = 0; i < 4; i++) if (q >> i & 1) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, (from + i * n) * 2);
        }
      }
      wilds?.draw({ plan, cam, day, put, cell, clouds, TOP, focal, net, common });          // tráva dřív než stíny stromů, aby padly i na ni
      camp.falls(day, focal);
      woods?.draw({ plan, cam, day, put, cell, clouds, TOP, broad: leafy, pines, camp });
      camp.smoke(day);
      gl.bindVertexArray(blank); gl.useProgram(SK.p); gl.depthFunc(gl.LEQUAL); gl.uniform1i(SK.u.dome, 2); gl.uniform3fv(SK.u.sunD, sun); gl.uniform1f(SK.u.turnS, turn); gl.uniform1f(SK.u.eye, max(1, cam.z)); gl.uniform1f(SK.u.mist, mist); gl.uniformMatrix3fv(SK.u.look, false, look3); gl.uniform2fv(SK.u.fov, fov); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);
    },
    /* výška země v daném místě podle nejpodrobnější dlaždice, která už je */
    ground(u, v) { const own = camp.height(u, v); if (own !== null) return own; for (let z = TOP; z >= 5; z--) { const n = 2 ** z, x = floor(u * n), y = floor(v * n), t = all.get(z + '/' + x + '/' + y); if (t?.h) return sample(t.h, u * n - x, v * n - y); } return 0; },
    /* prostorové stromy jen blíž */
    ease() { woods?.ease(); },
    get camp() { return camp; }, get crown() { return camp.crown; }, get stats() { return { all: all.size, live: [...all.values()].filter((t) => t.used >= cam.n - 2).length, plan: plan.length, busy: busy.size, ripe: ripe.length, want: want.length, made, trees: (woods?.count ?? 0) + camp.count, wilds: wilds?.count ?? 0, z: Math.max(0, ...plan.map((p) => p[0].z)) }; },
    dispose() { for (const t of [...all.values()]) drop(t); camp.dispose(); woods?.dispose(); wilds?.dispose();
      for (const g of new Set([distant, close])) { gl.deleteBuffer(g.gb); gl.deleteBuffer(g.ib); } }
  };
  function kidsOf(t) { for (let i = 0; i < 4; i++) if (all.has((t.z + 1) + '/' + (t.x * 2 + (i & 1)) + '/' + (t.y * 2 + (i >> 1)))) return true; return false; }
}
