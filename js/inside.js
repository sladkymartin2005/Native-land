/* Pohled dovnitř obydlí: rozhlížecí obraz vypočítaný předem v Blenderu (scripts/inside) ve dvou vrstvách, denní světlo zvenku a světlo ohně.
   Tady se vrstvy sečtou podle denní doby, oheň mihotá, plameny a kouř se přehrávají ze stejné simulace jako venku. Popisky ukazují, kde se spalo, vařilo a kudy odcházel kouř. */
import { L, calm, V, esc, tidy } from 'nl/core';
import { file, path, phone } from 'nl/stock';
import { icon } from 'nl/icons';

const { sin, cos, atan2, hypot, PI, min, max, exp, tan } = Math, clamp = (v, a, b) => max(a, min(b, v));

/* spots: [klíč, kde je značka (směr doprava, výška, ve stupních), kam se kamera otočí, jak si oči zvyknou (násobek expozice), text]; ev = celková expozice, note = věta k úvodu */
const HOME = {
  tipi: {
    name: ['Uvnitř týpí', 'Inside a tipi'],
    spots: [
      ['sleep', [-58, -17], [-60, -26], 1.7, ['Kožešiny ležely po obvodu na vrstvě trávy, hlavou k opěradlům z vrbových prutů. Přes den se na nich sedělo. Vnitřní závěs držel teplo a chránil před průvanem i vlhkem.', 'Hides lay around the edge on a bed of grass, by backrests of willow rods. In daytime people sat on them. The inner lining kept warmth in and draughts and damp out.']],
      ['cook', [0, -3], [0, -26], 1, ['Uprostřed hořel malý oheň, který hřál, svítil a vařilo se na něm. Kovové kotlíky se získávaly výměnným obchodem.', 'A small fire in the middle gave heat and light and was used for cooking. Metal kettles came through trade.']],
      ['smoke', [0, 44], [0, 58], .8, ['Otvorem nahoře. Dvě kožené chlopně po stranách se zvenku natáčely tyčemi podle větru, aby se kouř nevracel dovnitř.', 'Through the opening at the top. Two hide flaps beside it were turned from outside with poles to suit the wind, so the smoke would not blow back in.']],
    ],
  },
  longhouse: {
    name: ['Uvnitř dlouhého domu', 'Inside a longhouse'], ev: 1.45,
    spots: [
      ['sleep', [-44, -4], [-46, -18], 1.9, ['Na plošinách po obou stranách uličky, asi třicet centimetrů nad zemí. Přes den se na nich sedělo a pracovalo, na policích nad nimi ležely zásoby.', 'On platforms along both sides of the aisle, about a foot above the ground. By day people sat and worked on them, and supplies were kept on the shelves above.']],
      ['cook', [0, -5], [0, -26], 1, ['Na ohních uprostřed uličky. Jeden oheň sloužil dvěma rodinám, které bydlely naproti sobě.', 'On fires down the middle of the aisle. Two families living opposite each other shared one fire.']],
      ['smoke', [0, 42], [0, 46], .9, ['Otvorem ve střeše nad každým ohněm. Za deště a sněhu se dal přikrýt kusem kůry.', 'Through a hole in the roof above each fire. In rain or snow it could be covered with a sheet of bark.']],
    ],
  },
  igloo: {
    name: ['Uvnitř iglú', 'Inside an igloo'], ev: .62,
    spots: [
      ['sleep', [6, 6], [4, -14], 1, ['Na vyvýšeném lůžku ze sněhu, pokrytém kožešinami karibu. Teplý vzduch stoupá, takže tu bylo nejtepleji. Studený zůstával dole u vchodu.', 'On a raised platform of snow covered with caribou skins. Warm air rises, so this was the warmest place. The cold stayed low, by the entrance.']],
      ['cook', [-67, -8], [-56, -20], .9, ['Nad lampou qulliq z mastku. Hořel v ní olej z tuleního tuku a knot byl z mechu nebo suchopýru. Lampa také svítila, hřála a sušilo se u ní oblečení.', 'Over the qulliq, a soapstone lamp. It burned seal oil with a wick of moss or cottongrass. It also gave light and heat, and clothes were dried by it.']],
      ['smoke', [-5, 49], [-5, 42], 1, ['Malým otvorem v klenbě. Dřevo se skoro nepálilo: bylo ho málo a v uzavřeném domě by bylo příliš kouře.', 'Through a small hole in the dome. Wood was rarely burned: it was scarce and made too much smoke in a closed house.'], ['Kudy odcházel vzduch', 'Where the air escaped']],
    ],
  },
  hogan: { lit: 7,
    name: ['Uvnitř hoganu', 'Inside a hogan'], note: ['Hogan je i místem obřadů. Tady vidíš jen všední den.', 'A hogan is also a place of ceremony. Here you see only everyday life.'],
    spots: [
      ['sleep', [-44, -8], [-46, -24], 1.4, ['Na ovčích kůžích rozložených na udusané zemi. Věci rodiny ležely na hliněném stupni podél stěn.', 'On sheepskins spread over the packed earth floor. The family’s things were kept on the earth ledge along the walls.']],
      ['cook', [0, -4], [0, -28], 1, ['Na ohni uprostřed podlahy, který dům i vytápěl. Dveře míří na východ, k vycházejícímu slunci.', 'On the fire in the middle of the floor, which also heated the house. The door faces east, toward the rising sun.']],
      ['smoke', [0, 42], [0, 56], .9, ['Otvorem ve střeše nad ohněm. Klády se kladly do kruhu, každá řada blíž ke středu, až zbyl jen ten otvor.', 'Through the hole in the roof above the fire. Logs were laid in rings, each closer to the middle, until only the hole was left.']],
    ],
  },
  earthlodge: {
    name: ['Uvnitř hliněného domu', 'Inside an earth lodge'],
    spots: [
      ['sleep', [-37, 6], [-38, -8], 2, ['Na lůžkách po obvodu domu, mezi sloupy vnějšího kruhu. Osobní věci byly uložené pod nimi.', 'On beds around the edge, between the posts of the outer ring. Personal things were kept under them.']],
      ['cook', [-7, -1], [-6, -22], 1, ['Na ohništi uprostřed, mezi čtyřmi hlavními sloupy. Kukuřici a další zásoby chránily jámy vykopané v podlaze.', 'On the hearth in the center, between the four main posts. Corn and other supplies were kept in pits dug into the floor.']],
      ['smoke', [-7, 54], [-7, 42], .85, ['Otvorem uprostřed střechy. Za špatného počasí ho na horním Missouri přikrývali převráceným kulatým člunem z kůže.', 'Through the hole in the middle of the roof. In bad weather, people on the upper Missouri covered it with an upturned round hide boat.']],
    ],
  },
  wigwam: {
    name: ['Uvnitř vigvamu', 'Inside a wigwam'],
    spots: [
      ['sleep', [-46, -6], [-46, -22], 1.35, ['Na nízkých lavicích podél stěn, vystlaných rohožemi a kožešinami. Přes den se na nich sedělo.', 'On low benches along the walls, spread with mats and furs. By day people sat on them.']],
      ['cook', [0, -4], [0, -28], 1, ['Na ohni uprostřed, který i hřál. V zimě pomáhaly proti chladu rohože z orobince zavěšené uvnitř pod kůrou.', 'On the fire in the middle, which also gave warmth. In winter, cattail mats hung inside the bark helped keep out the cold.']],
      ['smoke', [0, 60], [0, 52], .8, ['Otvorem ve vrcholu klenby, kde kůra nebo rohože zůstaly rozevřené.', 'Through an opening at the top of the dome, where the bark or mats were left parted.']],
    ],
  },
  plankhouse: {
    name: ['Uvnitř prkenného domu', 'Inside a plank house'], note: ['Vyřezávané sloupy a erby patří rodinám, proto tu chybějí.', 'Carved posts and crests belong to families, so they are not shown.'],
    spots: [
      ['sleep', [-50, 0], [-50, -10], 1.8, ['Na širokých plošinách podél stěn. Rodiny na nich měly i zásoby a svoje věci.', 'On wide platforms along the walls. Families also kept supplies and belongings there.']],
      ['cook', [0, -4], [0, -18], 1, ['Na velkém ohništi uprostřed. Nad ním se v kouři sušily ryby.', 'On the large hearth in the middle. Fish were dried in the smoke above it.']],
      ['smoke', [-4, 27], [0, 36], .85, ['Mezerou ve střeše. Prkna nad ohněm se dala odsunout podle počasí.', 'Through a gap in the roof. The boards above the fire could be moved to suit the weather.']],
    ],
  },
  pueblo: {
    name: ['Uvnitř domu v pueblu', 'Inside a pueblo house'], note: ['Je to obytná místnost, ne kiva.', 'This is a living room, not a kiva.'],
    spots: [
      ['sleep', [13, -19], [24, -24], 1.5, ['Nejspíš na podlaze, na kožešinách. Tkané houně se ve dne nosily přes ramena a v noci sloužily jako přikrývky.', 'Probably on the floor, on skins. Woven blankets were worn over the shoulders by day and used as covers at night.']],
      ['cook', [22, 2], [22, -8], 1, ['V rohovém krbu. Kukuřice se mlela na šikmých kamenech ve schránkách z desek u zdi.', 'In the corner fireplace. Corn was ground on sloping stones set in slab bins by the wall.']],
      ['smoke', [-20, 32], [-16, 26], .8, ['Ve starších domech otvorem ve střeše, kterým se po žebříku chodilo dovnitř. Později dýmníkem a komínem nad krbem.', 'In older houses, through the roof hatch, where people came in by ladder. Later, up a hood and chimney above the fireplace.']],
    ],
  },
};
const NAMES = { sleep: ['Kde se spalo', 'Where people slept'], cook: ['Kde se vařilo', 'Where they cooked'], smoke: ['Kudy odcházel kouř', 'Where the smoke went'] };

