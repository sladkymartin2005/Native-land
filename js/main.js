/* Start aplikace, ovládací prvky nad mapou a automatická aktualizace. */
import { S, D, L, $, t, esc, calm, on, emit, store, loadData, loadExtra, loadProfiles, nation, nName, toggleFav, favs, seen, isPhone, anyFilter, V, search } from 'nl/core';
import { nationPic } from 'nl/scene';
import { icon, eagleMark, PIGMENT } from 'nl/art';
import { flight } from 'nl/eagle';
import { ECO, ECOLOR } from 'nl/strings';
import * as map from 'nl/map';
import { initPanel, open, close, back, rerender, current, setDetent, detent, layout, stack, addView } from 'nl/panel';
import { credit, dayNation, nextDay, randomNation, frameFilter, swRow } from 'nl/views';
import { setMode, renderTime, setYear } from 'nl/time';
import { gotoStep, endStory } from 'nl/story';
import { startQuiz, answer, answerDay, clickMap, nextQ, endQuiz, quizOn } from 'nl/quiz';
import { DOCS, wipe } from 'nl/legal';
import { showIntro, skipIntro, soundButton } from 'nl/intro';
import { loadShapes } from 'nl/shapes';

// Starší index může po automatické aktualizaci načíst nové moduly z mezipaměti Pages.
if (!$('atlas')) {
  const freshPage = new URL(location.href);
  if (!freshPage.searchParams.has('atlas-v')) {
    freshPage.searchParams.set('atlas-v', V);
    location.replace(freshPage.href);
  }
} else if (new URL(location.href).searchParams.has('atlas-v')) {
  const url = new URL(location.href);
  url.searchParams.delete('atlas-v');
  history.replaceState(null, '', url.href);
}

/* ---------- pevné prvky ---------- */
function chrome() {
  document.documentElement.lang = S.lang; document.title = t('docTitle');
  $('tabs').innerHTML = `<span class="mark">${eagleMark()}</span>` + [['explore', 'tabExplore'], ['nations', 'tabNations'], ['stories', 'tabStories'], ['quiz', 'tabQuiz'], ['journal', 'tabJournal']].map(([k, l]) => `<button type="button" data-tab="${k}" aria-current="false">${icon(k)}<span>${esc(t(l))}</span></button>`).join('') + `<button type="button" class="tset" data-go="settings">${icon('settings')}<span>${esc(t('menu'))}</span></button>`;
  $('searchbtn').setAttribute('aria-label', t('searchPh'));
  $('searchbtn').innerHTML = `${icon('search')}<span>${esc(t('searchPh'))}</span><kbd aria-hidden="true">/</kbd>`;
  $('modes').innerHTML = [['home', 'modeHome', 'modeHomeTip'], ['today', 'modeToday', 'modeTodayTip'], ['time', 'modeTime', 'modeTime']].map(([k, l, tip]) => `<button type="button" data-mode="${k}" aria-pressed="${S.mode === k}" title="${esc(t(tip))}">${esc(t(l))}</button>`).join('');
  $('tools').innerHTML = [['mapset', 'layers', 'mapH'], ['measure', 'ruler', 'measure'], ['random', 'eagle', 'random'], ['whole', 'home', 'whole'], ['in', 'plus', 'zoomIn'], ['out', 'minus', 'zoomOut']].map(([a, i, l]) => `<button type="button" data-tool="${a}" title="${esc(t(l))}" aria-label="${esc(t(l))}">${i === 'eagle' ? eagleMark() : icon(i)}</button>`).join('');
  $('setbtn').innerHTML = icon('settings'); $('setbtn').setAttribute('aria-label', t('settingsH'));
  $('attr').textContent = t('attr'); $('p-back').setAttribute('aria-label', t('back')); $('p-close').setAttribute('aria-label', t('close')); $('p-close').title = t('close'); $('p-back').title = t('back');
  $('intro-sub').textContent = t('tagline');
  $('intro-go').disabled = false;
  $('intro-go').innerHTML = esc(t('enter')) + icon('arrow');
  $('intro-skip').innerHTML = esc(t('skip')) + icon('next');
  $('intro-place').innerHTML = icon('pin') + esc(t('introPlace'));
  $('intro-lang').setAttribute('aria-label', t('langH'));
  soundButton(); focusButton();
  $('intro-lang').innerHTML = ['cs', 'en'].map((l) => `<button type="button" data-lang="${l}" aria-pressed="${S.lang === l}" aria-label="${l === 'cs' ? 'Čeština' : 'English'}">${l.toUpperCase()}</button>`).join('');
  peek(); if (S.mode === 'time') renderTime();
}
function peek() {
  const n = dayNation(), p = PIGMENT[n.region];
  $('peek').innerHTML = `<button type="button" class="pk" data-go="nation" data-arg="${n.id}" style="--pig:${p.c};--pig-deep:${p.deep}">${nationPic(n)}<span><small>${esc(t('today'))}</small><b>${esc(nName(n))}</b></span>${icon('next')}</button><button type="button" class="pr" data-act="random" aria-label="${esc(t('random'))}">${eagleMark()}</button>`;
}
let toastT = 0;
export function toast(m, ms = 4200) { const el = $('toast'); el.textContent = m; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, ms); }
on('toast', toast);

