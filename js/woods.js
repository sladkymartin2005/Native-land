/* Stromy pod letícím orlem: skeny skutečných stromů (scripts/fly/trees.py) předem vykreslené z osmi stran a ze čtyř výšek pod stejným sluncem, jaké svítí při letu.
   Stojí tam, kde je les podle družice; druh podle kraje a nadmořské výšky. S dálkou řídnou a přebírá je porost seshora v js/land.js. */
import { V } from 'nl/core';
import { program } from 'nl/land';
import { LAKE } from 'nl/village';

const { min, max, floor, hypot, ceil } = Math, KINDS = ['fir', 'firb', 'pine', 'aspen', 'maple', 'oak', 'bush'], LOTS = 8, SIDE = 32;          // dlaždice se dělí na 8 × 8 lánů po 32 × 32 stromech, rozestup asi 7 m
/* který strom kde stojí: společné pro stromy i jejich stíny; org = severozápadní roh dlaždice vůči kameře, uv = místo v dlaždici */
const HEAD = (a) => `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;layout(location=1) in vec4 seed;
uniform mat4 VP;uniform vec4 site;uniform vec3 org,cell_,clouds_;uniform float size,range,tall,LEAF;uniform ivec3 lot;uniform sampler2D HX,A,MA;uniform vec4 box[7],dim[7];uniform vec3 mean[7],turn_;uniform vec4 mix_,town;${LAKE}${a}
float hash(uvec2 p){uint h=p.x*374761393u+p.y*668265263u;h=(h^(h>>13))*1274126177u;return float((h^(h>>16))&65535u)/65535.;}
float high(vec2 p){vec2 q=p*256.-.5;ivec2 i=clamp(ivec2(floor(q)),0,254);vec2 f=clamp(q-vec2(i),-6.,7.);return mix(mix(texelFetch(HX,i,0).r,texelFetch(HX,i+ivec2(1,0),0).r,f.x),mix(texelFetch(HX,i+ivec2(0,1),0).r,texelFetch(HX,i+1,0).r,f.x),f.y);}
`;
const PICK = `gl_Position=vec4(2.,2.,2.,1.);uvec2 id=uvec2(seed.xy)+uvec2(lot.xy)*${SIDE}u+uvec2(lot.z*977,lot.z*331);float h1=hash(id),h2=hash(id+7919u),h3=hash(id+104729u),h4=hash(id+15485u);
 vec2 uv=(vec2(lot.xy)+(seed.xy+vec2(h1,h2)*.86+.07)/${SIDE}.)/${LOTS}.;vec4 w=textureLod(MA,uv,0.),t=textureLod(A,uv,1.);if(t.a<.45)return;int s;float big,d;vec3 p;
 vec2 xy=org.xy+uv*vec2(size,-size);vec4 lake;if(ours(xy,lake)&&lake.r<2.)return;          // ve vodě, kterou ukazuje osada, stromy nerostou
 /* v okolí osady roste její vlastní les */
 if(site.w>0.){float r=distance(xy,site.xy);if(r<1500.&&h2>smoothstep(1200.,1500.,r))return;}
 float canopy=w.r*.93,shrubs=w.b*.34+.02;
 bool tree=h3<canopy;
 bool bush=!tree&&h3<shrubs&&w.g<.5&&w.a<.3;
 if(!tree&&!bush)return;
 /* v zimním okolí osady jsou nízké keře pod sněhem */
 if(bush&&town.z<0.){vec2 g=xy-town.xy;if(-town.z*(1.-smoothstep(13000.,30000.,length(g)+(textureLod(grain,g/41000.,0.).r-.5)*26000.))>.3)return;}
 float h=high(uv);p=vec3(xy,h+org.z);p.z-=dot(p.xy,p.xy)/12742000.;
 d=length(p);float reach=bush?range*.3:range;
 /* s dálkou stromů ubývá, každý se napřed plynule zmenší */
 float grow=clamp((1.-smoothstep(.55,1.,d/reach)-seed.z)*5.,0.,1.);if(grow<=0.)return;
 /* kolem osady stejný les jako u ní */
 float own_=turn_.z*(1.-smoothstep(1500.,9000.,distance(xy,turn_.xy))),pine_=mix_.y<0.?tall:mix(tall,mix_.y,own_);
 float leafy=LEAF*(1.-smoothstep(.0,.35,h1-.62)*.3);if(mix_.x>=0.)leafy=mix(leafy,mix_.x,own_);vec2 kin=mix_.x<0.?vec2(.66,.86):mix(vec2(.66,.86),mix_.zw,own_);if(bush)s=6;else if(h4<leafy)s=h2<kin.x?5:h2<kin.y?4:3;else s=h2<.05?3:h1<pine_?2:h2<.62?0:1;
 big=(bush?.35+.55*h1:.50+.80*h1*h2+.30*h3)*grow*(bush?1.:mix(1.,.55,smoothstep(.55,.95,w.g))*cell_.z);p.z-=.5;
 vec4 D=dim[s],b=box[s];`;
