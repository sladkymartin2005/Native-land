/* Start aplikace, ovládací prvky nad mapou a automatická aktualizace. */
import { gone, S, D, L, $, t, esc, calm, on, emit, store, loadData, loadExtra, loadProfiles, nation, nName, toggleFav, favs, seen, isPhone, anyFilter, V, search, jot, distTo, inside } from 'nl/core';
import { nationPic, early } from 'nl/scene';
import { icon, eagleMark, PIGMENT } from 'nl/art';
import { ECO, ECOLOR } from 'nl/strings';
import * as map from 'nl/map';
import { initPanel, remeasure, open, close, back, rerender, current, setDetent, detent, layout, stack, addView } from 'nl/panel';
import { credit, dayNation, frameFilter, swRow, AWAY } from 'nl/views';
import { setMode, renderTime, setYear } from 'nl/time';
import { gotoStep, endStory } from 'nl/story';
import { startQuiz, answer, answerDay, clickMap, nextQ, endQuiz, quizOn } from 'nl/quiz';
import { DOCS, wipe } from 'nl/legal';
import { setMeans } from 'nl/names';
import { tripTap } from 'nl/trip';
import { drop, renew, saved } from 'nl/offline';
import { openNote } from 'nl/journal';
import { restart } from 'nl/quest';
import { fine } from 'nl/base';
import { sheet } from 'nl/sheet';
import { ahead } from 'nl/stock';
import { showIntro, skipIntro } from 'nl/intro';
import { loadShapes, warm } from 'nl/shapes';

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
  document.documentElement.lang = S.lang; document.title = t('docTitle'); $('map').setAttribute('aria-label', t('mapA'));
  $('tabs').innerHTML = `<span class="mark">${eagleMark()}</span>` + [['explore', 'tabExplore'], ['nations', 'tabNations'], ['stories', 'tabStories'], ['quiz', 'tabQuiz'], ['journal', 'tabJournal']].map(([k, l]) => `<button type="button" data-tab="${k}" aria-current="false">${icon(k)}<span>${esc(t(l))}</span></button>`).join('') + `<button type="button" class="tset" data-go="settings">${icon('settings')}<span>${esc(t('menu'))}</span></button>`;
  $('searchbtn').setAttribute('aria-label', t('searchPh'));
  $('searchbtn').innerHTML = `${icon('search')}<span>${esc(t('searchPh'))}</span><kbd aria-hidden="true">/</kbd>`;
  $('modes').innerHTML = [['home', 'modeHome', 'modeHomeTip'], ['today', 'modeToday', 'modeTodayTip'], ['time', 'modeTime', 'modeTime']].map(([k, l, tip]) => `<button type="button" data-mode="${k}" aria-pressed="${S.mode === k}" title="${esc(t(tip))}">${esc(t(l))}</button>`).join('');
  $('tools').innerHTML = (S.noFly ? '' : `<button type="button" data-tool="fly" title="${esc(t('flyMap'))}" aria-label="${esc(t('flyMap'))}">${eagleMark()}</button>`) + [['mapset', 'layers', 'mapH'], ['measure', 'ruler', 'measure'], ['here', 'locate', 'hereBtn'], ['whole', 'home', 'whole'], ['in', 'plus', 'zoomIn'], ['out', 'minus', 'zoomOut']].map(([a, i, l]) => `<button type="button" data-tool="${a}" title="${esc(t(l))}" aria-label="${esc(t(l))}">${icon(i)}</button>`).join('');
  $('setbtn').innerHTML = icon('settings'); $('setbtn').setAttribute('aria-label', t('settingsH'));
  $('attr').textContent = t('attr'); $('p-back').setAttribute('aria-label', t('back')); $('p-close').setAttribute('aria-label', t('close')); $('p-close').title = t('close'); $('p-back').title = t('back');
  $('intro-title').textContent = t('app');
  // Otevřená aplikace může po aktualizaci ještě používat starší HTML.
  if ($('intro-subtitle')) $('intro-subtitle').textContent = t('tagline');
  $('intro-go').disabled = false;
  $('intro-go').innerHTML = esc(t('enter')) + icon('arrow');
  $('intro-skip').innerHTML = esc(t('skip')) + icon('next');
  focusButton();
  peek(); remeasure(); if (S.mode === 'time') renderTime();
}
function peek() {
  const n = dayNation(), p = PIGMENT[n.region];
  $('peek').innerHTML = `<button type="button" class="pk" data-go="nation" data-arg="${n.id}" style="--pig:${p.c};--pig-deep:${p.deep}">${nationPic(n)}<span><small>${esc(t(seen().length ? 'today' : 'firstTap'))}</small><b>${esc(nName(n))}</b></span>${icon('next')}</button>`;           // kdo ještě žádný národ neotevřel, dozví se, že se dá klepnout do mapy
}
on('closed', peek);
let toastT = 0;
export function toast(m, ms = 4200) { const el = $('toast'); el.textContent = m; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, ms); }
on('toast', toast);

