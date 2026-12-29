/* Krajina pod letícím orlem: skutečné výšky (Terrain Tiles), barvy z družice a porost (data/fly, scripts/build_fly.py), břehy a řeky (data/water).
   Území se dělí na dlaždice, blízko podrobné, daleko hrubší. Každá se jednou „upeče“ na grafické kartě: kraje lesa, skály, sníh, zákryty a stíny vržené sluncem,
   za letu se potom jen kreslí. Všechno je ve skutečném měřítku, hory se nepřevyšují a země se k obzoru zakřivuje. */
import { V } from 'nl/core';
import { shade, FAR } from 'nl/base';

const { sin, cos, tan, atan, atan2, sinh, asinh, PI, min, max, abs, floor, hypot, exp, sqrt } = Math, CIRC = 40075016;
export const mx = (lo) => (lo + 180) / 360, my = (la) => (1 - asinh(tan(la * PI / 180)) / PI) / 2, lon = (x) => x * 360 - 180, lat = (y) => atan(sinh(PI * (1 - 2 * y))) * 180 / PI;
const inRow = (r, x) => { if (r) for (let i = 0; i < r.length; i += 2) if (x >= r[i] && x <= r[i + 1]) return true; return false; };

/* ---------- upečení dlaždice ---------- */
const FULL = `#version 300 es
out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,1.,1.);}`;
const BAKE = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D H0,H1,H2,H3,C,W;uniform vec3 T1,T2,T3,crop;uniform float px,wet,dry;uniform ivec3 base;uniform vec3 sun;in vec2 uv;out vec4 o;
float one(sampler2D s,vec2 p){return texelFetch(s,ivec2(clamp(p*256.,vec2(0.),vec2(255.))),0).r;}
float two(sampler2D s,vec2 p){vec2 q=p*256.-.5,f=fract(q);ivec2 i=ivec2(floor(q)),a=clamp(i,0,255),b=clamp(i+1,0,255);return mix(mix(texelFetch(s,a,0).r,texelFetch(s,ivec2(b.x,a.y),0).r,f.x),mix(texelFetch(s,ivec2(a.x,b.y),0).r,texelFetch(s,b,0).r,f.x),f.y);}
vec3 bend(vec2 p){vec2 q=p*256.-.5,f=fract(q);ivec2 i=ivec2(floor(q));vec4 X=vec4(-1.,0.,1.,2.)-f.x,Y=vec4(-1.,0.,1.,2.)-f.y,wx,wy,dx,dy;
  float a=f.x,b=f.y;wx=vec4((1.-a)*(1.-a)*(1.-a),3.*a*a*a-6.*a*a+4.,-3.*a*a*a+3.*a*a+3.*a+1.,a*a*a)/6.;wy=vec4((1.-b)*(1.-b)*(1.-b),3.*b*b*b-6.*b*b+4.,-3.*b*b*b+3.*b*b+3.*b+1.,b*b*b)/6.;
  dx=vec4(-(1.-a)*(1.-a),3.*a*a-4.*a,-3.*a*a+2.*a+1.,a*a)/2.;dy=vec4(-(1.-b)*(1.-b),3.*b*b-4.*b,-3.*b*b+2.*b+1.,b*b)/2.;vec3 r=vec3(0.);
  for(int j=0;j<4;j++)for(int k=0;k<4;k++){float h=texelFetch(H0,clamp(i+ivec2(k-1,j-1),0,255),0).r;r+=h*vec3(wx[k]*wy[j],dx[k]*wy[j],wx[k]*dy[j]);}return r;}
