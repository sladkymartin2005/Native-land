/* Objektiv s clonou: při přiblížení (dalekohledem) je ostrá jen vzdálenost, na kterou se zaostří, a před ní i za ní se body rozloží do tvaru sedmi lamel clony.
   Velikost rozostření vychází z geometrie skutečného objektivu. Bez přiblížení je ostré všechno a nic se nepočítá. Co je v rovině ostrosti, zůstává do posledního bodu nedotčené. */
import * as T from '../vendor/three/three.js';

const LENS = `uniform sampler2D blur_,far_,aim_;uniform float lens_,cap;uniform mat4 unproj_;
  float reach_(sampler2D d,vec2 u){vec4 p=unproj_*vec4(vec3(u,texture2D(d,u).r)*2.-1.,1.);return length(p.xyz/p.w);}
  float coc_(float d){return clamp(lens_*(texture2D(aim_,vec2(.5)).r-1./max(d,.5)),-cap,cap);}`;

export function lens({ pass, draw, target, keep, lite, camera }) {
  const one = () => keep(new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter })), eye = [one(), one()], un = { value: camera.projectionMatrixInverse };
  const U = { blur_: { value: null }, far_: { value: null }, aim_: { value: eye[0].texture }, lens_: { value: 0 }, unproj_: un, cap: { value: 1 } }, head = LENS;
  /* automatické ostření: třetí nejbližší z třinácti měření uprostřed, takže ho nesplete jedno stéblo; nebo zvíře, které je právě v záběru */
  const meter = pass({ ...U, k: { value: 1 }, subject: { value: 0 } }, `${head}uniform float k,subject;void main(){float a=1e4,b=1e4,c=1e4;for(int i=0;i<13;i++){float f=float(i),r=sqrt(f/13.)*.055,q=reach_(far_,vec2(.5)+vec2(cos(f*2.4),sin(f*2.4))*r);if(q<a){c=b;b=a;a=q;}else if(q<b){c=b;b=q;}else c=min(c,q);}
    float f=1./clamp(subject>0.?subject:c,3.,900.);gl_FragColor=vec4(mix(texture2D(aim_,vec2(.5)).r,f,k));}`);
  const prep = pass({ ...U, map: { value: null }, texel: { value: new T.Vector2() } }, `${head}uniform sampler2D map;uniform vec2 texel;void main(){vec3 s=vec3(0.);float w=0.,z=1e9;for(int i=0;i<4;i++){vec2 u=uv_+(vec2(i&1,i>>1)-.5)*texel*1.;vec3 c=min(texture2D(map,u).rgb,vec3(30.));float k=1./(1.+max(c.r,max(c.g,c.b))*.35);s+=c*k;w+=k;z=min(z,reach_(far_,u));}gl_FragColor=vec4(s/w,coc_(z)*.5);}`);
  const rings = lite ? 2 : 3, gather = pass({ map: { value: null }, texel: { value: new T.Vector2() }, cap: U.cap }, `uniform sampler2D map;uniform vec2 texel;uniform float cap;const float SIDE=.8975979;
    vec2 blade(float k,float n){float a=k/n,i=floor(a),f=a-i;return mix(vec2(cos(i*SIDE+.35),sin(i*SIDE+.35)),vec2(cos((i+1.)*SIDE+.35),sin((i+1.)*SIDE+.35)),f);}
    void main(){vec4 c=texture2D(map,uv_);float R=abs(c.a),m=cap*.5;for(int i=0;i<7;i++){vec2 o=blade(float(i),1.);R=max(R,-texture2D(map,uv_+o*m*texel).a);R=max(R,-texture2D(map,uv_+o*m*.45*texel).a);}
      if(R<.35){gl_FragColor=vec4(c.rgb,0.);return;}vec3 s=c.rgb;float w=1.,front=c.a<0.?1.:0.,all=1.;
      for(int r=1;r<=${rings};r++){float q=float(r)/${rings}.;for(int i=0;i<7*r;i++){vec2 o=blade(float(i),float(r))*q*R;vec4 p=texture2D(map,uv_+o*texel);float l=length(o),a=p.a<0.?-p.a:min(p.a,max(c.a,0.)+.0),k=smoothstep(l-.75,l+.25,a);k*=1.+.35*q;s+=p.rgb*k;w+=k;all+=1.;front+=p.a<-.3?k:0.;}}
      gl_FragColor=vec4(s/w,clamp(front/all*2.2,0.,1.));}`);
  let half, wide, n = 0, set = false;
  return {
    uniforms: U,
    size(w, h) { for (const t of [half, wide]) t?.dispose(); half = target(Math.max(2, w >> 1), Math.max(2, h >> 1)); wide = target(half.width, half.height); set = false; },
    /* zoom = kolikrát je pohled přiblížený; subject = vzdálenost zvířete u středu záběru (0 = žádné) */
    shoot(main, zoom, fov, dt, subject) {
      const open = Math.min(1, Math.max(0, (zoom - 1.25) / 1.4)), a = open * open * (3 - 2 * open); if (a <= 0) { U.lens_.value = 0; set = false; return; }
      U.far_.value = main.depthTexture; meter.uniforms.subject.value = subject; meter.uniforms.k.value = set ? 1 - Math.exp(-Math.max(0, dt) * 5) : 1; set = true; U.aim_.value = eye[n].texture; n ^= 1; draw(meter, eye[n]); U.aim_.value = eye[n].texture;
      U.lens_.value = a * .046 * .5 * main.height / (2 * Math.tan(fov * Math.PI / 360)); U.cap.value = main.height * .012;          // clona o průměru 46 mm
      prep.uniforms.map.value = main.texture; prep.uniforms.texel.value.set(1 / main.width, 1 / main.height); draw(prep, half); gather.uniforms.map.value = half.texture; gather.uniforms.texel.value.set(1 / half.width, 1 / half.height); draw(gather, wide); U.blur_.value = wide.texture;
    },
    glsl: head,
    mix: 'if(lens_>0.){vec4 b=texture2D(blur_,u_);float k=smoothstep(.55,1.6,coc_(reach_(far_,u_)));c=mix(c,b.rgb,max(k,smoothstep(.12,.75,b.a)));}',
    materials: [meter, prep, gather],
  };
}