/* políčko obrázku: směr pohledu a výška pohledu */
const CELL = `vec2 cell(int s,vec4 b,int row,int i,vec2 c){vec2 o=b.xy;if(s==6){o.x+=float(row&1)*8.*b.z;o.y+=float(row>>1)*b.w;}else o.y+=float(row)*b.w;return o+(vec2(float(i%8),0.)+c)*b.zw;}
`;
const VERT = (a) => HEAD(a) + `layout(location=0) in vec2 k;flat out vec4 at_,cut_,form;out vec2 lc;out vec4 lit;flat out vec3 tint;out vec3 mistC;out vec2 lm;flat out vec4 dye;uniform vec4 dyes[9];${CELL}void main(){${PICK}
 vec3 v=normalize(p),r=normalize(vec3(v.y,-v.x,0.)),up=cross(r,v);vec2 q=k-vec2(.5);vec3 P=p+vec3(0.,0.,D.z*big)+r*q.x*D.x*big+up*q.y*D.y*big;gl_Position=VP*vec4(P,1.);
 /* který obrázek: směr pohledu mezi dvěma nejbližšími, výška pohledu s malým rozptylem, aby se nepřepínaly všechny najednou */
 float az=fract(atan(v.x,v.y)/6.2831853)*8.,e=degrees(asin(clamp(-v.z,-1.,1.)))+(h4-.5)*9.;int i=int(az),row=e<17.?0:e<36.?1:e<57.?2:3;float f=smoothstep(.25,.75,fract(az)),ce=sqrt(max(0.,1.-v.z*v.z));lc=(k-.5)*.98;lm=(lc*D.xy*big+vec2(h1,h2)*31.)/8.5;at_=vec4(cell(s,b,row,i,vec2(0.)),cell(s,b,row,i+1,vec2(0.)));cut_=vec4(b.zw,f,s==4||s==5?1.:s==3?.55:0.);form=vec4(.16*D.w*ce/D.y,(.36*D.w*ce-.42*D.x*v.z)/D.y,h2,s>5?.77:s==2?.78:.71);          // form.w = od jakého podílu modré je bod kmen, ne listí
 /* odstín podle družice; borovice si drží svůj olivový (u světlých míst by se složky barvy ořízly a zbyla by šedá), jehličnany nejsou nikdy světlejší než ve webkameře.
    Osamělý listnáč na světlé zemi má jas stromu, ne té země */
 vec3 g=t.rgb*t.rgb;g=mix(g,vec3(min(g.r,g.g*(s>5?.90:s>2?.70:.72)),g.g,min(g.b,g.g*(s>5?.44:s>2?.12:.55))),s>2&&s<6?.92:.8);if(s==2)g=mix(g,vec3(.915,1.144,.389)*dot(g,vec3(.3,.6,.1)),.8);g*=1.3/max(.01,dot(g,vec3(.3,.6,.1)))*clamp(dot(g,vec3(.3,.6,.1)),.020,s>2&&s<6?mix(.050,.10,smoothstep(.15,.65,w.r)):.10);tint=mix(vec3(1.),g/mean[s],.84);if(s==2)tint*=min(1.,1.6/max(tint.r,max(tint.g,tint.b)));else tint=clamp(tint,.3,s>2?2.8:2.1);tint*=(s>2?1.:.86)*(.60+.74*h3)*vec3(1.+.36*(h2-.5),1.,1.-.24*(h2-.5));
 /* kolem osad s podzimním lesem jsou obarvené i stromy v krajině, s dálkou jich ubývá */
 dye=vec4(0.);if(s>2&&s<6&&own_>0.){vec4 c=dyes[(s-3)*3+int(hash(id+39119u)*2.999)];if(hash(id+52361u)<c.a*own_){float l=.85+.30*h3;dye=vec4(c.rgb*vec3(l,l*(.85+.30*h2),1.),.72+.28*h1);}}
 lit=vec4(smoothstep(.0,.16,(t.a-.5)*2.)*cloud(clouds_.xy+uv*clouds_.z),air(d,p.z),pow(max(0.,dot(normalize(v.xy),normalize(sunD.xy))),1.5)*.24,smoothstep(0.,.5,k.y));mistC=haze(v);}`;