/* ---------- nastavení mapy (v panelu, aby byla mapa vidět) ---------- */
addView('mapset', () => ({ title: t('mapH'), html: `<div class="body top">
  <h2 class="big">${esc(t('mapH'))}</h2>
  <div class="papers" role="group" aria-label="${esc(t('baseMap'))}">${map.papers.map(id =>
    `<button type="button" data-paper="${id}" aria-pressed="${map.paper === id}">
      <span class="sample" aria-hidden="true">${icon('check')}</span>${esc(t(id))}</button>`).join('')}</div>
  <button type="button" class="measure-start" data-measure="start">${icon('ruler')}${esc(t('measure'))}${icon('next')}</button>
  <div class="map-options">${swRow('l:d3', t('l3d'), map.layerOn('d3'))}${swRow('l:large', t('labelSize'), map.layerOn('large'))}</div>
  <section class="sec"><h3>${esc(t('colorH'))}</h3><div class="seg wide">${[['region', 'cRegion'], ['family', 'cFamily'], ['eco', 'cEco']].map(([k, l]) => `<button type="button" data-color="${k}" aria-pressed="${S.colorBy === k}">${esc(t(l))}</button>`).join('')}</div>
  <div class="lg">${S.colorBy === 'region' ? Object.values(D.regions).map((r) => `<span><i style="background:${map.mute(PIGMENT[r.id].c)}"></i>${esc(L(r.name))}</span>`).join('') : S.colorBy === 'family' ? Object.values(D.families).map((f) => `<span><i style="background:${map.mute(f.color)}"></i>${esc(L(f.name))}</span>`).join('') : ECO.map((e) => `<span><i style="background:${map.mute(ECOLOR[e])}"></i>${esc(t('eco_' + e))}</span>`).join('')}</div></section>
  <section class="sec"><h3>${esc(t('showH'))}</h3>${[['names', 'lNames'], ['own', 'lOwn'], ['events', 'lEvents'], ['ancient', 'lAncient'], ['camps', 'lCamps'], ['places', 'lPlaces'], ['cities', 'lCities'], ['fauna', 'lFauna'], ['borders', 'lBorders'], ['resus', 'lResUs'], ['resca', 'lResCa'], ['geo', 'lGeo'], ['relief', 'lRelief']].map(([k, l]) => swRow('l:' + k, t(l), k === 'own' ? S.ownNames : k === 'ancient' ? S.ancient : map.layerOn(k))).join('')}</section></div>` }));

