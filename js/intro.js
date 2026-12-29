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
  const span = Math.min(W * (up ? .9 : .71), H * 1.16, 1100);
  const el = $('eagle'), intro = $('intro');
  bird = flight(el, span, false, short);
  const duration = short ? 1950 : 4450, lead = span * .26;
  const length = H + lead + span * .18;
  intro.style.setProperty('--soft', Math.min(290, length * .22) + 'px');
  intro.style.setProperty('--edge', '-500px');
  intro.classList.add('wipe-up');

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
    // Kamera za orlem. Vzdálenost roste s odletem k hřebeni.
    // V širokém okně sledujeme delší šikmou dráhu při vodorovném obzoru.
    const { sin, cos, PI, atan2 } = Math;
    const pass = ramp(0, .39, t), away = ramp(.39, 1, t);
    const size = short ? .68 : 1 / (1.49 - .50 * pass + 1.58 * away);
    const angle = 2 * PI * t - .42, bend = up ? .051 : .072;
    const cross = up ? .12 : .52;
    const x = W * (.5 + cross * (t - .5) - (short ? 0 : bend * sin(angle)));
    const dx = W * (cross - (short ? 0 : 2 * PI * bend * cos(angle)));
    const d = length * (short ? t : t + .095 * sin(PI * t)) - lead;
    const forward = length * (short ? 1 : 1 + .095 * PI * cos(PI * t));
    const heading = atan2(dx, forward);
    const bank = short ? 0 : .34 * sin(angle + .36) - .055 * sin(PI * t);
    const tilt = short ? .32 : .72 + .39 * pass - .21 * away;
    // Svázání odklonu zobáku s perspektivou zamezí otočení křídel na bok.
    const yaw = atan2(sin(heading) * cos(tilt), cos(heading));
    let rise = 0;
    if (motion) {
      // Nepravidelný pár záběrů a jediné měkčí přimávnutí po plachtění.
      const beat = (time - .46) / .64 - .095 * ramp(.98, 1.82, time);
      const power = .93 * ramp(-.22, .21, beat) * (1 - ramp(1.69, 2.21, beat))
        + .65 * ramp(3.82, 4.23, beat) * (1 - ramp(4.72, 5.19, beat));
      motion.phase = beat;
      motion.effort = power;
      motion.roll = .48 * cos(angle + .36);
      motion.look = bank + .39 * motion.roll;
      motion.gust = .22 * sin(3.9 * time) + .13 * sin(6.6 * time + .8);
      motion.shear = .19 * sin(2.4 * time - .63);
      motion.dive = .15 * ramp(.33, .45, t) * (1 - ramp(.48, .65, t));
      motion.lift = .29 * ramp(.51, .74, t);
      // Těžiště po silovém zdvihu jemně stoupne. Maska mapy zůstává klidná.
      rise = span * size * (.014 * power * sin(2 * PI * beat - .72) + .006 * motion.gust);
    }
    el.style.transform = `translate3d(${x}px,${H - d + rise}px,0) translate(-50%,-50%)`;
    bird.draw(time, heading - PI / 2, bank, size, yaw, tilt, motion);
    el.hidden = false;
    intro.style.setProperty('--edge', (d - span * size * .14) + 'px');
    if (t < 1) frameId = requestAnimationFrame(frame); else finish();
  }
  frameId = requestAnimationFrame(frame);
}
