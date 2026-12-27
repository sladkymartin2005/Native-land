/* Tábor u řeky ve skutečném měřítku: 1 jednotka = 1 metr, kamera v počátku, −z = výchozí směr pohledu.
   Obloha, kopce a sluneční světlo jsou z HDR fotografie, povrchy z fotoskenů. Vyrábí scripts/build_camp.py. */
import * as T from '../vendor/three/three.js';

const { sin, cos, hypot, PI, max, min, abs, exp, sqrt, atan2, floor } = Math, TAU = 2 * PI;
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const V = (x, y, z) => new T.Vector3(x, y, z);
const random = (seed) => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- společné části shaderů ---------- */
const NOISE = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;
const WIND = `
float gust(vec2 p){float a=sin(dot(p,vec2(.16,.07))-clock*.85),b=sin(dot(p,vec2(-.05,.23))-clock*1.27+1.7);return .5+.3*a+.2*b*a+.12*sin(clock*.31);}`;
const SKY = `
uniform sampler2D pano,dome;uniform float turn;
vec3 undo(vec3 c){c=min(pow(c,vec3(2.2)),vec3(.976));return c/(1.-c);}
vec3 skyAt(vec3 r){float el=degrees(asin(clamp(r.y,-1.,1.))),u=fract(atan(r.x,-r.z)/6.2831853+turn);
  vec3 a=undo(textureLod(dome,vec2(u,.5+el/180.),0.).rgb);
  if(el>-3.9&&el<30.)a=mix(a,undo(textureLod(pano,vec2(u,(el+4.)/34.),0.).rgb),smoothstep(30.,26.,el));return a;}`;

