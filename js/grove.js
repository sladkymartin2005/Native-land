/* Les, keře a porost kolem osady v letu (208 m až 1,5 km od ní): tytéž druhy a stejná hustota, jaké rostou ve webkameře, u řeky pás pobřežních stromů, jinde světliny a louky.
   Rozmístění počítá grafická karta z výšek, vody a skutečného lesa na mapě (data/fly/site); s dálkou stromů ubývá, ale zůstává stejně zeleno. */
import { program } from 'nl/land';
import { TURN, LEAVES, CLOSE, COLOR, photos } from 'nl/sprout';

const { max, min, ceil, floor, hypot, log2 } = Math, LOT = 96, LOW = 48, FROM = 140, TO = 1500, MANY = 20, KINDS = 12;
/* jak daleko od kamery leží na zemi stíny jednotlivých stromů (blíž k osadě jsou v mapě stínů); dál je les jen celkově tmavší */
export const FALLS = (small) => (small ? 500 : 1200);

/* jak hustý je les v daném místě: světliny podle pomalé nepravidelnosti, víc stromů na svazích a tam, kde les opravdu je */
export const WOODED = `uniform vec4 gW,gT;
float wooded(vec2 g,float r,vec4 L){float n=textureLod(grain,g/790.+.13,0.).r*.60+textureLod(grain,g/230.+.41,0.).r*.40;return mix(1.,mix(gW.w,1.,smoothstep(gW.x,gW.y,n+gW.z*smoothstep(3.,50.,L.r)+(L.a-.45)*.22)),smoothstep(215.,420.,r));}
`;
/* rim = porost v otevřené krajině (js/wilds.js): kde roste, určuje družicový snímek, ne plán osady; fall = místo rostliny její stín na zemi */
const VERT = (air, place, shade, small, rim, fall) => `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;layout(location=0) in vec2 k;layout(location=1) in vec4 seed;
uniform mat4 VP;uniform vec4 w0[${MANY}],w1[${MANY}],w3[${MANY}],k0[${KINDS}],k1[${KINDS}],k2[${KINDS}];uniform vec3 w2[${MANY}],lot,aim;uniform float total,focal,tiny,grow_,low;uniform int many;${air}${place}${shade}${WOODED}${TURN}${CLOSE}
flat out vec4 q0f,q2f,dye;flat out float lodf,layer,gone_;flat out vec3 tint,mistC,zoom;flat out vec2 tn;out vec4 lit;${fall ? 'flat out vec3 fall_;uniform float far;' : ''}
float hash(uvec2 p){uint h=p.x*374761393u+p.y*668265263u;h=(h^(h>>13))*1274126177u;return float((h^(h>>16))&65535u)/65535.;}
${rim ?? ''}void main(){gl_Position=vec4(2.,2.,2.,1.);uvec2 id=uvec2(seed.zw)+${rim ? 'salt_()+' : ''}uvec2(ivec2(lot.xy/lot.z)+64)*uvec2(997u,1009u);float h1=hash(id),h2=hash(id+7919u),h3=hash(id+104729u),h4=hash(id+15485u),h5=hash(id+32452u);
  vec2 g=lot.xy+(seed.xy+(vec2(h1,h2)-.5)*.06)*lot.z;${rim ? 'vec2 X=turn2(g);if(h3>rim_(g,X,h4))return;' : `vec2 X=g;float r=length(g);if(low<=0.&&(r<${FROM}.||h3>smoothstep(${FROM}.,270.,r)*(1.-smoothstep(1200.,${TO}.,r))))return;`}          // blízko osady jen stromy z plánu, dál houstnou
  int i=0;float u=hash(id+49979u);if(low>0.&&hash(id+7u)<.78)u=fract(textureLod(grain,X/150.+.27,0.).r*7.);u*=total;          // květiny rostou v pruzích, v každém převládá jeden druh
  for(;i<many-1;i++){u-=w0[i].x;if(u<0.)break;}
  ${rim ? '' : `if(low>0.&&h3>smoothstep(w1[i].w-34.,w1[i].w+16.,r)*(1.-smoothstep(1200.,${TO}.,r)))return;`}          // drobný porost nastupuje tam, kde končí plán osady
  vec4 L=lie(g),C=coast(g);float b=C.r;if(b<w0[i].y+1.5*h2||b>w0[i].z*(.7+.6*h2)||b<1.2)return;float sl=length(L.gb);if(sl>.75+.7*h5)return;
  bool river=w0[i].z<95.;float f=river?1.:low>0.?1.5*smoothstep(.36,.58,textureLod(grain,X/70.+float(i)*.37,0.).r):${rim ? '0.' : 'wooded(g,r,L)'};if(w1[i].z>.5&&!river)f*=smoothstep(.36,.60,textureLod(grain,X/88.+.7,0.).r)*1.5;if(low<=0.&&w1[i].w>.5)f*=smoothstep(.18,.62,L.a);if(h4>f)return;          // w = jen ve skutečném lese
 
  int q=int(w0[i].w);vec4 a0=k0[q],a1=k1[q],a2=k2[q];float s=mix(w1[i].x,w1[i].y,h5*(.4+.6*h1))*grow_;vec3 p=site.xyz+vec3(g,L.r-.12*s);if(aim==vec3(0.))p.z-=dot(p.xy,p.xy)/12742000.;float d=length(p),px=focal/d*max(a0.w,a0.z)*s;
  if(aim==vec3(0.)){float v=smoothstep(tiny,tiny*1.8,px);if(low>0.)v*=1.-smoothstep(low*.70,low,d);if(v<=0.)return;s*=v;}
  q0f=a0;q2f=a2;layer=float(q);lodf=clamp(log2(a2.y/s*(aim==vec3(0.)?d:1.)/focal)-.35,0.,4.);dye=vec4(w3[i].rgb*(.85+.3*h1)*vec3(1.,.85+.3*h5,1.),w3[i].a*(.72+.28*h2));tn=vec2(.82+.32*h2,h3);tint=w2[i];
${fall ? `  /* rostlina, jak ji vidí slunce, položená na skutečný svah; v hustém lese se stíny překrývají, každý je proto slabší, aby pod stromy nebyla černá zem */
  float dark=${rim ? '' : 'smoothstep(610.,745.,r)*'}(1.-smoothstep(.6,1.,d/far))*(1.-air(d,p.z))*shadow(p+vec3(0.,0.,1.))*smoothstep(.45,.95,cloud(over(p)));if(dark<.03)return;
  vec3 e=stand(p,s,1.,h1*6.2831853,k,a0,a1,a2,-sunD,mat4(1.,0.,0.,0.,0.,1.,0.,0.,0.,0.,0.,1.,0.,0.,0.,0.),0.).xyw-p;float z=0.;vec2 m;for(int j=0;j<2;j++){m=e.xy-sunD.xy*((e.z-z)/sunD.z);z=lie(g+m).r-L.r;}
  vec3 P=vec3(p.xy+m,p.z+.12*s+z+.12);vec4 O=VP*vec4(P,1.),B=VP*vec4(P*(1.-min(.2,(.5+.25*min(8.,a0.w*s))/length(P))),1.);O.z=B.z/B.w*O.w;gl_Position=O;lodf=clamp(lodf+.7,0.,4.);
  fall_=pow(mix(vec3(1.),vec3(.44,.49,.53),dark),vec3(1./max(1.,total*f*2.8*a0.z*a0.w*s*s)));}` : `  gl_Position=stand(p,s,1.,h1*6.2831853,k,a0,a1,a2,aim,VP,px<${small ? 56 : 40}.?0.:1.);if(aim!=vec3(0.))return;
  float up=a0.w*s,sh=(shadow(p+vec3(0.,0.,up*.35)+sunD*(a0.z*s+1.))+shadow(p+vec3(0.,0.,up*.62)+sunD*(a0.z*s+1.))+shadow(p+vec3(0.,0.,up*.88)+sunD*(a0.z*s*.7+1.)))/3.;
  lit=vec4(sh*cloud(over(p)),air(d,p.z),clamp(qv.y/max(a0.w,.1),0.,1.),river?.4:.85*f*step(4.,a0.w));mistC=haze(p/d);gone_=close_(p,up,a0.z*s);float z=d/(s*focal);zoom=vec3(a2.z>.5?0.:clamp(-log2(a2.y*z)*.75,0.,1.),s/8.5,log2(z*s*${((small ? 512 : 1024) / 8.5).toFixed(1)}));}`}`;
