/* Letecká úroveň detailu osady. Stejný půdorys v metrech jako v homes.js.
   Osy v letu jsou východ, sever, výška. V paměti je jediná nejbližší osada. */
import { D, V } from 'nl/core';
import { program, mx, my } from 'nl/land';

const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 paint;
uniform mat4 VP;
uniform vec4 site;
out vec3 p,albedo,local;
void main(){
  local=point; p=point+site.xyz; albedo=paint;
  gl_Position=VP*vec4(p,1.);
}`;
const fragment = (air) => `#version 300 es
precision highp float;
in vec3 p,albedo,local;
out vec4 o;
${air}
void main(){
  vec3 n=normalize(cross(dFdx(local),dFdy(local)));
  float light=max(0.,dot(n,sunD));
  float detail=texture(grain,(local.xy+local.zz)*.14).r;
  vec3 col=albedo*(.86+.28*detail)*(SUN*light+AMB*(.71+.28*n.z));
  col*=mix(.48,1.,smoothstep(0.,.85,local.z));
  o=vec4(film(mix(col,haze(normalize(p)),air(length(p),p.z))),1.);
}`;

// Jemný kouř od ohnišť, v pohledu shora ukazuje směr proudění.
// Jediná dávka průhledných částic, bez zápisu do hloubkové mapy.
const plumeV = `#version 300 es
uniform vec4 site;
uniform mat4 VP;
uniform vec2 fires[2];
uniform float time;
out vec2 uv;
out float opacity;
void main(){
  int i=gl_InstanceID/24;
  float t=fract(float(gl_InstanceID%24)/24.+time*.13+.37*float(i));
  float a=time-7.69*t+float(i)*3.;
  float size=.24+t*(1.63+.35*sin(a*2.7));
  uv=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec3 right=normalize(vec3(VP[0].x,VP[1].x,VP[2].x));
  vec3 up=normalize(vec3(VP[0].y,VP[1].y,VP[2].y));
  vec3 p=site.xyz+vec3(fires[i],.45);
  p+=vec3(t*(5.6*t+.65*sin(1.7*a)),t*(1.5+sin(a*1.3)),8.*t);
  opacity=.23*smoothstep(0.,.09,t)*pow(1.-t,1.35);
  gl_Position=VP*vec4(p+(uv.x*right+uv.y*up)*size,1.);
}`;
const plumeF = `#version 300 es
precision highp float;
in vec2 uv;
in float opacity;
uniform float mist;
out vec4 o;
void main(){
  float a=max(0.,1.-dot(uv,uv));
  o=vec4(.91,.859,.76,opacity*a*a*(1.-mist));
}`;

const { cos, sin, hypot, max, PI } = Math;
const earth = [.19,.105,.052], wood = [.11,.057,.027], dark = [.016,.009,.006];
const tone = (c, a) => c.map(v => v * a);
// Keře, trsy, palmy a kaktusy ze stejných skenů jako v osadě.
// Z vysokého úhlu má nízký trs pořád objem, vysoká rostlina se zkracuje.
const herbV = `#version 300 es
layout(location=2) in vec2 k;
layout(location=0) in vec4 bed;
layout(location=1) in vec4 dye;
uniform vec4 site;
uniform mat4 VP;
uniform float time;
uniform highp sampler2D tracks;
out vec2 uv;
out vec3 p,tint;
out float light;
void main(){
  vec3 root=site.xyz+vec3(bed.xy,0.);
  vec3 r=length(root.xy)<.001?vec3(1.,0.,0.):normalize(vec3(root.y,-root.x,0.));
  float h=bed.w, w=abs(bed.z);
  vec3 v=normalize(root+vec3(0.,0.,.5*h));
  vec3 up=cross(r,v);
  float thick=min(1.,w/h);
  float extent=length(vec2(h*length(v.xy),min(w,1.3*h)*v.z));
  int i=int(dye.w);
  // Poryv postupuje celým porostem ve světových souřadnicích,
  // základy zůstávají pevné i při kroužení kamery.
  float gust=sin(time*1.48-bed.x*.36-bed.y*.11)+.54*sin(time*2.7-bed.y*.6+bed.x*.14);
  float sway=thick*.016*h*k.y*k.y*(.72+gust);
  float fade=1.-smoothstep(340.,620.,length(root));
  p=root+vec3(sway,.31*sway,.46*h)*fade+(r*(k.x-.5)*bed.z+up*(k.y-.5)*extent)*fade;
  uv=(vec2(i%8,i/8)+(vec2(k.x,1.-k.y)*128.+8.)/144.)/8.;
  // Využij už spočítané stíny střech a korun, včetně stínu uvnitř trsu.
  float shade=textureLod(tracks,bed.xy/192.+.5,1.5).g;
  tint=dye.rgb*(1.-.55*shade);light=k.y;
  gl_Position=VP*vec4(p,1.);
}`;
const herbF = air => `#version 300 es
precision highp float;
uniform sampler2D herbs;
in vec2 uv;
in vec3 p,tint;
in float light;
out vec4 o;
${air}
void main(){
  vec4 a=texture(herbs,uv,-.55);
  float alpha=smoothstep(.22,.62,a.a);
  if(alpha<.08)discard;
  // Mip úrovně se počítají s přednásobeným krytím. Bez dělení by tenké
  // větve na dálku zčernaly kvůli průhledným sousedním bodům.
  vec3 leaf=min(vec3(1.),a.rgb/max(.23,a.a));
  vec3 c=leaf*leaf*tint*(AMB+SUN*(.14+.39*light))*mix(.55,1.,light);
  c+=vec3(.024,.024,.009)*(.55+.45*light);
  o=vec4(film(mix(c,haze(normalize(p)),air(length(p),p.z))),alpha);
}`;

// Tráva z jednotlivých ohnutých stébel. Trs se v terénu pootočí podle
// svého semínka, ne podle kamery. Upatí drží na místě i v poryvu.
const grassV=`#version 300 es
layout(location=0) in vec4 bed;
layout(location=1) in vec4 dye;
layout(location=2) in vec4 blade;
uniform vec4 site;
uniform mat4 VP;
uniform float time;
uniform highp sampler2D tracks;
out vec3 p,reflectance;
void main(){
  vec3 root=site.xyz+vec3(bed.xy,0.);
  float a=dye.w,c=cos(a),s=sin(a);
  float fade=1.-smoothstep(80.,160.,length(root));
  float gust=sin(time*1.48-bed.x*.36-bed.y*.11)+.54*sin(time*2.7-bed.y*.6+bed.x*.14);
  vec2 foot=mat2(c,s,-s,c)*blade.xy*bed.z;
  float lean=bed.w*blade.z*blade.z*(.08+.115*gust);
  p=root+vec3(foot+vec2(lean,lean*.33),blade.z*bed.w-.026)*fade;
  float shadow=textureLod(tracks,bed.xy/192.+.5,1.8).g;
  reflectance=vec3(.184,.172,.074)*dye.rgb*blade.w*(1.-.56*shadow);
  gl_Position=VP*vec4(p,1.);
}`;
const grassF=air=>`#version 300 es
precision highp float;
in vec3 p,reflectance;
out vec4 o;
${air}
void main(){
  vec3 col=reflectance*(AMB+SUN*.40);
  o=vec4(film(mix(col,haze(normalize(p)),air(length(p),p.z))),1.);
}`;

function blades(gl,small){
  const vertices=[], indices=[];
  for(let i=0;i<(small ? 10 : 16);i++){
    const a=2.399963*i, r=.055+.32*Math.sqrt((i*7%17)/17);
    const u=cos(a),v=sin(a), h=.71+.24*cos(i*7.7)-.32*r;
    const k=vertices.length/4, brightness=.94+.30*sin(i*1.34);
    const point=(t,w)=>{
      const d=r+.12*t*t;
      vertices.push(u*d-v*w,v*d+u*w,h*t,brightness*(.32+.92*t));
    };
    point(0,-.021);point(0,.021);point(.57,-.014);point(.57,.014);point(1,0);
    indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);
  }
  const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer(),seeds=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER,seeds);
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);gl.vertexAttribDivisor(i,1);
  }
  gl.bindVertexArray(null);
  return {vao,seeds,count:indices.length,dispose(){
    gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteBuffer(ib);gl.deleteBuffer(seeds);
  }};
}

// Stejné souřadnice břehů jako u kamery. Úzký pás topolů a vrb
// sleduje meandr, na pobřeží zůstane strana obrácená k moři prázdná.
function margin(scene, x, z) {
  const w=scene.water;
  if (!w) return 26;
  const a=w.a??1;
  if(w.k==='river'){
    const u=x*.045+.15,v=x*.12+1;
    const mid=w.z+a*(4.6*sin(u)+1.3*sin(v));
    return Math.abs(z-mid)/hypot(1,a*(.207*cos(u)+.156*cos(v)))-w.w*(1+(.6*sin(x*.21+2)+.35*sin(x*.53))/4.5);
  }
  const along=x*cos(w.t)+z*sin(w.t);
  return w.d+a*(2.6*sin(along*.05+scene.seed)+1.1*sin(along*.13+1))-x*sin(w.t)+z*cos(w.t);
}

// Vysoké stromy používají více pohledů z woods.js. Ostatní rostliny
// i stíny korun jsou v jedné textuře (scripts/fly/flora.cjs).
const trees={fir_a:0,fir_b:1,fir_c:1,firs_a:0,firs_c:1,pine_a:2,pine_b:2,aspen:3,maple:4,oak:5,cotton:5,willow:4};
const heights=[18.874,13.991,20.317,14.067,15.462,13.954];
// Počet stromů, skupin podrostu a skupin bylin na viditelném okraji osady.
const cover={
  woods:[58,100,56], boreal:[66,70,46], rain:[73,118,45], pines:[51,90,54],
  south:[56,76,61], swamp:[41,78,43], oaks:[34,65,57], maize:[43,72,48],
  plains:[27,94,68], steppe:[22,79,59], basin:[10,75,29], agaves:[13,58,27],
  desert:[0,82,9], canyon:[4,77,12], tundra:[12,61,24], ice:[13,10,0]
};
// Trsy seskupené do ostrůvků. Výška, barva a hustota přímo z d.grass
// z osady. Na cestách zůstane holá zem, na vlhkém břehu delší zelená stébla.
function meadow(scene, grass, extent, lots, rand, ctx, flora, herbs) {
  const {n=1,h=1,from=1.5,wet=.6,green=0,dry=[1.34,1.24,1],lush=[.70,1.09,.66]}=grass;
  if(!n)return;
  const [cx,cz]=scene.camp;
  const clamp=x=>Math.max(0,Math.min(x,1));
  // Vyšlapané přístupy od dveří k ohništi a středu osady.
  const paths=scene.homes.map(([,x,z])=>{
    const a=x-cx,b=cz-z,l=max(.01,hypot(a,b));
    return [a/l,b/l,l];
  });
  const sparse=n<.3, amount=Math.min(620,Math.round(n*extent*12));
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=0;i<amount;i++){
    const a=rand()*2*PI,r=extent*Math.sqrt(rand()),x=r*cos(a),y=r*sin(a);
    const bank=margin(scene,cx+x,cz-y);
    if(bank<from || r<scene.radius*.35)continue;
    const humid=clamp(1-bank/13);
    const vigour=clamp(rand()*.7+humid*wet+green);
    const dir=rand()*PI, count=4+Math.floor(rand()*10+humid*7);
    for(let j=0;j<count;j++){
      const along=(rand()-.5)*6,side=(rand()-.5)*2.8;
      const u=x+cos(dir)*along-sin(dir)*side,v=y+sin(dir)*along+cos(dir)*side;
      const d=hypot(u,v), room=clamp((d-scene.radius*.40)/(scene.radius*.82));
      const edge=clamp((extent-d)/6);
      if(!edge || rand()>room*room+.05 || margin(scene,cx+u,cz-v)<from)continue;
      if(lots.some(([l,m,w])=>(l-u)**2+(m-v)**2<(w+.25)**2))continue;
      if(d<scene.radius+6 && paths.some(([l,m,w])=>u*l+v*m>0 && d<w && Math.abs(u*m-v*l)<1.07))continue;
      const s=(.63+.49*rand())*(.62+.38*edge)*(.63+.37*room);
      const H=h*(.34+rand()*.45)*s*(1+.19*humid), W=(1.03+.93*rand())*s;
      const f=clamp(vigour+rand()*.28-.22), k=(.54+rand()*.36)*(.83+.17*edge);
      const channel=i=>k*(dry[i]*(1-f)+lush[i]*f);
      herbs.push(u,v,W*(rand()<.5?1:-1),H,channel(0),channel(1),channel(2),rand()*PI*2);
      const span=W*(sparse ? .50 : .71);
      ctx.globalAlpha=.22+.35*f;
      ctx.drawImage(flora.under,u-span,v-span,span*2,span*2);
    }
  }
  ctx.restore();
}

function vegetation(scene, rules, radius, sun, ctx, flora, lots, grass) {
  let seed=scene.seed|0;
  const rand=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296;};
  const {book,names,shade}=flora;
  const [cx,cz]=scene.camp, grove=[], herbs=[], stems=[];
  const extent=Math.min(70,radius+22), arid=['basin','canyon','desert','agaves'].includes(scene.land);
  const sx=-sun[0]/sun[2], sy=-sun[1]/sun[2], angle=Math.atan2(sy,sx);
  function put(p,x,y,scale,tree){
    const [left,right,,top]=book[p], i=names.indexOf(p);
    const h=top*scale, w=(right-left)*scale;
    if(tree && p in trees) grove.push(x,y,h/heights[trees[p]],trees[p]);
    else {
      const t=(.49+rand()*.23)*(arid ? .91 : 1);
      herbs.push(x,y,w*(rand()<.5?1:-1),h,t*(arid ? 1.19 : 1),t,t*(arid ? .77 : .87),i);
    }
    // Skutečný obrys v úhlu slunce a měkký kontaktní stín u kořenů.
    ctx.save();ctx.translate(x,y);ctx.rotate(angle+PI/2);
    ctx.globalAlpha=tree ? .67 : .57;
    const reach=h*hypot(sx,sy);
    ctx.drawImage(shade,i%8*144+8,(i>>3)*144+8,128,128,-w/2,-reach,w,reach);
    ctx.fillStyle='#00ffb0';ctx.globalAlpha=tree ? .20 : .31;
    ctx.beginPath();ctx.ellipse(.09*h,0,w*.45,w*.35,0,0,2*PI);ctx.fill();
    ctx.restore();
    // Širší, měkká stopa trsu v modrém kanálu sjednotí barvu podrostu a půdy.
    ctx.save();ctx.globalCompositeOperation='lighter';
    const size=tree ? w*.65 : Math.min(3,w*1.1);
    ctx.drawImage(flora.under,x-size,y-size,size*2,size*2);
    ctx.restore();
  }
  // Kukuřice a agáve mají v datech osady přesnou polohu i natočení záhonů.
  // Ponecháme kolem nich místo, aby je nepřerostly koruny stromů.
  const beds=[];
  for(const s of rules){
    if(!s.field)continue;
    const [x,z,width,depth,turn=0,gap=1.1]=s.field, c=cos(turn), t=sin(turn);
    for(let i=-width/2;i<=width/2;i+=gap)for(let j=-depth/2;j<=depth/2;j+=gap){
      const a=i+(rand()-.5)*.36, b=j+(rand()-.5)*.36;
      const u=x-cx+a*c+b*t, v=cz-z+a*t-b*c;
      if(hypot(u,v)>extent || margin(scene,cx+u,cz-v)<.5)continue;
      if(lots.some(([l,m,r])=>hypot(u-l,v-m)<r*.82))continue;
      put(s.p,u,v,.82+rand()*.30,false);
    }
    beds.push([x-cx,cz-z,hypot(width,depth)*.5]);
  }
  lots.push(...beds);
  const groups=[[],[],[]];
  for(const s of rules){
    if(!s.n || !s.r || !book[s.p] || s.p==='dead')continue;
    const layer=s.p in trees || /^(sabal|palm|isl)/.test(s.p)?0:s.drift?2:1;
    // Hustotu bereme z plochy výseče u kamery, ne z počtu v celém vzdáleném lese.
    const [lo,hi]=s.r;
    if(lo>extent+hypot(cx,cz)+16 || hi<12)continue;
    const weight=s.n/Math.max(950,hi*hi-lo*lo)*(layer===1 && book[s.p][3]>1.2 ? 2.3 : 1);
    groups[layer].push({s,weight});
  }
  for(const [layer,group] of groups.entries()){
    if(!group.length)continue;
    const tree=layer===0, flowers=layer===2, target=cover[scene.land][layer];
    const total=group.reduce((v,r)=>v+r.weight,0);
    let made=0;
    for(let n=0;n<target*20 && made<target;n++){
      let roll=rand()*total;
      const s=(group.find(r=>(roll-=r.weight)<=0)||group.at(-1)).s;
      const [near,far]=s.b??[2,999], [lo,hi]=s.s??[.8,1.2];
      const a=rand()*2*PI, r=extent*Math.sqrt(rand());
      const x=r*cos(a), y=r*sin(a);
      const bank=margin(scene,cx+x,cz-y);
      if(bank<near || bank>far)continue;
      if(tree){
        if(r<Math.max(radius-2,scene.radius+5) || lots.some(([u,v,w])=>hypot(u-x,v-y)<w+2) || stems.some(([u,v])=>hypot(u-x,v-y)<4.1))continue;
        if(scene.water && ['plains','steppe'].includes(scene.land) && bank>17 && rand()<.70)continue;
        const scale=Math.min(lo+(hi-lo)*rand(),(r-scene.radius)*.72/book[s.p][3],s.p in trees ? .91 : hi);
        put(s.p,x,y,scale,true);
        stems.push([x,y]);made++;
        continue;
      }
      const tall=book[s.p][3]>2.5;
      const count=tall ? 1 : flowers ? 6+Math.floor(rand()*7) : 3+Math.floor(rand()*6);
      if(tall && (r<scene.radius+3 || stems.some(([u,v])=>hypot(u-x,v-y)<4)))continue;
      let used=false;
      for(let j=0;j<count;j++){
        const d=j?(flowers?4:3)*Math.sqrt(rand()):0, b=rand()*2*PI;
        const u=x+cos(b)*d,v=y+sin(b)*d*(flowers ? .44 : 1);
        const dist=hypot(u,v), h=book[s.p][3];
        if(dist>extent || dist<scene.radius*(h>2 ? .96 : .55) || (dist<radius && rand()<.25))continue;
        const m=margin(scene,cx+u,cz-v);
        if(m<near || m>far)continue;
        const scale=(lo+(hi-lo)*rand())*(j ? .63+.4*rand() : 1.08);
        if(lots.some(([a,b,r])=>hypot(u-a,v-b)<r+.4+h*scale*.38))continue;
        if(stems.some(([a,b])=>hypot(u-a,v-b)<.46))continue;
        put(s.p,u,v,scale,false);
        if(tall)stems.push([u,v]);
        used=true;
      }
      if(used)made++;
    }
  }
  const tufts=[];
  meadow(scene,grass,extent,lots,rand,ctx,flora,tufts);
  return {grove:new Float32Array(grove),herbs:new Float32Array(herbs),tufts:new Float32Array(tufts)};
}

function build(scene, sun, canvas, rules, flora, grass) {
  const [cx, cz] = scene.camp, data = [], lots = [], ctx = canvas.getContext('2d');
  // Červená je ušlapaná hlína, zelená stín promítnutý pod úhlem slunce.
  ctx.setTransform(1,0,0,1,0,0); ctx.fillStyle = '#000'; ctx.fillRect(0,0,768,768);
  ctx.setTransform(4,0,0,4,384,384); ctx.lineCap = 'round';
  for (const [,x,z,w] of scene.homes) {
    const a = x-cx, b = cz-z;
    ctx.beginPath(); ctx.moveTo(a,b); ctx.quadraticCurveTo(a*.55-b*.065,b*.55+a*.065,0,0);
    for (const [width,alpha] of [[2.3,.13],[1.35,.22],[.72,.24]]) {
      ctx.lineWidth = width; ctx.strokeStyle = 'rgba(255,0,0,'+alpha+')'; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(a,b,Math.min(w+1,6),0,2*PI); ctx.fillStyle = '#590000'; ctx.fill();
  }
  ctx.fillStyle = '#00ff00';
  const shadow = p => [p[0]-sun[0]*p[2]/sun[2],p[1]-sun[1]*p[2]/sun[2]];
  let radius = 18;
  function tri(a,b,c,col) {
    data.push(...a,...col,...b,...col,...c,...col);
    for (const p of [a,b,c]) radius = max(radius,hypot(p[0],p[1])+2);
    ctx.beginPath(); ctx.moveTo(...shadow(a)); ctx.lineTo(...shadow(b)); ctx.lineTo(...shadow(c)); ctx.fill();
  }
  function quad(a,b,c,d,col) { tri(a,b,c,col); tri(c,d,a,col); }
  for (const [i,[kind,x,z,w,face,warm,opt]] of scene.homes.entries()) {
    const o = opt || {}, C = cos(face), S = sin(face);
    const box=['hall','vault','cabin','plank','mound'].includes(kind);
    if(kind==='alcove'){
      for(let j=-w/2;j<=w/2;j+=5)lots.push([x-cx+j,cz-z+(o.deep||13)*.75,o.deep||13]);
    } else lots.push([x-cx,cz-z,box?hypot(w,o.L||w*1.35)/2:w]);
    if(kind==='pueblo')for(const [u,f,a,b] of o.rooms||[]){
      lots.push([x-cx+C*u+S*f,cz-z+S*u-C*f,hypot(a,b)/2]);
    }
    const at = (u,f,h) => [x-cx+C*u+S*f,cz-z+S*u-C*f,h];
    const colour = col => tone(col, .87 + .11*sin(13*i) + warm*.16);
    const door = (f,bottom=0,h=1.42,u=0) => quad(at(u-.38,f,bottom),at(u+.38,f,bottom),at(u+.38,f,h+bottom),at(u-.38,f,h+bottom),dark);
    function block(u,f,width,length,bottom,h,col,rise=0) {
      const corners = y => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b]) => at(u+a*width/2,f+b*length/2,y));
      const lo = corners(bottom), hi = corners(bottom+h);
      for (let j=0;j<4;j++) { const k=(j+1)%4; quad(lo[j],lo[k],hi[k],hi[j],col); }
      if (!rise) { quad(...hi,tone(col,1.14)); return; }
      const a = at(u,f-length/2,bottom+h+rise), b = at(u,f+length/2,bottom+h+rise);
      tri(hi[0],hi[1],a,col); tri(hi[2],hi[3],b,col);
      const roof = colour(kind==='plank'||kind==='cabin' ? wood : [.24,.146,.067]);
      quad(hi[0],hi[3],b,a,roof); quad(hi[1],hi[2],b,a,roof);
    }
    if (kind==='pueblo') {
      for (const [u,f,a,b,y,h] of o.rooms || [[0,0,4,4,0,2.5]]) {
        block(u,f,a,b,y,h,colour([.36,.205,.11])); door(f+b/2+.03,y,1.52,u);
        for (let k=1;k<a;k+=1.2) block(u-a/2+k,f+b/2,.12,.43,y+h-.29,.13,wood);
      }
    } else if (kind==='alcove') {
      const depth=o.deep||13;
      block(0,-depth,w,depth,0,o.H||26,earth);
      block(0,-depth*.38,w,depth,o.cave||9,(o.H||26)-(o.cave||9),earth);
    } else if (['hall','plank','cabin'].includes(kind)) {
      const h=o.h||2, L=o.L||w*1.35;
      block(0,0,w,L,0,h,colour(kind==='hall'?earth:wood),(o.H||h+w*.35)-h);
      door(L/2+.025,0,Math.min(h,1.6));
    } else if (kind==='vault') {
      const L=o.L||w, H=o.H||w*.62;
      const edge=(j,f)=>at(w*.5*cos(j*PI/12),f,H*sin(j*PI/12));
      for(let j=0;j<12;j++) {
        const a=edge(j,-L/2), b=edge(j+1,-L/2), c=edge(j+1,L/2), d=edge(j,L/2);
        quad(a,b,c,d,colour(earth)); tri(a,b,at(0,-L/2,0),wood); tri(c,d,at(0,L/2,0),wood);
      }
      door(L/2+.025);
    } else {
      const tent=kind==='tipi'||kind==='cone', mound=kind==='mound';
      const H=o.H||w*(tent?1.69+.09*sin(i*31):kind==='earth'?.56:.91);
      const r=mound?w/2:w, length=mound?(o.L||w)/2:w;
      const skin=colour(kind==='tipi'?[.54,.397,.24]:kind==='snow'?[.82,.88,.94]:mound?[.109,.12,.049]:earth);
      const rings=tent?[[1,0],[.93,.06],[.55,.45],[.105,.98]]:[[1,0],[.96,.32],[.78,.7],[.49,.91],[.065,1]];
      const N=kind==='hogan'?8:tent?36:20;
      const point=(j,[s,h])=>{
        const a=j*2*PI/N, fold=tent?1+.018*cos(12*a)+.016*sin(7*a+i):1;
        return at(r*s*sin(a)*fold,length*s*cos(a)*fold-(tent?h*.33:0),H*h);
      };
      for(let j=0;j<N;j++) {
        for(let k=1;k<rings.length;k++) {
          const a=rings[k-1], b=rings[k];
          quad(point(j,a),point(j+1,a),point(j+1,b),point(j,b),tone(skin,(j%3===0?.89:1)*(tent&&k===1?.43:1)));
        }
        tri(point(j,rings.at(-1)),point(j+1,rings.at(-1)),at(0,0,H),tent?dark:skin);
      }
      if (tent) {
        // Oválný vstup, překrytí kůží a dvě chlopně u kouřového otvoru.
        const doorPoint=a=>{ const h=.68+.69*cos(a); return at(.38*sin(a)+.045*sin(i)*h,r+.04-h*(r+.33)/H,h); };
        for(let j=0;j<14;j++) tri(doorPoint(j*PI/7),doorPoint((j+1)*PI/7),at(0,r+.08-.70*(r+.33)/H,.70),i%4===0?wood:tone(dark,2.1));
        for(const side of [-1,1]){
          tri(at(.05*side,r*.33,H*.56),at(.86*side,-.13,H+.36),at(.23*side,-.39,H),tone(skin,.77));
          tri(at(.03*side,r*.67,H*.28),at(.43*side,r*.40,H*.52),at(.08*side,r*.26,H*.64),tone(skin,.69));
        }
        for(let j=0;j<7;j++) {
          const a=j*2*PI/7, u=sin(a)*.5, v=cos(a)*.5, h=H+1+.21*sin(j*2);
          quad(at(-u*.47,-v*.47-.32,H*.88),at(-u*.47+.062,-v*.47-.32,H*.88),at(u+.044,v-.4,h),at(u,v-.4,h),wood);
        }
      } else if (!mound) { block(0,r*.91,1.25,1.4,0,1.29,skin); door(r*.91+.72,0,1.08); }
    }
  }
  for(const [x,z] of scene.fires||[]) {
    const a=x-cx, b=cz-z;lots.push([a,b,2.1]);
    for(let i=0;i<12;i++){
      const rim=j=>[a+.59*sin(j*PI/6),b+.59*cos(j*PI/6),.14];
      tri(rim(i),rim(i+1),[a,b,.29],i%2?dark:[.51,.092,.012]);
    }
  }
  return { vertices:new Float32Array(data), radius, ...vegetation(scene,rules,radius,sun,ctx,flora,lots,grass) };
}

export async function village(gl, signal, air, sun, fill, small) {
  const get=async path=>{
    const r=await fetch(path+'?v='+V,{signal});
    if(!r.ok)throw Error(path+' '+r.status);
    return r;
  };
  const [{camps,lands},book,atlas]=await Promise.all([
    get('data/scenes.json').then(r=>r.json()),
    get('media/camera/plants.json').then(r=>r.json()),
    get('media/fly/flora.webp').then(r=>r.blob()).then(b=>createImageBitmap(b,{premultiplyAlpha:'premultiply',colorSpaceConversion:'none'}))
  ]);
  const shade=document.createElement('canvas'), ink=shade.getContext('2d');
  shade.width=shade.height=atlas.width;
  ink.drawImage(atlas,0,0); ink.globalCompositeOperation='source-in';
  ink.fillStyle='#00ff00'; ink.fillRect(0,0,shade.width,shade.height);
  const under=document.createElement('canvas'), grass=under.getContext('2d');
  under.width=under.height=32;
  const gradient=grass.createRadialGradient(16,16,0,16,16,16);
  gradient.addColorStop(0,'#0000ff9a');gradient.addColorStop(1,'#0000ff00');
  grass.fillStyle=gradient;grass.fillRect(0,0,32,32);
  const flora={book,names:Object.keys(book).sort(),shade,under};
  const lawn=blades(gl,small), meadowShader=program(gl,grassV,fill(grassF(air)));
  const herb=program(gl,herbV,fill(herbF(air))), hv=gl.createVertexArray(), hb=gl.createBuffer(), ht=gl.createTexture();
  gl.bindVertexArray(hv);gl.bindBuffer(gl.ARRAY_BUFFER,hb);
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);gl.vertexAttribDivisor(i,1);
  }
  const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,ht);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
  atlas.close();gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,3);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const sites = Object.entries(D.camps).filter(([id])=>camps[id]).map(([id,c])=>({id,u:mx(c.p[0]),v:my(c.p[1])}));
  const smoke=program(gl,plumeV,plumeF);
  const shader=program(gl,vertex,fill(fragment(air))), vao=gl.createVertexArray(), vb=gl.createBuffer();
  const map=gl.createTexture(), canvas=document.createElement('canvas'), site=new Float32Array(4);
  canvas.width=canvas.height=768;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  for(let i=0;i<2;i++){ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12); }
  gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  // Hustota lesa, keře, podíl listnáčů a svěžest trávy při přechodu k družicovým datům.
  // Záporná hustota znamená místní bezlesí.
  const rim=new Float32Array(4);
  let current=null,tufts=0,plants=0,count=0,radius=0,fires=[],grove;
  return {
    site,map,rim,
    get dry(){return ['desert','canyon','basin','agaves'].includes(camps[current?.id]?.land)?1:0;},
    get grove(){return site[3]?grove:null;},
    update(v,land){
      let best=1650, next=null;
      for(const s of sites){
        const d=hypot(s.u-v.u,s.v-v.v)*v.metre;
        if(d<best){ best=d; next=s; }
      }
      if(!next){site[3]=0;return;}
      if(current!==next){
        const scene=camps[next.id], rules=[...(scene.plants??lands[scene.land].plants),...(scene.more??[])];
        const grass={...lands[scene.land].grass,...scene.grass};
        const forest={woods:[.56,.36,.78],rain:[.60,.37,.04],boreal:[.52,.38,.16],
          pines:[.38,.33,.13],south:[.50,.36,.79],oaks:[.19,.33,.96],swamp:[.28,.34,1],
          maize:[.24,.34,1],plains:[0,.13,.98],steppe:[0,.15,.45],agaves:[0,.18,.81],
          desert:[-1,.12,0],canyon:[-1,.12,0],basin:[0,.23,.26],
          tundra:[next.id==='dene' ? .06:-1,.09,.04],ice:[next.id==='gwichin' ? .05:-1,0,0]};
        rim.set([...forest[scene.land],grass.n===0 ? -1 : grass.green??.08]);
        const mesh=build(scene,sun,canvas,rules,flora,grass);
        tufts=mesh.tufts.length/8;
        gl.bindBuffer(gl.ARRAY_BUFFER,lawn.seeds);gl.bufferData(gl.ARRAY_BUFFER,mesh.tufts,gl.STATIC_DRAW);
        plants=mesh.herbs.length/8;
        gl.bindBuffer(gl.ARRAY_BUFFER,hb); gl.bufferData(gl.ARRAY_BUFFER,mesh.herbs,gl.STATIC_DRAW);
        fires=(scene.fires||[]).slice(0,2).flatMap(([x,z])=>[x-scene.camp[0],scene.camp[1]-z]);
        grove=mesh.grove; radius=mesh.radius; count=mesh.vertices.length/6;
        gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
        gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D,map);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,canvas); gl.generateMipmap(gl.TEXTURE_2D);
        current=next;
      }
      site[0]=(next.u-v.u)*v.metre; site[1]=(v.v-next.v)*v.metre;
      site[2]=land.ground(next.u,next.v)-v.z; site[3]=radius;
    },
    draw(day){
      if(!site[3])return;
      gl.disable(gl.CULL_FACE); gl.useProgram(shader.p); day(shader.u);
      gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES,0,count);
      const range=hypot(site[0],site[1],site[2]);
      if(tufts && range<160+radius+22){
        gl.useProgram(meadowShader.p);day(meadowShader.u);gl.bindVertexArray(lawn.vao);
        gl.uniform1i(meadowShader.u.tracks,11);
        gl.drawElementsInstanced(gl.TRIANGLES,lawn.count,gl.UNSIGNED_SHORT,0,tufts);
      }
      if(!plants || range>650)return;
      gl.useProgram(herb.p);day(herb.u);gl.bindVertexArray(hv);
      gl.activeTexture(gl.TEXTURE12);gl.bindTexture(gl.TEXTURE_2D,ht);gl.uniform1i(herb.u.herbs,12);gl.uniform1i(herb.u.tracks,11);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,plants);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    },
    smoke(day){
      if(!site[3]||!fires.length||hypot(site[0],site[1],site[2])>580)return;
      gl.useProgram(smoke.p); day(smoke.u); gl.uniform2fv(smoke.u['fires[0]'],fires);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,fires.length*12);
      gl.depthMask(true); gl.disable(gl.BLEND);
    },
    dispose(){
      lawn.dispose();gl.deleteProgram(meadowShader.p);
      gl.deleteTexture(ht);gl.deleteVertexArray(hv);gl.deleteBuffer(hb);gl.deleteBuffer(quad);gl.deleteProgram(herb.p);shade.width=0;
      gl.deleteProgram(smoke.p); gl.deleteTexture(map); gl.deleteBuffer(vb); gl.deleteVertexArray(vao); gl.deleteProgram(shader.p); canvas.width=0; }
  };
}
