/* Okno osady: pohled do krajiny, ovládání a uložení snímku. Scénu kreslí js/camp.js, zvuky přírody přehrává js/sound.js. */
import { L, t, calm, V, esc, tidy, loadProfiles, profile } from 'nl/core';
import { file, fetcher, prints, phone } from 'nl/stock';
import { flight } from 'nl/flight';
import { inside } from 'nl/inside';
import { nature } from 'nl/sound';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const svg = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">' + p + '</svg>';

/* denní doby; volba platí, dokud je aplikace otevřená, nikam se neukládá */
const DAY = {
  dawn: [['Ráno', 'Morning'], '<path d="M3 18h18M7.5 18a4.5 4.5 0 0 1 9 0M12 3v6m-3-3 3-3 3 3M4.5 11.5l1.6 1.3M19.5 11.5l-1.6 1.3"/>', ['Východ slunce', 'Sunrise']],
  day: [['Odpoledne', 'Afternoon'], '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>', ['Odpoledne', 'Afternoon']],
  dusk: [['Západ', 'Sunset'], '<path d="M3 18h18M7.5 18a4.5 4.5 0 0 1 9 0M12 3v6m-3-3 3 3 3-3M4.5 11.5l1.6 1.3M19.5 11.5l-1.6 1.3"/>', ['Západ slunce', 'Sunset']],
  night: [['Noc', 'Night'], '<path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z"/>', ['Noc', 'Night']],
};
const TIMES = Object.keys(DAY); let time = 'day';

/* načítání: snímek osady leží pod mlhou v barvách její krajiny, přes ni se kreslí skutečné vrstevnice okolí (data/lines, scripts/build_lines.py) a krouží orel.
   Kolik čar je hotových, odpovídá skutečnému průběhu: stažené soubory, potom stavba scény.
   Během načítání je vidět jen orel a procenta (přání majitele 28. 12. 2026); název, denní doby i tlačítka se objeví až s hotovou osadou. Křížek se ukáže, když to trvá déle než 8 s. */