/* ---------- klepnutí ---------- */
function openNation(id, o = {}) {
  const n = nation(id); if (!n) return; S.terr = null; S.overlap = o.overlap || null;
  open('nation', id, { det: o.det || (isPhone() ? 'half' : 'full'), root: o.root }); map.showNation(n);
}
function route(name, arg, fromMap) {
  if (quizOn() && name !== 'play') endQuiz();
  if (name !== 'story') endStory();
  if (name !== 'place') map.pin(null);
  if (name !== 'nation') { S.sel = null; S.terr = null; S.overlap = null; }
  const wasCmp = S.compare; S.compare = null; if (wasCmp) map.redraw();
  if (name === 'nation') return openNation(arg);
  if (name === 'place') {
    if (typeof arg === 'string' && arg.includes(',')) { const [x, y, ...n] = arg.split(','); arg = [+x, +y, n.join(',')]; }
    const p = Array.isArray(arg) ? arg.slice(0, 2) : D.cities[+arg].p, z = map.map ? map.map.getZoom() : 4; open('place', arg); map.pin(p); map.fly(p, Array.isArray(arg) && arg[2] ? Math.max(5, Math.min(9, z)) : Math.max(4, Math.min(5.4, z))); return;
  }
  if (name === 'spot') { const x = D.places.find((q) => q.id === arg); if (!x) return; if (!map.layerOn('places')) map.setLayer('places', true); open('spot', arg, { replace: current() && current().name === 'spot' }); map.pin(x.p); map.fly(x.p, Math.max(5.6, Math.min(8, map.map ? map.map.getZoom() : 5.6))); return; }
  if (name === 'animal') { const f = D.fauna.find((q) => q.id === arg); if (!f) return; open('animal', arg, { replace: current() && current().name === 'animal' }); if (!fromMap) map.fly(f.p[0], 4); return; }
  if (name === 'event') { const e = D.events[+arg]; if (!map.layerOn('events')) map.setLayer('events', true); open('event', arg, { replace: true, det: isPhone() ? 'mini' : 'full' }); map.fly(e.p, isPhone() ? 3.7 : 4.2); map.pin(e.p); return; }
  if (name === 'region') { open('region', arg); const T = D.terr.filter((x) => x.n.region === arg && x.n.main.includes(x.i) && x.n.era !== 'ancient'); map.fit(T.map((x) => x.box), { maxZoom: 5 }); return; }
  if (name === 'compare') { open('compare', arg); return; }
  if (name === 'legal' || name === 'about') { open(name, arg, { det: 'full' }); return; }
  open(name, arg);
}
const ACT = {
  shuffle() { nextDay(); rerender(); peek(); }, random: discover,
  fav(id) { const onN = toggleFav(id); rerender(); return onN; },
  async share() { const url = location.href.split('?')[0], n = nation(S.sel); try { if (navigator.share && matchMedia('(hover: none)').matches) await navigator.share({ title: n ? nName(n) : 'Native Land', url }); else { await navigator.clipboard.writeText(url); toast(t('copied')); } } catch (e) { /* zrušeno */ } },
  showmap() { frameFilter(); if (isPhone()) setDetent('closed'); }, clear() { for (const k of ['region', 'family', 'eco', 'house', 'era']) S.filter[k] = null; rerender(); emit('changed'); map.goHome(); },
  nextq: nextQ, intro() { close(); showIntro(() => layout()); },
  reset() { if (confirm(t('resetQ'))) { for (const k of ['seen', 'favs', 'read', 'spots']) store.set(k, []); store.set('best', null); store.set('daily', null); rerender(); } },
  /* smaže všechno, co aplikace v tomto prohlížeči uložila, a otevře ji znovu jako poprvé */
  wipe() { if (!confirm(t('wipeQ'))) return; const ok = wipe(); toast(t(ok ? 'wiped' : 'wipeFail'), 4000); if (ok) setTimeout(() => { wipe(); location.replace(location.pathname); }, 1500); },
};
/* náhodný objev: orel odletí k národu, který ještě nemáš v deníku, a teprve tam se otevře jeho karta */
let flying = false;
async function discover(region) {
  if (flying) return;
  const n = randomNation(region), T = n.terr[n.main[n.main.length - 1]], g = map.map;
  if (current() || detent() !== 'closed') close();
  if (S.mode !== 'home') { setMode('home'); map.setLayer('resus', false); map.setLayer('resca', false); }
  if (!g || calm()) return openNation(n.id, { det: isPhone() ? 'mini' : 'full' });
  flying = true;
  const p = g.project(T.center), c = g.getCanvas().getBoundingClientRect(), left = isPhone() ? 0 : $('tabs').offsetWidth, mid = [left + (c.width - left) / 2, c.height / 2];
  document.body.classList.add('flying');
  try {
    map.fly(T.center, 4, { duration: 2820 });
    await flight(mid, [p.x, p.y], [left, 0, c.width, c.height - (isPhone() ? $('tabs').offsetHeight : 0)]);
  } finally { document.body.classList.remove('flying'); flying = false; }
  // Volbu provedenou během letu nepřepisujeme.
  if (!current() && S.mode === 'home') openNation(n.id, { det: isPhone() ? 'mini' : 'full' });
}
function setFilter(k, v) { for (const x of ['region', 'family', 'eco', 'house', 'era']) S.filter[x] = null; S.filter.q = ''; S.filter[k] = v; }
function terr(i) {
  const n = nation(S.sel); if (!n) return; const k = n.terr.length; S.terr = ((i % k) + k) % k;
  if (S.mode === 'time') { const T = n.terr[S.terr]; if (!((T.from ?? 0) <= S.year && S.year < (T.to ?? 3000))) setYear(Math.round((Math.max(1000, T.from ?? 1000) + Math.min(2025, T.to ?? 2025)) / 2)); }
  rerender(); if (isPhone()) setDetent('mini'); map.showNation(n, S.terr); emit('changed');
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button,a,.disc [data-go]'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.go === 'destinations') return open('destinations', null, { det: 'full' });
  if (d.go) return route(d.go, d.arg);
  if (d.act) return ACT[d.act](d.arg);
  if (d.tab) { const c = current(); if (c && c.name === d.tab && isPhone()) return close(); if (d.tab === 'nations') S.filter.q = ''; endQuiz(); endStory(); map.pin(null); S.sel = null; S.overlap = null; if (S.compare) { S.compare = null; map.redraw(); } return open(d.tab, null, { root: true }); }
  if (d.mode) { if (quizOn()) { endQuiz(); close(); } setMode(d.mode); if (d.mode === 'time' && isPhone()) close(); if (d.mode === 'today') { map.setLayer('resus', true); map.setLayer('resca', true); } else if (d.mode === 'home') { map.setLayer('resus', false); map.setLayer('resca', false); } if (S.sel) map.showNation(nation(S.sel)); return; }
  if (d.tool) { if (d.tool === 'measure') return startMeasure(); if (d.tool === 'mapset') return current() && current().name === 'mapset' ? back() : route('mapset'); if (d.tool === 'random') return ACT.random(); if (d.tool === 'whole') return map.goHome(); return map.zoomBy(d.tool === 'in' ? 0.8 : -0.8); }
  if (d.filter) { setFilter(d.filter, d.v); route('nations'); frameFilter(); return; }
  if (d.only) { setFilter(d.only, d.v); frameFilter(); emit('changed'); if (isPhone()) setDetent('mini'); toast(t('nN', D.nations.filter((n) => n[d.only] === d.v).length)); return; }
  if (d.step) { const n = nation(S.sel); return terr((S.terr ?? n.main[n.main.length - 1]) + +d.step); }
  if (d.terr != null) return terr(+d.terr);
  if (d.jump) { const el = document.getElementById(d.jump), v = $('view'); if (el) { if (isPhone()) setDetent('full'); v.scrollTo({ top: el.getBoundingClientRect().top - v.getBoundingClientRect().top + v.scrollTop - 126, behavior: calm() ? 'instant' : 'smooth' }); } return; }
  if (d.photo) return photo(d.photo);
  if (d.lang) return setLang(d.lang);
  if (d.paper) {
    map.changePaper(d.paper);
    for (const choice of b.parentElement.children) choice.setAttribute('aria-pressed', choice === b);
    return;
  }
  if (d.measure) {
    if (d.measure === 'start') startMeasure();
    else if (d.measure === 'end') { focusMap(false); $('focus-map').focus(); }
    else map.measure(d.measure);
    return;
  }
  if (d.color) { S.colorBy = d.color; store.set('colorBy', d.color); map.redraw(); return rerender(); }
  if (d.st != null) return gotoStep(d.st);
  if (d.quiz) return startQuiz(d.quiz); if (d.ans) return answer(d.ans); if (d.day) return answerDay(d.day);
});
document.addEventListener('change', (e) => {
  const k = e.target.dataset && e.target.dataset.sw; if (!k) return; const v = e.target.checked;
  if (k === 'intro' || k === 'sound') store.set(k, v);
  else if (k === 'l:own') { S.ownNames = v; store.set('ownNames', v); map.redraw(); } else if (k === 'l:ancient') { S.ancient = v; emit('changed'); }
  else map.setLayer(k.slice(2), v);
});
$('searchbtn').addEventListener('click', () => { endStory(); S.filter.q = ''; open('nations', true, { root: true, det: 'full' }); });

