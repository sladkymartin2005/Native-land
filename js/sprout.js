/* Rostliny pod letícím orlem: stejné skeny jako ve webkameře, předem vykreslené z osmi stran a ze čtyř výšek (scripts/fly/above.py).
   Každý bod obrázku ví, jak hluboko v koruně leží, takže se strom při kroužení natáčí plynule mezi snímky a nepřeskakuje. Slunce má tři snímky (zezadu, zprava, zleva), proto se každý strom smí otočit jinak.
   Stejné výpočty používá i les v dálce (js/woods.js). */
import { V } from 'nl/core';
import { program } from 'nl/land';

const { min, floor, hypot } = Math;
let book = null; export const plantBook = (signal) => (book ??= fetch('data/fly/plants.json?v=' + V, { signal }).then((r) => r.json()).catch((e) => { book = null; throw e; }));

/* ---------- vrchol: čtyřúhelník natočený ke kameře a který snímek se použije ---------- */
/* q0 = [vzadu, hloubka celkem, poloměr, výška], q1 = středy čtyř řad, q2 = [polovina výšky políčka v metrech, bodů na metr, ohyb u paty, –] */
export const TURN = `flat out vec4 dA,dB,eW,cel,miC;flat out vec3 s0,s1;out vec2 qv;float RISE;
const vec4 ROW=vec4(5.,22.,42.,66.);
vec3 lamp3(float a){vec3 w=max(vec3(0.),(1.+2.*cos(a-vec3(0.,2.0943951,-2.0943951)))/3.);return w/(w.x+w.y+w.z);}
/* p = pata rostliny vůči kameře, s = velikost, yaw = natočení, k = roh, vrací polohu na obrazovce */
vec4 stand(vec3 p,float s,float tall,float yaw,vec2 k,vec4 q0,vec4 q1,vec4 q2,vec3 aim,mat4 M,float near){
  vec3 c=p+vec3(0.,0.,q0.w*s*tall*.42);float D=length(c);vec3 v=aim==vec3(0.)?c/D:aim;float az=atan(v.x,v.y),e=asin(clamp(-v.z,-.35,.9998)),ce=cos(e),se=sin(e);
  float a=(az-yaw)*1.27323954,i=floor(a+.5),r=a-i,j=i+(r<0.?-1.:1.),g=degrees(e);
  vec2 row=g<ROW.y?vec2(0.,(g-ROW.x)/(ROW.y-ROW.x)):g<ROW.z?vec2(1.,(g-ROW.y)/(ROW.z-ROW.y)):vec2(2.,(g-ROW.z)/(ROW.w-ROW.z));row.y=clamp(row.y,0.,1.);
  float m=mix(q1[int(row.x)],q1[int(row.x)+1],row.y),up=row.y>.5?1.:0.,fe=up>.5?1.-row.y:row.y;int r0=int(row.x+up),r1=int(row.x+1.-up);
  float d0=(a-i)*.78539816,d1=(a-j)*.78539816,t0=radians(ROW[r0]),t1=radians(ROW[r1]);
  dA=vec4(cos(d0),sin(d0),cos(d1),sin(d1));dB=vec4(cos(t0),sin(t0),cos(t1),sin(t1));eW=vec4(ce,se,near>0.?.5*smoothstep(.12,.5,abs(r)):0.,near>0.?.5*smoothstep(.12,.5,fe):0.);
  cel=vec4(mod(i,8.),mod(j,8.),float(r0),float(r1));miC=vec4(q1[r0],q1[r1],0.,0.);
  float sa=atan(sunD.x,sunD.y)-yaw;s0=lamp3(3.14159265-(sa-i*.78539816));s1=lamp3(3.14159265-(sa-j*.78539816));
  /* obrys: nahoře vrchol koruny, dole přední okraj; pata leží na zemi a spodek obrázku se skloní dopředu, aby ho neskryla země */
  float hi=min(m+q2.x,q0.w*ce+q0.z*se+.1),lo=max(m-q2.x,-q0.z*se-.12),y=k.y<.5?lo:k.y<1.5?0.:hi,x=(k.x*2.-1.)*q0.z*(near>0.?1.16:1.);qv=vec2(x,y);RISE=(y-lo)/max(.01,hi-lo);
  vec3 R=vec3(v.y,-v.x,0.)/max(length(v.xy),.0001),U=cross(R,v);float sy=s*mix(tall,1.,se*se);vec3 P=p+R*x*s+U*y*sy;
  /* hloubka: svislé roviny osami stromů, všechny rovnoběžné; kdyby každá mířila jinam, protínaly by se a koruna by měla rovnou šikmou hranu */
  float d=(y<0.?-y*ce/max(se,.12):y*se/max(ce,.2)*.8+q0.z*.30)*s+.25*min(1.,s);
  vec4 A=M*vec4(P,1.);if(aim==vec3(0.)){float l=max(.2,1.-d/D);if(y>=0.){vec2 f=normalize(vec2(M[0][3],M[1][3])+1e-5);float a=dot(P.xy,f);l=mix(l,clamp(dot(p.xy,f)/max(a,.01),.3,1.6)*(1.-.30*q0.z*s/D),smoothstep(.18,.40,a/length(P)));}vec4 B=M*vec4(P*l,1.);A.z=B.z/B.w*A.w;}else A.z=(M*vec4(P-v*d,1.)).z;return A;}
`;

