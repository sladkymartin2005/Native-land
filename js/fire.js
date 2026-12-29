/* Oheň v osadě. Plameny jsou snímky ze skutečné simulace hoření (scripts/fire/), přehrávají se třikrát přes sebe s jiným posunem,
   takže se pohyb viditelně neopakuje. Pod nimi polena s puklinami, ve kterých žhne uhlí, popel, ojedinělé jiskry a horký vzduch, který se chvěje. */
export function hearth(T, { scene, add, tune, std, keep, geo, coal, spots, sheet, book, skin, NOISE, WIND, clock, thin, night, low, lite }) {
  const { floor, sin, cos, max, min, PI } = Math, n = spots.length, V = (x, y, z) => new T.Vector3(x, y, z);
  const power = night ? .42 : .62;                             // oko i fotoaparát se v noci přizpůsobí tmě, plamen by jinak byl jen bílá skvrna
  /* barva žhavého uhlí a sazí podle teploty: tmavě rudá → oranžová → žlutá */
  const GLOW = 'vec3 glowing(float g){g=max(g,0.);return vec3(1.,.105+.30*g,.006+.075*g*g)*g*g*g;}';

  /* ---------- polena, uhlíky a popel ---------- */
  const m = tune(std({ map: skin.map, normalMap: skin.normal, roughness: .96, side: T.DoubleSide }), {
    vertex: 'attribute vec3 burn;varying vec3 vB;varying vec2 vC;', begin: 'vB=burn;vC=uv;',
    pars: `varying vec3 vB;varying vec2 vC;vec3 nlEm=vec3(0.);${NOISE}${GLOW}
      vec3 cells(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),h=vec2(h21(i+g),h21(i+g+17.3))*.86+.07,d=g+h-f;float l=dot(d,d);if(l<a){b=a;a=l;id=h.x;}else if(l<b)b=l;}return vec3(sqrt(a),sqrt(b)-sqrt(a),id);}`,
    color: `float disc=step(1.5,vB.z),ash=vB.z-2.*disc,char_=vB.x;vec2 cq=mix(vC,vW.xz,disc);
      if(disc>.5&&ash<.20+.55*fbm(vW.xz*7.)+.16*h21(floor(vW.xz*300.)))discard;
      vec2 cp=mix(vec2(cq.x*36.,cq.y*21.)+.35*vnoise(cq*60.),cq*38.,disc);vec3 ce=cells(cp);float blur_=smoothstep(.12,.7,length(fwidth(cp))),crack=mix(smoothstep(.34,.02,ce.y),.34,blur_),soft_=fbm(cq*16.+3.),fine=fbm(cq*85.);
      vec3 black=vec3(.021,.0185,.017)*(.55+1.1*ce.z)*(1.-.65*crack)*(.7+.6*fine),dust=vec3(.30,.265,.235)*(.45+.85*fine)*mix(1.,.38+1.15*fbm(cq*27.+9.),disc);
      float cover=mix(smoothstep(.62,1.02,ash+.55*soft_)*(1.-.75*crack),smoothstep(.50,.72,ash*.34+soft_*.52+.20*ce.z)*(1.-smoothstep(.25,.75,vB.y)*smoothstep(.38,.52,soft_+.3*ce.z)),disc);
      diffuseColor.rgb=mix(mix(diffuseColor.rgb*1.15,black,smoothstep(.12,.62,char_+.5*(soft_-.45))),dust,cover);
      float breath=.80+.34*vnoise(cq*7.+vec2(0.,clock*.55))+.10*sin(clock*2.3+ce.z*31.),heat_=vB.y*breath*(.62+.75*soft_);
      nlEm=glowing(heat_*mix(mix(.40+.5*ce.z*ce.z,.56+.62*vnoise(cq*23.+5.),crack),(.20+1.05*ce.z*ce.z)*smoothstep(.02,.26,ce.y)*(.55+.9*vnoise(cq*95.))+.30*smoothstep(.45,.75,soft_),disc))*(1.-.86*cover)*${(9 * power).toFixed(2)};`,
    normal: '{vec3 t=texture2D(normalMap,vNormalMapUv).xyz;t.xy=(t.xy*2.-1.)*1.6;t.z=sqrt(max(.05,1.-dot(t.xy,t.xy)));normal=normalize(tbn*t);}', end: 'outgoingLight=outgoingLight/(1.+dot(outgoingLight,vec3(1.1)))+nlEm;' });     // světlo z plamenů těsně u polen nesmí přepálit obraz
  add(geo({ position: [coal.p, 3], normal: [coal.n, 3], uv: [coal.u, 2], burn: [coal.c, 3] }, coal.i), m, true, true);

  /* ---------- plameny ---------- */
  const card = (count, fill) => { const g = new T.InstancedBufferGeometry(), a = new Float32Array(count * 4), b = new Float32Array(count * 4); g.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.instanceCount = count; for (let i = 0; i < count; i++) { const [p, q] = fill(i); a.set(p, i * 4); b.set(q, i * 4); } g.setAttribute('from', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('seed', new T.InstancedBufferAttribute(b, 4)); return g; };
  const draw = (g, blending, uniforms, vertexShader, fragmentShader, order) => { const o = new T.Mesh(g, keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending, premultipliedAlpha: true, side: T.DoubleSide, uniforms: { clock, thin, ...uniforms }, vertexShader, fragmentShader }))); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };
  const { cols, rows, n: N, w, h, y0, rise, lum, fps } = book, COPIES = 3, f = (v) => (+v).toFixed(5);
  //            posun vlevo/vpravo, blíž ke kameře, velikost, rychlost, posun v čase, zrcadlo
  const PARTS = [[0, .16, 1, 1, 0, 1], [-.15, .24, .66, 1.13, .37, -1], [.17, .05, .74, .91, .71, 1]];
  const start = (i, k) => floor(N * ((PARTS[k][4] + i * .43) % 1));
  if (n) draw(card(n * COPIES, (i) => { const s = spots[floor(i / COPIES)], p = PARTS[i % COPIES]; return [[...s, p[2]], [p[0], p[1], p[3], start(floor(i / COPIES), i % COPIES) * (p[5] > 0 ? 1 : -1) || p[5] * .01]]; }), T.NormalBlending, { map: { value: sheet } }, `
    attribute vec4 from,seed;uniform float clock;varying vec2 q;flat varying vec3 fr;flat varying float side;${WIND}
    void main(){
      vec3 c=from.xyz,to=normalize(vec3(cameraPosition.x-c.x,0.,cameraPosition.z-c.z)),rx=vec3(to.z,0.,-to.x);side=seed.w<0.?-1.:1.;q=vec2(position.x+.5,position.y);
      float t=clock*${f(fps)}*seed.z+abs(seed.w);t=mod(t,${N}.);fr=vec3(min(floor(t),${N - 1}.),mod(floor(t)+1.,${N}.),fract(t));
      float up=position.y*${f(h)}*from.w,g=gust(c.xz);vec3 p=c+rx*(seed.x+position.x*${f(w)}*from.w)+to*seed.y;p.y+=${f(y0)}*from.w+up*(1.04-.16*g);p.xz+=vec2(.34,.10)*(g-.25)*up*up*.55;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, `
    varying vec2 q;flat varying vec3 fr;flat varying float side;uniform sampler2D map;
    vec2 at(vec2 p,float i){p=clamp(p,vec2(.006,.004),vec2(.994,.996));return texture2D(map,vec2((mod(i,${cols}.)+p.x)/${cols}.,1.-(floor(i/${cols}.)+1.-p.y)/${rows}.)).rg;}
    void main(){
      vec2 p=vec2(side>0.?q.x:1.-q.x,q.y);float v=${f(rise[0])}+${f(rise[1])}*p.y;                       // mezi snímky se plamen posouvá vzhůru, takže stoupá plynule
      vec2 s=mix(at(p-vec2(0.,v*fr.z),fr.x),at(p+vec2(0.,v*(1.-fr.z)),fr.y),smoothstep(.15,.85,fr.z));
      float E=max(s.r-.035,0.);E*=E*1.07;float hot=s.g;if(E<.0002)discard;
      vec3 c=vec3(1.,.125+.30*hot*hot,.004+.075*hot*hot*hot)*E*${(low ? 13 * power : 8.5).toFixed(2)};float a=1.-exp(-E*${night ? '1.4' : '4.2'});gl_FragColor=vec4(c,a);}`, 6);

  /* ---------- jiskry: jen občas praskne poleno a pár jich vyletí s horkým vzduchem ---------- */
  const SP = lite ? 9 : 14; let k = 11; const rnd = () => (k = k * 48271 % 2147483647) / 2147483647;
  if (n) draw(card(n * SP, (i) => [[...spots[floor(i / SP)], rnd()], [rnd(), rnd(), rnd(), rnd()]]), T.AdditiveBlending, {}, `
    attribute vec4 from,seed;uniform float clock,thin;varying vec2 q;varying vec3 c;${WIND}
    vec3 path(float t){float a=seed.x*6.283,r=.10+.14*seed.y;return from.xyz+vec3(cos(a)*r*(1.+1.6*t),.30+(1.25+1.5*seed.z)*t*(1.-.28*t),sin(a)*r*(1.+1.6*t))+vec3(sin(t*11.+seed.w*9.)+.6*sin(t*23.+seed.x*20.),.25*sin(t*17.+seed.y*9.),cos(t*9.+seed.z*9.))*.075*t+vec3(.55,0.,.19)*t*t*(.38+.72*gust(from.xz));}
    void main(){
      float y=clock*(.42+.30*seed.y)+from.w*9.,m=floor(y),t=fract(y)*1.5,on=step(.66,fract(sin(m*12.9898+floor(from.w*4.)*78.233)*43758.5453))*step(t,1.);
      vec3 p=path(t),d=path(t+.012)-p,e=normalize(cameraPosition-p),s=normalize(cross(d,e));float l=length(cameraPosition-p),w=max(.0045,l*thin*1.7);q=vec2(position.x*2.,position.y*2.-1.);
      c=vec3(1.,.20+.34*(1.-t),.02+.10*(1.-t)*(1.-t))*${(26 * power).toFixed(1)}*pow(max(1.-t,0.),1.4)*smoothstep(0.,.06,t)*min(1.,.0062/w)*on;
      gl_Position=on<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p+s*position.x*w*2.+normalize(d)*(position.y-.5)*(w*2.+length(d)*1.6),1.);}`,
    'varying vec2 q;varying vec3 c;void main(){float r=dot(q,q);gl_FragColor=vec4(c*smoothstep(1.,.1,r),1.);}', 7);

  /* ---------- světlo na okolí mihotá přesně podle plamenů, horký vzduch nad ohněm se chvěje ---------- */
  const mean = lum.reduce((a, b) => a + b, 0) / N, one = (t, i, j) => { const p = PARTS[j], x = (t * fps * p[3] + start(i, j)) % N, a = floor(x); return lum[a] + (lum[(a + 1) % N] - lum[a]) * (x - a); };
  const flicker = (i) => { const t = clock.value; return .28 + .72 * (one(t, i, 0) + .45 * one(t, i, 1) + .55 * one(t, i, 2)) / (2 * mean); };
  const hot = spots.map(() => new T.Vector4()), e = V(0, 0, 0), g = V(0, 0, 0);
  const haze = (camera) => spots.forEach(([x, y, z], i) => { e.set(x, y, z); g.copy(e).applyMatrix4(camera.matrixWorldInverse); if (g.z > -1) { hot[i].w = 0; return; } const far = -g.z; e.project(camera); hot[i].set(e.x * .5 + .5, e.y * .5 + .5, .5 / (far * Math.tan(camera.fov * PI / 360)), far); });
  return { flicker, haze, hot, spots };
}
/* kouř: spodní část jsou snímky ze simulace (scripts/fire/smoke.py), výš na ně navazují rozplývající se obláčky, které unáší vítr */
export function smoke(T, { scene, keep, from, sheet, book, NOISE, WIND, clock, light, amb, ember, lite, rand }) {
  const n = from.length, f = (v) => (+v).toFixed(5), { cols, rows, n: N, w, h, fps, rise } = book, SIZE = 1.7, per = lite ? 18 : 28, count = n * (per + 1);
  const g = new T.InstancedBufferGeometry(), a = new Float32Array(count * 4), b = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { const [p, k, open] = from[Math.floor(i / (per + 1))], j = i % (per + 1); a.set([p.x, p.y, p.z, k + (open ? 10 : 0)], i * 4); b.set([(j + .5 * rand()) / per, rand(), rand(), j === per ? 2 : rand()], i * 4); }      // poslední kus každého kouře = list se snímky
  g.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, -.5, .5, 0, .5, .5, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.instanceCount = count; g.setAttribute('from', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('seed', new T.InstancedBufferAttribute(b, 4));
  const o = new T.Mesh(g, keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.NormalBlending, premultipliedAlpha: true, side: T.DoubleSide, uniforms: { clock, map: { value: sheet }, light: { value: light }, amb: { value: amb } }, vertexShader: `
    attribute vec4 seed,from;uniform float clock;varying vec2 q;varying float t,k,lit,s;flat varying vec4 fr;${WIND}
    vec3 drift(float h,float g){float t=pow(max(0.,h)/7.5,1.163),eddy=sin(h*2.1-clock*1.7)*t*(.14+.24*g);return vec3(5.5*pow(t,1.35)*(.55+.85*g)-.34*eddy,0.,1.6*t*t*(.4+1.1*g)+.94*eddy);}                    // kam vítr odnesl kouř ve výšce h
    void main(){
      lit=step(9.,from.w);k=from.w-10.*lit;q=position.xy;s=seed.y*9.;vec3 rx=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),ry=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
      if(seed.w>1.5){
        float y=mod(clock*${f(fps * .85)}+seed.y*${N}.,${N}.);fr=vec4(min(floor(y),${N - 1}.),mod(floor(y)+1.,${N}.),fract(y),1.);float up=(position.y+.5)*${f(h * SIZE)};t=up/7.5;
        vec3 side=normalize(vec3(rx.x,0.,rx.z)),c=from.xyz+vec3(0.,up*(1.04-.14*gust(from.xz)),0.)+drift(up,gust(from.xz+vec2(up*1.2,up*.4)))+side*position.x*${f(w * SIZE)}*(seed.z>.5?1.:-1.);gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);return;}
      fr=vec4(0.);t=fract(clock*.062+seed.x);float z=.5+t*3.4,g=gust(from.xz+vec2(t*9.,t*3.)),h=7.5*pow(t,.86);
      vec3 c=from.xyz+vec3(0.,h*(1.12-.22*g),0.)+drift(h,g)+vec3(sin(t*7.+clock*.5),0.,cos(t*6.+clock*.4))*.32*t+(seed.yzw-.5)*vec3(.9,.4,.9)*t;
      float a=seed.z*6.3+t*1.3;mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a));vec2 e=m*position.xy*z;gl_Position=projectionMatrix*viewMatrix*vec4(c+rx*e.x+ry*e.y,1.);}`, fragmentShader: `
    varying vec2 q;varying float t,k,lit,s;flat varying vec4 fr;uniform sampler2D map;uniform float clock;uniform vec3 light,amb;${NOISE}
    float at(vec2 p,float i){p=clamp(p,vec2(.006,.004),vec2(.994,.996));float v=texture2D(map,vec2((mod(i,${cols}.)+p.x)/${cols}.,1.-(floor(i/${cols}.)+1.-p.y)/${rows}.)).r;return max(v*v-.0006,0.);}
    void main(){
      float a,d;if(fr.w>.5){vec2 p=q+.5;d=mix(at(p-vec2(0.,${f(rise)}*fr.z),fr.x),at(p+vec2(0.,${f(rise)}*(1.-fr.z)),fr.y),smoothstep(0.,1.,fr.z));a=(1.-exp(-d*3.4*k))*.50*smoothstep(.02,.20,p.y)*(1.-smoothstep(.45,1.,p.y));}
      else{float r=length(q)*2.;d=smoothstep(1.,.1,r+.55*(fbm(q*3.2+s)-.45));a=d*k*.15*smoothstep(.10,.42,t)*pow(max(1.-t,0.),1.2);}
      if(a<.002)discard;
      vec3 c=amb*1.15+light*.052*(.6+.6*(fr.w>.5?1.-.55*d:fbm(q*4.+s+3.)));${ember ? `c+=vec3(1.,.36,.10)*lit*${(ember * .05).toFixed(3)}*exp(-t*11.)*(.85+.15*sin(clock*9.));` : ''}gl_FragColor=vec4(c*a,a);}` })));
  o.frustumCulled = false; o.renderOrder = 5; scene.add(o);
}
/* chvění vzduchu v závěrečném obrazu: hot = místo ohně na obrazovce, výška jednoho metru, vzdálenost */
export const SHIMMER = (n) => `uniform vec4 hot[${n}];vec2 shimmer(vec2 u,float asp,float deep){vec2 o=vec2(0.);for(int i=0;i<${n};i++){vec4 h=hot[i];if(h.w<=0.||deep<h.w-.3)continue;vec2 e=(u-h.xy)/h.z;e.x*=asp;float m=smoothstep(.30+.16*e.y,.04,abs(e.x-.10*e.y*e.y*.3))*smoothstep(.35,1.,e.y)*smoothstep(3.1,1.3,e.y);
  if(m>0.)o+=m*(vec2(vnoise(vec2(e.x*8.,e.y*5.-clock*6.5)),vnoise(vec2(e.x*8.+9.,e.y*5.-clock*6.5+4.)))-.5)*vec2(1./asp,1.)*h.z*.030;}return o;}`;
