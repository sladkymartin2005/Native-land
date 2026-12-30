/* Osada ve skutečném měřítku: 1 jednotka = 1 metr, kamera v počátku, −z = výchozí směr pohledu.
   Obloha, kopce a sluneční světlo jsou z HDR fotografie, povrchy z fotoskenů (scripts/build_camp.py),
   stromy a keře jsou předem vykreslené skeny skutečných rostlin (scripts/build_plants.py), domy skládá js/homes.js. */
import * as T from '../vendor/three/three.js';
import { homes } from 'nl/homes';
import { hearth, smoke, SHIMMER } from 'nl/fire';
import { choose, fauna, herdU, PUSH, FEET } from 'nl/fauna';
import { waves, stream, surface } from 'nl/water';
import { clouds, VAULT } from 'nl/clouds';
import { aurora, VEILS, OVAL } from 'nl/aurora';
import { lens } from 'nl/lens';
import { pile } from 'nl/stones';
import { bounce } from 'nl/light';
import { ground } from 'nl/ground';
import { census, pick, thing } from 'nl/what';

const { sin, cos, hypot, PI, max, min, abs, exp, sqrt, atan2, floor, round } = Math, TAU = 2 * PI;
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const V = (x, y, z) => new T.Vector3(x, y, z);
const random = (seed) => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const MOON = 1.05;                          // poloměr měsíce ve stupních: na malém displeji o něco větší než ve skutečnosti, aby byly vidět krátery
/* ---------- společné části shaderů ---------- */
const NOISE = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;
/* poryvy větru: nepravidelné vlny šumu, které putují krajinou po větru a ohýbají trávu, větve i kouř */
const WIND = `
float wh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+1.),f.x),f.y);}
float gust(vec2 p){vec2 d=vec2(.94,.34);float a=wn((p-d*clock*5.2)*vec2(.05,.075)),b=wn((p-d*clock*7.6)*.17+9.);float swell=.84+.19*sin(clock*.69)+.12*sin(clock*1.17+.8);return .10+swell*(1.25*smoothstep(.28,.86,a*.72+b*.28)+.1*b);}`;
/* stíny mraků plynou po krajině (cover = oblačnost podle oblohy) */
const CLOUD = `
uniform float cover;
float ch(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float cn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ch(i),ch(i+vec2(1,0)),f.x),mix(ch(i+vec2(0,1)),ch(i+1.),f.x),f.y);}
float cloudLit(vec2 p){if(cover<.01)return 1.;vec2 q=(p-vec2(3.6,1.4)*clock)*.0125;float n=.62*cn(q)+.28*cn(q*2.3+5.)+.1*cn(q*5.1);return 1.-cover*.7*smoothstep(4.,26.,clock)*smoothstep(.47,.64,n);}`;
const SKY_PHOTO = `
uniform sampler2D pano,dome;uniform float turn,glow;uniform vec3 air;
vec3 undo(vec3 c){c=min(pow(c,vec3(2.2)),vec3(.976));return c/(1.-c);}
vec3 skyAt(vec3 r){float el=degrees(asin(clamp(r.y,-1.,1.))),u=fract(atan(r.x,-r.z)/6.2831853+turn);
  vec3 a=undo(textureLod(dome,vec2(u,.5+el/180.),0.).rgb);
  if(el>-3.9&&el<30.)a=mix(a,undo(textureLod(pano,vec2(u,(el+4.)/34.),0.).rgb),smoothstep(30.,26.,el));a=mix(a,vec3(1.13,1.06,1.)*dot(a,vec3(.3,.4,.3))*1.3,glow*exp(-max(el,0.)*.15));return a+air*(.35+.65*exp(-max(el,0.)*.035));}
uniform sampler2D mist;vec3 hazeAt(vec3 e){return textureLod(mist,vec2(atan(e.x,-e.z)/6.2831853+.5,clamp(asin(clamp(e.y,0.,1.))/.4,.02,.98)),0.).rgb;}`;

/* Vadný bod: výsledek „není číslo“ nebo nesmyslně velký. Porovnávají se celá čísla v paměti, protože grafické čipy Applu běžný dotaz na „není číslo“ při zrychlených výpočtech vynechají. */
const ODD = 'bool odd_(vec3 c){return any(greaterThan(floatBitsToUint(c)&uvec3(0x7fffffffu),uvec3(0x447a0000u)));}';

/* noc: obloha jen ze světla hvězd a měsíce; hvězdy a Mléčná dráha se kreslí zvlášť */
const SKY_NIGHT = `
uniform sampler2D pano,dome;uniform float turn,glow;uniform vec3 air,moon;
vec3 undo(vec3 c){c=min(pow(c,vec3(2.2)),vec3(.976));return c/(1.-c);}
vec3 skyAt(vec3 r){float h=max(r.y,0.),m=max(dot(r,moon),0.);vec3 a=mix(vec3(.0215,.0330,.0520),vec3(.0052,.0088,.0205),1.-exp(-h*4.2));a+=vec3(.0040,.0075,.0052)*exp(-abs(h-.10)*14.);return a+vec3(.021,.028,.040)*pow(m,7.)+vec3(.035,.042,.050)*pow(m,120.);}
vec3 hazeAt(vec3 e){return skyAt(normalize(vec3(e.x,max(e.y,0.),e.z)));}`;

/* Povrch bez opakování: textura se po skvrnách náhodně posouvá a sousední skvrny se prolínají. */
/* závěje: hřebínky, které na sněhu vyrývá vítr, a mělké vlny pod nimi; vrací sklon povrchu */
const DRIFT = `
  float sas(vec2 p,vec2 k){vec2 q=vec2(p.x*.94+p.y*.34,p.y*.94-p.x*.34);q.y+=.6*vnoise(q*.45);return vnoise(q*vec2(.32,1.5))*.20*k.x+vnoise(q*vec2(.9,4.2)+5.)*.05*k.y+vnoise(q*.2+9.)*.6;}
  vec2 drift(vec2 p){float w=max(length(dFdx(p)),length(dFdy(p)));vec2 k=1.-smoothstep(vec2(.10,.05),vec2(.42,.16),vec2(w));const float e=.03;float h=sas(p,k);return vec2(h-sas(p+vec2(e,0.),k),sas(p+vec2(0.,e),k)-h)/e;}`;
const MANY = `
vec2 mA,mB;float mK;void many(vec2 p){float k=8.*vnoise(p*.31+3.)+1.6*vnoise(p*1.3),i=floor(k);mA=sin(vec2(3.1,7.3)*i*1.7)*.5;mB=sin(vec2(3.1,7.3)*(i+1.)*1.7)*.5;mK=smoothstep(.25,.75,k-i);}
vec3 manyLod(sampler2D s,vec2 u){return mix(textureLod(s,u+mA,1.).rgb,textureLod(s,u+mB,1.).rgb,mK);}`;

