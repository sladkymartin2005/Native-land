/* Kvíz: osm otázek z dat aplikace. */
import { S, D, L, t, esc, nation, nName, profile, people, store, num, distTo, far, isPhone, emit, V, today, streak } from 'nl/core';
import { icon, houseIcon } from 'nl/art';
import { landPic, nationPic } from 'nl/scene';
import { discovery } from 'nl/shapes';
import { addView, open, setDetent, rerender } from 'nl/panel';
import * as map from 'nl/map';
import { setMode } from 'nl/time';
import { row } from 'nl/views';

let rnd = Math.random;
const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const pickN = (a, n) => shuffle(a).slice(0, n);
let G = null;
const known = () => D.nations.filter((n) => n.era !== 'ancient');
const mainT = (n) => n.terr[n.main[n.main.length - 1]];
// špatné odpovědi: co nejpodobnější, ale ne sporné
const opts = (n, bad) => shuffle([n, ...bad.slice(0, 3)]);
const MAKE = {
  where() { const n = pickN(known().filter((x) => mainT(x).area > 2.5e4 && mainT(x).area < 3e6), 1)[0]; return { k: 'where', n }; },
  who() { const n = pickN(known().filter((x) => mainT(x).area > 1.5e4), 1)[0]; return { k: 'who', n, o: opts(n, [...pickN(known().filter((x) => x !== n && x.region === n.region), 2), ...pickN(known().filter((x) => x.region !== n.region), 3)]) }; },
  person() { const l = people(); if (!l.length) return null; const { n, p } = pickN(l, 1)[0]; return { k: 'person', n, p, o: opts(n, pickN(known().filter((x) => x !== n && x.region !== 'arctic' && !((profile(x.id) || {}).people || []).some((q) => q[0] === p[0])), 3)) }; },
  home() { const n = pickN(known(), 1)[0]; return { k: 'home', n, o: opts(n, pickN(known().filter((x) => x.house !== n.house && x.art !== n.art && x.region !== n.region), 3)) }; },
  fam() { const n = pickN(known().filter((x) => !['other', 'pacific', 'pueblo'].includes(x.family)), 1)[0]; return { k: 'fam', n, fam: shuffle([n.family, ...pickN(Object.keys(D.families).filter((f) => f !== n.family && f !== 'other' && f !== 'pacific'), 3)]) }; },
  own() { const n = pickN(known().filter((x) => x.own && !x.name.some((y) => y.toLowerCase().includes(x.own.toLowerCase().slice(0, 4)))), 1)[0]; return { k: 'own', n, o: opts(n, pickN(known().filter((x) => x !== n), 3)) }; },
};
const KINDS = { mix: ['where', 'person', 'home', 'who', 'person', 'fam', 'where', 'own'], map: ['where', 'who', 'where', 'where', 'who', 'where', 'who', 'where'], people: Array(8).fill('person'), house: Array(8).fill('home') };
const META = [['mix', 'mix', 'qMix', 'qMixP'], ['map', 'target', 'qMap', 'qMapP'], ['people', 'person', 'qPeople', 'qPeopleP'], ['house', 'home', 'qHouse', 'qHouseP']];
export function endQuiz() { if (!G) return; G = null; document.body.classList.remove('quiz'); map.setQuiz(false); map.pin(null); }
export const quizOn = () => !!G;
/* obrázky na kartách her: barevné domoviny, podobizny z galerie, obydlí */
const FACES = ['cherokee-wm5', 'shawnee-wm4', 'pawnee-wm10'], HOMES = ['plankhouse', 'tipi', 'pueblo', 'earthlodge', 'snowhouse'];
const ART = {
  mix: () => landPic('plains', true), map: () => discovery(D.nations.map((n) => n.id), { quiet: true }),
  people: () => FACES.map((f) => `<img src="data/gallery/${f}.webp?v=${V}" alt="" loading="lazy">`).join(''),
  house: () => HOMES.map(houseIcon).join(''),
};
const front = () => { const best = store.get('best', null); return { title: t('quizH'), tab: 'quiz', hero: true, html: `<header class="xh qh"><h2 class="big">${esc(t('quizH'))}</h2><p>${esc(t('quizP'))}</p>${best != null ? `<p class="qbest">${esc(t('best', best))}</p>` : ''}</header>
  <div class="body"><div class="qk">${META.map(([k, , a, b]) => `<button type="button" data-quiz="${k}" class="q-${k}"><span class="qart">${ART[k]()}</span><span class="qt"><b>${esc(t(a))}</b><small>${esc(t(b))}</small></span>${icon('play')}</button>`).join('')}</div></div>` }; };