/* ---------- nastavení mapy (v panelu, aby byla mapa vidět) ---------- */
addView('gone', gone);
addView('mapset', () => ({ title: t('mapH'), html: `<div class="body top">
  <h2 class="big">${esc(t('mapH'))}</h2>
  <div class="papers" role="group" aria-label="${esc(t('baseMap'))}">${map.papers.map(id =>
    `<button type="button" data-paper="${id}" aria-pressed="${map.paper === id}">
      <span class="sample" aria-hidden="true">${icon('check')}</span>${esc(t(id))}</button>`).join('')}</div>
  <button type="button" class="measure-start" data-measure="start">${icon('ruler')}${esc(t('measure'))}${icon('next')}</button>
  <div class="map-options">${swRow('l:d3', t('l3d'), map.layerOn('d3'))}${swRow('l:large', t('labelSize'), map.layerOn('large'))}</div>
  <section class="sec"><h3>${esc(t('colorH'))}</h3><div class="seg wide">${[['region', 'cRegion'], ['family', 'cFamily'], ['eco', 'cEco']].map(([k, l]) => `<button type="button" data-color="${k}" aria-pressed="${S.colorBy === k}">${esc(t(l))}</button>`).join('')}</div>
  <div class="lg">${S.colorBy === 'region' ? Object.values(D.regions).map((r) => `<span><i style="background:${map.mute(PIGMENT[r.id].c)}"></i>${esc(L(r.name))}</span>`).join('') : S.colorBy === 'family' ? Object.values(D.families).map((f) => `<span><i style="background:${map.mute(f.color)}"></i>${esc(L(f.name))}</span>`).join('') : ECO.map((e) => `<span><i style="background:${map.mute(ECOLOR[e])}"></i>${esc(t('eco_' + e))}</span>`).join('')}</div></section>
  <section class="sec"><h3>${esc(t('showH'))}</h3>${[['names', 'lNames'], ['own', 'lOwn'], ['events', 'lEvents'], ['ancient', 'lAncient'], ['camps', 'lCamps'], ['places', 'lPlaces'], ['means', 'lMeans'], ['cities', 'lCities'], ['fauna', 'lFauna'], ['borders', 'lBorders'], ['resus', 'lRes'], ['geo', 'lGeo'], ['relief', 'lRelief']].map(([k, l]) => swRow('l:' + k, t(l), k === 'own' ? S.ownNames : k === 'ancient' ? S.ancient : map.layerOn(k))).join('')}</section></div>` }));

