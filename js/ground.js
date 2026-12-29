/* Povrch země na telefonu: kamera stojí na místě a země se nehýbe, a tak se její barva, stíny i odražené světlo spočítají jednou při načtení, dokola a v rozlišení displeje.
   Za běhu se už jen čte hotový obrázek (vodorovně směr, svisle úhel pod obzorem) a přidá se to, co se mění: stíny mraků a zvířat, stopy kopyt, síť světla pod vodou a mihotání ohně.
   Dřív se to všechno počítalo znovu pro každý bod v každém snímku a zabíralo to skoro polovinu času. */
import * as T from '../vendor/three/three.js';

const { PI, min, max, round, ceil } = Math, COLS = 8;

/* zápis barvy do osmi bitů: tmavá místa jemně, jasná se stlačí; drobný šum schová stupně. V průhlednosti je, jaká část světla je přímo ze slunce. */
const PACK = 'vec4 pack_(vec3 c,float a){c*=EXPO;c=pow(c/(1.+c),vec3(1./2.2));float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;return vec4(c+n/255.,a);}';
const OPEN = 'vec3 open_(vec3 c){c=min(pow(c,vec3(2.2)),vec3(.985));return c/(1.-c)/EXPO;}';

/* low, high = od jakého do jakého úhlu země sahá (stupně); expo = expozice scény, aby se využil celý rozsah;
   dress(úpravy) = přesný materiál země s jiným umístěním a výstupem; slow = to, co se počítá pořád (posun sítě u nohou, síť světla na dně) */
