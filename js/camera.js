/* Okno osady: pohled do krajiny, ovládání a uložení snímku. Scénu kreslí js/camp.js. Osady jsou tiché (přání majitele). */
import { L, calm, V, esc } from 'nl/core';
import { TextureLoader } from '../vendor/three/three.js';
import { createCamp, compose, TIMES } from 'nl/camp';
import { NAME } from 'nl/fauna';

const file = (n) => 'media/camera/' + n + '?v=' + V;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const svg = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">' + p + '</svg>';

/* denní doby; volba platí, dokud je aplikace otevřená, nikam se neukládá */
const DAY = {
  dawn: [['Ráno', 'Morning'], '<path d="M3 18h18M7.5 18a4.5 4.5 0 0 1 9 0M12 3v6m-3-3 3-3 3 3M4.5 11.5l1.6 1.3M19.5 11.5l-1.6 1.3"/>', ['Východ slunce', 'Sunrise']],
  day: [['Odpoledne', 'Afternoon'], '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>', ['Odpoledne', 'Afternoon']],
  dusk: [['Západ', 'Sunset'], '<path d="M3 18h18M7.5 18a4.5 4.5 0 0 1 9 0M12 3v6m-3-3 3 3 3-3M4.5 11.5l1.6 1.3M19.5 11.5l-1.6 1.3"/>', ['Západ slunce', 'Sunset']],
  night: [['Noc', 'Night'], '<path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z"/>', ['Noc', 'Night']],
};
let time = 'day';
const NEAR = 3, ZOOM = ['<path d="M12 5v14M5 12h14"/>', '<path d="M5 12h14"/>'].map(svg);          // přiblížení má jediný stupeň