// Čistá mapa je dočasná. Panel se při návratu otevře ve stejné poloze.
function focusButton() {
  const b = $('focus-map'), active = document.body.classList.contains('map-only');
  b.innerHTML = icon(active ? 'shrink' : 'expand');
  b.title = t(active ? 'leaveFocus' : 'focusMap'); b.setAttribute('aria-label', b.title);
}
function startMeasure() {
  if (!map.map?._nlReady || quizOn() || flying) return;
  if (!$('ruler')) $('atlas').insertAdjacentHTML('beforeend', '<div id="ruler" hidden></div>');
  if (current()) close();
  focusMap(true);
  document.body.classList.add('measuring');
  const bar = $('ruler');
  bar.innerHTML = `<div role="status"><small>${esc(t('rulerTitle'))}</small><b></b></div>
    <button type="button" data-measure="undo" aria-label="${esc(t('undoPoint'))}" title="${esc(t('undoPoint'))}">${icon('undo')}</button>
    <button type="button" data-measure="clear" aria-label="${esc(t('clearLine'))}" title="${esc(t('clearLine'))}">${icon('resetLine')}</button>
    <button type="button" data-measure="end" aria-label="${esc(t('endMeasure'))}" title="${esc(t('endMeasure'))}">${icon('close')}</button>`;
  bar.hidden = false;
  map.measure('start');
  bar.querySelector('[data-measure="end"]').focus({ preventScroll: true });
}
on('distance', (count, km) => {
  const box = $('ruler');
  if (box.hidden) return;
  const format = (v, unit) => v.toLocaleString(S.lang === 'cs' ? 'cs-CZ' : 'en-US', { maximumFractionDigits: v < 1 ? 3 : v < 100 ? 1 : 0 }) + ' ' + unit;
  box.querySelector('b').textContent = count < 2 ? t(count ? 'secondPoint' : 'firstPoint') :
    S.lang === 'cs' ? format(km, 'km') : format(km / 1.609344, 'mi') + ' · ' + format(km, 'km');
  for (const b of box.querySelectorAll('button:not([data-measure="end"])')) b.disabled = !count;
});

