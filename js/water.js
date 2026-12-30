/* Voda v osadách. Nic není předem natočené, hladina se počítá při každém snímku:
   waves  = vlny z větrného spektra převedené rychlou Fourierovou transformací (FFT) ve třech velikostech, z jejich tvaru se láme světlo do kaustiky na dně,
   stream = proudění řeky: rovnice tekutiny (Navier–Stokes) na mřížce, takže voda obtéká skutečné kameny, tvoří za nimi víry a nese pěnu,
   surface = hladina: Gerstnerovy vlny, které se u břehu zvedají, lámou a vybíhají na písek, odraz, a lom světla podle skutečné hloubky dna. */
import * as T from '../vendor/three/three.js';

const { sin, cos, hypot, PI, max, min, exp, sqrt, floor, abs } = Math, TAU = 2 * PI, G = 9.81;
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const random = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* výpočty na grafické kartě: jeden trojúhelník přes celý obrázek */
export function press(renderer, keep) {
  const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new T.Mesh(g), room = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); mesh.frustumCulled = false; room.add(mesh);
  // Při sérii výpočtů nepřepínej po každém průchodu zpět na obrazovku.
  let batching = false;
  function batch(draw, arg) {
    const target = renderer.getRenderTarget(), clear = renderer.autoClear;
    batching = true; renderer.autoClear = false;
    try { return draw(arg); }
    finally { batching = false; renderer.setRenderTarget(target); renderer.autoClear = clear; }
  }
  return {
    batch,
    make: (uniforms, fragmentShader, o = {}) => keep(new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms, vertexShader: 'out vec2 uv_;void main(){uv_=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;precision highp sampler2D;precision highp sampler3D;in vec2 uv_;' + fragmentShader, ...o })),
    run(m, to, layer) {
      mesh.material = m;
      if (batching) { renderer.setRenderTarget(to, layer); renderer.render(room, eye); return; }
      const was = renderer.getRenderTarget(), clear = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(to, layer); renderer.render(room, eye); renderer.setRenderTarget(was); renderer.autoClear = clear; },
  };
}

/* Vlny a proud počítáme do dvojice časových vzorků. Mezi nimi se
   v každém zobrazeném snímku mění i sklony, víry, pěna a světlo na dně.
   Prolínají se malá pole před nasvícením, nikoli hotový výhled na osadu. */
function fields({ make, run }) {
  const sources = { a: { value: null }, b: { value: null }, f: { value: 0 } };
  const blend = make(sources, `uniform sampler2D a,b;uniform float f;out vec4 o;
    void main(){ivec2 p=ivec2(gl_FragCoord.xy);o=mix(texelFetch(a,p,0),texelFetch(b,p,0),f);}`);
  const layers = [];
  function pair(create) {
    const layer = { frames: [create(false), create(false)], out: create(true) };
    layers.push(layer); return layer;
  }
  function show(i, amount) {
    sources.f.value = clamp(amount, 0, 1);
    for (const layer of layers) {
      sources.a.value = layer.frames[amount >= 1 ? i : 1-i].texture;
      sources.b.value = layer.frames[i].texture;
      run(blend, layer.out);
    }
  }
  return { pair, show };
}

/* ---------- vlny z větru: spektrum → FFT → výchylka, sklon a rozptyl ---------- */
export const TILE = [48, 12, 3], TURN = [0, .62, -.44];                     // velikost tří opakujících se polí v metrech a jejich natočení, aby se nikde nepoznal vzor
const rot = (a) => `mat2(${cos(a).toFixed(5)},${(-sin(a)).toFixed(5)},${sin(a).toFixed(5)},${cos(a).toFixed(5)})`;
export const SPIN = `const mat2 R0=${rot(TURN[0])},R1=${rot(TURN[1])},R2=${rot(TURN[2])};`;