/* síla a barva denního světla, světla ohně a expozice */
const LIGHT = { dawn: [[.60, .47, .40], 1.05, 2.5], day: [[1, 1, 1], .9, 2.2], dusk: [[.70, .43, .25], 1.1, 2.4], night: [[.007, .010, .018], 1, 2.7] };

const VS = '#version 300 es\nin vec2 p;out vec2 s;void main(){s=p;gl_Position=vec4(p,0.,1.);}';
const FS = (b, m) => `#version 300 es
precision highp float;precision highp sampler2D;in vec2 s;out vec4 o;
uniform sampler2D A,D,F,M,Q,K;uniform mat3 R;uniform vec2 lens;uniform vec3 day,fire,hole;uniform vec4 front;uniform float glow,expo,clock,size,amb,wake,lit,lod;
const float PI=3.14159265;
vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 lum(sampler2D t,vec2 u){return (exp2(textureLod(t,u,max(0.,lod-1.)).rgb*9.)-1.)/60.;}
vec2 cell(vec2 p,float i,vec2 n){p=clamp(p,vec2(.006,.004),vec2(.994,.996));return vec2((mod(i,n.x)+p.x)/n.x,(floor(i/n.x)+1.-p.y)/n.y);}
vec2 flame(vec2 p,float t){float a=mod(floor(t),${b.n}.),k=fract(t),v=${b.rise[0].toFixed(5)}+${b.rise[1].toFixed(5)}*p.y;return mix(texture(Q,cell(p-vec2(0.,v*k),a,vec2(${b.cols}.,${b.rows}.))).rg,texture(Q,cell(p+vec2(0.,v*(1.-k)),mod(a+1.,${b.n}.),vec2(${b.cols}.,${b.rows}.))).rg,smoothstep(.15,.85,k));}
float puff(vec2 p,float t){float a=mod(floor(t),${m.n}.),k=fract(t);vec2 n=vec2(${m.cols}.,${m.rows}.);float x=mix(texture(K,cell(p-vec2(0.,${m.rise}*k),a,n)).r,texture(K,cell(p+vec2(0.,${m.rise}*(1.-k)),mod(a+1.,${m.n}.),n)).r,smoothstep(0.,1.,k));return max(x*x-.0006,0.);}
vec3 film(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);c=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
void main(){
  vec3 d=normalize(R*vec3(s.x*lens.x,1.,s.y*lens.y));vec2 u=vec2(.5+atan(d.x,d.y)/(2.*PI),.5-asin(clamp(d.z,-1.,1.))/PI);
  vec3 a=lin(textureLod(A,u,lod).rgb),e0=lum(D,u),c=a*(e0*mix(vec3(lit),vec3(1.),smoothstep(vec3(.3),vec3(1.3),e0))*day+lum(F,u)*glow);   // lit: oko si na šero uvnitř zvykne, průhled do nebe zůstane, jak je
  if(size>0.){
    vec2 n=normalize(fire.xy),r=vec2(n.y,-n.x);float D0=length(fire.xy),q=dot(d.xy,n);
    if(q>.04){
      vec3 h=d*(D0/q);float x=dot(h.xy,r),y=h.z-fire.z,see=1.;vec2 w=(u-front.xy)/(front.zw-front.xy);if(w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.)see=texture(M,w).r;
      float top=hole.z-fire.z,e=y/top;                                                                 // kouř: řídký sloup od ohně až k otvoru
      if(e>.02&&e<1.05){float k=dot(hole.xy-fire.xy,r)*smoothstep(.1,1.,e),W=.34+.75*e;vec2 p=vec2((x-k)/(W*1.9)+.5,e*.9+.03);if(p.x>0.&&p.x<1.){float z=puff(p,clock*13.),f=(1.-exp(-z*3.))*.30*smoothstep(.03,.16,e)*(1.-smoothstep(.80,1.04,e))*mix(1.,see,step(e,.35));c=mix(c,day*amb*(.5+.8*e)+vec3(1.,.36,.10)*glow*.055*exp(-e*5.),f);}}
      vec3 E=vec3(0.);float al=0.;
      for(int i=0;i<3;i++){vec4 g=i==0?vec4(0.,1.,1.,0.):i==1?vec4(-.15,.66,1.13,30.):vec4(.17,.74,.91,57.);vec2 p=vec2((x/size-g.x)/(${b.w.toFixed(3)}*g.y)+.5,(y/size-(${b.y0.toFixed(3)}))/(${b.h.toFixed(4)}*g.y*1.04));if(p.x<=0.||p.x>=1.||p.y<=0.||p.y>=1.)continue;if(i==1)p.x=1.-p.x;
        vec2 z=flame(p,clock*${b.fps}.*g.z+g.w);float k=max(z.r-.035,0.);k*=k*1.07;E+=vec3(1.,.125+.30*z.g*z.g,.004+.075*z.g*z.g*z.g)*k*2.6;al+=k*3.;}
      c=mix(c,c*exp(-al),see*.6)+E*see*(glow>0.?1.:0.);
    }}
  c=film(c*expo*wake);o=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1.);}`;

