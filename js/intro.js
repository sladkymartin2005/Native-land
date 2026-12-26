/* Denali při západu slunce. Nápis leží za vrcholy, orel letí před nimi a odkrývá mapu. */
import { $, t, store, calm } from 'nl/core';
import { icon, eagleMark } from 'nl/art';
import { eagle } from 'nl/eagle';

const cry = new Audio('media/eagle.mp3');
cry.preload = 'auto'; cry.volume = .78;
const hush = () => cry.pause();
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
addEventListener('pagehide', hush);

let done, active, fadeTimer, frameId, guard;
function placeTitle() {
  const W = innerWidth, H = innerHeight, s = Math.max(W / 2400, H / 1841);
  const narrow = W / H < .90, el = $('intro-title');
  el.classList.toggle('lines2', narrow);
  // Na výšku míří výřez na vrchol v bodě [1354, 492] na fotografii 2400 × 1841.
  const free = W - 2400 * s;
  const px = free > -1 ? 50 : Math.min(100, Math.max(0, (W / 2 - (narrow ? 1354 : 1200) * s) / free * 100));
  $('intro').style.setProperty('--px', px + '%');
  const base = (narrow ? 560 : 522) * s, k = narrow ? 1.58 : .74;
  const size = Math.min(narrow ? W / 3.45 : W / 5.55, narrow ? Infinity : 355 * s, (base - 15) / k);
  const up = H < 500 ? Math.min(1841 * s - H, Math.max(0, base - size * k - 14)) : 0;
  $('intro').style.setProperty('--py', -up + 'px');
  const top = base - size * k - up;
  el.style.setProperty('--fs', size + 'px'); el.style.setProperty('--ty', top + 'px');
  $('intro-emblem').style.height = top + 'px';
  $('intro-emblem').hidden = top < 65;
}
addEventListener('resize', () => { if (active) finish(); else if (!$('intro').hidden) placeTitle(); });

export function soundButton() {
  const enabled = store.get('sound', true), b = $('intro-sound');
  b.innerHTML = icon(enabled ? 'sound' : 'muted');
  b.setAttribute('aria-label', t('soundH')); b.setAttribute('aria-pressed', enabled);
  b.title = t('soundH');
  b.onclick = () => { store.set('sound', !enabled); soundButton(); };
}
export function showIntro(after) {
  clearTimeout(fadeTimer);
  done = after;
  const el = $('intro'); el.hidden = false; el.className = ''; el.inert = false;
  $('atlas').inert = true;
  $('intro-options').inert = false;
  $('intro-go').inert = false;
  $('intro-emblem').innerHTML = eagleMark();
  placeTitle(); document.fonts.ready.then(placeTitle);
  document.body.classList.add('at-intro');
  $('intro-go').onclick = go;
  soundButton();
}
export function skipIntro() {
  $('intro').hidden = true; $('atlas').inert = false;
  document.body.classList.remove('at-intro');
}
function finish() {
  if (!active) return;
  active = null; cancelAnimationFrame(frameId); clearTimeout(guard); hush();
  $('eagle').hidden = true; $('eagle').replaceChildren(); $('intro-skip').hidden = true;
  const el = $('intro'); el.onclick = null; el.inert = true; el.classList.add('fade');
  fadeTimer = setTimeout(() => { el.hidden = true; el.className = ''; }, 430);
  document.body.classList.remove('at-intro');
  $('atlas').inert = false;
  const f = done; done = null; f?.();
}
document.addEventListener('keydown', e => { if (active && e.key === 'Escape') finish(); });
async function go(event) {
  if (active) return;
  event.stopPropagation();
  const el = $('intro'), ticket = active = {};
  el.classList.add('go'); el.onclick = finish;
  $('intro-skip').hidden = false; $('intro-skip').onclick = finish;
  $('intro-skip').focus({ preventScroll: true });
  $('intro-go').inert = true; $('intro-options').inert = true;
  guard = setTimeout(finish, 7400);
  const imgs = [...$('eagle-textures').querySelectorAll('img')];
  if (store.get('sound', true)) { cry.currentTime = 0; cry.play().catch(() => {}); }
  try {
    await Promise.race([Promise.all(imgs.map(i => i.decode())), new Promise(resolve => setTimeout(resolve, 1800))]);
    if (active !== ticket) return;
    if (!imgs.every(i => i.complete && i.naturalWidth)) return finish();
    fly();
  } catch { if (active === ticket) finish(); }
}

function fly() {
  const W = innerWidth, H = innerHeight, up = H > W, short = calm();
  const span = Math.min(up ? W * .89 : H * .81, 1020);
  const el = $('eagle'), draw = eagle(el, span, short ? [] : undefined);
  if (!draw) return finish();
  const duration = short ? 1950 : 5100, across = up ? W : H;
  const length = (up ? H : W) + span * .84;
  const intro = $('intro');
  intro.style.setProperty('--soft', Math.min(290, length * .22) + 'px');
  intro.style.setProperty('--edge', '-500px');
  intro.classList.add(up ? 'wipe-up' : 'wipe');
  let t0;
  function frame(now) {
    if (!active) return;
    t0 ??= now;
    const t = Math.min(1, (now - t0) / duration), phase = t * Math.PI * 2;
    const d = length * (t + .022 * Math.sin(phase)) - span * .42;
    const arc = short ? 0 : across * .061;
    const v = across * .5 + arc * Math.sin(phase - .52);
    const heading = (up ? -Math.PI / 2 : 0) + Math.atan2(2 * Math.PI * arc * Math.cos(phase - .52), length * (1 + .138 * Math.cos(phase)));
    const bank = short ? 0 : -.36 * Math.sin(phase - .22);
    const height = short ? 1 : .65 + .35 * Math.sin(Math.PI * t);
    el.style.transform = `translate3d(${up ? v : d}px,${up ? H - d : v}px,0) translate(-50%,-50%)`;
    draw(t * duration / 1000, heading, bank, short ? .75 : .66 + .34 * Math.sin(Math.PI * t), height);
    el.hidden = false;
    intro.style.setProperty('--edge', (d - span * .08) + 'px');
    if (t < 1) frameId = requestAnimationFrame(frame); else finish();
  }
  frameId = requestAnimationFrame(frame);
}
