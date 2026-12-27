import { L, calm, V, esc } from 'nl/core';
import * as T from '../vendor/three/three.js';

const {sin,cos,hypot,PI}=Math, tau=2*PI;
const file=n=>'media/camera/'+n+'?v='+V;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const vec=(...a)=>new T.Vector3(...a);

// Camera at the origin looking west. The terrain continues below the water.
export function valley(scene,d,images,sky,time) {
  let seed=d.seed;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const channel=x=>-10+.27*x+2.1*sin(x*.14);
  const bank=(x,z)=>Math.abs(z-channel(x))-5-.43*sin(.7*x)-.18*cos(1.7*x+z);
  function height(x,z){
    const b=bank(x,z);
    return clamp(b*.29,-.9,1.08)+(.07*sin(x*.58)+.05*cos(z*.74+x)+.036*sin(x*3+z*2))+
      clamp((b-8)/18,0,1)*(.25*sin(x*.14+z*.13)+.18*cos(z*.32))+
      Math.max(0,hypot(x,z)-56)*.026*(1+.6*sin(.06*x+.08*z));
  }
  const eye=height(0,0)+1.62;
  function mesh(g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o;
  }
  // Sample the upper hemisphere of Quarry 01 (Radiance RGBE).
  let skyColor=vec(),peak=0,slope=0;
  for(let i=0;i<sky.length;i+=4){
    let f=2**(sky[i+3]-136),l=sky[i]*f;
    if(l>peak){peak=l;slope=(128-Math.floor(i/2048))*PI/256}
    if(l<10)skyColor.add(vec(sky[i],sky[i+1],sky[i+2]).multiplyScalar(f));
  }
  skyColor.normalize();
  const ambient=new T.HemisphereLight(new T.Color(...skyColor.toArray()),0xb39871,2.38);
  const sun=new T.DirectionalLight(0xffdfae,2.35);
  sun.position.set(-.86,Math.tan(slope),.51);
  scene.add(ambient,sun);
  scene.fog=new T.FogExp2(0xe5d6b7,.006);
  const [pano,surface,plant,hide]=images;
  plant.anisotropy=2;
  pano.minFilter=T.LinearFilter;pano.generateMipmaps=false;
  for(const t of images)t.colorSpace=T.SRGBColorSpace;
  const dome=mesh(new T.SphereGeometry(220,96,48),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{p:{value:pano},hdr:{value:new T.DataTexture(sky,512,128)},clock:time},
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
    varying vec3 v;uniform sampler2D p,hdr;uniform float clock;
    void main(){
      vec3 r=normalize(v);
      float u=atan(r.x,-r.z)/6.283185+.5;
      float h=asin(r.y);
      vec2 uv=vec2(u,.5+h*.73);
      uv.x+=sin(clock*.028)*.008*smoothstep(.15,.55,h)*(1.-smoothstep(.38,.48,abs(u-.5)));
      vec3 color=texture2D(p,uv).rgb;
      color=mix(color,texture2D(p,vec2(1.-u,uv.y)).rgb,.5*smoothstep(.46,.5,abs(u-.5)));
      vec4 a=texture2D(hdr,vec2(fract(u+.43),clamp(1.-h*.63662,0.,.999)));
      vec3 light=a.rgb*255.*exp2(a.a*255.-136.);
      gl_FragColor=vec4(mix(color,light/(light+.63),smoothstep(.38,.72,h)),1.);
      #include <colorspace_fragment>
    }`
  }),0,eye,0);
  dome.material.uniforms.hdr.value.needsUpdate=true;
  const shadows=[];
  const smoke=[];
  hide.wrapS=T.RepeatWrapping;
  hide.anisotropy=4;
  const tex=(x,y)=>{const a=surface.clone();a.offset.set(x+.005,y+.005);a.repeat.set(.49,.49);a.needsUpdate=true;return a};
  const bark=tex(0,0),gravel=tex(.5,0);
  const wood=new T.MeshLambertMaterial({map:bark,color:0xbba68c});
  const up=vec(0,1,0);
  function pole(a,b,r){
    const dir=b.clone().sub(a),center=a.clone().lerp(b,.5);
    const o=mesh(new T.CylinderGeometry(r*.6,r,dir.length(),6),wood,...center.toArray());
    o.quaternion.setFromUnitVectors(up,dir.normalize());
  }
  for(let i=0;i<d.count;i++){
    const angle=(i+.28*rand())*tau/d.count,rad=d.radius+rand()*2;
    const x=d.camp[0]+rad*cos(angle),z=d.camp[1]+rad*sin(angle),y=height(x,z);
    const r=2.1+rand()*.78,h=r*(1.46+rand()*.25),turn=(rand()-.5)*.33;
    shadows.push([x,z,r*1.25]);
    if(i===2||i===5)smoke.push(vec(x,y+h-.2,z-.38));
    const g=new T.CylinderGeometry(.24,r,h+.38,64,16,true),v=g.attributes.position;
    for(let j=0;j<v.count;j++){
      const a=Math.atan2(v.getX(j),v.getZ(j)),k=v.getY(j)/(h+.38)+.5;
      const scale=1+.018*cos(a*13)+.008*sin(a*37+k*2)+.005*sin(65*a+k*7);
      g.attributes.uv.setX(j,g.attributes.uv.getX(j)*2+i*.213);
      v.setXYZ(j,v.getX(j)*scale,v.getY(j),v.getZ(j)*scale-.41*k);
    }
    g.computeVertexNormals();
    const m=new T.MeshLambertMaterial({map:hide,side:T.DoubleSide,color:new T.Color().setScalar(.76+rand()*.52)});
    mesh(g,m,x,y+h/2-.19,z).rotation.y=turn;
    for(let j=0;j<13;j++){
      const a=j*tau/13+turn,extra=.14+rand()*.32;
      pole(vec(x+r*.96*sin(a),y-.26,z+r*.96*cos(a)),vec(x-extra*r*sin(a),y+h*(1+extra),z-.41-extra*r*cos(a)),.05);
    }
    for(const s of [-1,1]){
      const flap=new T.BufferGeometry();
      flap.setAttribute('position',new T.Float32BufferAttribute([0,h-1.42,.77,s*.94,h+.53,-.42,s*.2,h,-.33],3));
      flap.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,1,0,1],2));
      flap.computeVertexNormals();mesh(flap,m,x,y,z).rotation.y=turn;
    }
    const doorShape=new T.Shape();
    doorShape.moveTo(-.87,-1);doorShape.lineTo(-.71,.42);
    doorShape.quadraticCurveTo(-.24,1.35,.61,.58);
    doorShape.lineTo(.91,-1);doorShape.closePath();
    // Hide door covers hang at slightly different heights.
    const door=mesh(new T.ShapeGeometry(doorShape),new T.MeshLambertMaterial({color:i%3===0?0x704932:0x241a13,side:T.DoubleSide}),x+(r-.34)*sin(turn),y+.51,z+(r-.34)*cos(turn));
    door.rotation.order='YXZ';door.rotation.y=turn;door.rotation.x=-Math.atan((r+.17)/h);door.scale.set(.47,.84,1);
    const cover=mesh(new T.PlaneGeometry(.69,1.14,6,6),m);
    cover.rotation.copy(door.rotation);
    cover.position.copy(door.position).add(vec((i%3)*.18,.19+.05*(i%4),.065));
    cover.rotation.z=.1*(i%4)-.14;
    // Lacing pins along the overlap above the entrance.
    for(let j=0;j<9;j++){
      const high=1.38+j*.205,front=r-(r+.17)*(high+.34)/(h+.38)+.08;
      const center=vec(x+front*sin(turn),y+high,z+front*cos(turn));
      pole(center.clone().add(vec(-.105,0,0)),center.clone().add(vec(.105,.014,0)),.019);
    }
  }
  // Combine all poles into one draw call, retaining per-pole taper and grain.
  const poles=scene.children.filter(o=>o.material===wood);
  const merged=new T.BufferGeometry();
  for(const p of poles)p.updateMatrix();
  for(const key of ['position','normal','uv']){
    const a=[];
    for(const p of poles){
      if(key==='position')p.geometry.applyMatrix4(p.matrix);
      a.push(...p.geometry.attributes[key].array);
    }
    merged.setAttribute(key,new T.Float32BufferAttribute(a,key==='uv'?2:3));
  }
  let offset=0;
  merged.setIndex(poles.flatMap(p=>{
    const ids=Array.from(p.geometry.index.array,i=>i+offset);
    offset+=p.geometry.attributes.position.count;
    p.geometry.dispose();scene.remove(p);return ids;
  }));
  mesh(merged,wood);
  // Soft plumes drift in the same direction as the grass.
  for(const start of smoke){
    const puff=mesh(new T.PlaneGeometry(10,9),new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,
      uniforms:{clock:time,phase:{value:start.x}},
      vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;uniform float clock,phase;
      void main(){
        float y=st.y,t=y*15.-clock*1.32+phase;
        float x=st.x-.18-.62*y*y-.065*y*sin(t)-.028*y*cos(2.4*t);
        float w=.007+y*(.13+.042*sin(t*1.7));
        float a=exp(-x*x/(w*w))*(1.-smoothstep(.0,.97,y))*(.21+.068*cos(t*2.3));
        gl_FragColor=vec4(.83,.79,.70,a);
        #include <colorspace_fragment>
      }`
    }),start.x+3.2,start.y+4.5,start.z);
  }
  const foliage=[],coords=[],colors=[],motion=[],indices=[];
  function tuft(x,z,w,h,type){
    const dist=hypot(x,z),dx=-z/dist*w/2,dz=x/dist*w/2,y=height(x,z)-(type>=4?.74:type<2?.36:.075);
    const [l,b,r,t]=[[0,.271,.628,.5],[.644,.27,1,.5],[0,.01,.536,.22],[.54,.01,1,.221],[0,.505,.499,1],[.501,.505,1,1]][type];
    const k=foliage.length/3,flip=rand()<.5,phase=rand()*6,shade=(type===3?.34:.64)+rand()*.44;
    for(let i=0;i<4;i++){
      const side=i%2?1:-1,a=i>>1;
      foliage.push(x+side*dx+a*h*.10*sin(phase),y+a*h,z+side*dz);
      coords.push((i%2)^flip?l:r,a?t:b);
      colors.push(shade,shade,shade*(.77+rand()*.2));
      motion.push(phase,a*Math.min(.35,h*.15));
    }
    indices.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  for(let [x,z] of d.trees){
    const h=7+rand()*8;
    tuft(x,z,h*(.68+rand()*.56),h,[4,5,0,1][Math.abs(x+z)%4]); shadows.push([x,z,3]);
    for(let i=0;i<3;i++)tuft(x+rand()*7-3,z+rand()*2,2+rand()*4,3+rand()*5,[5,1,4,0][Math.floor(rand()*4)]);
  }
  for(let i=0;i<86;i++){
    const a=rand()*tau,r=68+rand()*21;
    tuft(r*cos(a),r*sin(a),4+rand()*6,3+rand()*6,rand()<.5?4:5);
  }
  for(let i=0;i<13600;i++){
    const a=rand()*tau,r=1.35+rand()**1.5*53,x=r*cos(a),z=r*sin(a);
    if(bank(x,z)<.57||hypot(x-d.camp[0],z-d.camp[1])<17)continue;
    const bush=rand()<.024&&r>4,h=(bush?.72:.27)*(.45+rand()*1.55)*(.84+.34*sin(x*1.52+sin(z*1.61)));
    if(r<8&&!bush)continue;
    tuft(x,z,h*(.41+rand()*1.15),h,bush?2:3);
  }
  const leaves=new T.BufferGeometry();
  for(let [n,a,s] of [['position',foliage,3],['uv',coords,2],['color',colors,3],['wind',motion,2]])leaves.setAttribute(n,new T.Float32BufferAttribute(a,s));
  leaves.setIndex(indices);
  const leaf=new T.MeshBasicMaterial({map:plant,vertexColors:true,side:T.DoubleSide,alphaTest:.24});
  leaf.onBeforeCompile=s=>{
    s.uniforms.clock=time;
    s.vertexShader='uniform float clock;attribute vec2 wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    vec3 transformed=position;
    float gust=.55+.35*sin(clock*.81-position.x*.27+position.z*.19);
    transformed.x+=wind.y*gust*(sin(clock*2.+wind.x)+.33*sin(clock*4.4+position.y*4.));
    transformed.z+=wind.y*.41*sin(clock*1.5+wind.x);`);
  };
  mesh(leaves,leaf);
  // Individual bent blades at the camera and along the near bank.
  const blades=[],tints=[],flex=[],faces=[];
  for(let i=0;i<5200;i++){
    const a=rand()*tau,r=1+rand()*13,X=r*cos(a),Z=r*sin(a);
    if(bank(X,Z)<.24)continue;
    const patch=.72+.27*sin(X*2+cos(Z*2))+.17*cos(Z*3);
    const h=(.19+rand()*.48)*patch;
    const tone=.48+rand()*.63;
    for(let j=0;j<8;j++){
      const x=X+rand()*.23,z=Z+rand()*.23,y=height(x,z)-.069;
      const k=blades.length/3,lean=(rand()-.41)*h,bend=rand()*.19;
      const w=.009+rand()*.009,H=h*(.55+rand()*.63);
      blades.push(x-w,y,z,x+w,y,z,x+lean*.28-w*.63,y+H*.61,z+bend*.31,
        x+lean*.28+w*.63,y+H*.61,z+bend*.31,x+lean,y+H,z+bend);
      faces.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);
      for(const f of [.13,.13,.61,.61,1]){
        tints.push(tone*f*.63,tone*f*.47,.11*f);
        flex.push(a*4,f*f*H*.33);
      }
    }
  }
  const grass=new T.BufferGeometry();
  grass.setAttribute('position',new T.Float32BufferAttribute(blades,3));
  grass.setAttribute('wind',new T.Float32BufferAttribute(flex,2));
  grass.setAttribute('color',new T.Float32BufferAttribute(tints,3));grass.setIndex(faces);
  const bladeMat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  bladeMat.onBeforeCompile=leaf.onBeforeCompile;
  mesh(grass,bladeMat);
  const land=new T.PlaneGeometry(240,240,350,350).rotateX(-PI/2),pos=land.attributes.position,tones=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);pos.setY(i,height(x,z));
    let light=1.06+.1*sin(x*.62+cos(z))+.08*sin(z*1.7);
    for(const [a,b,r] of shadows){
      let dx=x-a,dz=z-b;
      light*=1-.36*Math.exp(-(dx*dx+dz*dz)/(r*r*.74));
      light*=1-.72*Math.exp(-((dx*.53+dz*.85)**2+((dx*.85-dz*.53)-r)**2*.23)/(r*r));
    }
    tones.push(light,light,light);
  }
  land.setAttribute('color',new T.Float32BufferAttribute(tones,3));land.computeVertexNormals();
  const soil=new T.MeshLambertMaterial({map:surface,vertexColors:true});
  soil.onBeforeCompile=s=>s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    vec2 p=vMapUv*57.;
    vec2 uv=.006+.487*abs(fract(p*.5)*2.-1.);
    vec2 q=(vMapUv-.5)*240.;
    float dist=abs(-q.y+10.-.27*q.x-2.1*sin(q.x*.14));
    diffuseColor*=mix(texture2D(map,uv+vec2(.5,0.)),texture2D(map,uv+.5),smoothstep(5.,7.,dist+sin(q.x*2.)*.5));`);
  mesh(land,soil);
  const rocks=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),new T.MeshLambertMaterial({map:gravel}),320);
  const foam=[];
  for(let i=0;i<320;i++){
    const x=rand()*64-32,z=channel(x)+(rand()<.5?1:-1)*(i<12?4.22+rand()*.36:4.6+rand()*1.8);
    const r=i<12?.66:.04+rand()**3*.39,o=new T.Object3D();
    o.position.set(x,height(x,z),z);o.rotation.set(.3*rand(),rand()*6,.41*rand());o.scale.set(1.34*r,.74*r,r);
    o.updateMatrix();rocks.setMatrixAt(i,o.matrix);
    if(i<12)foam.push(vec(x,z,r));
  }
  scene.add(rocks);
  const river=new T.PlaneGeometry(200,14,140,1).rotateX(-PI/2);
  const rp=river.attributes.position;
  for(let i=0;i<rp.count;i++)rp.setZ(i,rp.getZ(i)+channel(rp.getX(i)));
  const water=mesh(river,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:time,mirror:{value:null},resolution:{value:new T.Vector2()},p:{value:pano},stones:{value:foam}},
    vertexShader:`varying vec3 q;void main(){q=position;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    fragmentShader:`
    varying vec3 q; uniform sampler2D mirror; uniform vec2 resolution; uniform float clock; uniform sampler2D p; uniform vec3 stones[12];
    float hash(vec2 p){return fract(sin(dot(mod(p,512.),vec2(23.61,81.97)))*4375.24);}
    float noise(vec2 p){
      vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      float y=q.z+10.-.27*q.x-2.1*sin(q.x*.14);
      vec2 u=vec2(q.x-clock*.76,y);
      float n=noise(u*vec2(2.,11.))+.42*noise(u*vec2(6.,19.)+clock*.61)-.71;
      vec3 view=normalize(q-cameraPosition);
      vec3 r=reflect(view,normalize(vec3(.085*n,1.,n*.21)));
      vec3 env=texture2D(p,vec2(.5+atan(r.x,-r.z)/6.283,.50+.73*abs(r.y))).rgb;
      vec2 uv=gl_FragCoord.xy/resolution;
      vec2 ripple=vec2(.014*n,.047*n+.007*noise(u*24.));
      vec3 reflected=texture2D(mirror,vec2(uv.x,1.-uv.y)+ripple).rgb;
      env=mix(env,reflected,.85);
      float edge=5.+.43*sin(.7*q.x)+.18*cos(1.7*q.x+q.z)-abs(y);
      vec3 c=mix(vec3(.027,.085,.068),env,.23+.69*pow(1.+view.y,4.));
      float foam=0.;
      for(int i=0;i<12;i++){
        vec2 delta=q.xz-stones[i].xy;
        float len=length(delta*vec2(.68,1.));
        foam+=(1.-smoothstep(.2,.76,len+n*.21))*smoothstep(.04,.44,n+.26);
      }
      c+=foam*.76+.5*smoothstep(.43,.64,n);
      gl_FragColor=vec4(c,.32+.65*smoothstep(0.,2.,edge));
      #include <colorspace_fragment>
    }`
  }));
  scene.userData.water=water;
  return eye;
}

function atmosphere(){
  const ctx=new AudioContext(),buf=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);
  const a=buf.getChannelData(0);
  for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
  for(const [hz,level,speed] of [[230,.17,.13],[1650,.038,.29],[4800,.013,.51]]){
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),wave=ctx.createOscillator(),mod=ctx.createGain();
    src.buffer=buf;src.loop=true;filter.type='bandpass';filter.frequency.value=hz;
    gain.gain.value=level;wave.frequency.value=speed;mod.gain.value=level*.46;
    wave.connect(mod).connect(gain.gain);wave.start();
    src.connect(filter).connect(gain).connect(ctx.destination);src.start(0,speed);
  }
  return ctx;
}

export async function visit(id){
  const root=document.createElement('dialog');
  root.className='lookout';
  let mirror,finish,engine,audio,frame,closed=false,sound=false;
  const done=new Promise(r=>finish=r),control=new AbortController();
  const listen=(target,type,fn)=>target.addEventListener(type,fn,{signal:control.signal,capture:type==='keydown'});
  const label=(a,b)=>esc(L([a,b]));
  const button=(key,title,icon)=>'<button data-cam="'+key+'" aria-label="'+title+'" title="'+title+'">'+icon+'</button>';
  root.innerHTML=`<canvas></canvas><strong>${label('Rekonstrukce','Reconstruction')}</strong>
  <div class="look-controls">
  ${button('sound',label('Zvuk přírody','Nature sounds'),'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 9h4l5-4v14l-5-4H3Z M15 8q4 4 0 8 M18 5q7 7 0 14"/><path class="mute" d="M3 2L22 22"/></svg>')}
  ${button('save',label('Uložit snímek','Save view'),'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/></svg>')}
  ${button('zoom',label('Přiblížení','Zoom'),'+')}
  ${button('exit',label('Zavřít','Close'),'×')}</div>
  <footer><small>${label('Načítám krajinu…','Loading landscape…')}</small></footer>`;
  document.body.append(root);root.showModal();root.tabIndex=-1;root.focus();
  const canvas=root.querySelector('canvas'),foot=root.querySelector('footer');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.08,300),time={value:0};
  const textures=new Set();
  function close(){
    if(closed)return;
    closed=true;control.abort();cancelAnimationFrame(frame);audio?.close();
    scene.traverse(o=>{
      o.geometry?.dispose();if(o.isInstancedMesh)o.dispose();
      if(o.material?.map)textures.add(o.material.map);
      if(o.material?.uniforms?.hdr)textures.add(o.material.uniforms.hdr.value);
      o.material?.dispose();
    });
    mirror?.dispose();textures.forEach(t=>t.dispose());engine?.dispose();engine?.forceContextLoss();
    root.close();root.remove();finish();
  }
  let yaw=0,pitch=-.105,az=0,el=pitch,zoom=false,drag,quality=Math.min(devicePixelRatio,1.65),prev=0,frames=0,total=0;
  const reduce=calm();
  function resize(){
    camera.aspect=root.clientWidth/root.clientHeight;
    camera.fov=(camera.aspect<1?68:48)*(zoom?.64:1);
    camera.updateProjectionMatrix();
    engine?.setPixelRatio(quality);engine?.setSize(root.clientWidth,root.clientHeight,false);
  }
  // The viewpoint is fixed. Refresh the reflected view only on rotation or resize.
  const reflectedCamera=new T.PerspectiveCamera();
  let lastView='';
  function reflectBanks(){
    const water=scene.userData.water;
    const key=[yaw.toFixed(3),pitch.toFixed(3),camera.fov,canvas.width,canvas.height].join('/');
    if(key===lastView)return;
    lastView=key;
    mirror??=new T.WebGLRenderTarget(640,384);
    reflectedCamera.copy(camera);
    reflectedCamera.position.y*=-1;
    reflectedCamera.rotation.set(-pitch,-yaw,0,'YXZ');
    water.visible=false;
    engine.setRenderTarget(mirror);
    engine.render(scene,reflectedCamera);
    engine.setRenderTarget(null);
    water.visible=true;
    water.material.uniforms.mirror.value=mirror.texture;
    water.material.uniforms.resolution.value.set(canvas.width,canvas.height);
  }
  function tick(now){
    if(closed||document.hidden)return;
    const dt=Math.min(.12,(now-prev)/1000);prev=now;
    total+=dt;frames++;
    if(frames>=45){
      if(total>45/(innerWidth<800?29:51)&&quality>.72){quality*=.81;resize()}
      total=frames=0;
    }
    time.value+=dt*(reduce?.06:1);
    const f=reduce?1:1-Math.exp(-dt*13);
    yaw+=(az-yaw)*f;pitch+=(el-pitch)*f;
    camera.rotation.set(pitch,-yaw,0,'YXZ');
    reflectBanks();engine.render(scene,camera);frame=requestAnimationFrame(tick);
  }
  listen(window,'resize',resize);
  listen(window,'hashchange',close);
  listen(root,'cancel',e=>{e.preventDefault();close()});
  listen(window,'keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return}
    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();e.stopPropagation();
    az+=({'ArrowRight':.16,'ArrowLeft':-.16}[e.key]||0);
    el=clamp(el+({'ArrowUp':.1,'ArrowDown':-.1}[e.key]||0),-1.23,1.35);
  });
  listen(canvas,'pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,az,el]});
  listen(canvas,'lostpointercapture',()=>drag=null);
  listen(canvas,'pointermove',e=>{
    if(!drag)return;
    const k=camera.fov*.018/root.clientHeight;
    az=drag[2]+(drag[0]-e.clientX)*k;el=clamp(drag[3]+(e.clientY-drag[1])*k,-1.23,1.35);
  });
  listen(root,'click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.cam==='exit')return close();
    if(b.dataset.cam==='save'){
      if(!engine)return;
      engine.render(scene,camera);
      const shot=document.createElement('canvas');
      shot.width=canvas.width;shot.height=canvas.height;
      const ctx=shot.getContext('2d'),size=Math.max(12,Math.min(shot.width/26,shot.height/23));
      ctx.drawImage(canvas,0,0);ctx.fillStyle='rgba(12,36,32,.84)';
      ctx.fillRect(0,shot.height-size*2.35,shot.width,size*2.35);
      ctx.font='bold '+size+'px sans-serif';ctx.fillStyle='#ffe2a0';
      ctx.fillText(label('Rekonstrukce · Lakotové','Reconstruction · Lakota'),size,shot.height-size*.83);
      shot.toBlob(blob=>{
        if(!blob||closed)return;
        const a=document.createElement('a');
        a.download='Native-Land-'+id+'.jpg';a.href=URL.createObjectURL(blob);
        a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      },'image/jpeg',.94);
      return;
    }
    if(b.dataset.cam==='zoom'){zoom=!zoom;b.textContent=zoom?'−':'+';resize();return}
    audio??=atmosphere();sound=!sound;
    b.setAttribute('aria-pressed',String(sound));sound?audio.resume():audio.suspend();
  });
  listen(document,'visibilitychange',()=>{
    cancelAnimationFrame(frame);
    if(document.hidden)audio?.suspend();
    else {if(sound)audio?.resume();if(engine)frame=requestAnimationFrame(tick)}
  });
  async function load(){
    const d=(await (await fetch('data/scenes.json?v='+V,{signal:control.signal})).json())[id];
    foot.innerHTML='<h2>'+esc(L(d.title))+'</h2><b>'+esc(L(d.place))+'</b><p>'+esc(L(d.note))+'</p>';
    const gl=canvas.getContext('webgl2',{antialias:true});
    if(!gl)throw Error('WebGL');
    const loader=new T.TextureLoader();
    const [sky,...images]=await Promise.all([
      fetch(file('sky.rgbe'),{signal:control.signal}).then(r=>r.arrayBuffer()),
      ...[d.panorama,'surfaces','grove','hide'].map(async n=>{
        const t=await loader.loadAsync(file(n+'.webp'));textures.add(t);return t;
      })
    ]);
    if(closed)return;
    engine=new T.WebGLRenderer({canvas,context:gl,antialias:true});
    camera.position.y=valley(scene,d,images,new Uint8Array(sky),time);
    resize();frame=requestAnimationFrame(tick);
  }
  load().catch(()=>{
    if(closed)return;
    canvas.hidden=true;root.style.backgroundImage='url('+file(id+'.webp')+')';
    root.querySelector('[data-cam=zoom]').hidden=true;
    root.querySelector('[data-cam=save]').hidden=true;
    foot.insertAdjacentHTML('beforeend','<small>'+label('Statický pohled','Still view')+'</small>');
  });
  return done;
}