function focusMap(active) {
  if (!active && map.measuring()) {
    $('ruler').hidden = true; document.body.classList.remove('measuring');
    map.measure('end');
  }
  document.body.classList.toggle('map-only', active);
  focusButton(); layout();
}
if ($('focus-map')) $('focus-map').onclick = () => focusMap(!document.body.classList.contains('map-only'));
function restoreMap() { if (document.body.classList.contains('map-only')) focusMap(false); }
on('route', c => {
  restoreMap();
  if (c.name === 'stories') { endStory(); map.pin(null); }
});
on('closed', restoreMap);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.body.classList.contains('map-only')) {
    e.stopImmediatePropagation(); focusMap(false); $('focus-map').focus();
  }
  if (map.measuring() && e.key === 'Backspace') { e.preventDefault(); map.measure('undo'); return; }
  if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || e.target.matches('input,select,textarea') ||
    $('atlas').inert || $('zoom').open || quizOn() || flying) return;
  e.preventDefault(); restoreMap(); $('searchbtn').click();
});
$('setbtn').addEventListener('click', () => route('settings'));
$('attr').addEventListener('click', () => route('about'));

/* ---------- mapa → panel ---------- */
on('pick', (T, hits) => { const same = S.sel === T.n.id; S.compare = null; openNation(T.n.id, { det: isPhone() ? 'mini' : 'full', root: !current() || !['nations', 'region', 'family'].includes(current().name), overlap: [...new Set(hits.map((h) => h.n.id))] }); if (S.mode !== 'home' || same) { S.terr = T.i; rerender(); emit('changed'); } });
on('place', (p) => { if (S.sel && detent() !== 'closed') return close(); route('place', p.map((x) => +x.toFixed(3))); });
on('spot', (id) => route('spot', id)); on('town', (n, p) => route('place', [+p[0].toFixed(3), +p[1].toFixed(3), n]));
on('animal', (id) => route('animal', id, true));
on('camp', (id) => { location.hash = '#camera/' + id; });
on('event', (i) => route('event', i)); on('eventfocus', (e) => { map.fly(e.p, 4.4, { duration: 1100 }); map.pin(e.p); });
on('quizclick', clickMap);
on('reservation', (p, layer) => toast(`${layer === 'resus-f' ? p.name : p.n || p.name}. ${t(layer === 'resus-f' ? 'resUs' : p.t === 'c' ? 'claimCa' : 'resCa')}`, 5200));
on('closed', () => { endQuiz(); endStory(); map.pin(null); map.redraw(); });
on('year', () => map.layerOn('events') && map.drawEvents());

