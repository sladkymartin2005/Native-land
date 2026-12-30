/* Objemové mraky nad osadami s jasnou oblohou: paprsek prochází vrstvou vzduchu a v každém kroku se ptá, kolik je tam páry a kolik slunce k ní pronikne.
   Kamera stojí na místě, proto stačí jedna obloha dokola: při každém snímku se dopočítá jen její malý díl a hotové oblohy se plynule prolínají. Telefon tak utáhne stejný výpočet jako počítač.
   Kde jsou mraky už na fotografii oblohy, nic se nepřidává. */
import * as T from '../vendor/three/three.js';
import { press } from 'nl/water';

/* kolik oblohy zakryjí: jen fotografie bez vlastních mraků */
export const FAIR = { plains: .30, desert: .28, mount: .36, forest: .27, rose: .26 };
const LOW = 1.2;                                                              // od kolika stupňů nad obzorem

export const VAULT = `uniform sampler2D vaultA,vaultB;uniform float vaultK,vaultOn;
  float vaultH(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float vaultN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);return mix(mix(mix(vaultH(i),vaultH(i+e.yxx),f.x),mix(vaultH(i+e.xyx),vaultH(i+e.yyx),f.x),f.y),mix(mix(vaultH(i+e.xxy),vaultH(i+e.yxy),f.x),mix(vaultH(i+e.xyy),vaultH(i+1.),f.x),f.y),f.z);}
  vec3 vault(vec3 c,vec3 r,float el){if(vaultOn<=0.||el<${LOW.toFixed(1)})return c;vec2 u=vec2(atan(r.x,-r.z)/6.2831853+.5,sqrt((el-${LOW.toFixed(1)})/${(90 - LOW).toFixed(1)}));
    vec2 j=vec2(vaultN(r*150.)+vaultN(r*330.+7.)*.5,vaultN(r*150.+19.)+vaultN(r*330.+31.)*.5)-.75;u+=j*vec2(.0011/max(.25,cos(radians(el))),.0032);vec4 m=mix(textureLod(vaultA,u,0.),textureLod(vaultB,u,0.),vaultK);return mix(c,c*m.a+m.rgb,vaultOn*smoothstep(${LOW.toFixed(1)},${(LOW + 2.6).toFixed(1)},el));}`;