/* ---------- bod: barva, průhlednost a slunce ze dvou až tří nejbližších snímků ---------- */
export const LEAVES = (array, thrifty) => `uniform highp sampler2D${array ? 'Array' : ''} T,L;flat in vec4 dA,dB,eW,cel,miC;flat in vec3 s0,s1;in vec2 qv;flat in vec4 q0f,q2f;flat in float lodf,layer;
vec4 pic(highp sampler2D${array ? 'Array' : ''} s,vec2 u,float l){return textureLod(s,${array ? 'vec3(u,layer)' : 'u'},l);}
float off_;vec2 spot(vec2 P,vec2 c,float mid){vec2 v=vec2(P.x/(2.*q2f.w)+.5,.5-(P.y-mid)/(2.*q2f.x)),u=clamp(v,.004,.996);off_=dot(abs(v-u),vec2(1.));return(c+u)*vec2(.125,.25);}
vec3 at_,at0;
/* d = natočení proti snímku, t = výška snímku, c = políčko; kde na snímku leží bod, který právě vidím */
/* obrys koruny listnáče: rohy modelu se zaoblí a každý strom má trochu jiný tvar (webkamera dělá totéž); koruna se smí jen zmenšit, aby ji neuřízl okraj obrázku */
float vary_=.5,clump_=1.;vec2 qw_;void crown_(){qw_=qv;float k=q0f.w>3.5?smoothstep(.28,.42,q0f.z/q0f.w):0.;if(k<=0.)return;vec2 m=vec2(0.,.64*q0f.w*eW.x),c=(qv-m)/vec2(q0f.z,mix(.36*q0f.w,q0f.z,eW.y));float r=dot(c,c)+1e-4,s=2.*c.x*c.y/r;
  /* jednotlivé shluky větví: mezi nimi je na okraji výkroj a uvnitř stín, jinak koruna vypadá jako přistřižená koule */
  float th=atan(c.y,c.x)+vary_*6.2832,a=1.-abs(sin(th*2.5+.9*sin(th+vary_*19.))),b=1.-abs(sin(th*5.5+vary_*31.+1.4*r));a*=a;b*=b;clump_=1.-k*smoothstep(.10,.70,r)*(.40*a+.24*b);
  qw_=m+(qv-m)*(1.+k*smoothstep(.12,.75,r)*(.17*s*s+.04*(1.+sin(3.4*c.x+2.6*c.y+vary_*47.))+.23*a+.11*b));}
vec4 tap(vec2 d,vec2 t,vec2 c,float mid,vec3 w,bool deep,out float sun,out float back){
  float ce=eW.x,se=eW.y;vec2 P=vec2(d.x*qw_.x+se*d.y*qw_.y,-t.y*d.y*qw_.x+(t.y*se*d.x+t.x*ce)*qw_.y),g=vec2(ce*d.y,t.y*ce*d.x-t.x*se);float f0=-t.x*d.y*qw_.x+(t.x*se*d.x-t.y*ce)*qw_.y,fV=t.x*ce*d.x+t.y*se,l0=-qw_.y*se/max(ce,.35),R=1.2*q0f.z/max(ce,.5),l=l0;vec2 u=spot(P+g*l,c,mid);          // první odhad: svislá rovina osou stromu, tam stojí kmen; hloubka se pak čte vyhlazená, jinak se listí zblízka vlní

  float broad=smoothstep(.28,.45,q0f.z/q0f.w)*smoothstep(.2,.36,qw_.y/(max(ce,.35)*q0f.w)),soft_=max(lodf+mix(.7,2.5,broad),mix(1.,${thrifty ? '3.5' : '4.'},broad));          // koruna listnáče je pro hloubku hladká kupa, jinak se listí zblízka kroutí; kmen a jehličnan potřebují hloubku přesně
  if(deep){for(int i=0;i<${thrifty ? 1 : 2};i++){float D=q0f.x+(pic(L,u,soft_).a-.3)*1.428571*q0f.y;l=clamp(-(D+f0)/fV,l0-R,l0+R);u=spot(P+g*l,c,mid);}}
  vec4 a=pic(T,u,lodf),e=pic(L,u,lodf);vec3 s=e.rgb;s*=s*4.;sun=dot(s,w);back=s.x*w.x;at_=vec3(u,e.a);a.a*=step(off_,.006);
  /* sedí nalezené místo s hloubkou na snímku? když ne, paprsek strom minul a patří sem průhled, jinak by vedle koruny visely cáry listí a kmen by byl dvakrát */
  if(deep&&q0f.w>3.5)a.a*=1.-smoothstep(${thrifty ? '.24*q0f.z,.50*q0f.z' : '.16*q0f.z,.40*q0f.z'},abs(q0f.x+(e.a-.3)*1.428571*q0f.y+f0+l*fV));return a;}
/* škvíry mezi větvemi: co leží hloub než okolí nebo je tmavší, dostane méně světla */
float rel_=1.;float gaps(vec3 c){vec3 m=pic(T,at0.xy,lodf+3.).rgb;const vec3 W=vec3(.3,.6,.1);rel_=dot(c*c,W)/max(dot(m*m,W),.0004);return clamp(1.+(at0.z-pic(L,at0.xy,lodf+3.).a)*7.,.3,1.25)*clamp(.45+.62*rel_,.45,1.35);}
vec4 leaves(bool deep,out float sun,out float back){
  crown_();float s,b,wa=eW.z,we=eW.w;vec4 a=tap(dA.xy,dB.xy,cel.xz,miC.x,s0,deep,sun,back);at0=at_;if(!deep){a.rgb*=clump_;return a;}float k=(1.-wa-we)*(a.a+.002),K=k,A=a.a*(1.-wa-we);vec3 c=a.rgb*k;sun*=k;back*=k;
  if(wa>.02){a=tap(dA.zw,dB.xy,cel.yz,miC.x,s1,true,s,b);k=wa*(a.a+.002);c+=a.rgb*k;sun+=s*k;back+=b*k;K+=k;A+=wa*a.a;}
  if(we>.02){a=tap(dA.xy,dB.zw,cel.xw,miC.y,s0,true,s,b);k=we*(a.a+.002);c+=a.rgb*k;sun+=s*k;back+=b*k;K+=k;A+=we*a.a;}
  sun/=K;back/=K;return vec4(c/K*clump_,A);}
`;
/* strom těsně u kamery řídne list po listu, až zmizí, jinak by zakryl celý výhled; p = pata, H = výška, R = poloměr koruny */
export const CLOSE = `float close_(vec3 p,float H,float R){return H<3.?1.:smoothstep(5.,14.,length(vec3(p.xy,max(0.,-p.z-H)+max(0.,p.z)))-.3*R);}
/* úplně zblízka dodá listy skutečný sken porostu ve dvou velikostech, listy a jejich shluky: okraj koruny i její vnitřek zůstanou ostré; z.x = o kolik je obrázek zvětšený přes své rozlišení */
float leafy_(inout vec4 a,mediump sampler2DArray G,vec2 q,vec2 t,vec3 z){if(z.x<.02||a.a<.02)return 1.;vec2 g=q*z.y+t*vec2(3.1,7.7);float v=textureLod(G,vec3(g,7.),z.z-.4).g,y=textureLod(G,vec3(g.yx*.27+.31,7.),z.z-1.9).g;v=v*v*4.*(.45+2.2*y*y);float k=z.x*mix(.15,1.,smoothstep(-.05,.03,a.g-a.r));a.a+=(v-1.)*.46*k;return mix(1.,clamp(.10+.95*v,.20,2.1),k);}
`;
/* podzimní listí: ve stínu koruny rudší a tmavší, na světle žlutější, jinak je celý strom jedna barevná skvrna */
export const COLOR = `vec3 dress(vec3 c,vec4 dye,vec3 tint,vec2 t){vec3 b=pow(c,vec3(2.2));if(dye.a>.01)b=mix(b,dye.rgb*(dye.r>1.9?.74*mix(vec3(.80,.50,.60),vec3(1.05,1.18,1.0),smoothstep(.40,1.45,rel_)):vec3(1.))*dot(b,vec3(.3,.6,.1)),dye.a*smoothstep(-.01,.13,(b.g-max(b.r,b.b))/max(b.g,.001)));return b*tint*vec3(t.x*(.86+.34*t.y),t.x*(.97+.06*t.y),t.x*(1.04-.14*t.y));}
`;