/* ---------- velký obrázek ---------- */
function photo(ref) {
  const [a, b] = ref.split(':'), z = $('zoom'), p = D.gallery[a][+b], src = 'data/gallery/' + p.f, c = credit(p), m = D.gallery[a].length, more = m > 1 ? [(+b + m - 1) % m, (+b + 1) % m] : null;
  const cap = `<b>${esc(L(p.t))}</b>${esc(c.who)}, ${c.licA}, <a href="${esc(p.s)}" target="_blank" rel="noopener">${esc(c.place)}</a>`;
  z.innerHTML = `<button type="button" class="zx" aria-label="${esc(t('close'))}">${icon('close')}</button><figure><img src="${esc(src)}?v=${V}" alt=""><figcaption>${cap}</figcaption></figure>${more ? `<button type="button" class="zn zp" data-zn="${more[0]}" aria-label="${esc(t('prevPic'))}">${icon('back')}</button><button type="button" class="zn" data-zn="${more[1]}" aria-label="${esc(t('nextPic'))}">${icon('back')}</button>` : ''}`;
  if (!z.open) z.showModal();
  z.onclick = (e) => { const n = e.target.closest('[data-zn]'); if (n) return photo(a + ':' + n.dataset.zn); if (!e.target.closest('a,img')) z.close(); };
  z.onkeydown = (e) => { if (more && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) photo(a + ':' + more[e.key === 'ArrowLeft' ? 0 : 1]); };
  let x0 = null; z.ontouchstart = (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; };
  z.ontouchend = (e) => { const d = x0 == null ? 0 : e.changedTouches[0].clientX - x0; x0 = null; if (more && Math.abs(d) > 50) photo(a + ':' + more[d > 0 ? 0 : 1]); };
}

/* ---------- jazyk ---------- */
async function setLang(l) { if (S.lang === l) return; S.lang = l; store.set('lang', l); await loadProfiles(); chrome(); map.redraw(); if (current()) rerender(); layout(); }

