/* Světlo, které se odráží mezi věcmi v osadě (globální osvětlení). Slunce svítí na trávu a kůže týpí a ty dál svítí na stinné stěny, pod střechy a na zem mezi domy.
   Počítá se sledováním cest: z mřížky bodů kolem domů letí stovky paprsků, narazí na zem nebo stěnu, vezmou si její barvu a slunce a odrazí se ještě jednou, nebo uletí k obloze.
   Scéna se pro to jednou vyfotí shora (barva povrchů a jejich výška). Osada stojí, takže se výsledek po otevření ustálí během dvou vteřin a potom už nic nestojí. */
import * as T from '../vendor/three/three.js';
import { press } from 'nl/water';

export function bounce({ renderer, keep, lite, rich, d, L, SKY, skyU, sun, base }) {
  const n = lite ? 40 : 56, high = [.4, 1.2, 2.4, 4.2, 7.4], [cx, cz] = d.camp, far = Math.hypot(cx, cz), wide = Math.max(60, far + 2 * d.radius + 14), mid = [cx * (.5 + (d.radius - 2) / (2 * far + .1) * .5), cz * (.5 + (d.radius - 2) / (2 * far + .1) * .5)];
  const none = keep(new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1)); none.needsUpdate = true;
  const uniforms = { giA: { value: none }, giB: { value: none }, giOn: { value: 0 } }, f = (v) => v.toFixed(3), levels = `const float LV[5]=float[5](${high.map((v) => f(base + v)).join()});`;
  /* čtení mřížky: hladké mezi sousedy, body uvnitř stěn se nepočítají */
  const READ = `uniform sampler2D giA,giB;uniform float giOn;
    vec4 giAt(vec3 w,vec3 n){if(giOn<=0.)return vec4(0.);${levels}w+=n*${f(wide / n * .62)};vec2 q=(w.xz-vec2(${f(mid[0])},${f(mid[1])}))/${f(wide)}+.5;vec2 m=min(q,1.-q);float in_=smoothstep(0.,.10,min(m.x,m.y));if(in_<=0.)return vec4(0.);
      float y=clamp(w.y,LV[0],LV[4]),l=y<LV[1]?(y-LV[0])/(LV[1]-LV[0]):y<LV[2]?1.+(y-LV[1])/(LV[2]-LV[1]):y<LV[3]?2.+(y-LV[2])/(LV[3]-LV[2]):3.+(y-LV[3])/(LV[4]-LV[3]),i=min(floor(l),3.),k=l-i;q.x=clamp(q.x,${(.5 / n).toFixed(5)},${(1 - .5 / n).toFixed(5)});
      vec2 a=vec2((q.x+i)/5.,q.y),b=vec2((q.x+i+1.)/5.,q.y);vec4 A=mix(textureLod(giA,a,0.),textureLod(giA,b,0.),k),B=mix(textureLod(giB,a,0.),textureLod(giB,b,0.),k);if(A.a<.02)return vec4(0.);A.rgb/=A.a;B/=A.a;
      vec3 up=vec3(B.x+B.y*.5,B.x,B.x-B.y*.5);vec3 e=A.rgb*.25+(up*n.y+vec3(B.z*n.x+B.w*n.z))*.5;return vec4(max(e,A.rgb*.03),giOn*in_*smoothstep(.02,.18,A.a));}`;
  if (!rich) return { uniforms, READ, shoot() {}, step: () => false };
  const { make, run } = press(renderer, keep), box = keep(new T.WebGLMultipleRenderTargets(n * 5, n, 2, { type: T.HalfFloatType, depthBuffer: false }));
  const size = lite ? 384 : 640, top = keep(new T.WebGLRenderTarget(size, size, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, depthTexture: new T.DepthTexture(size, size, T.UnsignedIntType) })), HIGH = base + 45;
  const eye = new T.OrthographicCamera(-wide / 2, wide / 2, wide / 2, -wide / 2, 1, 60); eye.position.set(mid[0], HIGH, mid[1]); eye.up.set(0, 0, -1); eye.lookAt(mid[0], 0, mid[1]); eye.layers.set(3); eye.updateMatrixWorld();
  const rays = lite ? 6 : 10, seed = { value: 0 }, fires = { value: [new T.Vector3(0, -99, 0), new T.Vector3(0, -99, 0)] }, blaze = { value: 0 };
  const trace = make({ ...skyU, top: { value: top.texture }, deep: { value: top.depthTexture }, shade: { value: null }, shadeM: { value: sun.shadow.matrix }, L: { value: L }, light: { value: new T.Vector3(...d.sky.light) }, seed, fires, blaze }, `layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
    #define texture2D texture
    uniform sampler2D top,shade;uniform highp sampler2D deep;uniform mat4 shadeM;uniform vec3 L,light,fires[2];uniform float seed,blaze;${SKY}${levels}
    const float WIDE=${f(wide)},PI_=3.14159265;const vec2 MID=vec2(${f(mid[0])},${f(mid[1])});
    vec2 uvOf(vec2 p){vec2 q=(p-MID)/WIDE+.5;return vec2(q.x,1.-q.y);}float H(vec2 p){return ${f(HIGH - 1)}-textureLod(deep,uvOf(p),0.).r*59.;}bool out_(vec3 p){vec2 q=abs(p.xz-MID);return max(q.x,q.y)>WIDE*.497;}
    float depth_(vec4 v){return dot(v,vec4(1.,1./256.,1./65536.,1./16777216.)*(255./256.));}
    uint st;float rnd(){st=st*747796405u+2891336453u;uint w=((st>>((st>>28u)+4u))^st)*277803737u;return float((w>>22u)^w)/4294967296.;}
    int fly(vec3 o,vec3 r,out vec3 q){float t=.12,s=.34;q=o;for(int i=0;i<${lite ? 26 : 34};i++){float a=t;t+=s;s*=1.12;q=o+r*t;if(out_(q)||q.y>LV[4]+9.)return 0;if(q.y<H(q.xz)){float b=t;for(int k=0;k<4;k++){float m=(a+b)*.5;vec3 e=o+r*m;if(e.y<H(e.xz))b=m;else a=m;}q=o+r*a;return 1;}}return 0;}
    vec3 face(vec2 p){float e=WIDE/${size}.*1.3;return normalize(vec3(H(p-vec2(e,0.))-H(p+vec2(e,0.)),2.*e,H(p-vec2(0.,e))-H(p+vec2(0.,e))));}
    vec3 air_(vec3 r){if(r.y<0.){vec3 a=textureLod(top,vec2(.5),7.).rgb;return a*(light*max(L.y,.05)/PI_+skyAt(vec3(r.x,.35,r.z)));}return min(skyAt(r),vec3(9.));}
    vec3 straight(vec3 q,vec3 n){vec4 s=shadeM*vec4(q+n*.22,1.);float v=step(s.z-.0012,depth_(textureLod(shade,s.xy,0.)));vec3 e=light*max(dot(n,L),0.)*v;for(int i=0;i<2;i++){vec3 l=fires[i]-q;float d2=dot(l,l);e+=vec3(1.,.40,.11)*blaze*max(dot(n,l),0.)/(sqrt(d2)*(d2+.6));}return e/PI_;}
    void main(){ivec2 f=ivec2(gl_FragCoord.xy);int lv=f.x/${n};vec3 P=vec3(MID.x+((float(f.x%${n})+.5)/${n}.-.5)*WIDE,LV[lv],MID.y+((float(f.y)+.5)/${n}.-.5)*WIDE);float h=H(P.xz);if(lv==0)P.y=max(P.y,min(h+.25,LV[0]+.9));if(P.y<h+.08){o0=vec4(0.);o1=vec4(0.);return;}
      st=uint(f.x)*1973u+uint(f.y)*9277u+uint(seed)*26699u+1u;rnd();vec3 m0=vec3(0.),my=vec3(0.);vec2 mh=vec2(0.);float j=rnd(),jz=rnd();
      for(int i=0;i<${rays};i++){float z=1.-2.*(float(i)+jz)/${rays}.,a=(float(i)*.61803399+j)*2.*PI_,s=sqrt(max(1.-z*z,0.));vec3 r=vec3(s*cos(a),z,s*sin(a)),q,c;
        if(fly(P,r,q)==0)c=air_(r);
        else{vec3 n=face(q.xz),al=min(textureLod(top,uvOf(q.xz),0.).rgb,vec3(.85));if(dot(n,r)>0.)n=normalize(n-r*dot(n,r)*1.2);vec3 e=straight(q,n);
          /* druhý odraz */
          float u=rnd(),v=rnd()*2.*PI_,k=sqrt(u);vec3 X=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),Y=cross(n,X),r2=normalize(X*cos(v)*k+Y*sin(v)*k+n*sqrt(1.-u)),q2;
          if(fly(q+n*.12,r2,q2)==0)e+=air_(r2);else{vec3 n2=face(q2.xz);e+=min(textureLod(top,uvOf(q2.xz),1.).rgb,vec3(.85))*(straight(q2,n2)+skyAt(vec3(0.,1.,0.))*.35);}
          c=al*e;}
        c=min(c,vec3(12.));m0+=c;my+=c*r.y;mh+=dot(c,vec3(.3,.6,.1))*r.xz;}
      float w=4.*PI_/${rays}.;m0*=w;my*=w;mh*=w;o0=vec4(m0,1.);o1=vec4(my.g*.6+my.r*.2+my.b*.2,my.r-my.b,mh);}`, { blending: T.CustomBlending, transparent: true, blendSrc: T.ConstantAlphaFactor, blendDst: T.OneMinusConstantAlphaFactor, blendSrcAlpha: T.ConstantAlphaFactor, blendDstAlpha: T.OneMinusConstantAlphaFactor });
  let count = 0; const most = lite ? 40 : 56;
  const step = (k = 1) => { while (k-- > 0 && count < most) { seed.value = count * 7 + 1; trace.blendAlpha = 1 / ++count; run(trace, box); } return count < most; };
  return {
    uniforms, READ, step,
    /* vyfotit osadu shora bez slunce a oblohy = jen barvy povrchů; potom první paprsky */
    shoot({ scene, lamps, spots, ember }) {
      const plain = new T.AmbientLight(0xffffff, Math.PI); plain.layers.enable(3); const mats = new Set(), was = sun.intensity, lit = lamps.map((l) => l.intensity); scene.traverse((o) => { if (o.material?.isMeshStandardMaterial) mats.add(o.material); }); const env = [...mats].map((m) => m.envMapIntensity);
      for (const m of mats) m.envMapIntensity = 0; sun.intensity = 0; lamps.forEach((l) => { l.intensity = 0; }); scene.add(plain); const col = renderer.getClearColor(new T.Color()).clone(), al = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.setRenderTarget(top); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(null); renderer.setClearColor(col, al);
      scene.remove(plain); plain.dispose(); sun.intensity = was; lamps.forEach((l, i) => { l.intensity = lit[i]; }); [...mats].forEach((m, i) => { m.envMapIntensity = env[i]; });
      spots.slice(0, 2).forEach(([x, y, z], i) => fires.value[i].set(x, y + .95, z)); blaze.value = ember; trace.uniforms.shade.value = sun.shadow.map.texture; step(lite ? 10 : 14); uniforms.giA.value = box.texture[0]; uniforms.giB.value = box.texture[1]; uniforms.giOn.value = 1;
    },
  };
}