addView('quiz', front);
export function startQuiz(kind) {
  const used = new Set(), qs = [];
  for (const k of KINDS[kind]) { let q = null; for (let i = 0; i < 40; i++) { q = MAKE[k](); if (q && !used.has(q.n.id + (q.p ? q.p[0] : ''))) break; } if (!q) q = MAKE.home(); if (q) { used.add(q.n.id + (q.p ? q.p[0] : '')); qs.push(q); } }
  setMode('home'); G = { kind, qs, i: 0, right: 0, miss: [], marks: [], ans: null }; document.body.classList.add('quiz'); ask();
}
function ask() {
  const q = G.qs[G.i]; G.ans = null; map.pin(null);
  if (q.k === 'who') { map.setQuiz(true, [mainT(q.n).k]); } else map.setQuiz(true, null);
  open('play', G.i, { root: true, det: isPhone() ? 'mini' : 'full' });
  if (q.k === 'who') map.fit([mainT(q.n).box], { maxZoom: 4.2 }); else map.goHome();
}
export function answer(v) {
  if (!G || G.ans) return; const q = G.qs[G.i];
  const ok = q.k === 'fam' ? v === q.n.family : q.k === 'person' ? v === q.n.id || people().some((x) => x.n.id === v && x.p[0] === q.p[0]) : v === q.n.id;
  finish(ok, v);
}
export function clickMap(p) {
  if (!G || G.ans || G.qs[G.i].k !== 'where') return; const q = G.qs[G.i], d = Math.min(...q.n.main.map((i) => distTo(p, q.n.terr[i])));
  map.pin(p); finish(d < 120, null, d);
}
function finish(ok, v, d) {
  const q = G.qs[G.i]; G.ans = { ok, v, d }; G.marks.push(ok); if (ok) G.right++; else G.miss.push(q.n);
  map.setQuiz(true, q.n.main.map((i) => q.n.terr[i].k)); if (q.k !== 'who') map.fit(q.n.main.map((i) => q.n.terr[i].box), { maxZoom: 4 });
  rerender(); setDetent(isPhone() ? 'mini' : 'full');
}
export function nextQ() { if (!G) return; if (G.i + 1 >= G.qs.length) { const b = store.get('best', null); if (G.kind === 'mix' && (b == null || G.right > b)) store.set('best', G.right); const r = G; endQuiz(); LAST = r; map.goHome(); open('score', null, { root: true }); return; } G.i++; ask(); }
let LAST = null; const line = (s) => s[0].toLocaleUpperCase(S.lang) + s.slice(1).replace(/([^.!?])$/, '$1.');
const TXT = { where: (q) => t('qWhere', nName(q.n)), who: () => t('qWho'), person: (q) => t('qPerson', q.p[0], q.p[2]), home: () => t('qHome'), fam: (q) => t('qFam', nName(q.n)), own: (q) => t('qOwn', q.n.own) };
addView('play', () => {
  if (!G) return front();          // návrat do kvízu, který mezitím skončil
  const q = G.qs[G.i], a = G.ans, fact = ((profile(q.n.id) || {}).facts || [])[0] || L(q.n.text).split(/(?<=\.)\s/)[0];
  const choices = q.fam ? q.fam.map((f) => [f, L(D.families[f].name), f === q.n.family]) : (q.o || []).map((n) => [n.id, nName(n), n === q.n]);
  const pic = q.k === 'home' ? `<div class="qpic">${houseIcon(q.n.house)}</div>` : '';
  return { title: t('quizH'), tab: 'quiz', html: `<div class="body top qz" data-mini><div class="qtop"><span>${esc(t('question', G.i + 1, G.qs.length))}</span><span class="qd">${G.qs.map((_, i) => `<i class="${i < G.i ? 'was' : i === G.i ? 'on' : ''}"></i>`).join('')}</span></div>
    ${a && isPhone() ? '' : pic}<h2>${esc(TXT[q.k](q))}</h2>${q.k === 'person' && !a ? `<p class="note">${esc(q.p[1])}</p>` : ''}
    ${choices.length ? `<div class="qo">${choices.map(([id, l, r]) => `<button type="button" data-ans="${esc(id)}"${a ? ' disabled' : ''} class="${a ? (r ? 'ok' : a.v === id ? 'no' : 'dim') : ''}">${a && r ? icon('check') : a && a.v === id ? icon('close') : ''}${esc(l)}</button>`).join('')}</div>` : ''}
    ${a ? `<div class="qa ${a.ok ? 'ok' : 'no'}" role="status"><p><b>${esc(t(a.ok ? 'right' : 'wrong'))}.</b> ${a.ok ? '' : esc(q.k === 'where' ? t('offBy', far(a.d)) : t('itWas', q.k === 'fam' ? L(D.families[q.n.family].name) : nName(q.n)))} ${q.k === 'person' ? esc(line(q.p[2])) : esc(fact)}</p><div class="two"><button type="button" class="btn rev" data-act="nextq">${icon('next')}<span>${esc(t(G.i + 1 < G.qs.length ? 'next' : 'finish'))}</span></button></div></div>` : ''}${!isPhone() && (a || q.k === 'where' || q.k === 'fam') ? `<div class="qland">${nationPic(q.n, true)}</div>` : ''}</div>` };          // krajina a obydlí národa: před odpovědí jen tam, kde nic neprozradí
});
addView('score', () => {
  if (!LAST) return front();
  const n = LAST.qs.length, r = LAST.right;
  return { title: t('qDone'), tab: 'quiz', html: `<div class="body top score"><h2 class="big">${esc(r === n ? t('qPerfect') : t('score', r, n))}</h2><p class="qmarks" aria-hidden="true">${LAST.marks.map((ok) => `<i class="${ok ? 'ok' : 'no'}">${icon(ok ? 'check' : 'close')}</i>`).join('')}</p><div class="two l"><button type="button" class="btn" data-quiz="${LAST.kind}"><span>${esc(t('again'))}</span></button><button type="button" class="btn quiet" data-go="quiz"><span>${esc(t('otherQ'))}</span></button></div>
    ${LAST.miss.length ? `<section class="sec"><h3>${esc(t('missed'))}</h3><div class="rows">${[...new Set(LAST.miss)].map((x) => row(x)).join('')}</div></section>` : ''}</div>` };
});