/* ---------- adresa: #cherokee, #story/trail, #region/plains, #compare/a/b ---------- */
let own = '';
on('route', (c) => { const h = c && c.name === 'nation' ? c.arg : c && ['story', 'region', 'family', 'compare', 'legal'].includes(c.name) ? c.name + '/' + c.arg : ''; own = '#' + h; history.replaceState(null, '', h ? own : location.pathname + location.search); });
on('closed', () => { own = '#'; history.replaceState(null, '', location.pathname + location.search); });
let visiting = false;
const campOf = (h) => (/^#camera\/([a-z]+)$/.exec(h) || [])[1];
async function visitCamp(id, previous) {
  if (visiting) return;
  visiting = true;
  const atlas = $('atlas'), prior = document.activeElement;
  window.nlMap?.stop();
  atlas.inert = true;
  try {
    const { visit } = await import('./camera.js?v=' + V);
    await visit(id);
  } catch { toast(t('loadFail'), 4000); }
  finally {
    atlas.inert = false;
    visiting = false;
    if (campOf(location.hash)) history.replaceState(null,'',previous);
    prior?.focus({preventScroll:true});
  }
}
function fromHash(from = location.hash) {
  if (campOf(from)) { visitCamp(campOf(from), location.pathname + location.search + (own || '')); return true; }
  const h = decodeURIComponent(from.slice(1)); if (!h) return false; const i = h.indexOf('/'), name = i < 0 ? 'nation' : h.slice(0, i), arg = i < 0 ? h : h.slice(i + 1); if (name === 'nation' ? nation(arg) : name === 'story' ? D.stories.some((s) => s.id === arg) : name === 'compare' ? arg.split('/').every((x) => nation(x)) : name === 'legal' ? DOCS.includes(arg) : (D[name === 'region' ? 'regions' : 'families'] || {})[arg]) { route(name, arg); return true; } return false; }
addEventListener('hashchange', () => { if (!visiting && location.hash !== own) fromHash(); });

/* ---------- aktualizace: version.json hlídá i aplikace na ploše a sama se přenačte ---------- */
let ss = null; try { ss = sessionStorage; } catch (e) { /* nic */ }
let updating = false;
function checkUpdate() {
  if (updating || !window.APP_V || document.hidden) return;
  fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d || !d.v || String(d.v) === String(window.APP_V) || updating) return; updating = true;
    const busy = document.body.classList.contains('at-intro'); if (!busy) { ss && ss.setItem('nl-update', '1'); toast(t('updating'), 3000); }
    setTimeout(() => location.reload(), busy ? 0 : 1600);
  }).catch(() => {});
}
document.addEventListener('visibilitychange', checkUpdate); addEventListener('pageshow', checkUpdate); setInterval(checkUpdate, 15000);

/* ---------- start ---------- */
(async () => {
  if (!$('atlas')) return;
  const resumed = ss && ss.getItem('nl-update'); if (resumed) ss.removeItem('nl-update');
  const start = location.hash, deep = start.length > 1, withIntro = !resumed && !deep && store.get('intro', true);
  if (campOf(start)) {
    skipIntro();
    await visitCamp(campOf(start), location.pathname + location.search);
  }
  if (withIntro) showIntro(() => layout()); else skipIntro();
  try { await loadData(); } catch (e) { $('intro-sub').textContent = t('loadFail'); toast(t('loadFail'), 60000); throw e; }
  chrome(); initPanel(); setMode('home');
  if (!isPhone()) open('explore', null, { root: true }); else setDetent('closed', false);
  layout(false); document.body.classList.add('ready');
  const extra = Promise.all([loadExtra(), loadShapes()]);
  await map.initMap(); map.goHome(true);
  extra.then(() => { map.redraw(); map.drawFauna(); map.drawCamps(); const c = current(); if (c && ['explore', 'journal', 'nation', 'quiz'].includes(c.name)) rerender(); });
  if (deep && !campOf(start)) fromHash(start);
  if (resumed) toast(t('updated'), 3000);
})();
