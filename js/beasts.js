/* Čtvernožci v krajině osad: kostra, chůze a chování. Nic není předem natočené.
   Každá noha má vlastní krok: ve stoji zůstává kopyto na jednom místě země, v kroku se přenese tam, kam tělo směřuje,
   a klouby nohy se k němu dopočítají (inverzní kinematika). Tělo jede na nohách, dýchá, přenáší váhu a drží terén. */
import * as T from '../vendor/three/three.js';
import { SWELL, CELLS, anatomy, flex } from 'nl/pelt';

const { sin, cos, hypot, PI, max, min, abs, exp, sqrt, atan2, floor, acos } = Math, TAU = 2 * PI;
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const wrap = (a) => a - TAU * Math.round(a / TAU);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const rnd = Math.random, any = (a, b) => a + rnd() * (b - a), pick = (l) => l[floor(rnd() * l.length)];

export const NAMES = ['pelvis', 'loin', 'chest', 'neck1', 'neck2', 'head', 'earL', 'earR', 'tail1', 'tail2', 'scapL', 'humL', 'radL', 'canL', 'toeL', 'scapR', 'humR', 'radR', 'canR', 'toeR', 'femL', 'tibL', 'metL', 'htoL', 'femR', 'tibR', 'metR', 'htoR'];
const B = Object.fromEntries(NAMES.map((n, i) => [n, i])), DATA = NAMES.length;

/* Povahy druhů: rychlost kroku (m/s), jak hluboko se při pastvě skloní, jak často zvedne hlavu, rozestup ve stádu, plachost.
   neck = sklon krku v klidu a při pastvě (radiány), tail = jak často švihne ocasem. */
export const KIND = {
  whitetail: { walk: .95, run: 5.5, space: 3.2, shy: 1, look: .5, tail: .35, rest: .12 },
  muledeer: { walk: .95, run: 5.5, space: 3.4, shy: .9, look: .45, tail: .3, rest: .14 },
  elk: { walk: 1.15, run: 6, space: 4.6, shy: .7, look: .35, tail: .12, rest: .16, neck: -.12 },
  caribou: { walk: 1.2, run: 6, space: 4, shy: .6, look: .3, tail: .15, rest: .12, neck: -.62 },
  pronghorn: { walk: 1.05, run: 8, space: 4, shy: .9, look: .5, tail: .25, rest: .1 },
  bison: { walk: .85, run: 5, space: 4.8, shy: .25, look: .15, tail: .5, rest: .22, down: [-1.12, -1.25, -1.5], dip: .07 },
  brownbear: { walk: 1, run: 5, space: 9, shy: .2, look: .3, tail: 0, rest: .1, paw: 1, forage: 1, down: [-1, -1.15, -1.25], dip: .15 },
  blackbear: { walk: .95, run: 5, space: 9, shy: .5, look: .4, tail: 0, rest: .1, paw: 1, forage: 1, down: [-1, -1.15, -1.25], dip: .15 },
  wolf: { walk: 1.25, run: 6, space: 4, shy: .5, look: .7, tail: .2, rest: .2, paw: 1, hunter: 1, down: [-.9, -1, -1.2], dip: .11 },
  coyote: { walk: 1.15, run: 6, space: 6, shy: .8, look: .7, tail: .2, rest: .1, paw: 1, hunter: 1, down: [-.9, -1, -1.2], dip: .11 },
};

/* pružina: hodnota dojíždí k cíli se setrvačností, nikdy neskočí */
class Spring { constructor(v = 0, k = 4) { this.v = this.to = v; this.d = 0; this.k = k; } go(dt, k = this.k) { const a = k * k * (this.to - this.v) - 2 * k * this.d; this.d += a * dt; this.v += this.d * dt; return this.v; } }

/* Oči: [barva duhovky, tvar zorničky (1 = vodorovná štěrbina kopytníků, 0 = kulatá), poloměr koule v metrech, světlý kroužek srsti kolem oka].
   Oční koule se posune tak, aby z hlavy vyčnívala jen její vyklenutá část, a každý její bod dostane vlastní směr (osa k nosu, vzhůru a ven).
   Podle něj shader kreslí víčka do tvaru mandle, řasy, duhovku, zorničku a vlhký okraj. Srst se u oka zkrátí. */