/* ---------- klepnutí ---------- */
function openNation(id, o = {}) {
  const n = nation(id); if (!n) return; S.terr = null; S.overlap = o.overlap || null;
  open('nation', id, { det: o.det || (isPhone() ? 'half' : 'full'), root: o.root }); map.showNation(n);
}
/* vrstva zapůjčená jedné obrazovce: s ní přijde a s ní zase odejde */
const LEND = { events: ['event'], places: ['spot', 'places'] }, lent = new Set();
function lend(k) { if (!map.layerOn(k)) { lent.add(k); map.setLayer(k, true, true); } }
function giveBack(name) { for (const k of [...lent]) if (!LEND[k].includes(name)) { lent.delete(k); map.setLayer(k, false, true); } }
on('route', (c) => giveBack(c && c.name)); on('closed', () => giveBack(null));
function route(name, arg, fromMap) {
  if (quizOn() && name !== 'play') endQuiz();
  if (name !== 'story') endStory();
  if (name !== 'place') map.pin(null);
  if (name !== 'nation') { S.sel = null; S.terr = null; S.overlap = null; }
  const wasCmp = S.compare; S.compare = null; if (wasCmp) map.redraw();
  if (name === 'nation') return openNation(arg);
  if (name === 'place') {
    if (typeof arg === 'string' && arg.includes(',')) { const [x, y, ...n] = arg.split(','); arg = [+x, +y, n.join(',')]; }
    if (arg[2] === '@' && !D.terr.some((T) => T.n.main.includes(T.i) && distTo(arg, T) < AWAY)) { open('place', arg); map.goHome(); return; }          // mimo Severní Ameriku: mapa zůstane u domovin
    const p = Array.isArray(arg) ? arg.slice(0, 2) : D.cities[+arg].p, z = map.map ? map.map.getZoom() : 4; open('place', arg); map.pin(p); map.fly(p, Array.isArray(arg) && arg[2] ? Math.max(5, Math.min(9, z)) : Math.max(4, Math.min(5.4, z))); return;
  }
  if (name === 'spot') { const x = D.places.find((q) => q.id === arg); if (!x) return; lend('places'); open('spot', arg, { replace: current() && current().name === 'spot' }); map.pin(x.p); map.fly(x.p, Math.max(5.6, Math.min(8, map.map ? map.map.getZoom() : 5.6))); return; }
  if (name === 'name') { const x = D.means.find((q) => q.id === arg); if (!x) return; open('name', arg, { replace: current() && current().name === 'name' }); map.pin(x.p, -15); /* špička nad jménem, ne přes něj */ if (!fromMap) map.fly(x.p, Math.max(x.z + .3, Math.min(7, map.map ? map.map.getZoom() : 5))); return; }
  if (name === 'animal') { const f = D.fauna.find((q) => q.id === arg); if (!f) return; open('animal', arg, { replace: current() && current().name === 'animal' }); if (!fromMap) map.fly(f.p[0], 4); return; }
  if (name === 'event') { const e = D.events[+arg]; lend('events'); open('event', arg, { replace: true, det: isPhone() ? 'mini' : 'full' }); map.fly(e.p, isPhone() ? 3.7 : 4.2); map.pin(e.p); return; }
  if (name === 'region') { open('region', arg); const T = D.terr.filter((x) => x.n.region === arg && x.n.main.includes(x.i) && x.n.era !== 'ancient'); map.fit(T.map((x) => x.box), { maxZoom: 5 }); return; }
  if (name === 'family') { open('family', arg); const T = D.terr.filter((x) => x.n.family === arg && x.n.main.includes(x.i) && x.n.era !== 'ancient'); map.fit(T.map((x) => x.box), { maxZoom: 5 }); return; }
  if (name === 'quest') { const q = D.quests.find((x) => x.id === arg); open('quest', arg); if (q && !fromFlight) map.fly(q.from, 5); return; }
  if (name === 'compare') { open('compare', arg); return; }
  if (name === 'legal' || name === 'about') { open(name, arg, { det: 'full' }); return; }
  open(name, arg);
}
const ACT = {
  fav(id) { const onN = toggleFav(id); rerender(); return onN; },
  async share() { const url = location.href.split('?')[0], n = nation(S.sel); try { if (navigator.share && matchMedia('(hover: none)').matches) await navigator.share({ title: n ? nName(n) + ' · ' + t('app') : t('app'), url }); else { await navigator.clipboard.writeText(url); toast(t('copied')); } } catch (e) { /* zrušeno */ } },
  showmap() { frameFilter(); if (isPhone()) setDetent('closed'); }, clear() { for (const k of ['region', 'family', 'eco', 'house', 'era']) S.filter[k] = null; rerender(); emit('changed'); map.goHome(); },
  /* kdo žil tam, kde člověk právě stojí: polohu zjistí telefon jen na klepnutí, zaokrouhlí se asi na kilometr a nikam se neposílá ani neukládá */
  here() {
    if (!navigator.geolocation) return toast(t('hereNo')); toast(t('hereWait'), 13000);
    navigator.geolocation.getCurrentPosition(({ coords: c }) => { $('toast').hidden = true; route('place', [+c.longitude.toFixed(2), +c.latitude.toFixed(2), '@']); }, (e) => toast(t(e.code === 1 ? 'hereDenied' : 'hereNo'), 7000), { timeout: 12000, maximumAge: 6e5 });
  },
  fly() { takeOff('', location.pathname + location.search); }, quest(id) { takeOff('', location.pathname + location.search + '#quest/' + id, id); }, request(id) { restart(id); rerender(); },
  jot: openNote, print() { window.print(); },
  means() { setMeans(true); }, unmean() { setMeans(false); }, nextq: nextQ, intro() { close(); showIntro(() => layout()); },
  reset() { if (confirm(t('resetQ'))) { for (const k of ['seen', 'favs', 'read', 'spots', 'log']) store.set(k, []); store.set('notes', {}); store.set('quests', {}); store.set('best', null); store.set('daily', null); rerender(); } },
  /* smaže všechno, co aplikace v tomto prohlížeči uložila, a otevře ji znovu jako poprvé */
  wipe() { if (!confirm(t('wipeQ'))) return; drop(); const ok = wipe(); toast(t(ok ? 'wiped' : 'wipeFail'), 4000); if (ok) setTimeout(() => { wipe(); location.replace(location.pathname); }, 1500); },
};
function setFilter(k, v) { for (const x of ['region', 'family', 'eco', 'house', 'era']) S.filter[x] = null; S.filter.q = ''; S.filter[k] = v; }
function terr(i) {
  const n = nation(S.sel); if (!n) return; const k = n.terr.length; S.terr = ((i % k) + k) % k;
  if (S.mode === 'time') { const T = n.terr[S.terr]; if (!((T.from ?? 0) <= S.year && S.year < (T.to ?? 3000))) setYear(Math.round((Math.max(1000, T.from ?? 1000) + Math.min(2025, T.to ?? 2025)) / 2)); }
  rerender(); if (isPhone()) setDetent('mini'); map.showNation(n, S.terr); emit('changed');
}
document.addEventListener('pointerdown', (e) => { const b = e.target.closest && e.target.closest('[data-go]'); if (b) early(b.dataset.go, b.dataset.arg); }, { passive: true });
document.addEventListener('click', (e) => {
  const b = e.target.closest('button,a,.disc [data-go]'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.go) return route(d.go, d.arg);
  if (d.act) return ACT[d.act](d.arg);
  if (d.tab) { const c = current(); if (c && c.name === d.tab && isPhone()) return close(); if (d.tab === 'nations') S.filter.q = ''; endQuiz(); endStory(); map.pin(null); S.sel = null; S.overlap = null; if (S.compare) { S.compare = null; map.redraw(); } return open(d.tab, null, { root: true }); }
  if (d.mode) { if (quizOn()) { endQuiz(); close(); } setMode(d.mode); if (d.mode === 'time' && isPhone()) close(); if (d.mode === 'today') { map.setLayer('resus', true); map.setLayer('resca', true); } else if (d.mode === 'home') { map.setLayer('resus', false); map.setLayer('resca', false); } if (S.sel) map.showNation(nation(S.sel)); return; }
  if (d.tool) { if (d.tool === 'measure') return startMeasure(); if (d.tool === 'here') return ACT.here(); if (d.tool === 'fly') return ACT.fly(); if (d.tool === 'mapset') return current() && current().name === 'mapset' ? back() : route('mapset'); if (d.tool === 'whole') return map.goHome(); return map.zoomBy(d.tool === 'in' ? 0.8 : -0.8); }
  if (d.filter) { setFilter(d.filter, d.v); route('nations'); frameFilter(); return; }
  if (d.only) { setFilter(d.only, d.v); frameFilter(); emit('changed'); if (isPhone()) setDetent('mini'); toast(t('nN', D.nations.filter((n) => n[d.only] === d.v).length)); return; }
  if (d.step) { const n = nation(S.sel); return terr((S.terr ?? n.main[n.main.length - 1]) + +d.step); }
  if (d.terr != null) return terr(+d.terr);
  if (d.jump) { const el = document.getElementById(d.jump), v = $('view'); if (el) { if (isPhone()) setDetent('full'); let y = v.contains(el.offsetParent) ? 0 : -v.offsetTop; for (let e = el; e && e !== v && (e === el || v.contains(e)); e = e.offsetParent) y += e.offsetTop; v.scrollTo({ top: y - 126, behavior: calm() ? 'instant' : 'smooth' }); } return; }
  if (d.photo) return photo(d.photo);
  if (d.lang) return setLang(d.lang);
  if (d.size) { store.set('size', +d.size); textSize(); for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b); return; }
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
  if (d.trip) return tripTap(d.trip);
  if (d.quiz) return startQuiz(d.quiz); if (d.ans) return answer(d.ans); if (d.day) return answerDay(d.day);
});
document.addEventListener('change', (e) => {
  const k = e.target.dataset && e.target.dataset.sw; if (!k) return; const v = e.target.checked;
  if (k === 'intro' || k === 'sound') store.set(k, v);
  else if (k === 'l:own') { S.ownNames = v; store.set('ownNames', v); map.redraw(); } else if (k === 'l:ancient') { S.ancient = v; emit('changed'); }
  else { lent.delete(k.slice(2)); map.setLayer(k.slice(2), v); if (k === 'l:resus') map.setLayer('resca', v); }                  // rezervace v USA a v Kanadě mají jeden přepínač
});
$('searchbtn').addEventListener('click', () => { endStory(); S.filter.q = ''; open('nations', true, { root: true, det: 'full' }); });