float hash(ivec2 p){uint h=uint(p.x)*374761393u+uint(p.y)*668265263u;h=(h^(h>>13))*1274126177u;return float((h^(h>>16))&65535u)/65535.;}
float vn(ivec2 P,int s){if(s<=base.z)return .5;ivec2 c=P>>s;vec2 f=vec2(P-(c<<s))/float(1<<s);f=f*f*(3.-2.*f);return mix(mix(hash(c),hash(c+ivec2(1,0)),f.x),mix(hash(c+ivec2(0,1)),hash(c+ivec2(1,1)),f.x),f.y);}
float land(vec2 q){if(q==clamp(q,0.,1.))return two(H0,q);vec2 a=T1.xy+q*T1.z;if(a==clamp(a,0.,1.))return two(H1,a);a=T2.xy+q*T2.z;if(a==clamp(a,0.,1.))return two(H2,a);a=T3.xy+q*T3.z;return a==clamp(a,0.,1.)?two(H3,a):-1e4;}
vec4 pic(vec2 q,vec2 c){return texture(C,(8.+clamp(crop.xy+q*crop.z,-.02,1.02)*256.+c*272.)/544.);}
void main(){vec2 q=vec2(uv.x,uv.y);ivec2 P=((base.xy*512)+ivec2(q*512.))<<base.z;vec3 h=bend(q);vec2 g=vec2(h.y,-h.z)/px;                                     // sklon k východu a k severu
  float n=.32*vn(P,7)+.27*vn(P,6)+.2*vn(P,5)+.13*vn(P,4)+.08*vn(P,3),fine=vn(P,3)*.5+vn(P,2)*.5,slope=1.-1./sqrt(1.+dot(g,g));
  float t=pic(q,vec2(1.,0.)).g,sn=pic(q,vec2(1.,1.)).g,w=pic(q,vec2(0.,1.)).g;float sharp=clamp(float(4-base.z)*.5+.5,0.,1.);
  float m=mix(t,smoothstep(.3,.7,t+(n-.5)*1.15-slope*.12),sharp),snow=mix(sn,smoothstep(.46,.68,sn+(n-.5)*.7-max(0.,slope-.22)*1.4),sharp);
  if(wet>.5){vec2 wob=(vec2(vn(P,4),vn(P+ivec2(4928,1984),4))-.5)*46.+(vec2(vn(P,3),vn(P+ivec2(832,3648),3))-.5)*30.;w=texture(W,q+wob*sharp/(256.*px)).a;}else w=mix(w,smoothstep(.36,.64,w),sharp);
  vec3 c=pow(pic(q,vec2(0.)).rgb,vec3(1.39));c=pow(c,vec3(2.2))*1.9;float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,.86)/(1.+1.7*l);l/=1.+1.7*l;
  /* družice rozlišuje asi půl kilometru; les ztmaví, holá místa mezi stromy zesvětlí */
  float k0=exp((t-m)*1.05),leafy=smoothstep(1.15,1.7,c.g/(c.r+.002));c*=k0;c.r=max(c.r,c.g*mix(1.03,.5,m));{float y=dot(c,vec3(.3,.6,.1)),g_=smoothstep(.0,.12,c.g-c.r*.96);c=max(vec3(.002),mix(vec3(y),c,1.+(1.-m)*mix(-.12+.36*clamp((c.r-c.b)/(c.r+c.b+.01)*1.6-.35,0.,1.),-.28,g_)));c.b=max(c.b,c.g*.37);}c=mix(c,mix(mix(vec3(.017,.027,.016),vec3(.030,.054,.015),leafy),l*k0*vec3(.74,1.0,.56),.35),.86*m);        // les je vždy zelenější než okolí, podle toho ho pozná i kresba zblízka
  float red=clamp((c.r-c.b)/(c.r+c.b+.01)*1.6-.35,0.,1.),r=smoothstep(.16,.42,slope)*(1.-.75*m);float bed=fract(h.x/57.+n*.9+vn(P,9)*1.7),band=smoothstep(.08,.4,bed)*smoothstep(1.,.7,bed);vec3 strata=mix(vec3(1.),mix(vec3(.80,.62,.52),vec3(1.16,1.14,1.08),band),smoothstep(.1,.26,slope)*(.15+.85*red));
  {float y=dot(c,vec3(.3,.6,.1));c/=1.+2.6*max(0.,y-.17)*(1.-red);}vec3 rock=mix(vec3(mix(min(l,.13)+.18*max(0.,l-.13),l,red))*vec3(1.06,1.01,.96),c,.15+.85*red)*1.1+.01;c=mix(c,rock,r)*mix(vec3(1.),strata,step(float(base.z),3.5));c*=.86+.28*fine+.22*(n-.5)*(1.-m);
  c=mix(c,vec3(.50,.55,.63)*(.84+.32*n),snow);
  /* drobné hrboly: koruny stromů a suť */
  int s=base.z+1;ivec2 e=ivec2(1<<base.z,0);vec2 b=vec2(vn(P+e.xy,s+1)-vn(P-e.xy,s+1)+.6*(vn(P+e.xy,s)-vn(P-e.xy,s)),vn(P-e.yx,s+1)-vn(P+e.yx,s+1)+.6*(vn(P-e.yx,s)-vn(P+e.yx,s)));float near=clamp(float(5-base.z)*.3,0.,1.);
  for(int k=3;k<6;k++){ivec2 d=ivec2(1<<(k-1),0);b+=(.26+.2*float(k-3))*r*vec2(vn(P+d.xy,k)-vn(P-d.xy,k),vn(P-d.yx,k)-vn(P+d.yx,k));}
  vec3 N=normalize(vec3(-g-b*near*(.35*m+.55*r*(1.-snow)+.07),1.));float L=max(0.,dot(N,sun));
  /* zákryt oblohy: jak moc bod leží v údolí */
  float ao=0.;for(int i=0;i<10;i++){float a=float(i)*2.4,d=(2.+float(i)*1.9)/256.;vec2 u=vec2(cos(a),sin(a))*d;ao+=clamp((land(q+u)-h.x)/(d*256.*px),-.25,1.);}ao=clamp(1.08-ao*.1*1.5,.42,1.12);
  /* stín: cesta ke slunci přes skutečné hřebeny */
  float k=sun.z/length(sun.xy),far=1.;vec2 dir=vec2(sun.x,-sun.y)/length(sun.xy)/(256.*px);
  if(L>0.)for(float d=px*1.6;d<26000.;d=d*1.15+px*.55){float ray=h.x+k*d;if(ray>6300.)break;far=min(far,(ray-land(q+dir*d))/(d*.022+px*.35)+.5);if(far<0.)break;}
  far=smoothstep(0.,1.,clamp(far,0.,1.));
  vec3 deep=mix(vec3(.020,.062,.080),vec3(.045,.095,.095),clamp(.5+(n-.5),0.,1.));float shore=smoothstep(.02,.6,w);c=mix(c*ao,deep,shore);
  o=vec4(sqrt(clamp(c,0.,1.)),mix(.5+.5*L*far,0.,shore));}`;

/* ---------- země a obloha ---------- */
export const AIR = `uniform sampler2D dome;uniform vec3 sunD;uniform float turnS;
const float PI=3.14159265;
/* fotografie oblohy; svisle je posunutá tak, aby slunce stálo stejně vysoko jako to, které vrhá stíny */
vec2 at(vec3 d){float a=atan(d.x,d.y)-turnS,e=asin(clamp(d.z,-1.,1.));float k=e/(PI*.5);e=e*(1.+HIGH*exp(-pow(max(0.,e-SUNEL)/.55,2.))*smoothstep(0.,SUNEL,e));return vec2(fract(a/(2.*PI)),.5-min(e,PI*.5)/PI);}
vec3 sky(vec3 d){vec2 q=at(vec3(d.xy,max(d.z,.004)));vec3 c=textureLod(dome,q,0.).rgb;return pow(c,vec3(2.2))*1.35;}
vec3 haze(vec3 d){vec3 e=normalize(vec3(d.xy,.045));vec2 q=at(e);vec3 c=pow(textureLod(dome,q,5.5).rgb,vec3(2.2))*1.2;float s=max(0.,dot(normalize(d.xy+1e-5),normalize(sunD.xy)));return mix(c,vec3(.62,.72,.84),.42)*mix(vec3(.92,.98,1.06),vec3(1.24,1.08,.88),s*s*s);}
vec3 film(vec3 c){c*=EXPO;c=max(vec3(0.),c-.004);c=(c*(6.2*c+.5))/(c*(6.2*c+1.7)+.06);return c;}
`;
const GROUND_V = `#version 300 es
precision highp float;layout(location=0) in vec3 g;layout(location=1) in vec2 hh;uniform vec3 org;uniform float size,m,skirt;uniform mat4 VP;out vec3 p;out vec2 uv;
void main(){float h=mix(hh.y,hh.x,m);p=vec3(org.x+g.x*size,org.y-g.y*size,h+org.z-g.z*skirt);p.z-=dot(p.xy,p.xy)/12742000.;uv=g.xy;gl_Position=VP*vec4(p,1.);}`;
const GROUND_F = (a) => `#version 300 es
precision highp float;precision highp sampler2D;in vec3 p;in vec2 uv;out vec4 o;uniform sampler2D A,B,grain;uniform vec3 up,cl;uniform float m,time,eye,rep,mist;${a}
void main(){vec4 t=texture(A,uv);if(m<1.)t=mix(texture(B,up.xy+uv*up.z),t,m);float d=length(p),lit=mix(.42,clamp((t.a-.5)*2.,0.,1.),smoothstep(.45,.5,t.a)),w=1.-smoothstep(.18,.30,t.a);          // průhlednost: 0 = voda, 0,5 až 1 = stín až plné slunce; mezi tím je jen břeh
 vec3 v=p/d,c=t.rgb*t.rgb;
  vec2 q=uv*rep;                                                            // zrnitost je přišitá k dlaždici, aby po zemi neklouzala
  /* zblízka: koruny stromů, tráva a kamení */
  float near=exp(-d/3000.),mid_=exp(-d/16000.);if(mid_>.02&&w<.99){float g=(c.g-c.r)/(c.g+c.r+.002),wood=smoothstep(.0,.08,g),dry_=smoothstep(.0,.35,(c.r-c.b)/(c.r+c.b+.01))*(1.-wood);vec4 a=texture(grain,q),b=texture(grain,q.yx*3.+.37),e=texture(grain,q*.25+.61);
    float bush=smoothstep(.56,.72,texture(grain,q.yx*2.+.13).r)*smoothstep(.40,.56,e.a)*dry_;
    vec4 e2=texture(grain,q.yx*.5+.2);c*=mix(1.,mix(.72+.62*e.g,.36+.42*e2.r+.78*e.g,wood),mid_*.85);lit*=mix(1.,.7+.6*e2.r,mid_*wood*.7);
    c*=mix(1.,mix(.40+1.45*a.g*b.g,.17+1.35*a.r,wood)*(1.-.5*bush),near);lit*=mix(1.,.5+1.*a.r,near*wood);}
  float shade_=1.;{vec2 s=cl.xy+uv*cl.z+vec2(time*.0006,0.);float n=texture(grain,s).b*.62+texture(grain,s*3.+.3).b*.38;shade_=1.-.62*smoothstep(CLOUD,CLOUD+.09,n);}
  vec3 col=c*(SUN*lit*shade_+AMB);
  if(w>.001){vec2 r=vec2(texture(grain,q*3.+time*.004).a-.5,texture(grain,q.yx*3.-time*.0037).a-.5)+.6*vec2(texture(grain,q*12.-time*.011).a-.5,texture(grain,q.yx*13.+time*.012).a-.5);r*=.13/(1.+d/5200.)+.018;vec3 n=normalize(vec3(r,1.)),f=reflect(v,n);f.z=abs(f.z)+.01;float fr=.02+.98*pow(1.-max(0.,dot(-v,n)),5.);
    vec3 e=sky(normalize(f));float g=max(0.,dot(normalize(f),sunD)),far=clamp(d/40000.,0.,1.);col=mix(col,mix(c*(SUN*.55*shade_+AMB*1.3),e,fr)+SUN*shade_*fr*(pow(g,mix(900.,120.,far))*mix(26.,3.5,far)+pow(g,40.)*.25),w);}
  /* vzduch: čím dál a níž, tím hustší opar */
  float zt=max(0.,eye+p.z),mid=(eye+zt)*.5,thick=1.-exp(-pow(d/FOG,1.25)*exp(-mid/3800.));col=mix(col,haze(v),max(thick,mist));
  o=vec4(film(col),1.);}`;
const SKY_F = (a) => `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform mat3 look;uniform vec2 fov;uniform float eye,mist;${a}
void main(){vec3 d=normalize(look*vec3((uv*2.-1.)*fov,1.));float dip=-sqrt(2.*eye/6371000.);vec3 u=vec3(d.xy,d.z-dip);vec3 c=mix(haze(d),sky(normalize(u)),smoothstep(-.004,.13,u.z)*(1.-mist));o=vec4(film(c),1.);}`;

export function program(gl, vs, fs, names) {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); gl.deleteShader(h); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u };
}

/* zrnitost: R = koruny stromů osvětlené ze strany, G = tráva a kamení, B = velké skvrny (stíny mraků), A = vlnky; na okrajích na sebe navazuje */
function grain(gl, sun) {
  const n = 512, d = new Uint8Array(n * n * 4), crown = new Float32Array(n * n), rnd = ((s) => () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; })(7);
  const len = hypot(sun[0], sun[1]), sx = sun[0] / len, sy = sun[1] / len;
  for (let i = 0; i < 9500; i++) { const r = 2 + 3.4 * rnd() ** 2, x = rnd() * n, y = rnd() * n, k = .75 + .4 * rnd(); for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) { const e = hypot(a, b) / r; if (e >= 1) continue; const q = ((floor(y) + b + n) % n) * n + (floor(x) + a + n) % n, z = sqrt(1 - e * e), l = (.42 + .3 * z + .5 * (a * sx + b * sy) / r) * k; if (z * r > (crown[q] % 1) * 6) crown[q] = max(.12, l); } }
  const wave = (f) => { const m = new Float32Array(f * f).map(rnd); return (x, y) => { const u = x * f / n, v = y * f / n, a = floor(u), b = floor(v), p = u - a, q = v - b, s = p * p * (3 - 2 * p), t = q * q * (3 - 2 * q), A = a % f, B = (a + 1) % f, C = (b % f) * f, D = ((b + 1) % f) * f; return (m[C + A] * (1 - s) + m[C + B] * s) * (1 - t) + (m[D + A] * (1 - s) + m[D + B] * s) * t; }; };
  const W = [4, 8, 16, 32, 64, 128, 256].map(wave);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const v = W.map((f) => f(x, y)); d[i * 4] = 255 * min(1, crown[i] || .1); d[i * 4 + 1] = 255 * min(1, .25 + .75 * (.2 * v[3] + .3 * v[4] + .3 * v[5] + .35 * v[6])); d[i * 4 + 2] = 255 * (.5 * v[0] + .27 * v[1] + .15 * v[2] + .08 * v[3]); d[i * 4 + 3] = 255 * (.35 * v[2] + .3 * v[3] + .2 * v[4] + .15 * v[5]); }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t;
}

/* sun = směr ke slunci [východ, sever, vzhůru] */
export async function createLand(gl, { small, signal, sun, look, dome, turn }) {
  const [idx, cells] = await Promise.all([fetch('data/fly/index.json?v=' + V, { signal }).then((r) => r.json()), fetch('data/water/names.json?v=' + V, { signal }).then((r) => r.json()).then((d) => new Set(d.c)).catch(() => new Set())]);
  const N = small ? 64 : 96, TOP = small ? 12 : 13, REACH = small ? 1.45 : 2.1, KEEP = small ? 80 : 170, RES = 512, el = Math.asin(sun[2]);
  const vec = (a) => `vec3(${a.map((v) => v.toFixed(4)).join(',')})`, air = AIR.replace(/HIGH/g, look.lift.toFixed(3)).replace(/SUNEL/g, el.toFixed(4)).replace('EXPO', look.expo.toFixed(3));
  const G = program(gl, GROUND_V, GROUND_F(air).replace(/SUN\*/g, vec(look.sun) + '*').replace(/AMB/g, vec(look.amb)).replace('FOG', look.fog.toFixed(1)).replace(/CLOUD/g, look.cloud.toFixed(3))), SK = program(gl, FULL, SKY_F(air)), B = program(gl, FULL, BAKE), fbo = gl.createFramebuffer(), aniso = gl.getExtension('EXT_texture_filter_anisotropic'), dots = grain(gl, sun), blank = gl.createVertexArray();
  const plain = (d) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d)); return t; }, empty = plain([90, 95, 70, 0]);
  /* společná síť: čtyři čtvrtiny (rodič se kreslí jen tam, kde děti ještě nejsou) a svislý okraj, který zakryje spáry */
  const W = N + 3, grid = new Float32Array(W * W * 3), at = new Uint16Array(W * W * 2); for (let j = 0, i = 0; j < W; j++) for (let k = 0; k < W; k++, i++) { const x = min(N, max(0, k - 1)), y = min(N, max(0, j - 1)); grid.set([x / N, y / N, +(k === 0 || j === 0 || k === W - 1 || j === W - 1)], i * 3); at[i * 2] = x; at[i * 2 + 1] = y; }
  const list = []; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const h = N / 2 + 1; for (let j = b * h; j < (b + 1) * h + 0; j++) for (let k = a * h; k < (a + 1) * h; k++) { const i = j * W + k; list.push(i, i + W, i + 1, i + 1, i + W, i + W + 1); } }
  const gb = gl.createBuffer(), ib = gl.createBuffer(), quarter = list.length / 4; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(list), gl.STATIC_DRAW);
  const all = new Map(), busy = new Set(), want = [], ripe = []; let made = 0, clock = 0, rest = 0;
  const has = (z, x, y) => (z < 5 ? false : inRow(idx[z]?.[y], x));
  function tile(z, x, y) { const k = z + '/' + x + '/' + y; let t = all.get(k); if (!t) { t = { z, x, y, k, state: 0, used: 0, born: 0 }; t.mum = z > 5 ? tile(z - 1, x >> 1, y >> 1) : null; all.set(k, t); } return t; }
  /* výška v síti dlaždice, u okraje se pokračuje stejným sklonem */
  function sample(h, u, v) { const X = u * 256 - .5, Y = v * 256 - .5, a = max(0, min(254, floor(X))), b = max(0, min(254, floor(Y))), p = X - a, q = Y - b, i = b * 256 + a; return max(0, (h[i] * (1 - p) + h[i + 1] * p) * (1 - q) + (h[i + 256] * (1 - p) + h[i + 257] * p) * q); }
  async function fetchTile(t) {
    t.state = 1; busy.add(t); const stop = new AbortController(), s = () => stop.abort(); signal.addEventListener('abort', s); t.stop = stop;
    let L = min(8, t.z); while (L > 5 && !has(L, t.x >> t.z - L, t.y >> t.z - L)) L--; const n = t.z - L, ok = has(L, t.x >> n, t.y >> n), water = [];
    if (t.z >= 9) { const e = 1 / 2 ** t.z, a = lon(t.x * e), b = lon((t.x + 1) * e), c = lat((t.y + 1) * e), d = lat(t.y * e); for (let x = floor(a / 3) * 3; x < b; x += 3) for (let y = floor(c / 3) * 3; y < d; y += 3) if (cells.has(x + '_' + y)) water.push(new URL(`data/water/${x}_${y}.json?v=${V}`, document.baseURI).href); }
    const url = ok ? new URL(`data/fly/${L}/${t.x >> n}_${t.y >> n}.webp?v=${idx.v}`, document.baseURI).href : null;
    const r = await shade({ fly: 1, z: t.z, x: t.x, y: t.y, dem: `${FAR}${t.z}/${t.x}/${t.y}.png`, pic: url, water }, stop.signal); signal.removeEventListener('abort', s); busy.delete(t);
    if (signal.aborted || stop.signal.aborted) { t.state = 0; r.pic?.close(); r.mask?.close(); return; }
    if (r.no || !r.h) { t.fails = (t.fails || 0) + 1; t.state = 0; t.wait = clock + min(20, 2 ** t.fails); rest = clock; r.pic?.close(); r.mask?.close(); return; }
    t.h = r.h; t.pic = r.pic; t.mask = r.mask; t.crop = [(t.x - (t.x >> n << n)) / 2 ** n, (t.y - (t.y >> n << n)) / 2 ** n, 1 / 2 ** n]; t.state = 2; ripe.push(t);
  }
  const tex = (img, w, f, wrap = gl.CLAMP_TO_EDGE) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, f); return t; };
  const ranks = (t) => { const a = []; for (const k of [1, 3, 5]) { let p = t, n = 0; while (n < k && p.mum) { p = p.mum; n++; } const e = 1 / 2 ** n; a.push([p, [(t.x - (p.x << n)) * e, (t.y - (p.y << n)) * e, e]]); } return a; };
  function bake(t) {
    const e = 1 / 2 ** t.z, m = t.mum, H = new Float32Array(W * W * 2); t.hx = tex(null, 0, gl.NEAREST); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 256, 256, 0, gl.RED, gl.FLOAT, t.h);
    let lo = 1e9, hi = 0; for (let i = 0; i < W * W; i++) { const u = at[i * 2] / N, v = at[i * 2 + 1] / N, a = sample(t.h, u, v); H[i * 2] = a; H[i * 2 + 1] = m?.h ? sample(m.h, (t.x & 1) / 2 + u / 2, (t.y & 1) / 2 + v / 2) : a; if (a < lo) lo = a; if (a > hi) hi = a; } t.lo = lo; t.hi = hi;
    t.vao = gl.createVertexArray(); t.vb = gl.createBuffer(); gl.bindVertexArray(t.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, t.vb); gl.bufferData(gl.ARRAY_BUFFER, H, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bindVertexArray(blank);
    const pic = t.pic ? tex(t.pic, 0, gl.LINEAR) : empty, mask = t.mask ? tex(t.mask, 0, gl.LINEAR) : empty; t.pic?.close(); t.mask?.close();
    t.tx = tex(null, 0, gl.LINEAR); gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, RES, RES); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, small ? 6 : 12);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tx, 0); gl.viewport(0, 0, RES, RES); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(B.p); const u = B.u, R = ranks(t);
    [[t.hx, 'H0'], [R[0][0].hx, 'H1'], [R[1][0].hx, 'H2'], [R[2][0].hx, 'H3'], [pic, 'C'], [mask, 'W']].forEach(([x, n], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u[n], i); });
    R.forEach(([, v], i) => gl.uniform3fv(u['T' + (i + 1)], v)); gl.uniform3fv(u.crop, t.crop); gl.uniform1f(u.px, CIRC * cos(lat((t.y + .5) * e) * PI / 180) * e / 256); gl.uniform1f(u.wet, t.mask ? 1 : 0); gl.uniform3i(u.base, t.x, t.y, 13 - t.z); gl.uniform3fv(u.sun, sun); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tx); gl.generateMipmap(gl.TEXTURE_2D); if (pic !== empty) gl.deleteTexture(pic); if (mask !== empty) gl.deleteTexture(mask); gl.bindFramebuffer(gl.FRAMEBUFFER, null); t.pic = t.mask = null; t.state = 3; t.born = clock; made++;
  }
  function drop(t) { t.stop?.abort(); t.pic?.close?.(); t.mask?.close?.(); if (t.hx) gl.deleteTexture(t.hx); if (t.tx) gl.deleteTexture(t.tx); if (t.vb) { gl.deleteBuffer(t.vb); gl.deleteVertexArray(t.vao); } all.delete(t.k); }
  /* co kreslit: plan = [dlaždice, které čtvrtiny] */
  let plan = [], cam = null;
  function walk(t, c) {
    const e = 1 / 2 ** t.z, size = c.metre * e, x0 = (t.x * e - c.u) * c.metre, y1 = -(t.y * e - c.v) * c.metre, dx = max(0, x0, -(x0 + size)), dy = max(0, y1 - size, -y1), d = hypot(dx, dy, c.agl * .8); t.used = c.n; t.far = d;
    const R = size * .74 + 1500, X = x0 + size / 2, Y = y1 - size / 2, Z = (t.lo + t.hi) / 2 - c.z - (X * X + Y * Y) / 12742000; let seen = true; for (const p of c.planes) if (p[0] * X + p[1] * Y + p[2] * Z + p[3] < -R) { seen = false; break; }
    const ask = seen || d < size * .4; if (!ask) return; if (d > 330000) return; let q = 15;
    if (t.z < TOP && d < REACH * size) for (let i = 0; i < 4; i++) { const k = tile(t.z + 1, t.x * 2 + (i & 1), t.y * 2 + (i >> 1)); k.used = c.n; if (k.state === 3) { q &= ~(1 << i); walk(k, c); } else if (!k.state && clock > (k.wait || 0)) want.push([d / size, k]); }
    if (q && seen) plan.push([t, q, x0, y1, size]);
  }
  return {
    get made() { return made; }, get waiting() { return busy.size + ripe.length + want.length; }, get failed() { return rest && clock - rest < 4 && !made; },
    /* v = místo a pohled: u, v (Mercator), z, agl, planes; budget = kolik dlaždic smí upéct */
    update(v, dt, budget) {
      clock += dt; cam = v; plan = []; want.length = 0; const s = 2 ** 5, r = 300000 / v.metre; for (let x = floor((v.u - r) * s); x <= floor((v.u + r) * s); x++) for (let y = floor((v.v - r) * s); y <= floor((v.v + r) * s); y++) { if (y < 0 || y >= s || x < 0) continue; const t = tile(5, x, y); if (t.state === 3) walk(t, v); else { t.used = v.n; if (!t.state && clock > (t.wait || 0)) want.push([-1, t]); } }
      ripe.sort((a, b) => a.z - b.z); while (budget-- > 0 && ripe.length) { const t = ripe.shift(); if (all.get(t.k) === t) bake(t); }
      want.sort((a, b) => a[0] - b[0]); const room = (small ? 6 : 10) - busy.size - max(0, ripe.length - 4); for (let i = 0; i < min(room, want.length); i++) fetchTile(want[i][1]).catch(() => {});
      if (all.size > KEEP) { const old = [...all.values()].filter((t) => t.used < v.n - 40 && t.z > 5 && t.state !== 1 && !kidsOf(t)).sort((a, b) => a.used - b.used); for (const t of old.slice(0, all.size - KEEP)) drop(t); }
    },
    draw(VP, look3, fov, time, mist = 0) {
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, dome); gl.bindVertexArray(blank); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(G.p); const u = G.u; gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform1i(u.A, 0); gl.uniform1i(u.B, 1); gl.uniform1i(u.dome, 2); gl.uniform1i(u.grain, 3); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, dots); gl.uniform3fv(u.sunD, sun); gl.uniform1f(u.turnS, turn); gl.uniform1f(u.time, time); gl.uniform1f(u.eye, cam.z);
      gl.uniform1f(u.mist, mist); plan.sort((a, b) => a[0].far - b[0].far);
      for (const [t, q, x, y, size] of plan) {
        const m = t.mum ? min(1, (clock - t.born) / .7) : 1, s = m * m * (3 - 2 * m); gl.uniform3f(u.org, x, y, -cam.z); gl.uniform1f(u.size, size); gl.uniform1f(u.m, s); gl.uniform1f(u.skirt, size * .02 + 30); gl.uniform1f(u.rep, 4 * 2 ** (13 - t.z)); { const k = 2 ** (t.z - 10); gl.uniform3f(u.cl, (t.x % max(1, k)) / k, (t.y % max(1, k)) / k, 1 / k); } gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tx); if (s < 1) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t.mum.tx); gl.uniform3f(u.up, (t.x & 1) / 2, (t.y & 1) / 2, .5); }
        gl.bindVertexArray(t.vao); if (q === 15) gl.drawElements(gl.TRIANGLES, list.length, gl.UNSIGNED_SHORT, 0); else for (let i = 0; i < 4; i++) if (q >> i & 1) gl.drawElements(gl.TRIANGLES, quarter, gl.UNSIGNED_SHORT, i * quarter * 2);
      }
      gl.bindVertexArray(blank); gl.useProgram(SK.p); gl.depthFunc(gl.LEQUAL); gl.uniform1i(SK.u.dome, 2); gl.uniform3fv(SK.u.sunD, sun); gl.uniform1f(SK.u.turnS, turn); gl.uniform1f(SK.u.eye, max(1, cam.z)); gl.uniform1f(SK.u.mist, mist); gl.uniformMatrix3fv(SK.u.look, false, look3); gl.uniform2fv(SK.u.fov, fov); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);
    },
    /* výška země v daném místě podle nejpodrobnější dlaždice, která už je */
    ground(u, v) { for (let z = TOP; z >= 5; z--) { const n = 2 ** z, x = floor(u * n), y = floor(v * n), t = all.get(z + '/' + x + '/' + y); if (t?.h) return sample(t.h, u * n - x, v * n - y); } return 0; },
    get stats() { return { all: all.size, plan: plan.length, busy: busy.size, ripe: ripe.length, want: want.length, made, z: Math.max(0, ...plan.map((p) => p[0].z)) }; },
    dispose() { for (const t of [...all.values()]) drop(t); }
  };
  function kidsOf(t) { for (let i = 0; i < 4; i++) if (all.has((t.z + 1) + '/' + (t.x * 2 + (i & 1)) + '/' + (t.y * 2 + (i >> 1)))) return true; return false; }
}
