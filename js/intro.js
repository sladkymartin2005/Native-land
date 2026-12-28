/* Skály Smith Rock v Oregonu ve večerním světle. Nápis leží za vrcholem, orel letí před ním a odkrývá mapu. */
import { $, store, calm } from 'nl/core';
import { flight } from 'nl/flight';

const cry = new Audio('media/eagle.mp3');
cry.preload = 'auto'; cry.volume = .78;
const hush = () => cry.pause();
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
addEventListener('pagehide', hush);

let done, active, fadeTimer, frameId, guard, bird;
/* Fotka má dva výřezy, na šířku a na výšku: [šířka, výška, štít x, štít y] (vypisuje scripts/build_intro.py).
   Je oříznutá jako object-fit: cover, zarovnaná nahoru, na výšku se štítem uprostřed. Účaří nápisu leží těsně pod štítem,
   takže hory zakrývají jen spodek písmen; na šířku končí nápis před stromem. Stejná podmínka jako u <picture> v index.html. */
const PIC = { wide: [2400, 1600, 1328, 483], tall: [1400, 1720, 700, 603] }, portrait = matchMedia('(max-aspect-ratio: 1/1)');
function placeTitle() {
  const tall = portrait.matches, [w, h, x, y] = PIC[tall ? 'tall' : 'wide'], W = innerWidth, H = innerHeight, s = Math.max(W / w, H / h), el = $('intro-title');
  const free = W - w * s, px = free > -1 ? 50 : Math.min(100, Math.max(0, (W / 2 - x * s) / free * 100));
  $('intro').style.setProperty('--px', px + '%');
  const base = (y + (tall ? 26 : 20)) * s, k = .74, size = Math.min(tall ? W / 5.95 : Math.min(284 * s, W / 7.1), (base - 15) / k), top = base - size * k;
  el.style.setProperty('--fs', size + 'px'); el.style.setProperty('--ty', top + 'px');
}
addEventListener('resize', () => { if (active) finish(); else if (!$('intro').hidden) placeTitle(); });

export function showIntro(after) {
  clearTimeout(fadeTimer);
  done = after;
  const el = $('intro'); el.hidden = false; el.className = ''; el.inert = false;
  $('atlas').inert = true;
  $('intro-go').inert = false;
  placeTitle(); document.fonts.ready.then(placeTitle);
  document.body.classList.add('at-intro');
  $('intro-go').onclick = go;
}
export function skipIntro() {
  $('intro').hidden = true; $('atlas').inert = false;
  document.body.classList.remove('at-intro');
}
function finish() {
  if (!active) return;
  active = null; cancelAnimationFrame(frameId); clearTimeout(guard); hush();
  bird?.dispose(); bird = null;
  $('eagle').hidden = true; $('intro-skip').hidden = true;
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
  $('intro-go').inert = true;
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
  const across = up ? W : H, span = Math.min(across * (up ? .83 : .82), 1020);
  const el = $('eagle'), intro = $('intro');
  bird = flight(el, span, false, short);
  const duration = short ? 1950 : 5100, lead = span * .185;
  const length = (up ? H : W) + lead + span * .32;
  intro.style.setProperty('--soft', Math.min(290, length * .22) + 'px');
  intro.style.setProperty('--edge', '-500px');
  intro.classList.add(up ? 'wipe-up' : 'wipe');
  let t0;
  function frame(now) {
    if (!active) return;
    t0 ??= now;
    const t = Math.min(1, (now - t0) / duration), time = t * duration / 1000;
    const phase = t * Math.PI * 2, arc = short ? 0 : across * .061;
    // Krátký průlet kolem kamery a dlouhý klouzavý oblouk. Směr je tečnou
    // k dráze a náklon předchází zakřivení, než orel srovná křídla.
    const d = length * (t + .018 * Math.sin(phase - .8) + .018 * Math.sin(.8)) - lead;
    const a = phase + .11, v = across * .5 + arc * (Math.sin(a) + .11 * Math.sin(2 * a));
    const forward = length * (1 + .036 * Math.PI * Math.cos(phase - .8));
    const side = 2 * Math.PI * arc * (Math.cos(a) + .22 * Math.cos(2 * a));
    const heading = (up ? -Math.PI / 2 : 0) + Math.atan2(side, forward);
    const bank = short ? 0 : -.36 * (Math.sin(a + .24) + .37 * Math.sin(2 * a + .48));
    const near = Math.sin(Math.PI * t);
    const size = short ? .75 : .65 + .33 * near - .045 * Math.sin(phase + .3);
    const yaw = short ? 0 : .15 * Math.cos(a) - .08 * bank;
    const tilt = short ? .26 : .41 + .22 * near;
    el.style.transform = `translate3d(${up ? v : d}px,${up ? H - d : v}px,0) translate(-50%,-50%)`;
    bird.draw(time, heading, bank, size, yaw, tilt);
    el.hidden = false;
    intro.style.setProperty('--edge', (d - span * .08) + 'px');
    if (t < 1) frameId = requestAnimationFrame(frame); else finish();
  }
  frameId = requestAnimationFrame(frame);
}
