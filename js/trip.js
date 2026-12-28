/* Plán skutečné cesty: stát nebo krajina → trasa po muzeích a místech, kam se dá přijet.
   Data vyrábí scripts/build_trips.py z content/visits.txt a silnic Natural Earth. Počítá se v telefonu, nic se nikam neposílá. */
import { S, D, L, $, t, esc, num, store, V, isPhone, on, emit } from 'nl/core';
import { addView, setDetent, rerender, current } from 'nl/panel';
import { icon } from 'nl/art';
import { placeIcon } from 'nl/ink';
import * as map from 'nl/map';

let T = null, wait = null, net = null, now = null, shown = false;
const go = (name, arg) => `data-go="${name}"${arg == null ? '' : ` data-arg="${esc(arg)}"`}`;
const spot = (i) => D.places.find((p) => p.id === i);
const load = () => (wait ??= fetch('data/trips.json?v=' + V).then((r) => { if (!r.ok) throw r.status; return r.json(); }).then((d) => { T = d; build(); rerender(); }).catch(() => { wait = null; T = false; rerender(); }));
const road = (i) => T.visits[i] && T.visits[i].h !== 'fly';

/* ---------- silnice ---------- */
function decode(s) { const o = []; let i = 0, x = 0, y = 0; const v = () => { let r = 0, k = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << k; k += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; }; while (i < s.length) { x += v(); y += v(); o.push([x / 1000, y / 1000]); } return o; }
function build() { net = Array.from({ length: T.nodes }, () => []); T.edges.forEach(([a, b, km, w, ferry], e) => { net[a].push([b, w, km, ferry, e, 1]); net[b].push([a, w, km, ferry, e, 0]); }); }
const cache = new Map();
/* nejrychlejší cesty z jednoho místa ke všem křižovatkám (Dijkstra) */
function from(i) {
  if (cache.has(i)) return cache.get(i);
  const g = T.visits[i].g, w = new Float64Array(T.nodes).fill(Infinity), via = new Array(T.nodes), done = new Uint8Array(T.nodes), heap = [[0, g]]; w[g] = 0;
  const push = (x) => { let k = heap.push(x) - 1; while (k && heap[(k - 1) >> 1][0] > x[0]) { heap[k] = heap[(k - 1) >> 1]; k = (k - 1) >> 1; } heap[k] = x; };
  const pop = () => { const top = heap[0], x = heap.pop(); if (heap.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= x[0]) break; heap[k] = heap[c]; k = c; } heap[k] = x; } return top; };
  while (heap.length) { const [d, n] = pop(); if (done[n]) continue; done[n] = 1; for (const e of net[n]) if (d + e[1] < w[e[0]]) { w[e[0]] = d + e[1]; via[e[0]] = [n, e]; push([w[e[0]], e[0]]); } }
  const r = { w, via }; cache.set(i, r); return r;
}
const hours = (a, b) => from(a).w[T.visits[b].g];
function leg(a, b) {
  const { via } = from(a), end = T.visits[a].g; let n = T.visits[b].g, km = (T.visits[a].k || 0) + (T.visits[b].k || 0), ferry = 0; const line = [spot(b).p];
  while (n !== end) { const [p, e] = via[n], c = decode(T.edges[e[4]][5]); km += e[2]; ferry += e[3]; line.push(...(e[5] ? c.reverse() : c)); n = p; }
  line.push(spot(a).p); return { km, ferry, line: line.reverse() };
}