const EYES = {
  elk: [[92, 58, 34], 1, .0235, .25], whitetail: [[84, 52, 32], 1, .0195, .55], muledeer: [[88, 55, 33], 1, .021, .45], caribou: [[86, 58, 38], 1, .021, .15], pronghorn: [[66, 42, 29], 1, .023, .2],
  bison: [[84, 52, 30], 1, .023, 0], brownbear: [[92, 56, 30], 0, .0155, 0], blackbear: [[88, 54, 30], 0, .0145, 0], wolf: [[196, 142, 62], 0, .0145, .35], coyote: [[204, 150, 66], 0, .0130, .3],
};
function openEyes(g, l, info, name) {
  const [iris, slit, size, pale] = EYES[name] ?? EYES.elk, P = g.attributes.position, H = g.attributes.hair, C = g.attributes.coat, N = g.attributes.normal, S = g.attributes.shade, eye = (i) => C.getW(i) > .6;
  const nose = info.tips.head, tip = V((nose[0] - l.c[0]) / l.s, (nose[1] - l.c[1]) / l.s, (nose[2] - l.c[2]) / l.s);
  for (const side of [-1, 1]) {
    let a = V(1e9, 1e9, 1e9), b = V(-1e9, -1e9, -1e9), n = 0; const p = V(), q = V(), at = (i) => p.set(P.getX(i), P.getY(i), P.getZ(i)); for (let i = 0; i < l.n; i++) if (eye(i) && (P.getX(i) * l.s + l.c[0]) * side > 0) { at(i); a.min(p); b.max(p); n++; }
    if (!n) continue; const c = a.clone().add(b).multiplyScalar(.5), r = (b.x - a.x) / 2, R = size / (l.s * info.scale), out = V(), skin = []; for (let i = 0; i < l.n; i++) if (C.getW(i) < .08 && at(i).distanceTo(c) < max(r, R) * 3.2) { q.set(N.getX(i), N.getY(i), N.getZ(i)); if (q.x * side < .1) continue; out.add(q); skin.push(p.clone()); }
    if (!skin.length) continue; out.normalize(); let top = 0, w = 0; for (const v of skin) { const d = v.clone().sub(c), up = d.dot(out), flat = d.addScaledVector(out, -up).length(), k = exp(-((flat / R) ** 2) * .7); top += up * k; w += k; } top /= w;
    const m = c.clone().addScaledVector(out, top - R * .50), fore = tip.clone().sub(m).normalize().add(V(0, name === 'bison' ? .55 : 0, name === 'bison' ? 1.6 : .5)); fore.addScaledVector(out, -fore.dot(out)).normalize(); const up = out.clone().cross(fore).multiplyScalar(-side); if (up.y < 0) up.negate();
    for (let i = 0; i < l.n; i++) {
      if (eye(i)) {
        if ((P.getX(i) * l.s + l.c[0]) * side < 0) continue; const d = at(i).sub(c).normalize().clone(); p.multiplyScalar(R).add(m); P.setXYZ(i, p.x, p.y, p.z); N.setXYZ(i, d.x, d.y, d.z);
        H.setXYZW(i, d.dot(fore), d.dot(up), d.dot(out), 0); C.setXYZW(i, iris[0] / 255, iris[1] / 255, iris[2] / 255, 1); S.setX(i, slit);
      } else if (C.getW(i) < .08) {
        const e = at(i).distanceTo(m) / R; if (e > 6) continue; H.setW(i, min(H.getW(i) * smooth(.9, 4, e), max(0, e - 1.02) * size * .42 / (info.fur * info.scale)));
        { const d = p.clone().sub(m), h = d.dot(out), f = d.clone().addScaledVector(out, -h).length(), lim = R * mix(.10, .52, smooth(.72, 1.12, f / R)); if (h > lim && h < R * 2 && f < R * 1.12) { p.addScaledVector(out, lim - h); P.setXYZ(i, p.x, p.y, p.z); } }      // důlek, ať kůže nikdy nepřekryje oko
        const k = mix(.56, 1, smooth(1, 1.7, e)), y = pale * smooth(1.35, 1.8, e) * (1 - smooth(2.2, 3.4, e)), v = [C.getX(i), C.getY(i), C.getZ(i)]; C.setXYZ(i, ...v.map((x, j) => mix(x * k, [.80, .74, .64][j], y)));
      }
    }
  }
}

export function parse(bin, info, name) {
  let o = 0; const u8 = new Uint8Array(bin);
  return info.lods.map((l) => {
    const g = new T.BufferGeometry();
    for (const [name, Type, size, off, norm] of [['position', Int16Array, 4, 0, true], ['normal', Int8Array, 4, 8, true], ['hair', Int8Array, 4, 12, true], ['coat', Uint8Array, 4, 16, true], ['skinIndex', Uint8Array, 4, 20, false], ['skinWeight', Uint8Array, 4, 24, true]]) {
      const b = Type.BYTES_PER_ELEMENT * size, out = new Uint8Array(l.n * b); for (let i = 0; i < l.n; i++) for (let k = 0; k < b; k++) out[i * b + k] = u8[o + i * 28 + off + k];
      g.setAttribute(name, new T.BufferAttribute(new Type(out.buffer), size, norm));
    }
    { const a = new Uint8Array(l.n * 4); for (let i = 0; i < l.n; i++) a[i * 4] = u8[o + i * 28 + 6]; g.setAttribute('shade', new T.BufferAttribute(a, 4, true)); }
    if (name) openEyes(g, l, info, name);
    o += l.n * 28; if (l.uv) { g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(bin.slice(o, o + l.n * 4)), 2, true)); o += l.n * 4; }
    g.setIndex(new T.BufferAttribute(new Uint16Array(bin.slice(o, o + l.t * 2)), 1)); o += l.t * 2; if (l.t % 2) o += 2; g.userData = l; return g;
  });
}
const shelled = (g, n) => { const h = new T.InstancedBufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(g.index); h.instanceCount = n; h.setAttribute('shell', new T.InstancedBufferAttribute(new Float32Array(n).map((_, i) => i / max(1, n - 1)), 1)); h.userData = g.userData; return h; };

/* Srst: povrch těla se vykreslí v mnoha vrstvách nad sebou a z každé zbudou jen konečky chlupů, takže obrys zvířete není hladký.
   Prameny běží podél směru růstu (šum se rozmaže po srsti) a jejich tloušťka se řídí tím, jak velký je obrazový bod, proto jsou vidět zblízka i z dálky.
   Kořínky jsou tmavé, konečky světlejší a lesk se láme napříč chlupy. Oči a kopyta jsou lesklé, víčko se při mrknutí zavře přes oko. */