/* ---------- otázka dne: pro každý den jedna, na všech zařízeních stejná ---------- */
function dayQ(d) {
  let s = (d * 48271) % 2147483647 || 1; rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < 5; i++) rnd();
  const lang = S.lang; let q = null; try { for (let i = 0; i < 9 && !q; i++) q = MAKE[['person', 'home', 'own', 'fam'][(d + i) % 4]](); } finally { rnd = Math.random; S.lang = lang; }
  return q;
}
export function answerDay(v) {
  const d = today(), old = store.get('daily', null), q = dayQ(d); if (!q || (old && old.d === d)) return;
  const ok = q.k === 'fam' ? v === q.n.family : v === q.n.id, run = old && old.d === d - 1 ? old.run + 1 : 1;
  store.set('daily', { d, v, ok, run, best: Math.max(run, (old && old.best) || 0) }); rerender(); const a = document.querySelector('#view .qa'); if (a) a.scrollIntoView({ block: 'nearest' }); map.showNation(q.n);
}
addView('daily', () => {
  const d = today(), st = store.get('daily', null), a = st && st.d === d ? st : null, q = dayQ(d), run = streak();
  if (!q) return { title: t('dayQ'), tab: 'explore', html: '' };
  const choices = q.fam ? q.fam.map((f) => [f, L(D.families[f].name), f === q.n.family]) : q.o.map((n) => [n.id, nName(n), n === q.n]), fact = ((profile(q.n.id) || {}).facts || [])[0] || L(q.n.text).split(/(?<=\.)\s/)[0];
  return { title: t('dayQ'), tab: 'explore', html: `<div class="body top qz"><p class="note">${esc(t('dayQ'))}${run > 1 ? `, ${esc(t('runN', run))}` : ''}</p>${q.k === 'home' ? `<div class="qpic">${houseIcon(q.n.house)}</div>` : ''}<h2>${esc(TXT[q.k](q))}</h2>${q.k === 'person' && !a ? `<p class="note">${esc(q.p[1])}</p>` : ''}
    <div class="qo">${choices.map(([id, l, r]) => `<button type="button" data-day="${esc(id)}"${a ? ' disabled' : ''} class="${a ? (r ? 'ok' : a.v === id ? 'no' : 'dim') : ''}">${a && r ? icon('check') : a && a.v === id ? icon('close') : ''}${esc(l)}</button>`).join('')}</div>
    ${a ? `<div class="qa ${a.ok ? 'ok' : 'no'}" role="status"><p><b>${esc(t(a.ok ? 'right' : 'wrong'))}.</b> ${a.ok ? '' : esc(t('itWas', q.k === 'fam' ? L(D.families[q.n.family].name) : nName(q.n)))} ${q.k === 'person' ? esc(line(q.p[2])) : esc(fact)}</p><div class="two l"><button type="button" class="btn" data-go="nation" data-arg="${q.n.id}"><span>${esc(nName(q.n))}</span></button><button type="button" class="btn quiet" data-go="quiz"><span>${esc(t('quizH'))}</span></button></div></div><p class="note next">${esc(t('dayNext'))}</p>` : ''}</div>` };
});
