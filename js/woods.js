/* Stromy pod letícím orlem: skeny skutečných stromů (scripts/fly/trees.py) předem vykreslené z osmi stran a ze čtyř výšek pod stejným sluncem, jaké svítí při letu.
   Stojí tam, kde je les podle družice; druh podle kraje a nadmořské výšky. S dálkou řídnou a přebírá je porost seshora v js/land.js. */
import { V } from 'nl/core';
import { program } from 'nl/land';

const { min, max, floor, hypot, PI, ceil } = Math, KINDS = ['fir', 'firb', 'pine', 'aspen', 'maple', 'oak', 'bush'], LOTS = 8, SIDE = 32;          // dlaždice se dělí na 8 × 8 lánů po 32 × 32 stromech, rozestup asi 7 m
const VERT = (a) => `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;layout(location=0) in vec2 k;layout(location=1) in vec4 seed;
uniform mat4 VP;uniform vec4 site,grove[96],rim;uniform bool planted;uniform vec3 org,cell_;uniform float size,range,tall,LEAF,cloudy;uniform ivec3 lot;uniform sampler2D HX,A,MA;uniform vec4 box[7],dim[7];uniform vec3 mean[7];out vec4 ta,tb;out vec4 lit;out vec3 tint,mistC;${a}
float hash(uvec2 p){uint h=p.x*374761393u+p.y*668265263u;h=(h^(h>>13))*1274126177u;return float((h^(h>>16))&65535u)/65535.;}
float high(vec2 p){vec2 q=clamp(p*256.-.5,0.,254.999),f=fract(q);ivec2 i=ivec2(q);return mix(mix(texelFetch(HX,i,0).r,texelFetch(HX,i+ivec2(1,0),0).r,f.x),mix(texelFetch(HX,i+ivec2(0,1),0).r,texelFetch(HX,i+1,0).r,f.x),f.y);}
void main(){gl_Position=vec4(2.,2.,2.,1.);uvec2 id=uvec2(seed.xy)+uvec2(lot.xy)*${SIDE}u+uvec2(lot.z*977,lot.z*331);float h1=hash(id),h2=hash(id+7919u),h3=hash(id+104729u),h4=hash(id+15485u);
 vec2 uv=vec2(0.);vec4 t=vec4(.26,.32,.18,.92);vec3 p;int s;float big,d,local=0.;
 if(planted){
   vec4 plant=grove[gl_InstanceID];p=site.xyz+vec3(plant.xy,0.);
   s=int(plant.w);big=plant.z;d=length(p);
 }else{
 uv=(vec2(lot.xy)+(seed.xy+vec2(h1,h2)*.86+.07)/${SIDE}.)/${LOTS}.;vec4 w=textureLod(MA,uv,0.);t=textureLod(A,uv,1.);if(t.a<.45)return;
 vec2 xy=org.xy+uv*vec2(size,-size);
 float canopy=w.r*.93,shrubs=w.b*.34+.02;
 if(site.w>0.){
   float edge=distance(xy,site.xy)-site.w;
   if(edge<7.)return;
   if(edge<145.){
     // Překryv s místním porostem, dál postupně převáží družicové snímky.
     // Horní patro se vyhne skalním stěnám, sněhu a otevřenému břehu.
     local=1.-smoothstep(27.,145.,edge);
     float free=(1.-smoothstep(.15,.55,w.g))*(1.-smoothstep(.05,.4,w.a));
     if(rim.x<0.)canopy*=1.-local;
     else canopy=max(canopy,local*rim.x*free*smoothstep(8.,25.,edge));
     shrubs=mix(shrubs,max(rim.y,shrubs),local);
     if(rim.w<0.)shrubs*=1.-local;
   }
 }
 bool tree=h3<canopy;
 bool bush=!tree&&h3<mix(shrubs,canopy+(1.-canopy)*shrubs,local)&&w.g<.5&&w.a<.3;
 if(!tree&&!bush)return;
 float h=high(uv);p=vec3(xy,h+org.z);p.z-=dot(p.xy,p.xy)/12742000.;
 d=length(p);float reach=bush?range*.3:range;
 /* s dálkou stromů ubývá, každý se napřed plynule zmenší */
 float grow=clamp((1.-smoothstep(.55,1.,d/reach)-seed.z)*5.,0.,1.);if(grow<=0.)return;
 float leafy=mix(LEAF,rim.z,local)*(1.-smoothstep(.0,.35,h1-.62)*.3);if(bush)s=6;else if(h4<leafy)s=h2<.66?5:h2<.86?4:3;else s=h2<.05?3:h1<tall?2:h2<.62?0:1;
 big=(bush?.35+.55*h1:.50+.80*h1*h2+.30*h3)*grow*(bush?1.:mix(1.,.55,smoothstep(.55,.95,w.g))*cell_.z);p.z-=.5;
 if(site.w>0.)p.z=mix(site.z-.35,p.z,smoothstep(site.w+26.,site.w+95.,distance(p.xy,site.xy)));
 }
 vec4 D=dim[s],b=box[s];
 vec3 v=normalize(p),r=normalize(vec3(v.y,-v.x,0.)),up=cross(r,v);vec2 q=k-vec2(.5);vec3 P=p+vec3(0.,0.,D.z*big)+r*q.x*D.x*big+up*q.y*D.y*big;gl_Position=VP*vec4(P,1.);
 /* který obrázek: směr pohledu mezi dvěma nejbližšími, výška pohledu s malým rozptylem, aby se nepřepínaly všechny najednou */
 float az=fract(atan(v.x,v.y)/6.2831853)*8.,e=degrees(asin(clamp(-v.z,-1.,1.)))+(h4-.5)*9.;int i=int(az),row=e<17.?0:e<36.?1:e<57.?2:3;float f=smoothstep(.25,.75,fract(az));vec2 c=vec2(k.x,1.-k.y)*.98+.01,o=b.xy;
 if(s==6){o.x+=float(row&1)*8.*b.z;o.y+=float(row>>1)*b.w;}else o.y+=float(row)*b.w;ta=vec4(o+(vec2(float(i%8),0.)+c)*b.zw,f,0.);tb=vec4(o+(vec2(float((i+1)%8),0.)+c)*b.zw,0.,0.);
 vec3 g=t.rgb*t.rgb;g*=1.3/max(.01,dot(g,vec3(.3,.6,.1)))*clamp(dot(g,vec3(.3,.6,.1)),.020,.10);tint=clamp(mix(vec3(1.),g/mean[s],.84),.3,2.8)*(.60+.74*h3)*vec3(1.+.36*(h2-.5),1.,1.-.24*(h2-.5));
 if(planted)tint=vec3(.92,.93,.76)*(.80+.36*h3)*vec3(.87+.25*h2,1.,1.12-.26*h2);
 else tint=mix(tint,vec3(.92,.93,.76)*(.74+.44*h3),local*.64);
 lit=vec4(smoothstep(.0,.16,(t.a-.5)*2.)*cloud(cell_.xy+uv*cloudy),air(d,p.z),d,smoothstep(0.,.5,k.y));if(planted)lit.x=.87;mistC=haze(v);}`;
