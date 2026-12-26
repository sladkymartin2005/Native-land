/* Přehrávač příběhů: krok za krokem po mapě s trasou, která se postupně kreslí. */
import { S, D, L, t, esc, nation, nName, store, calm, isPhone, emit } from 'nl/core';
import { icon, scene, PIGMENT } from 'nl/art';
import { addView, open, setDetent } from 'nl/panel';
import * as map from 'nl/map';
import { setMode } from 'nl/time';

let cur = null, at = 0, path = [], cum = [], raf = 0, head = null, shown = 0;
// hladká křivka zadanými body (Catmull-Rom)
function curve(p, n = 14) {
  if (p.length < 3) return p.length === 2 ? map.arc(p[0], p[1], 0.05, 30) : p;
  const o = [], g = (i) => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n; k++) { const s = k / n, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); o.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * s + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * s * s + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * s * s * s))); }
  o.push(p[p.length - 1]); return o;
}
const idx = (i) => { const s = cur.steps[i]; return cur.route ? Math.min(path.length - 1, (s.r ?? i) * 14) : 0; };
export function endStory() { if (!cur) return; cancelAnimationFrame(raf); cur = null; S.story = null; emit('changed'); if (head) { head.remove(); head = null; } map.clearRoute(); map.pin(null); }
addView('story', (id) => {
  const s = D.stories.find((x) => x.id === id); if (!s) return { title: '', html: '' };
  if (!cur || cur.id !== id) { endStory(); cur = s; at = -1; S.story = s.nations || []; path = s.route ? curve(s.route) : []; shown = 0; if (S.mode !== 'home') setMode('home'); }
  const r = s.region || nation(s.nations[0]).region, pig = PIGMENT[r];
  if (at < 0) return {
    title: L(s.title), tab: 'stories', hero: true, pig,
    html: `<header class="hero" data-mini>${scene(r, s.house || null, 's' + s.id)}<div class="hero-t"><h2>${esc(L(s.title))}</h2><p>${esc(L(s.years))}</p></div></header>
      <div class="body" data-mini><p class="lead">${esc(L(s.intro))}</p><p>${`<button type="button" class="btn" data-st="0">${icon('play')}<span>${esc(t('start'))}</span></button>`}</p></div>
      <div class="body">${(s.nations || []).length ? `<h4>${esc(t('who'))}</h4><div class="chips">${s.nations.map((n) => `<button type="button" class="chip" data-go="nation" data-arg="${n}">${esc(nName(nation(n)))}</button>`).join('')}</div>` : ''}<p class="note">${s.route ? esc(t('routeNote')) + ' ' : ''}${esc(t('source'))}: ${(s.src || []).map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)}</a>`).join(', ')}</p></div>`,
    after: () => { if (s.route) map.setRoute(null, path, []); map.fit([box(s)], { maxZoom: 5 }); },
  };
  const st = s.steps[at], last = at === s.steps.length - 1;
  return {
    title: L(s.title), tab: 'stories', pig,
    html: `<div class="body top step" data-mini><p class="sdots">${s.steps.map((_, i) => `<button type="button" data-st="${i}" aria-label="${i + 1}" class="${i === at ? 'on' : i < at ? 'was' : ''}"></button>`).join('')}</p>
      <p class="sdate">${esc(L(st.d))}</p><h2>${esc(L(st.t))}</h2><p class="sx">${esc(L(st.x))}</p>
      <div class="two"><button type="button" class="btn quiet" data-st="${at - 1}">${icon('back')}<span>${esc(t('prev'))}</span></button>${last ? `<button type="button" class="btn" data-st="end">${icon('check')}<span>${esc(t('done'))}</span></button>` : `<button type="button" class="btn rev" data-st="${at + 1}">${icon('next')}<span>${esc(t('next'))}</span></button>`}</div></div>
      <div class="body slist"><ol>${s.steps.map((x, i) => `<li class="${i === at ? 'on' : ''}"><button type="button" data-st="${i}"><small>${esc(L(x.d))}</small><b>${esc(L(x.t))}</b></button></li>`).join('')}</ol></div>`,
  };
});
function box(s) { const p = (s.route || []).concat(s.steps.map((x) => x.p)); return [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]; }
export function gotoStep(v) {
  if (!cur) return;
  if (v === 'end') { const r = store.get('read', []); if (!r.includes(cur.id)) { r.push(cur.id); store.set('read', r); } endStory(); open('stories'); map.goHome(); return; }
  at = Math.max(-1, Math.min(cur.steps.length - 1, +v));
  open('story', cur.id, { replace: true, det: isPhone() ? (at < 0 ? 'half' : 'mini') : 'full' });
  if (at < 0) return;
  const st = cur.steps[at]; map.fly(st.p, Math.max(2.3, (st.z || 5) - (isPhone() ? 1.7 : 1.1)), { duration: cur.route ? 2200 : 1700 });
  draw(idx(at));
  emit('storystep', cur, at);
}
function stops() { return cur.steps.map((x, i) => ({ p: x.p, n: i === at ? L(x.l || x.t) : '', on: i === at })).filter((_, i) => i <= at); }
function draw(to) {
  cancelAnimationFrame(raf); if (!cur.route) { map.setRoute(null, null, stops()); return; }
  const from = shown, t0 = performance.now(), D2 = calm() ? 1 : 2000, me = cur; map.setRoute(path.slice(0, Math.max(2, Math.round(from))), path.slice(Math.max(0, Math.round(from) - 1)), stops());
  if (cur.ship && !head && map.map) { const el = document.createElement('div'); el.className = 'ship'; el.innerHTML = `<img src="${cur.ship}" alt="">`; head = map.marker(el, path[0], { anchor: 'bottom' }); }
  const step = (now) => {
    if (cur !== me) return;
    const k = Math.min(1, (now - t0) / D2), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, v = from + (to - from) * e, i = Math.floor(v), f = v - i, a = path[i], b = path[Math.min(path.length - 1, i + 1)], h = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    map.setRoute([...path.slice(0, i + 1), h], [h, ...path.slice(i + 1)]);
    if (head) head.setLngLat(h);
    shown = v; if (k < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