/* tmavá srst se neleskne svou barvou, ale barvou slunce: bez toho je černý medvěd jen černá skvrna */
export const SHEEN = '#define NL_SHEEN (vec3(.0058,.0060,.0068)*(1.-smoothstep(.006,.026,dot(diffuseColor.rgb,vec3(.3,.6,.1)))))\n';
export const FUR = (n = DATA, flex_ = false) => ({
  turn: flex_ ? SWELL(DATA + 1).turn : '',
  vertex: `${flex_ ? SWELL(DATA + 1).pars : ''}attribute float shell;attribute vec4 hair,coat,shade;varying vec3 vR,vH,vM,vT;varying vec4 vC,vP;varying vec3 vF;varying float vLid;varying vec3 vTint;`,
  begin: `mat4 nlD=getBoneMatrix(${n}.);float fl=max(hair.w,0.);float sh=min(1.,shell*nlD[2].w);vF=vec3(sh,fl,shade.x);vC=coat;vLid=nlD[0].w;vTint=nlD[0].xyz;
    vec3 rs=(position*nlD[1].x+nlD[2].xyz-hair.xyz*sh*fl*nlD[1].y*.8)*nlD[1].w;vR=rs;vH=hair.xyz;vM=position*nlD[1].x+nlD[2].xyz;vP=nlD[3];
    #ifdef USE_SKINNING
    vT=mat3(viewMatrix)*mat3(skinMatrix)*(hair.xyz+normal*.35);
    #else
    vT=normal;
    #endif

    transformed+=(normal*sh*(1.-.25*sh)+hair.xyz*sh*sh*.62)*fl*nlD[1].z;${flex_ ? SWELL(DATA + 1).move : ''}`,
  pars: SHEEN + `float fSt=.5,fLen=0.;varying vec3 vR,vH,vM,vT;varying vec4 vC,vP;varying vec3 vF;varying float vLid;varying vec3 vTint;
    float fh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
    float fn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+1.),f.x),f.y),f.z);}`,
  color: `float hs=vF.x,wet_=0.,eye_=0.;if(hs>0.&&vF.y<.03)discard;float ds=length(vW-cameraPosition),fine=smoothstep(.022,.0055,length(fwidth(vR)));
    vec3 k_=pow(vC.rgb,vec3(2.2));
    #ifdef USE_MAP
    if(vC.a<.08)k_=diffuseColor.rgb;
    #endif
    if(vC.a<.08){float px=max(length(fwidth(vR)),1e-5);vec3 H=vH/max(length(vH),.05);fLen=min(1.,vF.y*4.+.25);float shag=smoothstep(.02,.10,vF.y*vP.x);hs=clamp(hs+(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)*.06*step(.001,hs),0.,1.);
      float L=log2(clamp(.74/px,14.,520.)),l0=floor(L),w1=smoothstep(.15,.85,L-l0),f0=exp2(l0),a0=0.,a1=0.;
      for(int i=0;i<4;i++){float o=float(i)-1.5;a0+=fn((vR+H*o*1.5/f0)*f0+3.);if(w1>.01)a1+=fn((vR+H*o*.75/f0)*f0*2.+3.);}
      float s3=.5*(fn((vR+H*.012)*38.+3.)+fn((vR-H*.012)*38.+3.)),s4=fn(vR*8.+11.),st=clamp((mix(a0,a1,w1)*.25-.5)*2.3+.5,0.,1.);
      if(hs>0.){float cut=hs*hs*.80+.10,w=mix(.15,.045,fine);diffuseColor.a=smoothstep(cut-w,cut+w,st*.88+mix(.08,.24,shag)*s3+.04);if(diffuseColor.a<.10)discard;}
      fSt=st;float tuft=.62*s3+.38*s4;k_=mix(vec3(dot(k_,vec3(.3,.6,.1))),k_,.86);
      if(vP.y!=0.){float fr=smoothstep(vP.y-.10,vP.z-.02,vM.z+.10*(s4-.5)),up=smoothstep(vP.w-.34,vP.w-.02,vM.y+.12*(s4-.5)),hd=smoothstep(vP.z+.16,vP.z+.34,vM.z);
        k_=mix(vec3(.060,.035,.021),mix(vec3(.024,.015,.011),vec3(.112,.067,.035),up*(1.-hd)),fr)*mix(1.,.45+1.1*tuft,.35+.65*fr);}
      float tone=mix(.52,1.10,pow(hs,.8))*mix(.46,1.50,st)*mix(mix(.92,1.06,tuft),mix(.76,1.20,tuft),shag);k_=mix(k_,mix(vec3(dot(k_,vec3(.3,.6,.1))),k_,mix(1.25,.80,st*hs)),fLen);k_*=mix(1.,tone,fLen)*vTint;}
    else if(vC.a>.6){vec3 e_=normalize(vH+vec3(0.,0.,1e-5));float px=max(length(fwidth(e_)),.004),x=e_.x-.03,w2=1.-x*x/.66,wu=max(w2,0.),shut=1.-vLid;
      float hi=mix(.60*pow(wu,.62)+.05*x,-.20*wu,shut),lo=-.44*pow(wu,.85)-.06*x,in_=min(hi-e_.y,e_.y-lo);eye_=smoothstep(-px,px,in_)*smoothstep(-px,px,e_.z-.05);
      /* rohovka: vypouklá čočka s vodou za ní. Pohled se na ní zalomí a teprve potom dopadne na duhovku, která leží hlouběji, proto se zornička při pohledu ze strany posune a oko má hloubku */
      vec3 ea=dFdx(e_),eb=dFdy(e_),pa=dFdx(-vViewPosition),pb=dFdy(-vViewPosition),vn=normalize(vViewPosition);float aa=dot(pa,pa),bb=dot(pb,pb),ab=dot(pa,pb),dt_=max(aa*bb-ab*ab,1e-20),R0=sqrt(max(aa+bb,1e-16)/max(dot(ea,ea)+dot(eb,eb),1e-12));
      #define NL_EYE(v) (R0*(((bb*dot(v,pa)-ab*dot(v,pb))/dt_)*ea+((aa*dot(v,pb)-ab*dot(v,pa))/dt_)*eb)+max(dot(v,normalize(vNormal)),0.)*e_)
      vec3 ve=normalize(NL_EYE(vn)+e_*1e-4),rr=refract(-ve,normalize(e_+vec3(0.,0.,.25)),.7267);float dome=.13*max(0.,1.-dot(e_.xy,e_.xy)/.42);vec2 in2=e_.xy+rr.xy*clamp((e_.z+dome-.74)/max(-rr.z,.35),0.,.6);
      vec2 c_=mix(e_.xy,in2,smoothstep(.85,.50,length(e_.xy)))-vec2(.02,.04);float d_=length(c_),R_=.60,an=atan(c_.y,c_.x);
      float ray=fn(vec3(cos(an)*9.,sin(an)*9.,d_*3.))*.6+fn(vec3(cos(an)*23.,sin(an)*23.,d_*5.))*.4;
      vec3 ir=k_*mix(.55,1.55,ray)*mix(1.05,.42,smoothstep(.15,R_,d_))*mix(.62,.30,vF.z);ir*=mix(1.,.16,smoothstep(R_-.13,R_-.01,d_));
      vec3 le=vec3(0.,1.,0.);float day_=0.;
      #if NUM_DIR_LIGHTS>0
      le=normalize(NL_EYE(directionalLights[0].direction)+vec3(0.,.02,0.));day_=clamp(dot(directionalLights[0].color,vec3(.3,.6,.1))*.45,0.,1.);
      ir*=1.+.75*day_*smoothstep(-.1,.55,dot(c_,-le.xy))*smoothstep(R_,.25,d_);          // rohovka soustředí světlo na protější stranu duhovky
      #endif
      /* zornička se v šeru rozšíří, proti slunci stáhne a stále se nepatrně chvěje */
      float wide_=mix(1.75,.82,smoothstep(.02,.75,day_))*mix(1.,.80,day_*smoothstep(0.,.8,le.z))*(1.+.035*sin(clock*1.7)+.02*sin(clock*4.1));
      float pu=mix(length(c_)/(.235*wide_),length(c_*vec2(1./(.33*mix(1.,wide_,.45)),1./(.145*wide_))),vF.z);pu=smoothstep(1.+px*4.,1.-px*4.-.06,pu);ir=mix(ir,vec3(.004,.005,.009),pu*.97);
      vec3 wh=mix(mix(vec3(.105,.080,.066),vec3(.060,.040,.032),vF.z),vec3(.050,.026,.021),smoothstep(.62,.80,abs(e_.x)));vec3 ball=mix(ir,wh,smoothstep(R_-px,R_+px+.02,d_));
      ball*=mix(.30,1.,smoothstep(.0,.30,hi-e_.y))*mix(.55,1.,smoothstep(0.,.10,e_.y-lo));
      float lash=smoothstep(.30,.0,hi-e_.y)*smoothstep(.45,.75,fn(vec3(e_.x*34.+e_.y*10.,2.,7.)))*.75;ball*=1.-lash;
      float rim_=smoothstep(.16,.0,-in_);vec3 lid_=mix(vec3(.050,.034,.026),vec3(.016,.012,.011),rim_)*(.75+.5*fn(vH*17.));
      k_=mix(lid_,ball,eye_);k_=mix(k_,vec3(.034,.024,.020),smoothstep(.42,.08,e_.z)*(1.-eye_));wet_=mix(.05+.40*rim_*rim_,1.,eye_);}
    else wet_=vC.a>.25?.5:.12;
    diffuseColor.rgb=k_*(vC.a>.6?1.:mix(1.,vF.z,.92));`,
  rough: 'roughnessFactor=mix(.88,.42,wet_);',
  normal: `if(vC.a<.08){vec3 px_=dFdx(-vViewPosition)+vec3(1e-7,0.,0.),py_=dFdy(-vViewPosition)+vec3(0.,1e-7,0.);vec2 dh=vec2(dFdx(fSt),dFdy(fSt))*fLen*.34;vec3 X_=normalize(px_),Y_=normalize(py_),r1=cross(Y_,normal),r2=cross(normal,X_);float dt=dot(X_,r1);vec3 nn=abs(dt)*normal-sign(dt)*(dh.x*r1+dh.y*r2);float nl=dot(nn,nn);if(nl>1e-12&&nl<1e12)normal=nn/sqrt(nl);}`,
  rim: `{
    #if NUM_DIR_LIGHTS>0
    vec3 t_=normalize(vT+normal*(fSt-.5)*.8+vec3(1e-5)),v_=normalize(vViewPosition),l_=directionalLights[0].direction,h_=normalize(l_+v_);float th=dot(t_,h_),sp=sqrt(max(1.-th*th,0.)),lit_=smoothstep(-.15,.5,dot(normal,l_));
    outgoingLight+=(1.-wet_)*fLen*lit_*directLight.color*((pow(sp,60.)*.10*mix(.2,1.8,fSt)+pow(sp,10.)*.030*mix(.4,1.5,fSt))*diffuseColor.rgb+NL_SHEEN*(pow(sp,40.)*1.25*mix(.1,1.9,fSt)+pow(sp,8.)*.30));
    #endif
    }{float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.);outgoingLight*=1.+(1.-wet_)*(.42*pow(1.-nv,3.)-.08);
    if(vC.a>.6&&eye_>.02){vec3 q_=reflect(-normalize(vViewPosition),normal),u_=inverseTransformDirection(q_,viewMatrix);vec3 sk_=skyAt(normalize(vec3(u_.x,abs(u_.y)+.02,u_.z)));sk_=mix(vec3(dot(sk_,vec3(.3,.6,.1))),sk_,.45);outgoingLight+=eye_*sk_*(smoothstep(.30,.42,u_.y)*(1.-smoothstep(.62,.80,u_.y))*smoothstep(.95,.55,abs(vH.x-.25)*2.4)*.30+.012);
      #if NUM_DIR_LIGHTS>0
      outgoingLight+=directionalLights[0].color*pow(max(dot(q_,directionalLights[0].direction),0.),160.)*.9*eye_;
      #endif
    }}`,
});

