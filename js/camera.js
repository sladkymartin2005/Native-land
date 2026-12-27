/* Okno „Rekonstrukce osady“: pohled do krajiny, ovládání, zvuky přírody a uložení snímku. Scénu kreslí js/camp.js. */
import { L, calm, V, esc } from 'nl/core';
import { TextureLoader } from '../vendor/three/three.js';
import { createCamp, compose } from 'nl/camp';

const file = (n) => 'media/camera/' + n + '?v=' + V;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), any = (a, b) => a + Math.random() * (b - a);

/* ---------- zvuky přírody ----------
   Smyčky (vítr, voda, hmyz, oheň) hrají stále, zvířata se ozývají občas a z různých stran.
   Oheň a voda zní ze svého místa: při otáčení se zvuk posouvá do stran. */
const LOOPS = { wind: .5, stream: .5, waves: .55, lake: .4, cricket: .16, hopper: .09, treefrog: .2, insects: .1, fire: .42 };
const CALLS = { wolf: .22, bison: .2, elk: .2, coyote: .22, crane: .3, goose: .3, raven: .34, eagle: .34, gull: .34, pigfrog: .4, anhinga: .3 };   // vzdálená zvířata tišeji, ostatní .4
const LAP = 22;                                                                       // délka smyčky v souborech (scripts/build_sounds.py)

function nature(d, look) {
  const ctx = new AudioContext(), out = ctx.createGain(), spots = [], calls = []; let dead = false, timer;
  const near = d.fires?.length ? d.fires.reduce((a, b) => (Math.hypot(...a) < Math.hypot(...b) ? a : b)) : null;
  out.gain.value = 0; out.connect(ctx.destination);
  const get = async (n) => ctx.decodeAudioData(await (await fetch(file('a-' + n + '.mp3'))).arrayBuffer());
  const place = (level, at) => {                                                      // at = [směr, vzdálenost] zdroje, nebo nic = všude kolem
    const g = ctx.createGain(), p = ctx.createStereoPanner?.(); g.gain.value = level;
    if (p) g.connect(p).connect(out); else g.connect(out);
    if (at != null) spots.push({ g, p, at, level }); return g;
  };
  const names = [...d.sounds]; if (near) names.push('fire');
  for (const n of names) get(n).then((buf) => {
    if (dead) return;
    if (n in LOOPS) {
      const s = ctx.createBufferSource(), far = n === 'fire' ? clamp(9 / Math.hypot(...near), .22, 1) : 1;
      s.buffer = buf; s.loop = true; s.loopStart = .25; s.loopEnd = .25 + LAP;
      s.connect(place(LOOPS[n] * far, n === 'fire' ? Math.atan2(near[0], -near[1]) : ['stream', 'waves', 'lake'].includes(n) && d.water ? wet(d.water) : null));
      s.start(0, .25 + Math.random() * LAP); turn();
    } else { calls.push([n, buf]); if (calls.length === 1) timer = setTimeout(call, 2200); }
  }).catch(() => { /* bez jednoho zvuku hrají ostatní */ });
  function call() {
    if (dead) return; timer = setTimeout(call, any(6, 17) * 1000);
    if (ctx.state !== 'running') return;
    const [n, buf] = calls[Math.floor(Math.random() * calls.length)], s = ctx.createBufferSource(), a = any(-Math.PI, Math.PI);
    s.buffer = buf; s.playbackRate.value = any(.97, 1.03);
    const node = place((CALLS[n] ?? .4) * any(.45, 1), a), spot = spots.at(-1); s.connect(node); s.start();
    s.onended = () => { node.disconnect(); spots.splice(spots.indexOf(spot), 1); }; turn();
  }
  function turn() {
    const y = look();
    for (const s of spots) { const a = s.at - y; if (s.p) s.p.pan.value = Math.sin(a) * .8; s.g.gain.setTargetAtTime(s.level * (.72 + .28 * Math.cos(a)), ctx.currentTime, .08); }
  }
  return {
    turn,
    play() { ctx.resume(); out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(1, ctx.currentTime, .5); },
    pause() { ctx.suspend(); },
    stop() { dead = true; clearTimeout(timer); ctx.close(); },
  };
}
/* směr k vodě: řeka teče napříč před kamerou nebo za ní, břeh má vlastní natočení */
const wet = (w) => (w.k === 'river' ? (w.z > 0 ? Math.PI : 0) : w.t);