export function waves({ renderer, keep, lite, rich, rough, seed, river = false, wind = [.94, .34], sun, full }) {
  const still = (r, g, b, a) => { const t = keep(new T.DataTexture(new Uint8Array([r, g, b, a]), 1, 1)); t.needsUpdate = true; return t; };
  if (!rich) return { D: [0, 1].map(() => ({ value: still(0, 0, 0, 0) })), S: [0, 1, 2].map(() => ({ value: still(0, 0, 255, 0) })), net: { value: still(255, 255, 255, 255) }, step() {} };
  const N = lite ? 64 : 256, first = river ? 1 : 0, W = N * (3 - first), rnd = random(seed * 31 + 7), gauss = () => sqrt(-2 * Math.log(1 - rnd())) * cos(TAU * rnd());
  const peak = TAU / mix(3.2, 24, rough), high = mix(.014, .30, rough), H = new Float32Array(W * N * 4), D2 = TILE.map((l) => (TAU / l) ** 2), band = [0, TAU / 4.2, TAU / .95, 1e9];
  const [wx, wz] = wind, power = (kx, kz) => { const k = hypot(kx, kz); if (k < 1e-6) return 0; const c = (kx * wx + kz * wz) / k; return exp(-1.25 * (peak / k) ** 2) / k ** 4 * (.13 + (c > 0 ? c * c : .12 * c * c)) * exp(-((k * .008) ** 2)); };
  let sum = 0; const put = [];
  for (let c = 0; c < 3; c++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = c ? TURN[c] : 0, x = (i < N / 2 ? i : i - N) * TAU / TILE[c], z = (j < N / 2 ? j : j - N) * TAU / TILE[c], k = hypot(x, z); if (i === N / 2 || j === N / 2 || k < band[c] || k >= band[c + 1]) continue;
    const X = x * cos(a) - z * sin(a), Z = x * sin(a) + z * cos(a), p = power(X, Z) * D2[c]; sum += p; put.push([c, i, j, sqrt(p / 2)]);
  }
  const scale = high / 4 / sqrt(sum || 1);                                    // výška vln je dopočítaná na skutečnou hodnotu pro daný vítr
  for (const [c, i, j, s] of put) {
    // Zachovej stejnou energii a stejné náhodné fáze i při vynechání dlouhých vln na řece.
    const re = gauss() * s * scale, im = gauss() * s * scale;
    if (c < first) continue;
    const o = (j * W + (c - first) * N + i) * 4;
    H[o] = re; H[o + 1] = im;
  }
  for (const [c, i, j] of put) { if (c < first) continue; const o = (j * W + (c - first) * N + i) * 4, m = (((N - j) % N) * W + (c - first) * N + (N - i) % N) * 4; H[o + 2] = H[m]; H[o + 3] = -H[m + 1]; }
  const h0 = keep(new T.DataTexture(H, W, N, T.RGBAFormat, T.FloatType)); h0.needsUpdate = true;
  const kind = !lite && full ? T.FloatType : T.HalfFloatType, box = () => keep(new T.WebGLRenderTarget(W, N, { type: kind, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter })), P = [box(), box()], { make, run, batch } = press(renderer, keep);
  const time = { value: 0 }, from = { value: null }, ns = { value: 1 }, axis = { value: 0 }, cell = { value: 0 }, CONST = `const int N=${N};const float TAU=6.2831853;`;
  const evolve = make({ h0: { value: h0 }, time }, `uniform sampler2D h0;uniform float time;out vec4 o;${CONST}const float L[3]=float[3](${TILE.map((v) => v.toFixed(1)).join()});
    void main(){ivec2 p=ivec2(gl_FragCoord.xy);int c=p.x/N+${first};ivec2 i=ivec2(p.x%N,p.y);vec4 h=texelFetch(h0,p,0);vec2 k=vec2(i-N*ivec2(greaterThanEqual(i,ivec2(N/2))))*TAU/L[c];float K=max(length(k),1e-4),w=sqrt(9.81*K*(1.+K*K*7.4e-6));
      w=floor(w*31.830989+.5)/31.830989;vec2 e=vec2(cos(w*time),sin(w*time));vec2 a=vec2(h.x*e.x-h.y*e.y,h.x*e.y+h.y*e.x)+vec2(h.z*e.x+h.w*e.y,h.w*e.x-h.z*e.y);o=vec4(a*(1.-k.x/K),vec2(-a.y,a.x)*k.y/K);}`);          // výška a obě vodorovné výchylky v jednom obrázku
  const fft = make({ from, ns, axis }, `uniform sampler2D from;uniform int ns,axis;out vec4 o;${CONST}
    void main(){ivec2 p=ivec2(gl_FragCoord.xy);int c=p.x/N*N,i=axis==0?p.x%N:p.y,m=ns*4,j=(i/m)*ns+i%ns;float t=TAU*float(i%m)/float(m);o=vec4(0.);
      for(int q=0;q<4;q++){int s=j+q*N/4;vec4 v=texelFetch(from,axis==0?ivec2(c+s,p.y):ivec2(p.x,s),0);float a=t*float(q),x=cos(a),y=sin(a);o+=vec4(v.x*x-v.y*y,v.x*y+v.y*x,v.z*x-v.w*y,v.z*y+v.w*x);}}`);
  const field = (mips) => keep(new T.WebGLRenderTarget(N, N, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: mips ? T.LinearMipmapLinearFilter : T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: mips, anisotropy: mips ? lite ? 4 : 8 : 1 }));
  // U řeky se nemění výška. Neposílej na grafiku pole, která by se nikdy nečetla.
  const temporal = fields({ make, run });
  const D = [0, 1].map(() => river ? null : temporal.pair(field));
  const S = [0, 1, 2].map(c => river && !c ? null : temporal.pair(field));
  const AT = 'vec4 at(ivec2 q){q=(q+N)%N;return texelFetch(from,ivec2(q.x+cell*N,q.y),0);}';
  const shift = make({ from, cell }, `uniform sampler2D from;uniform int cell;out vec4 o;${CONST}${AT}void main(){vec4 v=at(ivec2(gl_FragCoord.xy));o=vec4(v.y,v.x,v.z,1.);}`);
  const tilt = make({ from, cell, gap: { value: 1 } }, `uniform sampler2D from;uniform int cell;uniform float gap;out vec4 o;${CONST}${AT}
    void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 x=(at(p+ivec2(1,0))-at(p-ivec2(1,0)))/(2.*gap),z=(at(p+ivec2(0,1))-at(p-ivec2(0,1)))/(2.*gap);
      vec2 s=vec2(x.x/max(.35,1.+.9*x.y),z.x/max(.35,1.+.9*z.z));float J=(1.+.9*x.y)*(1.+.9*z.z)-.81*x.z*z.y;o=vec4(s,J,dot(s,s));}`);
  /* kaustika: sluneční paprsky se na každé vlnce lomí a dopadnou na dno jinam; kde se jich sejde víc, je jasná síť */
  const n = lite ? 88 : 200, pts = [], ix = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { pts.push(mix(-.12, 1.12, i / n), mix(-.12, 1.12, j / n), 0); if (i < n && j < n) { const e = j * (n + 1) + i; ix.push(e, e + 1, e + n + 1, e + 1, e + n + 2, e + n + 1); } }
  const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setIndex(ix);
  const net = temporal.pair(mips => keep(new T.WebGLRenderTarget(lite ? 256 : 512, lite ? 256 : 512, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: mips ? T.LinearMipmapLinearFilter : T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: mips, anisotropy: mips ? 4 : 1 })));
  const cast = new T.Mesh(g, keep(new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, uniforms: { s2: { value: null } },
    vertexShader: `precision highp float;uniform sampler2D s2;out float I;void main(){vec2 u=position.xy;float e=${(1.5 / n).toFixed(5)};const float D=${(.62 / TILE[2]).toFixed(5)},Q=.62*.25*2.2;
      vec2 a=textureLod(s2,u,0.).xy,X=(textureLod(s2,u+vec2(e,0.),0.).xy-textureLod(s2,u-vec2(e,0.),0.).xy)/(2.*e*${TILE[2].toFixed(1)}),Z=(textureLod(s2,u+vec2(0.,e),0.).xy-textureLod(s2,u-vec2(0.,e),0.).xy)/(2.*e*${TILE[2].toFixed(1)});
      I=min(1./max(abs((1.-Q*X.x)*(1.-Q*Z.y)-Q*Q*X.y*Z.x),.09),9.);u-=a*Q/${TILE[2].toFixed(1)};gl_Position=vec4(u*2.-1.,0.,1.);}`, fragmentShader: 'precision highp float;in float I;out vec4 o;void main(){o=vec4(I,I,I,1.);}' }))), pool = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); cast.frustumCulled = false; pool.add(cast);
  const black = new T.Color(), period = 1 / 30;
  let slot = 0, end = -Infinity, shown = -Infinity;
  function sample(t) {
    time.value = t % 200; let k = 0; run(evolve, P[0]);
    for (const a of [0, 1]) for (let q = 1; q < N; q *= 4) {
      from.value = P[k].texture; ns.value = q; axis.value = a; k ^= 1; run(fft, P[k]);
    }
    from.value = P[k].texture;
    for (let c = first; c < 3; c++) {
      cell.value = c - first; if (D[c]) run(shift, D[c].frames[slot]);
      tilt.uniforms.gap.value = TILE[c] / N; run(tilt, S[c].frames[slot]);
    }
    if (sun) {
      const was = renderer.getRenderTarget(), al = renderer.getClearAlpha(), clear = renderer.autoClear;
      renderer.getClearColor(black); cast.material.uniforms.s2.value = S[2].frames[slot].texture;
      renderer.setClearColor(0, 0); renderer.setRenderTarget(net.frames[slot]); renderer.clear(true, false, false);
      renderer.autoClear = false; renderer.render(pool, eye); renderer.autoClear = clear;
      renderer.setRenderTarget(was); renderer.setClearColor(black, al);
    }
  }
  function step(t) {
    if (t <= shown) return false;
    const due = t > end + 1e-6;
    if (due) {
      // Po návratu k vodě přeskočíme dobu mimo záběr jediným výpočtem.
      slot ^= 1; end = max(t, end + period); sample(end);
    }
    temporal.show(slot, 1 - (end - t) / period);
    shown = t;
    return due;
  }
  const output = layer => ({ value: layer?.out.texture ?? null });
  return { D: D.map(output), S: S.map(output), net: output(net), step: t => batch(step, t) };
}