export class Beast {
  constructor(world, sp, info, geos, material, o = {}) {
    Object.assign(this, { world, sp, kind: KIND[sp], info });
    const s = this.s = info.scale * (o.size ?? any(.94, 1.05)), J = this.J = info.joints.map((j) => V(...j));
    this.p = NAMES.map(() => V()); this.q = NAMES.map(() => Q());
    const bones = [...NAMES, 'data', ...Array(CELLS).fill('flesh')].map(() => { const b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); this.bones = bones;
    const dress = (g, mat, many) => {
      const l = g.userData, inv = J.map((j) => new T.Matrix4().makeScale(l.s, l.s, l.s).setPosition(l.c[0] - j.x, l.c[1] - j.y, l.c[2] - j.z)); for (let i = 0; i <= CELLS; i++) inv.push(new T.Matrix4());
      const m = new T.SkinnedMesh(g, mat); m.bind(new T.Skeleton(bones, inv), new T.Matrix4()); m.castShadow = false; m.receiveShadow = true; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.boundingSphere = new T.Sphere(V(), 1); m.visible = false; if (many) m.onBeforeRender = () => { g.instanceCount = many(); }; else { m.layers.enable(2); m.onBeforeRender = (r, sc, cam) => { g.instanceCount = cam === world.camera ? this.shells : 1; }; } world.scene.add(m); return m;
    };
    this.meshes = geos.map((g) => dress(g, material)); this.locks = o.locks ? dress(o.locks, o.lock, () => this.count) : null; this.rank = 9; this.count = 0;
    const f = info.fur * s, D = bones[DATA].matrixWorld.elements, tone = any(.88, 1.1); this.D = D; D.fill(0);
    D[0] = tone * any(.98, 1.03); D[1] = tone; D[2] = tone * any(.95, 1.02); D[3] = 1; this.fur = info.fur; D[12] = f; if (sp === 'bison') { D[13] = J[B.loin].z; D[14] = J[B.chest].z; D[15] = J[B.chest].y; }
    this.cells = bones.slice(DATA + 1).map((b) => b.matrixWorld.elements.fill(0)); this.muscles = anatomy(info, B);
    this.x = o.x ?? 0; this.z = o.z ?? 0; this.h = o.h ?? 0; this.v = 0; this.w = 0; this.phase = rnd(); this.age = any(0, 50); this.male = !!o.male;
    this.graze = new Spring(0, 2.6); this.lie = new Spring(0, 1.7); this.turn = new Spring(0, 3.2); this.nod = new Spring(0, 3); this.roll = new Spring(0, 4); this.sway = new Spring(0, 2.6); this.dy = new Spring(0, 7); this.pt = new Spring(0, 6); this.rl = new Spring(0, 5); this.crouch = new Spring(0, 5); this.bend = new Spring(0, 3); this.reach = new Spring(0, 2.4);
    this.ears = [new Spring(0, 14), new Spring(0, 14)]; this.tail = [new Spring(0, 7), new Spring(0, 5)]; this.lift = new Spring(0, 5); this.lid = 1; this.blink = any(1, 5); this.breathPhase = this.blink * 2; this.exertion = 0; this.tilt = new Spring(0, 5);
    // nohy: LF, PF, LZ, PZ; posun v kroku (chůze) a v klusu
    this.legs = [['scapL', 'humL', 'radL', 'canL', 'toeL'], ['scapR', 'humR', 'radR', 'canR', 'toeR'], ['femL', 'tibL', 'metL', 'htoL'], ['femR', 'tibR', 'metR', 'htoR']].map((n, i) => {
      const ix = n.map((k) => B[k]), front = i < 2, c = front ? ix.slice(1) : ix, tip = V(...info.tips[n.at(-1)]), a = c.slice(0, 3), seg = a.map((k, j) => { const d = J[c[j + 1]].clone().sub(J[k]); return { y: d.y, z: d.z, x: d.x }; });
      const reach = seg.reduce((r, d) => r + hypot(d.y, d.z), 0);
      return { ix, front, chain: c, seg, reach, tip: tip.clone().sub(J[c[3]]), home: V(tip.x, 0, tip.z), off: [.25, .75, 0, .5][i], foot: V(), from: V(), to: V(), t: -1, y: 0, pitch: 0, n: V(0, 1, 0), s: front ? 1 : -1, last: 1 };
    });
    this.root = V(); this.stand(); this.goal = null; this.act = 'graze'; this.until = any(4, 14); this.pose(0);
  }
  /* místo těla v soustavě zvířete → svět */
  spot(x, z, out = V()) { const s = this.s, c = cos(this.h), n = sin(this.h); return out.set(this.x + (x * c + z * n) * s, 0, this.z + (z * c - x * n) * s); }
  stand() { for (const l of this.legs) { this.spot(l.home.x + any(-.01, .01), l.home.z + any(-.05, .05), l.foot); l.foot.y = this.world.height(l.foot.x, l.foot.z); l.t = -1; } this.first = true; }

  /* ---------- krok ---------- */
  step(dt) {
    const w = this.world, s = this.s, leg = this.legs[2].reach * s, k = clamp((this.v - this.kind.walk * 1.5) / (this.kind.walk * 1.4), 0, 1), moving = this.v > .06 || abs(this.w) > .25;
    const stride = leg * mix(.72 + .54 * min(1, this.v / this.kind.walk), 2.1 + .28 * max(0, this.v - 2), k), gal = clamp((this.v - this.kind.walk * 2.6) / (this.kind.walk * 1.1), 0, 1), duty = mix(mix(.66, .42, k), .30, gal), freq = max(this.v / stride, abs(this.w) * .55); this.gait = k; this.gal = gal;
    if (moving) this.phase = (this.phase + dt * freq) % 1;
    const c = cos(this.h), n = sin(this.h), vx = n * this.v, vz = c * this.v, swingT = clamp((1 - duty) / max(freq, .35), .16, .62); let air = 0; for (const l of this.legs) if (l.t >= 0) air++;
    this.legs.forEach((l, i) => {
      const home = this.spot(l.home.x * mix(1, .72, min(1, this.v)) + (l.dx ?? 0), l.home.z + (l.dz ?? 0) + (l.front ? 0 : mix(.02, this.info.tuck ?? .075, min(1, this.v))), l.h ??= V()), off = i === 0 ? mix(mix(.25, .5, k), .54, gal) : i === 1 ? mix(mix(.75, 1, k), .68, gal) : i === 3 ? mix(.5, .14, gal) : 0, ph = (this.phase + off) % 1;
      if (l.t < 0) {
        const far = hypot(l.foot.x - home.x, l.foot.z - home.z), stay = this.lie.v > .02;
        const go = moving ? ph >= duty && l.last < duty || far > leg * .95 : !stay && far > leg * (this.graze.v > .5 ? .22 : .16) && air < 1 && rnd() < dt * 5;
        if (go && !stay) { l.t = 0; l.from.copy(l.foot); l.dur = moving ? swingT : any(.34, .5); air++; }
      }
      l.last = ph;
      if (l.t >= 0) {
        l.t += dt / l.dur; const u = min(1, l.t), left = (1 - u) * l.dur, ahead = left + (moving ? duty / max(freq, .3) * .5 : 0), a = this.w * ahead * .6;
        const hx = home.x - this.x, hz = home.z - this.z, X_ = this.x + hx * cos(a) + hz * sin(a) + vx * ahead, Z_ = this.z + hz * cos(a) - hx * sin(a) + vz * ahead;
        if (u < .8 || l.t === 0) l.to.set(X_, 0, Z_);
        const e = u * u * (3 - 2 * u), q = mix(u, e, .75); l.foot.x = mix(l.from.x, l.to.x, q); l.foot.z = mix(l.from.z, l.to.z, q);
        const g0 = l.from.y, g1 = w.height(l.to.x, l.to.z), gm = w.height(l.foot.x, l.foot.z), up = leg * (this.kind.paw ? .10 : .13) * mix(1, 1.7, k) * (moving ? 1 : .7) * (w.deep?.(l.foot.x, l.foot.z) ?? 1);
        l.foot.y = max(mix(g0, g1, q), gm) + up * sin(PI * min(1, u ** .8)); l.swing = sin(PI * u);
        l.pitch = u < .5 ? mix(l.lift0 ?? 0, 1.05, smooth(0, .42, u)) : mix(1.05, -.10, smooth(.5, .96, u));
        if (l.t >= 1) { l.t = -1; l.foot.copy(l.to); l.foot.y = g1; l.swing = 0; l.pitch = -.10; }
      } else {
        // pata se zvedá, když tělo přejede přes nohu
        const back = ((l.foot.x - home.x) * n + (l.foot.z - home.z) * c) / leg, heel = moving ? clamp((-back - .20) * 2.6, 0, .75) : 0; l.pitch += (heel - l.pitch) * (1 - exp(-dt * 16)); l.lift0 = l.pitch; l.swing = 0;
        l.foot.y = w.height(l.foot.x, l.foot.z);
      }
      const e = .12 * s; l.n.set(w.height(l.foot.x - e, l.foot.z) - w.height(l.foot.x + e, l.foot.z), 2 * e, w.height(l.foot.x, l.foot.z - e) - w.height(l.foot.x, l.foot.z + e)).normalize();
    });
  }

  /* ---------- noha: tři články od kyčle nebo ramene ke kotníku ---------- */
  limb(l, fwd, lat) {
    const { p, q, J, s } = this, c = l.chain, H = p[c[0]], d = (l.d ??= V()), lx = (l.lx ??= V()), lz = (l.lz ??= V()), ly = (l.ly ??= V());
    // kopyto leží na zemi, špička je střed otáčení
    const tq = q[c[3]]; tq.setFromUnitVectors(Y, l.n).multiply(QY(this.h + (l.yaw ?? 0))).multiply(QX(l.pitch * (l.front ? 1 : .9)));
    const ankle = p[c[3]].copy(l.tip).multiplyScalar(-s).applyQuaternion(tq).add(l.foot); ankle.y += .004;
    d.copy(ankle).sub(H); let D = d.length();
    const sw = l.swing ?? 0, W = l.front ? [mix(-.8, -.55, sw), mix(.55, .75, sw), mix(-.15, -1.75, sw)] : [.62, -.62, .72], S = l.seg, r = D / s;
    const at = (f, o) => { let y = 0, z = 0; for (let i = 0; i < 3; i++) { const a = W[i] * f, u = cos(a), v = sin(a), e = S[i]; z += e.z * u - e.y * v; y += e.z * v + e.y * u; } o[0] = z; o[1] = y; return hypot(z, y); }, o = [0, 0];
    let a = -.75, b = 2.3; for (let i = 0; i < 13; i++) { const m = (a + b) / 2; if (at(m, o) > r) a = m; else b = m; }
    const f = (a + b) / 2, got = at(f, o); this.over = max(this.over ?? 0, r - got);
    lx.copy(lat).addScaledVector(d, -d.dot(lat) / (D * D)).normalize(); lz.copy(fwd).addScaledVector(lx, -fwd.dot(lx)).normalize(); ly.crossVectors(lz, lx);
    const turn = atan2(d.dot(ly), d.dot(lz)) - atan2(o[1], o[0]), base = QM(lx, ly, lz), P = p[c[0]].clone();
    for (let i = 0; i < 3; i++) { q[c[i]].copy(base).multiply(QX(-(turn + W[i] * f))); if (i) p[c[i]].copy(P); P.add(tv.set(0, S[i].y, S[i].z).multiplyScalar(s).applyQuaternion(q[c[i]])); }
    for (let i = 1; i < 3; i++) p[c[i]].addScaledVector(lx, 0);
  }

  /* ---------- celé tělo ---------- */
  pose(dt) {
    const { p, q, J, s, legs: L, world: w } = this, k = this.gait ?? 0, t = this.age += dt, G = clamp(this.graze.go(dt), -.05, 1.1), lie = clamp(this.lie.go(dt), 0, 1), first = this.first, gal = this.gal ?? 0;
    const mv = min(1, this.v / this.kind.walk), ph = this.phase * TAU;
    // výška zemského povrchu pod předníma a zadníma nohama
    const g = (a) => (L[a].foot.y - (L[a].t >= 0 ? (L[a].foot.y - w.height(L[a].foot.x, L[a].foot.z)) * .9 : 0)); const yf = (g(0) + g(1)) / 2, yh = (g(2) + g(3)) / 2, len = abs(J[B.humL].z - J[B.femL].z) * s;
    this.dy.to = (yf + yh) / 2; this.pt.to = atan2(yf - yh, len); this.rl.to = clamp(atan2((g(0) + g(2)) / 2 - (g(1) + g(3)) / 2, .3 * s), -.2, .2) * .5;
    if (first) { this.dy.v = this.dy.to; this.pt.v = this.pt.to; this.rl.v = this.rl.to; this.first = false; }
    const base = this.dy.go(dt), pitch = this.pt.go(dt), rol = this.rl.go(dt);
    // váha se přenáší nad nohy, které stojí
    let cx = 0, cn = 0; const c = cos(this.h), n = sin(this.h); for (const l of L) if (l.t < 0) { cx += ((l.foot.x - this.x) * c - (l.foot.z - this.z) * n); cn++; }
    this.sway.to = cn ? clamp(cx / cn, -.06 * s, .06 * s) * .45 * (1 - lie) + .012 * s * sin(t * .43 + this.D[0] * 40) * (1 - mv) : 0; const sway = this.sway.go(dt);
    // Fáze dechu se při rozběhu nepřepočítá od začátku. Po zastavení dech pomalu zvolní.
    const load = .42 * mv + .58 * k;
    this.exertion += (load - this.exertion) * (1 - exp(-dt * (load > this.exertion ? 2 : .38)));
    this.breathPhase += dt * (1.5 + 5.2 * this.exertion + .085 * sin(t * .81 + this.D[0] * 19));
    const bob = (.012 * mv * (1 - k) * cos(ph * 2) - .035 * k * (1 - gal) * cos(ph * 2 + .6) + .055 * gal * cos(ph - 5.2)) * s, rock = .042 * gal * s, breath = sin(this.breathPhase) * (.5 + .5 * this.exertion);
    const dropF = (lie > 0 ? smooth(0, .62, lie) : 0), dropH = lie > 0 ? smooth(.34, 1, lie) : 0, belly = this.belly ??= this.info.belly ?? min(J[B.radL].y, J[B.tibL].y) - .055, cr = this.crouch.go(dt);
    const sink = belly * .97, fz = J[B.humL].z, hz = J[B.femL].z, yF = base + bob - s * (sink * dropF + ((this.kind.dip ?? .05) * G + max(0, this.reach.go(dt))) * (1 - lie) + cr * .10) + rock * sin(ph - .4), yH = base + bob * .8 - rock * sin(ph - .4) - s * (sink * dropH + cr * .07 - .004 * G);
    const lean = atan2(yF - yH, len) + pitch * mix(1, .55, 0), be = this.bend.v;
    // pánev, bedra, hrudník
    const mid = (fz + hz) / 2; q[0].copy(QY(this.h - be * .5)).multiply(QX(-lean)).multiply(QZ(rol + this.roll.v + .02 * mv * sin(ph))); const surge = .012 * s * mv * cos(ph * 2 + 1);
    tv.set(J[0].x, 0, J[0].z - mid).multiplyScalar(s).applyQuaternion(q[0]); p[0].set(this.x + tv.x + sway * c + n * surge, (yF + yH) / 2 + J[0].y * s + tv.y, this.z + tv.z - sway * n + c * surge); if (this.jump) p[0].y += this.jump;
    const kid = (a, b, r) => { q[b].copy(q[a]).multiply(r); p[b].copy(J[b]).sub(J[a]).multiplyScalar(s).applyQuaternion(q[a]).add(p[a]); };
    kid(0, 1, QE(.006 * breath - .05 * k * (1 - gal) * sin(ph * 2) + .13 * gal * sin(ph + 1.2), be * .5, 0)); kid(1, 2, QE(-.006 * breath + .05 * k * (1 - gal) * sin(ph * 2) - .10 * gal * sin(ph + 1.2) + .03 * G, be * .5, -.025 * mv * sin(ph)));
    // krk a hlava: buď se skloní k zemi (dopočítá se podle terénu), nebo se dívají
    const N1 = J[B.neck2], N0 = J[B.neck1], HD = J[B.head], NS = this.nose ??= V(...this.info.tips.head), rest = this.kind.neck ?? 0, look = this.turn.go(dt), up = this.nod.go(dt), down = this.kind.down ?? [-1, -1.25, -1.42];
    const chestPitch = lean, seg = [[N1.z - N0.z, N1.y - N0.y], [HD.z - N1.z, HD.y - N1.y], [NS.z - HD.z, NS.y - HD.y]], bobH = (.045 * mv * (1 - k) * sin(ph * 2 + 2.2)), tilt = (this.incline ??= seg.map(([z, y]) => atan2(y, z))), ang = (e) => [rest * .55, rest, rest * .35].map((r, i) => r * (1 - e) + (down[i] - tilt[i] - chestPitch) * e + up * [.25, .45, 1][i] + bobH * [1, -.4, 0][i]);
    kid(2, 3, QE(0, 0, 0)); const nh = (e) => { const a = ang(e); let y = 0; for (let i = 0; i < 3; i++) { const r = a[i] + chestPitch; y += seg[i][0] * sin(r) + seg[i][1] * cos(r); } return p[3].y + y * s; };
    let e = G; if (G > .02) { const fx = p[3].x + n * .22 * s, fzz = p[3].z + c * .22 * s, ground = max(w.height(fx, fzz), this.drink ? 0 : -9) + (this.bite ?? .05) * s; let a = 0, b = 1; for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (nh(m) > ground) a = m; else b = m; } e = G * a; this.reach.to = G > .7 ? clamp(this.reach.v + (nh(1) - ground) / s, 0, .11) : 0; } else this.reach.to = 0;
    const a = ang(e), side = look * (1 - .6 * G), gs = this.graze.v > .6 ? .10 * sin(t * .7 + 2) + .05 * sin(t * 1.9) : 0;
    const r1 = a[0], r2 = a[1] - a[0], r3 = a[2] - a[1]; kid(2, 3, QE(-r1, side * .34 + gs, 0)); kid(3, 4, QE(-r2, side * .36 + gs * .6, 0)); kid(4, 5, QE(-r3 + (G > .8 ? .035 * max(0, sin(t * 8.4)) * (sin(t * .9) > -.3 ? 1 : 0) : 0), side * .42, this.tilt.go(dt)));
    for (const i of [0, 1]) { const v = this.ears[i].go(dt), m = i ? -1 : 1; kid(5, i ? B.earR : B.earL, QE(v * .5 - .25 * G, m * -v * .9, m * v * .35)); }
    const lag = this.tail[0].go(dt), tl = this.lift.go(dt); kid(0, 8, QE(.10 * mv * sin(ph * 2) + tl, lag, 0)); kid(8, 9, QE(tl * .5 + .05 * sin(t * 1.3), this.tail[1].v + lag * .7, 0)); this.tail[1].to = lag; this.tail[1].go(dt);
    // nohy: lopatka se kývá s nohou, kyčel jede s pánví; vleže jsou složené pod tělem
    const fwd = (this.fwd ??= V()), lat = (this.lat ??= V()); this.over = 0;
    for (const l of L) {
      const root = l.front ? 2 : 0; fwd.set(0, 0, 1).applyQuaternion(q[root]); lat.set(1, 0, 0).applyQuaternion(q[root]); const f0 = l.foot;
      if (lie > .001) { const sgn = l.home.x > 0 ? 1 : -1, u = l.front ? smooth(.02, .55, lie) : smooth(.30, .95, lie), pt = this.spot(sgn * (l.front ? .10 : .145), l.front ? J[B.humL].z - .02 : J[B.femL].z + .17, tv2); pt.y = w.height(pt.x, pt.z) + .02 * s; l.keep ??= V(); l.keep.copy(l.foot); l.foot.lerp(pt, u); l.pitch = mix(0, l.front ? 1.45 : .25, u); l.n.set(0, 1, 0); l.swing = l.front ? u : 0; }
      if (l.front) { const b = l.ix[0], back = clamp(((l.foot.x - this.x) * n + (l.foot.z - this.z) * c) / s - l.home.z, -.3, .3); kid(2, b, QE(back * .55, 0, 0)); p[l.ix[1]].copy(J[l.ix[1]]).sub(J[b]).multiplyScalar(s).applyQuaternion(q[b]).add(p[b]); }
      else p[l.ix[0]].copy(J[l.ix[0]]).sub(J[0]).multiplyScalar(s).applyQuaternion(q[0]).add(p[0]);
      this.limb(l, fwd, lat); if (l.keep && lie > .001) l.foot.copy(l.keep);
    }
    // mrkání
    this.blink -= dt; if (this.blink < 0) this.blink = rnd() < .2 ? .35 : any(2, 7); this.lid = this.blink < .16 ? (this.blink > .11 ? (this.blink - .11) / .05 : 1 - this.blink / .11) : 1; this.D[3] = this.lid * 1.02;
    // matice kostí
    const br = 1 + .014 * breath; for (let i = 0; i < DATA; i++) { ts.setScalar(s); if (i === 1) { ts.x *= br; ts.y *= br; } this.bones[i].matrixWorld.compose(p[i], q[i], ts); }
    if (!(this.near > 44)) flex(this, this.cells, dt);          // zblízka svaly
  }