const FRAG = (air) => `#version 300 es
precision highp float;precision highp sampler2DArray;out vec4 o;flat in vec4 dye;flat in vec3 tint,mistC,zoom;flat in vec2 tn;flat in float gone_;in vec4 lit;uniform mediump sampler2DArray G;${air}${LEAVES(true, true)}${CLOSE}${COLOR}
void main(){float sun,back;vary_=tn.y;vec4 a=leaves(eW.z+eW.w>0.,sun,back);float fine=leafy_(a,G,qv,tn,zoom),w=a.a*(1.+lodf*.12)*(.3+.7*gone_),e=clamp((w-.36)/max(fwidth(w),.04)+.5,0.,1.)*smoothstep(0.,.3,gone_);if(q2f.z>.5)e=min(1.,a.a*1.35)*smoothstep(0.,.32,lit.z);if(e<.06)discard;          // pata květin se ztratí v trávě
  float in_=mix(1.,.42+.58*smoothstep(0.,.72,lit.z),lit.w);float gp=mix(1.,gaps(a.rgb),q2f.z>.5?.5:1.)*fine;vec3 b=dress(a.rgb,dye,tint,tn)*gp,c=b*in_*(AMB*(.80+.40*(1.-lit.x))+SUN*(lit.x*(vec3(sun)+.30*back*vec3(1.05,1.10,.50))+.020*(1.-lit.x)));o=vec4(film(mix(c,mistC,lit.y)),e);}`;