/* Měkké stíny PCSS: polostín se rozšiřuje se vzdáleností od toho, co stíní. */
const SPAN = 116, DEEP = 230, RIM = 215;
const HERD = (samples) => `    if(crop.z==0.)return 1.;vec2 q=(c.xy-crop.xy)*crop.zw;if(min(q.x,q.y)<0.||max(q.x,q.y)>1.)return 1.;
    float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,z=0.,n=0.,s=0.,own=.0003;
    #ifdef NL_SELF
    own=NL_SELF;
    #endif
    for(int i=0;i<${samples - 4};i++){float d=unpackRGBAToDepth(texture2D(herd,q+disk(i,${samples - 4}.,a)*.0036*crop.zw));if(d<c.z-own){z+=d;n+=1.;}}
    if(n<.5)return 1.;
    float r=clamp((c.z-z/n)*${(DEEP / SPAN * .011).toFixed(5)},.00012,.0045);
    for(int i=0;i<${samples - 2};i++)s+=step(c.z-own-r*.04,unpackRGBAToDepth(texture2D(herd,q+disk(i,${samples - 2}.,a)*r*crop.zw)));
    #ifdef NL_SELF
    return mix(1.,s/${samples - 2}.,smoothstep(own,own*2.6,c.z-z/n));          // stín z vlastního těla nabíhá postupně, jinak vypadá jako díra v srsti
    #else
    return s/${samples - 2}.;
    #endif
`;          // konec řádku tu musí zůstat: js/ground.js hned za to píše závorku
function softShadows(samples, quick) {
  const c = T.ShaderChunk; if (c.nlSoft) return; c.nlSoft = '1';
  c.lights_fragment_begin = c.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `$&
		#ifdef NL_CLOCK
		directLight.color*=cloudLit(vW.xz);
		#endif`);
  c.shadowmap_pars_fragment = c.shadowmap_pars_fragment.replace('#ifdef USE_SHADOWMAP', `#ifdef USE_SHADOWMAP
  #ifndef NL_CLOCK
  uniform float clock;
  #endif
  vec2 disk(int i,float n,float a){float r=sqrt((float(i)+.5)/n),t=float(i)*2.3999632+a;return r*vec2(cos(t),sin(t));}
  #ifdef NL_FINE
  const int NL_B=16,NL_S=24,NL_Q=8;          // předem počítaný povrch: víc vzorků, bez zrnění a bez chvění
  #else
  const int NL_B=${samples - 4},NL_S=${quick ? 18 : samples},NL_Q=6;
  #endif
  float pcss(sampler2D m,vec3 c){
    float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,z=0.,n=0.;
    #ifndef NL_FINE
    c.xy+=.00042*vec2(sin(clock*1.7+c.y*160.),cos(clock*1.3+c.x*140.));
    #endif
    for(int i=0;i<NL_B;i++){float d=unpackRGBAToDepth(texture2D(m,c.xy+(i==0?vec2(0.):disk(i,float(NL_B),a)*.0052)));if(d<c.z-.0006){z+=d;n+=1.;if(i==0)break;}}          // střed zvlášť: jinak by body v úzkém stínu, kolem kterých hledání nic nenajde, zůstaly rozsvícené a blikaly
    if(n<.5)return 1.;
    float r=clamp((c.z-z/n)*${(DEEP / SPAN * .011).toFixed(5)},.00028,.0075),s=0.;
    ${quick ? `for(int i=0;i<NL_Q;i++)s+=step(c.z-.0004-r*.05,unpackRGBAToDepth(texture2D(m,c.xy+disk(i*(NL_S/NL_Q)+NL_S/NL_Q-1,float(NL_S),a)*r)));if(s==0.||s==float(NL_Q))return s/float(NL_Q);s=0.;          // celé ve stínu nebo celé na slunci: další vzorky by nic nezměnily` : ''}
    for(int i=0;i<NL_S;i++)s+=step(c.z-.0004-r*.05,unpackRGBAToDepth(texture2D(m,c.xy+disk(i,float(NL_S),a)*r)));
    return s/float(NL_S);
  }
  float herdS(vec3 c){
    #ifdef NL_CLOCK
${HERD(samples)}
    #else
    return 1.;
    #endif
  }`).replace(/#if defined\( SHADOWMAP_TYPE_PCF \)/, '{vec2 q=min(shadowCoord.xy,1.-shadowCoord.xy);shadow=mix(1.,pcss(shadowMap,shadowCoord.xyz)*herdS(shadowCoord.xyz),smoothstep(0.,.05,min(q.x,q.y)));}\n#if 1\n#elif defined( SHADOWMAP_TYPE_PCF )');
}

/* scéna = krajina (společná) + to, co je u národa jiné */
export const TIMES = ['dawn', 'day', 'dusk', 'night'];
export function compose(data, id, time = 'day') {
  const c = data.camps[id], l = data.lands[c.land], both = (k) => ({ ...l[k], ...c[k] }), day = both('sky');
  const alt = time === 'day' ? {} : time === 'night' ? { sky: { ...day, ...data.night, day, height: max(26, day.height) } } : l.times?.[time] ? { ...l.times[time], ...c.times?.[time] } : {};
  return { ...l, ...c, id, time, sky: day, ground: both('ground'), grass: both('grass'), rocks: both('rocks'), plants: [...(c.plants ?? l.plants), ...(c.more ?? [])], ...alt };
}

export async function createCamp({ canvas, gl, scene: d, load, small, lean, still }) {
  let dice = random(d.seed); const rand = () => dice(), aside = (seed, make) => { const was = dice; dice = random(seed); make(); dice = was; }, R = (a, b) => a + rand() * (b - a), trash = new Set(), keep = (o) => (trash.add(o), o);
  const clock = { value: 0 }, lite = small, U = herdU(), blocks = [], stones = [], leafy = [];                    // leafy = keře a koruny, přes které není vidět
  const night = d.time === 'night', SKY = night ? SKY_NIGHT : SKY_PHOTO;
  softShadows(lite ? 12 : 18, lite);

  /* ---------- krajina jako funkce ---------- */
  const W = d.water, river = W?.k === 'river', sea = W?.k === 'sea', rk = W?.a ?? 1, rz = W?.z ?? -12.6, rw = (W?.w ?? 4.5) / 4.5;
  const mid = (x) => rz + rk * (4.6 * sin(x * .045 + .15) + 1.3 * sin(x * .12 + 1)), slope = (x) => rk * (.207 * cos(x * .045 + .15) + .156 * cos(x * .12 + 1));
  const half = (x) => rw * (4.5 + .6 * sin(x * .21 + 2) + .35 * sin(x * .53));
  const wob = (x, z) => .5 * sin(x * .9 + z * .4) + .28 * sin(x * 1.7 - z * 1.3 + 2);
  // jezero a moře: břeh je zvlněná přímka ve směru W.t (0 = před kamerou, π/2 = vpravo) a vzdálenosti W.d; W.far = protější břeh
  const wt = W?.t ?? 0, ws = sin(wt), wc = cos(wt), out = (x, z) => x * ws - z * wc, along = (x, z) => x * wc + z * ws, edge = (a) => W.d + (W.a ?? 1) * (2.6 * sin(a * .05 + d.seed) + 1.1 * sin(a * .13 + 1));
  const bank = !W ? () => 26 : river ? (x, z) => abs(z - mid(x)) / sqrt(1 + slope(x) ** 2) - half(x) - .45 * wob(x, z) : (x, z) => { const a = along(x, z), o = out(x, z), n = edge(a) - o - .35 * wob(x, z); return W.far ? max(n, o - W.far - 9 * sin(a * .021 + d.seed) - 4 * sin(a * .06)) : n; };
  const [cx, cz] = d.camp, hill = d.hill ?? .75, rise = d.rise ?? 0, bump = d.bump ?? 1;
  const s1 = d.seed * .7, s2 = d.seed * 1.3, swell = d.swell ?? 2.6;
  function height(x, z) {
    const b = bank(x, z), r = hypot(x, z), far = smooth(45, 120, r), off = smooth(d.radius + 5, d.radius + 46, hypot(x - cx, z - cz)) * smooth(16, 62, r) * smooth(5, 34, b);
    const bed = river ? -.12 - .85 * min(1, rw * 1.3) * smooth(0, -3.6 * rw, b) + .05 * sin(x * 2.3 + z * 3.1) : -.06 - 1.1 * smooth(0, -9, b) - 2.6 * smooth(-7, -50, b) + .03 * sin(x * 2.3 + z * 3.1);
    const land = (W ? river ? 1.12 * smooth(-.1, 5.2, b) + .5 * smooth(5, 17, b) : .95 * smooth(-.2, 11, b) + .7 * smooth(9, 24, b) : 1.3) + bump * (.16 * sin(x * .19 + 1) * sin(z * .23) * smooth(3, 10, b) + .035 * sin(x * 1.3 + z * .7) * smooth(1, 4, b)) + hill * sin(x * .021 + 2) * sin(z * .027 + 1) * far + swell * off * (sin(x * .036 + s1) * sin(z * .043 + s2) + .55 * sin(x * .083 + s2) * sin(z * .071 + s1) + .45) + rise * smooth(W?.far ? W.far + 6 : 52, W?.far ? W.far + 120 : 190, r) * (1 + .35 * sin(atan2(x, -z) * 5 + d.seed)) * smooth(4, 40, b);
    return b < 0 ? mix(land, bed, smooth(0, -.5, b)) : land - .05 * (1 - smooth(0, .7, b));
  }
  const camp = (x, z) => 1 - smooth(d.radius * .55, d.radius + 7, hypot(x - cx, z - cz));
  const eye = height(0, 0) + 1.66;

  /* ---------- obydlí a věci: nejdřív tvary, pak se načtou jen potřebné povrchy ---------- */
  const tents = { p: [], n: [], u: [], f: [], c: [], i: [] }, kit = homes({ V, R, rand, height, tipi, lite });
  // co by vyšlo do vody, posune se na břeh
  const dry = (x, z, need) => { for (let i = 0; W && i < 40 && bank(x, z) < need; i++) { if (river) z += z < mid(x) ? -.4 : .4; else { x -= ws * .4; z += wc * .4; } } return [x, z]; };
  const known = census(kit, tents);                                          // co kde stojí, aby šlo na věci klepnout (js/what.js)
  for (const home of d.homes) { const [k, x, z, s, face, warm, o] = home; known.add(k, face, () => kit.build[k](...dry(x, z, (k === 'vault' || k === 'plank' || k === 'hall' ? s * .8 : s) + 2), s, face, warm ?? 0, o ?? {}), { home, last: k === 'alcove', open: o?.open }); }
  for (const prop of d.props ?? []) { const [k, x, z, ...a] = prop, what = thing(d.id, prop); if (typeof x === 'number') known.add(k, typeof a[0] === 'number' && !['pot', 'basket'].includes(k) ? a[0] : 0, () => kit.props[k](...dry(x, z, k === 'boat' ? 1.1 : 2.8), ...a), { what });
    else { kit.props[k](x, z, ...a); x.slice(1).forEach((q, i) => { const p = x[i]; known.line(k, p, q, height((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), .7, z ?? (k === 'palisade' ? 3.6 : .7), { what }); }); } }
  /* oheň hoří na volném místě: dost daleko od stěn, na suchu a tak, aby na něj bylo od kamery vidět */
  const open = (x, z, m) => { for (const [a, b, w, l, t] of kit.mark) { const dx = x - a, dz = z - b, c = cos(t), s = sin(t); if (abs(dx * c - dz * s) < w + m && abs(dx * s + dz * c) < l + m) return false; } return true; };
  const near = (names, m) => (d.props ?? []).filter(([k, x]) => names.includes(k) && typeof x === 'number').map(([, x, z]) => [...dry(x, z, 2.8), m]), things = [...near(['rack', 'shade'], 3.2), ...near(['crib'], 4.2), ...near(['pot', 'basket', 'wood'], 1.5), ...d.homes.map(([, x, z, r, f]) => [x + sin(f) * (r + 1.6), z + cos(f) * (r + 1.6), 2.9])];   // poslední = volno před vchody
  const lit = [], plain = (x, z, [wide, wall, m, k0, shore = 2.4]) => {                  // šířka záběru, metry od stěn, odstup od věcí, volný výhled
    const r = Math.hypot(x, z); if (r < 9.5 || r > 31 || abs(((atan2(x, -z) - (d.yaw ?? 0) + 3 * PI) % TAU) - PI) > wide || W && bank(x, z) < shore || !open(x, z, wall) || things.some(([a, b, q]) => Math.hypot(a - x, b - z) < q * m) || lit.some(([a, b]) => Math.hypot(a - x, b - z) < 7)) return false;
    for (let k = .15; k < .97; k += .03) if (!open(x * k, z * k, k0)) return false; return true;
  };
  for (const f of d.fires ?? []) {
    const [a, b] = dry(...f, 3.2); let at = plain(a, b, [.30, 2.4, 1, .45]) ? [a, b] : null;
    for (const how of [[.28, 2.8, 1, .45], [.32, 2.1, .9, .35], [.34, 1.4, .8, .3], [.34, 1, .62, .2], [.45, 1.2, .8, .3], [.44, 1, .55, .2, 1.7], [1, 1.2, .7, .3]]) for (let q = .4; !at && q < 16; q += .4) for (let i = 0; !at && i < 32; i++) { const t = (i % 2 ? -1 : 1) * (i >> 1) * PI / 16, X = a + q * sin(t), Z = b + q * cos(t); if (plain(X, Z, how)) at = [X, Z]; }
    if (at || !lit.length) lit.push(at ?? [a, b]);
  }
  d.fires = lit;
  for (const [x, z] of d.fires) known.add('fire', 0, () => kit.props.fire(x, z, open(x + 2.4, z, .5) ? 1 : -1));
  const shades = (x, z, r, h) => d.fires.some(([a, b]) => { const l = Math.hypot(a, b), n = (x * a + z * b) / l; return n > 1 && n < l && h > 1.55 * (1 - n / l) && abs(x * b - z * a) / l < .5 + h * .35; });     // rostlina by zakryla oheň
  const smokeFrom = kit.smoke, clear = (x, z, m = 0) => {
    for (const [a, b] of d.fires) { const j = .45 * sin(x * 2.3 + z * 1.7) * sin(z * 2.9 - x * 1.1) + .2 * sin(x * 7.1 - z * 5.3); if (Math.hypot(x - a, z - b) < 1.6 + m + j) return false; }      // kolem ohně je ušlapáno a kytky ho nezakrývají
    for (const [a, b, w, l, t] of kit.mark) { const dx = x - a, dz = z - b, c = cos(t), s = sin(t); if (abs(dx * c - dz * s) < w + m && abs(dx * s + dz * c) < l + m) return false; } return true; };
  // vyšlapaná zem kolem ohně a u stěn, do okolí přechází plynule
  const trod = (x, z) => { let v = 0; for (const [a, b] of d.fires) v = max(v, .62 * (1 - smooth(1.1, 4.2, Math.hypot(x - a, z - b)))); for (const [a, b, w, l, t] of kit.mark) { const dx = x - a, dz = z - b, c = cos(t), s = sin(t); v = max(v, .55 * (1 - smooth(.3, 1.9, Math.hypot(max(0, abs(dx * c - dz * s) - w), max(0, abs(dx * s + dz * c) - l))))); } return v; };
  // jak hluboko v půdorysu bod leží: u zdí je tma a sešlapaná zem
  const dim = (x, z) => { let v = 1; for (const [a, b, w, l, t] of kit.mark) { const dx = x - a, dz = z - b, c = cos(t), s = sin(t), q = max(abs(dx * c - dz * s) / w, abs(dx * s + dz * c) / l), e = max(0, q - 1) * min(w, l); if (q < .97) v = min(v, mix(.16, .5, smooth(.80, .97, q))); if (e < 2) v *= 1 - .45 * exp(-((e * 1.5) ** 2)); } return v; };

  /* ---------- podklady ---------- */
  const G = d.ground, kinds = [...new Set(d.plants.map((p) => p.p))], SKIN = { logs2: 'planks', straw: 'grass', dark: '', flesh: '', coal: 'bark', ware: 'clay', buff: 'cliff' }, surf = [...new Set([G.a, G.b, G.c, ...Object.keys(kit.bags).map((k) => SKIN[k] ?? k), ...(tents.p.length ? ['hide'] : [])])].filter((n) => n && n !== 'grass');
  const far = d.horizon ?? {}, belts = ['far', 'near'].filter((k) => far[k]), names = [...belts.map((k) => k + '-' + far[k][0]), ...(night ? ['milkyway', 'moon'] : ['pan-' + d.sky.k, 'sky-' + d.sky.k]), 'grass', 'rocks', ...(d.fires.length ? ['flame'] : []), ...(kit.smoke.length ? ['smoke'] : []), ...surf, ...surf.map((n) => n + '-n'), ...kinds.map((k) => 'p-' + k)];
  /* Povrchy se stahují souběžně se stavbou scény: každý má předem připravené prázdné místo a obrázek do něj přijde, až dorazí. Čeká se jen na oblohu, ze které vychází světlo. */
  const tex = {}, most = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  for (const n of names) { const t = tex[n] = keep(new T.Texture()), one = /^(sky|p|pan|far|near)-|^grass$|^(milkyway|moon|flame|smoke)$/.test(n); t.colorSpace = /-n$|^(pan|sky|p|far|near)-|^(milkyway|moon|flame|smoke)$/.test(n) ? T.NoColorSpace : T.SRGBColorSpace; t.wrapS = t.wrapT = one ? T.ClampToEdgeWrapping : T.RepeatWrapping; if (/^(pan|sky|far|near)-|^milkyway$/.test(n)) t.wrapS = T.RepeatWrapping; t.anisotropy = lite ? 4 : 8; }
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: false, powerPreference: 'high-performance' });
  renderer.info.autoReset = false; renderer.debug.checkShaderErrors = !!globalThis.nlCheck;          // kontrola programů grafiky brzdí start, zapíná se jen při zkoušení
  const fit = (t) => { const big = t.image; if (big.width <= most) return; const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = most; c.height = max(1, round(big.height * most / big.width)); q.imageSmoothingQuality = 'high'; q.drawImage(big, 0, 0, c.width, c.height); big.close?.(); t.image = c; };   // slabší grafika neunese šířku hor
  const flying = names.map((n) => load.image(n + '.webp', tex[n]).then(() => { if (!lean) { fit(tex[n]); renderer.initTexture(tex[n]); } }));          // hned se předá grafice
  const herd = choose(d, load, lite, still);
  // Při rychlém zavření se přeruší i souběžné načítání zvířat. K vlastnímu
  // await herd se pak už nedojde. Za běhu se chyby dál předávají přes await.
  Promise.all([...flying, herd]).catch(() => {});
  const step = async (p) => { await load.step?.(p); };
  const first = names.findIndex((n) => /^pan-|^milkyway$/.test(n)), [bin, book, dots, flames] = await Promise.all([load.bytes('rocks.bin'), load.json('plants.json'), night && load.bytes('stars.bin'), d.fires.length || kit.smoke.length ? load.json('flame.json') : null, flying[first], flying[night ? first : first + 1]]);
  /* Podklady jedou v plném rozlišení displeje; telefon si bere předem zmenšené (media/camera/m, scripts/build_light.py). Jen když dojde paměť (lean), zmenší je grafická karta ještě na polovinu
     (4 vzorky na bod: průhledné okraje listí si nechají správnou barvu a paměť předlohy se hned uvolní). */
  if (lean) {
    await Promise.all(flying);
    const eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), pane = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: { map: { value: null }, one: { value: new T.Vector2() } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying vec2 u;uniform sampler2D map;uniform vec2 one;void main(){vec2 q=one*.25;gl_FragColor=(texture2D(map,u+q)+texture2D(map,u-q)+texture2D(map,u+vec2(q.x,-q.y))+texture2D(map,u+vec2(-q.x,q.y)))*.25;}' })), room = new T.Scene(); room.add(pane); pane.frustumCulled = false;
    for (const n of names) {
      const t = tex[n], w = round(t.image.width * .5), h = max(1, round(t.image.height * .5)), plain = /^(sky|pan|far|near)-|^milkyway$/.test(n);
      const o = keep(new T.WebGLRenderTarget(w, h, { depthBuffer: false, colorSpace: t.colorSpace, wrapS: t.wrapS, wrapT: t.wrapT, anisotropy: t.anisotropy, minFilter: plain ? T.LinearFilter : T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: !plain }));
      t.generateMipmaps = false; t.minFilter = T.LinearFilter;
      const m = pane.material; m.uniforms.map.value = t; m.uniforms.one.value.set(1 / w, 1 / h); renderer.setRenderTarget(o); renderer.render(room, eye); t.dispose(); trash.delete(t); tex[n] = o.texture;
    }
    renderer.setRenderTarget(null); pane.geometry.dispose(); pane.material.dispose();
  }
  tex.pan = night ? tex.milkyway : tex['pan-' + d.sky.k]; tex.dome = night ? tex.milkyway : tex['sky-' + d.sky.k];
  for (const t of [tex.pan, tex.dome, ...belts.map((k) => tex[k + '-' + far[k][0]])]) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; }
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 1, .12, 900); camera.position.y = eye;
  const skyU = { pano: { value: tex.pan }, dome: { value: tex.dome }, turn: { value: d.sky.turn }, air: { value: V(...(d.sky.air ?? [0, 0, 0])) }, moon: { value: V(0, 1, 0) }, mist: { value: null }, glow: { value: d.sky.glow ?? { desert: .78, mount: .5, plains: .45, hills: .4, tropic: .4, forest: .25 }[d.sky.k] ?? 0 } };   // glow = světlý opar nízko nad obzorem
  /* barva oparu dokola: obloha nízko nad obzorem, předem a hladce rozostřená, takže v mlze nejsou pruhy z mraků */
  if (!night) {
    const o = keep(new T.WebGLRenderTarget(256, 16, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping })), m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: skyU, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;${SKY}void main(){vec3 a=vec3(0.);float w=0.;for(int i=0;i<41;i++)for(int j=0;j<4;j++){float t=(float(i)-20.)*.018,k=exp(-t*t*16.),A=(u.x-.5)*6.2831853+t,e=u.y*.4+.004+float(j)*.018;a+=k*min(skyAt(vec3(sin(A)*cos(e),sin(e),-cos(A)*cos(e))),vec3(12.));w+=k;}gl_FragColor=vec4(a/w,1.);}` });
    const q = new T.Mesh(new T.PlaneGeometry(2, 2), m), room = new T.Scene(); q.frustumCulled = false; room.add(q); renderer.setRenderTarget(o); renderer.render(room, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)); renderer.setRenderTarget(null); q.geometry.dispose(); m.dispose(); skyU.mist.value = o.texture;
  }

  const full = !!gl.getExtension('EXT_color_buffer_float'), rich = full || !!gl.getExtension('EXT_color_buffer_half_float');
  const geo = (o, index) => { const g = new T.BufferGeometry(); for (const k in o) g.setAttribute(k, new T.Float32BufferAttribute(o[k][0], o[k][1])); if (index) g.setIndex(index); return g; };
  let comet = null, stars = null, veil = null;

  await step(0.74);
  /* ---------- obloha a světlo z HDR fotografie ---------- */
  const az = (d.sky.sun - d.sky.turn) * TAU, lift = d.sky.height * PI / 180, L = V(sin(az) * cos(lift), sin(lift), -cos(az) * cos(lift)); skyU.moon.value = L;
  // drift = [o kolik stupňů se mraky posunou, od jaké výšky nad obzorem, řasy vysoké oblačnosti na jasné obloze]
  const disc = { fire: [70, 30, 7], rose: [64, 40, 22], surf: [70, 38, 12] }[d.sky.k] ?? [60, 46, 28], sky3 = { plains: [0, 90, .5], forest: [0, 90, 0], desert: [0, 90, .32], mount: [0, 90, .42], fire: [2.2, 5, 0], rose: [1.6, 6, 0], surf: [2, 7, 0], coast: [1.8, 5, .15], tropic: [1.8, 6, 0], hills: [1.8, 9, 0], north: [2, 3, 0] }[d.sky.k], cover = { value: d.sky.cover ?? { coast: .55, tropic: .9, hills: .8, north: .5, plains: .3 }[d.sky.k] ?? 0 };
  const vault = clouds({ renderer, keep, lite, d: rich ? d : { ...d, time: 'night' }, L });
  const skyMat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { ...skyU, ...vault.uniforms, L: { value: L }, clock, drift: { value: V(...sky3) } },
    vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=0.;}',
    fragmentShader: `varying vec3 v;uniform vec3 L,drift;uniform float clock;${SKY}${NOISE}${VAULT}
      vec3 turned(vec3 r,float a){float c=cos(a),s=sin(a);return vec3(r.x*c-r.z*s,r.y,r.z*c+r.x*s);}
      void main(){vec3 r=normalize(v);float el=degrees(asin(clamp(r.y,-1.,1.))),k=radians(drift.x)*smoothstep(drift.y,drift.y+9.,el);vec3 c;
        if(k>0.){float t=clock/70.,a=fract(t+.5),b=fract(t);c=mix(skyAt(turned(r,k*(a-.5))),skyAt(turned(r,k*(b-.5))),abs(1.-2.*a));}else c=skyAt(r);
        if(drift.z>0.&&r.y>.02){vec2 q=r.xz/(r.y+.09)*vec2(1.1,2.6);q=mat2(.86,.5,-.5,.86)*q-vec2(clock*.012,0.);float w=fbm(q*.8+1.9*fbm(q*.55+4.)),m=smoothstep(.40,.78,w)*smoothstep(.42,.62,fbm(q*.21+11.))*smoothstep(3.,14.,el);c=mix(c,c*.55+dot(c,vec3(.4))*vec3(1.05,1.02,1.)+vec3(.16),m*drift.z);}gl_FragColor=vec4(vault(c+vec3(${disc.map((v) => v.toFixed(1))})*smoothstep(.99990,.99997,dot(r,L)),r,el),1.);}` });
  if (night) { heavens(skyMat); await veil?.fill(() => step(.74)); }
  const sky = new T.Mesh(new T.SphereGeometry(10, 48, 32), skyMat); sky.renderOrder = -10; sky.frustumCulled = false;
  { const s = new T.Scene(), p = new T.PMREMGenerator(renderer); s.add(sky); scene.environment = keep(p.fromScene(s, 0, .1, 50)).texture; p.dispose(); }
  scene.add(sky); if (stars) scene.add(stars);
  /* noc: skutečné hvězdy tak, jak v noci stojí nad tímhle místem (zeměpisná šířka a hvězdný čas), Mléčná dráha, měsíc a občas padající hvězda.
     Hvězdný čas je zvolený tak, aby byl před kamerou střed Mléčné dráhy, na dalekém severu Orion; kde bývá polární záře (js/aurora.js), dívá se kamera k severu. */
  function heavens(m) {
    const lat = (d.lat ?? 40) * PI / 180, sun_ = lat > .99 ? [5.6, 0] : [17.76, -29], ra = sun_[0] * PI / 12, de = sun_[1] * PI / 180, alt = 21 * PI / 180, ch = (sin(alt) - sin(lat) * sin(de)) / (cos(lat) * cos(de));
    const H = abs(ch) < 1 ? -Math.acos(ch) : lat > .99 ? -.15 : .14, lst = ra + H, az0 = rich && OVAL[d.id] ? -(d.yaw ?? 0) - .2 : atan2(-cos(de) * sin(H), sin(de) * cos(lat) - cos(de) * cos(H) * sin(lat)) - (d.yaw ?? 0) - .12, c = cos(az0), n = sin(az0);
    const local = (e) => { const h = lst - atan2(e.y, e.x), q = hypot(e.x, e.y), E = -q * sin(h), N = e.z * cos(lat) - q * cos(h) * sin(lat); return V(E * c - N * n, e.z * sin(lat) + q * cos(h) * cos(lat), -(N * c + E * n)); };
    const M = new T.Matrix3(), [a, b, g] = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)].map(local); M.set(a.x, b.x, g.x, a.y, b.y, g.y, a.z, b.z, g.z);
    veil = rich ? aurora({ renderer, keep, lite, d, north: [-n, -c] }) : null; const lit = veil?.on;
    comet = { a: { value: V(0, -1, 0) }, b: { value: V(0, -1, 0) }, t: { value: 2 }, next: 25 + 50 * Math.random(), life: 1 };
    m.uniforms = { ...skyU, ...veil?.uniforms, clock, turned: { value: M }, ma: comet.a, mb: comet.b, mt: comet.t, face: { value: tex.moon } };
    m.fragmentShader = `varying vec3 v;uniform float clock,mt;uniform mat3 turned;uniform vec3 ma,mb;uniform sampler2D face;${SKY}${NOISE}${lit ? VEILS : ''}
      void main(){vec3 r=normalize(v),e=r*turned;vec3 c=skyAt(r);float air_=exp(-.11/(max(r.y,0.)+.045));
        vec3 w=textureLod(pano,vec2(fract(atan(e.y,e.x)/6.2831853),(degrees(asin(clamp(e.z,-1.,1.)))+60.)/150.),0.).rgb;w*=w;
        c+=w*vec3(.064,.068,.076)*air_*(1.-.55*pow(max(dot(r,moon),0.),3.));
        ${lit ? 'c+=veils(r,degrees(asin(clamp(r.y,-1.,1.))));' : ''}
        float cl=smoothstep(.50,.80,fbm(r.xz/(max(r.y,0.)+.16)*vec2(.9,2.2)+vec2(-clock*.006,3.)))*smoothstep(.03,.16,r.y)*smoothstep(.75,.3,r.y);c=mix(c,vec3(.022,.031,.047)+vec3(.05,.06,.075)*pow(max(dot(r,moon),0.),6.),cl*.42);
        {vec3 x=normalize(cross(vec3(0.,1.,0.),moon)),y=cross(moon,x);vec2 q=-vec2(dot(r,x),-dot(r,y))/sin(radians(${MOON.toFixed(2)}));if(dot(r,moon)>.9&&dot(q,q)<1.1){q=mat2(.93,.37,-.37,.93)*q;vec3 f=texture2D(face,q*.5+.5).rgb;c+=f*f*vec3(1.55,1.50,1.40)*smoothstep(1.03,.985,length(q));}}          // tmavou část Měsíce překrývá modř oblohy
        // meteor: tenká čárka, která se rozsvítí, pohasne a na chvíli po sobě nechá slabou stopu
        if(mt<1.){vec3 n=normalize(cross(ma,mb));float d_=abs(dot(r,n)),L_=acos(clamp(dot(ma,mb),-1.,1.)),s=atan(dot(cross(ma,r),n),dot(ma,r))/L_,h=mt*1.7;if(s>0.&&s<1.&&s<h&&dot(r,ma)>.5){
          float age=h-s,shine=sin(3.14159*pow(s,.8)),w_=.00034+.00030*shine,tail=exp(-age*6.5)+.10*exp(-age*2.2);c+=mix(vec3(.75,.90,1.05),vec3(.95,1.05,.98),smoothstep(.06,0.,age))*.95*exp(-d_*d_/(w_*w_))*tail*shine*smoothstep(1.,.75,mt)*air_;}}
        gl_FragColor=vec4(c,1.);}`;
    const raw = new DataView(dots), N = min(raw.byteLength / 6, lite ? 24000 : 1e6), P = [], K = []; for (let i = 0; i < N; i++) {
      const A = raw.getInt16(i * 6, true) / 32767 * PI, D = raw.getInt16(i * 6 + 2, true) / 32767 * PI / 2, m_ = raw.getUint8(i * 6 + 4) / 25 - 2, bv = raw.getUint8(i * 6 + 5) / 100 - .5, p = local(V(cos(D) * cos(A), cos(D) * sin(A), sin(D))); if (p.y < -.05) continue;
      // barva podle teploty hvězdy: modrobílé, bílé, žluté a oranžové
      const t = clamp((bv + .3) / 1.9, 0, 1), col = [mix(.66, 1.25, smooth(0, .75, t)), mix(.80, .86, t) + .16 * exp(-((t - .35) ** 2) / .04), mix(1.35, .42, smooth(.05, 1, t))]; P.push(p.x, p.y, p.z); K.push(...col, m_); }
    const o = new T.Points(geo({ position: [P, 3], look: [K, 4] }), keep(new T.ShaderMaterial({ transparent: false, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, uniforms: { clock, pix: { value: 1 }, calm: { value: still ? 0 : 1 }, moon: skyU.moon },
      vertexShader: `attribute vec4 look;uniform float clock,pix,calm;uniform vec3 moon;varying vec3 c;varying float k;void main(){vec3 p=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);gl_Position.z=0.;float m=look.w,f=pow(2.512,-m),h=max(p.y,0.),air=exp(-.10/(h+.05)),tw=1.+calm*.10*exp(-h*3.)*sin(clock*2.3+p.x*910.)*sin(clock*1.7+p.z*730.);
        k=clamp((1.6-m)/3.,0.,1.);float s=1.35+.30*smoothstep(7.,5.,m)+.95*pow(clamp((4.6-m)/5.,0.,1.),1.3)+1.3*k*k;gl_PointSize=dot(p,moon)>${cos(MOON * PI / 180).toFixed(6)}?0.:s*pix*1.5;c=look.rgb*mix(vec3(1.),vec3(1.1,.86,.62),exp(-h*9.))*air*tw*(.070*smoothstep(8.2,5.,m)+1.75*pow(f,.52)*mix(1.,1.35,k))*(1.-.6*pow(max(dot(p,moon),0.),8.));}`,
      fragmentShader: `varying vec3 c;varying float k;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float g=exp(-r*mix(3.2,5.5,k));gl_FragColor=vec4(c*g,1.);}` })));
    o.renderOrder = -9.5; o.frustumCulled = false; o.layers.set(1); stars = o;          // ve vodě by se drobné body odrazu jen míhaly
  }
  function meteors(dt) {
    const c = comet; if (!c || still) return; c.t.value = min(2, c.t.value + dt / c.life); c.next -= dt; if (c.next > 0) return;
    c.next = 80 + 160 * Math.random(); c.life = .8 + .5 * Math.random(); c.t.value = 0;
    const r = Math.random, f = -camera.rotation.y, A = f + (r() - .5) * 1.5, h = .26 + .5 * r(), w = (r() < .5 ? -1 : 1) * (.08 + .16 * r()), at = (a, b) => V(sin(a) * cos(b), sin(b), -cos(a) * cos(b)); c.a.value.copy(at(A, h)); c.b.value.copy(at(A + w, h - .05 - .10 * r()));
  }
  /* ---------- hory a lesy na obzoru ----------
     Kamera se nehýbe, a tak je všechno od 160 metrů dál předem vykreslené dokola ze skutečných výšek (scripts/horizon).
     U otevřeného moře se kopce ve směru vody svažují k hladině. Po svazích plynou stíny mraků. */
  const was = d.sky.day, tone = night ? V(...[0, 1, 2].map((q) => (d.sky.light[q] * .22 + d.sky.amb[q] * .8) / (was.light[q] * .22 + was.amb[q] * .8 + (was.air?.[q] ?? 0) * .6))) : V(1, 1, 1); if (night) { const g = (tone.x + tone.y + tone.z) / 3; tone.lerp(V(g * .92, g * .98, g * 1.10), .72).multiplyScalar(.74); }
  for (const [i, k] of belts.entries()) {
    const [, a, b] = far[k], P = [], I = [], nx = 72, ny = 5; for (let j = 0; j <= ny; j++) for (let q = 0; q <= nx; q++) { const u = q / nx * TAU, e = mix(a, b, j / ny) * PI / 180; P.push(sin(u) * cos(e), sin(e), -cos(u) * cos(e)); if (j < ny && q < nx) { const o = j * (nx + 1) + q; I.push(o, o + 1, o + nx + 1, o + 1, o + nx + 2, o + nx + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const open = W && !river && !W.far && k === 'near';
    const m = keep(new T.ShaderMaterial({ side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, depthWrite: false, depthTest: false, uniforms: { ...skyU, map: { value: tex[k + '-' + far[k][0]] }, lim: { value: new T.Vector2(a, b) }, sea: { value: V(ws, -wc, open ? b + .3 : 0) }, tone: { value: tone }, clock, cover },
      vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=0.;}',
      fragmentShader: `varying vec3 v;uniform sampler2D map;uniform vec2 lim;uniform vec3 sea,tone;uniform float clock,cover;${SKY}${NOISE}
        void main(){vec3 r=normalize(v);float el=degrees(asin(clamp(r.y,-1.,1.))),u=fract(atan(r.x,-r.z)/6.2831853+turn);
          if(sea.z>0.)el+=sea.z*smoothstep(-.12,.34,dot(normalize(r.xz),sea.xy));
          float h=(el-lim.x)/(lim.y-lim.x);if(h>1.)discard;vec2 px=1./vec2(textureSize(map,0)),at=vec2(u,max(h,.002));vec4 c=textureLod(map,at,0.);if(c.a<.004)discard;
          if(c.a<.985){vec4 b=textureLod(map,at-vec2(0.,2.5*px.y),0.);if(b.a>c.a)c.rgb=b.rgb;}
          vec3 n0=textureLod(map,at+vec2(px.x,0.),0.).rgb,n1_=textureLod(map,at-vec2(px.x,0.),0.).rgb,n2_=textureLod(map,at+vec2(0.,px.y),0.).rgb,n3_=textureLod(map,at-vec2(0.,px.y),0.).rgb,lo_=min(min(n0,n1_),min(n2_,n3_)),hi_=max(max(n0,n1_),max(n2_,n3_))*1.06+.02;c.rgb=min(c.rgb,hi_);          // bod světlejší než všichni sousedé by se blýskal
          float mg=1.-smoothstep(.45,1.15,length(dFdx(r))/6.2831853/px.x),fine=0.;          // při přiblížení dalekohledem: doostření a drobná kresba skály a porostu, kterou už obrázek nemá
          if(mg>.01){vec3 a=(n0+n1_+n2_+n3_)*.25;c.rgb=clamp(c.rgb+(c.rgb-a)*1.1*mg*step(.985,c.a),min(lo_*.85,c.rgb),hi_);c.a=mix(c.a,smoothstep(.36,.64,c.a),mg);
            vec2 t=vec2(u,h)/px;t+=1.6*vec2(vnoise(t*.35),vnoise(t*.35+8.));float n1=abs(2.*vnoise(t*vec2(.75,.30))-1.),n2=abs(2.*vnoise(t*vec2(1.7,.75)+5.)-1.),n3=abs(2.*vnoise(t*vec2(3.6,1.9)+9.)-1.);
            fine=.75-(n1*.75+n2*.60+n3*.45);}
          vec3 k=undo(c.rgb),over=max(k-2.,0.);k=min(k,2.)+over/(1.+over*.45);          // sníh a skála na slunci: jas nejvýš asi 4, převod z obrázku by jinak bod zesílil až čtyřicetkrát
          // hřeben bez tmavé linky: barvu má ze svahu pod sebou
          ${d.time === 'dusk' || d.time === 'dawn' ? `{vec3 m=vec3(0.);float w=0.;for(int i=0;i<8;i++){float a=float(i)*.785+.3;vec4 t=textureLod(map,at+vec2(cos(a),sin(a)*.8-.25)*px*(i%2==0?20.:9.),0.);t.a*=step(.98,t.a);m+=undo(t.rgb)*t.a;w+=t.a;}
          if(w>.5){m/=w;float l=dot(m,vec3(.3,.6,.1)),q=dot(k,vec3(.3,.6,.1));k*=clamp(1.+${k === 'far' ? '1.4' : '.7'}*(q-l)/(l+.02),.45,1.8);}k*=${k === 'far' ? 'vec3(.74,.72,.77)' : 'vec3(.9)'};
          float back=smoothstep(.45,.97,dot(normalize(r.xz),normalize(vec2(${L.x.toFixed(4)},${L.z.toFixed(4)}))));          // proti slunci je hora tmavší než obloha za ní
          k*=mix(1.,${k === 'far' ? '.60' : '.72'},back);k=mix(k,vec3(dot(k,vec3(.3,.6,.1)))*vec3(1.16,.94,.92),.35*back);}` : ''}k*=1.+mg*${d.time === 'dusk' || d.time === 'dawn' ? '.30' : '.62'}*fine;${night ? 'k=mix(k,vec3(dot(k,vec3(.32,.55,.13))),.80);' : ''}float e0=degrees(asin(clamp(r.y,-1.,1.)));k*=tone;
          
          vec2 q=vec2(u*${k === 'far' ? '34.' : '22.'}-clock*${k === 'far' ? '.010' : '.022'},el*${k === 'far' ? '.42' : '.8'});k*=1.-(.12+.30*cover)*smoothstep(.45,.72,.66*vnoise(q)+.34*vnoise(q*2.7+4.));
          float fog_=${(d.valley ?? .4).toFixed(2)}*smoothstep(${k === 'far' ? '3.4' : '2.3'},-.2,e0)*(.30+.9*vnoise(vec2(u*${k === 'far' ? '16.' : '24.'}-clock*.008,e0*.9+clock*.006)));k=mix(k,hazeAt(normalize(vec3(r.x,max(r.y,.03),r.z))),min(fog_,.85));
          gl_FragColor=vec4(k,c.a);}` }));
    const o = new T.Mesh(g, m); o.renderOrder = -9 + i; o.frustumCulled = false; scene.add(o);
  }
  const sun = new T.DirectionalLight(new T.Color(...d.sky.light), 1);
  const sx = clamp(cx * .6, -16, 16), sz = clamp(cz * .62, -30, 6); sun.position.copy(L).multiplyScalar(110).add(V(sx, 0, sz)); sun.target.position.set(sx, 0, sz); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -SPAN / 2, right: SPAN / 2, top: 34, bottom: -34, near: 1, far: DEEP + 1 });
  const crisp = lean ? 2048 : lite || most < 16384 ? 4096 : 8192; sun.shadow.mapSize.set(crisp, crisp / 2); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;
  /* za šera a v noci svítí na okolí i oheň: skutečné bodové světlo, které poblikává; rostliny si ho počítají samy */
  const ember = { night: 16, dusk: 46, dawn: 26 }[d.time] ?? 0, blaze = { at: { value: [V(0, -99, 0), V(0, -99, 0)] }, warm: { value: V(0, 0, 0) } }, lamps = [];
  if (ember) d.fires.slice(0, 2).forEach(([x, z], i) => { const y = height(x, z) + .95, l = new T.PointLight(new T.Color(1, .40, .11), ember, 34, 2); l.position.set(x, y, z); blaze.at.value[i].set(x, y, z); scene.add(l); lamps.push(l); });
  scene.add(sun, sun.target); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;

  /* úprava běžného materiálu: hodiny pro stín, vítr a prosvítání proti slunci */
  const thin = { value: .0006 };                                                   // polovina šířky obrazového bodu na metr vzdálenosti
  const gi = bounce({ renderer, keep, lite, rich, d, L, SKY, skyU, sun, base: height(cx, cz) });
  /* glow_ = odražené světlo z js/light.js: 'p' v každém bodě (stěny domů), 'v' ve vrcholech sítě (zem a kameny, levnější) */
  /* FILL = jak moc ve dne prosvětluje stíny okolí, které osada sama nemá: rozpálená země a skály do daleka a prach ve vzduchu. Bez toho byly stíny pod prudkým sluncem na Jihozápadě skoro černé (sky.fill v build_scenes.py). */
  const FILL = d.time === 'day' && d.sky.fill ? `iblIrradiance*=vec3(${d.sky.fill.map((v) => v.toFixed(2)).join()});` : '';
  function tune(m, { vertex = '', begin = '', pars = '', wind = '', color = '', through = 0, flat = false, normal = '', rough = '', uniforms = {}, end = '', shiny = false, glow_ = '', turn = '', place = '', out = '', fine = false, calm = false, lit = true }) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { clock, thin, cover, herd: U.herd, crop: U.crop, push: U.push }, glow_ ? gi.uniforms : {}, uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float clock;varying vec3 vW;\n${wind ? WIND + `uniform vec4 push[${PUSH}];` : ''}\n${glow_ === 'v' ? gi.READ + 'centroid varying vec4 vGi;' : ''}\n${vertex}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${begin}`).replace('#include <skinbase_vertex>', `${turn}\n#include <skinbase_vertex>`)
        .replace('#include <project_vertex>', `vec4 nlW=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          nlW=instanceMatrix*nlW;
          #endif
          nlW=modelMatrix*nlW;${wind}
          vW=nlW.xyz;${glow_ === 'v' ? `{vec3 n=objectNormal;
          #ifdef USE_INSTANCING
          n=mat3(instanceMatrix)*n;
          #endif
          vGi=giAt(vW,normalize(n));}` : ''}vec4 mvPosition=viewMatrix*nlW;gl_Position=projectionMatrix*mvPosition;${place}`)
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=nlW;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#define NL_CLOCK\n${fine ? '#define NL_FINE\n' : ''}#include <common>\nuniform float clock;uniform sampler2D herd;uniform vec4 crop;varying vec3 vW;\n${CLOUD}\n${ODD}\n${glow_ === 'p' ? gi.READ : glow_ ? 'centroid varying vec4 vGi;' : ''}\n${pars}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`);
      if (glow_) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n{vec4 g=${glow_ === 'v' ? 'vGi' : 'giAt(vW,inverseTransformDirection(geometryNormal,viewMatrix))'};const vec3 Y=vec3(.3,.6,.1);float a=dot(g.rgb,Y),b=dot(iblIrradiance,Y);vec3 k=mix(vec3(a),g.rgb,.72)*max(a,b*.80)/max(a,1e-5);iblIrradiance=mix(iblIrradiance,k,g.a);${calm ? `iblIrradiance=mix(vec3(dot(iblIrradiance,Y)),iblIrradiance,.18)*vec3(${d.time === 'dusk' || d.time === 'dawn' ? '1.70,1.36,1.24' : '1.52,1.43,1.30'});` : ''}}`);
      if (FILL && lit) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `${FILL}\n#include <lights_fragment_end>`);
      if (flat) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
      if (normal) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', normal);
      if (rough) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;${rough}`);
      if (through) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS>0
        {float into=max(dot(-geometryViewDir,directLight.direction),0.);
        reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*RECIPROCAL_PI*(${through.toFixed(2)}*(.35+.65*max(-dot(geometryNormal,directLight.direction),0.))+${(through * 1.9).toFixed(2)}*into*into*into)+diffuseColor.rgb*directionalLights[0].color*.016;}
        #endif`);
      /* Bílá blikající světýlka: slunce a měsíc se v mokrém břehu, kameni nebo v zrnu povrchu zrcadlily v jediném bodě stokrát jasněji než okolí a každé pohnutí obrazu je přehodilo jinam.
         Odlesk se proto měkce přibrzdí podle síly světla (u zvířat zůstane jiskra v oku) a odražená obloha se nepustí nad jas okolí. */
      if (!shiny) s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
        {vec3 q=reflectedLight.directSpecular;reflectedLight.directSpecular=q*(${GLINT}/(${GLINT}+max(q.r,max(q.g,q.b))));q=reflectedLight.indirectSpecular;reflectedLight.indirectSpecular=q*(${GLINT}*2./(${GLINT}*2.+max(q.r,max(q.g,q.b))));}`);
      /* pojistka jasu: odlesk na mokrém oku nebo kameni nesmí přetéct rozsah obrazu, jinak by na některých displejích svítil jako bílá tečka s černým středem */
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `${end}\nif(odd_(outgoingLight))outgoingLight=odd_(diffuseColor.rgb)?vec3(0.):diffuseColor.rgb*.5;outgoingLight=clamp(outgoingLight,vec3(0.),vec3(12.));\n#include <opaque_fragment>\n${out}`);
    };
    m.customProgramCacheKey = () => [vertex, begin, pars, wind, color, through, flat, normal, rough, end, shiny, glow_, turn, place, out, fine, calm, lit].join('|');
    return keep(m);
  }
  const add = (g, m, cast = true, take = true) => { const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = take; o.layers.enable(3); scene.add(o); return o; };          // vrstva 3 = co vidí js/light.js shora
  const GLINT = (max(...d.sky.light) * .10).toFixed(3);
  const std = (o) => new T.MeshStandardMaterial({ metalness: 0, roughness: .92, ...o });

  await step(0.78);
  // Oko i jeho zrcadlo stojí na stejné svislici. Koule kolem dlouhých
  // výsečí sahají až za oko, takže běžný test viditelnosti nestačí.
  const sectors = [], casters = [];
  function sector(mesh, angle, half, push = 0) {
    sectors.push({ mesh, angle, half: half + .005, push });
  }
  function select(azimuth, tilt, tangent, aspect) {
    const z = cos(tilt) - abs(sin(tilt)) * tangent;
    const half = z <= 0 ? PI : atan2(tangent * aspect, z);
    for (const s of sectors) {
      const delta = abs(((azimuth - s.angle) % TAU + 3 * PI) % TAU - PI);
      let edge = half + s.half;
      if (s.push && delta > edge) {
        // Každé zvíře může pohnout jen trávou v dosahu jeho tlap.
        for (const p of U.push.value) if (p.z > 0) {
          const r = hypot(p.x, p.y) - p.z;
          edge += r <= s.push ? PI : Math.asin(s.push / r);
        }
      }
      s.mesh.visible = delta <= edge;
    }
  }
  let land_ = null;
  const sea_ = W ? waves({ renderer, keep, lite, rich, full, river, seed: d.seed, sun: true, rough: W.rough ?? (sea ? 1 : river ? .22 : .35) }) : null;
  /* ---------- terén: kruhová síť, hustá u kamery, s výškovým mapováním (displacement) ---------- */
  {
    const A = lite ? 400 : 512, N = lite ? 230 : 290, q = (RIM / .45) ** (1 / N), P = [], Nn = [], K = [], I = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= A; i++) {
      const r = .45 * q ** j, a = i / A * TAU, x = r * sin(a), z = -r * cos(a), y = height(x, z), e = max(.05, r * .012);
      const n = V(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(), b = bank(x, z);
      P.push(x, y, z); Nn.push(n.x, n.y, n.z);
      K.push(1 - smooth(...(G.strand ?? [.6, 3.4]), b + .9 * wob(x * .7, z)), min(1, camp(x, z) * (G.worn ?? .95) + (r < 70 ? trod(x, z) : 0)), r < 90 ? dim(x, z) : 1);
      if (j < N && i < A) { const k = j * (A + 1) + i; I.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); }
    }
    /* Skvrny a odstíny krajiny se nemění a kamera stojí na místě: spočítají se jednou při načtení do dvou obrázků (vodorovně směr, svisle logaritmus vzdálenosti).
       Povrch země zabíral 80 % času celého snímku, protože se počítaly znovu pro každý bod. */
    const LOG = Math.log(RIM / .45).toFixed(6), field = (four) => {
      const o = keep(new T.WebGLRenderTarget(lite ? 2048 : 4096, 512, { depthBuffer: false, wrapS: T.RepeatWrapping })), q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `varying vec2 u;${NOISE}void main(){float a=(u.x-.5)*6.2831853,r=.45*exp(u.y*${LOG});vec2 p=vec2(sin(a),-cos(a))*r;gl_FragColor=vec4(${four});}` })), room = new T.Scene();
      q.frustumCulled = false; room.add(q); renderer.setRenderTarget(o); renderer.render(room, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)); renderer.setRenderTarget(null); q.geometry.dispose(); q.material.dispose(); return { value: o.texture };
    };
    const spots = { fA: field('fbm(p*.11),fbm(p*.021+7.),fbm(p*.052+1.),vnoise(p*.36+3.)'), fB: field('vnoise(p*vec2(.9,1.6)),smoothstep(.36,.50,fbm(p*.045+11.)+.16*(vnoise(p*.55)-.5)),smoothstep(.50,.66,fbm(p*.07+31.)+.2*(vnoise(p*.7+4.)-.5)),vnoise(p*.35)') };
    const mead = d.grass?.n ?? 1, pack = `
    uniform sampler2D tA,tB,tC,nA,nB,nC,fA,fB;uniform vec3 ga,gb,gc,g1,g2,f1,f2;varying vec3 vK;${NOISE}${MANY}${G.a === 'snow' ? DRIFT : ''}
    vec3 many2(sampler2D s,vec2 u,vec2 x,vec2 y){if(mK<=0.)return textureGrad(s,u+mA,x,y).rgb;if(mK>=1.)return textureGrad(s,u+mB,x,y).rgb;return mix(textureGrad(s,u+mA,x,y).rgb,textureGrad(s,u+mB,x,y).rgb,mK);}`;
    /* síť světla na dně: skutečně zlomené paprsky z tvaru vlnek */
    const net = W ? `if(dw>0.){vec2 q=p-vec2(${(L.x / max(.25, L.y)).toFixed(3)},${(L.z / max(.25, L.y)).toFixed(3)})*dw*.7-vec2(${river ? 'clock*.42,0.' : '0.'});net_=(min(texture2D(net,mat2(.905,.426,-.426,.905)*q/3.).r,texture2D(net,mat2(.54,-.84,.84,.54)*q/2.37+.31).r)-.62)*smoothstep(0.,.12,dw)*exp(-dw*.75);}` : '', shine = `max(1.+${night ? '.35' : '1.15'}*net_,.45)`;
    const soil = {
      glow_: 'v',
      vertex: `attribute vec3 kind;varying vec3 vK;uniform sampler2D nA,nB,nC;${NOISE}${MANY}`,
      begin: `vK=kind;float near=1.-smoothstep(7.,16.,length(position.xz));
        if(near>0.){many(position.xz);float dA=manyLod(nA,position.xz/2.3).b*.055,dB=manyLod(nB,position.xz/2.6).b*.03,dC=textureLod(nC,position.xz/1.7,1.).b*.085;
        transformed+=normal*near*(mix(mix(dA,dB,kind.y),dC,kind.x)-.03);}`,
      pars: pack + SKY + `uniform vec4 feet[${FEET}];${W ? 'uniform sampler2D net;' : ''}vec3 wA;const mat2 FAR=mat2(.8,.6,-.6,.8)*.37;`,
      uniforms: { ...Object.fromEntries(['a', 'b', 'c'].flatMap((k) => [['t' + k.toUpperCase(), { value: tex[G[k]] }], ['n' + k.toUpperCase(), { value: tex[G[k] + '-n'] }], ['g' + k, { value: new T.Vector3(...(G['t' + k] ?? [1, 1, 1])) }]])), ...Object.fromEntries(['g1', 'g2', 'f1', 'f2'].map((k) => [k, { value: new T.Vector3(...G[k]) }])), ...skyU, ...spots, feet: U.feet, ...(W ? { net: sea_.net } : {}) },
      color: `
        vec2 p=vW.xz;float dw=max(-vW.y,0.),net_=0.;
        #ifndef NL_FINE
        ${net}
        #endif
        vec2 at_=vec2(atan(p.x,-p.y)/6.2831853+.5,log(max(length(p),.45)/.45)/${LOG});vec4 sA=texture2D(fA,at_),sB=texture2D(fB,at_);
        float dist=length(vW-cameraPosition),big=sA.x,low=sA.y;vec2 px_=dFdx(p),py_=dFdy(p);
        float kC=clamp(vK.x+(big-.5)*.5*step(.02,vK.x)*step(vK.x,.98),0.,1.),kB=clamp(vK.y+(big-.5)*1.1*smoothstep(0.,.2,vK.y),0.,1.);
        wA=vec3((1.-kB)*(1.-kC),kB*(1.-kC),kC);many(p);vec3 hA=vec3(.5,.5,0.),hB=hA,hC=hA;          // čte se jen povrch, který je v tom místě vidět
        if(wA.x>=.02)hA=many2(nA,p/2.3,px_/2.3,py_/2.3);if(wA.y>=.02)hB=many2(nB,p/2.6,px_/2.6,py_/2.6);if(wA.z>=.02)hC=textureGrad(nC,p/1.7,px_/1.7,py_/1.7).rgb;
        wA=wA*1.6+vec3(hA.b,hB.b,hC.b)*.55;
        float top=max(wA.x,max(wA.y,wA.z));wA=max(wA-top+.36,0.);wA/=wA.x+wA.y+wA.z;
        vec3 a=vec3(0.),b=a,c=a;vec2 pf=FAR*p,xf=FAR*px_,yf=FAR*py_;
        if(wA.y>0.)b=mix(many2(tB,p/2.6,px_/2.6,py_/2.6),textureGrad(tB,pf,xf,yf).rgb,.35)*gb;if(wA.z>0.)c=mix(textureGrad(tC,p/1.7,px_/1.7,py_/1.7).rgb,textureGrad(tC,pf,xf,yf).rgb,.25)*gc;
        if(wA.x>0.){a=mix(many2(tA,p/2.3,px_/2.3,py_/2.3),textureGrad(tA,pf,xf,yf).rgb,.45)*ga*mix(g1,g2,low)*${G.a === 'snow' ? '(.90+.20*big)' : '(.72+.56*big)'};
        {float t1=sB.x,t2=sA.w,t3=sA.z;a=mix(a,mix(f1,f2,clamp(big*.5+t3*.6,0.,1.))*${G.a === 'snow' ? '(.70+.20*t1+.18*t2)*(.88+.18*t3)' : '(.40+.40*t1+.36*t2)*(.72+.42*t3)'},smoothstep(22.,75.,dist));}
        ${mead > .3 ? `{float on=smoothstep(9.,26.,dist);
          if(on>.01){vec3 e=normalize(vW-cameraPosition);float px=length(dFdx(e)),az=atan(e.x,-e.z),s=(vW.y+cameraPosition.y*log(dist))/${(.52 * (d.grass?.h ?? 1)).toFixed(3)};
            float s0=s;s+=2.6*vnoise(vec2(az*83.,s0*.11+3.))+1.7*vnoise(vec2(az*260.,s0*.17));if(px<.0024)s+=1.5*vnoise(vec2(az*760.+7.,s0*.21))*(1.-smoothstep(.0011,.0024,px));if(px<.0008)s+=.8*vnoise(vec2(az*2100.,s0*.3))*(1.-smoothstep(.0004,.0008,px));
            float w=min(length(vec2(dFdx(s),dFdy(s))),1.),v=fract(s),k=v*(1.-smoothstep(1.-w,1.,v)),n=vnoise(vec2(az*420.+floor(s)*17.3,floor(s)*3.1)),pt=sB.w;k=mix(k,.25+.5*n,.35*pt+.35*smoothstep(35.,110.,dist));
            a*=mix(vec3(1.),mix(vec3(.50,.54,.44),mix(vec3(1.10,1.22,.72),vec3(1.62,1.42,1.06),n),k),on*(1.-smoothstep(.55,1.,w))*${min(1, mead * 1.05).toFixed(2)});
            a*=mix(vec3(1.),mix(vec3(.60,.72,.52),vec3(1.),sB.y),on)*mix(vec3(1.),mix(vec3(1.),vec3(1.42,1.20,.86),sB.z),on);}}` : ''}}          // vlhčí a tmavší místa, suchá tráva          // louka v dálce: řady stébel, bližší zakrývá vzdálenější (kamera se nehýbe, stačí úhel a vzdálenost)
        vec3 col=a*wA.x+b*wA.y+c*wA.z;
        float wet=1.-smoothstep(.02,.3,vW.y+(big-.5)*.2);col*=mix(1.,.42,wet);
        for(int i=0;i<${FEET};i++)if(feet[i].z!=0.||feet[i].w!=0.){vec2 e=p-feet[i].xy,f=feet[i].zw;float a=dot(e,f),b=dot(e,vec2(-f.y,f.x));col*=1.-.5*exp(-(a*a*2.2+b*b*9.));}col*=vK.z*${shine};
        col*=mix(1.,.62+.38*(hA.b*wA.x+hB.b*wA.y+hC.b*wA.z)*1.6,${G.a === 'snow' ? '.25' : '.7'});
        ${night ? 'col=mix(col,vec3(dot(col,vec3(.32,.55,.13)))*vec3(.90,.98,1.06),.5);' : ''}diffuseColor.rgb=col;`,
      rough: `roughnessFactor=mix(mix(.96,.52,1.-smoothstep(.0,.22,vW.y)),.96,smoothstep(12.,45.,dist));`,
      normal: `
        vec2 nn=(hA.xy*wA.x+hB.xy*wA.y+hC.xy*wA.z)*2.-1.;nn*=${G.a === 'snow' ? '.8' : '1.25'}*(1.-smoothstep(18.,60.,dist));
        ${G.a === 'snow' ? 'nn+=drift(vW.xz)*(1.-smoothstep(30.,110.,dist));' : ''}
        vec3 wn=inverseTransformDirection(normal,viewMatrix);normal=normalize((viewMatrix*vec4(normalize(wn+vec3(nn.x,0.,-nn.y)),0.)).xyz);`,
      end: `if(dist>110.){vec3 e=normalize(vW-cameraPosition);e.y=.012+.02*vnoise(vec2(atan(e.x,e.z)*40.,1.));outgoingLight=mix(outgoingLight,hazeAt(e),smoothstep(90.,420.,dist)*.4);}`,
    }, exact = () => tune(std({ roughness: .95 }), soil);
    const g = geo({ position: [P, 3], normal: [Nn, 3], kind: [K, 3], uv: [P.flatMap((_, i) => i % 3 ? [] : [(i / 3 % (A + 1)) / A, 0]), 2] }, I); g.computeBoundingSphere();
    const cut = Array.from({ length: 8 }, () => []); for (let j = 0; j < N; j++) for (let i = 0; i < A; i++) { const k = (j * A + i) * 6; cut[floor(i / A * 8)].push(I[k], I[k + 1], I[k + 2], I[k + 3], I[k + 4], I[k + 5]); }
    if (lite && rich) {
      let low = 90, high = -90; for (let i = 0; i < P.length; i += 3) { const e = atan2(P[i + 1] - eye, hypot(P[i], P[i + 2])) * 180 / PI; low = min(low, e); high = max(high, e); }
      land_ = ground({ fine: exact(), size: max(canvas.clientWidth, canvas.clientHeight, 1) * min(devicePixelRatio, 3), renderer, scene, keep, sun, lamps, ember, low: low - .8, high: high + .8, most, expo: d.sky.exposure, eye, FEET, CLOUD, herd: HERD(12),
        dress: ({ vertex, pars, uniforms, place, out }) => tune(std({ roughness: .95 }), { ...soil, vertex: soil.vertex + vertex, pars: soil.pars + pars, uniforms: { ...soil.uniforms, ...uniforms }, place, out, fine: true }),
        moving: { vertex: 'attribute vec3 kind;varying vec3 vK;uniform sampler2D nA,nB,nC;' + NOISE + MANY, begin: soil.begin, pars: W ? 'uniform sampler2D net;' : '', color: W ? `if(vW.y<0.){vec2 p=vW.xz;float dw=-vW.y,net_=0.;${net}c*=${shine};}` : '' },
        uniforms: { ...Object.fromEntries(['nA', 'nB', 'nC'].map((k) => [k, soil.uniforms[k]])), clock, cover, shadeM: { value: sun.shadow.matrix }, herd: U.herd, crop: U.crop, feet: U.feet, ...(W ? { net: sea_.net } : {}) } });
    }
    const m = land_?.live ?? exact();
    cut.forEach((ix, q) => { const h = new T.BufferGeometry(); for (const n in g.attributes) h.setAttribute(n, g.attributes[n]); h.setIndex(ix); const a = (q + .5) / 8 * TAU; h.boundingSphere = new T.Sphere(V(sin(a) * RIM * .53, 0, -cos(a) * RIM * .53), RIM * .56); const o = add(h, m, false); o.renderOrder = 1; land_?.take(o);
      // Nejbližší prstenec je 45 cm od oka, povrch se posune nejvýš o 5,5 cm.
      sector(o, a, PI / 8 + .14); });          // až po ostatním: co je za trávou a domy, se nepočítá
  }

  // kamera se nehýbe, stačí tedy kreslit výseče, které jsou v záběru
  const PIES = 12, pie = (x, z) => floor(((atan2(x, -z) / TAU + 1.5) % 1) * PIES) % PIES;
  const slices = (list) => { const s = Array.from({ length: PIES }, () => []); for (const v of list) s[pie(v[0], v[1])].push(v); return s.filter((v) => v.length); };
  function register(o, list, radius, push = 0) {
    const [x0, z0] = list[0], a = ((pie(x0,z0) + .5) / PIES - .5) * TAU;
    let margin = 0;
    for (const v of list) {
      const r = hypot(v[0], v[1]), size = radius(v);
      if (r <= size) return; // část rostliny může dosáhnout až ke kameře
      margin = max(margin, size / r);
    }
    sector(o, a, PI / PIES + Math.asin(margin), push);
  }
  const fence = (o, extra) => { o.computeBoundingSphere(); o.boundingSphere.radius += extra; };
  const M = new T.Matrix4(), qt = new T.Quaternion(), UP = V(0, 1, 0);
  await step(0.82);
  /* ---------- stromy a keře: skenované rostliny předem vykreslené sledováním paprsků ----------
     Opar před vzdáleným stromem má barvu oblohy stranou od slunce a proti slunci slábne: strom je tam sám tmavý a silný opar by z něj udělal světlou skvrnu.
     Vlevo barva v okolním světle, vpravo kolik světla dostane každý list, když slunce svítí zezadu, zprava a zleva. */
  const E = d.sky, skyAmb = V(...E.amb).add(V(...(E.air ?? [0, 0, 0]))).multiplyScalar(1.25).add(V(...E.light).multiplyScalar(max(.1, L.y) * .045)), sunFace = atan2(L.x, -L.z);
  const cardGeo = (() => { const P = [], U = [], I = [], n = 8; for (let j = 0; j <= n; j++) for (let i = 0; i <= 1; i++) { P.push(i - .5, j / n, 0); U.push(i, j / n); if (j < n && i < 1) { const e = j * 2; I.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); } } return geo({ position: [P, 3], normal: [P.map((_, i) => i % 3 === 2 ? 1 : 0), 3], uv: [U, 2] }, I); })();
  const plantGeos = [];
  function plant(kind, all, { tint = [1, 1, 1], cast = true, sway = 1, dye } = {}) {
    if (!all.length) return; const [x0, x1, y0, y1, flex] = book[kind], map = tex['p-' + kind], w = x1 - x0, h = y1 - y0;
    for (const [x, z, s] of all) if (hypot(x, z) < 136 && h * s > .8) blocks.push([x, z, h * s > 5 ? .25 + h * s * .022 : w * s * .36]);
    for (const [x, z, s] of all) if (hypot(x, z) < 96 && h * s > 1.3) leafy.push([x, z, w * s * (h * s < 10 ? .42 : .24)]);
    const crown = /^(oak|maple|cotton|aspen)/.test(kind) ? kind === 'aspen' ? .45 : 1 : 0;   // koruna každého listnáče má jiný obrys a jiné průhledy na oblohu
    const m = keep(new T.ShaderMaterial({ side: T.DoubleSide, alphaToCoverage: true, uniforms: { clock, map: { value: map }, sunC: { value: V(...E.light).multiplyScalar(1 / PI) }, sunD: { value: L }, amb: { value: skyAmb }, tint: { value: V(...tint) }, bend: { value: flex * sway }, tall: { value: h }, cover, fireAt: blaze.at, fireC: blaze.warm, ...skyU },
      vertexShader: `attribute vec4 look,dye;varying vec4 dy;varying vec2 q;varying vec3 w3,p;varying float ph,gu;varying vec2 tn;varying vec4 hz;uniform vec3 sunD;uniform float clock,bend,tall;${WIND}${SKY}
        void main(){q=uv;dy=dye;ph=look.y;tn=look.zw;vec4 w=instanceMatrix*vec4(position,1.);float s=length(instanceMatrix[1].xyz)/tall,g=gust(w.xz),t=uv.y*uv.y;
          gu=g;w.xz+=vec2(.9,.35)*bend*s*t*(g*.62+.3*g*sin(clock*1.35+ph)+.12*g*sin(clock*2.9+ph*2.+uv.y*3.));p=w.xyz;
          vec3 o=instanceMatrix[3].xyz;vec2 e=normalize(o.xz),r=vec2(-e.y,e.x);float a=atan(dot(sunD.xz,r),-dot(sunD.xz,e))*look.x/2.0943951;
          w3=vec3(max(0.,1.-abs(a)),clamp(a>0.?1.-abs(a-1.):-a-1.,0.,1.),clamp(a<0.?1.-abs(a+1.):a-1.,0.,1.));float far=length(o-cameraPosition);hz=vec4(0.);if(far>60.){vec3 h=normalize(o-cameraPosition);h.y=.03;vec3 c=hazeAt(h),k=.5*(hazeAt(normalize(vec3(sunD.z,.03,-sunD.x)))+hazeAt(normalize(vec3(-sunD.z,.03,sunD.x))));c*=min(1.,1.25*dot(k,vec3(.3,.6,.1))/max(dot(c,vec3(.3,.6,.1)),.0001));hz=vec4(c,smoothstep(60.,420.,far)*.36*(1.-.72*smoothstep(.1,.85,dot(e,normalize(sunD.xz)))));}gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec4 dy;varying vec2 q;varying vec3 w3,p;varying float ph,gu;varying vec2 tn;varying vec4 hz;uniform sampler2D map;uniform vec3 sunC,amb,tint,fireAt[2],fireC;uniform float clock,bend;${CLOUD}
        void main(){vec2 u=q;float fl=min(1.,bend*3.),k=.0016*fl*(.35+1.1*gu)*smoothstep(.12,.4,q.y),br=.0052*fl*gu*smoothstep(.10,.55,q.y)*smoothstep(.0,.32,abs(q.x-.5));
          u+=br*vec2(sin(clock*1.9+q.y*13.+ph)+.6*sin(clock*3.1+q.x*17.+ph*3.),.8*cos(clock*1.6+q.x*15.+ph*2.));u+=k*vec2(sin(clock*3.7+q.y*47.+ph*9.+3.*sin(q.x*19.)),cos(clock*4.3+q.x*53.+ph*5.));
          ${crown ? `float up=smoothstep(.20,.46,q.y)*${crown.toFixed(2)};u+=up*vec2(.040*sin(q.y*6.5+ph*3.)+.014*sin(q.y*15.+q.x*5.+ph*5.),.034*sin(q.x*7.5+ph*4.)+.013*sin(q.x*16.-q.y*6.+ph*7.));` : ''}u=clamp(u,.002,.998);
          vec4 c=texture2D(map,vec2(u.x*.5,u.y),-.6);${crown ? 'float hole=sin(q.x*21.+ph*5.+2.2*sin(q.y*11.+ph))*sin(q.y*19.+ph*3.+2.2*sin(q.x*13.+ph*2.));vec4 mid=textureLod(map,vec2(u.x*.5,u.y),4.);c.a*=1.-up*smoothstep(.50,.66,.42*hole+1.5*(1.-dot(c.rgb,vec3(.3,.6,.1))/max(dot(mid.rgb,vec3(.3,.6,.1)),.01)));' : ''}if(c.a<.3)discard;vec3 l=texture2D(map,vec2(.5+u.x*.5,u.y),-.6).rgb;l*=l*4.;vec3 b=pow(c.rgb,vec3(2.2));if(dy.a>.01)b=mix(b,dy.rgb*dot(b,vec3(.3,.6,.1)),dy.a*smoothstep(-.01,.13,(b.g-max(b.r,b.b))/max(b.g,.001)));${/^rooi/.test(kind) ? 'b*=mix(vec3(1.),vec3(.62,.50,.40)*dot(tint,vec3(.3,.6,.1))/tint,smoothstep(.50,.74,b.b/max(b.g,.001))*smoothstep(.46,.26,u.y));' : ''}b*=tint*vec3(tn.x*(.86+.34*tn.y),tn.x*(.97+.06*tn.y),tn.x*(1.04-.14*tn.y));${night ? 'vec3 warm_=b;b=mix(b,vec3(dot(b,vec3(.32,.55,.13)))*vec3(.70,.80,.90),.78);' : 'vec3 warm_=b;'}
          vec3 o=b*(amb+sunC*cloudLit(p.xz)*(dot(l,w3)${crown ? '+.55*l.x*w3.x*vec3(1.05,1.15,.45)' : ''}));${ember ? 'for(int i=0;i<2;i++){vec3 e=fireAt[i]-p;float d2=dot(e,e);o+=warm_*fireC*(.35+.65*l.x)*smoothstep(1100.,250.,d2)/(d2+2.);}' : ''}o=mix(o,hz.rgb,hz.a);
          gl_FragColor=vec4(o,smoothstep(.3,.62,c.a));}` }));
    for (const list of slices(all)) {
      const g = cardGeo.clone(), look = new Float32Array(list.length * 4), dyes = new Float32Array(list.length * 4), o = new T.InstancedMesh(g, m, list.length); plantGeos.push(g);
      list.sort((a, b) => hypot(a[0], a[1]) - hypot(b[0], b[1])).forEach(([x, z, s, y = 0], i) => { const f = rand() < .5 ? -1 : 1, a = atan2(-x, -z), c = V((x0 + x1) / 2 * f * s, 0, 0).applyAxisAngle(UP, a); o.setMatrixAt(i, M.compose(V(x + c.x, height(x, z) + y0 * s + y, z + c.z), qt.setFromAxisAngle(UP, a), V(w * s * f, h * s, 1))); look.set([f, rand() * 6.28, R(.82, 1.14), rand()], i * 4); if (dye && rand() < dye.part * (d.fall ?? 1)) { const c = dye.c[floor(rand() * dye.c.length)], k = R(.85, 1.15); dyes.set([c[0] * k, c[1] * k * R(.85, 1.15), c[2], R(.72, 1)], i * 4); } });
      g.setAttribute('look', new T.InstancedBufferAttribute(look, 4)); g.setAttribute('dye', new T.InstancedBufferAttribute(dyes, 4)); fence(o, 1); scene.add(o);
      register(o, list, v => (max(abs(x0), abs(x1)) + 1.8 * abs(flex * sway)) * v[2]);
    }
    const near = cast ? all.filter(([x, z]) => hypot(x - sx, z - sz) < 62) : []; if (!near.length) return;
    const sm = keep(new T.MeshBasicMaterial({ map, alphaTest: .45, side: T.DoubleSide, colorWrite: false, depthWrite: false })), sg = cardGeo.clone(), uv = sg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * .5);
    const o = new T.InstancedMesh(sg, sm, near.length); near.forEach(([x, z, s, y = 0], i) => o.setMatrixAt(i, M.compose(V(x, height(x, z) + y0 * s + y, z), qt.setFromAxisAngle(UP, PI - sunFace), V(w * s, h * s, 1)))); o.castShadow = true; o.frustumCulled = false; scene.add(o); casters.push(o);
  }
  /* rozmístění podle pravidel: vzdálenost, výška nad vodou, volný výhled na osadu */
  const seat = atan2(cx, -cz), seatR = hypot(cx, cz), front = d.yaw ?? 0;
  const patch = (x, z) => .5 + .5 * sin(x * .11 + 2.1 * sin(z * .083 + s1)) * cos(z * .127 + 1.8 * sin(x * .071 + s2));
  for (const s of d.plants) {
    const l = []; if (s.at) for (const [x, z, k = 1] of s.at) l.push([x, z, k * R(.95, 1.05)]);
    if (s.field) { const [x, z, w, h, t = 0, gap = 1.1] = s.field, c = cos(t), n = sin(t); for (let a = -w / 2; a <= w / 2; a += gap) for (let b = -h / 2; b <= h / 2; b += gap) { const u = a + R(-.18, .18), v = b + R(-.18, .18), X = x + u * c + v * n, Z = z - u * n + v * c; if (hypot(X, Z) > 2.2) l.push([X, Z, R(.82, 1.12)]); } }
    if (s.n) { const [r0, r1] = s.r, [b0, b1] = s.b ?? [2, 999], [s0, s1] = s.s ?? [.8, 1.2], open = s.open ?? .34, gap = s.gap ?? 0, n = floor(s.n * (lite && r0 >= 50 ? .7 : 1) * (s.drift ? d.bloom ?? 1 : 1));
      for (let i = 0; i < n * 14 && l.length < n; i++) { const r = sqrt(mix(r0 * r0, r1 * r1, rand() ** (s.even ?? 1.25))), a = s.arc ? R(...s.arc) : R(0, TAU), x = r * sin(a), z = -r * cos(a), b = bank(x, z), da = abs(((a - seat + 3 * PI) % TAU) - PI); if (b < b0 || b > b1 || r < 78 && book[s.p][3] * s1 > 5 && cos(a - sunFace) > .93 || r < seatR + d.radius * .9 && da < open || shades(x, z, r, book[s.p][3] * s1) || camp(x, z) > (s.camp ?? .25) || !clear(x, z, s.room ?? 1.5)) continue; if (s.clump && patch(x, z) < .18 + rand() * .62) continue; if (s.drift && patch(x * 2.6 + s.drift * 37, z * 2.6 - s.drift * 23) < .52 + rand() * .3) continue; if (book[s.p][3] * s1 > 6 && r > 40 && min(da, abs(((a - front + 3 * PI) % TAU) - PI)) < .46 && rand() < (s.veil ?? d.veil ?? .72)) continue; if (gap && l.some((q) => hypot(q[0] - x, q[1] - z) < gap)) continue; l.push([x, z, R(s0, s1)]); } }
    plant(s.p, l, { ...s, dye: d.dyes?.[s.p] });
  }

  /* ---------- tráva: trsy s průhledností (alpha masking) a skutečná stébla u kamery ---------- */
  const bend = (k) => `{float g=gust(nlW.xz),s=${k};nlW.x+=s*(.10+.34*g+.09*sin(clock*3.1+nlW.x*2.3+nlW.z*1.7));nlW.z+=s*(.05+.13*g+.07*sin(clock*2.6+nlW.x*3.1));nlW.y-=s*g*.10;for(int i=0;i<${PUSH};i++){vec2 e=nlW.xz-push[i].xy;float l=length(e),f=1.-smoothstep(.25,1.,l/max(push[i].z,.01));if(f>0.&&push[i].z>0.){nlW.xz+=e/max(l,.05)*f*s*.9;nlW.y-=f*s*1.5*push[i].w;}}}`;
  function field(g, m, all) {
    const p = g.attributes.position;
    let spread = 0, top = 0;
    for (let i = 0; i < p.count; i++) {
      spread = max(spread, hypot(p.getX(i), p.getZ(i)));
      top = max(top, abs(p.getY(i)));
    }
    // Několik nejbližších trsů nesmí držet v záběru celou louku.
    const near = [], far = [];
    for (const v of all) (v[0] ** 2 + v[1] ** 2 < 10 ? near : far).push(v);
    return [...slices(near), ...slices(far)].map((list) => {
      const o = new T.InstancedMesh(g, m, list.length), col = new T.Color();
      list.forEach(([x, z, w, h, t, c, dy = 0], i) => { o.setMatrixAt(i, M.compose(V(x, height(x, z) + dy, z), qt.setFromAxisAngle(UP, t), V(w, h, w))); o.setColorAt(i, col.setRGB(...c)); });
      const bend = top * top * .52;
      let tallest = 0;
      for (const v of list) tallest = max(tallest, v[3]);
      register(o, list, v => {
        return spread * v[2] + .10 + bend * v[3]; // šířka žilky a krajní poryv větru
      }, .9 * bend * tallest);
      o.receiveShadow = true; fence(o, .6); scene.add(o); return o;
    });
  }
  /* Trs jsou jednotlivá stébla z trojúhelníků, žádný obrázek: každé má vlastní výšku, ohyb, šířku, odstín a dvě strany lomené podél žilky, proto jsou od sebe vidět.
     Osa stébla je v position, směr a poloviční šířka v rib. V dálce se stéblo rozšíří tak, aby nikdy nebylo užší než obrazový bod: neblikají a zůstanou ostrá. */
  function tuft(count, seg, spread, thick, { heads = 0, least = 1, seed = 1, stiff = 1 } = {}) {
    const rnd = random(seed * 977 + 13), Q = (a, b) => a + (b - a) * rnd(), P = [], N = [], C = [], B = [], I = [];
    const put = (p, side, n, c, hw, w) => { P.push(...p); N.push(...n); C.push(...c); B.push(side[0], side[1], hw, w); return P.length / 3 - 1; };
    const blade = (bx, bz, a, h, bow, droop, wide, tint, warm, stem, old) => {          // old = loňské suché stéblo mezi zelenými
      const dx = cos(a), dz = sin(a), f = a + PI / 2 + Q(-.9, .9), side = [cos(f), sin(f)], face = [-side[1], side[0]], path = (t) => [bx + dx * bow * t * t, h * (t - droop * t ** 3), bz + dz * bow * t * t]; let was = null;
      for (let k = 0; k <= seg; k++) {
        const t = k / seg, w = stem ? .55 : min(1, .62 + 1.6 * t) * (1 - t ** 2.4), g = (.12 + .88 * smooth(0, .62, t) + .20 * t) * tint, wm = warm + .10 * t * t, c = old ? [g * 1.42, g * 1.06, g * 1.30] : [g * (1 + wm), g, g * (1 - wm * 1.3)], p = path(t), n = (s) => V(face[0] * .45 + side[0] * s * .62, .78, face[1] * .45 + side[1] * s * .62).normalize().toArray();
        if (k === seg && !stem) { const e = put(p, side, n(0), c, 0, 0); I.push(was[0], was[1], e); break; }
        const e = [put(p, side, n(-1), c.map((v) => v * .74), -wide * w, -w * least), put(p, side, n(1), c.map((v) => v * 1.16), wide * w, w * least)]; if (was) I.push(was[0], was[1], e[0], was[1], e[1], e[0]); was = e;
      }
      return path;
    };
    for (let k = 0; k < count; k++) { const q = Q(0, TAU), rr = spread * Math.sqrt(rnd()), h = Q(.42, 1) * (1 - .28 * rr / spread); blade(rr * cos(q), rr * sin(q), q + Q(-1, 1), h, h * (rnd() < .10 ? Q(.30, .55) : Q(.03, .24)) / stiff, rnd() < .2 ? Q(.12, .34) : Q(0, .06), thick * Q(.7, 1.3), Q(.52, 1.30), Q(-.13, .17), false, rnd() < .15); }
    /* klásky na delších stéblech */
    for (let k = 0; k < heads; k++) {
      const q = Q(0, TAU), rr = spread * .7 * Math.sqrt(rnd()), h = Q(1.05, 1.38), w = [1.16, .98, .70], path = blade(rr * cos(q), rr * sin(q), q + Q(-1, 1), h, Q(.10, .30), Q(.02, .10), thick * .42, Q(.9, 1.1), .08, true);
      for (let e = 0; e < 7; e++) { const t = .74 + .26 * e / 6.5, [x, y, z] = path(t), f = e * 2.4, d = [cos(f), sin(f)], l = .055 * (1.15 - .5 * e / 7), g = Q(.75, 1.12), c = w.map((v) => v * g), n = [d[0] * .4, .8, d[1] * .4]; const a = put([x, y, z], d, n, c, 0, 0), b = put([x + d[0] * .006, y + l * .55, z + d[1] * .006], d, n, c, thick * .95, least * .55), g2 = put([x, y + l * .55, z], d, n, c.map((v) => v * .8), -thick * .2, 0), u = put([x + d[0] * .010, y + l * 1.25, z + d[1] * .010], d, n, c, 0, 0); I.push(a, b, g2, g2, b, u); }
    }
    return geo({ position: [P, 3], normal: [N, 3], color: [C, 3], rib: [B, 4] }, I);
  }
  const grassMat = tune(std({ side: T.DoubleSide, vertexColors: true, roughness: .62 }), { flat: true, through: .46, uniforms: {}, vertex: 'attribute vec4 rib;uniform float thin;', color: night ? 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.42);' : '',
    begin: `float top=position.y,Sx=length(instanceMatrix[0].xyz),Sy=length(instanceMatrix[1].xyz),far_=length(instanceMatrix[3].xyz-cameraPosition),phase=dot(rib.xy,vec2(37.7,91.3));{float hw=abs(rib.z),need=min(abs(rib.w)*thin*far_,.09);transformed.xz+=rib.xy*sign(rib.z)*max(hw,need)/Sx;}`,
    wind: bend('top*top*Sy*.52') + 'nlW.xz+=vec2(sin(clock*5.3+phase),cos(clock*4.4+phase*1.7))*top*top*Sy*.018;' });
  {
    const Y = d.grass ?? {}, sets = Array.from({ length: 9 }, () => []), n = (lite ? 19000 : 52000) * (Y.n ?? 1), wet0 = Y.wet ?? .6, dry = Y.dry ?? [1.34, 1.24, 1.0], lush = Y.lush ?? [.70, 1.09, .66], hh = Y.h ?? 1, near1 = lite ? 8 : 12.5, near2 = lite ? 28 : 40;
    const base = [.335, .262, .098], spring = [.102, .165, .036], tone = (g, green, jit) => dry.map((v, q) => g * mix(base[q] * v / [1.34, 1.24, 1][q], spring[q] * lush[q] / [.70, 1.09, .66][q], clamp(green + jit, 0, 1)));
    const put = (x, z, r, w, h, g, green) => sets[(r < near1 ? 0 : r < near2 ? 3 : 6) + floor(rand() * 3)].push([x, z, w, h, R(0, TAU), tone(g, green, R(-.16, .16)), -.02]);
    for (let i = 0; i < n; i++) {
      const r = .9 + (lite ? 104 : 134) * rand() ** 1.9, a = R(0, TAU), x = r * sin(a), z = -r * cos(a), b = bank(x, z), k = camp(x, z) ** 1.9, pat = .5 + .5 * sin(x * .31 + 2 * sin(z * .21)) * cos(z * .27 + x * .1);
      if (b < (Y.from ?? 1.5) + rand() * 1.1 || rand() < k * (Y.camp ?? 1.15) || rand() > (Y.even ?? .55) + pat || !clear(x, z, .15)) continue;
      const near = clamp(r / 6, .66, 1), g = R(.74, 1.12) * mix(.84, 1.06, pat), f2 = .5 + .5 * sin(x * .13 - z * .19 + 2.2 * sin(x * .07 + 1)), green = clamp((W && b < 9 ? wet0 * (1 - b / 9) : 0) + (Y.green ?? 0) + .75 * smooth(.62, .95, f2) + R(-.12, .2), 0, 1);
      const rim = W ? smooth(1.2, 6.5, b) : 1;
      put(x, z, r, R(.75, 1.25) * mix(.5, 1, rim) * mix(1, 2.6, smooth(20, 120, r)) * mix(.7, 1, hh), R(.34, .86) * hh * mix(.72, 1.25, pat) * (1 - .55 * k) * mix(.42, 1, rim) * near * mix(1, 1.35, smooth(40, 120, r)), g, green);
    }
    // zarostlé břehy: souvislý travnatý pás mezi vodou a loukou i na druhé straně řeky
    const low = (Y.from ?? 1.5) - .45; if (W && (Y.n ?? 1) > .3) for (let i = 0, m = (lite ? 11000 : 34000) * (Y.n ?? 1); i < m; i++) {
      const r = 58 * sqrt(rand()), a = R(0, TAU), x = r * sin(a), z = -r * cos(a), b = bank(x, z), k = camp(x, z); if (b < low + rand() * 1.1 || b > 13 - rand() * 7 || rand() < k * 1.4 || rand() > .35 + .9 * patch(x * 1.9 + 9, z * 1.9) || !clear(x, z, .15)) continue;
      const rim = smooth(low, low + 2.2, b); put(x, z, r, R(.8, 1.35) * mix(.7, 1.15, rim), R(.36, .82) * hh * mix(.5, 1, rim) * (1 - .6 * k), R(.72, 1.08), clamp(wet0 * (1 - b / 11) + (Y.green ?? 0) * .8 + R(-.2, .28), 0, 1));
    }
    // travnaté kopce v dálce: širší trsy až k okraji terénu
    if ((Y.n ?? 1) > .1) for (let i = 0, m = (lite ? 6000 : 17000) * min(1, .35 + (Y.n ?? 1) * .65); i < m; i++) { const r = sqrt(mix(42 ** 2, 178 ** 2, rand())), a = R(0, TAU), x = r * sin(a), z = -r * cos(a); if (bank(x, z) < 6 || camp(x, z) > .1 || patch(x * 1.7 + 40, z * 1.7) < rand() * .8 || !clear(x, z, 1)) continue; const g = R(.62, .98), green = clamp((Y.green ?? 0) + .8 * smooth(.45, .9, patch(z * .7, x * .7)) + R(-.15, .15), 0, 1); put(x, z, r, R(1.9, 3.4), R(.45, .95) * max(.55, hh), g, green); }
    // zarostlé boky mohyl (stejný tvar jako v js/homes.js): stébla hustě po celé stráni, jen schody zůstanou volné
    for (const t of kit.turf) {
      const e = 1.15 * t.H, X = t.L / 2, Z = t.w / 2, c = cos(t.face), s = sin(t.face), n = ((t.L + t.w + 4 * e) * 2 * e) * (lite ? 5 : 11);
      for (let i = 0; i < n; i++) {
        const p = R(-1, 1) * (X + e), q = R(-1, 1) * (Z + e), out = (k) => (abs(p) / (X + k)) ** 7.143 + (abs(q) / (Z + k)) ** 7.143 > 1; if (q < -Z * .4 || out(e) || !out(0) || abs(p) < 1.55 && q > 0) continue;
        let lo = 0, hi = e; for (let j = 0; j < 9; j++) { const m = (lo + hi) / 2; if (out(m)) lo = m; else hi = m; }
        const v = 1 - hi / e, x = t.x + c * p + s * q, z = t.z - s * p + c * q, f2 = patch(x * 1.6, z * 1.6 + v * 5);
        sets[3 + floor(rand() * 3)].push([x, z, R(.62, 1.05), R(.20, .46) * mix(.8, 1.25, f2), R(0, TAU), tone(R(.72, 1.08), clamp((Y.green ?? 0) + .25 + .5 * f2, 0, 1), R(-.2, .2)), t.y + v * t.H - .17 - height(x, z)]);
      }
    }
    // drnové střechy a náspy domů: stejná živá tráva jako okolo, k vrcholu řidší a nižší
    for (const { S, r, H, k } of kit.sod) for (let i = 0, n = PI * r * r * (lite ? 10 : 22) * min(1, .35 + k); i < n; i++) {
      const v = 1 - sqrt(mix(.012, 1, rand())), p = S(rand(), v), f2 = patch(p.x * 1.6, p.z * 1.6 + v * 5); if (v > .86 && rand() < .7) continue;
      sets[(p.length() < near1 ? 0 : 3) + floor(rand() * 3)].push([p.x, p.z, R(.6, 1.0), R(.20, .44) * mix(.8, 1.35, f2) * mix(1, .7, v), R(0, TAU), tone(R(.72, 1.08), clamp((Y.green ?? 0) + .10 + .5 * f2, 0, 1), R(-.2, .2)), p.y - .03 - height(p.x, p.z)]);
    }
    // volná stébla mezi trsy těsně u kamery
    const loose = []; for (let i = 0; i < (lite ? 5800 : 10000) * (Y.n ?? 1); i++) { const r = 1.1 + (lite ? 9 : 10.5) * rand() ** .8, a = R(0, TAU), x = r * sin(a), z = -r * cos(a); if (bank(x, z) < (Y.from ?? 1.5) + .2 + rand() * 2.4 || !clear(x, z, .15) || rand() < camp(x, z) ** 1.6) continue; loose.push([x, z, R(.8, 1.3), R(.16, .50) * hh, R(0, TAU), tone(R(.7, 1.1), clamp((Y.green ?? 0) + .45, 0, 1), R(-.5, .4)), -.02]); }
    const tall = hh > .7 && dry[0] > 1.1;
    const kinds_ = [0, 1, 2].flatMap((q) => [tuft(lite ? 11 : 14, lite ? 3 : 4, .40, .0066, { heads: tall && q ? 1 : 0, least: 1.25, seed: q + 1 })]).concat([0, 1, 2].map((q) => tuft(lite ? 7 : 9, 2, .48, .0072, { heads: tall && !lite && q === 1 ? 1 : 0, least: 1.45, seed: q + 5 })), [0, 1, 2].map((q) => tuft(lite ? 5 : 6, 1, .52, .012, { least: 1.7, seed: q + 9 })));
    sets.forEach((l, q) => l.length && field(kinds_[q], grassMat, l).forEach((v) => q < 3 && v.layers.set(1)));      // nejbližší tráva se v řece nezrcadlí
    if (loose.length) field(tuft(lite ? 6 : 4, lite ? 3 : 4, .34, .0056, { seed: 21, stiff: .8 }), grassMat, loose).forEach((v) => v.layers.set(1));
  }
  camera.layers.enable(1);

  await step(0.86);
  /* ---------- kameny ze skenů ---------- */
  const inWater = []; let rocks = null, stone_ = null;
  {
    const head = new Uint32Array(bin, 0, 6), shapes = []; let o = 24;
    for (let k = 0; k < 3; k++) { const nv = head[k * 2], ni = head[k * 2 + 1], f = new T.InterleavedBuffer(new Float32Array(bin, o, nv * 8), 8), g = new T.BufferGeometry(); o += nv * 32; g.setIndex(new T.BufferAttribute(new Uint32Array(bin, o, ni), 1)); o += ni * 4; g.setAttribute('position', new T.InterleavedBufferAttribute(f, 3, 0)); g.setAttribute('normal', new T.InterleavedBufferAttribute(f, 3, 3)); g.setAttribute('uv', new T.InterleavedBufferAttribute(f, 2, 6)); shapes.push(g); }
    const m = tune(std({ map: tex.rocks, roughness: .9 }), { glow_: 'v', pars: NOISE, color: `float wet=1.-smoothstep(.04,.2,vW.y+.08*vnoise(vW.xz*6.));diffuseColor.rgb*=vec3(${(d.rocks?.tint ?? [1.18, 1.12, 1.02]).map((v) => v.toFixed(3)).join()})*mix(1.,${W ? '.52' : '1.'},wet)*mix(.8,1.12,vnoise(vW.xz*3.));${d.rocks?.snow ? 'vec3 up=(vec4(normalize(vNormal),0.)*viewMatrix).xyz;float cap=smoothstep(.12,.5,abs(up.y)+.5*(vnoise(vW.xz*2.3+vW.y)-.5));diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.40,.55,.66)*(.6+.8*dot(diffuseColor.rgb,vec3(.8))),' + d.rocks.snow.toFixed(2) + '),vec3(.80,.85,.91),cap);' : ''}`, rough: W ? 'roughnessFactor=mix(.92,.3,1.-smoothstep(.04,.2,vW.y));' : '' });
    const L3 = [[], [], []], e = new T.Euler();
    const K = d.rocks ?? {}, put = (x, z, s, y) => { L3[floor(rand() * 3)].push([x, z, s, y]); if (s > .3 && hypot(x, z) < 76) blocks.push([x, z, s * .9]); };
    if (river) for (let i = 0; i < (K.water ?? 8); i++) { const x = R(-15, 15), z = mid(x) + R(-.62, .62) * half(x), s = R(.28, .62) * min(1, rw * 1.4), deep = -height(x, z); inWater.push([x, z, s * .85]); put(x, z, s, .04 * s + deep); for (let y = deep - s * .62, k = 1.12; y > -.1; y -= s * .8, k += .16) L3[i % 3].push([x + .16 * s * sin(i * 2.4), z + .16 * s * cos(i * 2.4), s * k, y]); }          // pod vyčnívajícím kamenem pokračuje skála až na dno
    if (W) for (let i = 0; i < (K.edge ?? 420); i++) { const a = R(-46, 46), s = (.07 + .42 * rand() ** 4) * (K.size ?? 1); let x, z; if (river) { x = a; z = mid(x) + (rand() < .5 ? -1 : 1) * (half(x) * sqrt(1 + slope(x) ** 2) + R(-.7, 2.6)); } else { const o = edge(a) - R(-3.5, 4.5) * (K.wide ?? 1); x = a * wc + o * ws; z = a * ws - o * wc; } if (hypot(x, z) > 3 && clear(x, z, .4)) put(x, z, s, -.25 * s); }
    for (let i = 0; i < (K.land ?? 0); i++) { const r = 3 + 62 * rand() ** .8, a = R(0, TAU), x = r * sin(a), z = -r * cos(a), s = (.08 + .75 * rand() ** 5) * (K.big ?? 1); if (bank(x, z) > 1 && camp(x, z) < .5 && clear(x, z, s + .3)) put(x, z, s, -.22 * s); }
    // Arktida: hradba ledových ker, které k sobě natlačilo moře
    if (K.ridge) for (let i = 0; i < K.ridge * (lite ? .6 : 1); i++) { const a = R(0, TAU), q = rand(), r = (q < .55 ? 50 : 78) + 9 * sin(a * 2 + 1) + 5 * sin(a * 5) + R(-1, 1) * 3.2, x = r * sin(a), z = -r * cos(a), s = (.35 + 1.5 * rand() ** 2.4) * (.35 + 1.1 * patch(x * 1.3, z * 1.3)); if (camp(x, z) < .2 && bank(x, z) > 2) put(x, z, s, R(-.35, .25) * s); }
    for (const [x, z, s, y = -.2] of K.at ?? []) put(x, z, s, y * s);
    for (const [x, z] of d.fires ?? []) for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; put(x + .62 * cos(a), z + .62 * sin(a), R(.13, .19), .02); }
    shapes.forEach((g) => g.computeBoundingBox()); L3.forEach((l, k) => { if (!l.length) return; const top = shapes[k].boundingBox.max.y; for (const [x, z, s, y] of l) if (s > .34) stones.push([x, z, height(x, z) + y + top * s * .74]); L3[k] = l.map(([x, z, s, y]) => new T.Matrix4().compose(V(x, height(x, z) + y, z), qt.setFromEuler(e.set(R(-.3, .3), R(0, TAU), R(-.3, .3))), V(s * R(.85, 1.25), s * R(.7, 1), s))); });
    stone_ = m; rocks = pile({ scene, material: m, shapes, list: L3, lite }); rocks.select(0, 9, canvas.height || 900);
  }

  /* ---------- týpí: šitý plášť vypnutý na tyčích ---------- */
  function tipi(x, z, r, face, warm, { flaps = true, hides = 1, tall = 0, tops = 1, hue = [1, 1, 1] } = {}) {          // flaps = kouřové klapky, hides = kolikrát se kolem opakují kůže (větší číslo = menší kůže)
    const c = tents, pole = kit.pole, q = floor(rand() * 3);
    const patch = (nu, nv, fn) => {
      const o = c.p.length / 3, P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, u, f] = fn(i / nu, j / nv); P.push(p); c.p.push(p.x, p.y, p.z); c.u.push(u[0] * hides, u[1]); c.f.push(...f); c.c.push(...hue); }
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = (a, b) => P[clamp(b, 0, nv) * (nu + 1) + a]; const wrap = P[j * (nu + 1)].distanceTo(P[j * (nu + 1) + nu]) < 1e-4, l = i === 0 && wrap ? nu - 1 : max(0, i - 1), r = i === nu && wrap ? 1 : min(nu, i + 1); const n = k(r, j).clone().sub(k(l, j)).cross(k(i, j + 1).clone().sub(k(i, j - 1))).normalize(); c.n.push(n.x, n.y, n.z); if (i < nu && j < nv) { const e = o + j * (nu + 1) + i; c.i.push(e, e + 1, e + nu + 1, e + 1, e + nu + 2, e + nu + 1); } }
    };
    {
      const y = height(x, z), H = r * R(1.72, 1.86) * (tall ? tall / (r * 1.79) : 1), n = 15, off = rand(), tilt = r * (flaps ? .2 : .07), sag = R(.03, .05), ph = rand() * 9, tone = R(.82, 1.06), F = V(sin(face), 0, cos(face)), S = V(cos(face), 0, -sin(face)), O = V(x, y, z);
      // a = úhel od vchodu, k = výška 0–1; vršek je posunutý dozadu, takže přední strana je delší a méně strmá
      const at = (a, k, out = 0) => {
        const pole = abs(cos(a * n / 2)), drape = 1 - sag * (1 - k) * (1 - (1 - pole) ** 1.7) * (1 + .5 * sin(a * 3 + ph)), wr = .006 * sin(a * 41 + ph + 5 * sin(k * 7)) * (1 - k) ** 2 + .008 * sin(k * 23 + a * 6 + ph) * (1 - k);
        const w = mix(r, .15, k) * (drape + wr) + out, hem = k < .02 ? .03 + .07 * pole * (1 + .6 * sin(a * 5 + ph)) : 0;
        return O.clone().addScaledVector(F, cos(a) * w * 1.05 - tilt * k).addScaledVector(S, sin(a) * w).add(V(0, k * H + hem, 0));
      };
      patch(lite ? 120 : 180, 30, (s, t) => { const a = (s - .5) * TAU, k = t * .985; return [at(a, k), [s + off, k], [cos(a) > 0 ? sin(a) * mix(r, .15, k) : 9, k * H, warm, tone]]; });
      // kouřové klapky, otevřené po větru
      if (flaps) for (const s of [-1, 1]) patch(7, 9, (u, v) => { const k = mix(.70, .985, v), p = at(s * .05, k, .02); const w = u * mix(.25, .95, v) * r * .34; return [p.addScaledVector(S, s * w).addScaledVector(F, .07 + w * .35 + .08 * sin(v * 4 + u * 3)).add(V(0, u * v * .42, 0)), [off + .5 + s * u * .12, k * .62], [9, 9, 0, tone * .95]]; });
      // závěs vchodu: jedna celá kůže přivázaná k hůlce, která visí na řemíncích ze spínacího kolíku; je odhrnutá ke straně a dolů se skládá do záhybů
      const slide = [.46, .30, .10][q % 3] * (rand() < .5 ? -1 : 1), a0 = rand() * 6, one = [[.512, .612, .195, .352], [.634, .748, .205, .368], [.383, .490, .195, .345], [.637, .785, .410, .590]][floor(a0 * 7) % 4];          // výřez mezi švy
      const side = (x, h, out) => at(x / mix(r, .15, h / H), h / H, out);
      patch(26, 18, (u, v) => { const d = 1 - v, g = 1 - .34 * smooth(0, .5, d) + .10 * smooth(.5, 1, d), rim = (2 * u - 1) ** 6 * Math.sign(u - .5), x = (u - .5) * .98 * g + Math.sign(slide) * .49 * (1 - g) + slide + rim * (.030 * sin(v * 9 + a0) + .014 * sin(v * 23 + a0 * 3)), fold = (.5 + .5 * sin(u * 15 + a0 + 1.3 * d)) ** 1.6 * .6 + (.5 + .5 * sin(u * 31 + a0 * 2 + 2 * d)) ** 2 * .3, tie = .5 + .5 * cos(u * TAU * 6), h = mix(.10, 1.585, v) + d * d * H * .012 * sin(u * 6 + a0) + d * d * .035 * sin(u * 17 + a0 * 2) - .030 * (1 - tie) * smooth(.90, 1, v), edge = 1 - .30 * smooth(.88, 1, abs(2 * u - 1)) - .22 * smooth(.12, 0, v);
        return [side(x, h, .045 + .10 * smooth(0, .7, d) * fold + .05 * d * d), [mix(one[0], one[1], u) / hides, mix(one[2], one[3], v)], [9, h, warm * .8, tone * (.72 + .24 * fold) * (.9 + .1 * v) * edge]]; });
      aside(floor(a0 * 1e4), () => {
        const top = (x, h = 1.60, out = .058) => side(slide + x, h, out); for (const e of [-1, 0]) pole(top(e * .56), top((e + 1) * .56), e ? .013 : .016, e ? .016 : .012, .95, 6);          // hůlka
        for (let i = 0; i < 7; i++) { const x = (i / 6 - .5) * .95; pole(top(x, 1.565, .066), top(x + .012, 1.622, .066), .007, .007, 1.25, 4); }          // uzlíky, kterými k ní kůže drží
        for (const e of [-1, 1]) { const P = [0, 1, 2, 3].map((i) => side(mix(slide + e * .30, 0, i / 3), mix(1.615, 1.66 + .2, i / 3), .050)); for (let i = 0; i < 3; i++) pole(P[i], P[i + 1], .006, .006, 1.2, 4); }          // řemínky ke kolíku
      });
      for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, b = at(a, 0, -.07), t = at(a, 1, 0), dir = t.clone().sub(b); b.y = y - .1; const hub = O.clone().addScaledVector(F, -tilt).add(V(0, H * .985, 0)); pole(b, hub.clone().add(V(R(-.05, .05), 0, R(-.05, .05))).addScaledVector(hub.clone().add(V(cos(i * 2.4) * .06, 0, sin(i * 2.4) * .06)).sub(b).normalize(), r * R(.34, .62) * tops), .055, .024, R(.75, 1.1)); }
      if (flaps) for (const s of [-1, 1]) { const tip = at(s * .05, .985, .02).addScaledVector(S, s * r * .32).addScaledVector(F, .25).add(V(0, .4, 0)), ft = O.clone().addScaledVector(F, -r * 1.05).addScaledVector(S, s * r * .75); ft.y = height(ft.x, ft.z) - .05; pole(ft, tip, .035, .02, .9); }
      for (let i = 0, k0 = 1.66 / H, k1 = flaps ? .69 : .90, m = round((k1 - k0) * H / .2); i <= m; i++) { const p = at(0, mix(k0, k1, i / m), .035); pole(p.clone().addScaledVector(S, -.13), p.clone().addScaledVector(S, .13), .011, .008, 1.1, 5); }
      for (let i = 0; i < 22; i++) { const p = at((i + .5) / 22 * TAU, 0, .06); p.y = y; pole(p.clone().add(V(0, -.05, 0)), p.clone().add(V(R(-.05, .05), .17, R(-.05, .05))), .014, .012, .7, 5); }
      kit.mark.push([x, z, r * 1.02, r * 1.02, 0]); if (warm > .5) kit.smoke.push([O.clone().addScaledVector(F, -tilt * .7).add(V(0, H * 1.02, 0)), .75]);
    }
  }
  if (tents.p.length) {
    const c = tents;
    const m = tune(std({ map: tex.hide, normalMap: tex['hide-n'], vertexColors: true, side: T.DoubleSide, roughness: .88, alphaTest: .5 }), {
      glow_: 'p', vertex: 'attribute vec4 front;varying vec4 vF;', begin: 'vF=front;', pars: 'varying vec4 vF;' + NOISE, through: .16,
      // Švy, kotvení a vrchol zůstávají pevné, kůže mezi kůly povolí ve větru.
      wind: `{float h=front.y, billow=smoothstep(.12,.85,h)*(1.-smoothstep(2.1,4.2,h));
        float waves=sin(clock*2.7+nlW.x*1.8+nlW.z*.76-h*2.4);
        nlW.xz+=vec2(.94,.34)*billow*gust(nlW.xz)*(.012+.011*waves);}`,
      color: `diffuseColor.rgb*=vF.w;
        float soil=(1.-smoothstep(.0,.48,vF.y+.12*vnoise(vW.xz*6.)))*step(0.,vF.y);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.70,.65),soil);
        vec2 dr=vec2(vF.x/.36,(vF.y-.78)/.66);float open=smoothstep(1.06,.97,length(dr)+.05*vnoise(vW.xy*5.));
        float slit=smoothstep(.10,.03,abs(vF.x)-.02*vF.y+.09)*smoothstep(3.9,4.2,vF.y);open=max(open,slit*step(vF.y,8.));
        diffuseColor.a=1.-open;`,
      normal: `{vec3 t=texture2D(normalMap,vNormalMapUv).xyz;t.xy=(t.xy*2.-1.)*1.7;t.z=sqrt(max(.05,1.-dot(t.xy,t.xy)));
        #ifdef USE_TANGENT
        #endif
        normal=normalize(tbn*t);}`,
      end: `{float fl=.82+.18*sin(clock*9.1+vF.z*9.)*sin(clock*5.3+2.);float in_=exp(-pow(max(vF.y-.35,0.)/${night ? '2.1' : '1.15'},2.))*vF.z*${night ? '.62' : '1.'}*step(vF.y,8.);vec3 lea=texture2D(map,vMapUv).rgb*vColor;
        // uvnitř stanu je šero: denní světlo prosvítá kůží, zespodu svítí ohniště
        if(!gl_FrontFacing&&vF.y<8.)outgoingLight=outgoingLight*${night ? '.05' : '.16'}+lea*vec3(${night ? '1.5,.52,.12' : '1.0,.40,.12'})*fl*in_*${night ? '1.25' : '.50'};
        else outgoingLight+=vec3(1.5,.52,.12)*fl*in_*.26*lea;}` });
    m.alphaToCoverage = true;
    add(geo({ position: [c.p, 3], normal: [c.n, 3], uv: [c.u, 2], front: [c.f, 4], color: [c.c, 3] }, c.i), m);
  }
  /* povrchy domů: díly ze stejné látky se kreslí najednou */
  {
    const warmth = { planks: '{float gr=fbm(vec2(vMapUv.x*9.,vMapUv.y*.6)),wx=fbm(vec2(vW.x-vW.z,vW.y*.6)*.8+7.),l_=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,l_*vec3(1.04,1.,.93)*1.08,.62*smoothstep(.38,.66,wx));diffuseColor.rgb*=mix(.66,1.16,smoothstep(.28,.62,gr));}', ware: 'diffuseColor.rgb=mix(diffuseColor.rgb,vColor*vec3(.40,.33,.26),.80);diffuseColor.rgb*=mix(1.,.40,smoothstep(.50,.74,fbm(vec2(vW.x*7.+vW.z*5.,vW.y*8.))));', bark: 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.8)*1.25;', snow: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60),smoothstep(.56,.26,dot(diffuseColor.rgb,vec3(.333)))*.72);diffuseColor.rgb*=vec3(1.50,1.55,1.62);' };
    /* skalní převis: kámen se nanáší ze tří stran, aby se na obloučích neroztáhl; okrová barva a tmavé svislé pruhy, které na stěně nechává voda s minerály */
    const three = (map, k = '') => `{vec3 N=inverseTransformDirection(normalize(vNormal),viewMatrix),w=pow(abs(N),vec3(5.));w/=w.x+w.y+w.z;vec3 q=vW/5.;${map === 'map' ? 'vec3 c_=texture2D(map,q.zy).rgb*w.x+texture2D(map,q.xz).rgb*w.y+texture2D(map,q.xy).rgb*w.z;' : ''}${k}}`;
    warmth.buff = three('map', 'float l_=dot(c_,vec3(.3,.6,.1)),st=smoothstep(.50,.70,fbm(vec2(vW.x*.85+.35*fbm(vW.xy*.3),vW.y*.045+3.)))*smoothstep(6.,14.,vW.y+2.*vnoise(vW.xz*.3));diffuseColor.rgb=vColor*mix(l_*vec3(.86,.64,.41),c_*vec3(.66,.58,.46),.28)*mix(1.,.46,st);');
    const look = { snow: { roughness: .75 }, planks: { roughness: .82 }, birch: { roughness: .7 }, ware: { roughness: .58 }, skin: { roughness: .85 } }, bumpy = { ware: .22, slab: 1.7, thatch: 1.8, clay: .8, birch: .8, skin: 1.2, snow: 1.25, cliff: 1.6, stones: 1.7, buff: 1.6 };
    for (const [k, b] of Object.entries(kit.bags)) {
      if (k === 'coal') continue;                                            // ohniště kreslí js/fire.js
      const g = geo({ position: [b.p, 3], normal: [b.n, 3], uv: [b.u, 2], color: [b.c, 3] }, b.i);
      const pale = night ? 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1)))*vec3(1.04,1.,.93),diffuseColor.rgb,.34);' : '';   // v měsíčním světle oko barvy skoro nevidí
      if (k === 'dark') { const m = keep(new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { clock }, vertexShader: 'attribute vec3 color;varying vec3 c;varying float s;void main(){c=color;s=position.x+position.z;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 c;varying float s;uniform float clock;void main(){float f=.8+.2*sin(clock*9.1+s*3.)*sin(clock*5.3+2.);gl_FragColor=vec4(c*mix(1.,f*2.2,smoothstep(.02,.2,c.r))' + (night ? '*vec3(.75,.62,.5)' : '') + ',1.);}' })); add(g, m, false, false); continue; }
      if (k === 'flesh') { // sušené maso a ryby: vlákna, světlé žilky tuku, tmavší zaschlé okraje
        add(g, tune(std({ vertexColors: true, side: T.DoubleSide, roughness: .62 }), { through: d.time !== 'day' ? .022 : .20, vertex: 'varying vec2 vM;', begin: 'vM=uv;', pars: NOISE + 'varying vec2 vM;', color: `if(vM.y>150.){diffuseColor.rgb*=.6+.7*fbm(vec2(vM.x*40.,vM.y*.4));}else if(vM.y>90.){vec2 g=vec2(vM.x*12.,vM.y*1.25+.5*mod(floor(vM.x*12.),2.)),f=fract(g)-.5;diffuseColor.rgb*=(1.18-2.3*dot(f,f))*(.80+.40*h21(floor(g)));}else{float w=vM.x*9.+1.8*fbm(vM*vec2(2.,5.)),fi=fbm(vec2(w*3.,vM.y*3.)),fat=smoothstep(.60,.74,fbm(vec2(w*1.1+4.,vM.y*2.2))),e=abs(fract(vM.x)-.5)*2.;diffuseColor.rgb*=(.45+1.05*fi)*mix(1.,.42,smoothstep(.55,1.,e+.35*(fi-.5)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.30,.20)*(.6+.7*fi),fat*.55);}` + pale })); continue; }
      if (k === 'straw') { const m = tune(std({ map: tex.grass, vertexColors: true, side: T.DoubleSide, alphaTest: .34, roughness: .95 }), { glow_: 'p', flat: true, through: .12, pars: NOISE, color: 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33,.55,.12)))*vec3(1.19,1.,.74),diffuseColor.rgb,.64);diffuseColor.rgb*=.58+.60*fbm(vW.xz*1.3+vW.y*2.);' + pale }); m.alphaToCoverage = true; const o = add(g, m, true); o.castShadow = !lite; continue; }
      const f = SKIN[k] ?? k, n = (bumpy[k] ?? 1.3).toFixed(2);
      add(g, tune(std({ map: tex[f], normalMap: tex[f + '-n'], vertexColors: true, side: T.DoubleSide, ...look[k] }), { glow_: 'p', calm: k === 'buff', pars: NOISE, color: (warmth[k] ?? '') + `{float a=fbm(vW.xz*.9+vW.y*1.7),b=vnoise(vec2(vW.x+vW.z,vW.y*.35)*5.);diffuseColor.rgb*=(.80+.38*a)*(.92+.16*b);}` + pale,
        normal: k === 'buff' ? three('', `vec3 a=texture2D(normalMap,q.zy).xyz*2.-1.,b=texture2D(normalMap,q.xz).xyz*2.-1.,c=texture2D(normalMap,q.xy).xyz*2.-1.;a.xy*=${n};b.xy*=${n};c.xy*=${n};N*=gl_FrontFacing?1.:-1.;vec3 m=vec3(a.xy+N.zy,abs(a.z)*N.x).zyx*w.x+vec3(b.xy+N.xz,abs(b.z)*N.y).xzy*w.y+vec3(c.xy+N.xy,abs(c.z)*N.z)*w.z;normal=normalize((viewMatrix*vec4(normalize(m),0.)).xyz);`) : `{vec3 t=texture2D(normalMap,vNormalMapUv).xyz;t.xy=(t.xy*2.-1.)*${n};t.z=sqrt(max(.05,1.-dot(t.xy,t.xy)));normal=normalize(tbn*t);}` }));
    }
  }

  await step(0.89);
  /* ---------- voda: vlny, proudění, kaustika, lom a odraz (js/water.js) ---------- */
  const mirror = keep(new T.WebGLRenderTarget(4, 4, { type: rich ? T.HalfFloatType : T.UnsignedByteType, samples: 0, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }));          // menší úrovně: odraz se podle drsnosti hladiny hladce rozmaže, nezrní
  const waterU = { clock, mirror: { value: mirror.texture }, size: { value: new T.Vector2(1, 1) }, L: { value: L }, light: { value: new T.Color(...d.sky.light) }, cover, ...skyU, shade: { value: null }, shadeM: { value: sun.shadow.matrix } };
  const run_ = river ? stream({ renderer, keep, lite, rich, mid, slope, bank, stones: inWater }) : null;
  const lake = W ? surface({ renderer, scene, keep, lite, rich, W, sea, river, mid, slope, bank, edge, height, ws, wc, seed: d.seed, eye, night, GLINT, NOISE, SKY, CLOUD, uniforms: waterU, sea_, run_, span: [SPAN, 68], reach: RIM, lights: [sun, ...lamps] }) : null, water = lake?.mesh;

  /* ---------- částice: kouř, plameny a jiskry ---------- */
  if (smokeFrom.length) smoke(T, { scene, keep, from: smokeFrom, sheet: tex.smoke, book: flames.smoke, NOISE, WIND, clock, light: new T.Color(...d.sky.light), amb: V(...d.sky.amb).add(V(...(d.sky.air ?? [0, 0, 0]))), ember, lite, rand });
  const hearths = (d.fires ?? []).map(([x, z]) => [x, height(x, z), z]);
  const fire = hearths.length ? hearth(T, { scene, add, tune, std, keep, geo, coal: kit.bags.coal, spots: hearths, sheet: tex.flame, book: flames, skin: { map: tex.bark, normal: tex['bark-n'] }, NOISE, WIND, clock, thin, night, low: d.time !== 'day', lite }) : null;

  /* ---------- dokončení obrazu: zastínění v koutech (SSAO), sluneční paprsky, záře (bloom), film ---------- */
  const target = (w, h, o = {}) => keep(new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, ...o }));
  const flatCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), flatScene = new T.Scene(), sheet = new T.Mesh(new T.BufferGeometry()); sheet.geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); sheet.frustumCulled = false; flatScene.add(sheet);
  const pass = (uniforms, fragmentShader) => keep(new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 uv_;void main(){uv_=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 uv_;' + fragmentShader }));
  const draw = (m, to) => { sheet.material = m; renderer.setRenderTarget(to); renderer.render(flatScene, flatCam); };
  let main, soft, even, chain = []; const zoomed = lens({ pass, draw, target, keep, lite, camera });
  const steps = lite ? 12 : 20, ao = lite ? 8 : 12, inv = new T.Matrix4(), view = new T.Matrix4();
  const mist = pass({ depth: { value: null }, shade: waterU.shade, shadeM: waterU.shadeM, inv: { value: inv }, proj: { value: camera.projectionMatrix }, unproj: { value: camera.projectionMatrixInverse }, eye: { value: camera.position }, texel: { value: new T.Vector2() } }, `
    #include <packing>
    uniform sampler2D depth,shade;uniform mat4 shadeM,inv,proj,unproj;uniform vec3 eye;uniform vec2 texel;
    vec3 at(vec2 u){vec3 q=vec3(u,texture2D(depth,u).r)*2.-1.;return vec3(q.x*unproj[0][0],q.y*unproj[1][1],-1.)/(q.z*unproj[2][3]+unproj[3][3]);}
    void main(){
      vec3 p=at(uv_);float dist=length(p),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec3 dx=at(uv_+vec2(texel.x,0.))-p,dx2=p-at(uv_-vec2(texel.x,0.)),dy=at(uv_+vec2(0.,texel.y))-p,dy2=p-at(uv_-vec2(0.,texel.y));
      dx=abs(dx.z)<abs(dx2.z)?dx:dx2;dy=abs(dy.z)<abs(dy2.z)?dy:dy2;vec3 n=normalize(cross(dx,dy));
      float o=0.,rad=clamp(dist*.045,.22,1.3);
      if(dist<85.)for(int i=0;i<${ao};i++){float a=float(i)*2.3999632+j*6.2831853,y=(float(i)+.5)/${ao}.,r=sqrt(1.-y*y);vec3 s=vec3(cos(a)*r,sin(a)*r,y);vec3 u=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),v=cross(n,u);vec3 q=p+(u*s.x+v*s.y+n*s.z)*rad*(.15+.85*fract(y*7.31+j));float z=at(q.xy*vec2(proj[0][0],proj[1][1])/-q.z*.5+.5).z;o+=step(q.z+.02+dist*.0012,z)*smoothstep(1.,.2,abs(p.z-z)/(rad*2.));}
      o=1.-o/${ao}.*1.05*(1.-smoothstep(45.,85.,dist));
      vec3 dir=(inv*vec4(p/dist,0.)).xyz;float far=min(dist,95.),l=0.,st=far/${steps}.;
      vec3 c0=(shadeM*vec4(eye,1.)).xyz,cd=(shadeM*vec4(dir*st,0.)).xyz;for(int i=0;i<${steps};i++){float k=float(i)+j;vec3 w=eye+dir*st*k,c=c0+cd*k;float in_=step(abs(c.x-.5),.5)*step(abs(c.y-.5),.5);float s=mix(1.,step(c.z-.001,unpackRGBAToDepth(texture2D(shade,c.xy))),in_);l+=s*st*exp(-max(w.y-.4,0.)*.16);}
      gl_FragColor=vec4(l,o,dist,1.);}`);
  /* vyhlazení zastínění a paprsků, které nepřeteče přes hrany: jednou v polovičním rozlišení, na plné pak stačí čtyři vzorky místo šestnácti */
  const calm_ = pass({ soft: { value: null }, half_: { value: new T.Vector2() } }, `uniform sampler2D soft;uniform vec2 half_;void main(){vec4 m=texture2D(soft,uv_);vec2 s=vec2(0.);float w=0.;for(int x=-1;x<=2;x++)for(int y=-1;y<=2;y++){vec3 q=texture2D(soft,uv_+(vec2(x,y)-.5)*half_).rgb;float k=exp(-abs(q.z-m.z)/(.04*m.z+.05))+.001;s+=q.xy*k;w+=k;}gl_FragColor=vec4(s/w,m.z,1.);}`);
  const down = pass({ map: { value: null }, texel: { value: new T.Vector2() }, first: { value: 0 } }, `uniform sampler2D map;uniform vec2 texel;uniform float first;${ODD}
    vec3 g(vec2 o){return texture2D(map,uv_+o*texel).rgb;}
    /* září jen plochy: třetí nejjasnější vzorek z devíti určuje strop, takže jeden zářivý bod kolem sebe žádné kolečko neudělá */
    const vec2 AT[9]=vec2[9](vec2(0.),vec2(-1.,-1.),vec2(1.,-1.),vec2(-1.,1.),vec2(1.,1.),vec2(-2.,0.),vec2(2.,0.),vec2(0.,-2.),vec2(0.,2.));
    void main(){if(first>.5){vec3 s[9],sum=vec3(0.);float l[9],m1=0.,m2=0.,m3=0.;for(int i=0;i<9;i++){vec3 c=g(AT[i]);c=odd_(c)?vec3(0.):min(c,vec3(60.));float m=max(c.r,max(c.g,c.b));c*=max(m-1.9,0.)/max(m,.001);c/=1.+max(c.r,max(c.g,c.b))*.05;s[i]=c;m=l[i]=max(c.r,max(c.g,c.b));if(m>m1){m3=m2;m2=m1;m1=m;}else if(m>m2){m3=m2;m2=m;}else if(m>m3)m3=m;}
      for(int i=0;i<9;i++)sum+=s[i]*min(1.,m3*1.5/max(l[i],1e-4))*(i==0?.25:i<5?.125:.0625);gl_FragColor=vec4(sum,1.);return;}
      gl_FragColor=vec4((g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.125+(g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,-2.))+g(vec2(0.,2.)))*.0625+g(vec2(0.))*.25,1.);}`);
  const upward = pass({ map: { value: null }, texel: { value: new T.Vector2() } }, `uniform sampler2D map;uniform vec2 texel;void main(){vec3 s=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)s+=texture2D(map,uv_+vec2(x,y)*texel*1.2).rgb*float((2-abs(x))*(2-abs(y)));gl_FragColor=vec4(s/16.*.9,1.);}`); upward.blending = T.AdditiveBlending; upward.transparent = true;
  const film = pass({ map: { value: null }, soft: { value: null }, calm: { value: null }, glow: { value: null }, half_: { value: new T.Vector2() }, inv: { value: inv }, unproj: { value: camera.projectionMatrixInverse }, L: { value: L }, light: waterU.light, clock, ...zoomed.uniforms, expo: { value: d.sky.exposure }, dot_: { value: new T.Vector2() }, ...(fire ? { hot: { value: fire.hot } } : {}) }, `
    ${ODD}${zoomed.glsl}uniform sampler2D map,soft,calm,glow;vec3 px_(vec2 u){vec3 c=texture2D(map,u).rgb;return odd_(c)?vec3(0.):min(c,vec3(40.));}uniform vec2 half_,dot_;uniform mat4 inv,unproj;uniform vec3 L,light;uniform float clock,expo;${fire ? NOISE + SHIMMER(hearths.length) : ''}
    vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
    void main(){
      vec2 u_=uv_${fire ? '+shimmer(uv_,dot_.y/dot_.x,texture2D(soft,uv_).z)' : ''};
      vec3 c=px_(u_);
      vec4 m=texture2D(soft,uv_);vec2 s=vec2(0.);float w=0.;
      /* doostření podle okolí: listí, tráva a srst jsou kreslené do posledního bodu, hladké plochy a hrany se nemění */
      {vec3 a=px_(u_+vec2(dot_.x,0.)),b=px_(u_-vec2(dot_.x,0.)),d=px_(u_+vec2(0.,dot_.y)),e=px_(u_-vec2(0.,dot_.y));if(odd_(texture2D(map,u_).rgb))c=(a+b+d+e)*.25;vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(max(a,b),max(d,e));if(m.z<600.)c=min(c,hi*1.35+.04);hi=max(c,hi);          // osamocený bod jasnější než všichni sousedé není kresba, ale šum (kromě hvězd)
        
        float g=dot(hi,vec3(.33)),k=sqrt(clamp(min(dot(lo,vec3(.33)),2.-min(g,2.))/max(g,1e-4),0.,1.));c=max(c+(c-(a+b+d+e)*.25)*(.30+.75*k),lo*.72);c=clamp(c,vec3(0.),min(hi*1.18,vec3(40.)));}
      ${zoomed.mix}

      ${lite ? `{vec2 g=uv_/half_-.5,f=fract(g),b=(floor(g)+.5)*half_;for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1),t=mix(1.-f,f,o);vec3 q=texture2D(calm,b+o*half_).rgb;float k=(exp(-abs(q.z-m.z)/(.04*m.z+.05))+.001)*(t.x*t.y+.02);s+=q.xy*k;w+=k;}s/=w;}` : 'for(int x=-1;x<=2;x++)for(int y=-1;y<=2;y++){vec3 q=texture2D(soft,uv_+(vec2(x,y)-.5)*half_).rgb;float k=exp(-abs(q.z-m.z)/(.04*m.z+.05))+.001;s+=q.xy*k;w+=k;}s/=w;'}
      vec4 e=unproj*vec4(uv_*2.-1.,1.,1.);vec3 r=normalize((inv*vec4(e.xyz,0.)).xyz);float mu=dot(r,L),ph=.055+.95*pow(max(mu,0.),9.)+.22*pow(max(mu,0.),2.);
      c*=mix(1.,s.y,.85);c+=light*s.x*.00115*ph+vec3(.42,.52,.66)*s.x*${night ? '.00005' : '.00042'};c+=texture2D(glow,uv_).rgb*.085;
      ${d.time === 'dawn' && W ? `// Opar u hladiny. Blízké předměty zůstávají ostré.
      vec2 bankPos=r.xz*min(m.z,75.)-vec2(.94,.34)*clock*.43;
      float layer=.63+.19*sin(bankPos.x*.19+bankPos.y*.096)+.16*sin(bankPos.y*.26);
      float haze=smoothstep(6.,65.,m.z)*exp(-abs(r.y+.024)*12.)*layer;
      c=mix(c,vec3(.58,.65,.76)*(.29+.27*ph)/max(expo,.001),.34*haze);` : ''}
      c=aces(c*expo*vec3(.97,1.,1.045));float Y=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(Y),c,1.11-.40*clamp(min(c.r,c.g)-c.b-.04,0.,.55)${d.time === 'dusk' || d.time === 'dawn' ? '-2.4*clamp(c.r-1.45*max(c.g,c.b),0.,.2)*(1.-smoothstep(.10,.34,Y))' : ''});c*=mix(vec3(.99,1.,1.02),vec3(1.045,1.005,.945),smoothstep(.03,.55,Y));c=mix(c,c*c*(3.-2.*c),.14);c=max(c,0.);
      vec2 v=uv_-.5;c*=1.-.42*dot(v,v);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
      float n=fract(sin(dot(gl_FragCoord.xy+fract(clock)*61.,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(c+(n-.5)*.013,1.);}`);

  await step(0.92);
  /* ---------- divoká zvířata ---------- */
  const life = await fauna({ thin, tall: () => canvas.height, scene, camera, d, lite, still, height, bank, clear, blocks, leafy, stones, U, renderer, sun, span: { w: SPAN, h: 68, deep: DEEP }, tune, std, sky: SKY, skyU, view: { yaw: d.yaw ?? 0, aspect: canvas.clientWidth / max(1, canvas.clientHeight) } }, await herd).catch((e) => { console.warn(e); return null; });


  /* voda, obloha, hory, oheň, kouř i rostliny: vadný bod se vůbec nevykreslí */
  { const done = new Set(); scene.traverse(({ material: m }) => { if (!m?.isShaderMaterial || done.has(m)) return; done.add(m); m.fragmentShader = m.fragmentShader.replace(/void\s+main\s*\(\s*\)/, ODD + 'void main_()') + '\nvoid main(){main_();vec4 c=gl_FragColor;gl_FragColor=odd_(c.rgb)||odd_(c.aaa)?vec4(0.):min(c,vec4(64.));}'; m.needsUpdate = true; }); }
  /* co je pod hladinou: dno, kameny a ptáci na vodě (vrstva 6, js/water.js) */
  if (lake?.under) scene.traverse((o) => { if (o.isMesh && (o.geometry.attributes.kind || o.material === stone_ || o.userData.wet)) o.layers.enable(6); });
  const under = new T.PerspectiveCamera(), ahead = new T.PerspectiveCamera(), glass = { fov: 0, aspect: 0, age: 0 }, MARGIN = 1.12;
  let thrift = 0, pose = [0, 0, 60, 1];
  /* úspornější stupeň: řidčeji překreslený odraz a méně vrstev srsti; nic z toho nemění ostrost. false = už není z čeho ubrat */
  function lighten() { if (thrift > 1) return false; thrift++; life?.lighten(); return true; }
  /* kolik milisekund trvá jeden snímek (naposledy vykreslený pohled) */
  function cost() {
    const px = new Uint8Array(4), round_ = (n) => { const t = performance.now(); for (let i = 0; i < n; i++) { render(1 / 60, ...pose); renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / n; };
    const a = round_(1); if (a > 120) return a; round_(1); const b = round_(4); return b > 15 && b < 26 ? min(b, round_(4)) : b;          // první snímky jen rozehřejí grafiku; na hraně se měří dvakrát
  }
  /* Co je za zády, by se na grafiku posílalo až při prvním otočení a obraz by se na okamžik zasekl. Proto se osada předem nakreslí do všech stran i přiblížená, ještě pod mlhou. */
  async function warm(yaw, pitch, fov, aspect, wait) {
    // Čtyři úzké pohledy na výšku dřív nechaly mezi sebou mezery.
    // Rozšiř jen skryté záběry, aby se u obzoru překryly i na telefonu.
    const tangent = Math.tan(fov * PI / 360);
    const wide = 2 * Math.atan(max(tangent, 1.08 / aspect)) * 180 / PI;
    for (let i = 1; i <= 4; i++) {
      render(1 / 60, yaw + i * PI / 2, -.20, wide, aspect);
      if (!await wait()) return;
    }
    render(1 / 60, yaw, pitch, 2 * Math.atan(tangent / 3) * 180 / PI, aspect);
    if (!await wait()) return;
    render(1 / 60, yaw, pitch, fov, aspect);
    await wait();
  }
  let sized = '';
  function size(w, h, ratio) {
    const as = [w, h, ratio].join(); if (as === sized) return; sized = as;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); const W = canvas.width, H = canvas.height, a = max(2, W >> 1), b = max(2, H >> 1);
    mirror.setSize(max(2, floor(W * (lite ? .5 : .75) * MARGIN)), max(2, floor(H * (lite ? .5 : .75) * MARGIN))); waterU.size.value.set(W, H); glass.fov = 0; if (stars) stars.material.uniforms.pix.value = clamp(H / 900, .8, 2.2);
    if (!rich) return;
    for (const t of [main, soft, even, ...chain]) if (t) { trash.delete(t); t.depthTexture?.dispose(); t.dispose(); }
    main = target(W, H, { depthBuffer: true, samples: lean ? 2 : 4, depthTexture: new T.DepthTexture(W, H, T.UnsignedIntType) }); soft = target(a, b); if (lite) even = target(a, b); chain = []; zoomed.size(W, H);
    for (let k = 0, x = W, y = H; k < 5; k++) { x = max(2, x >> 1); y = max(2, y >> 1); chain.push(target(x, y)); }
  }
  // do odrazu patří jen to, co je nad hladinou: blízká ořezová rovina leží na vodě
  function above(cam) {
    cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const q = new T.Plane(V(0, 1, 0), -.03).applyMatrix4(cam.matrixWorldInverse), e = cam.projectionMatrix.elements, c = new T.Vector4(q.normal.x, q.normal.y, q.normal.z, q.constant);
    const u = new T.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(u)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  /* na které zvíře se ostří: to nejblíž středu záběru */
  function subject(yaw, pitch, tan_, aspect) {
    let best = 0, near = .5; const v = V(); for (const g of life?.herds ?? []) for (const m of g.list) { v.copy(m.p[2]).project(camera); if (v.z > 1) continue; const e = Math.hypot(v.x * aspect, v.y); if (e < near) { near = e; best = Math.hypot(m.p[2].x, m.p[2].y - eye, m.p[2].z); } } return best;
  }
  // Musí se vejít všechny rohy. Stejná změna azimutu na výšku vyčerpá
  // okraj odrazu mnohem dřív než na šířku, zvlášť u nakloněné kamery.
  const relative = new T.Matrix4();
  function covered(tx, ty) {
    const m = relative.multiplyMatrices(ahead.matrixWorldInverse, camera.matrixWorld).elements;
    for (let x = -tx; x <= tx; x += 2 * tx) for (let y = -ty; y <= ty; y += 2 * ty) {
      const z = (m[10] - x * m[2] - y * m[6]) * (MARGIN - .02);
      if (abs(x * m[0] + y * m[4] - m[8]) > tx * z || abs(x * m[1] + y * m[5] - m[9]) > ty * z) return false;
    }
    return true;
  }
  let exposure = null;
  function render(dt, yaw, pitch, fov, aspect) {
    const dy = yaw - pose[0], dp = pitch - pose[1];
    pose[0] = yaw; pose[1] = pitch; pose[2] = fov; pose[3] = aspect;
    clock.value += max(0, dt) * (still ? .06 : 1); camera.fov = fov; thin.value = Math.tan(fov * PI / 360) / canvas.height * 1.1; camera.aspect = aspect; camera.updateProjectionMatrix(); camera.rotation.set(pitch, -yaw, 0, 'YXZ'); camera.updateMatrixWorld(); inv.copy(camera.matrixWorld);
    renderer.toneMapping = T.NoToneMapping; renderer.info.reset();
    const tan_ = Math.tan(fov * PI / 360), zoom = Math.tan((aspect < 1 ? 62 : 46) * PI / 360) / tan_; rocks?.select(yaw, Math.atan(tan_ * aspect / max(.25, cos(abs(pitch) + fov * PI / 360))), canvas.height / (2 * tan_));
    // Voda se posouvá podle času, ne podle čísla snímku. Mimo výhled
    // se proud zastaví, při návratu nemá žádný nahromaděný krok.
    const wet = !!lake?.seen(camera);
    let sampled = false;
    if (water) water.visible = false;
    if (wet) {
      sampled = sea_.step(clock.value);
      run_?.step(max(0, dt) * (still ? .06 : 1));
    }
    life?.update(dt, camera); meteors(dt); vault.step(dt * (still ? .06 : 1)); veil?.step(dt * (still ? .06 : 1)); gi.step();
    fire?.haze(camera);
    if (land_ && land_.on !== zoom > 1.15) land_.exact(land_.on = zoom > 1.15);          // dalekohled: země se počítá v každém bodě přesně, protože obrázek by byl po zvětšení měkký
    if (lamps.length) { const t = clock.value; lamps.forEach((l, i) => { const q = fire.flicker(i); l.intensity = ember * q; l.position.set(d.fires[i][0] + .10 * sin(t * 7.1 + i), blaze.at.value[i].y + .22 * (q - 1), d.fires[i][1] + .10 * sin(t * 5.7 + i * 2)); }); land_?.flicker(fire.flicker(0)); blaze.warm.value.set(1, .40, .11).multiplyScalar(lamps[0].intensity / PI); }
    /* Odraz se kreslí o kousek širší než záběr a hladina si pamatuje, odkud byl vyfocený: při otáčení proto nemusí vznikat znovu v každém snímku. */
    const g = glass, interval = (thrift ? 2 : 1) / 15;
    g.age += max(0, dt);
    const tx = tan_ * aspect;
    // Při klidném pohledu naplánuj odraz mezi dvěma výpočty vln.
    const refresh = g.age >= interval - .001 && (!sampled || dt >= .03 || g.age >= interval + .016);
    if (!sun.shadow.map || wet && (g.fov !== fov || g.aspect !== aspect || refresh || !covered(tx, tan_))) {
      // Při plynulém tahu nech malou část rezervy před kamerou.
      const moving = dt > 0 && g.fov === fov && g.aspect === aspect && abs(dy) + abs(dp) < .15;
      const lead = moving ? min(1, .035 / (abs(dy) * (tx + 1 / tx) + abs(dp) * (tan_ + 1 / tan_) + .001)) : 0;
      const azimuth = yaw + lead * dy, tilt = pitch + lead * dp;
      g.fov = fov; g.aspect = aspect; g.age = 0;
      ahead.fov = 2 * Math.atan(tan_ * MARGIN) * 180 / PI;
      ahead.aspect = aspect; ahead.near = camera.near; ahead.far = camera.far; ahead.updateProjectionMatrix();
      ahead.position.copy(camera.position); ahead.rotation.set(tilt, -azimuth, 0, 'YXZ'); ahead.updateMatrixWorld();
      if (lake) lake.mirror.multiplyMatrices(ahead.projectionMatrix, ahead.matrixWorldInverse);
      under.copy(ahead, false); under.layers.set(0); under.position.set(0, -eye, 0); under.rotation.set(-tilt, -azimuth, 0, 'YXZ');
      if (sun.shadow.map) select(azimuth, -tilt, tan_ * MARGIN, aspect);
      above(under); renderer.setRenderTarget(mirror); renderer.render(scene, under);
    }
    // Stínové karty po jednorázovém zápisu do mapy stínů už nic nekreslí.
    if (sun.shadow.map && casters.length) {
      for (const o of casters) o.visible = false;
      casters.length = 0;
    }
    select(yaw, pitch, tan_, aspect);
    if (water) water.visible = wet; waterU.shade.value = sun.shadow.map.texture;
    if (!rich) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = d.sky.exposure; renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    if (wet) lake.under?.(camera, main.width, main.height);
    renderer.setRenderTarget(main); renderer.render(scene, camera);
    zoomed.shoot(main, zoom, fov, dt, zoom > 1.25 ? subject(yaw, pitch, tan_, aspect) : 0);
    mist.uniforms.depth.value = main.depthTexture; mist.uniforms.texel.value.set(1 / main.width, 1 / main.height); draw(mist, soft); if (even) { calm_.uniforms.soft.value = soft.texture; calm_.uniforms.half_.value.set(1 / soft.width, 1 / soft.height); draw(calm_, even); film.uniforms.calm.value = even.texture; }
    let from = main; chain.forEach((t, i) => { down.uniforms.map.value = from.texture; down.uniforms.texel.value.set(1 / from.width, 1 / from.height); down.uniforms.first.value = i ? 0 : 1; draw(down, t); from = t; });
    renderer.autoClear = false; for (let i = chain.length - 1; i > 0; i--) { upward.uniforms.map.value = chain[i].texture; upward.uniforms.texel.value.set(1 / chain[i].width, 1 / chain[i].height); draw(upward, chain[i - 1]); } renderer.autoClear = true;
    // Oko si rychleji zvykne na jas než na stín. Při prvním pohledu bez záblesku.
    const facing = max(0, sin(yaw - az + PI / 2)) ** 3;
    const targetExposure = d.sky.exposure * mix(1, .6, facing);
    if (exposure === null || still || dt <= 0) exposure = targetExposure;
    else exposure += (targetExposure - exposure) * (1 - Math.exp(-dt * (targetExposure < exposure ? 4.8 : 1.65)));
    film.uniforms.expo.value = exposure; film.uniforms.map.value = main.texture; film.uniforms.dot_.value.set(1 / canvas.width, 1 / canvas.height); film.uniforms.soft.value = soft.texture; film.uniforms.glow.value = chain[0].texture; film.uniforms.half_.value.set(1 / soft.width, 1 / soft.height); draw(film, null);
  }
  function dispose() {
    life?.dispose(); lake?.dispose();
    scene.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); skyMat.dispose(); sheet.geometry.dispose(); main?.depthTexture?.dispose(); sun.shadow.map?.dispose();
    plantGeos.forEach((g) => g.dispose()); trash.forEach((t) => t.dispose()); renderer.dispose(); renderer.forceContextLoss();
  }
  if (run_?.prime) for (let i = 0; i < 60; i++) { run_.prime(); if (i % 20 === 19) await step(.93); }          // řeka se rozteče ještě pod mlhou, aby víry za kameny byly od začátku
  /* programy pro grafiku se připraví najednou a na pozadí (prohlížeč je umí skládat souběžně), mezitím doletí zbylé povrchy; první snímek už pak na nic nečeká */
  await step(.94);
  renderer.toneMapping = T.NoToneMapping; renderer.setRenderTarget(rich ? mirror : null); const made = [renderer.compileAsync(scene, camera), ...(land_ ? [renderer.compileAsync(land_.spare(), camera, scene)] : [])];
  if (rich) { const q = new T.Scene(); for (const m of [mist, ...(lite ? [calm_] : []), down, upward, ...zoomed.materials]) q.add(new T.Mesh(sheet.geometry, m)); made.push(renderer.compileAsync(q, flatCam)); const z = new T.Scene(); z.add(new T.Mesh(sheet.geometry, film)); renderer.setRenderTarget(null); made.push(renderer.compileAsync(z, flatCam)); }
  renderer.setRenderTarget(null);
  await Promise.all(flying); await step(.95);
  await Promise.race([Promise.all(made), new Promise((r) => setTimeout(r, 6000))]); await vault.fill(() => step(.95));
  if (rich) { for (const l of [sun, ...lamps]) l.layers.enable(3); if (water) water.visible = false; renderer.setRenderTarget(mirror); renderer.render(scene, camera); renderer.setRenderTarget(null); gi.shoot({ scene, lamps, spots: hearths, ember }); } await step(.95);
  if (land_) { while (gi.step(6)) await step(.96); await land_.fill(() => step(.97)); }          // napřed stíny, potom odražené světlo
  return { get windTime() { return clock.value; }, size, render, warm, cost, dispose, lighten, life, fire, eye, lights: !!veil?.on, info: renderer.info, pick: (dir, tol) => pick({ list: known.list, height, bank: W && bank, life, kind: W?.k }, V(0, eye, 0), dir, tol) ?? (veil?.on && dir.y > .14 ? { k: 'aurora', at: [dir.x * 500, eye + dir.y * 500, dir.z * 500] } : null) };
}