/* Měkké stíny PCSS: polostín se rozšiřuje se vzdáleností od toho, co stíní. */
const SPAN = 116, DEEP = 230;
function softShadows(samples) {
  const c = T.ShaderChunk; if (c.nlSoft) return; c.nlSoft = '1';
  c.shadowmap_pars_fragment = c.shadowmap_pars_fragment.replace('#ifdef USE_SHADOWMAP', `#ifdef USE_SHADOWMAP
  #ifndef NL_CLOCK
  uniform float clock;
  #endif
  vec2 disk(int i,float n,float a){float r=sqrt((float(i)+.5)/n),t=float(i)*2.3999632+a;return r*vec2(cos(t),sin(t));}
  float pcss(sampler2D m,vec3 c){
    float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,z=0.,n=0.;
    c.xy+=.00042*vec2(sin(clock*1.7+c.y*160.),cos(clock*1.3+c.x*140.));
    for(int i=0;i<${samples - 4};i++){float d=unpackRGBAToDepth(texture2D(m,c.xy+disk(i,${samples - 4}.,a)*.0052));if(d<c.z-.0006){z+=d;n+=1.;}}
    if(n<.5)return 1.;
    float r=clamp((c.z-z/n)*${(DEEP / SPAN * .011).toFixed(5)},.00028,.0075),s=0.;
    for(int i=0;i<${samples};i++)s+=step(c.z-.0004-r*.05,unpackRGBAToDepth(texture2D(m,c.xy+disk(i,${samples}.,a)*r)));
    return s/${samples}.;
  }`).replace(/#if defined\( SHADOWMAP_TYPE_PCF \)/, 'shadow=pcss(shadowMap,shadowCoord.xyz);\n#if 0\n#elif defined( SHADOWMAP_TYPE_PCF )');
}

export async function createCamp({ canvas, gl, scene: d, load, small, still }) {
  const rand = random(d.seed), R = (a, b) => a + rand() * (b - a), trash = new Set(), keep = (o) => (trash.add(o), o);
  const clock = { value: 0 }, lite = small;
  softShadows(lite ? 12 : 18);

  /* ---------- krajina jako funkce ---------- */
  const mid = (x) => -12.6 + 4.6 * sin(x * .045 + .15) + 1.3 * sin(x * .12 + 1), slope = (x) => .207 * cos(x * .045 + .15) + .156 * cos(x * .12 + 1);
  const half = (x) => 4.5 + .6 * sin(x * .21 + 2) + .35 * sin(x * .53);
  const wob = (x, z) => .5 * sin(x * .9 + z * .4) + .28 * sin(x * 1.7 - z * 1.3 + 2);
  const bank = (x, z) => abs(z - mid(x)) / sqrt(1 + slope(x) ** 2) - half(x) - .45 * wob(x, z);
  const [cx, cz] = d.camp;
  function height(x, z) {
    const b = bank(x, z), r = hypot(x, z);
    const bed = -.12 - .85 * smooth(0, -3.6, b) + .05 * sin(x * 2.3 + z * 3.1);
    const land = 1.12 * smooth(-.1, 5.2, b) + .5 * smooth(5, 17, b) + .16 * sin(x * .19 + 1) * sin(z * .23) * smooth(3, 10, b) + .035 * sin(x * 1.3 + z * .7) * smooth(1, 4, b) + .75 * sin(x * .021 + 2) * sin(z * .027 + 1) * smooth(45, 120, r);
    return b < 0 ? mix(land, bed, smooth(0, -.5, b)) : land - .05 * (1 - smooth(0, .7, b));
  }
  const camp = (x, z) => 1 - smooth(d.radius * .55, d.radius + 7, hypot(x - cx, z - cz));
  const eye = height(0, 0) + 1.66;

  /* ---------- podklady ---------- */
  const names = ['panorama', 'sky', 'turf', 'turf-n', 'soil', 'soil-n', 'pebbles', 'pebbles-n', 'bark', 'bark-n', 'hide', 'hide-n', 'leaves', 'grass', 'rocks'];
  const [bin, ...pics] = await Promise.all([load.bytes('rocks.bin'), ...names.map((n) => load.texture(n + '.webp'))]);
  const tex = Object.fromEntries(names.map((n, i) => [n, keep(pics[i])]));
  for (const n of names) { const t = tex[n]; t.colorSpace = /-n$|panorama|sky/.test(n) ? T.NoColorSpace : T.SRGBColorSpace; t.wrapS = t.wrapT = /panorama|sky|leaves|grass/.test(n) ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.anisotropy = lite ? 4 : 8; }
  for (const n of ['panorama', 'sky']) { const t = tex[n]; t.wrapS = T.RepeatWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; }

  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: false, powerPreference: 'high-performance' });
  renderer.info.autoReset = false;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 1, .12, 900); camera.position.y = eye;
  const skyU = { pano: { value: tex.panorama }, dome: { value: tex.sky }, turn: { value: d.sky.turn } };

  /* ---------- obloha a světlo z HDR fotografie ---------- */
  const az = (d.sky.sun - d.sky.turn) * TAU, lift = d.sky.height * PI / 180, L = V(sin(az) * cos(lift), sin(lift), -cos(az) * cos(lift));
  const skyMat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { ...skyU, L: { value: L } },
    vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}',
    fragmentShader: `varying vec3 v;uniform vec3 L;${SKY}void main(){vec3 r=normalize(v);vec3 c=skyAt(r);gl_FragColor=vec4(c+vec3(60.,46.,28.)*smoothstep(.99990,.99997,dot(r,L)),1.);}` });
  const sky = new T.Mesh(new T.SphereGeometry(10, 48, 32), skyMat); sky.renderOrder = -10; sky.frustumCulled = false;
  { const s = new T.Scene(), p = new T.PMREMGenerator(renderer); s.add(sky); scene.environment = keep(p.fromScene(s, 0, .1, 50)).texture; p.dispose(); }
  scene.add(sky);
  const sun = new T.DirectionalLight(new T.Color(...d.sky.light), 1);
  sun.position.copy(L).multiplyScalar(110).add(V(2, 0, -24)); sun.target.position.set(2, 0, -24); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -SPAN / 2, right: SPAN / 2, top: 34, bottom: -34, near: 1, far: DEEP + 1 });
  sun.shadow.mapSize.set(lite ? 2048 : 4096, lite ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;
  scene.add(sun, sun.target); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;

  /* úprava běžného materiálu: hodiny pro stín, vítr a prosvítání proti slunci */
  function tune(m, { vertex = '', begin = '', pars = '', wind = '', color = '', through = 0, flat = false, normal = '', rough = '', uniforms = {}, end = '' }) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { clock }, uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float clock;varying vec3 vW;\n${wind ? WIND : ''}\n${vertex}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${begin}`)
        .replace('#include <project_vertex>', `vec4 nlW=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          nlW=instanceMatrix*nlW;
          #endif
          nlW=modelMatrix*nlW;${wind}
          vW=nlW.xyz;vec4 mvPosition=viewMatrix*nlW;gl_Position=projectionMatrix*mvPosition;`)
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=nlW;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#define NL_CLOCK\n#include <common>\nuniform float clock;varying vec3 vW;\n${pars}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`);
      if (flat) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
      if (normal) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', normal);
      if (rough) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;${rough}`);
      if (through) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS>0
        {float into=max(dot(-geometryViewDir,directLight.direction),0.);
        reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*RECIPROCAL_PI*(${through.toFixed(2)}*(.35+.65*max(-dot(geometryNormal,directLight.direction),0.))+${(through * 1.9).toFixed(2)}*into*into*into)+diffuseColor.rgb*directionalLights[0].color*.016;}
        #endif`);
      if (end) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `${end}\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => [vertex, begin, pars, wind, color, through, flat, normal, rough, end].join('|');
    return keep(m);
  }
  const add = (g, m, cast = true, take = true) => { const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = take; scene.add(o); return o; };
  const std = (o) => new T.MeshStandardMaterial({ metalness: 0, roughness: .92, ...o });
  const geo = (o, index) => { const g = new T.BufferGeometry(); for (const k in o) g.setAttribute(k, new T.Float32BufferAttribute(o[k][0], o[k][1])); if (index) g.setIndex(index); return g; };

  /* ---------- terén: kruhová síť, hustá u kamery, s výškovým mapováním (displacement) ---------- */
  {
    const A = lite ? 400 : 512, N = lite ? 230 : 290, q = (420 / .45) ** (1 / N), P = [], Nn = [], K = [], I = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= A; i++) {
      const r = .45 * q ** j, a = i / A * TAU, x = r * sin(a), z = -r * cos(a), y = height(x, z), e = max(.05, r * .012);
      const n = V(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(), b = bank(x, z);
      P.push(x, y, z); Nn.push(n.x, n.y, n.z);
      let shade = 1; for (const t of d.tipis) { const k = hypot(x - t[0], z - t[1]) / t[2]; shade *= 1 - .55 * exp(-((max(0, k - .75) * 3) ** 2)); }
      K.push(1 - smooth(.6, 3.4, b + .9 * wob(x * .7, z)), camp(x, z) * .95, shade);
      if (j < N && i < A) { const k = j * (A + 1) + i; I.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); }
    }
    const pack = `
    uniform sampler2D tA,tB,tC,nA,nB,nC;varying vec3 vK;${NOISE}`;
    const m = tune(std({ roughness: .95 }), {
      vertex: `attribute vec3 kind;varying vec3 vK;uniform sampler2D nA,nB,nC;`,
      begin: `vK=kind;float near=1.-smoothstep(7.,16.,length(position.xz));
        if(near>0.){float dA=textureLod(nA,position.xz/2.3,1.).b*.055,dB=textureLod(nB,position.xz/2.6,1.).b*.03,dC=textureLod(nC,position.xz/1.7,1.).b*.085;
        transformed+=normal*near*(mix(mix(dA,dB,kind.y),dC,kind.x)-.03);}`,
      pars: pack + SKY + `vec3 wA;vec2 far2(vec2 p){return mat2(.8,.6,-.6,.8)*p*.37;}`,
      uniforms: { tA: { value: tex.turf }, tB: { value: tex.soil }, tC: { value: tex.pebbles }, nA: { value: tex['turf-n'] }, nB: { value: tex['soil-n'] }, nC: { value: tex['pebbles-n'] }, ...skyU },
      color: `
        vec2 p=vW.xz;float dist=length(vW-cameraPosition),big=fbm(p*.11),low=fbm(p*.021+7.);
        vec3 hA=texture2D(nA,p/2.3).rgb,hB=texture2D(nB,p/2.6).rgb,hC=texture2D(nC,p/1.7).rgb;
        float kC=clamp(vK.x+(big-.5)*.5*step(.02,vK.x)*step(vK.x,.98),0.,1.),kB=clamp(vK.y+(big-.5)*1.1*smoothstep(0.,.2,vK.y),0.,1.);
        wA=vec3((1.-kB)*(1.-kC),kB*(1.-kC),kC)*1.6+vec3(hA.b,hB.b,hC.b)*.55*step(.02,vec3((1.-kB)*(1.-kC),kB*(1.-kC),kC));
        float top=max(wA.x,max(wA.y,wA.z));wA=max(wA-top+.28,0.);wA/=wA.x+wA.y+wA.z;
        vec3 a=mix(texture2D(tA,p/2.3).rgb,texture2D(tA,far2(p)).rgb,.45),b=mix(texture2D(tB,p/2.6).rgb,texture2D(tB,far2(p)).rgb,.35),c=mix(texture2D(tC,p/1.7).rgb,texture2D(tC,far2(p)).rgb,.25);
        a*=mix(vec3(.72,.74,.6),vec3(1.,.93,.72),low)*(.72+.56*big);
        a=mix(a,mix(vec3(.225,.185,.095),vec3(.36,.285,.155),big)*(.8+.4*vnoise(p*vec2(.9,2.3))),smoothstep(22.,75.,dist));
        vec3 col=a*wA.x+b*wA.y+c*wA.z;
        float wet=1.-smoothstep(.02,.3,vW.y+(big-.5)*.2);col*=mix(1.,.42,wet);col*=vK.z;
        col*=mix(1.,.62+.38*(hA.b*wA.x+hB.b*wA.y+hC.b*wA.z)*1.6,.7);
        diffuseColor.rgb=col;`,
      rough: `roughnessFactor=mix(.96,.42,1.-smoothstep(.0,.22,vW.y));`,
      normal: `
        vec2 nn=(hA.xy*wA.x+hB.xy*wA.y+hC.xy*wA.z)*2.-1.;nn*=1.25*(1.-smoothstep(18.,60.,dist));
        vec3 wn=inverseTransformDirection(normal,viewMatrix);normal=normalize((viewMatrix*vec4(normalize(wn+vec3(nn.x,0.,-nn.y)),0.)).xyz);`,
      end: `{vec3 e=normalize(vW-cameraPosition);e.y=.012+.02*vnoise(vec2(atan(e.x,e.z)*40.,1.));outgoingLight=mix(outgoingLight,skyAt(normalize(e)),smoothstep(110.,400.,dist)*.72);}`,
    });
    const g = geo({ position: [P, 3], normal: [Nn, 3], kind: [K, 3], uv: [new Array(P.length / 3 * 2).fill(0), 2] }, I); g.computeBoundingSphere();
    const cut = Array.from({ length: 8 }, () => []); for (let j = 0; j < N; j++) for (let i = 0; i < A; i++) { const k = (j * A + i) * 6; cut[floor(i / A * 8)].push(I[k], I[k + 1], I[k + 2], I[k + 3], I[k + 4], I[k + 5]); }
    cut.forEach((ix, q) => { const h = new T.BufferGeometry(); for (const n in g.attributes) h.setAttribute(n, g.attributes[n]); h.setIndex(ix); const a = (q + .5) / 8 * TAU; h.boundingSphere = new T.Sphere(V(sin(a) * 225, 0, -cos(a) * 225), 232); add(h, m, false); });
  }

  /* ---------- fraktální stromy: každá větev se opakovaně dělí podle stejného pravidla ---------- */
  const barkMat = tune(std({ map: tex.bark, normalMap: tex['bark-n'], vertexColors: true, roughness: .95 }), {
    vertex: 'attribute vec2 flex;', wind: `{float g=gust(nlW.xz);nlW.xyz+=vec3(.9,-.05,.35)*flex.y*(g*.5+.5*g*sin(clock*1.35+flex.x));}`,
    normal: `{vec3 t=texture2D(normalMap,vNormalMapUv).xyz;t.xy=(t.xy*2.-1.)*1.5;t.z=sqrt(max(.05,1.-dot(t.xy,t.xy)));normal=normalize(tbn*t);}` });
  barkMat.normalMap.userData = {};
  const leafMat = tune(std({ map: tex.leaves, vertexColors: true, side: T.DoubleSide, alphaTest: .42, roughness: .78, envMapIntensity: .8 }), {
    vertex: 'attribute vec2 flex;', through: .62, flat: true,
    wind: `{float g=gust(nlW.xz);nlW.xyz+=vec3(.9,-.05,.35)*flex.y*(g*.5+.5*g*sin(clock*1.35+flex.x));
      float f=uv2y*(.35+g);nlW.xyz+=.055*f*vec3(sin(clock*5.1+flex.x*7.+nlW.y*2.),sin(clock*6.3+flex.x*11.),cos(clock*4.7+flex.x*5.));}`,
    begin: 'float uv2y=fract(uv.y*2.);',
    color: `{vec3 e=normalize(cross(dFdx(vW),dFdy(vW)));float side=abs(dot(e,normalize(vW-cameraPosition)));diffuseColor.a=texture2D(map,vMapUv,-1.2).a*smoothstep(.10,.32,side)*1.15;}` });
  leafMat.alphaToCoverage = true;
  function tree(seed, { tall = 13, light = false, bush = false, card = 0, tint = [1, 1, 1], stems = .035 }) {
    const r = random(seed), Q = (a, b) => a + r() * (b - a), B = { p: [], n: [], u: [], c: [], f: [], i: [] }, F = { p: [], n: [], u: [], c: [], f: [], i: [] }, tips = [];
    const top = card ? 1 : bush ? 2 : 4;
    function limb(p, dir, len, rad, lvl, phase, sway) {
      const seg = lvl === 0 ? 9 : lvl < 3 ? 5 : 3, side = lvl === 0 ? 14 : lvl === 1 ? 9 : lvl === 2 ? 6 : 4, pts = [p.clone()], dirs = [dir.clone()];
      const bend = V(Q(-1, 1), Q(-.2, .5), Q(-1, 1)).multiplyScalar(lvl ? .32 : .16); let q = p.clone(), v = dir.clone();
      for (let i = 1; i <= seg; i++) { v.addScaledVector(bend, 1 / seg).add(V(Q(-1, 1), lvl > 2 ? Q(-.7, .4) : Q(-.2, .9), Q(-1, 1)).multiplyScalar(.11)).normalize(); q = q.clone().addScaledVector(v, len / seg); pts.push(q); dirs.push(v.clone()); }
      const end = lvl >= top ? .25 : .58, at = (t) => rad * mix(1, end, t);
      if (!(light && lvl > 1) && !(lvl === 4 && r() < .6)) {
        const base = B.p.length / 3, up = abs(dir.y) > .9 ? V(1, 0, 0) : V(0, 1, 0);
        for (let i = 0; i <= seg; i++) {
          const t = i / seg, X = up.clone().cross(dirs[i]).normalize(), Y = dirs[i].clone().cross(X);
          for (let j = 0; j <= side; j++) {
            const a = j / side * TAU, flare = lvl ? 1 : 1 + .95 * exp(-t * 9) * (1 + .32 * sin(a * 5 + seed)) + .07 * sin(a * 3 + t * 5), k = at(t) * flare, n = X.clone().multiplyScalar(cos(a)).addScaledVector(Y, sin(a));
            B.p.push(pts[i].x + n.x * k, pts[i].y + n.y * k, pts[i].z + n.z * k); B.n.push(n.x, n.y, n.z);
            B.u.push(j / side * max(1, Math.round(rad * 5)), t * len / 1.5); const s = lvl ? .85 : .55 + .45 * smooth(0, .2, t); B.c.push(s, s, s); B.f.push(phase, mix(sway, sway + (lvl + 1) * .012 * len / 3, t));
            if (i < seg && j < side) { const o = base + i * (side + 1) + j; B.i.push(o, o + 1, o + side + 1, o + 1, o + side + 2, o + side + 1); }
          }
        }
      }
      const sw = sway + (lvl + 1) * .012 * len / 3;
      if (lvl >= top - 1) for (let i = 1; i <= seg; i++) tips.push([pts[i], dirs[i], phase + i, sw]);
      if (lvl >= top) return;
      const kids = lvl === 0 ? 5 : lvl === 1 ? 5 : 4;
      for (let k = 0; k < kids; k++) {
        const t = k === 0 ? 1 : lvl === 0 ? Q(.42, .98) : Q(.3, 1), i = min(seg, floor(t * seg)), s = t * seg - i, o = pts[i].clone().lerp(pts[min(seg, i + 1)], s);
        const a = k * 2.4 + Q(-.5, .5) + lvl, spread = k === 0 ? .22 : lvl === 0 ? Q(.5, .95) : Q(.45, 1.0), X = V(0, 1, .01).cross(dirs[i]).normalize(); if (!X.lengthSq()) X.set(1, 0, 0); const Y = dirs[i].clone().cross(X);
        const nd = dirs[i].clone().multiplyScalar(cos(spread)).addScaledVector(X, sin(spread) * cos(a)).addScaledVector(Y, sin(spread) * sin(a)); if (lvl < 2) nd.y += .12; nd.normalize();
        limb(o, nd, len * (lvl === 0 ? Q(.68, .92) : Q(.55, .8)), at(t) * (k === 0 ? .86 : Q(.42, .66)), lvl + 1, r() * 6.28, mix(sway, sw, t));
      }
    }
    if (bush) for (let i = 0; i < 6; i++) limb(V(Q(-.3, .3), -.1, Q(-.3, .3)), V(Q(-.7, .7), 1, Q(-.7, .7)).normalize(), tall * Q(.4, .55), stems, 0, r() * 6, 0);
    else limb(V(0, -.35, 0), V(Q(-.13, .13), 1, Q(-.13, .13)).normalize(), tall * .34, tall * .034, 0, 0, 0);
    const c = V(0, 0, 0); let hi = 0, wide = 0; for (const t of tips) c.add(t[0]); c.divideScalar(tips.length); for (const t of tips) { hi = max(hi, t[0].y); wide = max(wide, t[0].distanceTo(c)); }
    const every = light ? 5 : 1, per = card ? 3 : bush ? 1 : light ? 1 : lite ? 3 : 4;
    tips.forEach(([p, dir, ph, sw], k) => {
      if (k % every) return;
      for (let e = 0; e < per; e++) {
        const size = (card || (bush ? .8 : 1.15)) * Q(.8, 1.25) * (light ? 2.3 : 1), a = V(Q(-1, 1), Q(-.75, .55), Q(-1, 1)).add(dir).normalize(), b = V(Q(-1, 1), Q(-1, 1), Q(-1, 1)).cross(a).normalize(), o = p.clone().add(V(Q(-.3, .3), Q(-.3, .3), Q(-.3, .3)).multiplyScalar(card ? card * .4 : 1));
        const cell = floor(r() * 4), u0 = (cell % 2) * .5, v0 = cell > 1 ? 0 : .5, base = F.p.length / 3, n = o.clone().sub(c).multiplyScalar(1 / wide), depth = clamp(n.length(), 0, 1); n.y += .25; n.add(V(Q(-1, 1), Q(-1, 1), Q(-1, 1)).multiplyScalar(.55)).normalize();
        const s = (.5 + .5 * depth ** 1.4) * Q(.82, 1.12), warm = Q(-.05, .1);
        for (const [x, y] of [[-.5, 0], [.5, 0], [-.5, 1], [.5, 1]]) {
          const w = o.clone().addScaledVector(b, x * size).addScaledVector(a, y * size), nn = n.clone().addScaledVector(b, x * .5).normalize();
          F.p.push(w.x, w.y, w.z); F.n.push(nn.x, nn.y, nn.z); F.u.push(u0 + (x + .5) * .498 + .001, v0 + y * .498 + .001); F.c.push(s * (1 + warm) * tint[0], s * tint[1], s * (1 - warm) * tint[2]); F.f.push(ph, sw);
        }
        F.i.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
      }
    });
    const out = (o) => geo({ position: [o.p, 3], normal: [o.n, 3], uv: [o.u, 2], color: [o.c, 3], flex: [o.f, 2] }, o.i);
    return [out(B), out(F)];
  }
  // kamera se nehýbe, stačí tedy kreslit výseče, které jsou v záběru
  const PIES = 12, pie = (x, z) => floor(((atan2(x, -z) / TAU + 1.5) % 1) * PIES) % PIES;
  const slices = (list) => { const s = Array.from({ length: PIES }, () => []); for (const v of list) s[pie(v[0], v[1])].push(v); return s.filter((v) => v.length); };
  const fence = (o, extra) => { o.computeBoundingSphere(); o.boundingSphere.radius += extra; };
  const M = new T.Matrix4(), qt = new T.Quaternion(), UP = V(0, 1, 0);
  function plant([a, b], all, cast = true) {
    for (const list of slices(all)) for (const [g, m] of [[a, barkMat], [b, leafMat]]) {
      const o = new T.InstancedMesh(g, m, list.length); list.forEach(([x, z, s, t], i) => o.setMatrixAt(i, M.compose(V(x, height(x, z) - .05, z), qt.setFromAxisAngle(UP, t), V(s, s * R(.95, 1.08), s))));
      o.castShadow = cast; o.receiveShadow = true; fence(o, 1); scene.add(o);
    }
  }
  const kinds = [[], [], []]; d.trees.forEach(([x, z, s = 1], i) => kinds[i % 3].push([x, z, s, R(0, TAU)]));
  kinds.forEach((l, i) => l.length && plant(tree(d.seed + 11 + i * 7, { tall: 13 }), l));
  const shrubs = []; for (let i = 0; i < 900 && shrubs.length < 34; i++) { const x = R(-60, 60), z = mid(x) + (rand() < .6 ? -1 : 1) * R(6, 12), b = bank(x, z); if (b > 1.4 && b < 7 && hypot(x, z) > 15 && !(z < 0 && abs(x - cx * .5) < 13)) shrubs.push([x, z, R(.7, 1.5), R(0, TAU)]); }
  plant(tree(d.seed + 5, { tall: 2.6, bush: true }), shrubs);
  { const far = []; for (let i = 0; i < 74; i++) { const a = R(0, TAU), r = R(95, 210) , x = r * sin(a), z = -r * cos(a) * .9; far.push(i % 3 ? [x, mid(x) + R(-1, 1) * 16 - 7 * (rand() < .5 ? 1 : -1), R(.7, 1.25), R(0, TAU)] : [x, z, R(.6, 1.1), R(0, TAU)]); } plant(tree(d.seed + 3, { tall: 13, light: true }), far.filter(([x, z]) => hypot(x, z) > 72 && bank(x, z) > 2), false); }

  /* ---------- tráva: trsy s průhledností (alpha masking) a skutečná stébla u kamery ---------- */
  const bend = (k) => `{float g=gust(nlW.xz),s=${k};nlW.x+=s*(.10+.34*g+.09*sin(clock*3.1+nlW.x*2.3+nlW.z*1.7));nlW.z+=s*(.05+.13*g+.07*sin(clock*2.6+nlW.x*3.1));nlW.y-=s*g*.10;}`;
  function field(g, m, all) { return slices(all).map((list) => {
    const o = new T.InstancedMesh(g, m, list.length), col = new T.Color();
    list.forEach(([x, z, w, h, t, c, dy = 0], i) => { o.setMatrixAt(i, M.compose(V(x, height(x, z) + dy, z), qt.setFromAxisAngle(UP, t), V(w, h, w))); o.setColorAt(i, col.setRGB(...c)); });
    o.receiveShadow = true; fence(o, .6); scene.add(o); return o;
  }); }
  const cards = (rows, planes, bow) => { const P = [], N = [], U = [], I = []; for (let k = 0; k < planes; k++) { const a = k * PI / planes; for (let j = 0; j <= 2; j++) for (let i = 0; i <= 1; i++) { const x = i - .5, y = j / 2, z = bow * (y * y - .3); const b = P.length / 3; P.push(x * cos(a) - z * sin(a), y, x * sin(a) + z * cos(a)); N.push(0, 1, 0); U.push(mix(rows[0], rows[1], i), mix(rows[2], rows[3], y)); if (i < 1 && j < 2) I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } return geo({ position: [P, 3], normal: [N, 3], uv: [U, 2] }, I); };
  const grassMat = tune(std({ map: tex.grass, side: T.DoubleSide, alphaTest: .4, roughness: .9 }), { flat: true, through: .42, begin: 'float top=position.y;', wind: bend('top*top*.36') }); grassMat.alphaToCoverage = true;
  {
    const sets = [[], [], []], n = lite ? 13000 : 21000;
    for (let i = 0; i < n; i++) {
      const r = .9 + 83 * rand() ** 1.65, a = R(0, TAU), x = r * sin(a), z = -r * cos(a), b = bank(x, z), k = camp(x, z), pat = .5 + .5 * sin(x * .31 + 2 * sin(z * .21)) * cos(z * .27 + x * .1);
      if (b < 1.5 + rand() * 1.1 || rand() < k * 1.15) continue;
      const near = clamp(r / 8, .55, 1), g = R(.62, 1.1) * mix(.8, 1.08, pat), f2 = .5 + .5 * sin(x * .13 - z * .19 + 2.2 * sin(x * .07 + 1)), green = clamp((b < 9 ? .6 * (1 - b / 9) : 0) + .75 * smooth(.62, .95, f2) + R(-.12, .2), 0, 1);
      const rim = smooth(1.2, 6.5, b);
      sets[floor(rand() * 3)].push([x, z, R(1.1, 2.0) * mix(.5, 1, rim) * near * mix(1, 1.5, smooth(20, 80, r)), R(.32, .9) * mix(.6, 1.2, pat) * (1 - .6 * k) * mix(.42, 1, rim) * near, R(0, PI), [1.34 * g * (1 - green * .48), 1.24 * g * (1 - green * .12), 1.0 * g * (1 - green * .34)], -.05]);
    }
    sets.forEach((l, q) => field(cards([.03, .97, 1 - (q * 560 + 557) / 2048, 1 - (q * 560 + 20) / 2048], 2, .12), grassMat, l));
    const sage = [[], []]; for (let i = 0; i < 400 && sage[0].length + sage[1].length < 120; i++) { const r = 8 + 60 * rand() ** 1.2, a = R(0, TAU), x = r * sin(a), z = -r * cos(a); if (bank(x, z) < 3.5 || camp(x, z) > .3) continue; sage[i % 2].push([x, z, R(.6, 1.45), R(0, TAU)]); }
    sage.forEach((l, q) => plant(tree(d.seed + 31 + q, { tall: .95, bush: true, card: .3, tint: [1.75, 1.3, 2.35], stems: .014 }), l));
    const P = [], N = [], C = [], I = []; for (let j = 0; j <= 4; j++) { const t = j / 4; for (const s of j < 4 ? [-1, 1] : [0]) { P.push(s * .5 * (1 - t * .75), t, .32 * t * t); N.push(s * .55, .8, -.3); const k = .3 + .8 * t; C.push(k, k, k); } if (j < 4) { const b = j * 2; j < 3 ? I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) : I.push(b, b + 1, b + 2); } }
    const blades = [], tones = [[.50, .37, .16], [.42, .31, .13], [.56, .44, .21], [.33, .31, .11], [.38, .27, .12]];
    for (let i = 0; i < (lite ? 15000 : 30000); i++) { const r = 1.1 + 10.5 * rand() ** .8, a = R(0, TAU), X = r * sin(a), Z = -r * cos(a), c = floor(X * 2.6) * 7.3 + floor(Z * 2.6) * 3.1, clump = .5 + .5 * sin(c * 12.9), x = X + R(-.05, .05), z = Z + R(-.05, .05); if (bank(x, z) < 1.7 + rand() * 2.4 || rand() > .35 + clump) continue; const t = tones[floor(rand() * 5)], g = R(.75, 1.25), h = R(.16, .5) * (.65 + .6 * clump); blades.push([x, z, 1, h, R(0, TAU), t.map((v) => v * g), -.02]); }
    const bg = geo({ position: [P, 3], normal: [N, 3], color: [C, 3] }, I);
    const o = field(bg, tune(std({ side: T.DoubleSide, vertexColors: true, roughness: .72 }), { flat: true, through: .45, begin: 'float top=position.y;transformed.x*=.0085;transformed.z*=.35;', wind: bend('top*top*.22') }), blades); o.forEach((v) => v.layers.set(1));
  }
  camera.layers.enable(1);

  /* ---------- kameny ze skenů ---------- */
  const inWater = [];
  {
    const head = new Uint32Array(bin, 0, 6), shapes = []; let o = 24;
    for (let k = 0; k < 3; k++) { const nv = head[k * 2], ni = head[k * 2 + 1], f = new T.InterleavedBuffer(new Float32Array(bin, o, nv * 8), 8), g = new T.BufferGeometry(); o += nv * 32; g.setIndex(new T.BufferAttribute(new Uint32Array(bin, o, ni), 1)); o += ni * 4; g.setAttribute('position', new T.InterleavedBufferAttribute(f, 3, 0)); g.setAttribute('normal', new T.InterleavedBufferAttribute(f, 3, 3)); g.setAttribute('uv', new T.InterleavedBufferAttribute(f, 2, 6)); shapes.push(g); }
    const m = tune(std({ map: tex.rocks, roughness: .9 }), { pars: NOISE, color: `float wet=1.-smoothstep(.04,.2,vW.y+.08*vnoise(vW.xz*6.));diffuseColor.rgb*=vec3(1.18,1.12,1.02)*mix(1.,.4,wet)*mix(.8,1.12,vnoise(vW.xz*3.));`, rough: 'roughnessFactor=mix(.92,.3,1.-smoothstep(.04,.2,vW.y));' });
    const L3 = [[], [], []], e = new T.Euler();
    for (const [x, t, s] of d.rocks) { const z = mid(x) + t * half(x); inWater.push([x, z, s * .85]); L3[inWater.length % 3].push([x, z, s, .04 * s - height(x, z)]); }
    for (let i = 0; i < 420; i++) { const x = R(-46, 46), side = rand() < .5 ? -1 : 1, z = mid(x) + side * (half(x) * sqrt(1 + slope(x) ** 2) + R(-.7, 2.6)), s = .07 + .42 * rand() ** 4; if (hypot(x, z) < 3) continue; L3[i % 3].push([x, z, s, -.25 * s]); }
    for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; L3[i % 3].push([d.fire[0] + .62 * cos(a), d.fire[1] + .62 * sin(a), R(.13, .19), .02]); }
    L3.forEach((l, k) => { const o = new T.InstancedMesh(shapes[k], m, l.length); l.forEach(([x, z, s, y], i) => o.setMatrixAt(i, M.compose(V(x, height(x, z) + y, z), qt.setFromEuler(e.set(R(-.3, .3), R(0, TAU), R(-.3, .3))), V(s * R(.85, 1.25), s * R(.7, 1), s)))); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; scene.add(o); });
  }

  /* ---------- týpí: šitý plášť vypnutý na tyčích ---------- */
  const smokeFrom = [], tube = { p: [], n: [], u: [], c: [], i: [] };
  function pole(a, b, r0, r1, tone = 1, side = 7) {
    const D = b.clone().sub(a), len = D.length(), v = D.normalize(), X = (abs(v.y) > .95 ? V(1, 0, 0) : V(0, 1, 0)).cross(v).normalize(), Y = v.clone().cross(X), o = tube.p.length / 3, wob = V(R(-1, 1), 0, R(-1, 1)).multiplyScalar(len * .006), u0 = rand();
    for (let i = 0; i <= 5; i++) for (let j = 0; j <= side; j++) { const t = i / 5, q = j / side * TAU, r = mix(r0, r1, t), n = X.clone().multiplyScalar(cos(q)).addScaledVector(Y, sin(q)), p = a.clone().addScaledVector(v, t * len).addScaledVector(wob, sin(t * PI) + .5 * sin(t * 9)); tube.p.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); tube.n.push(n.x, n.y, n.z); tube.u.push(u0 + j / side * .22, t * len * .35); const k = tone * (i === 5 ? .8 : 1); tube.c.push(1.02 * k, .84 * k, .62 * k); if (i < 5 && j < side) { const e = o + i * (side + 1) + j; tube.i.push(e, e + 1, e + side + 1, e + 1, e + side + 2, e + side + 1); } }
  }
  {
    const c = { p: [], n: [], u: [], f: [], i: [] };
    const patch = (nu, nv, fn) => {
      const o = c.p.length / 3, P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, u, f] = fn(i / nu, j / nv); P.push(p); c.p.push(p.x, p.y, p.z); c.u.push(...u); c.f.push(...f); }
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = (a, b) => P[clamp(b, 0, nv) * (nu + 1) + a]; const wrap = P[j * (nu + 1)].distanceTo(P[j * (nu + 1) + nu]) < 1e-4, l = i === 0 && wrap ? nu - 1 : max(0, i - 1), r = i === nu && wrap ? 1 : min(nu, i + 1); const n = k(r, j).clone().sub(k(l, j)).cross(k(i, j + 1).clone().sub(k(i, j - 1))).normalize(); c.n.push(n.x, n.y, n.z); if (i < nu && j < nv) { const e = o + j * (nu + 1) + i; c.i.push(e, e + 1, e + nu + 1, e + 1, e + nu + 2, e + nu + 1); } }
    };
    d.tipis.forEach(([x, z, r, face, warm], q) => {
      const y = height(x, z), H = r * R(1.72, 1.86), n = 15, off = rand(), tilt = r * .2, sag = R(.03, .05), ph = rand() * 9, tone = R(.82, 1.06), F = V(sin(face), 0, cos(face)), S = V(cos(face), 0, -sin(face)), O = V(x, y, z);
      // a = úhel od vchodu, k = výška 0–1; vršek je posunutý dozadu, takže přední strana je delší a méně strmá
      const at = (a, k, out = 0) => {
        const pole = abs(sin(a * n / 2)), drape = 1 - sag * (1 - k) * (1 - (1 - pole) ** 1.7) * (1 + .5 * sin(a * 3 + ph)), wr = .006 * sin(a * 41 + ph + 5 * sin(k * 7)) * (1 - k) ** 2 + .008 * sin(k * 23 + a * 6 + ph) * (1 - k);
        const w = mix(r, .15, k) * (drape + wr) + out, hem = k < .02 ? .03 + .07 * pole * (1 + .6 * sin(a * 5 + ph)) : 0;
        return O.clone().addScaledVector(F, cos(a) * w * 1.05 - tilt * k).addScaledVector(S, sin(a) * w).add(V(0, k * H + hem, 0));
      };
      patch(lite ? 120 : 180, 30, (s, t) => { const a = (s - .5) * TAU, k = t * .985; return [at(a, k), [s + off, k], [sin(a) * mix(r, .15, k), k * H, warm, tone]]; });
      // kouřové klapky, otevřené po větru
      for (const s of [-1, 1]) patch(7, 9, (u, v) => { const k = mix(.70, .985, v), p = at(s * .05, k, .02); const w = u * mix(.25, .95, v) * r * .34; return [p.addScaledVector(S, s * w).addScaledVector(F, .07 + w * .35 + .08 * sin(v * 4 + u * 3)).add(V(0, u * v * .42, 0)), [off + .5 + s * u * .12, k * .62], [9, 9, 0, tone * .95]]; });
      // závěs vchodu, odhrnutý na stranu
      const slide = q % 3 === 0 ? .55 : q % 3 === 1 ? .28 : .06;
      patch(6, 8, (u, v) => { const k = mix(.035, .285, v), w = (u - .5) * r * .36; return [at((w + slide * r * .33) / mix(r, .15, k), k, .05 + .02 * sin(v * 6 + u * 4)), [off + .2 + u * .13, .1 + v * .3], [9, 9, 0, tone * .8]]; });
      for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU + PI / n, b = at(a, 0, -.07), t = at(a, 1, 0), dir = t.clone().sub(b); b.y = y - .1; const hub = O.clone().addScaledVector(F, -tilt).add(V(0, H * .985, 0)); pole(b, hub.clone().add(V(R(-.05, .05), 0, R(-.05, .05))).addScaledVector(hub.clone().add(V(cos(i * 2.4) * .06, 0, sin(i * 2.4) * .06)).sub(b).normalize(), r * R(.34, .62)), .055, .024, R(.75, 1.1)); }
      for (const s of [-1, 1]) { const tip = at(s * .05, .985, .02).addScaledVector(S, s * r * .32).addScaledVector(F, .25).add(V(0, .4, 0)), ft = O.clone().addScaledVector(F, -r * 1.05).addScaledVector(S, s * r * .75); ft.y = height(ft.x, ft.z) - .05; pole(ft, tip, .035, .02, .9); }
      for (let i = 0; i < 9; i++) { const p = at(0, .33 + i * .042, .035); pole(p.clone().addScaledVector(S, -.13), p.clone().addScaledVector(S, .13), .011, .008, 1.1, 5); }
      for (let i = 0; i < 22; i++) { const p = at((i + .5) / 22 * TAU, 0, .06); p.y = y; pole(p.clone().add(V(0, -.05, 0)), p.clone().add(V(R(-.05, .05), .17, R(-.05, .05))), .014, .012, .7, 5); }
      if (warm > .5) smokeFrom.push([O.clone().addScaledVector(F, -tilt * .7).add(V(0, H * 1.02, 0)), .75]);
    });
    const m = tune(std({ map: tex.hide, normalMap: tex['hide-n'], side: T.DoubleSide, roughness: .88 }), {
      vertex: 'attribute vec4 front;varying vec4 vF;', begin: 'vF=front;', pars: 'varying vec4 vF;' + NOISE, through: .16,
      color: `diffuseColor.rgb*=vF.w;
        vec2 dr=vec2(vF.x/.36,(vF.y-.78)/.66);float open=smoothstep(1.06,.97,length(dr)+.05*vnoise(vW.xy*5.));
        float slit=smoothstep(.10,.03,abs(vF.x)-.02*vF.y+.09)*smoothstep(3.9,4.2,vF.y);open=max(open,slit*step(vF.y,8.));
        diffuseColor.rgb*=1.-.965*open;`,
      normal: `{vec3 t=texture2D(normalMap,vNormalMapUv).xyz;t.xy=(t.xy*2.-1.)*1.7;t.z=sqrt(max(.05,1.-dot(t.xy,t.xy)));
        #ifdef USE_TANGENT
        #endif
        normal=normalize(tbn*t);}`,
      end: `{float fl=.82+.18*sin(clock*9.1+vF.z*9.)*sin(clock*5.3+2.);float in_=exp(-pow(max(vF.y-.35,0.)/1.15,2.))*vF.z*step(vF.y,8.);
        outgoingLight+=vec3(1.5,.52,.12)*fl*in_*(.26*texture2D(map,vMapUv).rgb*(1.-open)+.55*open*(1.2-.5*length(dr)));}` });
    add(geo({ position: [c.p, 3], normal: [c.n, 3], uv: [c.u, 2], front: [c.f, 4] }, c.i), m);
  }
  /* sušák na maso, dříví u ohně */
  { const [x, z, t] = d.rack, X = V(cos(t), 0, -sin(t)), Z = V(sin(t), 0, cos(t)), y = height(x, z), O = V(x, y, z), strips = { p: [], n: [], c: [], i: [] };
    for (const s of [-1, 1]) for (const k of [-1, 1]) pole(O.clone().addScaledVector(X, s * 1.5).addScaledVector(Z, k * .75).add(V(0, -.1, 0)), O.clone().addScaledVector(X, s * 1.5).addScaledVector(Z, -k * .16).add(V(0, 2.05, 0)), .035, .025);
    for (const [h, dz] of [[1.78, 0], [1.4, .2], [1.4, -.2]]) { pole(O.clone().addScaledVector(X, -1.75).addScaledVector(Z, dz).add(V(0, h, 0)), O.clone().addScaledVector(X, 1.75).addScaledVector(Z, dz).add(V(0, h + .04, 0)), .025, .02);
      for (let i = 0; i < 15; i++) { const o = strips.p.length / 3, c0 = O.clone().addScaledVector(X, -1.4 + i * .2 + R(-.04, .04)).addScaledVector(Z, dz + .03), w = R(.05, .08), l = R(.32, .52), k = R(.7, 1.2); for (let j = 0; j <= 3; j++) for (const s of [-1, 1]) { const p = c0.clone().addScaledVector(X, s * w + .02 * sin(j * 2 + i)).addScaledVector(Z, .02 * sin(j * 1.7 + i)).add(V(0, h + .02 - l * j / 3, 0)); strips.p.push(p.x, p.y, p.z); strips.n.push(Z.x, 0, Z.z); strips.c.push(.13 * k, .062 * k, .042 * k); if (j < 3 && s < 0) { const e = o + j * 2; strips.i.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); } } } }
    add(geo({ position: [strips.p, 3], normal: [strips.n, 3], color: [strips.c, 3] }, strips.i), tune(std({ vertexColors: true, side: T.DoubleSide, roughness: .7 }), { through: .3 }));
    const [fx, fz] = d.fire, fy = height(fx, fz); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; pole(V(fx + .42 * cos(a), fy + .02, fz + .42 * sin(a)), V(fx + .06 * cos(a + 2), fy + .42, fz + .06 * sin(a + 2)), .045, .03, .3); }
    for (let i = 0; i < 16; i++) { const h = floor(i / 6), k = i % 6; pole(V(fx + 2.1 + k * .13, fy + .07 + h * .12, fz - .5 + R(-.1, .1)), V(fx + 2.1 + k * .13 + R(-.05, .05), fy + .07 + h * .12, fz + .5 + R(-.1, .1)), R(.04, .065), .045, .7); }
    smokeFrom.push([V(fx, fy + .6, fz), .55]); }
  add(geo({ position: [tube.p, 3], normal: [tube.n, 3], uv: [tube.u, 2], color: [tube.c, 3] }, tube.i), tune(std({ map: tex.bark, vertexColors: true, roughness: .85 }), { color: 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.8)*1.25;' }));

  /* ---------- řeka: mapa proudění (flow map), rovinný odraz, pěna ---------- */
  const mirror = keep(new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 0 }));
  const waterU = { clock, mirror: { value: mirror.texture }, size: { value: new T.Vector2(1, 1) }, L: { value: L }, light: { value: new T.Color(...d.sky.light) }, ...skyU, flow: { value: null }, waves: { value: null }, shade: { value: null }, shadeM: { value: sun.shadow.matrix } };
  let water;
  {
    // vlnky: opakovatelná mapa normál ze součtu náhodných vln
    const n = 256, H = new Float32Array(n * n), w = []; for (let i = 0; i < 46; i++) { const a = R(0, TAU), f = 2 + 26 * rand() ** 1.6; w.push([Math.round(f * cos(a)), Math.round(f * sin(a)), R(0, TAU), 1 / (1 + f * .55)]); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (const [a, b, p, k] of w) s += k * (1 - abs(sin((a * x + b * y) / n * PI + p))) ** 1.5; H[y * n + x] = s; }
    const px = new Uint8Array(n * n * 4); let sc = 0; for (let i = 0; i < n * n; i++) sc = max(sc, abs(H[i] - H[(i + 1) % (n * n)]));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const h = (a, b) => H[((b + n) % n) * n + (a + n) % n], i = (y * n + x) * 4; px[i] = 128 + clamp((h(x - 1, y) - h(x + 1, y)) / sc, -1, 1) * 110; px[i + 1] = 128 + clamp((h(x, y - 1) - h(x, y + 1)) / sc, -1, 1) * 110; px[i + 2] = clamp(H[y * n + x] * 38, 0, 255); px[i + 3] = 255; }
    const t = keep(new T.DataTexture(px, n, n)); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; waterU.waves.value = t;
    // proud: rychlejší uprostřed, u břehu stojí a kameny obtéká
    const fw = 512, fh = 96, F = new Float32Array(fw * fh * 4); for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
      const x = -64 + 128 * (i + .5) / fw, z = mid(x) - 8 + 16 * (j + .5) / fh, b = -bank(x, z), sp = .25 + .95 * smooth(-.2, 3.2, b), l = hypot(1, slope(x)); let u = sp / l, v = sp * slope(x) / l, foam = .55 * smooth(.5, 0, b);
      for (const [a, c, r] of inWater) { const dx = x - a, dz = z - c, q = dx * dx + dz * dz, rr = r * r * 1.1, k = min(1, rr / max(q, rr * .6)); const un = (u * dx + v * dz) / max(q, .01); u -= k * (2 * un * dx - u) * .8; v -= k * (2 * un * dz - v) * .8; foam += 1.1 * exp(-(max(0, sqrt(q) - r * .9) ** 2) / .05) + (dx > 0 ? .85 * exp(-(dz * dz) / (rr * .8)) * exp(-dx / (r * 3.2)) * smooth(0, r, dx) : 0); }
      F.set([u, v, clamp(foam, 0, 1.4), b], (j * fw + i) * 4); }
    const f = keep(new T.DataTexture(Uint16Array.from(F, T.DataUtils.toHalfFloat), fw, fh, T.RGBAFormat, T.HalfFloatType)); f.magFilter = f.minFilter = T.LinearFilter; f.needsUpdate = true; waterU.flow.value = f;
    const P = [], K = [], I = [], a = 300, b = 14; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) { const s = i / a * 2 - 1, x = s * mix(60, 330, s * s), z = mid(x) + (j / b * 2 - 1) * 7.5 * sqrt(1 + slope(x) ** 2); P.push(x, 0, z); K.push(max(0, -height(x, z)), mid(x)); if (i < a && j < b) { const e = i * (b + 1) + j; I.push(e, e + 1, e + b + 1, e + 1, e + b + 2, e + b + 1); } }
    const m = keep(new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: waterU,
      vertexShader: 'attribute vec2 deep;varying vec3 p;varying vec2 k;void main(){p=position;k=deep;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: `#include <packing>
      varying vec3 p;varying vec2 k;uniform sampler2D mirror,flow,waves,shade;uniform mat4 shadeM;uniform vec2 size;uniform vec3 L,light;uniform float clock;${NOISE}${SKY}
      vec3 wave(vec2 q,vec2 f){float t=clock*.62,a=fract(t),b=fract(t+.5),w=abs(1.-2.*a);
        vec3 A=texture2D(waves,(q-f*a*1.4)*.31).xyz,B=texture2D(waves,(q-f*b*1.4)*.31+.37).xyz,C=texture2D(waves,(q-f*a*1.4)*1.13+.2).xyz,D=texture2D(waves,(q-f*b*1.4)*1.13+.7).xyz;
        return mix(A,B,w)*.62+mix(C,D,w)*.38;}
      void main(){
        vec4 f=texture2D(flow,vec2((p.x+64.)/128.,(p.z-k.y+8.)/16.));if(abs(p.x)>62.)f=vec4(1.,.0,.0,2.);
        vec3 e=p-cameraPosition;float dist=length(e);e/=dist;float speed=length(f.xy);
        vec3 w=wave(p.xz,f.xy);vec2 n2=(w.xy*2.-1.)*(.07+.12*speed)*mix(1.,.16,smoothstep(6.,38.,dist));
        vec3 n=normalize(vec3(n2.x,1.,n2.y));vec3 r=reflect(e,n);r.y=abs(r.y);
        vec2 s=gl_FragCoord.xy/size;vec2 o=n2*vec2(.42,.6)*mix(1.,.45,smoothstep(4.,40.,dist));o.y=-abs(o.y);
        vec3 re=vec3(0.);float jit=h21(gl_FragCoord.xy);for(int i=0;i<6;i++){float t=(float(i)+jit)/6.;re+=min(texture2D(mirror,clamp(vec2(s.x,1.-s.y)+o*(.45+.9*t)+vec2(0.,-.022*t),.002,.998)).rgb,vec3(6.));}re/=6.;
        float F=.02+.98*pow(1.-max(dot(-e,n),0.),5.);F=min(F*1.05,1.);
        vec4 sc=shadeM*vec4(p,1.);float lit=step(sc.z-.002,unpackRGBAToDepth(texture2D(shade,sc.xy)));
        vec3 h=normalize(L-e);float g=pow(max(dot(n,h),0.),900.)*60.;
        float a=1.-exp(-k.x*2.1/max(.25,-e.y+.18)*.45);
        vec3 body=vec3(.055,.062,.036)*(.55+light*.10*lit);
        float fo=f.z*smoothstep(.5,.86,fbm(vec2(p.x*1.5-clock*1.25,p.z*6.+.5*sin(p.x*2.-clock)))*1.15+.22*f.z)+.3*smoothstep(.74,.9,w.z)*smoothstep(.75,1.15,speed)*(1.-smoothstep(10.,45.,dist));
        fo=clamp(fo,0.,1.)*smoothstep(.0,.06,k.x);
        vec3 c=re*F+body*a*(1.-F)+light*g*F*lit;float al=F+a*(1.-F);
        vec3 white=vec3(.75)*(.42+light*.13*lit);c=mix(c,white,fo*.45);al=mix(al,1.,fo*.45);
        float shore=smoothstep(0.,.05,k.x);gl_FragColor=vec4(c,al)*shore;}` }));
    water = new T.Mesh(geo({ position: [P, 3], deep: [K, 2] }, I), m); water.frustumCulled = false; water.renderOrder = 2; scene.add(water);
  }

  /* ---------- částice: kouř, plameny, jiskry a prach ve světle ---------- */
  const quads = (n, seedCount) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, -.5, .5, 0, .5, .5, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.instanceCount = n; const s = new Float32Array(n * 4), o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { s.set([rand(), rand(), rand(), rand()], i * 4); o.set(seedCount(i), i * 4); } g.setAttribute('seed', new T.InstancedBufferAttribute(s, 4)); g.setAttribute('from', new T.InstancedBufferAttribute(o, 4)); return g; };
  const fx = (g, blending, vertexShader, fragmentShader) => { const o = new T.Mesh(g, keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending, premultipliedAlpha: blending === T.NormalBlending, side: T.DoubleSide, uniforms: { clock, L: { value: L }, light: { value: new T.Color(...d.sky.light) } }, vertexShader, fragmentShader }))); o.frustumCulled = false; o.renderOrder = 5; scene.add(o); return o; };
  const face = 'vec3 rx=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),ry=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);', per = lite ? 26 : 40;
  fx(quads(smokeFrom.length * per, (i) => { const [p, k] = smokeFrom[floor(i / per)]; return [p.x, p.y, p.z, k]; }), T.NormalBlending,
    `attribute vec4 seed,from;uniform float clock;varying vec2 q;varying float t,k;varying float s;void main(){t=fract(clock*.062+seed.x);k=from.w;q=position.xy;s=seed.y*9.;float z=.28+t*2.7;
      vec3 c=from.xyz+vec3(5.5*pow(t,1.35),7.5*pow(t,.86),1.6*t*t)+vec3(sin(t*7.+clock*.5),0.,cos(t*6.+clock*.4))*.32*t+(seed.yzw-.5)*vec3(.7,.3,.7)*t;
      float a=seed.z*6.3+t*1.3;mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a));vec2 e=m*position.xy*z;${face}gl_Position=projectionMatrix*viewMatrix*vec4(c+rx*e.x+ry*e.y,1.);}`,
    `varying vec2 q;varying float t,k,s;uniform vec3 light;${NOISE}void main(){float r=length(q)*2.,d=smoothstep(1.,.1,r+.55*(fbm(q*3.2+s)-.45));float a=d*k*.36*smoothstep(0.,.07,t)*pow(1.-t,1.5);vec3 c=vec3(.33,.36,.41)+light*.052*(.6+.6*fbm(q*4.+s+3.));gl_FragColor=vec4(c*a,a);}`);
  const [hx, hz] = d.fire, hy = height(hx, hz);
  fx(quads(14, () => [hx, hy, hz, 1]), T.AdditiveBlending,
    `attribute vec4 seed,from;uniform float clock;varying vec2 q;varying float s;void main(){q=position.xy+.5;s=seed.x*17.;vec3 c=from.xyz+vec3((seed.y-.5)*.5,.12,(seed.z-.5)*.5);vec2 e=vec2(position.x*(.42+.2*seed.w),q.y*(.55+.75*seed.w));${face}gl_Position=projectionMatrix*viewMatrix*vec4(c+rx*e.x+vec3(0.,e.y,0.),1.);}`,
    `varying vec2 q;varying float s;uniform float clock;${NOISE}void main(){float t=clock*1.9+s;vec2 p=q;p.x+=(fbm(vec2(q.x*2.+s,q.y*2.2-t))-.47)*.9*q.y;float w=.34*(1.-q.y)*smoothstep(0.,.13,q.y)+.02;float f=smoothstep(w,w*.15,abs(p.x-.5))*smoothstep(1.,.45,q.y+.6*(fbm(vec2(q.x*4.+s,q.y*3.-t*1.4))-.3));gl_FragColor=vec4(mix(vec3(5.,1.1,.12),vec3(9.,4.2,1.1),f*(1.-q.y))*f*.55,1.);}`);
  const glint = `varying vec2 q;varying float a;varying vec3 c;void main(){float r=length(q)*2.;gl_FragColor=vec4(c*a*smoothstep(1.,.2,r),1.);}`;
  fx(quads(46, () => [hx, hy + .4, hz, 1]), T.AdditiveBlending, `attribute vec4 seed,from;uniform float clock;varying vec2 q;varying float a;varying vec3 c;void main(){float t=fract(clock*(.22+.2*seed.y)+seed.x);q=position.xy;a=(1.-t)*smoothstep(0.,.05,t);c=vec3(14.,5.,1.2);vec3 o=from.xyz+vec3(1.5*t*t+(seed.z-.5)*.5*t+.12*sin(t*19.+seed.w*9.),2.7*t,(seed.w-.5)*.6*t);${face}vec2 e=q*.028;gl_Position=projectionMatrix*viewMatrix*vec4(o+rx*e.x+ry*e.y,1.);}`, glint);
  fx(quads(lite ? 130 : 240, () => { const a = R(0, TAU), r = R(2, 17); return [r * sin(a), R(.3, 3.4) + 1, -r * cos(a), 1]; }), T.AdditiveBlending, `attribute vec4 seed,from;uniform float clock;uniform vec3 L;varying vec2 q;varying float a;varying vec3 c;void main(){vec3 o=from.xyz+vec3(mod(clock*(.12+.25*seed.x)+seed.y*6.,6.)-3.,.35*sin(clock*(.3+seed.z*.5)+seed.w*6.3),.5*sin(clock*.23+seed.x*6.3));q=position.xy;vec3 e=normalize(o-cameraPosition);c=vec3(1.6,1.1,.6);a=(.10+1.5*pow(max(dot(e,L),0.),6.))*(.5+.5*sin(clock*(1.+3.*seed.w)+seed.x*9.));${face}vec2 k=q*(.012+.014*seed.z);gl_Position=projectionMatrix*viewMatrix*vec4(o+rx*k.x+ry*k.y,1.);}`, glint);

  /* ---------- dokončení obrazu: zastínění v koutech (SSAO), sluneční paprsky, záře (bloom), film ---------- */
  const rich = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const target = (w, h, o = {}) => keep(new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, ...o }));
  const flatCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), flatScene = new T.Scene(), sheet = new T.Mesh(new T.BufferGeometry()); sheet.geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); sheet.frustumCulled = false; flatScene.add(sheet);
  const pass = (uniforms, fragmentShader) => keep(new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 uv_;void main(){uv_=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 uv_;' + fragmentShader }));
  const draw = (m, to) => { sheet.material = m; renderer.setRenderTarget(to); renderer.render(flatScene, flatCam); };
  let main, soft, chain = [];
  const steps = lite ? 12 : 20, ao = lite ? 8 : 12, inv = new T.Matrix4(), view = new T.Matrix4();
  const mist = pass({ depth: { value: null }, shade: waterU.shade, shadeM: waterU.shadeM, inv: { value: inv }, proj: { value: camera.projectionMatrix }, unproj: { value: camera.projectionMatrixInverse }, eye: { value: camera.position }, texel: { value: new T.Vector2() } }, `
    #include <packing>
    uniform sampler2D depth,shade;uniform mat4 shadeM,inv,proj,unproj;uniform vec3 eye;uniform vec2 texel;
    vec3 at(vec2 u){vec4 p=unproj*vec4(vec3(u,texture2D(depth,u).r)*2.-1.,1.);return p.xyz/p.w;}
    void main(){
      vec3 p=at(uv_);float dist=length(p),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec3 dx=at(uv_+vec2(texel.x,0.))-p,dx2=p-at(uv_-vec2(texel.x,0.)),dy=at(uv_+vec2(0.,texel.y))-p,dy2=p-at(uv_-vec2(0.,texel.y));
      dx=abs(dx.z)<abs(dx2.z)?dx:dx2;dy=abs(dy.z)<abs(dy2.z)?dy:dy2;vec3 n=normalize(cross(dx,dy));
      float o=0.,rad=clamp(dist*.045,.22,1.3);
      if(dist<85.)for(int i=0;i<${ao};i++){float a=float(i)*2.3999632+j*6.2831853,y=(float(i)+.5)/${ao}.,r=sqrt(1.-y*y);vec3 s=vec3(cos(a)*r,sin(a)*r,y);vec3 u=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),v=cross(n,u);vec3 q=p+(u*s.x+v*s.y+n*s.z)*rad*(.15+.85*fract(y*7.31+j));vec4 c=proj*vec4(q,1.);float z=at(c.xy/c.w*.5+.5).z;o+=step(q.z+.02+dist*.0012,z)*smoothstep(1.,.2,abs(p.z-z)/(rad*2.));}
      o=1.-o/${ao}.*1.05*(1.-smoothstep(45.,85.,dist));
      vec3 dir=(inv*vec4(p/dist,0.)).xyz;float far=min(dist,95.),l=0.,st=far/${steps}.;
      for(int i=0;i<${steps};i++){vec3 w=eye+dir*st*(float(i)+j);vec4 c=shadeM*vec4(w,1.);float in_=step(abs(c.x-.5),.5)*step(abs(c.y-.5),.5);float s=mix(1.,step(c.z-.001,unpackRGBAToDepth(texture2D(shade,c.xy))),in_);l+=s*st*exp(-max(w.y-.4,0.)*.16);}
      gl_FragColor=vec4(l,o,dist,1.);}`);
  const down = pass({ map: { value: null }, texel: { value: new T.Vector2() }, first: { value: 0 } }, `uniform sampler2D map;uniform vec2 texel;uniform float first;
    vec3 g(vec2 o){vec3 c=min(texture2D(map,uv_+o*texel).rgb,vec3(60.));if(first>.5){float m=max(c.r,max(c.g,c.b));c*=max(m-1.9,0.)/max(m,.001);}return c;}
    void main(){gl_FragColor=vec4((g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.125+(g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,-2.))+g(vec2(0.,2.)))*.0625+g(vec2(0.))*.25,1.);}`);
  const upward = pass({ map: { value: null }, texel: { value: new T.Vector2() } }, `uniform sampler2D map;uniform vec2 texel;void main(){vec3 s=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)s+=texture2D(map,uv_+vec2(x,y)*texel*1.2).rgb*float((2-abs(x))*(2-abs(y)));gl_FragColor=vec4(s/16.*.9,1.);}`); upward.blending = T.AdditiveBlending; upward.transparent = true;
  const film = pass({ map: { value: null }, soft: { value: null }, glow: { value: null }, half_: { value: new T.Vector2() }, inv: { value: inv }, unproj: { value: camera.projectionMatrixInverse }, L: { value: L }, light: waterU.light, clock, expo: { value: d.sky.exposure } }, `
    uniform sampler2D map,soft,glow;uniform vec2 half_;uniform mat4 inv,unproj;uniform vec3 L,light;uniform float clock,expo;
    vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
    void main(){
      vec3 c=texture2D(map,uv_).rgb;vec4 m=texture2D(soft,uv_);vec2 s=vec2(0.);float w=0.;
      for(int x=-1;x<=2;x++)for(int y=-1;y<=2;y++){vec3 q=texture2D(soft,uv_+(vec2(x,y)-.5)*half_).rgb;float k=exp(-abs(q.z-m.z)/(.04*m.z+.05))+.001;s+=q.xy*k;w+=k;}s/=w;
      vec4 e=unproj*vec4(uv_*2.-1.,1.,1.);vec3 r=normalize((inv*vec4(e.xyz,0.)).xyz);float mu=dot(r,L),ph=.055+.95*pow(max(mu,0.),9.)+.22*pow(max(mu,0.),2.);
      c*=mix(1.,s.y,.85);c+=light*s.x*.00115*ph+vec3(.42,.52,.66)*s.x*.00042;c+=texture2D(glow,uv_).rgb*.085;
      c=aces(c*expo*vec3(.955,1.,1.075));c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.04);
      vec2 v=uv_-.5;c*=1.-.42*dot(v,v);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
      float n=fract(sin(dot(gl_FragCoord.xy+fract(clock)*61.,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(c+(n-.5)*.013,1.);}`);

  const under = new T.PerspectiveCamera(); let tick = 0, last = '';
  function size(w, h, ratio) {
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); const W = canvas.width, H = canvas.height, a = max(2, W >> 1), b = max(2, H >> 1);
    mirror.setSize(max(2, floor(W * .5)), max(2, floor(H * .5))); waterU.size.value.set(W, H); last = '';
    if (!rich) return;
    for (const t of [main, soft, ...chain]) if (t) { trash.delete(t); t.depthTexture?.dispose(); t.dispose(); }
    main = target(W, H, { depthBuffer: true, samples: 4, depthTexture: new T.DepthTexture(W, H, T.UnsignedIntType) }); soft = target(a, b); chain = [];
    for (let k = 0, x = W, y = H; k < 5; k++) { x = max(2, x >> 1); y = max(2, y >> 1); chain.push(target(x, y)); }
  }
  function render(dt, yaw, pitch, fov, aspect) {
    clock.value += dt * (still ? .06 : 1); camera.fov = fov; camera.aspect = aspect; camera.updateProjectionMatrix(); camera.rotation.set(pitch, -yaw, 0, 'YXZ'); camera.updateMatrixWorld(); inv.copy(camera.matrixWorld);
    renderer.toneMapping = T.NoToneMapping; renderer.info.reset();
    const key = [yaw.toFixed(3), pitch.toFixed(3), fov].join(); water.visible = false;
    if (key !== last || tick++ % 4 === 0) { last = key; under.copy(camera, false); under.layers.set(0); under.position.set(0, -eye, 0); under.rotation.set(-pitch, -yaw, 0, 'YXZ'); renderer.setRenderTarget(mirror); renderer.render(scene, under); }
    water.visible = true; waterU.shade.value = sun.shadow.map.texture;
    if (!rich) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = d.sky.exposure; renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    renderer.setRenderTarget(main); renderer.render(scene, camera);
    mist.uniforms.depth.value = main.depthTexture; mist.uniforms.texel.value.set(1 / main.width, 1 / main.height); draw(mist, soft);
    let from = main; chain.forEach((t, i) => { down.uniforms.map.value = from.texture; down.uniforms.texel.value.set(1 / from.width, 1 / from.height); down.uniforms.first.value = i ? 0 : 1; draw(down, t); from = t; });
    renderer.autoClear = false; for (let i = chain.length - 1; i > 0; i--) { upward.uniforms.map.value = chain[i].texture; upward.uniforms.texel.value.set(1 / chain[i].width, 1 / chain[i].height); draw(upward, chain[i - 1]); } renderer.autoClear = true;
    film.uniforms.expo.value = d.sky.exposure * mix(1, .6, max(0, sin(yaw - az + PI / 2)) ** 3); film.uniforms.map.value = main.texture; film.uniforms.soft.value = soft.texture; film.uniforms.glow.value = chain[0].texture; film.uniforms.half_.value.set(1 / soft.width, 1 / soft.height); draw(film, null);
  }
  function dispose() {
    scene.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); skyMat.dispose(); sheet.geometry.dispose(); main?.depthTexture?.dispose(); sun.shadow.map?.dispose();
    trash.forEach((t) => t.dispose()); renderer.dispose(); renderer.forceContextLoss();
  }
  return { size, render, dispose, info: renderer.info };
}
