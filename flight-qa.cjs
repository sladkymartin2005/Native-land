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
 p.on('pageerror',e=>errors.push(e.message));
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
    ctx.drawImage(canvas,450*(i%3)-32,Math.floor(i/3)*310-6,514,321);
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
 assert.deepEqual(errors,[]);console.log('OK letu a zavření osady');await p.close();
}
(async()=>{const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});try{await visual(browser)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});