export function clouds({ renderer, keep, lite, d, L }) {
  const part = d.time === 'night' ? 0 : d.sky.cumulus ?? FAIR[d.sky.k] ?? 0, blank = keep(new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)); blank.needsUpdate = true;
  const uniforms = { vaultA: { value: blank }, vaultB: { value: blank }, vaultK: { value: 0 }, vaultOn: { value: 0 } }; if (!part) return { uniforms, step() {}, fill: async () => {} };
  const { make, run } = press(renderer, keep), n = lite ? 48 : 64;
  /* trojrozměrná struktura páry: r = velké chomáče, g = drobné kudrlinky na okrajích (obojí se dá skládat vedle sebe bez švu) */
  const vapor = keep(new T.WebGL3DRenderTarget(n, n, n, { type: T.UnsignedByteType, depthBuffer: false })); Object.assign(vapor.texture, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, wrapR: T.RepeatWrapping, minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat });
  const slice = { value: 0 }, brew = make({ slice }, `uniform float slice;out vec4 o;
    vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
    float worley(vec3 p,float f){p*=f;vec3 i=floor(p),q=fract(p);float m=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),c=g+h3(mod(i+g,f)+f*7.)-q;m=min(m,dot(c,c));}return 1.-min(sqrt(m),1.);}
    float value(vec3 p,float f){p*=f;vec3 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);float s=0.;for(int k=0;k<8;k++){vec3 g=vec3(k&1,(k>>1)&1,k>>2),w=mix(1.-q,q,g);s+=h3(mod(i+g,f)+f*3.).x*w.x*w.y*w.z;}return s;}
    void main(){vec3 p=vec3(uv_,slice);float a=worley(p,4.)*.55+worley(p,8.)*.30+worley(p,16.)*.15,v=value(p,4.)*.5+value(p,8.)*.3+value(p,16.)*.2;o=vec4(clamp(a*.72+v*.42,0.,1.),worley(p,10.)*.5+worley(p,20.)*.32+worley(p,${lite ? '24.' : '32.'})*.18,v,1.);}`);
  for (let i = 0; i < n; i++) { slice.value = (i + .5) / n; run(brew, vapor, i); }
  const w = lite ? 1536 : 3072, h = lite ? 384 : 768, sky = () => keep(new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping })), box = [sky(), sky(), sky()];
  const steps = lite ? 34 : 52, time = { value: 0 }, m = make({ vapor: { value: vapor.texture }, L: { value: L }, sun: { value: new T.Vector3(...d.sky.light) }, amb: { value: new T.Vector3(...d.sky.amb).add(new T.Vector3(...(d.sky.air ?? [0, 0, 0]))) }, time }, `uniform sampler3D vapor;uniform vec3 L,sun,amb;uniform float time;out vec4 o;
    const float BASE=1500.,TOP=2750.,EARTH=6.3e6;
    float h2(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
    float at(vec3 p,float y,bool fine){vec2 q=p.xz-vec2(9.,3.4)*time;float t=clamp((y-BASE)/(TOP-BASE),0.,1.),big=n2(q/3300.+${(d.seed % 91).toFixed(1)})*.57+n2(q/1250.+7.)*.37+n2(q/420.+3.)*.06,cov=smoothstep(${(.98 - part).toFixed(3)}-.16,${(.98 - part).toFixed(3)}+.16,big+.12);if(cov<=0.)return 0.;
      float tall=mix(.30,1.,cov),low=n2(q/310.+41.)*.10+n2(q/120.)*.05,shape=smoothstep(low,low+.10,t)*(1.-smoothstep(tall*.35,tall,t));vec4 v=textureLod(vapor,vec3(q.x,y*1.25,q.y)/2300.,0.);float s=clamp((v.r*shape-(1.-cov*.80))/(cov*.80+.02),0.,1.);
      if(s>0.&&fine){float e=textureLod(vapor,vec3(q.x+time*2.,y-time*1.5,q.y)/690.,0.).g;float w=textureLod(vapor,vec3(q.y-time*1.2,y,q.x)/210.,0.).g;e=e*.7+w*.3;s=clamp(s-(1.-s*.8)*(.10+.62*mix(1.-e,e,clamp(t*3.,0.,1.)))*.70,0.,1.);}float full=smoothstep(.42,.94,cov);return s*mix(.012,1.,full*full);}          // kde je páry málo, zůstane jen řídký závoj, žádné tvrdé útržky
    float up(vec3 p){return length(p+vec3(0.,EARTH,0.))-EARTH;}
    float hg(float c,float g){return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.0796;}
    void main(){float az=(uv_.x-.5)*6.2831853,el=radians(${LOW.toFixed(1)}+uv_.y*uv_.y*${(90 - LOW).toFixed(1)});vec3 r=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
      float b=EARTH*r.y,a0=-b+sqrt(b*b+(2.*EARTH+BASE)*BASE),a1=-b+sqrt(b*b+(2.*EARTH+TOP)*TOP);a1=min(a1,a0+9000.);if(a0>52000.){o=vec4(0.,0.,0.,1.);return;}
      float st=(a1-a0)/${steps}.,t=a0+st*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),T=1.,far=0.,wsum=0.;vec3 c=vec3(0.);float mu=dot(r,L),ph=mix(hg(mu,.72),hg(mu,-.18),.42);
      vec3 light=sun*.62,sky=amb*1.55;
      for(int i=0;i<${steps};i++){vec3 p=r*t;float y=up(p),s=at(p,y,true);if(s>.004){float sg=s*.034;
          float od=0.,q=36.;vec3 e=p;for(int k=0;k<${lite ? 4 : 6};k++){e+=L*q;od+=at(e,up(e),k<2)*q*.034;q*=1.75;}
          /* světlo se v mraku odráží mnohokrát: tři stupně rozptylu, každý slabší a hladší */
          vec3 lit=vec3(0.);float a=1.,g=1.;for(int k=0;k<3;k++){lit+=light*a*exp(-od*g)*mix(.0796*1.6,ph,g)*6.;a*=.52;g*=.36;}lit*=1.-.55*exp(-s*9.);float hi=clamp((y-BASE)/(TOP-BASE),0.,1.);lit+=sky*mix(.42,1.05,hi);
          float k=exp(-sg*st);c+=T*(1.-k)*lit;wsum+=T*(1.-k);far+=T*(1.-k)*t;T*=k;if(T<.012)break;}t+=st;}
      if(wsum>0.){far/=wsum;float f=exp(-far/21000.);c*=f;T=1.-(1.-T)*f;}          // daleké mraky blednou do oparu
      o=vec4(min(c,vec3(9.)),T);}`);
  const rows = lite ? 96 : 40, tile = (to, i) => { const cols = 8, x = w / cols, y = Math.ceil(h / (rows / cols)); to.scissorTest = true; to.scissor.set(i % cols * x, Math.floor(i / cols) * y, x, y); run(m, to); to.scissorTest = false; };
  let i = 0, k = 1, age = 0; const CYCLE = 3; let next = CYCLE;
  return {
    uniforms,
    /* první obloha se spočítá ještě pod mlhou */
    async fill(wait) { time.value = 0; for (let j = 0; j < rows; j++) { tile(box[0], j); if (j % (lite ? 16 : 8) === (lite ? 15 : 7)) await wait(); } uniforms.vaultA.value = uniforms.vaultB.value = box[0].texture; uniforms.vaultOn.value = 1; },
    step(dt) {
      age += dt; if (i < Math.min(rows, Math.ceil(age / CYCLE * rows * 1.15))) { time.value = next; tile(box[k], i++); }
      if (age >= CYCLE && i >= rows) { uniforms.vaultA.value = uniforms.vaultB.value; uniforms.vaultB.value = box[k].texture; k = (k + 1) % 3; i = 0; age = 0; next += CYCLE; }
      uniforms.vaultK.value = Math.min(1, age / CYCLE);
    },
  };
}
