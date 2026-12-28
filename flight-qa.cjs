const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ver = require('./version.json').v;
const url = 'http://localhost:8765/?norelief';
const en = 'Explore Indigenous North America.';
const cz = 'Poznej původní národy Severní Ameriky.';
async function visual(browser) {
 const p=await browser.newPage({viewport:{width:375,height:667},deviceScaleFactor:1,locale:'cs'});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log('FAIL browser',e.stack)});
 p.on('console',m=>{ if(m.type()==='error')errors.push(m.text().slice(0,200)); });
 await p.route('**/js/main.js*',r=>r.fulfill({contentType:'text/javascript',body:'window.shellReady = true;'}));
 await p.goto(url);await p.waitForFunction(()=>window.shellReady);
 const out=await p.evaluate(async()=>{
  const {flight}=await import('nl/flight'), root=document.createElement('div');
  await Promise.all([...document.querySelectorAll('#eagle-textures img')].map(img=>img.decode()));
  const model=flight(root,860,false,false);
  const c=document.createElement('canvas'), ctx=c.getContext('2d');
  c.width=1350;c.height=1240;ctx.fillStyle='#b9ccce';ctx.fillRect(0,0,c.width,c.height);
  let large;
  const times=[.46,.57,.72,.84,.97,1.08,1.19,1.32,1.45,1.63,2.4,3.8];
  for(let i=0;i<times.length;i++){
    const s=times[i],f=s/5.1,a=f*Math.PI*2+.11,b=-.36*(Math.sin(a+.24)+.37*Math.sin(2*a+.48));
    model.draw(s,-Math.PI/2,b,1,.15*Math.cos(a)-.08*b,.41+.22*Math.sin(Math.PI*f));
    const canvas=root.querySelector('.bird');
    ctx.drawImage(canvas,450*(i%3)-32,Math.floor(i/3)*310-54,514,418);
    if(i===10){const l=document.createElement('canvas');l.width=canvas.width;l.height=canvas.height;const d=l.getContext('2d');d.fillStyle='#b9ccce';d.fillRect(0,0,l.width,l.height);d.drawImage(canvas,0,0);large=l.toDataURL('image/jpeg',.95)}
  }
  const gpu=!!root.querySelector('canvas.bird').getContext('webgl2');
  model.dispose();
  return {sheet:c.toDataURL('image/jpeg',.9),large,gpu};
 });
 for(const k of ['sheet','large'])fs.writeFileSync('/tmp/qa/'+k+'.jpg',Buffer.from(out[k].split(',')[1],'base64'));
 console.log('GPU',out.gpu);assert.ok(out.gpu);
 await p.evaluate(async()=>{const {showIntro}=await import('nl/intro');localStorage.setItem('nl2:sound','false');showIntro(()=>window.finished=true);const btn=document.querySelector('#intro-go');btn.disabled=false;btn.click()});
 await p.waitForSelector('#eagle canvas.bird');
 await p.waitForTimeout(2150);
 await p.screenshot({path:'/tmp/qa/intro.jpg',type:'jpeg',quality:90});
 await p.waitForFunction(()=>window.finished,{timeout:8500});assert.equal(await p.locator('#eagle canvas').count(),0);
 await p.route('**/data/scenes.json*',async r=>{await new Promise(r=>setTimeout(r,4300));await r.continue().catch(()=>{})});
 await p.evaluate(async()=>{const {visit}=await import('nl/camera');window.visiting=visit('cheyenne',false)});
 await p.waitForSelector('.orbit .bird',{timeout:8500});
 await p.waitForTimeout(530);assert.equal(await p.locator('[data-cam=exit]').isVisible(),false);
 await p.screenshot({path:'/tmp/qa/camp.jpg',type:'jpeg',quality:90});
 let t=await p.locator('.orbit div').evaluate(el=>getComputedStyle(el).transform);await p.waitForTimeout(1100);assert.notEqual(t,await p.locator('.orbit div').evaluate(el=>getComputedStyle(el).transform));
 await p.keyboard.press('Escape');await p.waitForSelector('.lookout',{state:'detached'});
 assert.deepEqual(errors,[]);console.log('OK letu a zavření osady');
 await p.unroute('**/data/scenes.json*');
 await p.route('**/data/inside.json*',async r=>{await new Promise(r=>setTimeout(r,1400));await r.continue().catch(()=>{})});
 await p.evaluate(async()=>{const {visit}=await import('nl/camera');window.visiting=visit('cheyenne',true)});
 await p.waitForSelector('.in-wait.on .orbit .bird',{timeout:14000});
 assert.equal(await p.locator('.lookout canvas.bird').count(),1);
 await p.waitForSelector('.lookout.within.ready',{timeout:40000});
 await p.waitForSelector('.lookout .orbit canvas',{state:'detached',timeout:8500});
 console.log('OK uvnitř obydlí a uvolnění kontextu');
 await p.keyboard.press('Escape');
 await p.waitForSelector('.look-veil:not(.part) .orbit canvas.bird',{timeout:11000});
 await p.keyboard.press('Escape');
 await p.waitForSelector('.lookout',{state:'detached'});
 assert.deepEqual(errors,[]);console.log('OK návratu z obydlí');
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.route('**/media/camera/**',async r=>{await new Promise(r=>setTimeout(r,2600));await r.continue().catch(()=>{})});
 await p.evaluate(async()=>{const {visit}=await import('nl/camera');window.visiting=visit('cheyenne',false)});
 await p.waitForSelector('.look-veil .orbit .bird',{timeout:8000});
 assert.equal(await p.locator('.orbit div').evaluate(el=>el.getAnimations().length),0);
 await p.keyboard.press('Escape');await p.waitForSelector('.lookout',{state:'detached'});
 const fallback=await p.evaluate(async()=>{const {flight}=await import('nl/flight'),root=document.createElement('div'),c=HTMLCanvasElement.prototype,original=c.getContext;
 c.getContext=function(name,...args){if(name==='webgl2')return null;return original.call(this,name,...args)};
 try{let model=flight(root,330,false,false);model.draw(1.3,0,.2,1,.1,.4);let ok=!!root.querySelector('canvas.bird')?.getContext('2d');model.dispose();return ok&&!root.children.length}finally{c.getContext=original}
 });
 assert.ok(fallback);assert.deepEqual(errors,[]);console.log('OK zálohy bez WebGL a omezení pohybu');await p.close();
}
async function test(browser, width, height, lang) {
 const context = await browser.newContext({viewport:{width,height},locale:lang,hasTouch:width<800,reducedMotion:'reduce',permissions:['geolocation'],geolocation:{longitude:-109.2,latitude:36.4}});
 const p=await context.newPage(), tag=width+'-'+lang, errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log('FAIL browser',e.stack)});
 p.on('console',m=>{ if(m.type()==='error')errors.push(m.text().slice(0,200)); });
 p.setDefaultTimeout(36000);
 const routed=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,60))));
 const press=async s=>p.locator(s).first().evaluate(n=>n.click());
 const wait=async s=>p.locator(s).first().waitFor({state:'attached'});
 const photo=async(name)=>p.screenshot({path:'/tmp/qa/'+name+'.jpg',type:'jpeg',quality:68,animations:'disabled'});
 try {
 await p.addInitScript(locale=>{if(!localStorage.getItem('nl2:lang'))localStorage.setItem('nl2:lang',JSON.stringify(locale));localStorage.setItem('nl2:favs','["cherokee"]');localStorage.setItem('nl2:sound','false')}, lang);
 await p.goto(url);
 await p.waitForSelector('#intro-go:not([disabled])');await p.evaluate(()=>document.fonts.ready);
 await p.waitForFunction(()=>[...document.querySelectorAll('#intro img')].every(i=>i.naturalWidth));

 const info=await p.evaluate(()=>{
   const el=document.querySelector('#intro-title'), sub=document.querySelector('#intro-subtitle'), range=document.createRange();range.selectNodeContents(el);
   const r=range.getBoundingClientRect(), l=sub.getBoundingClientRect(), go=document.querySelector('#intro-go').getBoundingClientRect();
   return [el.textContent,sub.innerText.replace(/\s+/g,' '),r.left,innerWidth-r.right,l.top-r.bottom,innerHeight-go.bottom,window.APP_V,document.title];
 });
 console.log('Úvod',tag,info);
 assert.equal(info[0],'HOMELANDS');assert.equal(info[1],lang==='cs'?cz:en);assert.equal(info[6],ver);assert.match(info[7],/^HOMELANDS/);assert.ok(info.slice(2,6).every(x=>x>=1));
 await p.evaluate(()=>document.querySelector('#intro-go').click());await p.waitForFunction(()=>!!document.querySelector('#eagle .bird')||document.getElementById('intro').hidden);await p.evaluate(()=>document.querySelector('#intro-skip').click());await p.waitForSelector('#intro',{state:'hidden'});
 await p.waitForFunction(()=>!!window.nlMap&&document.documentElement.classList.contains('map-idle'));
 if(!(await p.locator('.vista').count()))await press('[data-tab="explore"]');
 await wait('.vista .big');
 await p.waitForFunction(()=>[...document.querySelectorAll('.vista img')].every(i=>i.naturalWidth));
 await p.waitForTimeout(500);
 assert.equal(await p.locator('.vista .big').textContent(),'HOMELANDS');
 
 const gap=await p.evaluate(()=>{const t=document.createRange();t.selectNodeContents(document.querySelector('.vista .big')); return document.querySelector('#p-close').getBoundingClientRect().left-t.getBoundingClientRect().right});
 console.log('Mezera před zavíracím tlačítkem',tag,gap);assert.ok(gap>=1);
 assert.ok(await p.locator('.vista .big').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 console.log('Panel',tag);
 await press('#searchbtn');await p.locator('#q').evaluate(e=>{e.value='cherokee';e.dispatchEvent(new Event('input',{bubbles:true}))});await wait('[data-go="nation"][data-arg="cherokee"]');await press('#view [data-go="nation"][data-arg="cherokee"]');await wait('#panel.v-nation');
 await press('[data-tab="explore"]');await press('#view [data-filter="house"]');await wait('#panel.v-nations');await press('#view [data-act="clear"]');
 await press('[data-tool="here"]');await wait('#panel.v-place');console.log('Profil, hledání, filtry a poloha',tag);
 await routed();await p.evaluate(()=>location.hash='compare/navajo/hopi'); await wait('.cmp .ctop');
 await press('[data-tab="stories"]'); await press('#view [data-go="story"]'); await wait('#panel.v-story');
 await press('[data-tab="quiz"]');await press('button[data-quiz="house"]');await wait('.qz');await press('[data-mode="time"]');await wait('#timebar:not([hidden])');await press('[data-mode="home"]');
 console.log('Porovnání, příběh, kvíz a časová osa',tag);
 await press('#setbtn');await press('[data-lang="'+(lang==='cs'?'en':'cs')+'"]');
 await p.waitForFunction(v=>document.documentElement.lang===v,lang==='cs'?'en':'cs');
 assert.equal((await p.locator('#intro-subtitle').textContent()).replace(/\s+/g,' '),lang==='cs'?en:cz);
 await press('#searchbtn');await press('#p-close');
 await routed();await p.waitForTimeout(450);
 await p.evaluate(()=>{nlMap.jumpTo({center:[-109,36],zoom:4.7})});await routed();
 await p.waitForFunction(()=>window.nlMap.queryRenderedFeatures({layers:['terr-f']}).length>0);
 const hit=await p.evaluate(()=>{
   const m=window.nlMap,b=m.getCanvas().getBoundingClientRect();
   for(let yy=0.28;yy<.78;yy+=.05)for(let xx=.3;xx<.85;xx+=.05){
      const xy=[b.width*xx,b.height*yy],x=xy[0]+b.left,y=xy[1]+b.top;
      if(document.elementFromPoint(x,y)!==m.getCanvas())continue;
      const q=m.queryRenderedFeatures(xy).map(f=>f.layer.id);
      if(q.includes('terr-f')&&!m.queryRenderedFeatures([[xy[0]-11,xy[1]-11],[xy[0]+11,xy[1]+11]]).map(f=>f.layer.id).some(k=>['mean','place','fauna','camp','city'].includes(k)))return {x,y};
   }
 });
 assert.ok(hit);await p.mouse.click(hit.x,hit.y); await wait('#panel.v-nation');
 console.log('Jazyk a území',tag);
 await routed();await p.evaluate(()=>location.hash='legal/terms');await wait('#panel.v-legal');assert.ok((await p.locator('#panel.v-legal .lead').first().textContent()).includes('Homelands'));
 assert.equal(await p.evaluate(()=>localStorage.getItem('nl2:favs')),'["cherokee"]');
 assert.deepEqual(errors,[]);console.log('OK',tag);
 } catch(e){ console.log('CHYBA',tag,e.stack.slice(0,850),errors.slice(0,4)); await photo('failure'+width).catch(()=>{});process.exitCode=1; }
 finally {await context.close();}
}
(async()=>{const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});try{try{await visual(browser)}catch(e){console.error(e);process.exitCode=1}for(const t of [[375,667,'cs'],[667,375,'en'],[1440,900,'en']])await test(browser,...t)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});