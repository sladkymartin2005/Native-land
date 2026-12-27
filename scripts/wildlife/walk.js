// node walk.js <druh> <scénář> <out> : scénáře se simulují a snímky se složí do jedné mřížky
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const R=require('path').resolve(__dirname,'../..');
const mt={'.html':'text/html','.js':'text/javascript','.json':'application/json','.webp':'image/webp'};
const [,,sp,scen='stand',out='w',W='460',H='340',extra='{}']=process.argv;
const page=`<script type=importmap>{"imports":{"nl/homes":"/js/homes.js","nl/beasts":"/js/beasts.js"}}</script><body style="margin:0"><script type=module>
import * as T from '/vendor/three/three.js';import * as BB from '/js/beasts.js';
const src=await (await fetch('/js/camp.js')).text(),cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b));
const clock={value:30},cover={value:0},keep=o=>o;const lib=new Function('T','clock','cover','keep','U','PUSH',cut('const { sin, cos','const V = ')+cut('const WIND','const SKY')+cut('  function tune','  const add =')+'return {tune}')(T,clock,cover,keep,{herd:{value:null},crop:{value:new T.Vector4()},push:{value:[]}},8);
const W=${W},H=${H},EX=${extra};const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W,H);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.8;r.setClearColor('#93a7b5');document.body.append(r.domElement);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,W/H,.1,300);const sun=new T.DirectionalLight('#ffe3bd',4.4);sun.position.set(-6,7,5);scene.add(sun,new T.HemisphereLight('#bcd2ee','#6f6246',1.5));
const bump=EX.flat?0:1,height=(x,z)=>bump*(.16*Math.sin(x*.9)*Math.sin(z*.7+1)+.05*Math.sin(x*2.3+z*1.7));
{const g=new T.PlaneGeometry(60,60,240,240);g.rotateX(-Math.PI/2);const p=g.attributes.position,c=[];for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,height(x,z));const q=(Math.floor(x*2)+Math.floor(z*2))&1;c.push(.24+.05*q,.25+.05*q,.13+.03*q)}g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();scene.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:1})))}
const info=await (await fetch('/fa/${sp}.json')).json(),bin=await (await fetch('/fa/f-${sp}.bin')).arrayBuffer();const geos=BB.parse(bin,info).map(g=>BB.shelled(g,EX.shells??12));
if(EX.doe)for(const g of geos)g.setDrawRange(0,g.userData.body);
const m=lib.tune(new T.MeshStandardMaterial({metalness:0,side:T.FrontSide}),{...BB.FUR(),through:.3});m.alphaToCoverage=true;
const world={scene,height};const b=new BB.Beast(world,'${sp}',info,geos,m,{size:1});b.x=0;b.z=0;b.h=EX.h??Math.PI/2;b.stand();
const cv=document.createElement('canvas'),nx=EX.nx??4,ny=EX.ny??3;cv.width=W*nx;cv.height=H*ny;const cx=cv.getContext('2d');
const shot=(i,view)=>{const s=b.s,t=b.p[2].clone().lerp(b.p[0],.4);const az=view?.az??0,d=(view?.d??EX.d??4.2)*s;t.y=height(b.x,b.z)+(view?.y??.45)*s;if(view?.z)t.addScaledVector(new T.Vector3(Math.sin(b.h),0,Math.cos(b.h)),view.z*s);cam.position.set(t.x+Math.sin(b.h-Math.PI/2+az)*d,t.y+(view?.el??.10)*d,t.z+Math.cos(b.h-Math.PI/2+az)*d);cam.lookAt(t);cam.updateMatrixWorld();
 world.camera=cam;b.show({x:b.x+(view?.far??5),z:b.z},12);b.mesh.geometry.instanceCount=EX.shells??12;r.render(scene,cam);cx.drawImage(r.domElement,i%nx*W,Math.floor(i/nx)*H)};
const sim=(t,f)=>{const n=Math.round(t*60);for(let i=0;i<n;i++){f?.(1/60);b.x+=Math.sin(b.h)*b.v/60;b.z+=Math.cos(b.h)*b.v/60;b.h+=b.w/60;b.step(1/60);b.pose(1/60)}};
window.go=async()=>{const S='${scen}';let i=0,ov=0;
 if(S=='stand'){sim(.5);shot(i++);shot(i++,{az:-.8});shot(i++,{az:Math.PI/2+.2});shot(i++,{az:.9});shot(i++,{z:.38,y:.72,d:1.6});shot(i++,{z:.38,y:.72,d:1.6,az:-1.0});shot(i++,{az:-Math.PI/2+.5});b.graze.to=1;sim(4);shot(i++);shot(i++,{az:-.9});b.graze.to=0;sim(3);b.lie.to=1;sim(1.1);shot(i++);sim(4);shot(i++);shot(i++,{az:-.9})}
 if(S=='quad'){sim(.5);shot(i++);shot(i++,{az:.75});shot(i++,{z:.55,y:EX.hy??.75,d:1.7,az:.45});b.graze.to=1;sim(4);shot(i++)}
 if(S=='walk'||S=='run'){const v=S=='run'?b.kind.run*.7:b.kind.walk;sim(3,d=>{b.v+=(v-b.v)*d*2});const T_=S=='run'?.045:.09;for(;i<nx*ny;){shot(i++,{far:5});ov=Math.max(ov,b.over);sim(T_)}}
 if(S=='turn'){sim(2,d=>{b.v+=(b.kind.walk*.7-b.v)*d*2;b.w=.8;b.bend.to=.4;b.bend.go(d)});for(;i<nx*ny;){shot(i++,{az:EX.az??-.5});sim(.3,d=>{b.bend.go(d)})}}
 return [cv.toDataURL('image/jpeg',.92),ov,r.info.render.triangles]};window.ok=1</script>`;
const s=http.createServer((q,res)=>{const u=decodeURIComponent(q.url).split('?')[0];if(u=='/'){res.writeHead(200,{'content-type':'text/html'});return res.end(page)}const f=u.startsWith('/fa/')?__dirname+'/out/'+u.slice(4):path.join(R,u);fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);return res.end()}res.writeHead(200,{'content-type':mt[path.extname(f)]||'application/octet-stream'});res.end(d)})}).listen(0,async()=>{
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,600)));const seen=new Set();p.on('console',m=>{const x=m.text();if(!/GPU stall|favicon|404/.test(x)&&!seen.has(x.slice(0,60))){seen.add(x.slice(0,60));console.log(x.slice(0,1500))}});
await p.goto('http://localhost:'+s.address().port+'/');try{await p.waitForFunction('window.ok',null,{timeout:20000});const r=await p.evaluate('go()');fs.writeFileSync(__dirname+'/'+out+'.jpg',Buffer.from(r[0].split(',')[1],'base64'));console.log(sp,scen,'přesah nohy',r[1].toFixed(3),r[2])}catch(e){console.log(e.message.slice(0,300))}await b.close();process.exit()});