export async function visit(id) {
  const root = document.createElement('dialog');
  root.className = 'lookout';
  let finish, camp, scene, frame, closed = false, all, turn = 0;
  const done = new Promise((r) => { finish = r; }), control = new AbortController();
  const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: control.signal, capture: type === 'keydown' });
  const label = (a, b) => esc(L([a, b]));
  const button = (key, title, icon) => `<button type="button" data-cam="${key}" aria-label="${title}" title="${title}">${icon}</button>`;
  root.innerHTML = `<canvas></canvas><i class="look-wait" aria-hidden="true"></i>
  <button type="button" class="look-tag" data-cam="info" aria-expanded="false" aria-controls="look-info" aria-label="${label('Pravděpodobná podoba: co je tu odhad', 'Reconstruction: what is estimated here')}"><span>${label('Pravděpodobná podoba', 'Reconstruction')}</span>${svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.200v.1" stroke-width="2.200"/>')}</button>
  <div id="look-info" class="look-info" role="note" hidden></div>
  <div class="look-controls">
  ${button('save', label('Uložit snímek', 'Save view'), svg('<path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/>'))}
  ${button('zoom', label('Přiblížit', 'Zoom in'), ZOOM[0])}
  ${button('exit', label('Zavřít', 'Close'), svg('<path d="M6 6l12 12M18 6 6 18"/>'))}</div>
  <div class="look-times" role="group" aria-label="${label('Denní doba', 'Time of day')}">${TIMES.map((t) => `<button type="button" data-time="${t}" aria-pressed="${t === time}" aria-label="${esc(L(DAY[t][2]))}" title="${esc(L(DAY[t][2]))}">${svg(DAY[t][1])}<span>${esc(L(DAY[t][0]))}</span></button>`).join('')}</div>
  <footer><small>${label('Načítám krajinu…', 'Loading landscape…')}</small></footer>`;
  root.style.backgroundImage = `url(${file(id + '.webp')})`;                          // než se scéna načte, je vidět její snímek
  document.body.append(root); root.showModal(); root.tabIndex = -1; root.focus();
  let canvas = root.querySelector('canvas'); const foot = root.querySelector('footer');
  function close() {
    if (closed) return;
    closed = true; control.abort(); cancelAnimationFrame(frame);
    camp?.dispose();
    root.close(); root.remove(); finish();
  }
  const small = Math.min(screen.width, screen.height) < 700 || matchMedia('(pointer:coarse)').matches;
  let yaw = 0, pitch = -.045, az = 0, el = pitch, zoom = 1, near = 1, drag, pinch = 0, peak = Math.min(devicePixelRatio, 3), quality = Math.min(peak, 2), lean = false, easy = 0, prev = 0, frames = 0, total = 0, aspect = 1, fov = 48;
  const reduce = calm(), wide = () => 2 * Math.atan(Math.tan((aspect < 1 ? 62 : 46) * Math.PI / 360) / zoom) * 180 / Math.PI;
  function resize() {
    aspect = root.clientWidth / root.clientHeight; fov = wide();
    camp?.size(root.clientWidth, root.clientHeight, quality);
  }
  function tick(now) {
    if (closed || document.hidden) return;
    const dt = Math.min(.12, (now - prev) / 1000); prev = now;
    total += dt; frames++;
    // když přístroj nestíhá, ubere se nejdřív na rozlišení, potom na odrazu a vzdálené trávě; plynulost má přednost
    if (frames >= 40) {
      if (total > 40 / (small ? 31 : 45)) { peak = quality * .9; if (quality > .95) quality *= .86; else if (!camp.lighten() && quality > .6) quality *= .88; easy = 0; resize(); }
      else if (total < 40 / 56 && quality < peak - .01 && ++easy > 1) { quality = Math.min(peak, quality * 1.15); easy = 0; resize(); }          // když přístroj stíhá s rezervou, obraz se zostří až na plné rozlišení displeje
      total = frames = 0;
    }
    const f = reduce ? 1 : 1 - Math.exp(-dt * 13);
    yaw += (az - yaw) * f; pitch += (el - pitch) * f; if (zoom !== near) { zoom = reduce || Math.abs(near / zoom - 1) < .002 ? near : zoom * (near / zoom) ** (1 - Math.exp(-dt * 7)); fov = wide(); }
    camp.render(dt, yaw, pitch, fov, aspect); frame = requestAnimationFrame(tick);
  }
  listen(window, 'resize', resize);
  for (const g of ['gesturestart', 'dblclick']) listen(root, g, (e) => e.preventDefault());          // stránka se nesmí přiblížit sama
  listen(window, 'hashchange', close);
  listen(root, 'cancel', (e) => { e.preventDefault(); close(); });
  listen(window, 'keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault(); e.stopPropagation();
    const s = 1 / zoom; az += ({ ArrowRight: .16, ArrowLeft: -.16 }[e.key] || 0) * s;
    el = clamp(el + ({ ArrowUp: .1, ArrowDown: -.1 }[e.key] || 0) * s, -.9, 1.2);
  });
  /* přiblížení má jeden stupeň: tlačítkem, roztažením dvou prstů nebo kolečkem */
  function magnify(on) {
    if ((near > 1) === on) return; near = on ? NEAR : 1;
    const b = root.querySelector('[data-cam=zoom]'); b.innerHTML = ZOOM[+on]; b.title = L(on ? ['Oddálit', 'Zoom out'] : ['Přiblížit', 'Zoom in']); b.setAttribute('aria-label', b.title);
  }
  function info(on) { const p = root.querySelector('.look-info'); p.hidden = !on; root.querySelector('.look-tag').setAttribute('aria-expanded', on); }
  const touch = new Map();
  function hands() {
    touch.clear(); const gap = () => { const [a, b] = [...touch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    listen(canvas, 'wheel', (e) => { e.preventDefault(); if (Math.abs(e.deltaY) > 3) magnify(e.deltaY < 0); });
    listen(canvas, 'pointerdown', (e) => { info(false); canvas.setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]); drag = touch.size === 1 ? [e.clientX, e.clientY, az, el] : null; if (touch.size === 2) pinch = gap(); });
    listen(canvas, 'lostpointercapture', (e) => { touch.delete(e.pointerId); drag = null; });
    listen(canvas, 'pointermove', (e) => {
      if (touch.has(e.pointerId)) touch.set(e.pointerId, [e.clientX, e.clientY]); if (touch.size === 2) { const k = gap() / pinch; if (k > 1.18 || k < .85) { magnify(k > 1); pinch = gap(); } return; }
      if (!drag) return;
      const k = fov * .018 / root.clientHeight;
      az = drag[2] + (drag[0] - e.clientX) * k; el = clamp(drag[3] + (e.clientY - drag[1]) * k, -.9, 1.2);
    });
    const mine = canvas; listen(canvas, 'webglcontextlost', () => { if (mine === canvas) fallback('webglcontextlost'); });
  }
  hands();
  function save() {
    if (!camp) return;
    camp.size(root.clientWidth, root.clientHeight, Math.max(quality, Math.min(2, 2600 / root.clientWidth))); camp.render(0, yaw, pitch, fov, aspect);              // snímek vždy v plném rozlišení
    const shot = document.createElement('canvas'); shot.width = canvas.width; shot.height = canvas.height;
    const ctx = shot.getContext('2d'), line = L(['Pravděpodobná podoba', 'Reconstruction']) + ': ' + L(scene.title) + ', ' + L(scene.place) + (time === 'day' ? '' : ' · ' + L(DAY[time][2]).toLowerCase()); let size = clamp(shot.height / 26, 12, 40);
    ctx.font = 'bold ' + size + 'px sans-serif'; size *= Math.min(1, (shot.width - size * 2) / ctx.measureText(line).width);
    ctx.drawImage(canvas, 0, 0); resize(); camp.render(0, yaw, pitch, fov, aspect); ctx.fillStyle = 'rgba(12,36,32,.84)'; ctx.fillRect(0, shot.height - size * 2.35, shot.width, size * 2.35);
    ctx.font = 'bold ' + size + 'px sans-serif'; ctx.fillStyle = '#ffe2a0'; ctx.fillText(line, size, shot.height - size * .83);
    shot.toBlob((blob) => {
      if (!blob || closed) return;
      const a = document.createElement('a'); a.download = 'Native-Land-' + id + (time === 'day' ? '' : '-' + time) + '.jpg'; a.href = URL.createObjectURL(blob);
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }, 'image/jpeg', .94);
  }
  listen(root, 'click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.time) return change(b.dataset.time);
    ({ exit: close, save, zoom() { magnify(near === 1); }, info() { info(root.querySelector('.look-info').hidden); } })[b.dataset.cam]?.();
  });
  listen(document, 'visibilitychange', () => {
    cancelAnimationFrame(frame);
    if (!document.hidden && camp) { prev = performance.now(); frame = requestAnimationFrame(tick); }
  });
  const get = (u) => fetch(u, { signal: control.signal }).then((r) => { if (!r.ok) throw Error(u); return r; });
  async function load() {
    all = await (await get('data/scenes.json?v=' + V)).json(); if (!all.camps[id]) return close();
    scene = compose(all, id, time); yaw = az = scene.yaw ?? 0; await build();
  }
  async function build() {
    const mine = turn; scene = compose(all, id, time);
    foot.innerHTML = `<h2>${esc(L(scene.title))}</h2><b>${esc(L(scene.place))}</b><p>${esc(L(scene.note))}${scene.flag ? ' ' + esc(L(scene.flag.note)) : ''}</p>`;
    root.querySelector('.look-info').innerHTML = [['Stavby vycházejí z popisů a dobových pramenů uvedených v profilu národa. Hory, příroda a rozmístění domů jsou umělecký odhad.', 'The dwellings follow the descriptions and period sources listed in the nation’s profile. The mountains, nature and layout of homes are an artistic estimate.'],
      scene.wild?.length && ['Zvířata patří k tomuto kraji a při každé návštěvě mohou být jiná.', 'The animals belong to this region and may differ with every visit.'],
      time === 'night' && ['Hvězdy a Mléčná dráha jsou skutečné a natočené podle zeměpisné šířky tohoto místa.', 'The stars and the Milky Way are real and tilted for the latitude of this place.']].filter(Boolean).map((s) => `<p>${esc(L(s))}</p>`).join('');
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw Error('WebGL');
    const loader = new TextureLoader(); let made; try { made = await createCamp({ canvas, gl, scene, small, lean, still: reduce, load: {
      texture: (n) => loader.loadAsync(file(n)), json: (n) => get(file(n)).then((r) => r.json()), bytes: (n) => get(file(n)).then((r) => r.arrayBuffer()),
    } }); } catch (e) { if (mine !== turn) return; throw gl.isContextLost() ? Error('webglcontextlost') : e; }          // chyba scény, kterou už nahradila jiná, se nepočítá
    if (closed || mine !== turn) { made.dispose(); return; }
    if (gl.isContextLost()) { made.dispose(); throw Error('webglcontextlost'); }
    camp = made;
    const seen = [...new Set((camp.life?.names ?? []).map((n) => L(NAME[n])))]; if (seen.length) foot.querySelector('p').insertAdjacentHTML('beforeend', ` <small class="near">${label('Teď je tu', 'Here now')}: ${esc(seen.join(', '))}.</small>`);
    resize(); camp.render(0, yaw, pitch, fov, aspect);
    root.classList.remove('turning'); root.classList.add('ready'); prev = performance.now(); frames = total = 0; cancelAnimationFrame(frame); frame = requestAnimationFrame(tick);
  }
  /* jiná denní doba: poslední pohled zůstane na pozadí a nová scéna se přes něj rozsvítí; směr pohledu se nemění */
  function change(t) {
    if (t === time || canvas.hidden || !all) return;
    time = t; turn++; for (const b of root.querySelectorAll('[data-time]')) b.setAttribute('aria-pressed', b.dataset.time === t);
    again();
  }
  function again() {
    cancelAnimationFrame(frame); drag = null;
    if (camp) { camp.render(0, yaw, pitch, fov, aspect); const c = document.createElement('canvas'), k = Math.min(1, 1100 / canvas.width); c.width = canvas.width * k; c.height = canvas.height * k; c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height); root.style.backgroundImage = `url(${c.toDataURL('image/jpeg', .8)})`; }
    root.classList.add('turning'); root.classList.remove('ready'); const old = camp, fresh = document.createElement('canvas'); camp = null; canvas.replaceWith(fresh); canvas = fresh; hands(); old?.dispose();
    build().catch((e) => { if (e.name !== 'AbortError') fallback(e); });
  }
  // bez WebGL nebo když přístroji dojde grafická paměť: hotový snímek téže scény
  function fallback(e) {
    if (closed || canvas.hidden) return;
    // nejdřív zkusit scénu s polovičními podklady; teprve když ani to nejde, zůstane snímek
    if (!lean && String(e?.message ?? e) !== 'WebGL' && !(e instanceof TypeError)) { lean = true; peak = quality = Math.min(peak, 1.5); camp?.dispose(); camp = null; turn++; return again(); }
    console.warn(e); cancelAnimationFrame(frame); camp?.dispose(); camp = null; root.classList.remove('turning'); root.classList.add('ready');
    canvas.hidden = true;
    root.querySelector('[data-cam=zoom]').hidden = true;
    root.querySelector('[data-cam=save]').hidden = true;
    root.querySelector('.look-times').hidden = true;
    foot.insertAdjacentHTML('beforeend', `<small>${label('Statický pohled', 'Still view')}</small>`);
  }
  load().catch(fallback);
  return done;
}
