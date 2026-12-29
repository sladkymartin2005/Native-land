/* Polární záře nad osadami dalekého severu: závoje světla ve skutečných výškách (95 až 280 km), které stojí podél siločar a táhnou se od východu k západu.
   Paprsek prochází vzduchem a sčítá světlo závojů; dole je zelené (kyslík kolem 110 km), nahoře slabě načervenalé. Stejně jako mraky se počítá do oblohy dokola
   po malých dílech a hotové oblohy se plynule prolínají, takže nic nebliká a telefon to utáhne. */
import * as T from '../vendor/three/three.js';
import { press } from 'nl/water';

/* osady v pásu, kde je záře za jasných nocí běžná (kolem 60 až 70 stupňů magnetické šířky): [vzdálenost nejbližšího závoje k severu v km, jas] */
export const OVAL = { inuit: [20, .9], dorset: [60, .9], gwichin: [120, 1], dene: [130, 1], yupik: [270, .9], cree: [240, .95], innu: [280, .9] };
const LOW = 1;                                                                 // od kolika stupňů nad obzorem

export const VEILS = `uniform sampler2D veilA,veilB;uniform float veilK,veilOn;
  vec3 veils(vec3 r,float el){if(veilOn<=0.||el<${LOW.toFixed(1)})return vec3(0.);vec2 u=vec2(atan(r.x,-r.z)/6.2831853+.5,sqrt((el-${LOW.toFixed(1)})/${(90 - LOW).toFixed(1)}));
    return mix(textureLod(veilA,u,0.).rgb,textureLod(veilB,u,0.).rgb,veilK)*veilOn*smoothstep(${LOW.toFixed(1)},${(LOW + 5).toFixed(1)},el);}`;

/* north = kterým směrem je ve scéně sever (jednotkový vektor x, z) */
export function aurora({ renderer, keep, lite, d, north }) {
  const oval = OVAL[d.id], blank = keep(new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)); blank.needsUpdate = true;
  const uniforms = { veilA: { value: blank }, veilB: { value: blank }, veilK: { value: 0 }, veilOn: { value: 0 } }; if (!oval) return { on: false, uniforms, step() {}, fill: async () => {} };
  const { make, run } = press(renderer, keep), w = lite ? 2048 : 3072, h = lite ? 384 : 576, steps = lite ? 84 : 110;
  const sky = () => keep(new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping })), box = [sky(), sky(), sky()], time = { value: 0 };
  const m = make({ time }, `uniform float time;out vec4 o;const float R=6371.;
    float h1(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
    /* jeden závoj: zvlněná čára v půdorysu, p = východ a sever v km, w = tloušťka */
    vec2 arc(vec2 p,float at,float seed,float w){if(abs(p.y-at)>270.)return vec2(0.);float s=seed*17.3,t=time;                  // sem už světlo závoje nedosáhne
      float big=(n2(vec2(p.x/420.+s,t*.010))-.5)*190.,mid=(n2(vec2(p.x/95.-t*.018+s,t*.022+p.y/260.))-.5)*62.,curl=(n2(vec2(p.x/27.+t*.030,p.y/34.+s))-.5)*21.;
      float q=p.y-at-big-mid-curl,core=exp(-q*q/(w*w))/w,haze=exp(-abs(q-9.)/30.)/30.*.55;
      /* svazky paprsků podél závoje a místa, kde svítí víc a kde skoro mizí */
      float along=p.x+curl*1.6,patch_=smoothstep(.18,.70,n2(vec2(along/210.-t*.012,s+t*.014))),ray=.45+1.5*mix(.5,n2(vec2(along/7.5+t*.10,s+t*.05)),smoothstep(15.,5.,w))*mix(.5,n2(vec2(along/2.6-t*.06,s+3.)),smoothstep(6.,3.3,w));      // co je jemnější než krok, to se jen zprůměruje
      return vec2(core*ray,haze)*patch_;}
    void main(){float az=(uv_.x-.5)*6.2831853,el=radians(${LOW.toFixed(1)}+uv_.y*uv_.y*${(90 - LOW).toFixed(1)});vec3 r=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
      vec2 N=vec2(${north[0].toFixed(5)},${north[1].toFixed(5)}),E=vec2(-N.y,N.x);vec2 g=vec2(dot(r.xz,E),dot(r.xz,N));
      float b=R*r.y,a0=-b+sqrt(b*b+(2.*R+95.)*95.),a1=-b+sqrt(b*b+(2.*R+280.)*280.),c=0.,q=0.,H=95.;vec3 sum=vec3(0.);
      for(int i=0;i<${steps};i++){float f=(float(i)+.5)/${steps}.,k=f*f*.65+f*.35,dk=(1.3*f+.35)/${steps}.,t=mix(a0,a1,k),dt=(a1-a0)*dk;
        float y=sqrt(R*R+t*t+2.*R*t*r.y)-R;vec2 p=g*t;p.y+=(y-100.)*.16;                       // siločáry se směrem vzhůru sklánějí k jihu
        float wd=max(3.2,dt*length(g)*.85);vec2 v=arc(p,${oval[0].toFixed(1)},1.,wd)+arc(p,${(oval[0] + 165).toFixed(1)},2.,wd)*1.05+arc(p,${(oval[0] + 390).toFixed(1)},3.,wd*1.3)*1.2;
        float low=smoothstep(95.,108.,y),green=low*exp(-max(y-108.,0.)/36.),red=smoothstep(130.,215.,y)*exp(-max(y-215.,0.)/70.),rim=smoothstep(95.,100.,y)*smoothstep(110.,101.,y);
        sum+=dt*(v.x*(green*vec3(.27,1.,.48)+red*vec3(.13,.05,.06)+rim*vec3(.24,.06,.21))+v.y*green*vec3(.22,.72,.42));}
      float far=exp(-a0/1900.);sum*=${(0.038 * oval[1]).toFixed(4)}*far;sum=sum/(1.+dot(sum,vec3(.3,.6,.1))*2.2);
      o=vec4(min(sum,vec3(2.)),1.);}`);
  const rows = lite ? 128 : 64, cols = 8, tile = (to, i) => { const x = w / cols, y = Math.ceil(h / (rows / cols)); to.scissorTest = true; to.scissor.set(i % cols * x, Math.floor(i / cols) * y, x, y); run(m, to); to.scissorTest = false; };
  const CYCLE = 3; let i = 0, k = 1, age = 0, next = CYCLE; const t0 = 40 + Math.random() * 900;             // pokaždé jiná noc
  return {
    on: true, uniforms,
    async fill(wait) { time.value = t0; for (let j = 0; j < rows; j++) { tile(box[0], j); if (j % 16 === 15) await wait(); } uniforms.veilA.value = uniforms.veilB.value = box[0].texture; uniforms.veilOn.value = 1; },
    step(dt) {
      age += dt; if (i < Math.min(rows, Math.ceil(age / CYCLE * rows * 1.15))) { time.value = t0 + next; tile(box[k], i++); }
      if (age >= CYCLE && i >= rows) { uniforms.veilA.value = uniforms.veilB.value; uniforms.veilB.value = box[k].texture; k = (k + 1) % 3; i = 0; age = 0; next += CYCLE; }
      uniforms.veilK.value = Math.min(1, age / CYCLE);
    },
  };
}