/* ---------- pořadí zastávek ---------- */
const long = (o) => { let s = 0; for (let i = 1; i < o.length; i++) s += hours(o[i - 1], o[i]); return s; };
function sorted(ids) {
  if (ids.length < 3) return ids;
  let best = null, len = Infinity;
  for (const s of ids) {
    const o = [s], rest = new Set(ids); rest.delete(s);
    while (rest.size) { const e = o[o.length - 1]; let n = null; for (const r of rest) if (!n || hours(e, r) < hours(e, n)) n = r; o.push(n); rest.delete(n); }
    for (let better = true; better;) {
      better = false; let l = long(o);
      for (let i = 0; i < o.length - 1; i++) for (let j = i + 1; j < o.length; j++) { const q = [...o.slice(0, i), ...o.slice(i, j + 1).reverse(), ...o.slice(j + 1)], m = long(q); if (m < l - 1e-6) { o.splice(0, o.length, ...q); l = m; better = true; } }
      for (let i = 0; i < o.length; i++) for (let j = 0; j < o.length; j++) if (i !== j) { const q = [...o], [x] = q.splice(i, 1); q.splice(j, 0, x); const m = long(q); if (m < l - 1e-6) { o.splice(0, o.length, ...q); l = m; better = true; } }
    }
    const l = long(o); if (l < len - 1e-6) { len = l; best = o; }
  }
  const a = spot(best[0]).p, b = spot(best[best.length - 1]).p;                                   // začni na západě, ať je směr pokaždé stejný
  return a[0] > b[0] ? best.reverse() : best;
}
const NICE = 7;
/* když je míst moc, vybere sevřenou skupinu, ve které je aspoň jedno muzeum */
function choose(ids) {
  if (ids.length <= NICE) return ids;
  const seeds = ids.some((i) => spot(i).k === 'museum') ? ids.filter((i) => spot(i).k === 'museum') : ids; let best = null, len = Infinity;
  for (const s of seeds) { const o = [s]; let l = 0; while (o.length < NICE) { let n = null, d = Infinity; for (const r of ids) if (!o.includes(r)) { const k = Math.min(...o.map((x) => hours(x, r))); if (k < d) { d = k; n = r; } } o.push(n); l += d; } if (l < len) { len = l; best = o; } }
  return best;
}
const inArea = (a) => Object.keys(T.visits).filter((i) => (a.includes('-') ? T.visits[i].s : T.visits[i].r) === a);
const around = (ids, skip, n, max) => Object.keys(T.visits).filter((i) => road(i) && !skip.includes(i)).map((i) => ({ i, d: Math.min(...ids.map((x) => hours(x, i))) })).filter((x) => x.d <= max).sort((a, b) => a.d - b.d).slice(0, n).map((x) => x.i);
const areaName = (a) => (a.includes('-') ? T.states[a] : D.regions[a]?.name);
function start(a) {
  const all = inArea(a).filter(road), kept = store.get('trip', null); let ids = choose(all);
  if (kept && kept.a === a && kept.s.length && kept.s.every((i) => T.visits[i] && road(i))) return { a, s: kept.s, own: true };
  if (ids.length && ids.length < 3) ids = [...ids, ...around(ids, ids, 3 - ids.length, 6)];
  return { a, s: sorted(ids) };
}
function change(s, keep = true) { now = { ...now, s, own: true }; if (keep) store.set('trip', { a: now.a, s }); shown = false; rerender(); }

