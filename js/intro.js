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
  const across = up ? W : H, span = Math.min(across * (up ? .91 : .88), 1020);
  const el = $('eagle'), intro = $('intro');
  bird = flight(el, span, false, short);
  const duration = short ? 1950 : 4750, lead = span * .23;
  const length = (up ? H : W) + lead + span * .29;
  intro.style.setProperty('--soft', Math.min(290, length * .22) + 'px');
  intro.style.setProperty('--edge', '-500px');
  intro.classList.add(up ? 'wipe-up' : 'wipe');
  const motion = short ? null : {};
  const ramp = (a, b, x) => {
    const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  let t0;
  function frame(now) {
    if (!active) return;
    t0 ??= now;
    const t = Math.min(1, (now - t0) / duration), time = t * duration / 1000;
    // Průlet po oblouku. Projekce zrychlí u kamery, sklon dráhy
    // odpovídá poměru příčné a dopředné rychlosti.
    const { sin, cos, PI, atan2 } = Math, phase = 2 * PI * t;
    const pass = sin(PI * t), arc = short ? 0 : across * (up ? -.071 : .077);
    const d = length * (short ? t : t - .15 * sin(phase) / (2 * PI)) - lead;
    const v = across * .5 + arc * (sin(phase - .3) + .25 * cos(PI * t));
    const forward = length * (short ? 1 : 1 - .15 * cos(phase));
    const side = PI * arc * (2 * cos(phase - .3) - .25 * pass);
    const heading = (up ? -PI / 2 : 0) + atan2(side, forward);
    const bank = short ? 0 : (up ? 1 : -1) * (.41 * sin(phase + .16) + .051 * sin(PI * t + .23));
    const size = short ? .75 : 1 / (1.84 - .86 * pass * pass + .13 * t);
    const yaw = short ? 0 : .24 * cos(PI * t + .45) - .12 * bank;
    const tilt = short ? .26 : .55 + .43 * pass + .07 * sin(phase - .35);
    if (motion) {
      // Dva silné záběry, dlouhé plachtění a jeden záběr při odletu.
      // Fáze běží i při plachtění. Síla přechází do klidu s křídly v rovině.
      const beat = (time - .57) / .60;
      motion.phase = beat;
      motion.effort = .86 * ramp(-.18, .24, beat) * (1 - ramp(1.7, 2.19, beat))
        + .68 * ramp(4.82, 5.22, beat) * (1 - ramp(5.75, 6.18, beat));
      motion.roll = (up ? .54 : -.54) * cos(phase + .16);
      motion.look = bank + .32 * motion.roll;
      motion.gust = .36 * sin(3.9 * time) + .19 * sin(6.6 * time + .8);
      motion.shear = .25 * sin(2.4 * time - .63);
      motion.dive = .24 * ramp(.22, .39, t) * (1 - ramp(.44, .68, t));
      motion.lift = .25 * ramp(.54, .76, t);
    }
    el.style.transform = `translate3d(${up ? v : d}px,${up ? H - d : v}px,0) translate(-50%,-50%)`;
    bird.draw(time, heading, bank, size, yaw, tilt, motion);
    el.hidden = false;
    intro.style.setProperty('--edge', (d - span * .08) + 'px');
    if (t < 1) frameId = requestAnimationFrame(frame); else finish();
  }
  frameId = requestAnimationFrame(frame);
}