// Čistá mapa je dočasná. Panel se při návratu otevře ve stejné poloze.
function focusButton() {
  const b = $('focus-map'), active = document.body.classList.contains('map-only');
  b.innerHTML = icon(active ? 'shrink' : 'expand');
  b.title = t(active ? 'leaveFocus' : 'focusMap'); b.setAttribute('aria-label', b.title);
}
function startMeasure() {
  if (!map.map?._nlReady || quizOn()) return;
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
    $('atlas').inert || $('zoom').open || quizOn()) return;
  e.preventDefault(); restoreMap(); $('searchbtn').click();
});
$('setbtn').addEventListener('click', () => route('settings'));
$('attr').addEventListener('click', () => route('about'));

/* ---------- mapa → panel ---------- */
on('pick', (T, hits) => { const same = S.sel === T.n.id; S.compare = null; openNation(T.n.id, { det: isPhone() ? 'mini' : 'full', root: !current() || !['nations', 'region', 'family'].includes(current().name), overlap: [...new Set(hits.map((h) => h.n.id))] }); if (S.mode !== 'home' || same) { S.terr = T.i; rerender(); emit('changed'); } });
on('place', (p) => { if (S.sel && detent() !== 'closed') return close(); route('place', p.map((x) => +x.toFixed(3))); });
on('spot', (id) => route('spot', id)); on('town', (n, p) => route('place', [+p[0].toFixed(3), +p[1].toFixed(3), n]));
on('animal', (id) => route('animal', id, true)); on('name', (id) => route('name', id, true));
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
async function setLang(l) { if (S.lang === l) return; S.lang = l; store.set('lang', l); await loadProfiles(); chrome(); emit('lang'); map.redraw(); if (current()) rerender(); layout(); }

