/* Úvod: nápis za horami a přelet orla, který za sebou odkryje mapu. */
import { $, t, store } from 'nl/core';
import { pose } from 'nl/eagle';

const cry = new Audio('media/eagle.mp3'); cry.preload = 'auto'; cry.volume = 0.9;
const hush = () => cry.pause();
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
addEventListener('pagehide', hush);

/* Fotka má dva výřezy, na šířku a na výšku: [šířka, výška, štít x, štít y] (vypisuje scripts/build_intro.py).
   Je oříznutá jako object-fit: cover, zarovnaná nahoru, na výšku se štítem uprostřed. Účaří nápisu leží těsně pod štítem,
   takže hory zakrývají jen spodek písmen; na šířku končí nápis před stromem. Stejná podmínka jako u <picture> v index.html. */
const PIC = { wide: [2400, 1648, 1095, 201], tall: [1130, 1507, 683, 419] }, portrait = matchMedia('(max-aspect-ratio: 1/1)');
function placeTitle() {
  const tall = portrait.matches, [w, h, x, y] = PIC[tall ? 'tall' : 'wide'], W = innerWidth, H = innerHeight, s = Math.max(W / w, H / h), el = $('intro-title');
  el.classList.toggle('lines2', tall);
  const free = W - w * s, px = free > -1 ? 50 : Math.min(100, Math.max(0, (W / 2 - x * s) / free * 100)), cx = x * s + free * px / 100;
  $('intro').style.setProperty('--px', px.toFixed(2) + '%');
  const base = (y + (tall ? 44 : 46)) * s, minTop = Math.max(10, H * 0.02), k = tall ? 1.58 : 0.74, size = Math.min(tall ? W / 3.35 : 256 * s, (base - minTop) / k);
  el.style.setProperty('--fs', size.toFixed(1) + 'px'); el.style.setProperty('--ty', (base - size * k).toFixed(1) + 'px'); el.style.setProperty('--tx', (tall ? 0 : cx - W / 2).toFixed(1) + 'px');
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
  document.body.classList.remove('at-intro'); if (done) { const f = done; done = null; f(); }
}
function go() {
  const el = $('intro'); if (el.classList.contains('go')) return; el.classList.add('go');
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
  el.hidden = false; flying = true;
  setTimeout(() => { if (flying && store.get('sound', true)) { cry.currentTime = 0; cry.play().catch(() => {}); } }, DUR * 0.15);
  const intro = $('intro'); intro.classList.add(up ? 'wipe-up' : 'wipe');
  let bank = 0, prev = head(0), t0 = null;
  const frame = (now) => {
    if (!flying) return; if (t0 === null) t0 = now;
    const x = Math.min(1, (now - t0) / DUR), d = distAt(x), [px, py] = path(d), hd = head(d), turn = (hd - prev) * 60; prev = hd;
    bank += (Math.max(-1, Math.min(1, turn * 0.9)) - bank) * 0.08;
    const { w } = flapAt(x), glide = 0.03 * Math.sin(x * DUR / 900), s = 0.9 + 0.1 * Math.sin(d * Math.PI);
    el.style.transform = `translate(${(px - ew / 2).toFixed(1)}px, ${(py - eh / 2).toFixed(1)}px) rotate(${hd.toFixed(2)}deg) scale(${s.toFixed(3)})`;
    pose(el, w, glide, bank);
    intro.style.setProperty('--edge', (up ? H - (py + ew * 0.15) : px - ew * 0.15).toFixed(0) + 'px');
    if (x < 1) requestAnimationFrame(frame); else end();
  };
  const end = () => { if (!flying) return; intro.hidden = true; finish(); };
  requestAnimationFrame(frame); setTimeout(end, DUR + 1500);                     // pojistka, kdyby prohlížeč snímky pozastavil
}