/* host = okno osady; on.out() = člověk chce ven. Vrací { close, time } */
export async function inside(host, kind, time, { small, progress }) {
  const canvas = document.createElement('canvas'), marks = document.createElement('div'), stop = new AbortController(), home = HOME[kind], signal = stop.signal; let closed = false, raf = 0;
  canvas.className = 'in-view'; marks.className = 'in-marks';
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw Error('WebGL');
  const most = min(gl.getParameter(gl.MAX_TEXTURE_SIZE), small ? 5120 : 8192), get = (u) => fetch(u, { signal }).then((r) => { if (!r.ok) throw Error(u); return r; });
  const light = phone(), data = (await (await get('data/inside.json?v=' + V)).json())[kind], book = data.fire && await (await get(file('flame.json'))).json(); let got = 0;
  const names = ['', '-day', '-fire', ...(book ? ['-front'] : [])].map((k) => 'in-' + kind + k + '.webp').concat(book ? ['flame.webp', 'smoke.webp'] : []);
  const pics = await Promise.all(names.map(async (n) => {
    const i = new Image(); i.src = URL.createObjectURL(await (await get(path(n, light))).blob()); await i.decode(); URL.revokeObjectURL(i.src); progress?.(++got / names.length);
    if (i.width <= most) return i; const c = document.createElement('canvas'); c.width = most; c.height = i.height * most / i.width | 0; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(i, 0, 0, c.width, c.height); return c;          // telefonu stačí méně bodů, než má předloha
  }));
  if (signal.aborted) throw Error('stale');
  const b = book ?? { n: 1, cols: 1, rows: 1, rise: [0, 0], w: 1, h: 1, y0: 0, fps: 1 }, prog = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS(b, book?.smoke ?? { n: 1, cols: 1, rows: 1, rise: '0.0' })]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s) || 'shader'); gl.attachShader(prog, s); }
  gl.linkProgram(prog); gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const at = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n), u = Object.fromEntries(['R', 'lens', 'day', 'fire', 'hole', 'front', 'glow', 'expo', 'clock', 'size', 'amb', 'wake', 'lit', 'lod'].map((n) => [n, U(n)]));
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  pics.forEach((p, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, p); if (i < 3) gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, i < 3 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, i < 3 ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); });
  ['A', 'D', 'F', 'M', 'Q', 'K'].slice(0, pics.length).forEach((n, i) => gl.uniform1i(U(n), i)); if (gl.isContextLost()) throw Error('webglcontextlost');
  if (data.fire) { gl.uniform3fv(u.fire, data.fire); gl.uniform4fv(u.front, data.front); gl.uniform1f(u.size, data.size); } gl.uniform3fv(u.hole, data.hole ?? [0, 0, 1]); gl.uniform1f(u.lit, home.lit ?? 1);

  /* značky */
  const D = PI / 180; marks.innerHTML = home.spots.map(([k, , , , , n = NAMES[k]], i) => `<button type="button" data-spot="${i}" aria-pressed="false">${icon(k)}<span>${esc(L(n))}</span></button>`).join('');
  const wide = [], dots = [...marks.children], foot = host.querySelector('footer'), before = foot.innerHTML; host.querySelector('canvas').after(canvas, marks); host.classList.add('within');
  let floor = 1e4; const level = () => { floor = foot.querySelector('h2').getBoundingClientRect().top - marks.getBoundingClientRect().top; };          // kde začíná popisek dole: nad ním značky plynule zmizí
  const intro = () => { foot.innerHTML = `<h2>${esc(L(home.name))}</h2><p>${esc(L(['Tažením se rozhlédneš kolem sebe.', 'Drag to look around.']))}${home.note ? ' ' + esc(L(home.note)) : ''}</p><button type="button" class="in-door" data-cam="out">${icon('leave')}${esc(L(['Zpátky ven', 'Back outside']))}</button>`; tidy(foot); level(); };
  const tell = (i) => { const s = home.spots[i]; dots.forEach((x, k) => x.setAttribute('aria-pressed', k === i)); foot.innerHTML = `<h2>${esc(L(s[5] ?? NAMES[s[0]]))}</h2><p>${esc(L(s[4]))}</p><button type="button" class="in-door" data-cam="out">${icon('leave')}${esc(L(['Zpátky ven', 'Back outside']))}</button>`; tidy(foot); level(); az = near(s[2][0] * D, yaw); el = clamp((s[2][1] - (H > W ? 7 : 3)) * D, -1.2, 1.35); };
  const near = (a, b) => b + ((a - b + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; intro();

  const still = calm(), top = host.querySelector('.look-tag'); let roof = 0, side = 0, eyes = 1, yaw = 0, pitch = -.3, az = 0, el = pitch, drag, clock = 3, prev = performance.now(), wake = still ? 1 : 0, now = LIGHT[time], mix = now.flat(), W = 1, H = 1, lens = [1, 1], q = min(devicePixelRatio, 3), seen = 0, spin = [0, 0];
  const size = () => { level(); roof = top.getBoundingClientRect().bottom + 24; side = roof + 74; wide.length = 0; W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * q; canvas.height = H * q; gl.viewport(0, 0, canvas.width, canvas.height); const t = tan((W < H ? 80 : 62) * D / 2); lens = [t * W / H, t]; gl.uniform2fv(u.lens, lens);
    gl.uniform1f(u.lod, Math.max(0, Math.log2(pics[0].width / (2 * PI) / (canvas.height / 2 / t)) - .2)); };          // na menší obrazovce se body předlohy průměrují, jinak by srst při otáčení zrnila
  const flick = (t) => .86 + .09 * sin(t * 7.3) * sin(t * 3.1 + 1) + .07 * sin(t * 13.7 + 2 * sin(t * 2.3)) + .05 * sin(t * 23.1 + 1.7);
  function draw(t) {
    if (closed || document.hidden) return; const dt = max(0, min(.1, (t - prev) / 1000)); prev = t; seen += dt;
    if (!drag) { az += spin[0] * dt; el = clamp(el + spin[1] * dt, -1.2, 1.35); spin = spin.map((v) => v * exp(-dt * 4)); }
    const f = still ? 1 : 1 - exp(-dt * (drag ? 18 : 5)); yaw += (az - yaw) * f; pitch += (el - pitch) * f; if (!still) clock += dt; wake += (1 - wake) * (1 - exp(-dt * 2.2));
    const to = LIGHT[time].flat(); mix = mix.map((v, i) => v + (to[i] - v) * (still ? 1 : 1 - exp(-dt * 3)));
    let sum = .35, ev = .35; for (const [, , [A, E], k] of home.spots) { const g = exp(-((near(A * D, yaw) - yaw) ** 2 + (E * D - pitch) ** 2) / .22); sum += g; ev += g * k; } eyes += (ev / sum - eyes) * (still ? 1 : 1 - exp(-dt * 1.6));          // oči si zvykají: v šeru se obraz pomalu zesvětlí
    const a = cos(yaw), s = sin(yaw), c = cos(pitch), p = sin(pitch);
    gl.uniformMatrix3fv(u.R, false, [a, -s, 0, s * c, a * c, p, -s * p, -a * p, c]); gl.uniform3f(u.day, mix[0], mix[1], mix[2]); gl.uniform1f(u.glow, mix[3] * (still ? .95 : data.calm ? 1 + .25 * (flick(clock) - .86) : flick(clock))); gl.uniform1f(u.expo, mix[4] * (home.ev ?? 1) * eyes); gl.uniform1f(u.amb, .34); gl.uniform1f(u.clock, clock); gl.uniform1f(u.wake, wake * wake); gl.drawArrays(gl.TRIANGLES, 0, 3);
    dots.forEach((x, i) => { const [A, E] = home.spots[i][1], h = A * D, v = E * D, X = sin(h) * cos(v), Y = cos(h) * cos(v), Z = sin(v), rx = a * X - s * Y, fw = (s * X + a * Y) * c + Z * p, up = -(s * X + a * Y) * p + Z * c, on = fw > .15, sx = on ? rx / fw / lens[0] : 9, sy = on ? up / fw / lens[1] : 9; x.hidden = !(Math.abs(sx) < 1.05 && Math.abs(sy) < 1.05) || (1 - sy) / 2 * H < roof; if (x.hidden) return; const y = (1 - sy) / 2 * H, half = (wide[i] ??= x.offsetWidth) / 2, o = Math.min(clamp((floor - y - 8) / 22, 0, 1), y > side ? 1 : clamp((W - 62 - (sx + 1) / 2 * W - half) / 24 + 1, 0, 1)); x.style.transform = `translate(${((sx + 1) / 2 * W).toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; x.style.opacity = o.toFixed(2); x.style.pointerEvents = o < .5 ? 'none' : ''; });
    if (!still || Math.abs(az - yaw) + Math.abs(el - pitch) > 1e-3 || seen < .2) raf = requestAnimationFrame(draw); else raf = 0;
  }
  const go = () => { if (!raf && !closed) { prev = performance.now(); raf = requestAnimationFrame(draw); } }, on = (t, k, f) => t.addEventListener(k, f, { signal });
  const fit = () => { if (canvas.clientWidth && (canvas.clientWidth !== W || canvas.clientHeight !== H)) { size(); go(); } }, watch = new ResizeObserver(fit); watch.observe(canvas); signal.addEventListener('abort', () => watch.disconnect(), { once: true });          // iPhone ohlásí otočení dřív, než změní rozměry
  for (const g of ['resize', 'orientationchange']) on(window, g, fit); on(document, 'visibilitychange', () => { cancelAnimationFrame(raf); raf = 0; if (!document.hidden) go(); });
  let last = 0; const turnBy = (x, y, base) => { const k = 2 * lens[1] / H; az = base[2] + (base[0] - x) * k; el = clamp(base[3] + (y - base[1]) * k, -1.2, 1.35); };
  on(canvas, 'pointerdown', (e) => { if (drag) return; canvas.setPointerCapture(e.pointerId); drag = [e.clientX, e.clientY, az = yaw, el = pitch, e.pointerId]; spin = [0, 0]; last = [e.clientX, e.clientY, e.timeStamp]; go(); });
  on(canvas, 'pointermove', (e) => { if (!drag || e.pointerId !== drag[4]) return; turnBy(e.clientX, e.clientY, drag); const d = e.timeStamp - last[2]; if (d > 8) { const k = 2 * lens[1] / H * 1000 / d; spin = [spin[0] * .4 + (last[0] - e.clientX) * k * .6, spin[1] * .4 + (e.clientY - last[1]) * k * .6].map((v) => clamp(v, -3, 3)); last = [e.clientX, e.clientY, e.timeStamp]; } go(); });
  on(canvas, 'lostpointercapture', (e) => { if (drag && e.pointerId === drag[4]) { drag = null; if (still || e.timeStamp - last[2] > 90) spin = [0, 0]; } });
  on(marks, 'click', (e) => { const x = e.target.closest('[data-spot]'); if (x) { spin = [0, 0]; tell(+x.dataset.spot); go(); } });
  size(); raf = requestAnimationFrame(draw);
  return {
    kind, time(t) { time = t; go(); },
    key(dx, dy) { az += dx * .2; el = clamp(el + dy * .14, -1.2, 1.35); go(); },
    lost: (f) => on(canvas, 'webglcontextlost', f),
    close() { if (closed) return; closed = true; stop.abort(); cancelAnimationFrame(raf); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); marks.remove(); foot.innerHTML = before; host.classList.remove('within'); },
  };
}
