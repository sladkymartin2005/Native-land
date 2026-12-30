const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
const [kind,id,view]=process.argv[2].split('-');
const phone=view!=='mac', size=phone?{width:375,height:667}:{width:960,height:540};
(async()=>{
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try {
    const p=await browser.newPage({viewport:size,screen:phone?size:{width:1440,height:900},hasTouch:phone,isMobile:phone,locale:'cs',reducedMotion:kind==='still'?'reduce':'no-preference'});
    p.setDefaultTimeout(300000);
    const errors=[];
    p.on('pageerror',err=>{errors.push(err.message);console.log('FAIL',err.stack.slice(0,600))});
    p.on('console',m=>{if(/Error:|WebGL: INVALID|GL_INVALID|ERROR:|VALIDATE_STATUS|SHADER ERROR|Shader Error/.test(m.text())){console.log('FAIL',m.text().slice(0,680));errors.push(m.text().slice(0,150))}});
    await p.addInitScript(()=>{globalThis.nlCheck=true;localStorage.setItem('nl2:sound','false')});
    await p.route('**/js/camera.js*',async r=>{
      const response=await r.fetch(),src=await response.text();
      const body=src.replace("    if (!hinted)","    cancelAnimationFrame(frame); window.trial={camp,gl,canvas,render:(dt,a,p)=>camp.render(dt,a,p,fov,aspect),step:(ms)=>{cancelAnimationFrame(frame);tick(prev+ms);cancelAnimationFrame(frame);return [yaw,pitch,az,el]},pose:()=>[yaw,pitch,az,el]}; if (!hinted)");
      await r.fulfill({response,body});
    });
    await p.goto('http://localhost:8765/?norelief#camera/'+id);
    await p.waitForFunction(()=>window.trial||document.querySelector('.lookout.ready'));
    assert.ok(await p.evaluate(()=>!!window.trial),'camera did not start');
    const a=({cheyenne:Math.PI,arapaho:0,haida:2.6,ojibwe:1.2,iroquois:0})[id]??0;
    const run=async (y,dt,idx,save)=>{
      let result=await p.evaluate(({y,dt,save})=>{
        const {gl,canvas,camp,render}=trial;
        const time=performance.now(),b=new Uint8Array(4);render(dt,y,-.235);
        gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,b);
        return {ms:Math.round(performance.now()-time),calls:camp.info.render.calls,tris:camp.info.render.triangles,t:camp.windTime,error:gl.getError(),photo:save?canvas.toDataURL('image/jpeg',.91).split(',')[1]:null}
      },{y,dt,save});
      if(save)fs.writeFileSync('/tmp/qa/'+id+idx+'.jpg',Buffer.from(result.photo,'base64'));
      delete result.photo; console.log('FRAME',idx,JSON.stringify(result));assert.equal(result.error,0);return result;
    };
    let stats=[];
    for(const [j,y] of [a,a,a,a,a,a,a,a,a+.18,a+.36,a+1.57,a+3.14,a+4.71,a].entries()){
      stats.push(await run(y,1/60,j,[1,7,10,11,12].includes(j)));
    }
    const avg=(list,key)=>Math.round(list.reduce((t,v)=>t+v[key],0)/list.length);
    for(const [key,list] of [['steady',stats.slice(1,8)],['turn',stats.slice(8)]])console.log('MEAN',key,avg(list,'ms'),avg(list,'calls'),avg(list,'tris'));
    const pose=await p.evaluate(()=>trial.pose());await p.mouse.move(280,340);await p.mouse.down();await p.mouse.move(100,385,{steps:10});const moved=await p.evaluate(()=>trial.step(34));await p.mouse.up();
    console.log('POSE',pose,moved);
    assert.ok(moved[0]>pose[0]&&moved[1]>pose[1]);assert.deepEqual(errors,[]);
    console.log('OK',id,view);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