const texture = (gl, im, level) => {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, level); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); im.close(); return t;
};
/* obrázky jednoho druhu; crisp = plné rozlišení (počítač), jinak menší */
export async function photos(gl, kind, crisp, signal) {
  const m = (await plantBook(signal))[kind]; if (!m) throw Error('rostlina ' + kind); const raw = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }, dir = 'media/fly/p/' + (crisp ? '' : 'm/') + kind, get = (e) => fetch(`${dir}-${e}.webp?v=${V}`, { signal }).then((r) => { if (!r.ok) throw Error(dir + ' ' + r.status); return r.blob(); }).then((b) => createImageBitmap(b, raw));
  const [a, b] = await Promise.all([get('a'), get('b')]); if (signal?.aborted) { a.close(); b.close(); throw Error('pryč'); } const [ppm, near, far, top, half, ...mid] = m.q, [cw, ch] = m.c;
  const size = [a.width, a.height]; return { size, T: texture(gl, a, 4), L: texture(gl, b, 4), q0: [far, near - far, half, top], q1: mid, q2: [ch / ppm / 2, crisp ? ppm : ppm * m.m[0] / cw, 0, cw / ppm / 2], mean: m.k, sun: m.s };
}

/* ---------- rostliny z plánu osady ---------- */
/* wild = louka dál od osady: trsy si rozmístí grafická karta podle stejných pravidel, jaká má plán */
/* kde louka začíná a končí: u osady tam, kde přestávají trsy z plánu; otevřená krajina má vlastní pravidlo (js/wilds.js) */
const RIM = `float rim_(vec2 g,vec2 X,float h){float r=length(X);return r<109.+10.*h?0.:1.-smoothstep(1100.,1440.,r);}
uvec2 salt_(){return uvec2(0u);}
`;
const VERT = (air, seat, shade, wild, small, rim = RIM) => `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;layout(location=0) in vec2 k;${wild ? 'layout(location=1) in vec4 seed;uniform vec4 lot;uniform float tuft;' : 'layout(location=1) in vec4 loc;layout(location=2) in vec4 look;layout(location=3) in vec4 leaf;layout(location=4) in vec4 tint_;uniform sampler2D marks;'}
uniform mat4 VP;uniform vec4 q0,q1,q2;uniform vec3 aim;uniform float focal,tiny,grassy;${air}${seat}${shade}${TURN}
float hash(uvec2 p){uint h=p.x*374761393u+p.y*668265263u;h=(h^(h>>13))*1274126177u;return float((h^(h>>16))&65535u)/65535.;}
${wild ? rim : ''}flat out vec4 q0f,q2f,dye;flat out float lodf,layer;flat out vec3 tint,mistC,zoom;flat out vec2 tn;flat out float gone_;out vec4 lit;${CLOSE}
void main(){gl_Position=vec4(2.,2.,2.,1.);
  ${wild ? `uvec2 id=uvec2(seed.zw)+salt_()+uvec2(ivec2(lot.xy/lot.z)+128)*uvec2(997u,1009u);float h1=hash(id),h2=hash(id+7919u),h3=hash(id+104729u),h4=hash(id+15485u),h5=hash(id+32452u);
  vec2 g=lot.xy+(seed.xy+(vec2(h1,h2)-.5)*.05)*lot.z,X=turn2(g);float ro=rim_(g,X,h4);if(ro<=0.)return;vec2 c=sward(X,coast(g).r);if(h3>c.x*ro)return;vec4 L=lie(g);if(length(L.gb)>.6+.4*h5)return;
  vec3 p=site.xyz+vec3(g,L.r-.04);p.z-=dot(p.xy,p.xy)/12742000.;float s=(.70+.47*h4)*lot.w,d=length(p),tall=(.46+.70*h5)*tuft*(.74+.5*ns(X/61.+.21,0.))/s*min(1.35,.5+.5*lot.w),yaw=h2*6.2831853;vec4 leaf=vec4(0.);`
  : `vec3 p=seat(loc.xyz);float s=loc.w,d=length(p),tall=grassy>0.?look.w*2.0078:1.,yaw=look.x*6.2831853;`}
  /* co by bylo menší než bod a půl, se nekreslí; mizí plynule */
  if(aim==vec3(0.)){float px=focal/d*max(q0.w*tall,q0.z)*s;float g=smoothstep(tiny,tiny*1.7,px);if(g<=0.)return;s*=g;}
  layer=0.;q0f=q0;q2f=q2;lodf=clamp(log2(q2.y/s*(aim==vec3(0.)?d:1.)/focal)-.35,0.,4.);dye=leaf*vec4(4.,4.,4.,1.);
  ${wild ? 'tn=vec2(1.);tint=mead(X,clamp(c.y+.3*(h1-.5),0.,1.))*(.84+.32*h2);' : 'tn=vec2(look.y*2.,look.z);tint=grassy>0.?mead(loc.xz,clamp(fresh(loc.xz,texture(marks,loc.xz/256.+.5).a)+.3*(look.x-.5),0.,1.))*(.84+.32*fract(look.x*7.3)):tint_.rgb*8.;'}
  gl_Position=stand(p,s,tall,yaw,k,q0,q1,q2,aim,VP,grassy>0.||focal/d*q0.w*s<${small ? 46 : 30}.?0.:1.);if(aim!=vec3(0.))return;
  float up=q0.w*s*tall,sh=grassy>0.?shadow(p+vec3(0.,0.,up*.7)+sunD*.35):(shadow(p+vec3(0.,0.,up*.30)+sunD*(q0.z*s+.6))+shadow(p+vec3(0.,0.,up*.60)+sunD*(q0.z*s+.6))+shadow(p+vec3(0.,0.,up*.85)+sunD*(q0.z*s*.7+.6)))/3.;
  lit=vec4(sh*cloud(over(p)),air(d,p.z),d,RISE);mistC=haze(p/d);gone_=grassy>0.?1.:close_(p,up,q0.z*s);
  float z=d/(s*focal);zoom=vec3(grassy>0.?0.:clamp(-log2(q2.y*z)*.75,0.,1.),s/8.5,log2(z*s*${((small ? 512 : 1024) / 8.5).toFixed(1)}));}`;          // zoom = o kolik je obrázek zvětšený přes své rozlišení