/* stín stromu na zemi: tentýž obrázek, jak ho vidí slunce, položený na skutečný svah ve čtyřech dílcích. V hustém lese je stín už v barvě země */
const CAST_V = (a) => HEAD(a) + `out vec2 tc;out float dark;${CELL}void main(){vec2 k=vec2(gl_VertexID&1,float(gl_VertexID>>1)/4.);${PICK}
 float far=min(range,${'CASTS'});dark=smoothstep(.02,.30,(t.a-.5)*2.)*(1.-smoothstep(.35,.80,w.r))*(1.-smoothstep(.6,1.,d/far))*grow*(1.-air(d,p.z))*smoothstep(.45,.95,cloud(clouds_.xy+uv*clouds_.z));if(dark<.02)return;
 vec3 v=-sunD,r=normalize(vec3(v.y,-v.x,0.)),up=cross(r,v);vec2 q=k-vec2(.5);vec3 P=vec3(0.,0.,D.z*big-.5)+r*q.x*D.x*big+up*q.y*D.y*big;vec2 g=P.xy+v.xy*P.z/sunD.z;float z=high(uv+vec2(g.x,-g.y)/size)-h;g=P.xy+v.xy*(P.z-z)/sunD.z;z=high(uv+vec2(g.x,-g.y)/size)-h;
 P=vec3(p.xy+g,p.z+.5+z+.2);vec4 O=VP*vec4(P,1.),B=VP*vec4(P*(1.-min(.2,2.6/length(P))),1.);O.z=B.z/B.w*O.w;gl_Position=O;
 int i=int(fract(atan(v.x,v.y)/6.2831853)*8.+.5);tc=cell(s,b,2,i,vec2(k.x,1.-k.y)*.98+.01);}`;
