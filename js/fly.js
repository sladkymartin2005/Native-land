/* Let orla: člověk sám letí nad skutečnou krajinou Severní Ameriky (js/land.js) a může přistát v kterékoli osadě.
   Ovládání: tažení prstem nebo myší jako páčka (do stran zatáčí, nahoru stoupá, dolů klesá), na klávesnici šipky. Nad osadou nejprve krouží, po zásahu do řízení plachtí volně.
   Rychlost roste s výškou nad zemí: nízko je vidět krajina zblízka, z výšky se rychle přeletí celé hory.
   Klepnutím na jméno místa k němu orel doletí a krouží nad ním (focus). */
import { L, S, D, t, V, esc, calm, frameClock, nation, nName, tidy, inside, dist, far } from 'nl/core';
import { mesh, feathers } from 'nl/flight';
import { createLand, program, AIR, mx, my, lon, lat } from 'nl/land';
import { phone, path, prints } from 'nl/stock';
import { nature } from 'nl/sound';
import { icon } from 'nl/icons';
import { placeIcon } from 'nl/ink';

const { sin, cos, tan, asin, atan, atan2, PI, min, max, abs, floor, hypot, exp, sqrt } = Math, CIRC = 40075016, TAU = 2 * PI, clamp = (v, a, b) => max(a, min(b, v)), wrap = (a) => ((a + 3 * PI) % TAU + TAU) % TAU - PI;

/* Odpolední slunce od západojihozápadu. Fotografie oblohy má slunce výš, proto se u obzoru stlačí (lift), jinak by nesedělo se stíny. */
const SUN = [252, 38], LOOK = { sky: 'tropic', at: .5951, height: 47.89, sun: [3.1, 2.78, 2.25], amb: [.60, .74, .92], fog: 50000, cloud: .6, expo: .90, crisp: .55 };

const EAGLE_V = `#version 300 es
layout(location=0) in vec3 a;layout(location=1) in vec3 b;uniform mat3 body,view;uniform vec3 seat;uniform vec4 lens;out vec3 w;out vec3 uv;
void main(){w=body*a;vec3 c=view*w+seat;uv=b;gl_Position=vec4(c.x*lens.x,c.y*lens.y,c.z*lens.z+lens.w,-c.z);}`;
const EAGLE_F = (air) => `#version 300 es
precision highp float;uniform sampler2D skin;uniform vec3 sunL,ambL;uniform mat3 view;uniform float mist;${air}
in vec3 w;in vec3 uv;out vec4 o;
void main(){vec3 n=normalize(cross(dFdx(w),dFdy(w))),e=-transpose(view)*vec3(0.,0.,1.);if(dot(n,e)>0.)n=-n;vec4 t=texture(skin,uv.xy);float row=uv.y*2112.;
  if(row<1800.&&abs(row-900.)>675.){float u=abs(row-900.),v=689.*(1.-uv.x);if(u>722.&&v>418.+.49*(u-722.))discard;if(u>809.&&u<846.&&v>230.&&v<281.-.96*(u-809.))discard;float s=smoothstep(675.,760.,u);vec2 d=vec2(3.2/689.,1.4/2112.)*s;vec4 l=texture(skin,uv.xy-d),r=texture(skin,uv.xy+d);if(l.a>t.a)t=l;if(r.a>t.a)t=r;}
  float cov=clamp((t.a-.42)/max(fwidth(t.a),.001)+.5,0.,1.);if(cov<.02)discard;vec3 c=t.rgb/t.a;float s=smoothstep(.015,.13,min(c.g,c.b)-c.r);c=mix(c,vec3(.12,.093,.076),s);c+=vec3(.05,.03,.016)*(1.-smoothstep(.17,.61,c.r));c=pow(c,vec3(2.2))*1.45;c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.74);          // peří je hnědé, ne rezavé
  float l=max(0.,dot(n,sunD)),back=max(0.,-dot(n,sunD))*.16;vec3 to=-normalize(e);float sheen=pow(max(0.,dot(n,normalize(sunD+to))),16.)*.020+pow(1.-max(0.,dot(n,to)),4.)*.012;vec3 k=c*uv.z*(sunL*(l+back)+ambL*(1.02+.46*n.z))+sunL*sheen*uv.z*(.35+l);o=vec4(film(mix(k,haze(vec3(0.,1.,0.)),mist*.18)),cov);}`;