const FRAG = (air, thrifty) => `#version 300 es
precision highp float;out vec4 o;uniform vec2 edge;uniform vec4 even;uniform float crown,grassy,slim;flat in vec4 dye;flat in vec3 tint,mistC,zoom;flat in vec2 tn;flat in float gone_;in vec4 lit;uniform mediump sampler2DArray G;${air}${LEAVES(false, thrifty)}${CLOSE}${COLOR}
void main(){float sun,back,fine=1.;vary_=tn.y;vec4 a=leaves(eW.z+eW.w>0.,sun,back);fine=leafy_(a,G,qv,tn,zoom);
  float w=a.a*(1.+lodf*(grassy>0.?.70:.10))*(.3+.7*gone_),e=edge.x<0.?min(1.,a.a*-edge.x):clamp((w-edge.x)/max(fwidth(w),edge.y)+.5,0.,1.);e*=grassy>0.?smoothstep(.02,.55,lit.w):slim>0.?smoothstep(0.,.34,lit.w):smoothstep(0.,.3,gone_);if(e<.06)discard;          // pata trsu i květiny se ztratí v trávě
  /* tráva má průměrnou barvu i jas země pod sebou, sken jí dává jen stébla */
  if(grassy>0.){vec3 k=pow(a.rgb,vec3(2.2))*even.rgb;k=max(vec3(.12),mix(vec3(1.),mix(vec3(dot(k,vec3(.33))),k,.5),.25+.75*exp(-lit.z/150.)+.45*exp(-lit.z/40.)));vec3 c=tint*k*(AMB*(.86+.14*lit.x)+SUN*lit.x*sunD.z*mix(1.,sun*even.a,.55))*mix(1.,mix(.50,1.22,smoothstep(.08,.85,lit.w)),exp(-lit.z/70.));o=vec4(film(mix(c,mistC,lit.y)),e);return;}          // u země je mezi stébly stín, špičky svítí
  float gp=gaps(a.rgb);if(q0f.w<3.5)gp=pow(gp,1.5);gp=mix(1.,gp,slim>0.?.6:1.)*fine;vec3 b=dress(a.rgb,dye,tint,tn)*gp;vec3 c=b*(AMB*(.80+.40*(1.-lit.x))+SUN*(lit.x*(vec3(sun)+crown*.40*back*vec3(1.05,1.10,.50))+.020*(1.-lit.x)));o=vec4(film(mix(c,mistC,lit.y)),e);}`;