  /* podle velikosti na obrazovce: jak jemná síť, kolik vrstev srsti a kolik jednotlivých pramenů; mimo záběr nic. tall = výška obrazu v bodech */
  show(eye, shells, tall = 900) {
    const d = hypot(this.x - eye.x, this.z - eye.z), fov = this.world.camera?.fov ?? 50, near = d * fov / 50, fine = this.meshes.length > 2, i = fine && near < 17 && this.rank < 3 ? 0 : (near < 36 ? 0 : 1) + (fine ? 1 : 0), D = this.D, big = this.s * tall / (2 * d * Math.tan(fov * PI / 360)); this.far = d; this.near = near;
    const L = this.locks, g = L?.geometry.userData; this.count = L && this.rank < 6 && big > 60 ? min(g.count, floor(big * big * .16 * this.info.scale ** .2)) : 0; if (L) L.visible = this.count > 0;
    this.shells = near < 18 ? (this.count ? max(8, Math.round(shells * .68)) : shells) : near < 32 ? max(8, shells - 5) : near < 60 ? 9 : 5;
    const set = (m) => { m.boundingSphere.center.copy(this.p[2]).lerp(this.p[0], .4); m.boundingSphere.radius = this.s * 1.15; }; if (this.count) set(L);
    this.meshes.forEach((m, k) => { m.visible = k === i; if (k !== i) return; set(m); const l = m.geometry.userData; D[4] = l.s; D[5] = this.fur; D[6] = this.fur * 1.25 / l.s; D[7] = this.s / (this.info.clump ?? 1); D[8] = l.c[0]; D[9] = l.c[1]; D[10] = l.c[2]; D[11] = (shells - 1) / (this.shells - 1); }); this.mesh = this.meshes[i];
    if (this.count) { const E = this.cells[CELLS - 1]; E[0] = g.reach * .62; E[2] = .10 + .12 * min(1, this.v); E[3] = smooth(.05, .105, this.info.fur * this.info.scale * (this.sp === 'elk' ? .62 : 1)); E[1] = mix(1, 1.5, E[3]); }
  }
  remove() { for (const m of this.locks ? [...this.meshes, this.locks] : this.meshes) { this.world.scene.remove(m); m.skeleton.dispose(); } }
}
const tv = V(), tv2 = V(), ts = V(), pool = Array.from({ length: 24 }, Q); let pi = 0; const next = () => pool[pi = (pi + 1) % 24];
const QX = (a) => next().setFromAxisAngle(X, a), QY = (a) => next().setFromAxisAngle(Y, a), QZ = (a) => next().setFromAxisAngle(Z, a), ev = new T.Euler(), QE = (x, y, z) => next().setFromEuler(ev.set(x, y, z, 'YXZ')), tm = new T.Matrix4(), QM = (x, y, z) => next().setFromRotationMatrix(tm.makeBasis(x, y, z));
export { Spring, shelled, clamp, mix, smooth, wrap, V, any, pick };