/* ---------- obrazovky ---------- */
const far = (km) => { const r = (v) => (v < 20 ? Math.max(1, Math.round(v)) : v < 200 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10); return S.lang === 'en' ? `${num(r(km / 1.609))} mi (${num(r(km))} km)` : `${num(r(km))}\u00a0km`; };
const busy = () => ({ title: t('tpH'), tab: 'explore', html: `<div class="body top" data-mini><h2 class="big">${esc(t('tpH'))}</h2><p class="${T === false ? 'empty' : 'note'}">${esc(t(T === false ? 'tpFail' : 'tpWait'))}</p></div>` });
addView('trips', () => {
  if (!T) { load(); return busy(); }
  const n = (a) => inArea(a).filter(road).length, chip = (a) => `<button type="button" class="chip" ${go('trip', a)}>${esc(L(areaName(a)))}<i>${n(a)}</i></button>`, kept = store.get('trip', null);
  const st = Object.keys(T.states).filter((a) => n(a)).sort((a, b) => L(T.states[a]).localeCompare(L(T.states[b]), S.lang)), land = [['USA', 'us'], ['CAN', 'ca'], ['MEX', 'mx']];
  return { title: t('tpH'), tab: 'explore', html: `<div class="body top"><h2 class="big">${esc(t('tpH'))}</h2><p>${esc(t('tpP'))}</p>
    ${kept && areaName(kept.a) ? `<div class="rows"><button type="button" class="row" ${go('trip', kept.a)}><span class="nm"><b>${esc(L(areaName(kept.a)))}</b><small>${esc(t('tpLast'))}: ${esc(t('tpStops', kept.s.length))}</small></span>${icon('next')}</button></div>` : ''}
    <section class="sec"><h3>${esc(t('tpLand'))}</h3><div class="chips">${Object.keys(D.regions).filter((r) => n(r) > 1).map(chip).join('')}</div></section>
    ${land.map(([c, k]) => `<section class="sec"><h3>${esc(t('tp_' + k))}</h3><div class="chips">${st.filter((a) => T.states[a][2] === c).map(chip).join('')}</div></section>`).join('')}</div>` };
});
addView('trip', (a) => {
  if (!T) { load(); return busy(); }
  if (!areaName(a)) return { title: t('tpH'), html: `<p class="empty">${esc(t('nothing'))}</p>` };
  if (!now || now.a !== a) { now = start(a); shown = false; }
  const s = now.s, legs = s.slice(1).map((b, i) => leg(s[i], b)), km = legs.reduce((x, l) => x + l.km, 0), name = L(areaName(a)), state = a.includes('-');
  const mine = inArea(a), left = mine.filter((i) => road(i) && !s.includes(i)), near = s.length ? around(s, [...s, ...left], 4, 5) : [], fly = mine.filter((i) => !road(i)), not = Object.entries(T.not).filter(([, v]) => v[state ? 1 : 2] === a);
  const where = (i) => (T.visits[i].s === a || !state ? '' : `, ${L(T.states[T.visits[i].s])}`), info = (i) => { const v = T.visits[i]; return v.n ? `<p>${esc(L(v.n))}</p>` : ''; };
  const web = (i) => `<a class="ext" href="${esc(T.visits[i].u)}" target="_blank" rel="noopener">${esc(t('tpWeb'))}${icon('link')}</a>`, maps = (i) => `<a class="ext" href="https://maps.apple.com/?daddr=${spot(i).p[1]},${spot(i).p[0]}" target="_blank" rel="noopener">${esc(t('tpMaps'))}${icon('link')}</a>`;
  const more = (i) => `<div class="tp-more"><button type="button" class="row" ${go('spot', i)}><span class="tile plain">${placeIcon(spot(i).k)}</span><span class="nm"><b>${esc(L(spot(i).n))}</b><small>${esc(t('pl_' + spot(i).k))}${esc(where(i))}</small></span></button><button type="button" class="ic" data-trip="+${i}" aria-label="${esc(t('tpAdd', L(spot(i).n)))}">${icon('plus')}</button></div>`;
  return {
    title: name, tab: 'explore',
    html: `<div class="body top" data-mini><p class="evk">${esc(t('tpH'))}</p><h2 class="big">${esc(name)}</h2><p class="tp-sum">${esc(t('tpStops', s.length))}${km ? `, ${esc(t('tpAbout', far(km)))}` : ''}</p></div>
    <div class="body">${s.length ? `<div class="tp-act"><button type="button" class="btn" data-trip="map">${esc(t('tpShow'))}</button><button type="button" class="btn quiet" data-trip="send">${esc(t('tpSend'))}</button></div>` : `<p>${esc(t(fly.length ? 'tpOnlyFly' : 'tpEmpty'))}</p>`}
      <ol class="tp">${s.map((i, k) => `${k ? `<li class="tp-leg">${esc(t(legs[k - 1].ferry > 3 ? 'tpLegF' : 'tpLeg', far(legs[k - 1].km)))}</li>` : ''}<li class="tp-stop"><span class="tp-n">${k + 1}</span><div><button type="button" class="tp-t" ${go('spot', i)}><b>${esc(L(spot(i).n))}</b><small>${esc(t('pl_' + spot(i).k))}${esc(where(i))}</small></button>${T.visits[i].h === 'guide' ? `<p class="tp-g">${esc(t('tpGuide'))}</p>` : ''}${info(i)}<p class="exts">${web(i)}${maps(i)}</p></div><button type="button" class="ic" data-trip="-${i}" aria-label="${esc(t('tpDrop', L(spot(i).n)))}">${icon('close')}</button></li>`).join('')}</ol>
      ${s.length > 1 ? `<div class="tp-act"><button type="button" class="btn line" data-trip="turn">${esc(t('tpTurn'))}</button>${now.own ? `<button type="button" class="btn line" data-trip="new">${esc(t('tpNew'))}</button>` : ''}</div>` : ''}
      ${left.length ? `<section class="sec"><h3>${esc(t('tpMore'))}</h3>${left.map(more).join('')}</section>` : ''}
      ${near.length ? `<section class="sec"><h3>${esc(t('tpNear'))}</h3>${near.map(more).join('')}</section>` : ''}
      ${fly.length ? `<section class="sec"><h3>${esc(t('tpFly'))}</h3>${fly.map((i) => `<div class="tp-fly"><b>${esc(L(spot(i).n))}</b>${info(i)}<p class="exts">${web(i)}</p></div>`).join('')}</section>` : ''}
      <section class="sec"><h3>${esc(t('tpHow'))}</h3><ul class="tp-how">${t('tpRules').split('|').map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="exts"><a class="ext" href="https://www.nps.gov/petr/planyourvisit/pueblos.htm" target="_blank" rel="noopener">${esc(t('tpRulesSrc'))}${icon('link')}</a></p></section>
      ${not.length ? `<section class="sec"><h3>${esc(t('tpNot'))}</h3><dl class="kv">${not.map(([i, v]) => `<div><dt>${esc(L(spot(i).n))}</dt><dd>${esc(t('tpn_' + v[0]))}</dd></div>`).join('')}</dl></section>` : ''}
      <p class="note">${esc(t('tpNote'))}</p></div>`,
    after: () => draw(s, legs),
  };
});
function draw(s, legs) {
  if (shown || !s.length || !map.map) return; shown = true;
  map.pin(null); map.setRoute(legs.flatMap((l) => l.line), null, s.map((i, k) => ({ p: spot(i).p, n: `${k + 1}  ${L(spot(i).n)}`, on: 1 })));
  const p = s.map((i) => spot(i).p).concat(legs.flatMap((l) => l.line)); if (p.length === 1) { map.fly(p[0], 5.5); return; }
  map.fit([[Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]], { maxZoom: 7 });
}
/* plán jako text: jména, vzdálenosti a oficiální stránky */
async function send() {
  const s = now.s, text = [`${t('tpH')}: ${L(areaName(now.a))}`, ...s.map((i, k) => `${k + 1}. ${L(spot(i).n)}${k ? ` (${far(leg(s[k - 1], i).km)})` : ''}\n   ${T.visits[i].u}`), '', t('tpText')].join('\n');
  try { if (navigator.share && matchMedia('(hover: none)').matches) await navigator.share({ title: t('tpH'), text }); else { await navigator.clipboard.writeText(text); emit('toast', t('tpCopied')); } } catch (e) { /* zrušeno */ }
}
export function tripTap(v) {
  if (v === 'map') { shown = false; if (isPhone()) setDetent('mini'); const s = now.s; draw(s, s.slice(1).map((b, i) => leg(s[i], b))); return; }
  if (v === 'send') return send();
  if (v === 'turn') return change([...now.s].reverse());
  if (v === 'new') { store.set('trip', null); now = null; shown = false; return rerender(); }
  const id = v.slice(1); change(v[0] === '+' ? sorted([...now.s, id]) : now.s.filter((x) => x !== id));
}
/* trasa patří jen k otevřenému plánu; při návratu z karty místa se nakreslí znovu */
on('route', (c) => { if (c?.name !== 'trip' && shown) { shown = false; map.clearRoute(); } }); on('closed', () => { if (shown) { shown = false; map.clearRoute(); } });