const CAST_F = `#version 300 es
precision highp float;in vec2 tc;in float dark;out vec4 o;uniform sampler2D T;
void main(){float a=smoothstep(.10,.75,texture(T,tc,1.).a)*dark;if(a<.01)discard;o=vec4(mix(vec3(1.),vec3(.44,.49,.53),a),1.);}`;
const FRAG = (a) => `#version 300 es
precision highp float;precision highp sampler2D;flat in vec4 at_,cut_,form;in vec2 lc;in vec4 lit;flat in vec3 tint;in vec3 mistC;in vec2 lm;flat in vec4 dye;out vec4 o;uniform sampler2D T,L;uniform mediump sampler2DArray G;${a}
void main(){vec2 q=lc;float k=cut_.w,part=1.;
 /* koruna listnáče: jednotlivé shluky větví, mezi nimi na okraji výkroj a uvnitř stín; každý strom má jiný obrys (totéž dělá js/sprout.js u osad) */
 if(k>0.){vec2 m=vec2(0.,form.x),c=(lc-m)/vec2(.42,form.y);float r=dot(c,c)+1e-4,w=2.*c.x*c.y/r,th=atan(c.y,c.x)+form.z*6.2832,a=1.-abs(sin(th*2.5+.9*sin(th+form.z*19.))),b=1.-abs(sin(th*5.5+form.z*31.+1.4*r));a*=a;b*=b;part=1.-k*smoothstep(.10,.70,r)*(.40*a+.24*b);q=m+(lc-m)*(1.+k*smoothstep(.12,.75,r)*(.04*w*w+.07*(1.+sin(th*2.+form.z*23.))+.06*(1.+sin(th*3.+form.z*41.))+.04*(1.+sin(3.4*c.x+2.6*c.y+form.z*47.))+.20*a+.11*b));}
 vec2 z=clamp(q,-.49,.49),g=vec2(z.x+.5,.5-z.y)*cut_.xy,dx=dFdx(lc)*cut_.xy,dy=dFdy(lc)*cut_.xy;vec4 a=vec4(0.);float s=0.;vec3 n=vec3(0.);
 /* mezi dvěma snímky se míchá jen v polovině směrů, jinde se druhý vůbec nečte */
 if(cut_.z<.99){vec2 u=at_.xy+g;a=textureGrad(T,u,dx,dy);s=textureGrad(L,u,dx,dy).r;n=textureGrad(T,u,dx*6.,dy*6.).rgb;}
 if(cut_.z>.01){vec2 u=at_.zw+g;a=mix(a,textureGrad(T,u,dx,dy),cut_.z);s=mix(s,textureGrad(L,u,dx,dy).r,cut_.z);n=mix(n,textureGrad(T,u,dx*6.,dy*6.).rgb,cut_.z);}
 a.a*=step(abs(q.x-z.x)+abs(q.y-z.y),.004);
 /* strom blíž, než na co stačí jeho obrázek: listy a jejich shluky dokreslí sken porostu */
 float leaf=1.-smoothstep(form.w,form.w+.09,a.b/max(a.g,.01)),zoom=clamp(-log2(max(length(dx),length(dy))*SIZE)*.75,0.,1.)*leaf,fine=1.;vec2 mx=dFdx(lm),my=dFdy(lm);if(zoom>.02){float v=textureGrad(G,vec3(lm,7.),mx*.75,my*.75).g,y=textureGrad(G,vec3(lm.yx*.27+.31,7.),mx.yx*.27,my.yx*.27).g;v=v*v*4.*(.45+2.2*y*y);a.a+=(v-1.)*.42*zoom;fine=mix(1.,clamp(.10+.95*v,.20,2.1),zoom);}
 float e=(a.a-.42)/max(fwidth(a.a),.02)+.5;if(e<.08)discard;s*=s*4.;
 /* škvíry mezi větvemi jsou tmavší než okolí; kmen si nechá svou barvu */
 const vec3 Y=vec3(.3,.6,.1);float rel=dot(a.rgb*a.rgb,Y)/max(.0004,dot(n*n,Y));
 vec3 c=a.rgb*a.rgb*.4*mix(vec3(.8),tint,leaf)*part*fine*clamp(.45+.60*rel,.45,1.4);c=mix(vec3(dot(c,Y))*mix(vec3(.92,.86,.76),vec3(1.),leaf),c,mix(.30,.90,leaf));if(dye.a>0.)c=mix(c,dye.rgb*(dye.r>1.9?.74*mix(vec3(.80,.50,.60),vec3(1.05,1.18,1.),smoothstep(.40,1.45,rel)):vec3(1.))*dot(c,Y),dye.a*leaf);c*=(AMB*(.92+.30*(1.-lit.x))+SUN*lit.x*(vec3(s)+lit.z*leaf*vec3(1.,1.08,.50)))*mix(.78,1.,lit.w);o=vec4(film(mix(c,mistC,lit.y)),clamp(e,0.,1.));}`;

