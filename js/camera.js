import { L, calm, V, esc } from 'nl/core';
import { TextureLoader } from '../vendor/three/three.js';
import { createCamp } from 'nl/camp';

const file = (n) => 'media/camera/' + n + '?v=' + V;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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
  let finish,camp,audio,frame,closed=false,sound=false;
  const done=new Promise(r=>finish=r),control=new AbortController();
  const listen=(target,type,fn)=>target.addEventListener(type,fn,{signal:control.signal,capture:type==='keydown'});
  const label=(a,b)=>esc(L([a,b]));
  const button=(key,title,icon)=>'<button data-cam="'+key+'" aria-label="'+title+'" title="'+title+'">'+icon+'</button>';
  root.innerHTML=`<canvas></canvas><i class="look-wait" aria-hidden="true"></i><strong>${label('Rekonstrukce','Reconstruction')}</strong>
  <div class="look-controls">
  ${button('sound',label('Zvuk přírody','Nature sounds'),'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 9h4l5-4v14l-5-4H3Z M15 8q4 4 0 8 M18 5q7 7 0 14"/><path class="mute" d="M3 2L22 22"/></svg>')}
  ${button('save',label('Uložit snímek','Save view'),'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/></svg>')}
  ${button('zoom',label('Přiblížení','Zoom'),'+')}
  ${button('exit',label('Zavřít','Close'),'×')}</div>
  <footer><small>${label('Načítám krajinu…','Loading landscape…')}</small></footer>`;
  document.body.append(root);root.showModal();root.tabIndex=-1;root.focus();
  const canvas=root.querySelector('canvas'),foot=root.querySelector('footer');
  function close(){
    if(closed)return;
    closed=true;control.abort();cancelAnimationFrame(frame);audio?.close();
    camp?.dispose();
    root.close();root.remove();finish();
  }
  const small=Math.min(screen.width,screen.height)<700||matchMedia('(pointer:coarse)').matches;
  let yaw=0,pitch=-.045,az=0,el=pitch,zoom=false,drag,quality=Math.min(devicePixelRatio,small?1.35:1.5),prev=0,frames=0,total=0,aspect=1,fov=48;
  const reduce=calm();
  function resize(){
    aspect=root.clientWidth/root.clientHeight;
    fov=(aspect<1?62:46)*(zoom?.5:1);
    camp?.size(root.clientWidth,root.clientHeight,quality);
  }
  function tick(now){
    if(closed||document.hidden)return;
    const dt=Math.min(.12,(now-prev)/1000);prev=now;
    total+=dt;frames++;
    // když přístroj nestíhá, sníží se rozlišení, ne plynulost
    if(frames>=45){
      if(total>45/(small?29:45)&&quality>.7){quality*=.85;resize()}
      total=frames=0;
    }
    const f=reduce?1:1-Math.exp(-dt*13);
    yaw+=(az-yaw)*f;pitch+=(el-pitch)*f;
    camp.render(dt,yaw,pitch,fov,aspect);frame=requestAnimationFrame(tick);
  }
  listen(window,'resize',resize);
  listen(window,'hashchange',close);
  listen(root,'cancel',e=>{e.preventDefault();close()});
  listen(window,'keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return}
    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();e.stopPropagation();
    az+=({'ArrowRight':.16,'ArrowLeft':-.16}[e.key]||0);
    el=clamp(el+({'ArrowUp':.1,'ArrowDown':-.1}[e.key]||0),-.9,1.2);
  });
  listen(canvas,'pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,az,el]});
  listen(canvas,'lostpointercapture',()=>drag=null);
  listen(canvas,'pointermove',e=>{
    if(!drag)return;
    const k=fov*.018/root.clientHeight;
    az=drag[2]+(drag[0]-e.clientX)*k;el=clamp(drag[3]+(e.clientY-drag[1])*k,-.9,1.2);
  });
  listen(root,'click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.cam==='exit')return close();
    if(b.dataset.cam==='save'){
      if(!camp)return;
      camp.render(0,yaw,pitch,fov,aspect);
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
    if(b.dataset.cam==='zoom'){zoom=!zoom;b.textContent=zoom?'−':'+';fov=(aspect<1?62:46)*(zoom?.5:1);return}
    audio??=atmosphere();sound=!sound;
    b.setAttribute('aria-pressed',String(sound));sound?audio.resume():audio.suspend();
  });
  listen(document,'visibilitychange',()=>{
    cancelAnimationFrame(frame);
    if(document.hidden)audio?.suspend();
    else {if(sound)audio?.resume();if(camp)frame=requestAnimationFrame(tick)}
  });
  async function load(){
    const d=(await (await fetch('data/scenes.json?v='+V,{signal:control.signal})).json())[id];
    foot.innerHTML='<h2>'+esc(L(d.title))+'</h2><b>'+esc(L(d.place))+'</b><p>'+esc(L(d.note))+'</p>';
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
    if(!gl)throw Error('WebGL');
    const loader=new TextureLoader(),made=await createCamp({canvas,gl,scene:d,small,still:reduce,load:{
      texture:n=>loader.loadAsync(file(n)),
      bytes:n=>fetch(file(n),{signal:control.signal}).then(r=>r.arrayBuffer())
    }});
    if(closed){made.dispose();return}
    camp=made;resize();camp.render(0,yaw,pitch,fov,aspect);
    root.classList.add('ready');prev=performance.now();frame=requestAnimationFrame(tick);
  }
  // bez WebGL nebo když přístroji dojde grafická paměť: hotový snímek téže scény
  function fallback(e){
    if(closed||canvas.hidden)return;
    console.warn(e);cancelAnimationFrame(frame);camp?.dispose();camp=null;root.classList.add('ready');
    canvas.hidden=true;root.style.backgroundImage='url('+file(id+'.webp')+')';
    root.querySelector('[data-cam=zoom]').hidden=true;
    root.querySelector('[data-cam=save]').hidden=true;
    foot.insertAdjacentHTML('beforeend','<small>'+label('Statický pohled','Still view')+'</small>');
  }
  load().catch(fallback);
  listen(canvas,'webglcontextlost',()=>fallback('webglcontextlost'));
  return done;
}
