const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ver = require('./version.json').v;
const url = 'http://localhost:8765/?norelief';
const en = 'Explore Indigenous North America.';
const cz = 'Poznej původní národy Severní Ameriky.';
async function flyTest(browser) {
 for(const [width,height] of [[375,667],[960,600]]){
 const p=await browser.newPage({viewport:{width,height},locale:'cs'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{localStorage.setItem('nl2:sound','false')});
 await p.goto(url);await p.waitForSelector('#intro-go:not([disabled])');
 await p.evaluate(async()=>{
  await Promise.all([...document.querySelectorAll('#eagle-textures img')].map(i=>i.decode()));
  const raf=window.requestAnimationFrame.bind(window);
  const timeout=window.setTimeout.bind(window);
  window.setTimeout=(fn,ms,...a)=>timeout(fn,ms===7400&&fn.name==='finish'?180000:ms,...a);
  window.requestAnimationFrame=f=>f.name==='frame'&&String(f).includes('bird.draw')?(window.shot=f,0):raf(f);
  document.querySelector('#intro-go').click();
 });
 await p.waitForFunction(()=>window.shot!==undefined,null,{timeout:6000});
 for(const t of [0,970,1340,1750,2260,3100,3800,4450]){
 await p.evaluate(t=>window.shot(1000+t),t);
 if(t>0&&t<4450){
 const info=await p.evaluate(()=>{let c=document.querySelector('#eagle canvas');return [!!c,!!c?.getContext('webgl2'),getComputedStyle(document.querySelector('#eagle')).transform]});
 console.log('TEST',width,t,info);assert.ok(info[0]&&info[1]);
 await p.screenshot({path:'/tmp/qa/'+width+'-'+t+'.jpg',type:'jpeg',quality:76});
 }}
 await p.waitForSelector('#intro',{state:'hidden'});assert.deepEqual(errors,[]);await p.close();console.log('OK let',width);
 }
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
(async()=>{const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});try{try{await flyTest(browser)}catch(e){console.error(e);process.exitCode=1}for(const t of [[375,667,'cs'],[667,375,'en'],[1440,900,'en']])await test(browser,...t)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});