export async function createWoods(gl, { small, signal, air, fill, sun, turn }) {
  const get = (f) => fetch('media/fly/' + f + '?v=' + V, { signal }).then((r) => { if (!r.ok) throw Error(f + ' ' + r.status); return r; }), e = small ? '-m' : '', raw = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
  const [map, a, b] = await Promise.all([get('trees.json').then((r) => r.json()), get(`trees${e}.webp`).then((r) => r.blob()).then((x) => createImageBitmap(x, raw)), get(`trees-s${e}.webp`).then((r) => r.blob()).then((x) => createImageBitmap(x, raw))]);
  const tex = (im, f, k) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, f, k, gl.UNSIGNED_BYTE, im); im.close(); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); return t; };
  const T = tex(a, gl.RGBA8, gl.RGBA), L = tex(b, gl.R8, gl.RED), P = program(gl, VERT(fill(air)), fill(FRAG(air)).replace('SIZE', `${map.h * (small ? .5 : 1)}.`)), C = program(gl, CAST_V(fill(air)).replace('CASTS', small ? '700.' : '1400.'), CAST_F), u = P.u, n = SIDE * SIDE; let range = small ? 2200 : 3900;
  /* pořadí stromů v lánu je zamíchané, takže když se jich nakreslí jen část, zbydou rovnoměrně rozházené */
  let s = 5; const rnd = () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; }, seeds = new Float32Array(n * 4), order = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } order.forEach((v, i) => seeds.set([v % SIDE, floor(v / SIDE), i / n, 0], i * 4));
  const vao = gl.createVertexArray(), q = gl.createBuffer(), sb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1); gl.bindVertexArray(null);
  const box = [], dim = [], mean = []; for (const k of KINDS) { const m = map.kinds[k] || map.kinds.fir; box.push(m.x / map.w, m.y / map.h, m.w / map.w, m.h / map.h); dim.push(m.size[0], m.size[1], m.size[2], m.size[3]); mean.push(...m.mean.map((v) => max(.004, v))); }
  /* stíny potřebují jen semínka, rohy si spočítají samy */
  const cao = gl.createVertexArray(); gl.bindVertexArray(cao); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1); gl.bindVertexArray(null);
  let count = 0;
  return {
    get count() { return count; }, ease() { range *= .6; },
    draw({ plan, cam, day, put, cell, clouds, TOP, broad, pines, camp }) {
      count = 0; const near = plan.filter(([t]) => t.z >= TOP - 1 && t.far < range); if (!near.length) return;
      const pass = ({ p, u }, reach, vertices) => {
        gl.useProgram(p); day(u); camp.autumn(u); camp.tone(u); camp.lake(u); gl.uniform4fv(u.site, camp.site); put(9, T); put(10, L); gl.uniform1i(u.T, 9); if (u.L) gl.uniform1i(u.L, 10); if (u.G) gl.uniform1i(u.G, 13); gl.uniform1i(u.A, 0); gl.uniform1i(u.MA, 4); gl.uniform1i(u.HX, 8); gl.uniform1f(u.range, range); gl.uniform4fv(u['box[0]'], box); gl.uniform4fv(u['dim[0]'], dim); if (u['mean[0]']) gl.uniform3fv(u['mean[0]'], mean);
        for (const [t, quarters, x, y, size] of near) {
          if (t.far > reach) continue; const lots = LOTS, step = size / lots, z = (t.lo + t.hi) / 2 - cam.z, half = (t.hi - t.lo) / 2; let ready = false;
          for (let j = 0; j < lots; j++) for (let i = 0; i < lots; i++) {
            if (!(quarters >> ((i >= lots / 2) + 2 * (j >= lots / 2)) & 1)) continue; const X = x + (i + .5) * step, Y = y - (j + .5) * step, d = max(0, hypot(X, Y, max(0, -(t.hi - cam.z))) - step * .71); if (d > reach) continue; const w = (j * lots + i) * 4; if (t.sown && t.sown[w] < 3 && (d > range * .3 || t.sown[w + 2] < 8)) continue;          // kde nic neroste, nic se nepočítá
            const R = step * .72 + half + 25; if (cam.planes.some((p) => p[0] * X + p[1] * Y + p[2] * z + p[3] < -R)) continue;
            if (!ready) { ready = true; put(0, t.tx); put(4, t.mx); put(8, t.hx); gl.uniform3fv(u.clouds_, clouds(t)); gl.uniform3f(u.org, x, y, -cam.z); gl.uniform3f(u.cell_, 0, 0, max(.45, min(1.05, size * 2 ** (t.z - 14) / 1750))); gl.uniform1f(u.size, size); gl.uniform1f(u.LEAF, broad(t)); gl.uniform1f(u.tall, pines(t)); }
            const k = max(0, 1 - max(0, d / range - .55) / .45), m = ceil(n * min(1, k * k * (3 - 2 * k) + .02)); gl.uniform3i(u.lot, i, j, (t.x * 7 + t.y * 13) % 1024); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, vertices, m); count += m;
          }
        }
      };
      /* napřed stíny: jen ztmaví, co už je nakreslené, takže padnou i na trávu */
      gl.bindVertexArray(cao); gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.depthMask(false); pass(C, min(range, small ? 700 : 1400), 10); gl.depthMask(true); gl.disable(gl.BLEND); count = 0;
      gl.bindVertexArray(vao); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); pass(P, range, 4); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.bindVertexArray(null);
    },
    dispose() { gl.deleteTexture(T); gl.deleteTexture(L); gl.deleteBuffer(q); gl.deleteBuffer(sb); gl.deleteVertexArray(vao); gl.deleteVertexArray(cao); gl.deleteProgram(P.p); gl.deleteProgram(C.p); }
  };
}
