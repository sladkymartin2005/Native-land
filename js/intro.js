/* Úvod: nápis za horami, přelet orla, který za sebou odkryje mapu, a hudba. */
import { $, t, store } from 'nl/core';

const cry = new Audio('media/eagle.mp3'); cry.preload = 'auto'; cry.volume = 0.9;
const music = new Audio('media/music.mp3'); music.loop = true; music.preload = 'none'; music.volume = 0;
const VOL = 0.45;
let started = false;
function fade(to, ms) { const from = music.volume, t0 = performance.now(); const s = (now) => { const k = Math.min(1, (now - t0) / ms); music.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k < 1) requestAnimationFrame(s); }; requestAnimationFrame(s); }
export function musicStart() { started = true; if (store.get('music', true) && !document.hidden) { music.play().catch(() => {}); fade(VOL, 4000); } }
export function setMusic(v) { store.set('music', v); if (v) { started = true; music.play().catch(() => {}); fade(VOL, 1200); } else { fade(0, 500); setTimeout(() => { if (!store.get('music', true)) music.pause(); }, 560); } }
// hudba hraje, jen když je aplikace vidět
document.addEventListener('visibilitychange', () => { if (document.hidden) { music.pause(); cry.pause(); } else if (started && store.get('music', true)) { music.volume = 0; music.play().catch(() => {}); fade(VOL, 1500); } });
addEventListener('pagehide', () => { music.pause(); cry.pause(); });

/* Fotka 2400×1600 je oříznutá jako object-fit: cover. Spočítáme, kde leží vrcholky,
   a nápis posadíme tak, aby mu hory zakrývaly spodní část písmen. */
function placeTitle() {
  const W = innerWidth, H = innerHeight, s = Math.max(W / 2400, H / 1600), dispH = 1600 * s, top = (H - dispH) / 2, el = $('intro-title');
  const narrow = W / H < 0.9, lines = narrow ? 2 : 1;
  el.classList.toggle('lines2', narrow);
  let size = narrow ? Math.min(W / 3.35, dispH * 0.165) : Math.min(dispH * 0.185, W / 5.4);
  const bottom = top + dispH * (narrow ? 0.205 : 0.245), minTop = Math.max(12, H * 0.02), k = 0.84 * (lines - 1) + 0.74;
  if (bottom - size * k < minTop) size = Math.max(narrow ? W / 5.4 : W / 9, (bottom - minTop) / k);
  let ty = Math.max(minTop, bottom - size * k);
  const front = !narrow && H < 500; el.classList.toggle('front', front);
  if (front) { size = Math.min(W / 7.5, H * 0.26); ty = H * 0.08; }
  el.style.setProperty('--fs', size.toFixed(1) + 'px'); el.style.setProperty('--ty', ty.toFixed(1) + 'px');
}
addEventListener('resize', placeTitle);

let done = null, flying = false;
export function showIntro(after) {
  done = after; const el = $('intro'); el.hidden = false; el.className = ''; placeTitle(); document.fonts.ready.then(placeTitle);
  document.body.classList.add('at-intro');
  $('intro-go').onclick = go;
}
export function skipIntro() { $('intro').hidden = true; document.body.classList.remove('at-intro'); }
let closing = false;
function finish() {
  if (closing) return; closing = true; flying = false; setTimeout(() => { closing = false; }, 600);
  $('eagle').hidden = true; const el = $('intro'); el.onclick = null; $('intro-skip').hidden = true; el.classList.add('fade'); setTimeout(() => { el.hidden = true; el.className = ''; }, 450);
  document.body.classList.remove('at-intro'); musicStart(); if (done) { const f = done; done = null; f(); }
}
function go() {
  const el = $('intro'); if (el.classList.contains('go')) return; el.classList.add('go');
  if (store.get('music', true)) { music.volume = 0; music.play().catch(() => {}); }               // Safari pustí zvuk jen při klepnutí
  const imgs = [...$('eagle').querySelectorAll('img')], ok = () => imgs.every((i) => i.complete && i.naturalWidth);
  setTimeout(() => { el.onclick = () => finish(); $('intro-skip').hidden = false; }, 350);
  if (ok()) fly(imgs[2].naturalWidth / imgs[2].naturalHeight);
  else Promise.race([Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = r; i.onerror = r; })))), new Promise((r) => setTimeout(r, 2500))]).then(() => (ok() ? fly(imgs[2].naturalWidth / imgs[2].naturalHeight) : (flying = true, finish())));
}
/* Průlet nad krajinou (pohled shora). Na šířku letí orel zleva doprava, na výšku zdola nahoru.
   Pohyb se počítá v každém snímku: dvě série mávnutí s plachtěním mezi nimi, náklon v zatáčkách. */