const VEIL = '<div class="look-veil" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i><i></i><svg preserveAspectRatio="xMidYMid slice" viewBox="0 0 800 800" aria-hidden="true"></svg><div class="orbit" aria-hidden="true"><div></div></div><p></p></div>';
const curve = (d) => { const v = d.slice(1).split(/[l ]/).map(Number), P = []; let x = 0, y = 0; for (let i = 0; i < v.length; i += 2) P.push([x += v[i], y += v[i + 1]]); let s = 'M' + P[0]; for (let i = 1; i < P.length - 1; i++) s += 'Q' + P[i] + ' ' + (P[i][0] + P[i + 1][0]) / 2 + ',' + (P[i][1] + P[i + 1][1]) / 2; return s + 'L' + P.at(-1); };
// Orel letí po elipse i při vytížení hlavního vlákna stavbou osady.
// Poloha a natočení křídel používají stejné hodiny. Střed zůstává čitelný.
function circle(bird, signal) {
  const period = 10500;
  let model, track, frame, timeout, shown = false, ready = false;
  function stop() {
    clearTimeout(timeout); cancelAnimationFrame(frame); track?.cancel(); model?.dispose();
    track = model = null; shown = false; bird.style.transform = '';
  }
  function start() {
    if (signal.aborted) return;
    clearTimeout(timeout);
    if (model) return;
    shown = true;
    if (!ready) return;
    const still = calm(), span = Math.min(106, innerWidth * .28, innerHeight * .28);
    const rx = Math.min(129, innerWidth * .315), ry = Math.min(72, innerHeight * .195);
    const phase = u => u * Math.PI * 2 - .48 + .105 * Math.sin(2 * Math.PI * u);
    const keys = Array.from({ length: 121 }, (_, i) => {
      const a = phase(i / 120), x = Math.sin(a), y = Math.cos(a);
      const dir = a + Math.atan2((ry - rx) * x * y, rx * y * y + ry * x * x);
      return { transform: `translate3d(${rx * x}px,${-ry * y}px,0) translate(-50%,-50%) rotate(${dir + Math.PI / 2}rad) scale(${.91 - .095 * y})` };
    });
    model = flight(bird, span, true, still);
    if (still || !bird.animate) {
      bird.style.transform = keys[9].transform;
      model.draw(0, -Math.PI / 2, .28, 1, 0, .24);
      return;
    }
    track = bird.animate(keys, { duration: period, iterations: Infinity, easing: 'linear' });
    let last = -100;
    function tick() {
      const ms = track.currentTime ?? 0;
      if (ms - last >= 1000 / 30 - 1) {
        const a = phase(ms / period);
        const bank = .32 + .16 * Math.sin(a + .28) ** 2 + .05 * Math.sin(.0021 * ms);
        model.draw(ms / 1000, -Math.PI / 2, bank, 1, .075 * Math.cos(a), .27 + .085 * Math.sin(a));
        last = ms;
      }
      frame = requestAnimationFrame(tick);
    }
    tick();
  }
  signal.addEventListener('abort', stop, { once: true });
  const pics = [...document.querySelectorAll('#eagle-textures img')];
  Promise.all(pics.map(img => img.decode())).then(() => {
    ready = true; if (shown) start();
  }).catch(() => {}); // Nedostupná fotka nesmí zablokovat osadu.
  start();
  return { start, fade() { clearTimeout(timeout); timeout = setTimeout(stop, 620); } };
}
function veil(root, id, signal) {
  const box = root.querySelector('.look-veil'), svg = box.querySelector('svg'), text = box.querySelector('p'), route = box.querySelector('.orbit');
  let at = 0, lines = [], shown = 0;
  box.setAttribute('aria-label', L(['Načítání osady', 'Loading the settlement']));
  const orbit = circle(route.firstElementChild, signal);
  text.textContent = '0 %'; box.setAttribute('aria-valuenow', 0);
  fetch('data/lines/' + id + '.json?v=' + V).then((r) => r.json()).then((d) => {
    d.c.forEach((c, i) => box.style.setProperty('--f' + i, c));
    svg.innerHTML = d.l.map(([k, p]) => `<path pathLength="1" class="${k % 5 ? '' : 'main'}" d="${curve(p)}"/>`).join(''); lines = [...svg.children]; draw();
  }).catch(() => {});
  function draw() { const n = Math.round(lines.length * at); for (; shown < n; shown++) lines[shown].classList.add('on'); }
  return {
    to(p) { if (p <= at) return; at = p; text.textContent = Math.round(p * 100) + ' %'; box.setAttribute('aria-valuenow', Math.round(p * 100)); draw(); },
    inside(wait) { wait.append(route); orbit.start(); },
    fade: orbit.fade,
    again() { box.append(route); orbit.start(); at = shown = 0; text.textContent = '0 %'; box.setAttribute('aria-valuenow', 0); for (const l of lines) l.classList.remove('on'); box.hidden = false; void box.offsetWidth; box.classList.remove('part'); },
    part() { orbit.fade(); this.to(1); box.classList.add('part'); setTimeout(() => { if (box.classList.contains('part')) box.hidden = true; }, 1400); },
  };
}
const SOUND = ['<path d="M4 9.5v5h3.5L12 18.500v-13L7.500 9.500Z"/><path d="m16 9.500 5 5m0-5-5 5"/>', '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500Z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18.300 6.500a7.800 7.800 0 0 1 0 11"/>'].map(svg);
const NEAR = 3, ZOOM = ['<path d="M12 5v14M5 12h14"/>', '<path d="M5 12h14"/>'].map(svg);          // přiblížení má jediný stupeň

let book = null;
const scenes = () => (book ??= fetch('data/scenes.json?v=' + V).then((r) => { if (!r.ok) throw Error('scenes'); return r.json(); }).catch((e) => { book = null; throw e; }));
/* Program scény (three.js a osady) je velký, proto se načítá zvlášť: okno s mlhou a orlem se tak ukáže hned po klepnutí. */
let createCamp, compose, NAME, about, engine = null;
const program = () => (engine ??= Promise.all([import('nl/camp'), import('nl/fauna'), import('nl/what')]).then(([a, b, c]) => { ({ createCamp, compose } = a); NAME = b.NAME; about = c.about; return c.prime(); }).catch((e) => { engine = null; throw e; }));
export const warm = () => Promise.all([program(), scenes()]);                    // v profilu národa se předem načte program a popis scén