const DARK = `#version 300 es
precision highp float;out vec4 o;uniform vec2 edge;${LEAVES(false, true)}
void main(){float s,b;if(leaves(false,s,b).a<max(.2,edge.x))discard;o=vec4(1.);}`;

export function garden(gl, { small, lean, air, fill, seat, sward, shade, rim }) {          // rim = jen louka v otevřené krajině, bez rostlin z plánu
  const N = 1024, LOT = 32, wide = small ? (lean ? 170 : 260) : lean ? 260 : 430, seeds = new Float32Array(N * 4); { let s = 5; const rnd = () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; }, o = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } o.forEach((v, i) => seeds.set([(v % 32 + .05 + .9 * rnd()) / 32, (floor(v / 32) + .05 + .9 * rnd()) / 32, i, v], i * 4)); }
  const P = rim ? null : program(gl, VERT(fill(air), seat + sward, shade, false, small), fill(FRAG(air, small))), W = program(gl, VERT(fill(air), seat + sward, shade, true, small, rim), fill(FRAG(air, small))), D = rim ? null : program(gl, VERT(fill(air), seat + sward, shade), DARK), corner = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1, 0, 2, 1, 2]), gl.STATIC_DRAW);
  const field = gl.createVertexArray(), sb = gl.createBuffer(); gl.bindVertexArray(field); gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1); gl.bindVertexArray(null);
  const wear = (u, g) => { const l = g.look; gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, l.T); gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, l.L); gl.uniform4fv(u.q0, l.q0); gl.uniform4fv(u.q1, l.q1); gl.uniform4fv(u.q2, l.q2); gl.uniform2fv(u.edge, g.edge); if (u.crown) gl.uniform1f(u.crown, g.crown); if (u.grassy) gl.uniform1f(u.grassy, g.lawn ? 1 : 0); if (u.slim) gl.uniform1f(u.slim, g.slim ? 1 : 0); if (u.even) gl.uniform4f(u.even, ...l.mean.map((v) => 1 / v), 3 / (l.sun[0] + l.sun[1] + l.sun[2])); };
  return {
    /* pro louku v otevřené krajině: program, stébla v lánu a oblečení do obrázku trsu */
    W, field, wear, N,
    /* list = 28 bajtů na rostlinu: místo a velikost, vzhled, barva listí, tón */
    plant(kind, list, look) {
      const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, list, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 0); [16, 20, 24].forEach((o, i) => { gl.enableVertexAttribArray(i + 2); gl.vertexAttribPointer(i + 2, 4, gl.UNSIGNED_BYTE, true, 28, o); }); for (const i of [1, 2, 3, 4]) gl.vertexAttribDivisor(i, 1); gl.bindVertexArray(null);
      const thin = /^(sh2|rooi|lupine|paint|balsam|aster|poppy|rod|fire|yarrow|tith|pick|reeds|dead)/.test(kind), lawn = /^lawn/.test(kind); return { slim: /^(lupine|paint|balsam|aster|poppy|rod|fire|yarrow|tith|pick)/.test(kind), kind, vao, b, n: list.length / 7, look, thin, lawn, tall: look.q0[3], edge: lawn ? [.13, .24] : thin ? [-1.35, 0] : [.38, .03], crown: /^(oak|maple|cotton)/.test(kind) ? 1 : /^(aspen|willow|isl|small)/.test(kind) ? .5 : 0 };
    },
    /* set(u) nastaví vše společné; aim = směr slunce při kreslení stínu, jinak nic */
    draw(beds, set, { focal = 1, aim = null } = {}) {
      const { p, u } = aim ? D : P; gl.useProgram(p); set(u); gl.uniform1i(u.T, 9); gl.uniform1i(u.L, 10); gl.uniform1f(u.focal, focal); gl.uniform1f(u.tiny, small ? 1.6 : 1.3); gl.uniform3fv(u.aim, aim ?? [0, 0, 0]); if (!aim) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      for (const g of beds) {
        if (aim && (g.lawn || g.tall < .7)) continue; wear(u, g); gl.bindVertexArray(g.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, g.n);
      }
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.bindVertexArray(null);
    },
    /* louka kolem kamery až tam, kde už stéblo není vidět */
    meadow(beds, set, { focal, planes, site, h }) {
      const own = beds.filter((g) => g.lawn); if (!own.length || h.n <= .02) return; const { p, u } = W, [E, F, Z] = site, x0 = floor((-E - wide) / LOT), x1 = floor((-E + wide) / LOT), y0 = floor((-F - wide) / LOT), y1 = floor((-F + wide) / LOT); if (min(Math.abs(Z), 9999) > wide || hypot(E, F) > 1450 + wide) return;
      gl.useProgram(p); set(u); gl.uniform1i(u.T, 9); gl.uniform1i(u.L, 10); gl.uniform1f(u.focal, focal); gl.uniform1f(u.tiny, small ? 3 : 2.6); gl.uniform3f(u.aim, 0, 0, 0); gl.uniform1f(u.tuft, h.h); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.bindVertexArray(field);
      const lots = [[], []]; for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const e = (i + .5) * LOT, f = (j + .5) * LOT, r = hypot(e, f); if (r < 85 || r > 1470) continue; const X = E + e, Y = F + f; if (planes.some((q) => q[0] * X + q[1] * Y + q[2] * Z + q[3] < -42)) continue;
        const d = hypot(X, Y, Z); if (d < wide + 20) lots[own.length > 1 ? i + j & 1 : 0].push([d, i, j]);
      }
      own.forEach((g, w) => { wear(u, g); for (const [d, i, j] of lots[w].sort((a, b) => a[0] - b[0])) { const k = (small ? .5 : 1) / (1 + (d / (small ? 120 : 190)) ** 2) * (lean ? .6 : 1); gl.uniform4f(u.lot, i * LOT, j * LOT, LOT, k ** -.3); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, Math.ceil(N * k)); } }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.bindVertexArray(null);
    },
    clear(beds) { for (const g of beds) { gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.b); } },
    dispose() { gl.deleteBuffer(corner); gl.deleteBuffer(sb); gl.deleteVertexArray(field); for (const q of [P, D, W]) if (q) gl.deleteProgram(q.p); }
  };
}
