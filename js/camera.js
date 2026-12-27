/* Okno „Rekonstrukce osady“: pohled do krajiny, ovládání a uložení snímku. Scénu kreslí js/camp.js. Osady jsou tiché (přání majitele). */
import { L, calm, V, esc } from 'nl/core';
import { TextureLoader } from '../vendor/three/three.js';
import { createCamp, compose } from 'nl/camp';
import { NAME } from 'nl/fauna';

const file = (n) => 'media/camera/' + n + '?v=' + V;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const svg = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">' + p + '</svg>';

export async function visit(id) {
  const root = document.createElement('dialog');
  root.className = 'lookout';
  let finish, camp, scene, frame, closed = false;
  const done = new Promise((r) => { finish = r; }), control = new AbortController();
  const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: control.signal, capture: type === 'keydown' });
  const label = (a, b) => esc(L([a, b]));
  const button = (key, title, icon) => `<button type="button" data-cam="${key}" aria-label="${title}" title="${title}">${icon}</button>`;
  root.innerHTML = `<canvas></canvas><i class="look-wait" aria-hidden="true"></i><strong>${label('Rekonstrukce', 'Reconstruction')}</strong>
  <div class="look-controls">
  ${button('save', label('Uložit snímek', 'Save view'), svg('<path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/>'))}
  ${button('zoom', label('Přiblížení', 'Zoom'), '+')}
  ${button('exit', label('Zavřít', 'Close'), '×')}</div>
  <footer><small>${label('Načítám krajinu…', 'Loading landscape…')}</small></footer>`;
  root.style.backgroundImage = `url(${file(id + '.webp')})`;                          // než se scéna načte, je vidět její snímek
  document.body.append(root); root.showModal(); root.tabIndex = -1; root.focus();
  const canvas = root.querySelector('canvas'), foot = root.querySelector('footer');
  function close() {
    if (closed) return;
    closed = true; control.abort(); cancelAnimationFrame(frame);
    camp?.dispose();
    root.close(); root.remove(); finish();
  }
  const small = Math.min(screen.width, screen.height) < 700 || matchMedia('(pointer:coarse)').matches;
  let yaw = 0, pitch = -.045, az = 0, el = pitch, zoom = false, drag, quality = Math.min(devicePixelRatio, small ? 1.35 : 1.5), prev = 0, frames = 0, total = 0, aspect = 1, fov = 48;
  const reduce = calm(), wide = () => (aspect < 1 ? 62 : 46) * (zoom ? .36 : 1);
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
    const f = reduce ? 1 : 1 - Math.exp(-dt * 13);
    yaw += (az - yaw) * f; pitch += (el - pitch) * f;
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
    ({ exit: close, save, zoom() { zoom = !zoom; b.textContent = zoom ? '−' : '+'; fov = wide(); } })[b.dataset.cam]?.();
  });
  listen(document, 'visibilitychange', () => {
    cancelAnimationFrame(frame);
    if (!document.hidden && camp) { prev = performance.now(); frame = requestAnimationFrame(tick); }
  });
  async function load() {
    const get = (u) => fetch(u, { signal: control.signal }).then((r) => { if (!r.ok) throw Error(u); return r; });
    const all = await (await get('data/scenes.json?v=' + V)).json(); if (!all.camps[id]) return close();
    scene = compose(all, id);
    yaw = az = scene.yaw ?? 0;
    foot.innerHTML = `<h2>${esc(L(scene.title))}</h2><b>${esc(L(scene.place))}</b><p>${esc(L(scene.note))} <small>${label('Hory, příroda a rozmístění domů jsou umělecký odhad.', 'The mountains, nature and layout of homes are an artistic estimate.')}${scene.flag ? ' ' + label('Přesný vzor a velikost vlajky také.', 'So are the exact pattern and size of the flag.') : ''}</small></p>`;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw Error('WebGL');
    const loader = new TextureLoader(), made = await createCamp({ canvas, gl, scene, small, still: reduce, load: {
      texture: (n) => loader.loadAsync(file(n)), json: (n) => get(file(n)).then((r) => r.json()), bytes: (n) => get(file(n)).then((r) => r.arrayBuffer()),
    } });
    if (closed) { made.dispose(); return; }
    camp = made;
    const near = [...new Set((camp.life?.names ?? []).map((n) => L(NAME[n])))]; if (near.length) foot.querySelector('p').insertAdjacentHTML('beforeend', ` <small class="near">${label('Teď je tu', 'Here now')}: ${esc(near.join(', '))}. ${label('Příště to může být jiné.', 'Next time it may differ.')}</small>`);
    resize(); camp.render(0, yaw, pitch, fov, aspect);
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