export function ground({ fine, size, renderer, scene, keep, sun, lamps, ember, low, high, most, expo, eye, dress, moving, herd, FEET, CLOUD, uniforms }) {
  /* kolik bodů má celý kruh, aby jeden bod obrázku odpovídal bodu displeje (telefon na výšku vidí 62° na výšku) */
  const wide = min(most, globalThis.nlWide ?? max(8192, min(10240, ceil(size / 1.2017 * 2 * PI / 1024) * 1024))), tall = min(most, ceil((high - low) / 360 * wide)), tw = wide / COLS;
  const flat = (w, h, o) => new T.WebGLRenderTarget(w, h, { wrapS: T.RepeatWrapping, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...o });
  const whole = keep(flat(wide, tall)), glow = lamps.length ? keep(flat(1024, 256, { type: T.HalfFloatType, depthBuffer: true })) : null;
  const E = `const float EXPO=${expo.toFixed(3)};`, cut = { value: new T.Vector4(1, 1, 0, 0) }, warm = { value: 0 }, base = { value: null }, where = `vec2(uv.x,(degrees(atan(vW.y-${eye.toFixed(5)},length(vW.xz)))-(${low.toFixed(3)}))/${(high - low).toFixed(3)})`;
  const bake = dress({ vertex: 'uniform vec4 cut;', place: `gl_Position=vec4(${where}*cut.xy+cut.zw,distance(vW,vec3(0.,${eye.toFixed(5)},0.))/260.*2.-1.,1.);`,
    pars: `${E}${PACK}${OPEN}uniform sampler2D base;uniform float warm;`, uniforms: { cut, warm, base },
    out: `if(warm>.5){vec4 b=texture2D(base,gl_FragCoord.xy/vec2(1024.,256.));gl_FragColor=vec4(min((reflectedLight.directDiffuse+reflectedLight.directSpecular)/max(open_(b.rgb)*(1.-b.a),vec3(.00002)),vec3(4000.)),1.);}
      else{const vec3 Y=vec3(.3,.6,.1);gl_FragColor=pack_(gl_FragColor.rgb,clamp(dot(reflectedLight.directDiffuse+reflectedLight.directSpecular,Y)/max(dot(gl_FragColor.rgb,Y),.00001),0.,1.));}` });
  const live = keep(new T.ShaderMaterial({ uniforms: { ...uniforms, whole: { value: whole.texture }, glow: { value: glow?.texture ?? null }, flick: { value: 1 } },
    vertexShader: `varying vec2 at_;varying float vC;varying vec3 vW,vS;uniform mat4 shadeM;uniform float clock;${moving.vertex}${CLOUD}
      void main(){vec3 transformed=position;${moving.begin}vW=transformed;at_=${where};vC=cloudLit(vW.xz);vS=(shadeM*vec4(vW,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `#include <packing>
      ${E}${OPEN}varying vec2 at_;varying float vC;varying vec3 vW,vS;uniform sampler2D whole,glow,herd;uniform vec4 crop,feet[${FEET}];uniform float flick,clock;${moving.pars}
      vec2 disk(int i,float n,float a){float r=sqrt((float(i)+.5)/n),t=float(i)*2.3999632+a;return r*vec2(cos(t),sin(t));}
      float herdS(vec3 c){${herd}}
      void main(){vec4 a=texture2D(whole,at_);vec3 c=open_(a.rgb);float lit=vC;
        if(crop.z!=0.){vec2 q=(vS.xy-crop.xy)*crop.zw;if(min(q.x,q.y)>-.1&&max(q.x,q.y)<1.1){lit*=herdS(vS);for(int i=0;i<${FEET};i++)if(feet[i].z!=0.||feet[i].w!=0.){vec2 e=vW.xz-feet[i].xy,f=feet[i].zw;float s=dot(e,f),b=dot(e,vec2(-f.y,f.x));c*=1.-.5*exp(-(s*s*2.2+b*b*9.));}}}          // zvířata: stín a stopy jen tam, kde stádo je
        ${moving.color}
        vec3 o=c*(1.-a.a*(1.-lit));${glow ? 'o+=c*(1.-a.a)*texture2D(glow,at_).rgb*flick;' : ''}gl_FragColor=vec4(o,1.);}` }));
  const cam = new T.PerspectiveCamera(), meshes = []; cam.position.y = eye; cam.layers.set(5); cam.updateMatrixWorld();          // vrstva 5 = kreslení do obrázku
  let twins = [];
  function shoot(to, u, v, us, vs, which) {
    const lights = [sun, ...lamps], was = lights.map((l) => l.intensity); lights.forEach((l, i) => { l.layers.enable(5); if (i) l.intensity = warm.value ? ember : 0; else if (warm.value) l.intensity = 0; });
    twins.forEach((o, i) => { o.visible = which(i); }); cut.value.set(2 / us, 2 / vs, -1 - 2 * u / us, -1 - 2 * v / vs); renderer.setRenderTarget(to); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
    lights.forEach((l, i) => { l.intensity = was[i]; l.layers.disable(5); }); twins.forEach((o) => { o.visible = false; });
  }
  return {
    live, bake, size: [wide, tall],
    /* výseč země: za běhu s hotovým obrázkem, vedle ní neviditelné dvojče s přesným materiálem pro výpočet */
    take(mesh) { meshes.push(mesh); const o = new T.Mesh(mesh.geometry, bake); o.frustumCulled = false; o.receiveShadow = true; o.layers.set(5); o.visible = false; scene.add(o); twins.push(o); },
    flicker(v) { live.uniforms.flick.value = v; },
    /* celé okolí pod mlhou, po dílech; mezi nimi se mlha stihne překreslit */
    async fill(wait) {
      const rows = ceil(tall / 640), th = ceil(tall / rows), t = flat(tw, th, { depthBuffer: true, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), plain = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      /* čtení mezi body obrázku kresbu nepatrně změkčí: předem se o stejný díl doostří, za běhu to nic nestojí */
      const pane = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: { map: { value: t.texture } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `uniform sampler2D map;vec4 g(ivec2 o){return texelFetch(map,clamp((ivec2(gl_FragCoord.xy)%ivec2(${tw},${th}))+o,ivec2(0),ivec2(${tw - 1},${th - 1})),0);}
          bool no(vec4 v){return v.r+v.g+v.b<.0001;}vec4 s(ivec2 o,vec4 m){vec4 v=g(o);return no(v)?m:v;}
          void main(){vec4 m=g(ivec2(0));
            if(no(m)){for(int i=1;i<9;i++){m=g(ivec2(0,-i));if(no(m))m=g(ivec2(i,0));if(no(m))m=g(ivec2(-i,0));if(!no(m))break;}gl_FragColor=m;return;}          // nad hranou kopce: barva země pod ní, jinak by na obzoru prosvítala černá čára
            vec4 a=s(ivec2(1,0),m),b=s(ivec2(-1,0),m),c=s(ivec2(0,1),m),d=s(ivec2(0,-1),m);vec3 lo=min(m.rgb,min(min(a.rgb,b.rgb),min(c.rgb,d.rgb))),hi=max(m.rgb,max(max(a.rgb,b.rgb),max(c.rgb,d.rgb)));gl_FragColor=vec4(clamp(m.rgb+(m.rgb*4.-a.rgb-b.rgb-c.rgb-d.rgb)*.22,lo*.94,hi*1.04),m.a);}` })), room = new T.Scene(); pane.frustumCulled = false; room.add(pane);
      renderer.setRenderTarget(whole); renderer.clear();
      for (let i = 0; i < COLS; i++) {
        for (let j = 0; j < rows; j++) { const h = min(th, tall - j * th); shoot(t, i / COLS, j * th / tall, 1 / COLS, th / tall, (k) => k === i); whole.viewport.set(i * tw, j * th, tw, th); whole.scissor.copy(whole.viewport); renderer.autoClear = false; renderer.setRenderTarget(whole); renderer.render(room, plain); renderer.setRenderTarget(null); renderer.autoClear = true; }
        await wait();
      }
      t.dispose(); pane.geometry.dispose(); pane.material.dispose(); whole.viewport.set(0, 0, wide, tall); whole.scissor.copy(whole.viewport); if (glow) { warm.value = 1; base.value = whole.texture; shoot(glow, 0, 0, 1, 1, () => true); warm.value = 0; base.value = null; }
      twins.forEach((o) => scene.remove(o)); twins = []; bake.dispose();
    },
    /* přiblížení dalekohledem: drobnosti, které už v obrázku nejsou, se počítají v každém bodě přesně (fine = původní materiál) */
    on: false, exact(on) { for (const o of meshes) o.material = on ? fine : live; },
    spare() { const s = new T.Scene(), o = new T.Mesh(meshes[0].geometry, fine); o.receiveShadow = true; s.add(o); return s; },
  };
}
