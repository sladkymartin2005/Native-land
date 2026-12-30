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

const { cos, sin, hypot, max, PI } = Math;
const earth = [.19,.105,.052], wood = [.11,.057,.027], dark = [.016,.009,.006];
const tone = (c, a) => c.map(v => v * a);
function build(scene, sun, canvas) {
  const [cx, cz] = scene.camp, data = [], ctx = canvas.getContext('2d');
  // Červená je ušlapaná hlína, zelená stín promítnutý pod úhlem slunce.
  ctx.setTransform(1,0,0,1,0,0); ctx.fillStyle = '#000'; ctx.fillRect(0,0,512,512);
  ctx.setTransform(4,0,0,4,256,256); ctx.lineCap = 'round';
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
      const H=o.H||w*(tent?1.64:kind==='earth'?.56:.91);
      const r=mound?w/2:w, length=mound?(o.L||w)/2:w;
      const skin=colour(kind==='tipi'?[.54,.397,.24]:kind==='snow'?[.82,.88,.94]:mound?[.109,.12,.049]:earth);
      const rings=tent?[[1,0],[.55,.47],[.085,.98]]:[[1,0],[.96,.32],[.78,.7],[.49,.91],[.065,1]];
      const N=kind==='hogan'?8:20;
      const point=(j,[s,h])=>at(r*s*sin(j*2*PI/N),length*s*cos(j*2*PI/N),H*h);
      for(let j=0;j<N;j++) {
        for(let k=1;k<rings.length;k++) {
          const a=rings[k-1], b=rings[k];
          quad(point(j,a),point(j+1,a),point(j+1,b),point(j,b),tone(skin,j%2?.94:1));
        }
        tri(point(j,rings.at(-1)),point(j+1,rings.at(-1)),at(0,0,H),tent?dark:skin);
      }
      if (tent) {
        quad(at(-.42,r+.05,0),at(.42,r+.05,0),at(.23,r*.68,H*.35),at(-.23,r*.68,H*.35),dark);
        for(let j=0;j<7;j++) {
          const a=j*2*PI/7, u=sin(a)*.5, v=cos(a)*.5, h=H+1+.21*sin(j*2);
          quad(at(-u*.47,-v*.47,H*.88),at(-u*.47+.062,-v*.47,H*.88),at(u+.044,v,h),at(u,v,h),wood);
        }
      } else if (!mound) { block(0,r*.91,1.25,1.4,0,1.29,skin); door(r*.91+.72,0,1.08); }
    }
  }
  for(const [x,z] of scene.fires||[]) {
    const a=x-cx, b=cz-z;
    for(let i=0;i<12;i++){
      const rim=j=>[a+.59*sin(j*PI/6),b+.59*cos(j*PI/6),.14];
      tri(rim(i),rim(i+1),[a,b,.29],i%2?dark:[.51,.092,.012]);
    }
  }
  return { vertices:new Float32Array(data), radius };
}

export async function village(gl, signal, air, sun, fill) {
  const { camps } = await fetch('data/scenes.json?v='+V,{signal}).then(r=>r.json());
  const sites = Object.entries(D.camps).filter(([id])=>camps[id]).map(([id,c])=>({id,u:mx(c.p[0]),v:my(c.p[1])}));
  const shader=program(gl,vertex,fill(fragment(air))), vao=gl.createVertexArray(), vb=gl.createBuffer();
  const map=gl.createTexture(), canvas=document.createElement('canvas'), site=new Float32Array(4);
  canvas.width=canvas.height=512;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  for(let i=0;i<2;i++){ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12); }
  gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  let current=null,count=0,radius=0;
  return {
    site,map,
    update(v,land){
      let best=1650, next=null;
      for(const s of sites){
        const d=hypot(s.u-v.u,s.v-v.v)*v.metre;
        if(d<best){ best=d; next=s; }
      }
      if(!next){site[3]=0;return;}
      if(current!==next){
        const mesh=build(camps[next.id],sun,canvas);
        radius=mesh.radius; count=mesh.vertices.length/6;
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
    },
    dispose(){ gl.deleteTexture(map); gl.deleteBuffer(vb); gl.deleteVertexArray(vao); gl.deleteProgram(shader.p); canvas.width=0; }
  };
}
