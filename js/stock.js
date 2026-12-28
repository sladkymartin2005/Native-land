/* Podklady osad: adresy, stahování a příprava obrázků pro grafiku.
   V adrese je otisk obsahu (data/camera.json, scripts/build_offline.py), takže po nové verzi aplikace se znovu stahuje jen to, co se opravdu změnilo.
   Telefon bere menší obrázky ze složky m (scripts/build_light.py); rozdíl na jeho displeji není vidět.
   Modul je malý a načítá se s aplikací: stahování osady tak začne už při klepnutí, zatímco se teprve připravuje její program. */
import { V } from 'nl/core';

let P = {}, F = {}, asked = null;
export const prints = () => (asked ??= fetch('data/camera.json?v=' + V).then((r) => r.json()).then((j) => { P = j.h; F = j.first; }).catch(() => { asked = null; }));
export const phone = () => Math.min(screen.width, screen.height) < 700 || matchMedia('(pointer:coarse)').matches;
export const file = (n) => 'media/camera/' + n + (P[n] ? '?h=' + P[n] : '?v=' + V);

/* Obrázky se rozbalují mimo hlavní vlákno (ImageBitmap), aby se mlha při načítání nezastavila. Prohlížeč musí umět obrázek převrátit; to se jednou vyzkouší.
   Safari při tom kazí barvy pod průhlednými okraji, proto v něm průhledné obrázky (rostliny, hory) jdou postaru. */
const apple = /Apple/.test(navigator.vendor || ''), how = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, clear = /^(p|near|far)-|^(grass|hide|flame|leaves|thatch)\b/;
const able = (async () => {
  try {
    const c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }); c.width = 1; c.height = 2; q.fillStyle = '#f00'; q.fillRect(0, 0, 1, 1); q.fillStyle = '#00f'; q.fillRect(0, 1, 1, 1);
    const b = await createImageBitmap(await new Promise((r) => c.toBlob(r)), how); q.clearRect(0, 0, 1, 2); q.drawImage(b, 0, 0); b.close(); const d = q.getImageData(0, 0, 1, 1).data; return d[2] > 200 && d[0] < 60;
  } catch (e) { return false; }
})();

export const path = (n, light) => (light && P['m/' + n] ? file('m/' + n) : file(n)), ok = (r) => { if (!r.ok) throw Error(r.url); return r; };
const soon = new Map(), took = new Set();  // co se začalo stahovat předem a co už si scéna vzala (podruhé se nestahuje)
/* stáhne předem, co osada potřebuje nejdřív; count = jen prvních pár souborů (dotyk, který může být jen posouvání stránky) */
export async function ahead(id, count = 99) {
  await prints(); const light = phone();
  for (const n of (F[id] ?? []).slice(0, count)) { const u = path(n, light); if (soon.has(u) || took.has(u)) continue; const p = fetch(u, { priority: /^(pan|sky)|\.(bin|json)$/.test(n) ? 'high' : 'auto' }).then(ok).then((r) => r.blob()); soon.set(u, p); p.catch(() => soon.delete(u)); setTimeout(() => soon.delete(u), 90000); }
}
export function fetcher(signal, light, stale = () => false, plain = false) {
  const get = (u) => { took.add(u); setTimeout(() => took.delete(u), 30000); const s = soon.get(u); if (s) { soon.delete(u); return s.catch(() => fetch(u, { signal }).then(ok).then((r) => r.blob())); } return fetch(u, { signal }).then(ok).then((r) => r.blob()); };
  /* najednou čeká v paměti nejvýš šest rozbalených obrázků, další se rozbalí, až grafika převezme předchozí; obloha a zvířata mají přednost */
  let room = 6; const line = [], enter = () => (room > 0 ? (room--, Promise.resolve()) : new Promise((r) => line.push(r))), next = () => { const n = line.shift(); if (n) n(); else room++; };
  async function image(n, t) {
    const u = path(n, light), b = await get(u), now = /^(pan|sky|t)-|^milkyway/.test(n);
    if (!plain && light && await able && !(apple && clear.test(n))) {          // jen telefon: velké obrázky pro počítač se takhle připravují déle
      if (!now) await enter(); const leave = now ? () => {} : next; if (stale()) { leave(); throw Error('stale'); }
      try { const i = await createImageBitmap(b, how); t.image = i; t.flipY = false; t.onUpdate = () => { t.onUpdate = null; i.close(); leave(); }; t.needsUpdate = true; return t; } catch (e) { leave(); }
    }
    const i = new Image(), at = URL.createObjectURL(b); i.src = at; await i.decode().catch(() => new Promise((yes, no) => { if (i.complete && i.naturalWidth) return yes(); i.onload = yes; i.onerror = () => no(Error(n)); }));
    t.image = i; t.onUpdate = () => { t.onUpdate = null; URL.revokeObjectURL(at); }; t.needsUpdate = true; return t;
  }
  return { image, json: async (n) => JSON.parse(await (await get(path(n, light))).text()), bytes: async (n) => (await get(path(n, light))).arrayBuffer() };
}