const FRAG = (a) => `#version 300 es
precision highp float;precision highp sampler2D;in vec4 ta,tb;in vec4 lit;in vec3 tint,mistC;out vec4 o;uniform sampler2D T,L;${a}
void main(){vec4 a=mix(texture(T,ta.xy),texture(T,tb.xy),ta.z);float e=(a.a-.42)/max(fwidth(a.a),.02)+.5;if(e<.08)discard;float s=mix(texture(L,ta.xy).r,texture(L,tb.xy).r,ta.z);s*=s*4.;
 vec3 c=a.rgb*a.rgb*.4*tint;c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.80);c*=(AMB*1.15+SUN*s*lit.x)*mix(.78,1.,lit.w);o=vec4(film(mix(c,mistC,lit.y)),clamp(e,0.,1.));}`;

export async function createWoods(gl, { small, signal, air, fill, sun, turn }) {
  const get = (f) => fetch('media/fly/' + f + '?v=' + V, { signal }).then((r) => { if (!r.ok) throw Error(f + ' ' + r.status); return r; }), e = small ? '-m' : '', raw = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
  const [map, a, b] = await Promise.all([get('trees.json').then((r) => r.json()), get(`trees${e}.webp`).then((r) => r.blob()).then((x) => createImageBitmap(x, raw)), get(`trees-s${e}.webp`).then((r) => r.blob()).then((x) => createImageBitmap(x, raw))]);
  const tex = (im, f, k) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, f, k, gl.UNSIGNED_BYTE, im); im.close(); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); return t; };
  const T = tex(a, gl.RGBA8, gl.RGBA), L = tex(b, gl.R8, gl.RED), P = program(gl, VERT(fill(air)), fill(FRAG(air))), u = P.u, n = SIDE * SIDE; let range = small ? 2200 : 3900;
  /* pořadí stromů v lánu je zamíchané, takže když se jich nakreslí jen část, zbydou rovnoměrně rozházené */
  let s = 5; const rnd = () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; }, seeds = new Float32Array(n * 4), order = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } order.forEach((v, i) => seeds.set([v % SIDE, floor(v / SIDE), i / n, 0], i * 4));
  const vao = gl.createVertexArray(), q = gl.createBuffer(), sb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1); gl.bindVertexArray(null);
  const box = [], dim = [], mean = []; for (const k of KINDS) { const m = map.kinds[k] || map.kinds.fir; box.push(m.x / map.w, m.y / map.h, m.w / map.w, m.h / map.h); dim.push(m.size[0], m.size[1], m.size[2], m.size[3]); mean.push(...m.mean.map((v) => max(.004, v))); }
  let count = 0;
  return {
    get count() { return count; }, ease() { range *= .6; },
    draw({ plan, cam, day, put, cell, TOP, broad, pines, grove, rim, site }) {
      count = 0; const near = plan.filter(([t]) => t.z >= TOP - 1 && t.far < range); if (!near.length && !(grove?.length && plan.length)) return;
      gl.useProgram(P.p); day(u); gl.uniform4fv(u.rim,rim); gl.bindVertexArray(vao); put(9, T); put(10, L); gl.uniform1i(u.T, 9); gl.uniform1i(u.L, 10); gl.uniform1i(u.A, 0); gl.uniform1i(u.MA, 4); gl.uniform1i(u.HX, 8); gl.uniform1f(u.range, range); gl.uniform4fv(u['box[0]'], box); gl.uniform4fv(u['dim[0]'], dim); gl.uniform3fv(u['mean[0]'], mean); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      if (grove?.length && plan.length) {
        const [t] = plan[0]; put(0,t.tx); put(4,t.mx); put(8,t.hx);
        gl.uniform1i(u.planted,1); gl.uniform4fv(u['grove[0]'],grove);
        gl.uniform3i(u.lot,0,0,13); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,grove.length/4);
        gl.uniform1i(u.planted,0);
      }
      for (const [t, quarters, x, y, size] of near) {
        const lots = LOTS, step = size / lots, z = (t.lo + t.hi) / 2 - cam.z, half = (t.hi - t.lo) / 2; let ready = false;
        for (let j = 0; j < lots; j++) for (let i = 0; i < lots; i++) {
          if (!(quarters >> ((i >= lots / 2) + 2 * (j >= lots / 2)) & 1)) continue; const X = x + (i + .5) * step, Y = y - (j + .5) * step, d = max(0, hypot(X, Y, max(0, -(t.hi - cam.z))) - step * .71); if (d > range) continue; const w = (j * lots + i) * 4; if (t.sown && !(site[3] && hypot(X-site[0],Y-site[1])<site[3]+145+step*.72) && t.sown[w] < 3 && (d > range * .3 || t.sown[w + 2] < 8)) continue;          // kde nic neroste, nic se nepočítá
          const R = step * .72 + half + 25; if (cam.planes.some((p) => p[0] * X + p[1] * Y + p[2] * z + p[3] < -R)) continue;
          if (!ready) { ready = true; put(0, t.tx); put(4, t.mx); put(8, t.hx); const c = cell(t); gl.uniform3f(u.org, x, y, -cam.z); gl.uniform3f(u.cell_, c[0] * .5, c[1] * .5, max(.45, min(1.05, size * 2 ** (t.z - 14) / 1750))); gl.uniform1f(u.size, size); gl.uniform1f(u.LEAF, broad(t)); gl.uniform1f(u.tall, pines(t)); gl.uniform1f(u.cloudy, c[2] * .5); }
          const k = max(0, 1 - max(0, d / range - .55) / .45), m = ceil(n * min(1, k * k * (3 - 2 * k) + .02)); gl.uniform3i(u.lot, i, j, (t.x * 7 + t.y * 13) % 1024); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m); count += m;
        }
      }
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.bindVertexArray(null);
    },
    dispose() { gl.deleteTexture(T); gl.deleteTexture(L); gl.deleteBuffer(q); gl.deleteBuffer(sb); gl.deleteVertexArray(vao); gl.deleteProgram(P.p); }
  };
}