export async function visit(id, indoors) {
  let season = '', period = false;
  const seasons = [['', 'Původní', 'Original'], ['spring', 'Jaro', 'Spring'], ['summer', 'Léto', 'Summer'], ['autumn', 'Podzim', 'Autumn'], ['winter', 'Zima', 'Winter']];
  const root = document.createElement('dialog');
  root.className = 'lookout';
  let finish, camp, scene, frame, closed = false, all, turn = 0, room = null, going = false, built = '', home;
  const done = new Promise((r) => { finish = r; }), control = new AbortController();
  const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: control.signal, capture: type === 'keydown' });
  const label = (a, b) => esc(L([a, b]));
  const button = (key, title, icon) => `<button type="button" data-cam="${key}" aria-label="${title}" title="${title}">${icon}</button>`;
  root.innerHTML = `<canvas></canvas>${VEIL}
  <button type="button" class="look-tag" data-cam="info" aria-expanded="false" aria-controls="look-info" aria-label="${label('Pravděpodobná podoba: co je tu odhad', 'Reconstruction: what is estimated here')}"><span>${label('Pravděpodobná podoba', 'Reconstruction')}</span>${svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.200v.1" stroke-width="2.200"/>')}</button>
  <div id="look-info" class="look-info" role="region" aria-label="${label('Osada a její historie', 'Settlement and history')}" hidden></div>
  <div class="look-controls">
  ${button('save', label('Uložit snímek', 'Save view'), svg('<path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/>'))}
  ${button('zoom', label('Přiblížit', 'Zoom in'), ZOOM[0])}
  ${button('exit', label('Zavřít', 'Close'), svg('<path d="M6 6l12 12M18 6 6 18"/>'))}</div>
  <div class="look-controls look-ear">${button('sound', '', '')}</div>
  <div class="look-times" role="group" aria-label="${label('Denní doba', 'Time of day')}">${TIMES.map((t) => `<button type="button" data-time="${t}" aria-pressed="${t === time}" aria-label="${esc(L(DAY[t][0]) + ', ' + L(DAY[t][2]).toLowerCase())}" title="${esc(L(DAY[t][2]))}">${svg(DAY[t][1])}<span>${esc(L(DAY[t][0]))}</span></button>`).join('')}</div>
  <div class="look-what" hidden><button type="button" data-cam="forget"></button></div>
  <div class="in-wait" hidden><p></p></div>
  <footer></footer>`;
  root.style.backgroundImage = `url(${file(id + '.webp')}), url(media/thumb/${id}.webp?v=${V})`;                          // než se scéna načte, je vidět její snímek
  document.body.append(root); root.showModal(); root.tabIndex = -1; root.focus();
  let slow; const hush = () => { clearTimeout(slow); root.classList.remove('late'); slow = setTimeout(() => root.classList.add('late'), 8000); }; hush();          // křížek při dlouhém načítání
  const fog = veil(root, id, control.signal); let canvas = root.querySelector('canvas'); const foot = root.querySelector('footer');
  /* zvuk smí začít až po dotyku; otevření osady jím je, na iPhonu ho pro jistotu rozběhne i první tažení */
  const sound = nature(); for (const g of ['pointerup', 'touchend', 'click', 'keydown']) listen(root, g, () => sound?.wake()); sound?.wake();
  function ears() { const b = root.querySelector('[data-cam=sound]'), o = sound ? sound.on : false; b.hidden = !sound; b.innerHTML = SOUND[+o]; b.setAttribute('aria-pressed', o); b.title = L(o ? ['Vypnout zvuk', 'Turn sound off'] : ['Zapnout zvuk', 'Turn sound on']); b.setAttribute('aria-label', b.title); } ears();
  function close() {
    if (closed) return;
    closed = true; clearTimeout(slow); sound?.close(); control.abort(); cancelAnimationFrame(frame); root.classList.add('leave');
    setTimeout(() => { room?.close(); camp?.dispose(); root.close(); root.remove(); finish(); }, calm() ? 0 : 340);
  }
  const small = phone();
  let yaw = 0, pitch = -.045, az = 0, el = pitch, zoom = 1, near = 1, drag, pinch = 0, limit = 3, lean = false, thrifty = false, prev = 0, frames = 0, total = 0, late = 0, bad = 0, pace = 0, aspect = 1, fov = 48;
  const sharp = () => Math.min(devicePixelRatio, limit);          // rozlišení displeje; za běhu se nikdy nesnižuje
  const reduce = calm(), wide = () => 2 * Math.atan(Math.tan((aspect < 1 ? 62 : 46) * Math.PI / 360) / zoom) * 180 / Math.PI;
  /* iPhone ohlásí otočení dřív, než změní rozměry okna. Velikost proto hlídá i ResizeObserver a každý snímek ji ještě porovná, jinak by se obraz na výšku roztáhl přes displej na šířku. */
  let seenW = 0, seenH = 0;
  function resize() {
    const w = root.clientWidth, h = root.clientHeight; if (!w || !h) return; seenW = w; seenH = h;
    aspect = w / h; fov = wide(); camp?.size(w, h, sharp());
  }
  const fit = () => { if (camp && !room && (root.clientWidth !== seenW || root.clientHeight !== seenH)) resize(); };
  function tick(now) {
    if (closed || document.hidden) return; if (now - prev < pace - 5) { frame = requestAnimationFrame(tick); return; } fit();
    const dt = clamp((now - prev) / 1000, 0, .12); prev = now;          // po dlouhém výpočtu může být čas snímku starší než poslední měření; záporný čas rozbije vítr i světlo
    total += dt; frames++;
    // ostrost je po celou dobu plná (přání majitele): pomalejšímu přístroji se jen řidčeji překresluje odraz ve vodě a ubere se vrstev srsti, což není vidět
    /* Plynulost je hlavně pravidelnost: když telefon šedesát snímků za sekundu neudrží stále, kreslí jich přesně třicet. Střídání krátkých a dlouhých snímků vypadá jako trhání. */
    if (dt > .0235) late++;
    if (frames >= 60) { bad = late > 9 ? bad + 1 : 0; if (small && !pace) { if (bad > 1) pace = 1000 / 30; } else if (!thrifty && total > 60 / (small ? 28 : 45)) thrifty = !camp.lighten(); total = frames = late = 0; }
    const f = reduce ? 1 : 1 - Math.exp(-dt * 13);
    yaw += (az - yaw) * f; pitch += (el - pitch) * f; if (zoom !== near) { zoom = reduce || Math.abs(near / zoom - 1) < .002 ? near : zoom * (near / zoom) ** (1 - Math.exp(-dt * 7)); fov = wide(); }
    camp.render(dt, yaw, pitch, fov, aspect); pin(); sound?.look(yaw, camp.windTime); frame = requestAnimationFrame(tick);
  }
  const watch = new ResizeObserver(fit); watch.observe(root); control.signal.addEventListener('abort', () => watch.disconnect(), { once: true });
  for (const g of ['resize', 'orientationchange']) listen(window, g, fit);
  for (const g of ['gesturestart', 'dblclick']) listen(root, g, (e) => e.preventDefault());          // stránka se nesmí přiblížit sama
  listen(window, 'hashchange', close);
  listen(root, 'cancel', (e) => { e.preventDefault(); room ? leave() : close(); });
  listen(window, 'keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); room ? leave() : close(); return; }
    if (e.key === 'Enter' && !room && !e.target.closest?.('button')) { e.preventDefault(); return ask(root.clientWidth / 2, root.clientHeight / 2, [20, 60, 120, 200]); }
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault(); e.stopPropagation();
    if (room) return room.key({ ArrowRight: 1, ArrowLeft: -1 }[e.key] || 0, { ArrowUp: 1, ArrowDown: -1 }[e.key] || 0);
    const s = 1 / zoom; az += ({ ArrowRight: .16, ArrowLeft: -.16 }[e.key] || 0) * s;
    el = clamp(el + ({ ArrowUp: .1, ArrowDown: -.1 }[e.key] || 0) * s, -.9, 1.2);
  });
  /* přiblížení má jeden stupeň: tlačítkem, roztažením dvou prstů nebo kolečkem */
  function magnify(on) {
    if ((near > 1) === on) return; near = on ? NEAR : 1;
    const b = root.querySelector('[data-cam=zoom]'); b.innerHTML = ZOOM[+on]; b.title = L(on ? ['Oddálit', 'Zoom out'] : ['Přiblížit', 'Zoom in']); b.setAttribute('aria-label', b.title);
  }
  /* „Co je to?“: klepnutí na dům, věc nebo zvíře ukáže jméno na místě a text dole (js/what.js); klepnutí do prázdna vrátí popis osady */
  const what = root.querySelector('.look-what'), plate = what.firstChild; let hit = null, plain = '';
  const axes = () => { const a = Math.sin(yaw), b = Math.cos(yaw), c = Math.cos(pitch), s = Math.sin(pitch); return [[b, 0, a], [-a * s, c, b * s], [a * c, s, -b * c]]; };
  function ask(x, y, wide_ = [20]) {
    if (!camp || room || going) return; const w = root.clientWidth, h = root.clientHeight, k = Math.tan(fov * Math.PI / 360), u = (2 * x / w - 1) * k * aspect, v = (1 - 2 * y / h) * k, l = Math.hypot(u, v, 1), [R, U, F] = axes(), d = [0, 1, 2].map((i) => (R[i] * u + U[i] * v + F[i]) / l);
    let got = null; for (const px of wide_) got ??= camp.pick({ x: d[0], y: d[1], z: d[2] }, px * 2 * k / h); const say = got && (got.k === 'flag' ? [L(['Vlajka', 'Flag']), L(scene.flag.note)] : about(id, got, (s) => L(NAME[s]))); if (!say) return forget();
    if (!hit) plain = foot.innerHTML; hit = got; plate.textContent = say[0]; what.hidden = false;
    foot.innerHTML = `<h2>${esc(say[0])}</h2><p>${esc(say[1])}</p>${got.home && home && !['mound', 'alcove'].includes(got.k) && (got.k === 'tipi') === (home === 'tipi') ? `<button type="button" class="in-door" data-cam="in">${label('Nahlédnout dovnitř', 'Look inside')}</button>` : ''}`; tidy(foot); foot.setAttribute('role', 'status'); pin();
  }
  function forget() { if (!hit) return; hit = null; what.hidden = true; foot.innerHTML = plain; foot.removeAttribute('role'); }
  function pin() {
    if (!hit) return; const p = hit.follow ? hit.follow() : hit.at; if (!p) return forget(); const q = [p[0], p[1] - camp.eye, p[2]], [x, y, z] = axes().map((a) => a[0] * q[0] + a[1] * q[1] + a[2] * q[2]), k = Math.tan(fov * Math.PI / 360), w = root.clientWidth, h = root.clientHeight, X = (x / z / k / aspect + 1) / 2 * w, Y = (1 - y / z / k) / 2 * h, off = z < .1 || X < 0 || X > w || Y < 60 || Y > h;
    what.style.opacity = off ? 0 : 1; if (off) return; const m = plate.offsetWidth / 2 + 10; what.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; plate.style.translate = `calc(-50% + ${(clamp(X, m, w - m) - X).toFixed(1)}px)`; what.classList.toggle('low', Y < (h < 500 ? 135 : 190));
  }
  function info(on) { const p = root.querySelector('.look-info'); p.hidden = !on; root.querySelector('.look-tag').setAttribute('aria-expanded', on); }
  const touch = new Map(); let tap = null;
  function hands() {
    touch.clear(); const gap = () => { const [a, b] = [...touch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    listen(canvas, 'wheel', (e) => { e.preventDefault(); if (Math.abs(e.deltaY) > 3) magnify(e.deltaY < 0); });
    listen(canvas, 'pointerdown', (e) => { info(false); canvas.setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]); drag = touch.size === 1 ? [e.clientX, e.clientY, az, el] : null; tap = touch.size === 1 && e.button === 0 ? [e.clientX, e.clientY, e.timeStamp] : null; if (touch.size === 2) pinch = gap(); });
    listen(canvas, 'pointerup', (e) => { if (tap && touch.size === 1 && e.timeStamp - tap[2] < 500 && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) < 9) ask(e.clientX, e.clientY); tap = null; });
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
    camp.size(root.clientWidth, root.clientHeight, Math.max(sharp(), Math.min(2, 2600 / root.clientWidth))); camp.render(0, yaw, pitch, fov, aspect);              // snímek vždy v plném rozlišení
    const shot = document.createElement('canvas'); shot.width = canvas.width; shot.height = canvas.height;
    const ctx = shot.getContext('2d'), line = L(['Pravděpodobná podoba', 'Reconstruction']) + ': ' + L(scene.title) + ', ' + L(scene.place) + (time === 'day' ? '' : ' · ' + L(DAY[time][2]).toLowerCase()); let size = clamp(shot.height / 26, 12, 40);
    ctx.font = 'bold ' + size + 'px sans-serif'; size *= Math.min(1, (shot.width - size * 2) / ctx.measureText(line).width);
    ctx.drawImage(canvas, 0, 0); resize(); camp.render(0, yaw, pitch, fov, aspect); ctx.fillStyle = 'rgba(12,36,32,.84)'; ctx.fillRect(0, shot.height - size * 2.35, shot.width, size * 2.35);
    ctx.font = 'bold ' + size + 'px sans-serif'; ctx.fillStyle = '#ffe2a0'; ctx.fillText(line, size, shot.height - size * .83);
    shot.toBlob((blob) => {
      if (!blob || closed) return;
      const a = document.createElement('a'); a.download = t('app') + '-' + id + (time === 'day' ? '' : '-' + time) + '.jpg'; a.href = URL.createObjectURL(blob);
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }, 'image/jpeg', .94);
  }
  listen(root, 'click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.time) return change(b.dataset.time);
    if (b.hasAttribute('data-season') || b.hasAttribute('data-period')) {
      if (!camp || room || going || closed || canvas.hidden) return;
      if (b.hasAttribute('data-period')) period = !period;
      else {
        if (season === b.dataset.season) return;
        season = b.dataset.season;
      }
      info(false); turn++; again(); return;
    }
    ({ exit: close, save, sound() { sound.toggle(); ears(); }, in: enter, out: leave, forget, zoom() { magnify(near === 1); }, info() { info(root.querySelector('.look-info').hidden); } })[b.dataset.cam]?.();
  });
  listen(document, 'visibilitychange', () => {
    cancelAnimationFrame(frame); sound?.hide(document.hidden);
    if (!document.hidden && camp && !room) { prev = performance.now(); frame = requestAnimationFrame(tick); }
  });
  async function load() {
    [all] = await Promise.all([scenes(), prints(), program(), loadProfiles()]); if (closed) return; if (!all.camps[id]) return close(); home = all.camps[id].inside;
    scene = compose(all, id, time, season, period); yaw = az = scene.yaw ?? 0; if (indoors && home) return enter(); await build();
  }
  function details() {
    const panel = root.querySelector('.look-info'), p = profile(id);
    const setting = `<div class="season-switch" role="group" aria-label="${label('Roční období','Season')}">
      ${seasons.map(([key,cs,en]) => `<button type="button" data-season="${key}" aria-pressed="${key === season}">${label(cs,en)}</button>`).join('')}</div>
      <p>${label('Orientační proměny přírody. Volba Původní vrátí výchozí podobu.', 'Illustrative seasonal changes. Original restores the default view.')}</p>`;
    const flag = all.camps[id].flag;
    const history = p ? [
      [label('Dějiny národa','Nation history'),p.history],
      [label('Obživa','Food and livelihoods'),[p.food]],
      [label('Kultura','Culture'),[p.culture]],
      [label('Současnost','Today'),[p.today]]
    ].map(([title,items]) => items?.length ? `<details><summary>${title}</summary>${items.filter(Boolean).map(t => '<p>'+esc(t)+'</p>').join('')}</details>` : '').join('') : '';
    const links = (p?.links || []).filter(([,url]) => /^https:\/\//.test(url)).map(([name,url]) =>
      `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)} ↗</a>`).join('');
    panel.insertAdjacentHTML('afterbegin', `${setting}
      ${flag ? `<button class="period-switch" type="button" data-period aria-pressed="${period}">${period ? label('Zobrazit dnešní vlajku','Show modern flag') : label('Skrýt dnešní vlajku','Hide modern flag')}</button>` : ''}
      <h3>${esc(L(scene.title))}</h3><p>${esc(L(scene.place))}</p>
      ${history}${links ? `<details><summary>${label('Odkazy z profilu','Profile links')}</summary>${links}</details>` : ''}
      <h3>${label('Co je odhad','What is estimated')}</h3>`);
    panel.scrollTop = 0;
  }
  async function build() {
    const mine = turn; scene = compose(all, id, time, season, period);
    foot.innerHTML = `<h2>${esc(L(scene.title))}</h2><b>${esc(L(scene.place))}${season ? ' · ' + L(seasons.find(v => v[0] === season).slice(1)) : ''}</b><p>${esc(L(scene.note))}${scene.flag ? ' ' + esc(L(scene.flag.note)) : ''}</p>${home ? `<button type="button" class="in-door" data-cam="in">${label('Nahlédnout dovnitř', 'Look inside')}</button>` : ''}`; tidy(foot); built = time;
    root.querySelector('.look-info').innerHTML = [['Stavby vycházejí z popisů a dobových pramenů uvedených v profilu národa. Hory na obzoru mají skutečný tvar i výšku a jsou jen tam, odkud jsou opravdu vidět. Blízké okolí, rostliny a rozmístění domů jsou odhad.', 'The dwellings follow the descriptions and period sources listed in the nation’s profile. Mountains on the horizon have their real shape and height and appear only where they can really be seen. The nearby ground, plants and layout of homes are an estimate.'],
      scene.wild?.length && ['Zvířata patří k tomuto kraji a při každé návštěvě mohou být jiná.', 'The animals belong to this region and may differ with every visit.'],
      time === 'night' && ['Hvězdy a Mléčná dráha jsou skutečné a natočené podle zeměpisné šířky tohoto místa.', 'The stars and the Milky Way are real and tilted for the latitude of this place.']].filter(Boolean).map((s) => `<p>${esc(L(s))}</p>`).join(''); details(); tidy(root.querySelector('.look-info'));
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw Error('WebGL');
    let made, all_ = 0, got = 0, part = 0; const show = () => { if (mine === turn) fog.to(.04 + .62 * got / Math.max(24, all_) + .3 * part); };
    const count = (p) => { all_++; return p.then((v) => { got++; show(); return v; }); }, stock = fetcher(control.signal, small, () => closed || mine !== turn, lean); try { made = await createCamp({ canvas, gl, scene, small, lean, still: reduce, load: {
      image: (n, t) => count(stock.image(n, t)), json: (n) => count(stock.json(n)), bytes: (n) => count(stock.bytes(n)),
      step(p) { if (closed || mine !== turn) throw Error('stale'); part = Math.max(0, (p - .7) / .25); show(); return new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; requestAnimationFrame(() => c.port2.postMessage(0)); setTimeout(r, 120); }); },          // mezi kroky stavby se mlha stihne překreslit
    } }); } catch (e) { if (closed || mine !== turn) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return; } throw gl.isContextLost() ? Error('webglcontextlost') : e; }          // chyba scény, kterou už nahradila jiná, se nepočítá
    if (closed || mine !== turn) { made.dispose(); return; }
    fog.to(.96); aspect = root.clientWidth / root.clientHeight; fov = wide(); made.size(root.clientWidth, root.clientHeight, sharp());
    await made.warm(yaw, pitch, fov, aspect, () => new Promise((r) => { requestAnimationFrame(() => setTimeout(() => r(!closed && mine === turn))); setTimeout(() => r(!closed && mine === turn), 120); }));
    if (closed || mine !== turn) { made.dispose(); return; }
    if (gl.isContextLost()) { made.dispose(); throw Error('webglcontextlost'); }
    camp = made; { const life = made.life; let last = []; sound?.scene(scene, time, () => (camp === made && life ? last = life.whereabouts() : last)); }
    if (camp.lights) { const p = document.createElement('p'); p.textContent = L(['Polární záře je vypočítaná ve skutečných výškách, asi 100 až 280 km nad zemí. Její tvar je pokaždé jiný.', 'The northern lights are calculated at their real height, about 60 to 175 miles (100 to 280 km) above the ground. Their shape is different every time.']); root.querySelector('.look-info').append(p); }
    foot.querySelector('p').insertAdjacentHTML('beforeend', ` <small>${matchMedia('(pointer: coarse)').matches ? label('Klepnutím na dům, věc nebo zvíře zjistíš, co to je.', 'Tap a house, an object or an animal to find out what it is.') : label('Kliknutím na dům, věc nebo zvíře zjistíš, co to je.', 'Click a house, an object or an animal to find out what it is.')}</small>`); const seen = [...new Set((camp.life?.names ?? []).map((n) => L(NAME[n])))]; if (seen.length) foot.querySelector('p').insertAdjacentHTML('beforeend', ` <small class="near">${label('Teď je tu', 'Here now')}: ${esc(seen.join(', '))}.</small>`);
    resize(); camp.render(0, yaw, pitch, fov, aspect);
    let spent = small || sharp() > 2 ? camp.cost() : 0;
    if (sharp() > 2 && spent > 30) { limit = 2; resize(); spent = camp.cost(); camp.render(0, yaw, pitch, fov, aspect); }          // displeje s trojnásobnou hustotou: o rozlišení se rozhodne jednou, ještě pod mlhou
    thrifty = false; pace = small && spent > 17 ? 1000 / 30 : 0; fog.part();          // také tempo se zvolí hned, aby se po otevření neměnilo
    root.classList.remove('turning'); root.classList.add('ready'); if (!root.contains(document.activeElement)) root.focus(); prev = performance.now(); frames = total = late = bad = 0; cancelAnimationFrame(frame); frame = requestAnimationFrame(tick);
  }
  /* jiná denní doba: poslední pohled zůstane na pozadí a nová scéna se přes něj rozsvítí; směr pohledu se nemění */
  function change(t) {
    if (t === time || (canvas.hidden && !room) || !all || going) return; forget();
    time = t; if (!room) turn++; for (const b of root.querySelectorAll('[data-time]')) b.setAttribute('aria-pressed', b.dataset.time === t);
    if (room) room.time(t); else again();
  }
  const keep = () => { camp.render(0, yaw, pitch, fov, aspect); const c = document.createElement('canvas'), k = Math.min(1, 1100 / canvas.width); c.width = canvas.width * k; c.height = canvas.height * k; c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height); root.style.backgroundImage = `url(${c.toDataURL('image/jpeg', .8)})`; };          // poslední pohled zůstane na pozadí
  /* dovnitř a ven: telefon scénu venku mezitím uvolní, aby mu stačila paměť, a po návratu ji postaví znovu */
  async function enter() {
    if (room || going || !home) return; forget(); going = true; const wait = root.querySelector('.in-wait'), say = wait.firstChild; say.textContent = '0 %'; fog.inside(wait); root.classList.add('busy'); hush(); wait.hidden = false; void wait.offsetWidth; wait.classList.add('on');
    if (!reduce) await new Promise((r) => setTimeout(r, 380)); if (closed) return; cancelAnimationFrame(frame); drag = null; info(false);
    if (camp && small) { keep(); camp.dispose(); camp = null; turn++; } else if (!camp) turn++;
    try { const r = await inside(root, home, time, { small, progress: (p) => { say.textContent = Math.round(p * 100) + ' %'; } }); if (closed) return r.close(); room = r; sound?.within(home); r.lost(() => leave()); root.classList.add('ready'); }
    catch (e) { if (closed) return; console.warn(e); fog.fade(); root.classList.remove('within', 'busy'); going = false; wait.classList.remove('on'); wait.hidden = true; if (camp) { prev = performance.now(); frame = requestAnimationFrame(tick); } else again(); foot.insertAdjacentHTML('beforeend', `<small>${label('Vnitřek se nepodařilo načíst.', 'The interior could not be loaded.')}</small>`); return; }
    fog.fade(); going = false; root.classList.remove('busy'); wait.classList.remove('on'); setTimeout(() => { if (!going) wait.hidden = true; }, 500);
  }
  function leave() {
    if (!room) return; const r = room; room = null; sound?.within(null); r.close(); if (closed) return;
    if (camp && built === time) { prev = performance.now(); frames = total = 0; frame = requestAnimationFrame(tick); } else { turn++; again(); }
  }
  function again() {
    forget();
    cancelAnimationFrame(frame); drag = null;
    if (camp) keep();
    hush(); fog.again(); root.classList.add('turning'); root.classList.remove('ready'); const old = camp, fresh = document.createElement('canvas'); camp = null; canvas.replaceWith(fresh); canvas = fresh; hands(); old?.dispose();
    build().catch((e) => { if (e.name !== 'AbortError') fallback(e); });
  }
  // bez WebGL nebo když přístroji dojde grafická paměť: hotový snímek téže scény
  function fallback(e) {
    if (closed || canvas.hidden) return;
    if (room || going) { camp?.dispose(); camp = null; return; }                        // venku došla paměť, zatímco je člověk uvnitř: po návratu se scéna postaví znovu
    // nejdřív zkusit scénu s polovičními podklady; teprve když ani to nejde, zůstane snímek
    if (!lean && String(e?.message ?? e) !== 'WebGL' && !(e instanceof TypeError)) { lean = true; limit = 2; camp?.dispose(); camp = null; turn++; return again(); }
    console.warn(e); cancelAnimationFrame(frame); camp?.dispose(); camp = null; root.classList.remove('turning'); root.classList.add('ready');
    canvas.hidden = true; fog.part();
    root.querySelector('[data-cam=zoom]').hidden = true;
    root.querySelector('[data-cam=save]').hidden = true;
    root.querySelector('.look-times').hidden = true;
    const away = !scene || !navigator.onLine || e instanceof TypeError; if (away || !sound) root.querySelector('.look-ear').hidden = true; if (away || String(e?.message ?? e) === 'WebGL') foot.querySelector('.in-door')?.remove(); if (away) sound?.close();
    foot.insertAdjacentHTML('beforeend', `<p><small>${away ? esc(t('offCampNo')) : label('Statický pohled', 'Still view')}</small></p>`);
  }
  load().catch(fallback);
  return done;
}