const FALL = `#version 300 es
precision highp float;precision highp sampler2DArray;out vec4 o;flat in vec3 fall_;${LEAVES(true, true)}
void main(){float s,b,a=smoothstep(.08,.70,leaves(false,s,b).a);if(a<.02)discard;o=vec4(mix(vec3(1.),fall_,a),1.);}`;
const DARK = `#version 300 es
precision highp float;precision highp sampler2DArray;out vec4 o;${LEAVES(true, true)}
void main(){float s,b;if(leaves(false,s,b).a<.36)discard;o=vec4(1.);}`;

export function createGrove(gl, { small, lean, air, fill, place, shade, rim }) {
  const A = fill(air), P = program(gl, VERT(A, place, shade, small, rim), fill(FRAG(air))), S = rim ? null : program(gl, VERT(A, place, shade), DARK), F = program(gl, VERT(A, place, shade, small, rim, true), FALL), SIZE = small ? [768, 640] : [1152, 896], N = 1024;
  /* pořadí v lánu je zamíchané: když se nakreslí jen část, zbude rovnoměrně rozházená */
  let s = 9; const rnd = () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; }, seeds = new Float32Array(N * 4), side = 32, order = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } order.forEach((v, i) => seeds.set([(v % side + .1 + .8 * rnd()) / side, (floor(v / side) + .1 + .8 * rnd()) / side, i, v], i * 4));
  const vao = gl.createVertexArray(), kb = gl.createBuffer(), sb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, kb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1, 0, 2, 1, 2]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1); gl.bindVertexArray(null);
  let count = 0, seen = [];
  /* obrázky druhů do jednoho svazku: už jsou v grafické paměti z osady, jen se zmenší */
  async function sow(me, looks, signal) { me.grove = await gather(me, me.o.woods, SIZE, looks, signal); if (signal.aborted) return; me.low = await gather(me, me.o.low ?? [], small ? [256, 320] : [448, 544], looks, signal); }
  async function gather(me, list_, SIZE, looks, signal) {
    /* stejné druhy dohromady; podzimní listí jako samostatné druhy, každé barvě její díl */
    const all = new Map(); for (const w of list_) { const k = [w.p, w.b[1] < 95 ? w.b : '', w.clump, w.tint, w.real].join(), o = all.get(k); if (o) { o.n += w.n; o.s = [min(o.s[0], w.s[0]), max(o.s[1], w.s[1])]; } else all.set(k, { ...w }); }
    const woods = [...all.values()].flatMap((w) => (w.dye ? [{ ...w, dye: null, n: w.n * (1 - w.dye.part) }, ...w.dye.c.map((c) => ({ ...w, dye: [...c, 1], n: w.n * w.dye.part / w.dye.c.length }))] : [w])).filter((w) => w.n > 1e-6).slice(0, MANY), own = [], got = []; for (const k of [...new Set(woods.map((w) => w.p))].slice(0, KINDS)) { let l = looks.get(k); if (!l) { l = await photos(gl, k, false, signal).catch((e) => { if (!signal.aborted) console.warn(e); return null; }); if (l) own.push(l); } if (l) { looks.set(k, l); got.push(k); } } if (signal.aborted) { for (const l of own) { gl.deleteTexture(l.T); gl.deleteTexture(l.L); } return null; }
    const kinds = got, list = woods.filter((w) => kinds.includes(w.p)); if (!list.length) return null;
    const make = () => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 5, gl.RGBA8, SIZE[0], SIZE[1], kinds.length); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, w, gl.CLAMP_TO_EDGE); return t; }, a = gl.createFramebuffer(), b = gl.createFramebuffer(), T = make(), L = make();
    kinds.forEach((k, i) => { const l = looks.get(k), e = max(0, min(4, floor(log2(l.size[0] / SIZE[0] + .01)))); for (const [from, to] of [[l.T, T], [l.L, L]]) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, from, e); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b); gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, to, 0, i); gl.blitFramebuffer(0, 0, l.size[0] >> e, l.size[1] >> e, 0, 0, ...SIZE, gl.COLOR_BUFFER_BIT, gl.LINEAR); } });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(a); gl.deleteFramebuffer(b); for (const t of [T, L]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); me.trash.push(() => gl.deleteTexture(t)); } for (const l of own) { gl.deleteTexture(l.T); gl.deleteTexture(l.L); }
    const pad = (f, n) => { const l = f.flat(); while (l.length < n) l.push(0); return new Float32Array(l); }, of = (k) => kinds.indexOf(k), total = list.reduce((v, w) => v + w.n, 0);
    return { T, L, per: min(small && list[0].bloom != null ? 640 : N, ceil(total * (list[0].bloom != null ? 2.4 * LOW * LOW : LOT * LOT))), many: list.length, total, w0: pad(list.map((w) => [w.n, w.b[0], w.b[1] < 95 ? w.b[1] : 1e5, of(w.p)]), MANY * 4), w1: pad(list.map((w) => [w.s[0], w.s[1], w.clump, w.real ?? 0]), MANY * 4), w2: pad(list.map((w) => w.tint ?? [1, 1, 1]), MANY * 3), w3: pad(list.map((w) => w.dye ?? w.stem ?? [0, 0, 0, 0]), MANY * 4), k0: pad(kinds.map((k) => looks.get(k).q0), KINDS * 4), k1: pad(kinds.map((k) => looks.get(k).q1), KINDS * 4), k2: pad(kinds.map((k) => { const l = looks.get(k); return [l.q2[0], l.q2[1] * SIZE[0] / l.size[0], list.some((w) => w.p === k && w.bloom) ? 1 : 0, l.q2[3]]; }), KINDS * 4) };
  }
  function ready(q, g, set, aim, focal, low = 0) { const { p, u } = q; gl.useProgram(p); set(u); gl.uniform1i(u.T, 9); gl.uniform1i(u.L, 10); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D_ARRAY, g.T); gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D_ARRAY, g.L); for (const k of ['w0', 'w1', 'w3', 'k0', 'k1', 'k2']) gl.uniform4fv(u[k + '[0]'], g[k]); gl.uniform3fv(u['w2[0]'], g.w2); gl.uniform1i(u.many, g.many); gl.uniform1f(u.total, g.total); gl.uniform3fv(u.aim, aim ?? [0, 0, 0]); gl.uniform1f(u.focal, focal); gl.uniform1f(u.tiny, small ? 1.7 : 1.4); gl.uniform1f(u.low, low); gl.bindVertexArray(vao); return u; }
  /* stíny jen ztmaví, co už je nakreslené: zem i trávu */
  function falls(on) { if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.depthMask(false); } else { gl.depthMask(true); gl.disable(gl.BLEND); } }
  const stand = (u, me, lots) => { const reach = small ? 620 : 1050; for (const [d, i, j] of lots) { const k = d < reach * .5 ? 1 : max(.24, 1 / (1 + (d - reach * .5) / (reach * .9))) * (lean ? .7 : 1), m = ceil(me.grove.per * k); gl.uniform3f(u.lot, i * LOT, j * LOT, LOT); gl.uniform1f(u.grow_, (1 / k) ** .28); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, m); count += m; } };
  return {
    sow, ready, falls, P, F, LOW, get count() { return count; },
    draw(me, set, { focal, planes, site }) {
      count = 0; if (!me.grove && !me.low) return; const n = ceil(TO / LOT), [E, Y0, Z] = site;
      const lots = []; for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) {
        const e = (i + .5) * LOT, f = (j + .5) * LOT, r = hypot(e, f); if (r > TO + 68) continue; const X = E + e, Y = Y0 + f, [lo, hi] = me.o.span, z = Z + (lo + hi) / 2, R = 72 + (hi - lo) / 2 + 12; if (planes.some((p) => p[0] * X + p[1] * Y + p[2] * z + p[3] < -R)) continue;
        lots.push([max(0, hypot(X, Y, Z) - 68), i, j]);
      }
      lots.sort((a, b) => a[0] - b[0]);          // od nejbližších: zakryté stromy se nepočítají
      seen = lots; gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (me.grove) stand(ready(P, me.grove, set, null, focal), me, lots);
      /* květiny a keříky jen kolem kamery */
      const near = small ? lean ? 130 : 200 : lean ? 260 : 380; if (me.low) {
        const all = []; for (let j = floor((-Y0 - near) / LOW); j <= (near - Y0) / LOW; j++) for (let i = floor((-E - near) / LOW); i <= (near - E) / LOW; i++) { const X = E + (i + .5) * LOW, Y = Y0 + (j + .5) * LOW, r = hypot(X - E, Y - Y0); if (r < 30 || r > TO + 34) continue; const d = max(0, hypot(X, Y, Z) - 36); if (d > near || planes.some((p) => p[0] * X + p[1] * Y + p[2] * Z + p[3] < -40 - (me.o.span[1] - me.o.span[0]) * .5)) continue; all.push([d, i, j]); }
        const u = ready(P, me.low, set, null, focal, near); for (const [d, i, j] of all.sort((a, b) => a[0] - b[0])) { const k = max(.08, 1 / (1 + (d / (small ? 75 : 110)) ** 2)), m = ceil(me.low.per * k); gl.uniform3f(u.lot, i * LOW, j * LOW, LOW); gl.uniform1f(u.grow_, min(1.7, (1 / k) ** .24)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, m); count += m; }
      }
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.bindVertexArray(null);
    },
    /* stíny stromů za okrajem mapy stínů; volá se až po zemi a trávě */
    fall(me, set, focal) { const far = FALLS(small), near = me.grove ? seen.filter(([d, i, j]) => d < far && hypot((i + .5) * LOT, (j + .5) * LOT) > 610 - 68) : []; if (!near.length) return; const u = ready(F, me.grove, set, null, focal); gl.uniform1f(u.far, far); falls(1); stand(u, me, near); falls(0); gl.bindVertexArray(null); },
    /* do mapy stínů, jednou při příletu */
    cast(me, set, aim, dots) { if (!me.grove) return; const u = ready(S, me.grove, set, aim, dots), n = ceil(860 / LOT); gl.uniform1f(u.grow_, 1); for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) { const r = hypot((i + .5) * LOT, (j + .5) * LOT); if (r < FROM - 68 || r > 1100) continue; gl.uniform3f(u.lot, i * LOT, j * LOT, LOT); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, me.grove.per); } gl.bindVertexArray(null); },
    dispose() { gl.deleteBuffer(kb); gl.deleteBuffer(sb); gl.deleteVertexArray(vao); gl.deleteProgram(P.p); gl.deleteProgram(F.p); if (S) gl.deleteProgram(S.p); }
  };
}