/* ---------- řeka: proudění na mřížce ----------
   Souřadnice sledují koryto (x podél, v = z − střed řeky). Tenhle posun nemění plochu, takže proud, který nikde nevzniká ani nemizí, vychází přesně i v zákrutách. */
export function stream({ renderer, keep, lite, rich, mid, slope, bank, stones, span = 30 }) {
  const w = lite ? 384 : 640, h = lite ? 96 : 144, M = new Float32Array(w * h * 4), F = new Float32Array(w * h * 4), at = (i, j) => [-span + 2 * span * (i + .5) / w, -8 + 16 * (j + .5) / h];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const [x, v] = at(i, j), z = mid(x) + v, b = -bank(x, z), o = (j * w + i) * 4; let free = smooth(-.02, .16, b), calm = 0, rim = 0;
    for (const [a, c, r] of stones) { const d = hypot(x - a, z - c) - r; free = min(free, smooth(-.03, .10, d)); calm = max(calm, exp(-max(0, d) * 3)); if (d > 0) rim = max(rim, exp(-(d * d) / .012)); }
    const u = (.22 + 1.06 * smooth(-.1, 3.0, b)) / hypot(1, slope(x)); M.set([free, u, clamp(b, 0, 4), rim], o); F.set([u * free, 0, .25 * smooth(.4, 0, b) * free, 0], o);
  }
  const data = (d) => { const t = keep(new T.DataTexture(Uint16Array.from(d, T.DataUtils.toHalfFloat), w, h, T.RGBAFormat, T.HalfFloatType)); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; };
  const bed = data(M), start = data(F), flow = { value: start }, range = { value: new T.Vector4(span, 8, 1 / w, 1 / h) }; if (!rich) return { flow, range, step() {} };
  const { make, run, batch } = press(renderer, keep), box = () => keep(new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false })), temp = box(), P = [box(), box()], div = box();
  const temporal = fields({ make, run }), state = temporal.pair(box);
  // Sousedství buněk je stálé. Místo čtyř čtení dna v každém kroku
  // tlaku stačí jediná čtveřice vah. Za pravým okrajem je volný odtok.
  const links = new Uint8Array(w * h * 4);
  const open = (x, y) => M[(clamp(y,0,h-1)*w + clamp(x,0,w-1))*4] >= .5 ? 255 : 0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=(y*w+x)*4;
    links[p]=open(x-1,y); links[p+1]=open(x+1,y);
    links[p+2]=open(x,y-1); links[p+3]=open(x,y+1);
  }
  const mask=keep(new T.DataTexture(links,w,h));mask.needsUpdate=true;
  const U = { links:{value:mask}, q: { value: start }, bed: { value: bed }, p: { value: null }, d: { value: div.texture }, dt: { value: 1 / 30 }, t: { value: 0 } }, one = `const vec2 ONE=vec2(${1 / w},${1 / h}),CELL=vec2(${(2 * span / w).toFixed(6)},${(16 / h).toFixed(6)}),INV=vec2(${(.5 / span).toFixed(6)},.0625);uniform sampler2D q,bed,p,d;uniform float dt,t;out vec4 o;`;
  /* posun po proudu: hladké odečtení (Catmull–Rom), aby se víry za kameny nerozmazaly */
  const move = make(U, `${one}
    float h_(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}float n_(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h_(i),h_(i+vec2(1,0)),f.x),mix(h_(i+vec2(0,1)),h_(i+1.),f.x),f.y);}
    vec4 soft(vec2 u){vec2 s=u/ONE,c=floor(s-.5)+.5,f=s-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),g=w1+w2,a=(c-1.)*ONE,b=(c+w2/g)*ONE,e=(c+2.)*ONE;
      vec4 r=texture(q,vec2(b.x,a.y))*g.x*w0.y+texture(q,vec2(a.x,b.y))*w0.x*g.y+texture(q,b)*g.x*g.y+texture(q,vec2(e.x,b.y))*w3.x*g.y+texture(q,vec2(b.x,e.y))*g.x*w3.y;r/=g.x*w0.y+w0.x*g.y+g.x*g.y+w3.x*g.y+g.x*w3.y;
      vec4 k=texture(q,c*ONE),l=texture(q,(c+vec2(1,0))*ONE),m=texture(q,(c+vec2(0,1))*ONE),n=texture(q,(c+1.)*ONE);return clamp(r,min(min(k,l),min(m,n)),max(max(k,l),max(m,n)));}
    void main(){vec4 m=texture(bed,uv_);vec2 v=texture(q,uv_).xy,a=uv_-v*dt*INV*.5,b=uv_-texture(q,a).xy*dt*INV;vec4 s=soft(b);
      vec2 X=vec2(ONE.x,0.),Y=vec2(0.,ONE.y);vec2 l=texture(q,uv_-X).xy,r=texture(q,uv_+X).xy,n=texture(q,uv_-Y).xy,u=texture(q,uv_+Y).xy;
      float curl=(r.y-l.y)/(2.*CELL.x)-(u.x-n.x)/(2.*CELL.y),shear=length(vec4((r-l)/(2.*CELL.x),(u-n)/(2.*CELL.y)));
      vec2 w=(uv_-.5)/INV;s.xy+=(vec2(m.g,0.)-s.xy)*(1.-exp(-dt*mix(.95,.16,smoothstep(.1,1.6,m.b))));          // tření o dno, silnější na mělčině
      s.xy+=dt*(vec2(n_(w*1.3+vec2(-t*.9,3.)),n_(w*1.3+vec2(9.-t*.9,t*.23)))-.5)*1.15*smoothstep(.2,1.2,m.b)*m.g;                                                             // drobné neklidy, ze kterých vznikají víry
      float fast=length(s.xy),lip=m.a*smoothstep(.15,.9,fast)*2.2+smoothstep(3.2,8.,shear)*.9+(1.-smoothstep(.05,.35,m.b))*smoothstep(.2,.45,fast)*.35;
      s.b=clamp(s.b*exp(-dt*mix(.62,.30,smoothstep(.2,1.,s.b)))+lip*dt,0.,1.5);
      float head=clamp((texture(p,uv_).r*2.+texture(p,uv_-X).r+texture(p,uv_+X).r+texture(p,uv_-Y).r+texture(p,uv_+Y).r)/(6.*max(dt,.008)*9.81),-.12,.12)*smoothstep(.10,.55,m.b);s.a=mix(s.a,head,1.-exp(-dt*7.));          // tlak zvedá hladinu před kamenem a prohýbá ji za ním
      float edge=smoothstep(0.,.02,uv_.x);s.xy=mix(vec2(m.g,0.),s.xy,edge);o=vec4(clamp(s.xy,-3.,3.)*m.r,s.b*m.r,s.a);}`);
  const part = make(U, `${one}void main(){vec2 X=vec2(ONE.x,0.),Y=vec2(0.,ONE.y);o=vec4((texture(q,uv_+X).x-texture(q,uv_-X).x)/(2.*CELL.x)+(texture(q,uv_+Y).y-texture(q,uv_-Y).y)/(2.*CELL.y),0.,0.,1.);}`);
  const pressure = `uniform sampler2D links;
    vec4 neighbors(float c){vec2 X=vec2(ONE.x,0.),Y=vec2(0.,ONE.y);
      vec4 v=vec4(texture(p,uv_-X).r,texture(p,uv_+X).r,texture(p,uv_-Y).r,texture(p,uv_+Y).r);
      return mix(vec4(c),v,texture(links,uv_));}`;
  const relax = make(U, `${one}${pressure}
    void main(){vec4 v=neighbors(texture(p,uv_).r);v.y*=step(uv_.x+ONE.x,1.);
      const float a=${(1 / (2 * span / w) ** 2).toFixed(4)},b=${(1 / (16 / h) ** 2).toFixed(4)};
      o=vec4(((v.x+v.y)*a+(v.z+v.w)*b-texture(d,uv_).r)/(2.*(a+b)),0.,0.,1.);}`);
  const push = make(U, `${one}${pressure}
    void main(){vec4 s=texture(q,uv_),v=neighbors(texture(p,uv_).r);
      s.xy-=(v.yw-v.xz)/(2.*CELL);s.xy*=texture(bed,uv_).r;o=s;}`);
  let i = 0, k = 0, old = 0;
  function solve(dt) {
    old += dt; U.dt.value = dt; U.t.value = old % 600; U.p.value = P[k].texture;
    run(move, temp); U.q.value = temp.texture; run(part, div);
    for (let n = 0; n < (lite ? 10 : 18); n++) { U.p.value = P[k].texture; k ^= 1; run(relax, P[k]); }
    U.p.value = P[k].texture; i ^= 1; run(push, state.frames[i]); U.q.value = state.frames[i].texture;
  }
  // Stabilní krok udržuje stejný vztah tlaku a rychlosti i při kolísání
  // počtu snímků. Zmeškané kroky nedoháníme naráz při otočení k řece.
  const period = 1 / 30;
  // Posuň řešení proudu o půl kroku proti vlnám při 60 Hz.
  let phase = .5;
  function step(dt) {
    if (dt <= 0) return;
    phase += min(dt, period * 1.5) / period;
    if (phase >= 1 - 1e-6) { solve(period); phase = clamp(phase - 1, 0, 1); }
    if (phase < 1e-5 || phase > 1 - 1e-5) {
      flow.value = state.frames[phase < .5 ? 1 - i : i].texture;
    } else {
      temporal.show(i, phase);
      flow.value = state.out.texture;
    }
  }
  renderer.setRenderTarget(P[0]); renderer.clear(); renderer.setRenderTarget(P[1]); renderer.clear(); renderer.setRenderTarget(null);
  return { flow, range, step: dt => batch(step, dt), prime() { batch(solve, period); flow.value = state.frames[i].texture; } };
}

