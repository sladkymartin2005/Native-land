/* Orel shora (tělo a dvě křídla zvlášť): mávání křídel, průvodce výpravou a let k náhodnému objevu.
   Stejný orel letí i v úvodu (js/intro.js). */
import { calm } from 'nl/core';

/* poloha křídel: w = −1 (dole) až 1 (nahoře), glide = drobný pohyb při plachtění, bank = náklon v zatáčce */
export function pose(root, w, glide = 0, bank = 0) {
  const wing = (side) => { const l = w + glide, sp = (1 - 0.34 * Math.abs(l) - (l > 0 ? 0.08 * l : 0)) * (1 + 0.1 * bank * side); return `rotate(${((l > 0 ? -9 * l : 5 * -l) * side).toFixed(2)}deg) scale(${(1 + 0.06 * l).toFixed(3)}, ${sp.toFixed(3)})`; };
  root.querySelector('.e-up').style.transform = wing(1); root.querySelector('.e-down').style.transform = wing(-1);
  root.querySelector('.eagle-inner').style.transform = `scale(${(1 - 0.025 * w).toFixed(3)})`;
}
const BEAT = 460;                                                         // jedno mávnutí v ms
const beat = (ms, env) => { const p = (ms / BEAT) % 1; return (p < 0.58 ? -Math.cos(p / 0.58 * Math.PI) : Math.cos((p - 0.58) / 0.42 * Math.PI)) * env; };
const imgs = () => [...document.querySelectorAll('#eagle img')];
const ratio = () => { const i = imgs()[2]; return i.naturalWidth && i.naturalHeight ? i.naturalWidth / i.naturalHeight : 0.55; };
function make(h, cls) {
  const el = document.createElement('div'); el.className = 'flyer ' + cls; el.setAttribute('aria-hidden', 'true');
  el.style.width = h * ratio() + 'px'; el.style.height = h + 'px'; el.innerHTML = document.querySelector('#eagle').innerHTML;
  return el;
}

/* průvodce příběhem: malý orel, který letí nad trasou; stín pod ním ukazuje, kde právě je */
export function guide(size = 84) {
  const el = document.createElement('div'); el.className = 'guide'; const e = make(size, ''); el.append(e); pose(e, 0);
  let ang = -90, t0 = 0;
  return {
    el,
    /* deg = směr letu na obrazovce, k = kolik cesty už má za sebou (0–1) */
    turn(deg, k, now) {
      if (!t0 || k <= 0) t0 = now;
      let d = ((deg - ang + 540) % 360) - 180; ang += d * (k <= 0 ? 1 : 0.14); d = Math.max(-1, Math.min(1, d / 30));
      const env = Math.min(1, k * 7) * Math.min(1, Math.max(0, (0.9 - k) * 6)), a = ang * Math.PI / 180;
      e.style.transform = `rotate(${ang.toFixed(1)}deg)`;
      e.style.filter = `drop-shadow(${(26 * Math.sin(a) + 8 * Math.cos(a)).toFixed(0)}px ${(26 * Math.cos(a) - 8 * Math.sin(a)).toFixed(0)}px 4px rgba(6, 20, 22, .38))`;
      pose(e, beat(now - t0, env), 0.03 * Math.sin(now / 700), d);
    },
  };
}

/* let k náhodnému objevu: orel přiletí, kamera letí s ním a on zmizí za okrajem obrazovky */
export function flight(from, to, box, ms = 2700) {
  if (calm() || !imgs().every((i) => i.complete && i.naturalWidth)) return Promise.resolve();
  const W = innerWidth, H = innerHeight, h = Math.min(340, Math.max(210, Math.min(W, H) * 0.52)), el = make(h, 'big'), dx = to[0] - from[0], dy = to[1] - from[1];
  const a = Math.hypot(dx, dy) < 24 ? -Math.PI / 2 : Math.atan2(dy, dx), far = Math.max(W, H) * 0.62 + h, cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
  document.body.append(el);
  return new Promise((done) => {
    let t0 = null; const end = () => { if (!el.isConnected) return; el.remove(); done(); };
    const frame = (now) => {
      if (!el.isConnected) return; if (t0 === null) t0 = now;
      const x = Math.min(1, (now - t0) / ms), inn = Math.min(1, x / 0.34), out = Math.max(0, (x - 0.66) / 0.34), d = -far * Math.pow(1 - inn, 2.2) + far * Math.pow(out, 2.1), sway = Math.sin(x * Math.PI * 2) * 16;
      const px = cx + Math.cos(a) * d - Math.sin(a) * sway, py = cy + Math.sin(a) * d + Math.cos(a) * sway, hd = a * 180 / Math.PI + Math.cos(x * Math.PI * 2) * 5, r = hd * Math.PI / 180;
      el.style.transform = `translate(${(px - h * ratio() / 2).toFixed(1)}px, ${(py - h / 2).toFixed(1)}px) rotate(${hd.toFixed(2)}deg)`;
      el.style.filter = `drop-shadow(${(70 * Math.sin(r) + 30 * Math.cos(r)).toFixed(0)}px ${(70 * Math.cos(r) - 30 * Math.sin(r)).toFixed(0)}px 12px rgba(6, 20, 22, .32))`;
      const env = Math.max(Math.min(1, x * 8) * Math.max(0, Math.min(1, (0.42 - x) * 9)), Math.max(0, Math.min(1, (x - 0.6) * 9)));
      pose(el, beat(now - t0, env), 0.035 * Math.sin(now / 500), -Math.sin(x * Math.PI * 2) * 0.5);
      if (x < 1) requestAnimationFrame(frame); else end();
    };
    requestAnimationFrame(frame); setTimeout(end, ms + 900);
  });
}