/* ---------- adresa: #cherokee, #story/trail, #region/plains, #compare/a/b ---------- */
let own = '';
on('route', (c) => { const h = c && c.name === 'nation' ? c.arg : c && ['story', 'region', 'family', 'compare', 'legal', 'name', 'trip', 'quest'].includes(c.name) ? c.name + '/' + c.arg : ''; own = '#' + h; history.replaceState(null, '', h ? own : location.pathname + location.search); });
on('closed', () => { own = '#'; history.replaceState(null, '', location.pathname + location.search); });
let visiting = false;
/* příprava osady předem: v profilu se načte program, při doteku nebo najetí myší i první podklady */
const ready = (id, n) => { if (visiting || !('WebGL2RenderingContext' in window)) return; if (id) ahead(id, 5); import('./camera.js?v=' + V).then((m) => m.warm()).then(() => id && ahead(id, n)).catch(() => {}); };
on('route', (c) => { if (c?.name === 'nation' && D.camps?.[c.arg]) setTimeout(ready, 900); }); on('nearcamps', () => ready());
for (const g of ['pointerdown', 'pointerover']) document.addEventListener(g, (e) => { const a = e.target.closest?.('a[href^="#camera/"]'); if (a) ready(campOf(a.hash), 9); }, { passive: true });
const campOf = (h) => { const id = (/^#camera\/([a-z]+)(\/inside)?$/.exec(h) || [])[1]; return !D.byId.size || nation(id) ? id : undefined; };
/* příchod do osady: mapa se k ní snese, zatímco se přes ni zavře mlha; po odchodu se vrátí, kde byla */
function arrive(id) {
  const m = window.nlMap, c = D.camps?.[id]; m?.stop(); if (!c || !m?.isStyleLoaded() || calm()) return () => {};
  const v = { center: m.getCenter(), zoom: m.getZoom(), bearing: m.getBearing(), pitch: m.getPitch() };
  m.flyTo({ center: c.p, zoom: Math.max(v.zoom, Math.min(6, v.zoom + 2.4)), duration: 1500, essential: true });
  return () => { m.stop(); m.jumpTo({ ...v, center: c.p, zoom: Math.min(6, v.zoom + .7) }); m.easeTo({ ...v, duration: 1100, essential: true }); };
}
async function visitCamp(id, previous, indoors) {
  if (visiting) return;
  visiting = true;
  const atlas = $('atlas'), prior = document.activeElement;
  const back = arrive(id), view = import('./camera.js?v=' + V); ahead(id, 5); view.then((m) => m.warm()).catch(() => {}).then(() => ahead(id));          // napřed okno a program, velké obrázky až za nimi
  atlas.inert = true;
  try {
    const { visit } = await view;
    jot('c', id); await visit(id, indoors);
  } catch { toast(t('loadFail'), 4000); }
  finally {
    atlas.inert = false;
    visiting = false; back();
    const next = campOf(location.hash);
    if (next && next !== id) visitCamp(next, previous, location.hash.endsWith('/inside'));                                    // během návštěvy přišla adresa jiné osady nebo jiné stránky
    else if (next) history.replaceState(null,'',previous);
    else if (location.hash && location.hash !== own) fromHash();
    prior?.focus({preventScroll:true});
  }
}
/* let orla: začíná nad středem mapy nebo nad vybraným národem (#fly/navajo, #fly/-112.1,36.1) a po něm zůstane mapa tam, kde orel skončil */
const flyTo = (h) => (/^#fly(?:\/([a-z]+|-?[\d.]+,-?[\d.]+))?$/.exec(h) || [])[1] ?? (h === '#fly' ? '' : null);
let extra = null, fromFlight = false; S.noFly = !fine || typeof WebGL2RenderingContext !== 'function';
const START = [-111.05, 43.42, .32];                                       // u západního úpatí Tetonů, čelem k nim
function above() { const c = window.nlMap?.getCenter(), p = c && [c.lng, c.lat]; return p && window.nlMap.getZoom() > 4.2 && D.terr.some((T) => T.n.main.includes(T.i) && inside(p, T)) ? p : START; }
async function takeOff(where, previous, quest) {
  if (visiting) return; if (S.noFly) return toast(t('flyNo'), 6000); visiting = true; await extra; const atlas = $('atlas'), prior = document.activeElement; atlas.inert = true; let r = null;
  const at = nation(where) ? D.camps[where]?.p : where?.includes(',') ? where.split(',').map(Number) : null;
  try { const { soar } = await import('./fly.js?v=' + V); r = await soar(at || above(), quest); } catch (e) { console.warn(e); toast(t(navigator.onLine ? 'loadFail' : 'flyNet'), 5000); }
  atlas.inert = false; visiting = false; if (r) window.nlMap?.jumpTo({ center: r.at, zoom: Math.max(5.6, Math.min(8, window.nlMap.getZoom())) });
  if (r?.camp) { history.replaceState(null, '', previous); location.hash = '#camera/' + r.camp; } else if (location.hash.startsWith('#fly')) history.replaceState(null, '', previous); else if (location.hash && location.hash !== own) fromHash();
  if (r?.quest && !r.camp) { fromFlight = true; route('quest', r.quest); fromFlight = false; }
  prior?.focus({ preventScroll: true });
}
function fromHash(from = location.hash) {
  if (flyTo(from) !== null && D.byId.size) { takeOff(flyTo(from), location.pathname + location.search + (own === '#' ? '' : own || '')); return true; }
  if (!D.byId.size && !campOf(from)) return false;
  if (campOf(from)) { visitCamp(campOf(from), location.pathname + location.search + (own || ''), from.endsWith('/inside')); return true; }
  let h = from.slice(1); if (!h) return false; try { h = decodeURIComponent(h); } catch (e) { /* poškozená adresa → „Tady nic není“ */ }
  const has = (o) => o && Object.hasOwn(o, arg), i = h.indexOf('/'), name = i < 0 ? 'nation' : h.slice(0, i), arg = i < 0 ? h : h.slice(i + 1); if (name === 'nation' ? nation(arg) : name === 'story' ? D.stories.some((s) => s.id === arg) : name === 'compare' ? /^[^/]+(\/[^/]+)?$/.test(arg) && arg.split('/').every(nation) : name === 'legal' ? DOCS.includes(arg) : name === 'name' ? D.means.some((x) => x.id === arg) : name === 'quest' ? D.quests.some((x) => x.id === arg) : name === 'trip' ? /^([A-Z]{2}-[A-Z]{2,3}|[a-z]+)$/.test(arg) : has({ region: D.regions, family: D.families }[name])) { route(name, arg); return true; } open('gone', null, { root: true }); return true; }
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

/* velikost písma v panelu */
const textSize = () => { document.documentElement.dataset.size = store.get('size', 0) || 0; }; textSize();
/* tisk: list pro výuku nebo text otevřené obrazovky se sestaví těsně před tiskem */
addEventListener('beforeprint', sheet);

/* ---------- start ---------- */
(async () => {
  if (!$('atlas')) return;
  const resumed = ss && ss.getItem('nl-update'); if (resumed) ss.removeItem('nl-update');
  const start = location.hash, deep = start.length > 1, withIntro = !resumed && !deep && store.get('intro', true);
  if (campOf(start)) {
    skipIntro();
    await visitCamp(campOf(start), location.pathname + location.search, start.endsWith('/inside'));
  }
  if (withIntro) showIntro(() => layout()); else skipIntro();
  try { await loadData(); } catch (e) {                                      // bez dat není co ukázat: krátká zpráva a tlačítko, které to zkusí znovu
    document.body.classList.add('no-data'); const box = $('load-fail'); box.querySelector('p').textContent = t('loadFail'); const b = box.querySelector('button'); b.textContent = t('retry'); b.onclick = () => location.reload(); box.hidden = false; throw e;
  }
  chrome(); initPanel(); setMode('home');
  if (!isPhone()) open('explore', null, { root: true }); else setDetent('closed', false);
  layout(false); document.body.classList.add('ready');
  extra = Promise.all([loadExtra(), loadShapes()]);
  await map.initMap(); map.goHome(true);
  extra.then(() => { map.redraw(); map.drawFauna(); map.drawCamps(); const c = current(); if (c && ['explore', 'journal', 'nation', 'quiz'].includes(c.name)) rerender(); warm(); });
  const at = campOf(start) ? location.hash : start; if (/^#(quest|name|fly)/.test(at)) await extra; if (deep && at.length > 1 && !campOf(at)) fromHash(at);                    // během první osady mohla přijít adresa jiné stránky
  if (resumed) toast(t('updated'), 3000);
  saved(); setTimeout(renew, 6000);                                                      // stažená aplikace se na pozadí vymění za novou verzi
})();