/* ---------- hladina ---------- */
export function surface({ renderer, scene, keep, lite, rich, W, sea, river, mid, slope, bank, edge, height, ws, wc, seed, eye, night, GLINT, NOISE, SKY, CLOUD, uniforms, sea_, run_, span, reach, lights }) {
  const P = [], K = [], C = [], I = [], rough = W.rough ?? (sea ? 1 : .35), amp = W.k === 'lake' ? .012 + .075 * rough : .065 + .25 * rough, beat = TAU / (W.k === 'lake' ? mix(1.9, 2.9, rough) : mix(3.4, 5.2, rough));
  let row;
  if (river) {
    /* podél koryta hustší síť blízko kamery */
    const a = lite ? 280 : 460, b = lite ? 40 : 66, rw = (W.w ?? 4.5) / 4.5;
    row = b + 1;
    for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) { const s = i / a * 2 - 1, x = s * mix(34, reach + 6, abs(s) ** 3), m = mid(x), z = m + (j / b * 2 - 1) * (3.2 + 4.3 * rw) * hypot(1, slope(x)); P.push(x, 0, z); K.push(height(x, z), m, slope(x), 0); if (i < a && j < b) { const e = i * (b + 1) + j; I.push(e, e + 1, e + b + 1, e + 1, e + b + 2, e + b + 1); } }
  } else {
    /* síť rozdělená podle velikosti na obrazovce: kruhy kolem kamery, blízko centimetry, na obzoru desítky metrů; nad pevninou se nekreslí */
    const A = lite ? 330 : 620, N = lite ? 128 : 230, r0 = max(2, W.d * .55), q = (820 / r0) ** (1 / N), rows = [], limit = W.far ? 7 : 3.6;
    row = A + 1;
    /* doba, za kterou vlna doběhne ke břehu: na mělčině jde pomaleji, a proto se tam vlny zhušťují a stáčejí podél břehu */
    const LUT = [0]; for (let i = 1; i <= 2000; i++) { const o = (i - .5) * .1, dep = .10 + 1.1 * smooth(0, 9, o) + 2.6 * smooth(7, 50, o); LUT.push(LUT[i - 1] + .1 / sqrt(G * min(dep, 3.2))); }
    const late = (o) => { if (o <= 0) return o * .9; const f = min(o * 10, 1999), i = floor(f); return mix(LUT[i], LUT[i + 1], f - i) + max(0, o - 200) * .18; }, wild = (x, z) => .35 * (.5 * sin(x * .9 + z * .4) + .28 * sin(x * 1.7 - z * 1.3 + 2));
    for (let j = 0; j <= N; j++) for (let i = 0; i <= A; i++) { const r = r0 * q ** j, a = i / A * TAU, x = r * sin(a), z = -r * cos(a), b = bank(x, z), o = -b - wild(x, z) * smooth(9, 2, abs(b)); P.push(x, 0, z); K.push(r < 120 && b > -60 ? height(x, z) : -3.7, W.far && -b < 8 && r > W.far * .6 ? min(o, 6) : o, late(o), r * (q - 1)); rows.push(b); }
    for (let j = 0; j < N; j++) for (let i = 0; i < A; i++) { const e = j * (A + 1) + i; if (min(rows[e], rows[e + 1], rows[e + A + 1], rows[e + A + 2]) < limit) I.push(e, e + 1, e + A + 1, e + 1, e + A + 2, e + A + 1); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('deep', new T.Float32BufferAttribute(K, 4)); g.setIndex(I);
  const body = W.body ?? [.055, .062, .036], tone = max(...body), f3 = (v) => `vec3(${v.map((x) => x.toFixed(4)).join()})`;
  const grab = rich ? { image: { value: null }, deep_: { value: null }, frameBox: { value: new T.Vector4(0,0,1,1) } } : {}, near = { proj: { value: new T.Matrix4() }, unproj: { value: new T.Matrix4() }, world: { value: new T.Matrix4() }, viewM: { value: new T.Matrix4() } };
  /* vlny běžící ke břehu (Gerstner): body hladiny opisují kroužky, hřeben je proto ostřejší než údolí; na mělčině se zvednou, nakloní a zlomí */
  const SHORE = `const float BEAT=${beat.toFixed(4)},AMP=${amp.toFixed(4)};const vec2 IN=vec2(${(-ws).toFixed(5)},${wc.toFixed(5)}),LONG=vec2(${wc.toFixed(5)},${ws.toFixed(5)});
    float depthAt(float o){return .10+1.1*smoothstep(0.,9.,o)+2.6*smoothstep(7.,50.,o);}
    vec4 train(int i,float late,float off,float along,float clock){float w=BEAT*(i==0?1.:i==1?.83:1.31),h=depthAt(off),n=1.7*sin(along*.035+float(i)*2.1+${(seed % 7).toFixed(2)})+.8*sin(along*.091-float(i)*1.3+clock*.05);
      float a=AMP*(i==0?.62:i==1?.42:.30)*(.62+.38*sin(along*.06+clock*.11+float(i)*2.4))*pow(1.9/max(h,.35),.25)*(1.-smoothstep(28.,130.,off)),lim=.36*max(h-.06,0.)*smoothstep(-.4,1.4,off);
      return vec4(-w*(late+clock)+n,min(a,lim),w/sqrt(9.81*min(h,3.2)),smoothstep(.55,1.15,a/max(lim,.001)));}
    float runup(float along,float clock){float t=BEAT*clock-1.7*sin(along*.035+${(seed % 7).toFixed(2)})-.8*sin(along*.091+clock*.05),s=.5+.5*sin(t+.55*sin(t));return AMP*${W.k === 'lake' ? '.55' : '.62'}*(s*s*1.5-.25+.35*sin(t*.41+along*.05));}`;
  const m = keep(new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: { ...uniforms, ...grab, ...near, d0: sea_.D[0], d1: sea_.D[1], s0: sea_.S[0], s1: sea_.S[1], s2: sea_.S[2], ...(run_ ? { flow: run_.flow, range: run_.range } : {}), rough: { value: rough } },
    defines: { WIDE: `vec2(${(.55 / span[0]).toFixed(5)},${(.55 / span[1]).toFixed(5)})`, ...(river ? {} : { OPEN: 1 }), ...(rich ? { GRAB: 1 } : {}) },
    vertexShader: `attribute vec4 deep;uniform float clock,rough;uniform sampler2D d0,d1${river ? ',flow;uniform vec4 range' : ''};centroid varying vec3 p;centroid varying vec4 k;centroid varying vec2 q0;${SPIN}
      ${river ? '' : SHORE}
      void main(){p=position;k=deep;q0=p.xz;
      #ifdef OPEN
      float open_=smoothstep(.5,16.,k.y),gap=max(k.w,.02),along=dot(p.xz,LONG);
      vec3 a=textureLod(d0,p.xz/${TILE[0].toFixed(1)},max(0.,log2(gap*float(textureSize(d0,0).x)/${TILE[0].toFixed(1)}))).xyz,b=textureLod(d1,R1*p.xz/${TILE[1].toFixed(1)},max(0.,log2(gap*float(textureSize(d1,0).x)/${TILE[1].toFixed(1)}))).xyz;b.xz=b.xz*R1;
      p+=(vec3(.9,1.,.9)*(a+b))*mix(.16,1.,open_)*smoothstep(-.6,1.2,k.y);
      for(int i=0;i<3;i++){vec4 w=train(i,k.z,k.y,along,clock);float s=sin(w.x),c=cos(w.x);p.y+=w.y*c;p.xz-=IN*(w.y*s*.85-w.y*w.w*.9*max(c,0.)*max(c,0.));}
      p.y+=runup(along,clock)*(1.-smoothstep(-.5,5.,k.y));
      #else
      // Tlak mění sklon normály pro odlesky, nikoli výšku celé hladiny.
      #endif
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `#include <packing>
      centroid varying vec3 p;centroid varying vec4 k;centroid varying vec2 q0;uniform sampler2D mirror,shade,s0,s1,s2;uniform mat4 shadeM;uniform vec2 size;uniform vec3 L,light;uniform float clock,rough;${river ? 'uniform sampler2D flow;uniform vec4 range;' : SHORE}
      #ifdef GRAB
      uniform sampler2D image;uniform highp sampler2D deep_;uniform mat4 proj,unproj,world;uniform vec4 frameBox;
      #endif
      uniform mat4 viewM,mirM;${SPIN}${NOISE}${SKY}${CLOUD}
      vec2 onto(vec3 w,mat4 P){vec4 c=P*viewM*vec4(w,1.);return c.xy/max(c.w,.001)*.5+.5;}
      /* krajka pěny; w = velikost jednoho bodu obrazovky. Co je jemnější než bod, se zprůměruje, jinak by v dálce tečkovalo. */
      float fade(float v,float w){return mix(v,.6,smoothstep(.22,.75,w));}
      float lace(vec2 q,float w){float a=1.-abs(2.*vnoise(q*1.9+1.3*vnoise(q*.8))-1.),b=1.-abs(2.*vnoise(q*4.7+3.)-1.),c=vnoise(q*13.);return .52*fade(a,w*1.9)+.33*fade(b,w*4.7)+.15*fade(c,w*13.);}
      /* stín s plynulým přechodem mezi body mapy, aby na bílé pěně nezrnil; za jejím okrajem svítí slunce */
      float even(vec2 u,float z){if(any(greaterThan(abs(u-.5),vec2(.499))))return 1.;vec2 s=vec2(textureSize(shade,0)),f=u*s-.5,i=floor(f);f-=i;vec4 h=vec4(unpackRGBAToDepth(texelFetch(shade,ivec2(i),0)),unpackRGBAToDepth(texelFetch(shade,ivec2(i)+ivec2(1,0),0)),unpackRGBAToDepth(texelFetch(shade,ivec2(i)+ivec2(0,1),0)),unpackRGBAToDepth(texelFetch(shade,ivec2(i)+ivec2(1,1),0)));h=step(vec4(z),h);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
      void main(){
        vec3 e=p-cameraPosition;float dist=length(e);e/=dist;vec2 sl=vec2(0.);float var=0.,fo=0.,lift=0.,dep=p.y-k.x;
        #ifdef OPEN
        float pix=max(length(dFdx(q0)),length(dFdy(q0))),along=dot(q0,LONG),off=k.y,near_=smoothstep(-.5,9.,off),gusty=.55+.75*smoothstep(.32,.72,vnoise(q0*vec2(.021,.034)-vec2(clock*.16,clock*.05))+.25*vnoise(q0*.11-clock*.12));          // poryvy větru čeří hladinu po skvrnách
        vec4 a=texture2D(s0,q0/${TILE[0].toFixed(1)}),b=texture2D(s1,R1*q0/${TILE[1].toFixed(1)}),c_=texture2D(s2,R2*q0/${TILE[2].toFixed(1)});float g1=mix(.35,1.,near_),g2=gusty*mix(.6,1.15,rough)*(.84+.19*sin(clock*.69)+.12*sin(clock*1.17+.8));
        sl=a.xy*mix(.16,1.,smoothstep(.5,16.,off))+(b.xy*R1)*g1+(c_.xy*R2)*g2*1.7;var=max(a.w-dot(a.xy,a.xy),0.)+max(b.w-dot(b.xy,b.xy),0.)*g1*g1+max(c_.w-dot(c_.xy,c_.xy),0.)*g2*g2*2.9;
        float cap=(1.-smoothstep(.22,.62,a.z*.5+b.z*.5))*rough*near_,churn=0.;
        vec2 rag=q0+IN*clock*.10;float torn=.62*(vnoise(rag*.9)-.5)+.36*(vnoise(rag*2.7+5.)-.5)+.20*(fade(vnoise(rag*8.),pix*8.)-.5);          // čelo pěny je roztrhané, ne rovné
        for(int i=0;i<3;i++){vec4 w=train(i,k.z,off,along,clock);sl+=IN*(-w.y*sin(w.x)*w.z);float t=fract(-w.x/6.2831853+.06+torn*.26+float(i)*.13*torn);churn=max(churn,w.w*smoothstep(0.,.05,t)*(exp(-t*6.5)+.17*exp(-t*1.5))*(1.-smoothstep(.76,1.,t))*(i==0?1.:.72));}
        float low=(1.-smoothstep(.6,5.5,off)),rush=runup(along,clock);
        #else
        vec2 u=vec2(p.x/(2.*range.x)+.5,(p.z-k.y)/(2.*range.y)+.5);float pix=max(length(dFdx(p.xz)),length(dFdy(p.xz))),in_=(1.-smoothstep(.90,1.,abs(p.x)/range.x));vec4 f=mix(vec4(1.,0.,0.,0.),texture2D(flow,u),in_);vec2 v=vec2(f.x,f.y+k.z*f.x);float sp=length(v);
        vec2 dx=vec2(range.z,0.),dy=vec2(0.,range.w);vec4 fr=texture2D(flow,u+dx),fl=texture2D(flow,u-dx),fu=texture2D(flow,u+dy),fd=texture2D(flow,u-dy);vec2 ge=vec2((fr.a-fl.a)/(4.*range.x*range.z),(fu.a-fd.a)/(4.*range.y*range.w));ge.x-=k.z*ge.y;sl+=clamp(ge,vec2(-.14),vec2(.14))*.68*in_;
        float curl=((fr.y-fl.y)/(4.*range.x*range.z)-(fu.x-fd.x)/(4.*range.y*range.w))*in_;
        /* vlnky unáší proud: dvě kopie se střídají, takže se obrázek nikdy neroztáhne */
        float t=clock*.55,A=fract(t),B=fract(t+.5),w=smoothstep(0.,1.,abs(1.-2.*A));vec2 qa=p.xz-v*(A-.5)*1.82,qb=p.xz-v*(B-.5)*1.82+vec2(7.3,3.1);
        vec4 a=mix(texture2D(s1,R1*qa/${TILE[1].toFixed(1)}),texture2D(s1,R1*qb/${TILE[1].toFixed(1)}),w),b=mix(texture2D(s2,R2*qa/${TILE[2].toFixed(1)}),texture2D(s2,R2*qb/${TILE[2].toFixed(1)}),w),c=mix(texture2D(s2,R0*qa/${(TILE[2] * .43).toFixed(3)}),texture2D(s2,R0*qb/${(TILE[2] * .43).toFixed(3)}),w);
        float rif=(.40+.80*smoothstep(.25,1.25,sp)+.9*smoothstep(.5,3.,abs(curl)))*mix(1.,1.45,(1.-smoothstep(.15,.75,dep))*smoothstep(.3,.8,sp))*smoothstep(0.,.14,dep),still_=.35+1.1*smoothstep(.25,.75,vnoise(p.xz*vec2(.16,.42)-vec2(clock*.07,0.)));rif*=still_;
        sl+=((a.xy*R1)*.55+(b.xy*R2)*1.25+c.xy*.80)*rif;var=(max(a.w-dot(a.xy,a.xy),0.)*.3+max(b.w-dot(b.xy,b.xy),0.)*1.6+max(c.w-dot(c.xy,c.xy),0.)*.64)*rif*rif;
        #endif
        /* zdálky splynou jednotlivé vlnky v lesk: jejich rozptyl nahradí drsnost, proto se hladina netřpytí v bodech */
        float grz=1.-abs(e.y),sg=sqrt(var*.5+.00002);vec2 tilt_=normalize(e.xz+1e-5)*sg*.85*grz*grz;vec3 n=normalize(vec3(-sl.x-tilt_.x,1.,-sl.y-tilt_.y));if(dot(n,-e)<.02)n=normalize(n-e*(.02-dot(n,-e)));
        float cosv=clamp(dot(-e,n),0.,1.),F=.02+.98*pow(1.-cosv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));F=min(F,1.);
        vec4 sc=shadeM*vec4(p,1.);float lit=0.;{vec2 o_=sc.xy+n.xz*.012;float z_=sc.z-.002;${lite ? `float a_=0.;for(int i=0;i<3;i++){float q=sqrt((float(i)*2.+1.)/7.),v_=float(i)*2.0944+.6;a_+=step(z_,unpackRGBAToDepth(texture2D(shade,o_+q*vec2(cos(v_),sin(v_))*WIDE)));}
            if(a_<.5||a_>2.5)lit=a_/3.;else{` : ''}for(int i=0;i<${lite ? 8 : 13};i++){float q=sqrt((float(i)+.5)/${lite ? '8.' : '13.'}),v_=float(i)*2.3999632;lit+=even(o_+q*vec2(cos(v_),sin(v_))*WIDE,z_);}lit/=${lite ? '8.' : '13.'};${lite ? '}' : ''}}lit*=cloudLit(p.xz);
        /* odraz: kam odražený paprsek opravdu míří, několik plošek podle drsnosti */
        vec3 re=vec3(0.);{const int K=${lite ? 5 : 7};vec2 at[K],ax=normalize(e.xz+1e-5);float far_=${river ? '16.' : '60.'};
          for(int i=0;i<K;i++){vec3 nn=normalize(n+vec3(ax.x,0.,ax.y)*(float(i)/float(K-1)*2.-1.)*sg*1.5),r=reflect(e,nn);r.y=max(abs(r.y),.004);vec4 q=mirM*vec4(p+vec3(r.x,-r.y,r.z)*far_,1.);q.xy=q.xy/max(q.w,.001)*.5+.5;at[i]=clamp(vec2(q.x,1.-q.y),.002,.998);}
          float wide=length((at[K-1]-at[0])*vec2(textureSize(mirror,0)))/float(K-1),lod=log2(max(1.,wide*1.1)),ws=0.;
          for(int i=0;i<K;i++){float g=float(i)/float(K-1)*2.-1.,w=exp(-g*g*1.7);re+=w*min(textureLod(mirror,at[i],lod).rgb,vec3(5.));ws+=w;}re/=ws;}
        vec3 h=normalize(L-e);float s2_=max(var*1.1+.0011,.0011),nh=max(dot(n,h),.001),t2=(1.-nh*nh)/(nh*nh),D_=exp(-t2/s2_)/(3.14159*s2_*nh*nh*nh*nh);vec3 glint=light*lit*D_*(.02+.98*pow(1.-max(dot(-e,h),0.),5.))*.25/max(cosv,.14)*max(L.y,.05)*.55;glint*=${(+GLINT * 5).toFixed(3)}/(${(+GLINT * 5).toFixed(3)}+max(glint.r,max(glint.g,glint.b)));
        const vec3 BODY=${f3(body)};vec3 day=${night ? 'vec3(.09,.14,.22)*.6' : `(.55+light*.10*lit)`},glow_=${night ? `vec3(${(tone * .6).toFixed(4)})` : 'BODY'}*day;
        #ifdef GRAB
        /* lom: paprsek se na hladině zalomí podle Snellova zákona a dopadne na dno; tam se podíváme, co na tom místě opravdu leží, a kolik vody je cestou */
        const vec3 SIG=${f3(body.map((c, i) => (river ? .78 : .62) * ((river ? [1.22, .86, 1.04] : [1.32, .80, .82])[i] + .55 * (1 - c / tone))))};
        vec3 rd=refract(e,n,.7502);rd.y=min(rd.y,-.12);vec2 uv0=gl_FragCoord.xy/size;float reach_=clamp(dep,.0,3.2)/-rd.y;vec2 uv1=onto(p+rd*reach_,projectionMatrix_);{vec2 d=uv1-uv0,o=abs(d)+1e-5,c=.68*mix(1.-uv0,uv0,step(d,vec2(0.)))+1e-5,k=c/sqrt(sqrt(o*o*o*o+c*c*c*c));uv1=clamp(uv0+d*k,.001,.999);}          // u okraje obrazu se posun plynule zmenší, jinak by se dno natáhlo do čar
        // Vzorek zůstane uvnitř vykreslené části dna i při pohledu ze strany.
        uv1=clamp(uv1,frameBox.xy,frameBox.zw);
        float z1=texture2D(deep_,uv1).r;
        vec4 q=unproj*vec4(vec3(uv1,z1)*2.-1.,1.);vec3 w1=(world*vec4(q.xyz/q.w,1.)).xyz;if(w1.y>p.y+.03||z1<gl_FragCoord.z){uv1=uv0;z1=texture2D(deep_,uv0).r;q=unproj*vec4(vec3(uv1,z1)*2.-1.,1.);w1=(world*vec4(q.xyz/q.w,1.)).xyz;}          // před hladinou něco stojí: neposouvat
        float down_=max(p.y-w1.y,0.),way=min(down_/max(-rd.y,.2),14.);vec3 through=exp(-SIG*(way+down_*.75)),bed=min(texture2D(image,uv1).rgb,vec3(8.));bed=mix(bed,vec3(dot(bed,vec3(.3,.6,.1))),.30)*through;
        float thick=down_;
        #else
        float thick=max(dep,0.),way=thick*1.4;vec3 through=vec3(exp(-way*.9)),bed=vec3(0.);
        #endif
        vec3 sc_=glow_*(1.-through);
        #ifdef OPEN
        float back=pow(max(dot(e.xz,L.xz),0.),2.);sc_*=1.+${night ? '0.' : '1.'}*clamp(p.y*2.2+.2,0.,1.4)*(.6+2.2*back)*lit;          // hřebenem vlny prosvítá slunce
        /* pěna: hustota rozhoduje, jak velká oka má krajka; plná bílá je jen na samém hřebeni, který se právě láme */
        float foam=0.;if(low>0.||cap>0.||thick<.075){vec2 q=q0+IN*clock*.10;float l1=lace(q*1.15+sl*.25,pix*1.15),l2=lace(q*.62+4.,pix*.62),fine=fade(vnoise(q*23.),pix*23.),d=clamp(churn,0.,1.)*low*.78+.13*low*(1.-smoothstep(1.,7.,off))*rough;
          foam=smoothstep(1.-d,1.22-d*.8,l1*.86+.14*fine)*mix(.55,1.,d)+cap*smoothstep(.45,.75,l2);
          float rim=(1.-smoothstep(.0,.075,thick))*smoothstep(.0,.010,thick);foam+=rim*smoothstep(.40,.72,l1*.8+.2*fine)*${W.k === 'lake' ? '.30' : '.85'}*(1.-smoothstep(.3,3.5,off));}
        #else
        /* pěna za kameny: okraj se podle proudu trhá a uvnitř jsou vidět bublinky a díry, jinak je z ní rovný bílý proužek */
        float foam=0.;{
          vec2 jag=(vec2(mix(vnoise(qa*3.4),vnoise(qb*3.4),w),mix(vnoise(qa*3.4+9.),vnoise(qb*3.4+9.),w))-.5)*vec2(.70,.46);float fz=mix(f.z,textureLod(flow,u+jag/(2.*range.xy),0.).z,in_),d=min(fz*(.55+.16*smoothstep(.25,1.4,sp)+.08*smoothstep(.5,2.,abs(curl))),.66);
          // Mimo stopu pěny a okraj mělčiny jsou všechny členy přesně nulové.
          if(d>.001 || thick<.07){
            float l1=mix(lace(qa*vec2(1.25,2.1),pix*2.1),lace(qb*vec2(1.25,2.1),pix*2.1),w),l2=mix(lace(qa*3.1,pix*3.1),lace(qb*3.1,pix*3.1),w),l3=${lite ? 'l2' : 'mix(lace(qa*7.3,pix*7.3),lace(qb*7.3,pix*7.3),w)'},fine=fade(mix(vnoise(qa*19.),vnoise(qb*19.),w),pix*19.);
            foam=smoothstep(1.-d,1.27-d*.75,.40*l1+.28*l2+.22*l3+.10*fine)*mix(.35,1.,d)+(1.-smoothstep(.0,.07,thick))*.18*l2*smoothstep(.2,.7,sp);}
        }
        #endif
        foam=clamp(foam,0.,1.)*smoothstep(.0,.02,thick);
        vec3 col=re*F+(bed+sc_)*(1.-F)+glint*(1.-foam);vec3 white=vec3(.80)*(${night ? 'vec3(.045,.060,.090)' : 'vec3(.46)'}+light*.14*lit*(.75+.5*n.x*L.x+.5*n.z*L.z));
        float al=1.;
        #ifndef GRAB
        al=F+(1.-through.g)*(1.-F);
        #endif
        col=mix(col,white,foam*.80);al=mix(al,1.,foam*.80);
        float shore=smoothstep(0.,.018,thick);gl_FragColor=vec4(col,al)*shore;}` }));
  m.fragmentShader = m.fragmentShader.replaceAll('projectionMatrix_', 'projM').replace('uniform mat4 viewM,mirM;', 'uniform mat4 viewM,mirM,projM;'); m.uniforms.projM = { value: new T.Matrix4() }; m.uniforms.mirM = { value: new T.Matrix4() };
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; scene.add(mesh);
  const gl = renderer.getContext(), hold = (cam) => { const U = m.uniforms; U.unproj.value.copy(cam.projectionMatrixInverse); U.world.value.copy(cam.matrixWorld); U.viewM.value.copy(cam.matrixWorldInverse); U.projM.value.copy(cam.projectionMatrix); m.uniformsNeedUpdate = true; }; let copy = null;
  const fresh = (w, h) => { if (copy && copy.width === w && copy.height === h) return false; copy?.depthTexture.dispose(); copy?.dispose(); copy = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType) }); return true; };
  /* Lom na telefonu: dno a to, co stojí ve vodě (vrstva 6), se nakreslí zvlášť předem. Čip iPhonu kreslí po dlaždicích a kopie rozkresleného obrazu uprostřed snímku by ho nutila
     odložit a znovu načíst celý obraz i s vyhlazováním hran, asi sto megabajtů na snímek. */
  const low = new T.PerspectiveCamera(); low.layers.set(6); low.matrixAutoUpdate = false; if (lite && rich) for (const l of lights) l.layers.enable(6);
  const floor_ = (cam, w, h) => { fresh(w, h); low.matrixWorld.copy(cam.matrixWorld); low.matrixWorldInverse.copy(cam.matrixWorldInverse); low.projectionMatrix.copy(cam.projectionMatrix); low.projectionMatrixInverse.copy(cam.projectionMatrixInverse); low.matrixWorldAutoUpdate = false;
    const [x,y,right,top] = crop(w,h);
    copy.scissorTest = true; copy.scissor.set(x,y,right-x,top-y);
    renderer.setRenderTarget(copy); renderer.setClearColor(0,0); renderer.render(scene, low); m.uniforms.image.value = copy.texture; m.uniforms.deep_.value = copy.depthTexture; };
  /* na počítači se těsně před kreslením hladiny odloží, co je zatím vidět: dno, kameny i hloubka; z toho se skládá lom */
  if (lite && rich) mesh.onBeforeRender = (r, s, cam) => hold(cam);
  else if (rich) mesh.onBeforeRender = (r, s, cam) => {
    const to = renderer.getRenderTarget(); if (!to?.depthTexture) return; const U = m.uniforms;
    if (fresh(to.width, to.height)) { renderer.setRenderTarget(copy); renderer.clear(); renderer.setRenderTarget(to); }
    const a = renderer.properties.get(to), b = renderer.properties.get(copy), src = a.__webglMultisampledFramebuffer ?? a.__webglFramebuffer; U.image.value = copy.texture; U.deep_.value = copy.depthTexture;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.__webglFramebuffer); const [x,y,right,top]=crop(to.width,to.height); gl.blitFramebuffer(x,y,right,top,x,y,right,top, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, src);
    hold(cam);
  }; else mesh.onBeforeRender = (r, s, cam) => { m.uniforms.viewM.value.copy(cam.matrixWorldInverse); m.uniforms.projM.value.copy(cam.projectionMatrix); m.uniformsNeedUpdate = true; };
  // Rozsah vychází z celých dílků sítě, ne z několika bodů. I při
  // rychlé otočce nebo pohledu podél řeky tak voda zůstane v záběru.
  const chunks = [];
  const point = new T.Vector3(), boxes = new Map();
  for(let i=0;i<I.length;i+=3){
    const first=I[i], key=floor(first/row/8)*128+floor((first%row)/8);
    let box=boxes.get(key);
    if(!box){box=new T.Box3();boxes.set(key,box);}
    for(let n=i;n<i+3;n++) box.expandByPoint(point.fromArray(P,I[n]*3));
  }
  for(const box of boxes.values()) chunks.push(box.expandByScalar(river ? .015 : sea ? .9 : .32));
  const vp=new T.Matrix4(), frustum=new T.Frustum(), clip=new T.Box3();
  const bounds = new T.Box3(), rect = [0,0,0,0];
  function seen(cam) {
    vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);bounds.makeEmpty();
    const e=vp.elements;
    for(const box of chunks){
      if(!frustum.intersectsBox(box))continue;
      // Pole přes rovinu oka se po dělení w nedá omezit promítnutím rohů.
      const a=box.min,b=box.max;
      if(e[15]+min(e[3]*a.x,e[3]*b.x)+min(e[7]*a.y,e[7]*b.y)+min(e[11]*a.z,e[11]*b.z)<.001){
        bounds.min.set(-1,-1,0);bounds.max.set(1,1,1);return true;
      }
      bounds.union(clip.copy(box).applyMatrix4(vp));
    }
    return !bounds.isEmpty();
  }
  function crop(w,h){
    const {min:a,max:b}=bounds;
    rect[0]=floor(clamp(.5*a.x+.38,0,1)*w);
    rect[1]=floor(clamp(.5*a.y+.38,0,1)*h);
    rect[2]=Math.ceil(clamp(.5*b.x+.62,0,1)*w);
    rect[3]=Math.ceil(clamp(.5*b.y+.62,0,1)*h);
    m.uniforms.frameBox.value.set((rect[0]+.5)/w,(rect[1]+.5)/h,(rect[2]-.5)/w,(rect[3]-.5)/h);
    return rect;
  }
  return { mesh, seen, under: lite && rich ? floor_ : null, mirror: m.uniforms.mirM.value, dispose() { copy?.depthTexture.dispose(); copy?.dispose(); } };
}
