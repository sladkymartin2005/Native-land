const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ver = require('./version.json').v;
const url = 'http://localhost:8765/?norelief';
const en = 'Explore Indigenous North America.';
const cz = 'Poznej původní národy Severní Ameriky.';
async function flyTest(browser) {
 const id=process.argv[3]||'cheyenne';
 const mobile=process.argv[4]==='touch';
 const p=await browser.newPage({viewport:mobile?{width:375,height:667}:{width:520,height:340},screen:{width:1440,height:900},hasTouch:mobile,isMobile:mobile,locale:'cs'});
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('FAIL',e.stack.slice(0,600))});
 p.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log(m.text().slice(0,240));if(/Error:|WebGL: INVALID|GL_INVALID|ERROR:/.test(m.text())){console.log('FAIL',m.text().slice(0,580));errors.push(m.text().slice(0,110))}});
 await p.addInitScript(()=>{globalThis.nlCheck=true});
 await p.goto(url+'#fly/'+id);
 await p.waitForFunction(()=>window.nlFly?.land,null,{timeout:45000});
 console.log('Loading',await p.evaluate(async()=>{
    const F=nlFly;F.stop();console.log(screen.width,screen.height);if(Math.min(screen.width,screen.height)<700||matchMedia('(pointer:coarse)').matches)throw Error('Desktop missing');
    const start=performance.now();
    while(performance.now()-start<55000&&!document.querySelector('.soar.ready')){
       F.step(.09,1);await new Promise(r=>setTimeout(r,25));
    }
    for(let i=0;i<420&&F.land.stats.z<14;i++){F.step(.003,1);await new Promise(r=>setTimeout(r,24));}
    for(let i=0;i<32;i++)F.step(.1,1);
    F.step(.05);return [F.land.stats,F.P,F.tour];
 }));
 for(const [width,height] of mobile?[[375,667],[667,375]]:id==='cheyenne'?[[1440,900]]:[[960,600]]){
   await p.setViewportSize({width,height});
   const r=await p.evaluate(()=>{
     const F=nlFly; for(let i=0;i<38;i++) F.step(.1,1); F.step(.02);
     if(innerWidth===1440||innerWidth===960){
       const c=document.querySelector('.soar canvas'), g=document.createElement('canvas');
       g.width=1200;g.height=750;g.getContext('2d').drawImage(c,0,0,1200,750);window.shot=g.toDataURL('image/webp',.89).split(',')[1];
     }
     return [F.tour,F.P.z-F.land.ground(F.P.u,F.P.v),document.querySelector('.soar canvas').getContext('webgl2').getError()];
   });
   if(width===1440)fs.writeFileSync('media/fly/let.webp',Buffer.from(await p.evaluate(()=>window.shot),'base64'));
   await p.waitForTimeout(1200);
   await p.screenshot({timeout:180000,path:'/tmp/qa/flight'+width+'.jpg',type:'jpeg',quality:90});
   if(mobile&&width===375){
     await p.evaluate(()=>nlFly.step(.05));
     await p.screenshot({timeout:180000,path:'/tmp/qa/next375.jpg',type:'jpeg',quality:90});
   }
   console.log(width,r);assert.ok(r[0]&&r[1]>=26&&r[1]<180&&!r[2]);
 }
 assert.ok(await p.evaluate(()=>{let f=nlFly;f.held.add('l');f.step(.04);return !f.tour&&Number.isFinite(f.P.z)}));
 const to=await p.locator('[data-cam=land]').getAttribute('data-to');assert.equal(to,id);
 await p.locator('[data-cam=land]').evaluate(el=>el.click());
 await p.evaluate(()=>{for(let i=0;i<36;i++)nlFly.step(.10,1)});
 await p.waitForFunction(n=>location.hash==='#camera/'+n,id,{timeout:90000});
 console.log('OK landing',to);
 assert.deepEqual(errors,[]);
 await p.close();
}
async function test(browser, width, height, lang) {
 const context = await browser.newContext({viewport:{width,height},locale:lang,hasTouch:width<800,reducedMotion:'reduce',permissions:['geolocation'],geolocation:{longitude:-109.2,latitude:36.4}});
 const p=await context.newPage(), tag=width+'-'+lang, errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log('FAIL browser',e.stack)});
 p.on('console',m=>{ if(m.type()==='error')errors.push(m.text().slice(0,200)); });
 p.setDefaultTimeout(45000);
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
(async()=>{const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});try{if(process.argv[2]==='fly')await flyTest(browser);else for(const t of [[375,667,'cs'],[667,375,'en'],[1440,900,'en']])await test(browser,...t);}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});