function fly(ratio) {
  const el = $('eagle'), W = innerWidth, H = innerHeight, up = H > W * 1.15, eh = up ? Math.min(W * 1.08, H * 0.75) : H * 0.9, ew = eh * ratio;
  el.style.height = eh + 'px'; el.style.width = ew + 'px';
  const DUR = up ? 5200 : 4900, BEAT = 520, SERIES = [[0.02, 4], [0.56, 3]];
  const path = up ? (d) => [W * (0.46 + 0.08 * d) + Math.sin(d * Math.PI * 1.5) * W * 0.07, H + ew * 0.8 - (H + ew * 1.6) * d] : (d) => [-ew * 0.8 + (W + ew * 1.6) * d, H * (0.52 - 0.06 * d) + Math.sin(d * Math.PI * 1.6) * H * 0.05];
  const flapAt = (x) => { for (const [t0, n] of SERIES) { const len = n * BEAT / DUR; if (x >= t0 && x < t0 + len) { const q = (x - t0) / len, env = Math.min(1, q * 6, (1 - q) * 6), p = ((x - t0) * DUR / BEAT) % 1; return { w: (p < 0.58 ? -Math.cos(p / 0.58 * Math.PI) : Math.cos((p - 0.58) / 0.42 * Math.PI)) * env, env, down: p >= 0.58 }; } } return { w: 0, env: 0, down: false }; };
  const N = 400, acc = [0]; for (let n = 1; n <= N; n++) { const f = flapAt(n / N); acc.push(acc[n - 1] + 1 + 0.25 * f.env + (f.down ? 0.12 : 0)); }
  const distAt = (x) => { const q = Math.min(N, Math.max(0, x * N)), a = Math.floor(q), b = Math.min(N, a + 1); return (acc[a] + (acc[b] - acc[a]) * (q - a)) / acc[N]; };
  const head = (d) => { const [a, b] = path(Math.max(0, d - 0.004)), [c, e] = path(Math.min(1, d + 0.004)); return Math.atan2(e - b, c - a) * 180 / Math.PI; };
  const h0 = head(0.5) * Math.PI / 180, sx = 70 * eh / 720, sy = 90 * eh / 720;
  el.style.filter = `drop-shadow(${(sx * Math.cos(h0) + sy * Math.sin(h0)).toFixed(0)}px ${(-sx * Math.sin(h0) + sy * Math.cos(h0)).toFixed(0)}px ${(22 * eh / 720).toFixed(0)}px rgba(6, 20, 22, .34))`;
  const inner = el.querySelector('.eagle-inner'), wU = el.querySelector('.e-up'), wD = el.querySelector('.e-down');
  wU.style.transformOrigin = '62% 53%'; wD.style.transformOrigin = '62% 47%'; el.hidden = false; flying = true;
  setTimeout(() => { if (flying) { cry.currentTime = 0; cry.play().catch(() => {}); } }, DUR * 0.15);
  const intro = $('intro'); intro.classList.add(up ? 'wipe-up' : 'wipe');
  let bank = 0, prev = head(0), t0 = null;
  const frame = (now) => {
    if (!flying) return; if (t0 === null) t0 = now;
    const x = Math.min(1, (now - t0) / DUR), d = distAt(x), [px, py] = path(d), hd = head(d), turn = (hd - prev) * 60; prev = hd;
    bank += (Math.max(-1, Math.min(1, turn * 0.9)) - bank) * 0.08;
    const { w } = flapAt(x), glide = 0.03 * Math.sin(x * DUR / 900), s = 0.9 + 0.1 * Math.sin(d * Math.PI);
    el.style.transform = `translate(${(px - ew / 2).toFixed(1)}px, ${(py - eh / 2).toFixed(1)}px) rotate(${hd.toFixed(2)}deg) scale(${s.toFixed(3)})`;
    const wing = (side) => { const l = w + glide, sp = (1 - 0.34 * Math.abs(l) - (l > 0 ? 0.08 * l : 0)) * (1 + 0.1 * bank * side); return `rotate(${((l > 0 ? -9 * l : 5 * -l) * side).toFixed(2)}deg) scale(${(1 + 0.06 * l).toFixed(3)}, ${sp.toFixed(3)})`; };
    wU.style.transform = wing(1); wD.style.transform = wing(-1); inner.style.transform = `scale(${(1 - 0.025 * w).toFixed(3)})`;
    intro.style.setProperty('--edge', (up ? H - (py + ew * 0.15) : px - ew * 0.15).toFixed(0) + 'px');
    if (x < 1) requestAnimationFrame(frame); else end();
  };
  const end = () => { if (!flying) return; intro.hidden = true; finish(); };
  requestAnimationFrame(frame); setTimeout(end, DUR + 1500);                     // pojistka, kdyby prohlížeč snímky pozastavil
}