/* když přístroji dojde grafická paměť, let se sám otevře znovu na stejném místě a úsporněji */
export async function soar(from, home) {
  const places = await fetch('data/fly/sites.json?v=' + V).then((r) => r.json()).catch(() => ({}));          // přesná místa osad v krajině: u skutečné vody a mimo dnešní města
  const r = await flight(home && places[home] ? places[home].p : from, false, home, places); return r.again ? flight(r.again, true, null, places) : r;
}
async function flight(from, lean, home, sites) {
  const root = document.createElement('dialog'), small = phone(), still = calm(), control = new AbortController(), signal = control.signal; root.className = 'lookout soar'; let finish; const done = new Promise((r) => { finish = r; });
  const label = (a, b) => esc(L([a, b])), button = (k, title, icon) => `<button type="button" data-cam="${k}" aria-label="${title}" title="${title}">${icon}</button>`, listen = (el, type, fn, o) => el.addEventListener(type, fn, { signal, ...o });
  root.setAttribute('aria-label', L(['Let orla', 'Eagle flight']));
  root.innerHTML = `<canvas></canvas><div class="soar-tags"></div><div class="soar-rose" aria-hidden="true"><img src="media/compass-dial-${S.lang}.webp?v=${V}" alt=""><img src="media/compass-needle.webp?v=${V}" alt=""><img src="media/compass-case.webp?v=${V}" alt=""></div><section class="soar-card" hidden></section><div class="soar-wait" role="progressbar" aria-valuemin="0" aria-valuemax="100"><p></p></div>
  <div class="look-controls">${button('sound', '', '')}${button('exit', label('Ukončit let', 'End flight'), icon('close'))}</div>
  <p class="soar-hint" aria-live="polite">${label(matchMedia('(hover:none)').matches ? 'Tažením prstu převezmeš řízení.' : 'Šipkami nebo tažením myši převezmeš řízení.', matchMedia('(hover:none)').matches ? 'Drag to take control.' : 'Use the arrow keys or drag to take control.')}</p>
  <footer><small></small><h2></h2><p></p><button type="button" class="in-door" data-cam="land" hidden></button></footer>`;
  document.body.append(root); root.showModal(); root.tabIndex = -1; root.focus();
  const canvas = root.querySelector('canvas'), tags = root.querySelector('.soar-tags'), wait = root.querySelector('.soar-wait'), [over, title, note] = ['footer small', 'footer h2', 'footer p'].map((q) => root.querySelector(q)), go = root.querySelector('[data-cam=land]'), rose = root.querySelector('.soar-rose'), card = root.querySelector('.soar-card'), [dial, needle] = rose.children;
  let closed = false, frame = 0, land = null, next = null, again = null; const P = { u: mx(from[0]), v: my(from[1]), z: 3000, h: from[2] ?? 0, bank: 0, climb: 0, speed: 600 }, stick = { x: 0, y: 0 }, held = new Set();
  const centre = { u: P.u, v: P.v, metre: CIRC * cos(from[1] * PI / 180) };
  let tour = !!home, angle = 0, framing = tour ? 1 : 0;
  if (tour) { P.v += 215 / centre.metre; P.speed = 14; P.h = .68; }          // přílet z jihu: osada, řeka i obzor jsou v záběru
  const sound = nature(); for (const g of ['pointerup', 'touchend', 'click', 'keydown']) listen(root, g, () => sound?.wake(), { capture: true }); sound?.wake();
  const ears = () => { const b = root.querySelector('[data-cam=sound]'), o = sound ? sound.on : false; b.hidden = !sound; b.innerHTML = icon(o ? 'sound' : 'muted'); b.setAttribute('aria-pressed', o); b.title = L(o ? ['Vypnout zvuk', 'Turn sound off'] : ['Zapnout zvuk', 'Turn sound on']); b.setAttribute('aria-label', b.title); }; ears();
  function close(to) { if (closed) return; closed = true; next = to ?? null; sound?.close(); control.abort(); cancelAnimationFrame(frame); root.classList.add('leave'); setTimeout(() => { land?.dispose(); gl?.getExtension('WEBGL_lose_context')?.loseContext(); root.close(); root.remove(); finish({ at: [lon(P.u), lat(P.v)], camp: next, again }); }, still ? 0 : 340); }
  const late = setTimeout(() => { if (!begun) root.classList.add('late'); }, 8000); signal.addEventListener('abort', () => clearTimeout(late));
  listen(root, 'cancel', (e) => { e.preventDefault(); close(); }); listen(window, 'hashchange', () => close());
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) { close(); throw Error('WebGL'); }
  listen(canvas, 'webglcontextlost', (e) => { e.preventDefault(); if (!closed) { root.classList.add('lost'); if (!lean) again = [lon(P.u), lat(P.v), P.h]; close(); } });

  /* ---------- příprava ---------- */
  const a0 = SUN[0] * PI / 180, e0 = SUN[1] * PI / 180, sun = [sin(a0) * cos(e0), cos(a0) * cos(e0), sin(e0)], turn = a0 - LOOK.at * TAU, look = { ...LOOK, lift: LOOK.height / SUN[1] - 1 };
  const dome = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, dome); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([150, 175, 200, 255]));
  const heaven = (async () => { await prints(); const i = new Image(); i.src = path('sky-' + LOOK.sky + '.webp', small); await i.decode(); if (closed) return; const w = small ? 2048 : 4096, c = document.createElement('canvas'); c.width = w; c.height = w / 2; const g = c.getContext('2d'); g.drawImage(i, 0, 0, w, w / 2); g.drawImage(c, 0, w / 4 - 8, w, 4, 0, w / 4 - 4, w, w / 4 + 4);          // pod obzorem pokračuje barva oparu
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, dome); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); c.width = 0; })();
  const air = AIR.replace(/HIGH/g, look.lift.toFixed(3)).replace(/SUNEL/g, e0.toFixed(4)).replace('EXPO', look.expo.toFixed(3)), bird = program(gl, EAGLE_V, EAGLE_F(air)), { data, indices, pose } = mesh(false), vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, 12 * i); } gl.bindVertexArray(null);
  const skin = gl.createTexture(), photos = [...document.querySelectorAll('#eagle-textures img')], plumes = Promise.all(photos.map((i) => i.decode().catch(() => {}))).then(() => { if (closed) return; const c = feathers(photos, small ? .6 : 1); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, skin); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); c.width = 0; gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });

  /* ---------- ovládání ---------- */
  let grip = null; const KEY = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd' }, used = () => { root.classList.add('flown'); };
  listen(canvas, 'pointerdown', (e) => { if (grip) return; canvas.setPointerCapture(e.pointerId); grip = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  listen(canvas, 'pointermove', (e) => { if (grip?.id !== e.pointerId) return; const r = small ? 74 : 130, x = (e.clientX - grip.x) / r, y = (grip.y - e.clientY) / r; stick.x = clamp(x, -1, 1); stick.y = clamp(y, -1, 1); if (abs(x) + abs(y) > .5) used(); if (abs(x) > 1.5) grip.x += (abs(x) - 1.5) * r * Math.sign(x); if (abs(y) > 1.5) grip.y -= (abs(y) - 1.5) * r * Math.sign(y); });
  for (const g of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(canvas, g, (e) => { if (grip?.id === e.pointerId) { grip = null; stick.x = stick.y = 0; } });
  for (const g of ['gesturestart', 'dblclick', 'contextmenu']) listen(root, g, (e) => e.preventDefault());
  listen(window, 'keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return close(); } const k = KEY[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k || e.metaKey || e.ctrlKey) return; e.preventDefault(); e.stopPropagation(); held.add(k); used(); }, { capture: true });
  listen(window, 'keyup', (e) => held.delete(KEY[e.key.length === 1 ? e.key.toLowerCase() : e.key]), { capture: true }); listen(window, 'blur', () => { held.clear(); });
  listen(root, 'click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.q) return b.dataset.q === 'fold' ? card.classList.toggle('fold') : leave(); if (b.dataset.to) return settle(b.dataset.to); if (b.dataset.at) return visit(spots.find((s) => s.id === b.dataset.at)); ({ exit: () => close(), sound() { sound.toggle(); ears(); }, land: () => settle(go.dataset.to) })[b.dataset.cam]?.(); });
  /* zastavení u místa: orel k němu doletí a krouží, kamera se dívá na místo; jakmile člověk sám zatáhne, vede orla on */
  let focus = null, side = 1, idle = 9; function around(s) { focus = s; side = sin(wrap(atan2(s.u - P.u, P.v - s.v) - P.h)) > 0 ? -1 : 1; idle = 9; }
  function visit(s) { if (!s) return; around(s); used(); const p = s.place; card.classList.remove('fold'); card.innerHTML = `<button type="button" class="sc-h" data-q="fold"><span><small>${esc(t('pl_' + p.k))}</small><b>${esc(L(p.n))}</b></span></button><div class="sc-b"><p>${esc(L(p.x))}</p><button type="button" class="btn line" data-q="free">${esc(t('flyOn'))}</button></div>`; card.hidden = false; }
  function leave() { focus = null; card.hidden = true; }
  /* přistání: orel se snese k osadě a pohled se zavře do mlhy, za ní už je osada */
  let down = null; function settle(id) { if (down || !D.camps[id]) return; const c = spots.find((s) => s.id === id); down = { id, u: c.u, v: c.v, t: 0, from: { u: P.u, v: P.v, z: P.z, h: P.h } }; root.classList.add('landing'); }

  /* ---------- let ---------- */
  let place = '';
  let gaze = 0, n = 0, time = 0, yaw = tour ? 0 : P.h, tip = tour ? -.26 : -.12, prev = 0, W = 0, H = 0, ratio = 1, mist = 1, agl = tour ? 58 : 1500, begun = 0, pace = 0, slow = 0, eased = 0, seen = 0, first = 0, calmed = 0, fullTiles = small ? 9 : 14; const G = { d: 1e9, b: 0 }, metre = () => CIRC * cos(lat(P.v) * PI / 180);
  function fit() { const w = root.clientWidth, h = root.clientHeight; if (!w || w === W && h === H) return; W = w; H = h; ratio = min(devicePixelRatio, 2); canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); }, axes = (h, p, b = 0) => { const f = [sin(h) * cos(p), cos(h) * cos(p), sin(p)], r0 = [cos(h), -sin(h), 0], u0 = cross(r0, f), r = r0.map((v, i) => v * cos(b) - u0[i] * sin(b)), u = r0.map((v, i) => v * sin(b) + u0[i] * cos(b)); return [r, f, u]; };
  // Rychlost nad mapou je zrychlená podle výšky. Křídla a setrvačnost
  // pracují v reálném čase, nezávisle na rychlosti průletu kontinentem.
  const motion = { phase: 0, effort: 0, dive: 0, lift: 0, roll: 0, look: 0, flare: 0, air: 0, gust: 0, thermal: 0, shear: 0 };
  const wind = { east: 0, north: 0, rise: 0, circle: 0, held: 0 };
  // Proudění v souřadnicích mapy. Rychlosti jsou poměry k cestovní
  // rychlosti, aby zůstalo ovládání stejné i při zrychleném přeletu.
  function currents(dt, m, sx, sy, ground) {
    const x = P.u * 1500, y = P.v * 1500;
    const wave = sin(2 * x + .19 * time) * cos(3 * y - .12 * time);
    const gust = .6 * sin(18 * x - 9 * y - time * 1.8) + .4 * cos(31 * y + time * 2.7);
    const east = .043 + .025 * wave + .012 * gust;
    const north = .033 * sin(x - y + time * .1) + .015 * gust;
    // Ve výšce se střed stoupáku posouvá po větru. Na hranici buněk
    // už je síla nulová. Nad vodou a vysoko nad terénem proud slábne.
    const dx = (.5 - (x % 1)) * m / 1500 + east * min(agl * 3, m / 1400);
    const dy = ((y % 1) - .5) * m / 1500 + north * min(agl * 3, m / 1400);
    const distance = hypot(dx, dy), radius = min(m / 3900, 6200);
    const r = distance / radius, core = max(0, 1 - r * r);
    const active = begun && !focus ? clamp(ground / 60, 0, 1) * clamp((5400 - agl) / 2100, 0, 1) : 0;
    const strength = active * core * core;
    const blend = 1 - exp(-dt * 3);
    const drift = begun && !focus ? 1 : 0;
    wind.east += (east * drift - wind.east) * blend;
    wind.north += (north * drift - wind.north) * blend;
    motion.thermal += (strength - motion.thermal) * blend;
    motion.gust += ((still ? 0 : gust) - motion.gust) * blend;
    const crosswind = east * cos(P.h) - north * sin(P.h);
    const edge = (dx * cos(P.h) - dy * sin(P.h)) / radius * core * active;
    motion.shear += ((still ? 0 : crosswind * 4 + edge + .22 * gust) - motion.shear) * blend;
    wind.rise = (.115 * motion.thermal - .018 * active * max(0, 1 - abs(r - .79) * 5)
      + .009 * motion.gust * drift) * (1 - abs(sy));
    // Pomoc při kroužení jen při držení směru. Puštěním se ihned vypne.
    const side = Math.sign(sx), radial = atan2(dx, dy);
    const orbit = clamp(P.speed / .39, .2 * radius, .54 * radius);
    const tangent = radial + side * (PI / 2 - atan((distance - orbit) / orbit));
    const bank = clamp(atan(P.speed / (orbit * .43) + side * wrap(tangent - P.h) * 1.35), .59, .91);
    wind.held = abs(sx) > .45 && sx * P.bank > 0 ? min(2, wind.held + dt) : 0;
    wind.circle = clamp((wind.held - 1) * 1.5, 0, 1) * clamp((strength - .04) * 3, 0, .84) * clamp((abs(sx) - .45) * 3, 0, 1) * (1 - abs(sy));
    return sx * .91 + (side * bank - sx * .91) * wind.circle;
  }
  let rollRate = 0, trim = 0, burst = 0, glide = .45, cameraRoll = 0;
  function trimFlight(dt) {
    const ease = k => 1 - exp(-dt * k);
    const climb = clamp(P.climb / .44, -1, 1);
    const flare = down ? clamp((down.t - .38) / .34, 0, 1) : 0;
    const dive = clamp((-climb - .09) * 1.2, 0, 1) * (1 - flare);
    const lift = max(0, climb - motion.thermal * .29, flare, clamp((36 - agl) / 12, 0, 1) * (1 - dive));
    const turn = abs(P.bank);
    motion.dive += (dive - motion.dive) * ease(5);
    motion.lift += (lift - motion.lift) * ease(5);
    motion.flare = flare * flare * (3 - 2 * flare);
    motion.roll += (rollRate - motion.roll) * ease(8);
    motion.look += (clamp(P.bank + .34 * rollRate, -1, 1) - motion.look) * ease(7);
    cameraRoll += (P.bank * (still ? .12 : .27) - cameraRoll) * ease(4);
    if (still || !begun) return;
    // Krátké série záběrů a delší plachtění. Při změně směru se fáze
    // neresetuje, takže zápěstí plynule dokončí rozdělaný záběr.
    if (lift > .18 || dive > .15 || turn > .55 || motion.thermal > .12 || down) {
      burst = 0; glide = 2.8 + .6 * sin(time);
    } else if (burst > 0) burst -= dt;
    else if ((glide -= dt) <= 0) {
      burst = 1.24 + .27 * sin(time * 1.72);
      glide = 6.7 + 2.1 * sin(time * .71);
    }
    const target = max(.96 * lift, burst > 0 ? .66 : 0) * (1 - dive);
    motion.effort += (target - motion.effort) * ease(target > motion.effort ? 6 : 4.2);
    motion.phase += dt * (1.63 + .39 * lift + .045 * sin(time * 2.1));
    motion.air = (.013 * sin(time * 1.73) + .054 * motion.shear) * (1 - dive);
  }
  function step(dt) {
    const m = metre(), soft = (k) => 1 - exp(-dt * k); let sx = clamp(stick.x + held.has('r') - held.has('l'), -1, 1), sy = clamp(stick.y + held.has('u') - held.has('d'), -1, 1); idle = sx || sy ? 0 : idle + dt;
    // První oblouk se utahuje. Tečná rychlost a poloměr určují náklon,
    // kamera má vlastní směr pohledu, po převzetí řízení se srovná za orla.
    if (sx || sy || down || focus) tour = false;
    if (tour && begun && time - begun > 5.5 && !root.classList.contains('flown')) used();
    framing += ((tour ? 1 : 0) - framing) * soft(1.7);
    if (tour) {
      const t = begun && !still ? time - begun : 0, slowly = 10, approach = exp(-t / slowly);
      const orbitRadius = W < H ? 92 : 104, crown = max(0, land.crown - 24);
      const radius = orbitRadius + (215 - orbitRadius) * approach, inward = (215 - orbitRadius) / slowly * approach;
      const speed = 14 + .6 * sin(t * .49), tangent = sqrt(speed * speed - inward * inward);
      if (t) angle = wrap(angle + dt * tangent / radius);
      P.u = centre.u + sin(angle) * radius / centre.metre;
      P.v = centre.v + cos(angle) * radius / centre.metre;
      P.h = wrap(atan2(tangent, inward) - angle);
      const ground = land.ground(P.u, P.v), base = land.ground(centre.u, centre.v);
      const goal = max(base + 38 + crown + 26 * approach, ground + 32 + crown);
      P.z = t ? max(ground + 29 + crown * .8, base + 34, P.z + (goal - P.z) * soft(1.7)) : goal;
      P.speed = speed; agl = P.z - ground;
      currents(dt, m, 0, 0, ground);
      P.bank += (-atan(tangent * tangent / (9.81 * radius)) - P.bank) * soft(2.4);
      P.climb += (-.23 * approach + wind.rise * .07 - P.climb) * soft(2);
      G.see = 0;
      return;
    }
    if (focus) { const X = (focus.u - P.u) * m, Y = (P.v - focus.v) * m; G.d = hypot(X, Y); G.b = atan2(X, Y); }
    G.see = 0; if (focus && !down) {
      const R = 3800, near = clamp(1 - (G.d - R) / (1.5 * R), 0, 1.3); if (idle > 2.5) { const want = G.b + side * near * PI / 2, top = land.ground(focus.u, focus.v) + clamp(G.d * .13, 1250, 6000); sx = clamp(wrap(want - P.h) * 1.7, -1, 1) * .8; sy = clamp((top - P.z) / 900, -1, 1); G.see = clamp((near - .25) * 2, 0, 1); }
    }
    if (down) {
      rollRate *= exp(-dt * 5);
      down.t = min(1, down.t + dt / 3.4); const k = down.t, e = k * k * (3 - 2 * k), g = land.ground(down.u, down.v), f = down.from, want = atan2((down.u - f.u), -(down.v - f.v)); P.h += wrap(want - P.h) * soft(2.5); P.u = f.u + (down.u - f.u) * e * .985; P.v = f.v + (down.v - f.v) * e * .985; P.z = f.z + (g + (home ? 28 : 260) - f.z) * e; P.bank += (clamp(wrap(want - P.h) * 1.2, -.7, .7) - P.bank) * soft(3); P.climb += (-.3 * sin(PI * k) - P.climb) * soft(3); mist = max(mist, clamp((k - .62) / .33, 0, 1)); if (k >= 1) close(down.id); return;
    }
    const ground = land.ground(P.u, P.v), ahead = P.speed / m, floor_ = max(ground, land.ground(P.u + sin(P.h) * ahead * 1.2, P.v - cos(P.h) * ahead * 1.2), land.ground(P.u + sin(P.h) * ahead * 2.4, P.v - cos(P.h) * ahead * 2.4)); agl = max(1, P.z - ground); const room = P.z - floor_ - max(0, land.crown - 24);          // nad vysokým lesem o kus výš
    // Kriticky tlumená odezva náklonu, bez skoku při puštění páčky.
    const target = currents(dt, m, sx, sy, ground), delta = P.bank - target, w = sx ? 6.4 : 5.2;
    const a = rollRate + w * delta, decay = exp(-w * dt);
    P.bank = target + (delta + a * dt) * decay;
    rollRate = (rollRate - w * a * dt) * decay;
    P.h = wrap(P.h + tan(P.bank) * .43 * dt / clamp(1 + trim, .84, 1.25));
    let climb = sy * .52 + wind.rise - .027 * P.bank * P.bank * (1 - abs(sy)); if (room < 48) climb = max(climb, (48 - room) / 48 * .75); climb = min(.8, climb); if (P.z > 7600) climb = min(climb, (8200 - P.z) / 1200); P.climb += (climb - P.climb) * soft(climb > P.climb && room < 300 ? 4 : 1.9);
    trim += (.23 * motion.dive - .13 * motion.lift - .055 * P.bank * P.bank - trim) * soft(1.7);
    P.speed += (min(2300, 13 + max(0, agl - 50) * .30 + 107 * clamp((agl - 65) / 340, 0, 1)) * (1 + trim) - P.speed) * soft(.9); const v = P.speed * dt; P.z = max(P.z + sin(P.climb) * v * (P.climb > 0 ? .75 : .9), floor_ + 30); P.u += (sin(P.h) * cos(P.climb) + wind.east) * v / m; P.v = clamp(P.v - (cos(P.h) * cos(P.climb) + wind.north) * v / m, my(75), my(8)); P.u = clamp(P.u, mx(-171), mx(-51));
  }
  function view() {
    const aspect = W / H, half = tan((aspect < 1 ? 66 : 54) * PI / 360), fx = half * aspect, k = clamp((agl - 300) / 5200, 0, 1), see = G.see || 0, want = (-.10 - .30 * k + P.climb * .55) * (1 - see) - see * (atan2(max(200, P.z - land.ground(P.u, P.v)), max(900, G.d)) - (aspect < 1 ? .17 : .07)), aside = aspect < 1 ? 0 : -atan(fx * .34), pace_ = focus ? 1 - sqrt(1 - view.k) : view.k; gaze += (see - gaze) * pace_; yaw = tour ? -angle : yaw + wrap(P.h + (still ? 0 : .075 * motion.look * (1 - see)) + wrap(G.b + aside - P.h) * see - yaw) * pace_; const target = tour ? -atan2(P.z - land.ground(centre.u, centre.v), hypot(P.u - centre.u, P.v - centre.v) * centre.metre) + (aspect < 1 ? .02 : .10) : want - .25 * (1 - see) * clamp((300 - agl) / 250, 0, 1); tip += (target - tip) * pace_; const still_ = globalThis.nlFly?.pose; if (still_) [yaw, tip, cameraRoll] = [still_[3], still_[4], 0]; const [r, f, u] = axes(yaw, tip, cameraRoll), near = clamp(agl * .14, 2, 25), fa = 420000, A = (fa + near) / (near - fa), B = 2 * fa * near / (near - fa), b = f.map((v) => -v);
    const VP = new Float32Array(16); for (let i = 0; i < 3; i++) { VP[i * 4] = r[i] / fx; VP[i * 4 + 1] = u[i] / half; VP[i * 4 + 2] = b[i] * A; VP[i * 4 + 3] = f[i]; } VP[14] = B;
    const row = (j, s) => { const p = [0, 1, 2, 3].map((i) => VP[i * 4 + 3] + s * VP[i * 4 + j]), l = hypot(p[0], p[1], p[2]); return p.map((q) => q / l); };
    return { r, f, u, VP, fx, half, planes: [row(0, 1), row(0, -1), row(1, 1), row(1, -1)] };
  }
  function draw(dt, dry) {
    fit(); time += dt; n++; view.k = 1 - exp(-dt * 2.8); const pose = globalThis.nlFly?.pose; if (pose) { P.u = centre.u + pose[0] / centre.metre; P.v = centre.v - pose[1] / centre.metre; P.z = land.ground(P.u, P.v) + pose[2]; agl = pose[2]; } else step(dt);          // pose = pevné místo kamery, jen pro zkoušky a obrázky (scripts/fly_shots.cjs)
    if (closed) return; trimFlight(dt); const c = view();
    if (!begun) { /* mlha se rozestoupí, až když je krajina ostrá; na pomalém připojení nejpozději po devíti sekundách od prvních kusů */
      const left = land.waiting, now = performance.now(); if (land.made >= fullTiles) first ||= now; calmed = land.made >= fullTiles && !left ? calmed + 1 : 0;
      seen = max(seen, min(.99, max(land.made / (small ? 170 : 260), first && (now - first) / 9000))); const p = calmed > 3 || first && now - first > 9000 ? 1 : seen, s = Math.round(p * 100); wait.firstElementChild.textContent = time > 26 && land.failed ? t('flyNet') : s + ' %'; wait.setAttribute('aria-valuenow', s); if (p >= 1) { clearTimeout(late); begun = time; if (!tour) P.z = max(P.z, land.ground(P.u, P.v) + 1500); root.classList.remove('late'); root.classList.add('ready'); } else if (!tour) P.z = land.ground(P.u, P.v) + 1700; } else if (!down) mist = still ? 0 : max(0, 1 - (time - begun) / 2.6);
    land.update({ u: P.u, v: P.v, z: P.z, agl, metre: metre(), planes: c.planes, n }, dt, begun ? (small ? 1 : 2) : 4); if (dry) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); const mi = mist * mist * (3 - 2 * mist);
    skyMatrix.set(c.r); skyMatrix.set(c.u, 3); skyMatrix.set(c.f, 6);
    land.draw(c.VP, skyMatrix, [c.fx, c.half], still ? 0 : time, mi); eagle(c, mi); if (begun && (!place || n % 3 === 0)) places(c); if (begun && (!place || n % 20 === 0)) where(); if (n % 2 === 0) bearing();
  }
  /* orel: mává, když stoupá nebo letí nízko, jinak plachtí a jen občas přidá pár záběrů */
  const bodyMatrix = new Float32Array(9), viewMatrix = new Float32Array(9), skyMatrix = new Float32Array(9);
  function eagle(c, mi) {
    if (globalThis.nlFly?.bare) return;                                       // jen pro obrázky na karty (scripts/fly_shots.cjs)
    const roll = P.bank + motion.air;
    pose(time, roll * .8, true, still, motion); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(bird.p); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    const turned = 3.2 - 2.4 * gaze, off = clamp(wrap(P.h - yaw), -turned, turned), [r, f, u] = axes(yaw + off, P.climb * .8 + .2 + .12 * gaze + .18 * motion.flare + .032 * motion.lift, roll * (1 - .75 * gaze)), s = 2.1 / 1800, q = bird.u, wide = (W / H < 1 ? max(5, 1.47 / c.fx) : 3.85) + .36 * motion.dive + .16 * abs(P.bank);
    for (let i = 0; i < 3; i++) {
      bodyMatrix[i] = r[i] * s; bodyMatrix[i + 3] = -f[i] * s; bodyMatrix[i + 6] = u[i] * s;
      viewMatrix[3 * i] = c.r[i]; viewMatrix[3 * i + 1] = c.u[i]; viewMatrix[3 * i + 2] = -c.f[i];
    }
    gl.uniformMatrix3fv(q.body, false, bodyMatrix); gl.uniformMatrix3fv(q.view, false, viewMatrix);
    gl.uniform3f(q.seat, clamp(off * .9, -.8, .8) * (1 - .85 * framing) * (1 - .4 * gaze) - .036 * motion.roll, -.54 - .25 * framing + .45 * motion.air + .025 * motion.gust - .027 * motion.effort * sin(2 * PI * motion.phase - .6) - (P.climb - tip * .4) * .25, -wide); const near = 1, fa = 30; gl.uniform4f(q.lens, 1 / c.fx, 1 / c.half, (fa + near) / (near - fa), 2 * fa * near / (near - fa));
    gl.uniform1i(q.skin, 4); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, skin); gl.uniform1i(q.dome, 2); gl.uniform3fv(q.sunD, sun); gl.uniform1f(q.turnS, turn); gl.uniform3fv(q.sunL, LOOK.sun); gl.uniform3fv(q.ambL, LOOK.amb.map((v) => v * 1.9)); gl.uniform1f(q.mist, mi); gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.bindVertexArray(null);
  }

  function bearing() { const a = (-yaw * 180 / PI).toFixed(1); dial.style.transform = needle.style.transform = `rotate(${a}deg)`; }

  /* ---------- jména v krajině ---------- */
  const spots = Object.entries(D.camps).filter(([id]) => nation(id)).map(([id, c]) => ({ id, u: mx((sites[id] ?? c).p[0]), v: my((sites[id] ?? c).p[1]), name: nName(nation(id)), el: null })).concat(D.places.map((p) => ({ id: p.id, place: p, u: mx(p.p[0]), v: my(p.p[1]), name: L(p.n), el: null }))), show = small ? 3 : 6;
  function hidden(X, Y, Z) { for (let i = 1; i < 14; i++) { const k = i / 14, x = X * k, y = Y * k; if (land.ground(P.u + x / cam.m, P.v - y / cam.m) - P.z - (x * x + y * y) / 12742000 > Z * k + 40) return true; } return false; } const cam = { m: 1 };
  function places(c) {
    const m = cam.m = metre(), l = []; for (const s of spots) { const X = (s.u - P.u) * m, Y = (P.v - s.v) * m, d = hypot(X, Y); s.d = d; if (d < (s.place ? 90000 : 130000) && X * c.f[0] + Y * c.f[1] > 300) l.push([s, X, Y]); else s.want = false; }
    l.sort((a, b) => a[0].d - b[0].d); let left = show; const taken = [];
    for (const [s, X, Y] of l) {
      const Z = land.ground(s.u, s.v) - P.z - (X * X + Y * Y) / 12742000 + 60, w = X * c.f[0] + Y * c.f[1] + Z * c.f[2], sx = (X * c.r[0] + Y * c.r[1] + Z * c.r[2]) / w / c.fx, sy = (X * c.u[0] + Y * c.u[1] + Z * c.u[2]) / w / c.half; s.want = left > 0 && w > 0 && abs(sx) < .96 && sy < .92 && sy > -.7;
      if (s.want && (n % 18 === 0 || s.veil === undefined)) s.veil = hidden(X, Y, Z); if (s.want && s.veil) s.want = false; if (!s.want) continue; const x = (sx + 1) / 2 * W, y = (1 - sy) / 2 * H; let lift = 34; while (taken.some(([a, b]) => abs(a - x) < 120 && abs(b - (y - lift)) < 40) && lift < 260) lift += 42; taken.push([x, y - lift]); left--;
      if (!s.el) { s.el = document.createElement('button'); s.el.type = 'button'; s.el.className = 'soar-tag'; s.el.dataset[s.place ? 'at' : 'to'] = s.id; s.el.innerHTML = `<span>${s.place ? placeIcon(s.place.k) : icon('camp')}<b>${esc(s.name)}</b><small></small></span><i></i>`; tags.append(s.el); }
      s.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; s.lift = s.lift === undefined ? lift : s.lift + (lift - s.lift) * .2; s.el.style.setProperty('--lift', s.lift.toFixed(1) + 'px'); const k = far(s.d / 1000); if (s.k !== k) { s.k = k; s.el.querySelector('small').textContent = k; }
    }
    for (const s of spots) if (s.el) { s.el.classList.toggle('on', !!s.want); s.el.tabIndex = s.want ? 0 : -1; }
  }
  let close_ = null;
  function where() {
    if (tour) {
      if (place !== 'tour') {
        place = 'tour'; over.textContent = L(['Model osady', 'Settlement reconstruction']);
        title.textContent = nName(nation(home));
      }
      note.textContent = L([Math.round(agl) + ' m nad zemí', Math.round(agl / .3048) + ' ft above ground']);
    } else {
      const p = [lon(P.u), lat(P.v)], T = D.terr.filter((T) => T.n.era !== 'ancient' && T.n.main.includes(T.i) && inside(p, T)), names = [...new Set(T.map((x) => nName(x.n)))], key = names.join() || '-', high = Math.round(P.z / 10) * 10, H_ = S.lang === 'en' ? Math.round(P.z / .3048 / 100) * 100 : high, num = (v) => v.toLocaleString(S.lang === 'en' ? 'en-US' : 'cs-CZ');
      if (key !== place) { place = key; over.textContent = L(names.length ? names.length > 1 ? ['Letíš nad domovinami', 'Flying over the homelands of'] : ['Letíš nad domovinou', 'Flying over the homeland of'] : ['Letíš nad krajinou', 'Flying over']); title.textContent = names.slice(0, 2).join(', ') || L(['Severní Amerika', 'North America']); tidy(title); }
      note.textContent = L([`${num(high)} m nad mořem`, `${num(H_)} ft above sea level`]);
    }
    let s = tour ? spots.find((x) => x.id === home) : null;
    if (!tour && !focus) for (const x of spots) if (!x.place && (!s || x.d < s.d)) s = x;
    const id = s && s.d < 26000 ? s.id : null; if (id !== close_) { close_ = id; go.hidden = !id; if (id) { go.dataset.to = id; go.innerHTML = icon('camp') + esc(L([`Přistát v osadě: ${s.name}`, `Land at the settlement: ${s.name}`])); } }
  }
  const due = frameClock();
  function tick(now) {
    if (closed || document.hidden) return;
    frame = requestAnimationFrame(tick);
    if (!due(now, prev, pace)) return;
    const dt = clamp((now - prev) / 1000, 0, .1); prev = now; draw(dt);
    if (small && begun && !pace) { slow = dt > .0235 ? slow + 1 : max(0, slow - .25); if (slow > 14) pace = 1000 / 30; }          // pravidelných třicet snímků je lepší než střídavě krátké a dlouhé
    else if (begun && !eased) { slow = dt > .042 ? slow + 1 : max(0, slow - .5); if (slow > 24) { eased = 1; land.ease(); } }          // pomalejší přístroj má stromy jen blíž, ostrost zůstává
  }
  listen(document, 'visibilitychange', () => { sound?.hide(document.hidden); cancelAnimationFrame(frame); if (!document.hidden && land) { prev = performance.now(); frame = requestAnimationFrame(tick); } });
  try { land = await createLand(gl, { small, lean, signal, sun, look, dome, turn }); await Promise.all([heaven, plumes]); } catch (e) { if (!closed) { close(); await done; throw e; } return done; }
  if (closed) { land.dispose(); return done; }
  cancelAnimationFrame(frame);
  sound?.scene({ land: 'fly', fires: [], place: '' }, 'day', () => []); prev = performance.now(); if (globalThis.nlCheck) globalThis.nlFly = { P, stick, held, motion, wind, step: draw, stop() { prev = Infinity; }, get land() { return land; }, get tour() { return tour; } }; frame = requestAnimationFrame(tick); return done;
}