const svg = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">' + p + '</svg>';
const SPEAKER = svg('<path d="M3 9h4l5-4v14l-5-4H3Z M15 8q4 4 0 8 M18 5q7 7 0 14"/><path class="mute" d="M3 2L22 22"/>');

export async function visit(id) {
  const root = document.createElement('dialog');
  root.className = 'lookout';
  let finish, camp, scene, audio, frame, closed = false, sound = false;
  const done = new Promise((r) => { finish = r; }), control = new AbortController();
  const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: control.signal, capture: type === 'keydown' });
  const label = (a, b) => esc(L([a, b]));
  const button = (key, title, icon) => `<button type="button" data-cam="${key}" aria-label="${title}" title="${title}">${icon}</button>`;
  root.innerHTML = `<canvas></canvas><i class="look-wait" aria-hidden="true"></i><strong>${label('Rekonstrukce', 'Reconstruction')}</strong>
  <div class="look-controls">
  ${button('sound', label('Zvuky přírody', 'Nature sounds'), SPEAKER)}
  ${button('save', label('Uložit snímek', 'Save view'), svg('<path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/>'))}
  ${button('zoom', label('Přiblížení', 'Zoom'), '+')}
  ${button('exit', label('Zavřít', 'Close'), '×')}</div>
  <footer><small>${label('Načítám krajinu…', 'Loading landscape…')}</small></footer>`;
  root.style.backgroundImage = `url(${file(id + '.webp')})`;                          // než se scéna načte, je vidět její snímek
  document.body.append(root); root.showModal(); root.tabIndex = -1; root.focus();
  const canvas = root.querySelector('canvas'), foot = root.querySelector('footer');
  function close() {
    if (closed) return;
    closed = true; control.abort(); cancelAnimationFrame(frame); audio?.stop();
    camp?.dispose();
    root.close(); root.remove(); finish();
  }
  const small = Math.min(screen.width, screen.height) < 700 || matchMedia('(pointer:coarse)').matches;
  let yaw = 0, pitch = -.045, az = 0, el = pitch, zoom = false, drag, quality = Math.min(devicePixelRatio, small ? 1.35 : 1.5), prev = 0, frames = 0, total = 0, aspect = 1, fov = 48;
  const reduce = calm(), wide = () => (aspect < 1 ? 62 : 46) * (zoom ? .5 : 1);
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
      if (total > 40 / (small ? 31 : 45)) { if (quality > .95) quality *= .86; else if (!camp.lighten() && quality > .6) quality *= .88; resize(); }
      total = frames = 0;
    }
    const f = reduce ? 1 : 1 - Math.exp(-dt * 13), was = yaw;
    yaw += (az - yaw) * f; pitch += (el - pitch) * f; if (Math.abs(yaw - was) > .002) audio?.turn();
    camp.render(dt, yaw, pitch, fov, aspect); frame = requestAnimationFrame(tick);
  }
  listen(window, 'resize', resize);
  listen(window, 'hashchange', close);
  listen(root, 'cancel', (e) => { e.preventDefault(); close(); });
  listen(window, 'keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault(); e.stopPropagation();
    az += { ArrowRight: .16, ArrowLeft: -.16 }[e.key] || 0;
    el = clamp(el + ({ ArrowUp: .1, ArrowDown: -.1 }[e.key] || 0), -.9, 1.2);
  });
  listen(canvas, 'pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); drag = [e.clientX, e.clientY, az, el]; });
  listen(canvas, 'lostpointercapture', () => { drag = null; });
  listen(canvas, 'pointermove', (e) => {
    if (!drag) return;
    const k = fov * .018 / root.clientHeight;
    az = drag[2] + (drag[0] - e.clientX) * k; el = clamp(drag[3] + (e.clientY - drag[1]) * k, -.9, 1.2);
  });
  function listenTo() {
    if (!scene) return; audio ??= nature(scene, () => yaw); sound = !sound; sound ? audio.play() : audio.pause();
    root.querySelector('[data-cam=sound]').setAttribute('aria-pressed', String(sound)); foot.querySelector('.hear')?.remove();
  }
  function save() {
    if (!camp) return;
    camp.render(0, yaw, pitch, fov, aspect);
    const shot = document.createElement('canvas'); shot.width = canvas.width; shot.height = canvas.height;
    const ctx = shot.getContext('2d'), line = L(['Rekonstrukce', 'Reconstruction']) + ': ' + L(scene.title) + ', ' + L(scene.place); let size = clamp(shot.height / 26, 12, 40);
    ctx.font = 'bold ' + size + 'px sans-serif'; size *= Math.min(1, (shot.width - size * 2) / ctx.measureText(line).width);
    ctx.drawImage(canvas, 0, 0); ctx.fillStyle = 'rgba(12,36,32,.84)'; ctx.fillRect(0, shot.height - size * 2.35, shot.width, size * 2.35);
    ctx.font = 'bold ' + size + 'px sans-serif'; ctx.fillStyle = '#ffe2a0'; ctx.fillText(line, size, shot.height - size * .83);
    shot.toBlob((blob) => {
      if (!blob || closed) return;
      const a = document.createElement('a'); a.download = 'Native-Land-' + id + '.jpg'; a.href = URL.createObjectURL(blob);
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }, 'image/jpeg', .94);
  }
  listen(root, 'click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    ({ exit: close, save, sound: listenTo, zoom() { zoom = !zoom; b.textContent = zoom ? '−' : '+'; fov = wide(); } })[b.dataset.cam]?.();
  });
  listen(document, 'visibilitychange', () => {
    cancelAnimationFrame(frame);
    if (document.hidden) audio?.pause();
    else { if (sound) audio.play(); if (camp) { prev = performance.now(); frame = requestAnimationFrame(tick); } }
  });
  async function load() {
    const get = (u) => fetch(u, { signal: control.signal }).then((r) => { if (!r.ok) throw Error(u); return r; });
    const all = await (await get('data/scenes.json?v=' + V)).json(); if (!all.camps[id]) return close();
    scene = compose(all, id);
    yaw = az = scene.yaw ?? 0;
    foot.innerHTML = `<h2>${esc(L(scene.title))}</h2><b>${esc(L(scene.place))}</b><p>${esc(L(scene.note))} <small>${label('Rozmístění domů a rostlin je odhad.', 'The layout of homes and plants is an estimate.')}</small></p><button type="button" class="hear" data-cam="sound">${SPEAKER}${label('Pustit zvuky přírody', 'Play nature sounds')}</button>`;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw Error('WebGL');
    const loader = new TextureLoader(), made = await createCamp({ canvas, gl, scene, small, still: reduce, load: {
      texture: (n) => loader.loadAsync(file(n)), json: (n) => get(file(n)).then((r) => r.json()), bytes: (n) => get(file(n)).then((r) => r.arrayBuffer()),
    } });
    if (closed) { made.dispose(); return; }
    camp = made; resize(); camp.render(0, yaw, pitch, fov, aspect);
    root.classList.add('ready'); prev = performance.now(); frame = requestAnimationFrame(tick);
  }
  // bez WebGL nebo když přístroji dojde grafická paměť: hotový snímek téže scény
  function fallback(e) {
    if (closed || canvas.hidden) return;
    console.warn(e); cancelAnimationFrame(frame); camp?.dispose(); camp = null; root.classList.add('ready');
    canvas.hidden = true;
    root.querySelector('[data-cam=zoom]').hidden = true;
    root.querySelector('[data-cam=save]').hidden = true;
    foot.insertAdjacentHTML('beforeend', `<small>${label('Statický pohled', 'Still view')}</small>`);
  }
  load().catch(fallback);
  listen(canvas, 'webglcontextlost', () => fallback('webglcontextlost'));
  return done;
}
