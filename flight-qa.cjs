const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ver = require('./version.json').v;
const url = 'http://localhost:8765/?norelief';
const en = 'Explore Indigenous North America.';
const cz = 'Poznej původní národy Severní Ameriky.';
async function flyTest(browser) {
const p=await browser.newPage({viewport:{width:720,height:450},locale:'cs'});
const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('FAIL',e.stack)});
await p.addInitScript(()=>{globalThis.nlCheck=true;localStorage.setItem('nl2:sound','false')});
await p.goto(url+'#fly/-110.98,43.62');
await p.waitForFunction(()=>window.nlFly?.land,null,{timeout:100000});
const res=await p.evaluate(async()=>{
 const F=nlFly,P=F.P;F.stop();
 for(let i=0;i<180;i++){F.step(.06,1);if(document.querySelector('.soar.ready'))break;await new Promise(r=>setTimeout(r,140))}
 if(!document.querySelector('.soar.ready'))throw Error('terrain not ready '+JSON.stringify(F.land.stats));
 const canvas=document.querySelector('.soar canvas'),c=document.createElement('canvas');c.width=720;c.height=450;
 let checks=[],pics={};
 for(let [name,x,y,n] of [['glide',0,0,50],['up',0,1,16],['right',1,0,18],['down',0,-1,22],['left',-1,0,18],['level',0,0,35]]){
 F.stick.x=x;F.stick.y=y;
 for(let i=0;i<n;i++)F.step(.06,i!==n-1);
 c.getContext('2d').drawImage(canvas,0,0,720,450);
 pics[name]=c.toDataURL('image/jpeg',.80).split(',')[1];
 checks.push([name,P.bank,P.climb,P.speed,P.z]);
 }
 const ground=F.land.ground;
 F.land.ground=()=>900;const update=F.land.update;F.land.update=()=>{};
 P.u=(Math.floor(P.u*1500)+.44)/1500;P.v=(Math.floor(P.v*1500)+.5)/1500;
 P.z=2450;P.speed=585;P.h=0;
 F.stick.x=1;let peak=0,turn=0;
 for(let i=0;i<440;i++){let h=P.h;F.step(.05,1);peak=Math.max(peak,F.wind.circle);turn+=Math.atan2(Math.sin(P.h-h),Math.cos(P.h-h))}
 let gain=P.z-2450;
 F.stick.x=0;for(let i=0;i<40;i++)F.step(.05,1);
 F.land.ground=ground;F.land.update=update;
 return {checks,pics,peak,turn,gain,bank:P.bank,assist:F.wind.circle}
});
console.log('TEST',JSON.stringify(res.checks));
for(let [n,b] of Object.entries(res.pics))fs.writeFileSync('/tmp/qa/'+n+'.jpg',Buffer.from(b,'base64'));
assert.ok(res.checks[1][2]>.1&&res.checks[2][1]>.6&&res.checks[4][1]<-.6&&Math.abs(res.checks[5][1])<.02);
console.log('TEST thermal',res.peak,res.turn,res.gain,res.bank,res.assist);
assert.ok(res.peak>.5&&res.turn>6.28&&res.gain>100&&Math.abs(res.bank)<.01&&res.assist===0);
assert.deepEqual(errors,[]);await p.close();console.log('OK let');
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