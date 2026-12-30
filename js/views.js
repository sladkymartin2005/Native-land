/* Obrazovky v panelu: objevování, národy, profil, oblast, jazyková rodina, místo, porovnání, deník, nastavení. */
import { S, D, L, t, esc, gone, lost, far, wide, num, nation, profile, nName, search, similar, matches, anyFilter, byName, people, norm, span, period, periodText, popNow, inside, distTo, dist, favs, seen, toggleFav, markSeen, store, V, YEAR_MAX, headPic, isPhone, emit, today, streak, jot } from 'nl/core';
import { HOUSES, PIGNAME, ECO, ECOLOR } from 'nl/strings';
import { houseIcon, icon, PIGMENT, eagleMark } from 'nl/art';
import { addView, open, setDetent, detent, rerender, current } from 'nl/panel';
import * as map from 'nl/map';
import { placeIcon, beast } from 'nl/ink';
import { nameRow, nameSaid, nameSample, meaningOf, meanings } from 'nl/names';
import { legalLine, legalList } from 'nl/legal';
import { landPic, bandPic, nationPic, storyPic } from 'nl/scene';
import { homeland, nearState, scalePair, twoLands, routeMark, loadShapes } from 'nl/shapes';
import { noteBox } from 'nl/journal';

const go = (name, arg) => `data-go="${name}"${arg != null ? ` data-arg="${esc(arg)}"` : ''}`;
const btn = (cls, attrs, ic, label) => `<button type="button" class="${cls}" ${attrs}>${ic ? icon(ic) : ''}${label ? `<span>${esc(label)}</span>` : ''}</button>`;
const pigStyle = (r) => { const p = PIGMENT[r]; return `--pig:${p.c};--pig-deep:${p.deep};--pig-soft:${p.soft}`; };
const cap1 = (s) => s[0].toUpperCase() + s.slice(1);
const ext = (url, label) => `<a class="ext" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}${icon('link')}</a>`;

/* ---------- společné kousky ---------- */
const tile = (n) => `<span class="tile">${houseIcon(n.house)}</span>`;
export function row(n, o = {}) {
  const [a, b] = period(n), yrs = a != null || b != null ? periodText(n) : '';                  // roky jen u národů, které přibyly nebo zmizely
  return `<button type="button" class="row" ${go('nation', n.id)} style="${pigStyle(n.region)}">${tile(n)}
    <span class="nm"><b>${esc(nName(n))}</b><small>${esc(o.sub || [ownSub(n), yrs].filter(Boolean).join(', ') || L(D.regions[n.region].name))}</small></span>
    ${favs().includes(n.id) ? icon('heart', 'fav on') : ''}${homeland(n)}</button>`;
}
/* vlastní jméno pod názvem; když už v názvu je („Iroquois / Haudenosaunee“), neopakuje se */
const ownSub = (n) => (n.own && !norm(nName(n)).includes(norm(n.own)) ? n.own : '');
const list = (ns) => `<div class="rows" style="--n:${ns.length}">${ns.map((n) => row(n)).join('')}</div>`;
export const card = (n, cls = '') => `<button type="button" class="ncard ${cls}" ${go('nation', n.id)} style="${pigStyle(n.region)}">${nationPic(n)}<b>${esc(nName(n))}</b><small>${esc(L(D.regions[n.region].name))}</small></button>`;

/* ---------- národ dne ---------- */
export const living = () => D.nations.filter((n) => n.era === 'living');
export function dayNation() { const l = living(), d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5); return l[(d * 7) % l.length]; }
/* tři výpravy: nejdřív ty, které ještě nejsou dokončené, každý den jiné pořadí */
const dayStories = () => { const r = store.get('read', []), l = D.stories, k = today() % l.length, a = [...l.slice(k), ...l.slice(0, k)]; return [...a.filter((s) => !r.includes(s.id)), ...a.filter((s) => r.includes(s.id))].slice(0, 3); };

/* ---------- objevuj ---------- */
addView('explore', () => {
  const n = dayNation(), count = (k, v) => D.nations.filter((x) => (k === 'eco' ? x.eco.includes(v) : x[k] === v)).length;
  const fams = Object.keys(D.families).filter((f) => count('family', f)).sort((a, b) => count('family', b) - count('family', a)), max = count('family', fams[0]);
  const houses = [...new Set(D.nations.map((x) => x.house))].sort((a, b) => count('house', b) - count('house', a));
  return {
    title: t('tabExplore'), tab: 'explore', hero: true,
    html: `<header class="xh discover"><div class="vista">${headPic()}<h2 class="big">${t('app')}</h2>${headPic('-front')}</div>
      </header>
      <div class="pad">
        <article class="day" style="${pigStyle(n.region)}">
          <button type="button" class="day-main" ${go('nation', n.id)}>
            ${nationPic(n, true)}
            <span class="day-t"><span><small>${esc(t('today'))}</small><b>${esc(nName(n))}</b><small>${esc(ownSub(n) || L(D.regions[n.region].name))}</small></span>${icon('arrow')}</span>
          </button>
        </article>
        <button type="button" class="xask" ${go('daily')}>${icon('quiz')}<span><b>${esc(t('dayQ'))}</b><small>${esc((store.get('daily', null) || {}).d === today() ? t('dayDone') : t('dayAsk'))}${streak() > 1 ? `, ${esc(t('runN', streak()))}` : ''}</small></span>${icon('next')}</button>
      </div>
      ${S.noFly ? '' : `<section class="blk pad"><h3>${esc(t('flyH'))}</h3><button type="button" class="flyc" data-act="fly"><img class="scene" src="media/fly/let.webp?v=${V}" width="1200" height="750" alt="" decoding="async"><span class="flyt"><span class="flyo">${eagleMark()}${esc(t('flyGo'))}</span><small>${esc(t('flyP'))}</small></span></button></section>`}
      ${D.stories.length ? `<section class="blk"><div class="pad"><h3>${esc(t('storyH'))}</h3></div><div class="hs tales">${dayStories().map((s) => storyCard(s)).join('')}</div><div class="pad">${btn('btn line', go('stories'), null, t('allStories'))}</div></section>` : ''}
      <section class="blk"><div class="pad"><h3>${esc(t('landsH'))}</h3><p class="note">${esc(t('landsP'))}</p></div>
        <div class="hs lands">${Object.keys(D.regions).map((r) => `<button type="button" class="land" ${go('region', r)} style="${pigStyle(r)}">${landPic(r)}<b>${esc(L(D.regions[r].name))}</b><small>${esc(t('nN', count('region', r)))}</small></button>`).join('')}</div></section>
      ${D.places.length ? `<section class="blk pad"><h3>${esc(t('placesH'))}</h3><p class="note">${esc(t('placesP'))}</p><div class="pkinds">${PLK.map((k) => `<button type="button" ${go('places', k)}>${placeIcon(k)}<b>${esc(t('ps_' + k))}</b><small>${D.places.filter((x) => x.k === k).length}</small></button>`).join('')}</div></section>` : ''}
      ${D.means.length ? `<section class="blk pad"><h3>${esc(t('nmH'))}</h3><div class="rows">${nameSample().map((x) => nameRow(x)).join('')}</div>${btn('btn line', go('names'), null, t('nmAll', D.means.length))}</section>` : ''}
      ${D.places.length ? `<section class="blk pad"><h3>${esc(t('tpH'))}</h3><p class="note">${esc(t('tpP'))}</p>${btn('btn line', go('trips'), null, t('tpBtn'))}</section>` : ''}
      <section class="blk pad"><h3>${esc(t('whoH'))}</h3><p class="note">${esc(t('whoP'))}</p>${btn('btn line here', 'data-act="here"', 'locate', t('hereBtn'))}<div class="chips cut" data-cut="12">${D.cities.map((c, i) => `<button type="button" class="chip" ${go('place', i)}>${esc(L(c))}</button>`).join('')}</div></section>
      <section class="blk pad"><h3>${esc(t('housesH'))}</h3><div class="houses">${houses.map((h) => `<button type="button" data-filter="house" data-v="${h}">${houseIcon(h)}<b>${esc(L(HOUSES[h]))}</b><small>${esc(t('nN', count('house', h)))}</small></button>`).join('')}</div></section>
      <section class="blk pad"><h3>${esc(t('ecoH'))}</h3><div class="ecos">${ECO.map((e) => `<button type="button" data-filter="eco" data-v="${e}" style="--k:${ECOLOR[e]}">${icon(e)}<b>${esc(t('eco_' + e))}</b><small>${count('eco', e)}</small></button>`).join('')}</div></section>
      <section class="blk pad"><h3>${esc(t('langsH'))}</h3><div class="fams">${fams.map((f) => `<button type="button" ${go('family', f)}><span style="width:${Math.max(6, (count('family', f) / max) * 100)}%;background:${esc(D.families[f].color)}"></span><b>${esc(L(D.families[f].name))}</b><small>${count('family', f)}</small></button>`).join('')}</div></section>
      ${legalLine()}`,
    after: cut,
  };
});
export function cut(root) { root.querySelectorAll('.cut').forEach((el) => { const n = +el.dataset.cut, k = [...el.children]; if (k.length <= n + 1) return; k.slice(n).forEach((c) => { c.hidden = true; }); const b = document.createElement('button'); b.type = 'button'; b.className = 'chip more'; b.textContent = `${t('more')} (${k.length - n})`; b.onclick = () => { k.forEach((c) => { c.hidden = false; }); b.remove(); }; el.append(b); }); }

/* ---------- seznam národů, hledání a filtry ---------- */
const sel = (k, opts, label) => { const v = S.filter[k]; return `<label class="sel${v ? ' on' : ''}"><span>${esc(label)}</span><b>${esc(v ? (opts.find((o) => o[0] === v) || [])[1] : t('any'))}</b>${icon('down')}<select data-sel="${k}" aria-label="${esc(label)}"><option value="">${esc(t('any'))}</option>${opts.map(([id, n]) => `<option value="${id}"${v === id ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`; };
/* jiná běžná slova pro totéž, aby je hledání našlo */
const ALSO = { tipi: 'teepee tepee', snowhouse: 'igloo iglu', wigwam: 'wetu', bison: 'buffalo' };
function nationResults() {
  const q = S.filter.q.trim(), ns = search(q); let h = '';
  if (q) {
    const k = norm(q), cs = D.cities.map((c, i) => ({ c, i })).filter(({ c }) => norm(c.cs).includes(k) || norm(c.en).includes(k)).slice(0, 5);
    const ps = people().filter(({ p }) => norm(p[0]).includes(k)).slice(0, 5), pls = D.places.filter((x) => norm(L(x.n)).includes(k)).slice(0, 6);
    const known = new Set(D.cities.flatMap((c) => [c.cs, c.en])), towns = (k, st) => map.townList().filter((x) => (st ? x[5] === st : !known.has(x[0])) && norm(x[0]).includes(k)).sort((a, b) => norm(b[0]).startsWith(k) - norm(a[0]).startsWith(k) || b[4] - a[4]).slice(0, 8 - cs.length);
    let ts = k.length < 2 ? [] : towns(k); if (!ts.length && k.length > 3) { const p = map.splitState(k); if (p) ts = towns(...p); }
    const st = map.stateCode(k); if (st) ts = [...ts, ...map.townList().filter((x) => x[5] === st && !ts.includes(x)).sort((a, b) => b[4] - a[4])].slice(0, 8);          // jméno státu nabídne jeho největší města
    const has = (a, more = '') => k.length > 2 && [...a, ...more.split(' ')].some((x) => x && norm(x).includes(k));
    if (ns.length) h += `<h4 class="gh">${esc(t('nationsS'))}<i>${ns.length}</i></h4>${list(ns)}`;
    const sts = D.stories.filter((s) => has(s.title)), hs = Object.keys(HOUSES).filter((x) => has(HOUSES[x], ALSO[x]) && D.nations.some((n) => n.house === x)).slice(0, 4), an = D.fauna.filter((f) => has(f.n, ALSO[f.id]));
    if (sts.length) h += `<h4 class="gh">${esc(t('tabStories'))}</h4><div class="rows">${sts.map((s) => `<button type="button" class="row" ${go('story', s.id)} style="${pigStyle(s.region)}"><span class="tile plain">${icon('stories')}</span><span class="nm"><b>${esc(L(s.title))}</b><small>${esc(L(s.years))}</small></span></button>`).join('')}</div>`;
    if (hs.length) h += `<h4 class="gh">${esc(t('fHouse'))}</h4><div class="rows">${hs.map((x) => `<button type="button" class="row" data-filter="house" data-v="${x}"><span class="tile plain">${houseIcon(x)}</span><span class="nm"><b>${esc(L(HOUSES[x]))}</b><small>${esc(t('nN', D.nations.filter((n) => n.house === x).length))}</small></span></button>`).join('')}</div>`;
    if (pls.length) h += `<h4 class="gh">${esc(t('placesH'))}</h4><div class="rows">${pls.map((x) => spotRow(x)).join('')}</div>`;
    const ms = k.length < 2 ? [] : meanings(k).slice(0, 5); if (ms.length) h += `<h4 class="gh">${esc(t('nmH'))}</h4><div class="rows">${ms.map((x) => nameRow(x)).join('')}</div>`;
    if (cs.length || ts.length) h += `<h4 class="gh">${esc(t('cities'))}</h4><div class="rows">${cs.map(({ c, i }) => `<button type="button" class="row" ${go('place', i)}><span class="tile plain">${icon('pin')}</span><span class="nm"><b>${esc(L(c))}</b><small>${esc(t('whoH'))}</small></span></button>`).join('')}${ts.map((x) => `<button type="button" class="row" ${go('place', `${x[1]},${x[2]},${x[0]}`)}><span class="tile plain">${icon('pin')}</span><span class="nm"><b>${esc(x[0])}</b><small>${esc(map.stateName(x[5]) || t('whoH'))}</small></span></button>`).join('')}</div>`;
    if (ps.length) h += `<h4 class="gh">${esc(t('persons'))}</h4><div class="rows">${ps.map(({ n, p }) => `<button type="button" class="row" ${go('nation', n.id)} style="${pigStyle(n.region)}"><span class="tile plain">${icon('person')}</span><span class="nm"><b>${esc(p[0])}</b><small>${esc(nName(n))}, ${esc(p[1])}</small></span></button>`).join('')}</div>`;
    if (an.length) h += `<h4 class="gh">${esc(t('animalsH'))}</h4>${zoo(an)}`;
  } else {
    for (const r of Object.keys(D.regions)) { const l = ns.filter((n) => n.region === r); if (l.length) h += `<h4 class="gh band" style="${pigStyle(r)}">${bandPic(r)}<button type="button" ${go('region', r)}>${esc(L(D.regions[r].name))}</button><i>${esc(t('nN', l.length))}</i></h4>${list(l)}`; }
  }
  if (!h && q) { const l = similar(q); if (l.length) return `<h4 class="gh">${esc(t('alike'))}</h4>${list(l)}`; }
  return h || `${lost()}<p class="empty">${esc(t(anyFilter() ? 'nothing' : 'nothingQ'))}</p>`;
}
addView('nations', (focus) => ({
  title: t('nationsH'), tab: 'nations',
  html: `<div class="pad tools"><label class="field">${icon('search')}<input id="q" type="search" value="${esc(S.filter.q)}" placeholder="${esc(t('searchPhList'))}" aria-label="${esc(t('searchPh'))}" autocomplete="off" enterkeyhint="search"></label></div>
    <div class="hs sels">${sel('region', Object.values(D.regions).map((r) => [r.id, L(r.name)]), t('fRegion'))}${sel('eco', ECO.map((e) => [e, t('eco_' + e)]), t('fEco'))}${sel('house', [...new Set(D.nations.map((n) => n.house))].map((h) => [h, L(HOUSES[h])]).sort((a, b) => a[1].localeCompare(b[1], S.lang)), t('fHouse'))}${sel('family', Object.values(D.families).map((f) => [f.id, L(f.name)]), t('fFamily'))}${sel('era', ['living', 'gone', 'ancient'].map((e) => [e, t('era_' + e)]), t('fEra'))}</div>
    <div class="pad fbar"${anyFilter() ? '' : ' hidden'}><span>${esc(t('nN', D.nations.filter(matches).length))}</span>${btn('lnk', 'data-act="showmap"', 'mountain', t('showMap'))}${btn('lnk', 'data-act="clear"', 'close', t('clear'))}</div>
    <div id="results">${nationResults()}</div>`,
  after: (root) => {
    const q = root.querySelector('#q');
    map.needTowns().then((k) => { if (k && S.filter.q && root.isConnected) root.querySelector('#results').innerHTML = nationResults(); });
    q.addEventListener('input', () => { S.filter.q = q.value; root.querySelector('#results').innerHTML = nationResults(); });
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = root.querySelector('#results .row'); if (b) { q.blur(); b.click(); } } });
    if (focus) setTimeout(() => q.focus(), isPhone() ? 60 : 0);
    root.querySelectorAll('select').forEach((s) => s.addEventListener('change', () => { S.filter[s.dataset.sel] = s.value || null; rerender(); emit('changed'); if (!isPhone()) frameFilter(); }));
  },
}));
export function frameFilter() { const T = D.terr.filter((x) => matches(x.n) && x.n.main.includes(x.i)); if (anyFilter() && T.length && T.length < 40) map.fit(T.map((x) => x.box), { maxZoom: 5 }); else map.goHome(); }

/* ---------- profil národa ---------- */
const paras = (x) => (Array.isArray(x) ? x : [x]).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('');
const sec = (id, title, body, cls = '') => (body ? `<section class="sec ${cls}" id="s-${id}"><h3>${esc(title)}</h3>${body}</section>` : '');
export function stepper(n) {
  const i = S.terr ?? n.main[n.main.length - 1], T = n.terr[i], k = n.terr.length;
  return `<div class="stepper"><button type="button" data-step="-1" aria-label="${esc(t('prevT'))}"${k < 2 ? ' disabled' : ''}>${icon('back')}</button>
    <button type="button" class="st" data-terr="${i}"><b>${esc(L(T.label))}</b><small>${k > 1 ? `<span title="${esc(t('terrOf', i + 1, k))}">${i + 1}/${k}</span> ` : ''}${esc(span(T))}, ${esc(t('k_' + T.kind))}</small></button>
    <button type="button" data-step="1" aria-label="${esc(t('nextT'))}"${k < 2 ? ' disabled' : ''}>${icon('next')}</button></div>`;
}
function terrChart(n) {
  const pos = (y) => ((Math.min(YEAR_MAX, Math.max(1000, y)) - 1000) / (YEAR_MAX - 1000)) * 100;
  return `<div class="gantt">${n.terr.map((T, i) => { const a = pos(T.from ?? 1000), b = pos(T.to ?? YEAR_MAX); return `<button type="button" data-terr="${i}" class="${S.terr === i ? 'on' : ''}"><span class="gl"><b>${esc(L(T.label))}</b><small>${esc(span(T))}, ${esc(t('k_' + T.kind))}</small></span><span class="gb"><i class="${T.kind}" style="left:${a.toFixed(1)}%;width:${Math.max(1.5, b - a).toFixed(1)}%"></i></span></button>`; }).join('')}<div class="gx"><span>1000</span><span>1250</span><span>1500</span><span>1750</span><span>2000</span></div></div><p class="note">${esc(t('approx'))}</p>`;
}
function popChart(n) {
  if (!n.pop.length) return '';
  const max = Math.max(...n.pop.map((p) => p.value), 1);
  return `<div class="pops">${n.pop.map((p) => `<div><span>${esc(S.lang === 'en' ? String(p.year).replace('př. n. l.', 'BC') : p.year)}</span><i><u style="width:${Math.max(1, (p.value / max) * 100).toFixed(1)}%"></u></i><b>${p.approx === false ? '' : '≈ '}${num(p.value)}</b>${L(p.note) ? `<small>${esc(L(p.note))}</small>` : ''}</div>`).join('')}</div><p class="note">${esc(t('popNote'))}</p>`;
}
const mainT = (n) => n.terr[n.main[n.main.length - 1]];
export function neighbors(n) {
  const a = mainT(n);
  return D.nations.filter((x) => x !== n && (x.era === 'ancient') === (n.era === 'ancient')).map((x) => ({ x, d: Math.min(dist(a.center, mainT(x).center) - Math.sqrt(mainT(x).area / Math.PI) - Math.sqrt(a.area / Math.PI), 1e9) })).sort((p, q) => p.d - q.d).slice(0, 5).map((p) => p.x);
}
const PLACES = [['nps.gov', 'galerie amerických národních parků', 'NPGallery, National Park Service'], ['metmuseum.org', 'Metropolitní muzeum v New Yorku', 'The Metropolitan Museum of Art'], ['clevelandart.org', 'Clevelandské muzeum umění', 'The Cleveland Museum of Art'], ['artic.edu', 'Institut umění v Chicagu', 'Art Institute of Chicago'], ['artsmia.org', 'Institut umění v Minneapolis', 'Minneapolis Institute of Art'], ['loc.gov', 'Knihovna Kongresu', 'Library of Congress'], ['inaturalist.org', 'iNaturalist', 'iNaturalist'], ['', 'Wikimedia Commons', 'Wikimedia Commons']];
/* kdo snímek nebo dílo vytvořil, kde je uložené a pod jakou licencí; přezdívky z iNaturalist zůstávají přesně tak, jak si je autoři píší */
export function credit(p) {
  const m = PLACES.find((x) => p.s.includes(x[0])), a = Array.isArray(p.a) ? L(p.a) : p.a, l = p.l === 'CC0' ? 'CC0' : p.l === 'Public Domain' ? t('pubdom') : p.l === 'No known restrictions' ? t('norestr') : p.l;
  const cc = p.l.match(/^CC (BY(?:-SA)?) ([\d.]+)$/), url = cc ? `https://creativecommons.org/licenses/${cc[1].toLowerCase()}/${cc[2]}/` : p.l === 'CC0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : '';
  return { who: m[0] === 'inaturalist.org' ? a : a[0].toUpperCase() + a.slice(1), place: L([m[1], m[2]]), lic: l, licA: url ? `<a href="${url}" target="_blank" rel="noopener">${esc(l)}</a>` : esc(l) };
}
const pic = (id, i, extra) => { const p = D.gallery[id][i], c = credit(p); return `<figure style="--r:${(p.w / p.h).toFixed(2)}"><button type="button" data-photo="${id}:${i}"><img src="data/gallery/${esc(p.f)}?v=${V}" alt="${esc(L(p.t))}" width="${p.w}" height="${p.h}" loading="lazy"></button><figcaption>${extra ? `<b>${esc(extra)}</b>` : ''}${esc(L(p.t))}<small>${esc(c.who)}, ${esc(c.place)}, ${esc(c.lic)}</small></figcaption></figure>`; };
export function gallery(id) {
  const g = D.gallery[id] || []; if (!g.length) return '';
  return `<div class="hs gal">${g.map((p, i) => pic(id, i)).join('')}</div>`;
}
const landArea = (n) => +(n.main.reduce((s, i) => s + n.terr[i].area, 0)).toPrecision(2);
/* rozloha slovy: „zhruba jako stát Utah“; o kolik se liší, říct jen tehdy, když to stojí za řeč */
const sizeOf = (a, st) => { const r = a / st.area, x = L(st.name); return r > .95 && r < 1.05 ? t('likeState', x) : r >= 1.4 ? t('timesState', num(r >= 10 ? Math.round(r) : +r.toFixed(1)), x) : r >= 1.05 ? t('moreState', x) : r > .7 ? t('lessState', x) : t('partState', num(r < .01 ? +(r * 100).toPrecision(1) : Math.round(r * 100)), x); };
addView('nation', (id) => {
  const n = nation(id); if (!n) return gone();
  S.sel = id; markSeen(id);
  const p = profile(id) || {}, like = nearState(landArea(n)), pop = popNow(n), pig = PIGMENT[n.region], kin = D.nations.filter((x) => x !== n && x.family === n.family && n.family !== 'other'), near = neighbors(n);
  const st = D.stories.filter((s) => (s.nations || []).includes(id)), ov = (S.overlap || []).filter((x) => x !== id), G = gallery(id), PL = D.places.filter((x) => x.nations.includes(id)), FA = D.fauna.filter((f) => f.nations.includes(id));
  const nav = [['history', 'secHistory', p.history], ['land', 'secLand', p.land], ['food', 'secFood', p.food], ['culture', 'secCulture', p.culture], ['gallery', 'secGallery', G], ['lang', 'secLang', p.language], ['people', 'secPeople', p.people && p.people.length], ['today', 'secToday', p.today], ['places', 'secPlaces', PL.length], ['terr', 'secTerr', 1], ['events', 'secEvents', n.events.length]].filter((x) => x[2]);
  return {
    title: nName(n), tab: 'nations', hero: true, pig,
    html: `<header class="hero" data-mini>${nationPic(n, true)}<div class="hero-t"><h2>${esc(nName(n)).replace(' /', '\u00a0/')}</h2><p>${esc(ownSub(n) || L(D.regions[n.region].name))}</p></div></header>
      <div data-mini class="under">${stepper(n)}${ov.length ? `<div class="hs over"><span>${esc(t('overlap'))}:</span>${ov.map((x) => `<button type="button" class="chip" ${go('nation', x)}>${esc(nName(nation(x)))}</button>`).join('')}</div>` : ''}</div>
      ${D.camps && D.camps[id] ? `<a class="visit" href="#camera/${id}"><img src="media/eve/${id}.webp?v=${V}" width="448" height="280" alt="" decoding="async"><span><b>${esc(t('visitCamp'))}</b>${L(D.camps[id].n).split(' · ').map((x) => `<small>${esc(x)}</small>`).join('')}</span>${icon('next')}</a>${D.camps[id].in ? `<a class="visit-in" href="#camera/${id}/inside">${icon('enter')}<span>${esc(t('lookIn'))}</span>${icon('next')}</a>` : ''}${S.noFly ? '' : `<a class="visit-in" href="#fly/${id}">${eagleMark()}<span>${esc(t('flyOver'))}</span>${icon('next')}</a>`}` : ''}
      <div class="acts">${btn(`act${favs().includes(id) ? ' on' : ''}`, `data-act="fav" data-arg="${id}" aria-pressed="${favs().includes(id)}"`, 'heart', t(favs().includes(id) ? 'faved' : 'fav'))}${btn('act', 'data-act="jot"', 'pen', t('jotBtn'))}${btn('act', go('pick', id), 'compare', t('compare'))}${btn('act', 'data-act="share"', 'share', t('share'))}</div>
      <nav class="hs snav" aria-label="${esc(t('sect'))}">${nav.map(([k, l]) => `<button type="button" data-jump="s-${k}">${esc(t(l))}</button>`).join('')}</nav>
      <div class="body"><p class="lead">${esc(L(n.text))}</p>
      <div class="plate"><figure class="p-home">${houseIcon(n.house)}<figcaption><small>${esc(t('dwelling'))}</small><button type="button" data-filter="house" data-v="${n.house}">${esc(L(HOUSES[n.house]))}</button></figcaption></figure>
        <figure class="p-size">${scalePair(n, like)}<figcaption><small>${esc(t('area'))}</small><b>≈ ${wide(landArea(n))}</b><span>${like ? esc(sizeOf(landArea(n), like)) + ', ' : ''}${esc(t('areaNote'))}</span></figcaption></figure></div>
      <dl class="facts">
        ${n.own ? `<div><dt>${esc(t('ownName'))}</dt><dd>${esc(L(n.endonym))}</dd></div>` : ''}
        ${pop ? `<div><dt>${esc(t('popToday'))}</dt><dd>${pop.approx === false ? '' : '≈ '}${num(pop.value)} <small>(${pop.year})</small></dd></div>` : ''}
        <div><dt>${esc(t('fRegion'))}</dt><dd><button type="button" ${go('region', n.region)}>${esc(L(D.regions[n.region].name))}</button></dd></div>
        <div><dt>${esc(t('fFamily'))}</dt><dd><button type="button" ${go('family', n.family)}>${esc(L(D.families[n.family].name))}</button></dd></div>
        <div><dt>${esc(t('countries'))}</dt><dd>${esc(L(n.countries))}</dd></div>
        <div class="wide"><dt>${esc(t('fEco'))}</dt><dd class="ecol">${n.eco.map((e) => `<button type="button" data-filter="eco" data-v="${e}" style="--k:${ECOLOR[e]}">${icon(e)}${esc(t('eco_' + e))}</button>`).join('')}</dd></div>
      </dl>
      ${sec('history', t('secHistory'), paras(p.history))}
      ${sec('land', t('secLand'), paras(p.land))}
      ${sec('food', t('secFood'), paras(p.food))}
      ${sec('culture', t('secCulture'), paras(p.culture))}
      ${sec('gallery', t('secGallery'), G, 'bleed')}
      ${sec('lang', t('secLang'), p.language ? paras(p.language) + ((p.words || []).length ? `<dl class="words">${p.words.map(([w, m]) => `<div><dt>${esc(w)}</dt><dd>${esc(m)}</dd></div>`).join('')}</dl>` : '') : '')}
      ${sec('people', t('secPeople'), (p.people || []).length ? `<ul class="ppl">${p.people.map(([a, b, c]) => `<li><b>${esc(a)}</b> <small>${esc(b)}</small><p>${esc(c)}</p></li>`).join('')}</ul>` : '')}
      ${(p.facts || []).length ? `<aside class="did"><h3>${esc(t('secFacts'))}</h3>${paras(p.facts)}</aside>` : ''}
      ${sec('today', t('secToday'), p.today ? paras(p.today) + ((p.links || []).length ? `<p class="exts">${p.links.map(([l, u]) => ext(u, l)).join('')}</p>` : '') : '')}
      ${sec('places', t('secPlaces'), PL.length ? `<div class="rows">${PL.map((x) => spotRow(x)).join('')}</div>` : '')}
      ${sec('fauna', t('secAnimals'), FA.length ? `<div class="zoo">${FA.map((f) => `<button type="button" ${go('animal', f.id)}>${beast(f)}<small>${esc(L(f.n))}</small></button>`).join('')}</div>` : '')}
      ${sec('terr', t('secTerr'), terrChart(n))}
      ${sec('events', t('secEvents'), n.events.length ? `<ol class="evs">${n.events.map((e) => `<li><b>${esc(S.lang === 'en' ? String(e.year).replace('př. n. l.', 'BC') : e.year)}</b><span>${esc(L(e.text))}</span></li>`).join('')}</ol>` : '')}
      ${sec('pop', t('secPop'), popChart(n))}
      ${st.length ? sec('st', t('inStories'), st.map(storyRow).join('')) : ''}
      ${sec('near', t('near'), `<div class="hs ncards">${near.map((x) => card(x)).join('')}</div>`, 'bleed')}
      ${kin.length ? sec('kin', t('kin'), `<div class="chips cut" data-cut="8">${kin.sort(byName).map((x) => `<button type="button" class="chip" ${go('nation', x.id)}>${esc(nName(x))}</button>`).join('')}</div>`) : ''}
      ${n.flag ? sec('flag', t('flagOf'), `<p>${esc(L(n.flag.caption))}.</p><p class="exts">${ext(n.flag.url, t('flagSee'))}</p>`) : ''}
      ${noteBox('n:' + id)}
      ${sec('src', t('secSources'), `<p class="exts">${n.wiki.cs ? ext('https://cs.wikipedia.org/wiki/' + encodeURIComponent(n.wiki.cs.replace(/ /g, '_')), t('wikiCs')) : ''}${n.wiki.en ? ext('https://en.wikipedia.org/wiki/' + encodeURIComponent(n.wiki.en.replace(/ /g, '_')), t('wikiEn')) : ''}</p><p>${btn('lnk', go('about'), 'info', t('aboutBtn'))}</p>${navigator.standalone ? '' : `<p>${btn('btn line', 'data-act="print"', 'print', t('printBtn'))}</p>`}`)}
      </div>`,
    after: cut,
  };
});

/* ---------- oblast a jazyková rodina ---------- */
const only = (k, v) => btn('btn line', `data-only="${k}" data-v="${v}"`, 'mountain', t('showOnly'));
addView('region', (r) => {
  const ns = D.nations.filter((n) => n.region === r).sort(byName), works = ns.filter((n) => (D.gallery[n.id] || []).length), x = (D.topics.regions || {})[r] || {};
  return { title: L(D.regions[r].name), tab: 'explore', hero: true, pig: PIGMENT[r], html: `<header class="hero" data-mini>${landPic(r, true)}<div class="hero-t"><h2>${esc(L(D.regions[r].name))}</h2><p>${esc(t('nN', ns.length))}</p></div></header>
    <div class="body">${x.text ? L(x.text).map((p, i) => `<p${i ? '' : ' class="lead"'}>${esc(p)}</p>`).join('') : ''}
    <p class="pigm"><i></i><span><b>${esc(L(PIGNAME[r]))}</b>${x.pigment ? esc(L(x.pigment)) : esc(t('pigment'))}</span></p>${only('region', r)}<p class="note">${esc(t('onPhoto'))}: <a href="${esc(D.land.regions[r].s)}" target="_blank" rel="noopener">${esc(L(D.land.regions[r].t))}</a>. ${esc(credit(D.land.regions[r]).who)}, ${credit(D.land.regions[r]).licA}.</p>${works.length ? `<section class="sec bleed"><h3>${esc(t('worksH'))}</h3><div class="hs gal">${works.map((n) => pic(n.id, 0, nName(n))).join('')}</div></section>` : ''}
    <section class="sec"><h3>${esc(t('nationsIn'))}</h3>${list(ns)}</section></div>` };
});
addView('family', (f) => {
  const F = D.families[f], ns = D.nations.filter((n) => n.family === f).sort(byName), x = (D.topics.families || {})[f] || {};
  return { title: L(F.name), tab: 'explore', html: `<div class="body top"><p class="kick">${esc(t('fFamily'))}</p><h2 class="big"><i class="dot" style="background:${esc(F.color)}"></i>${esc(L(F.name))}</h2>${x.text ? paras(L(x.text)) : ''}${only('family', f)}<section class="sec"><h3>${esc(t('nationsFam'))}</h3>${list(ns)}</section></div>` };
});

/* ---------- Kdo tu žil? ---------- */
const said = (c, p) => { const x = c && (meaningOf(c.cs, p) || meaningOf(c.en, p)); return x ? `<div class="rows said">${nameSaid(x)}</div>` : ''; };
export const AWAY = 600;   // dál než tolik kilometrů od nejbližší domoviny už člověk není v oblasti mapy
addView('place', (a) => {
  const own = Array.isArray(a) && a[2] === '@', c = own ? null : Array.isArray(a) ? (a[2] ? { cs: a[2], en: a[2] } : null) : D.cities[+a], p = Array.isArray(a) ? a.slice(0, 2) : c.p, name = own ? t('hereH') : c ? L(c) : t('placeH');
  S.place = p;
  const hit = D.terr.filter((T) => inside(p, T)).sort((x, y) => (x.from ?? 0) - (y.from ?? 0) || (x.to ?? 9999) - (y.to ?? 9999));
  const near = hit.length ? [] : D.terr.filter((T) => T.n.main.includes(T.i)).map((T) => ({ T, d: distTo(p, T) })).sort((x, y) => x.d - y.d).slice(0, 4);
  const deg = (v) => Math.abs(v).toFixed(1).replace('.', S.lang === 'en' ? '.' : ','), ll = `${deg(p[1])}° ${p[1] >= 0 ? (S.lang === 'en' ? 'N' : 's. š.') : (S.lang === 'en' ? 'S' : 'j. š.')}; ${deg(p[0])}° ${p[0] < 0 ? (S.lang === 'en' ? 'W' : 'z. d.') : (S.lang === 'en' ? 'E' : 'v. d.')}`;
  return { title: name, tab: 'explore', html: `<div class="body top"><h2 class="big">${esc(name)}</h2><p class="note">${c ? esc(t('placeH')) : ll}</p>${own ? `<p class="care">${esc(t(near.length && near[0].d > AWAY ? 'hereFar' : 'hereP'))}</p>` : ''}${said(c, p)}
    ${hit.length ? `<div class="rows">${hit.map((T) => row(T.n, { sub: `${span(T)}, ${L(T.label)}` })).join('')}</div>` : `<p>${esc(t('placeNone'))}</p><div class="rows">${near.map(({ T, d }) => row(T.n, { sub: t('kmAway', far(Math.max(10, d))) })).join('')}</div>`}
    <p class="note">${esc(t('placeNote'))}</p></div>` };
});

/* ---------- zajímavá místa a zvířata ---------- */
export const PLK = ['site', 'sacred', 'battle', 'park', 'museum'];
const visited = () => store.get('spots', []);
const spotRow = (x, sub) => `<button type="button" class="row" ${go('spot', x.id)}><span class="tile plain">${placeIcon(x.k)}</span><span class="nm"><b>${esc(L(x.n))}</b><small>${esc(sub || t('pl_' + x.k))}</small></span></button>`;
addView('places', (k) => {
  const ks = k ? [k] : PLK;
  return { title: t('placesH'), tab: 'explore', html: `<div class="body top"><h2 class="big">${esc(k ? t('ps_' + k) : t('placesH'))}</h2><p class="note">${esc(t('placesP'))}</p>
    <div class="chips kinds">${PLK.map((x) => `<button type="button" class="chip${k === x ? ' on' : ''}" ${go('places', k === x ? null : x)}>${placeIcon(x)}${esc(t('ps_' + x))}</button>`).join('')}</div>
    ${ks.map((x) => { const l = D.places.filter((q) => q.k === x).sort((a, b) => L(a.n).localeCompare(L(b.n), S.lang)); return `${k ? '' : `<h4 class="gh">${esc(t('ps_' + x))}<i>${l.length}</i></h4>`}<div class="rows">${l.map((q) => spotRow(q, q.nations.map((id) => nName(nation(id))).join(', '))).join('')}</div>`; }).join('')}</div>` };
});
addView('spot', (id) => {
  const x = D.places.find((q) => q.id === id); if (!x) return gone();
  jot('p', id); const v0 = visited(); if (!v0.includes(id)) store.set('spots', [...v0, id]);
  const ns = x.nations.map(nation).filter(Boolean), near = D.places.filter((q) => q !== x).map((q) => ({ q, d: dist(q.p, x.p) })).sort((a, b) => a.d - b.d).slice(0, 4);
  return { title: L(x.n), tab: 'explore', html: `<div class="body top" data-mini><p class="evk">${placeIcon(x.k)}${esc(t('pl_' + x.k))}</p><h2 class="big">${esc(L(x.n))}</h2><p class="lead">${esc(L(x.x))}</p></div>
    <div class="body">${said({ cs: x.n[0], en: x.n[1] }, x.p)}${x.k === 'sacred' ? `<p class="care">${esc(t('sacredNote'))}</p>` : x.k === 'battle' ? `<p class="care">${esc(t('battleNote'))}</p>` : ''}${x.u ? `<p class="exts">${ext(x.u, t('placeWeb'))}</p>` : ''}
    ${ns.length ? `<div class="rows">${ns.map((n) => row(n)).join('')}</div>` : ''}
    <section class="sec"><h3>${esc(t('nearPlaces'))}</h3><div class="rows">${near.map(({ q, d }) => spotRow(q, t('kmAway', far(Math.max(5, d))))).join('')}</div></section>${noteBox('p:' + id)}${btn('btn line', go('places'), null, t('allPlaces'))}</div>` };
});
addView('animal', (id) => {
  const f = D.fauna.find((q) => q.id === id); if (!f) return gone();
  const ns = f.nations.map(nation).filter(Boolean);
  return { title: L(f.n), tab: 'explore', html: `<div class="body top" data-mini><div class="track">${beast(f)}</div><h2 class="big">${esc(L(f.n))}</h2><p class="lead">${esc(L(f.x))}</p></div>
    <div class="body"><section class="sec"><h3>${esc(t('animalNations'))}</h3><div class="rows">${ns.map((n) => row(n)).join('')}</div></section>
    <section class="sec"><h3>${esc(t('animalsH'))}</h3>${zoo(D.fauna.filter((x) => x !== f))}</section>
    <p class="note">${esc(t('silhouette'))}: ${f.by ? esc(f.by) + ', ' : ''}<a href="${esc(f.s)}" target="_blank" rel="noopener">PhyloPic</a>, ${esc(t('pubdom'))}.</p></div>` };
});
const zoo = (l) => `<div class="zoo">${l.map((f) => `<button type="button" ${go('animal', f.id)}>${beast(f)}<small>${esc(L(f.n))}</small></button>`).join('')}</div>`;

/* ---------- porovnání ---------- */
addView('pick', (id) => ({ title: t('compare'), tab: 'nations', html: `<div class="body top"><h2 class="big">${esc(t('pickSecond'))}</h2><p class="note">${esc(nName(nation(id)))} + …</p>${Object.keys(D.regions).map((r) => { const l = D.nations.filter((n) => n.region === r && n.id !== id).sort(byName); return l.length ? `<h4 class="gh" style="${pigStyle(r)}">${esc(L(D.regions[r].name))}</h4><div class="chips">${l.map((n) => `<button type="button" class="chip" ${go('compare', id + '/' + n.id)}>${esc(nName(n))}</button>`).join('')}</div>` : ''; }).join('')}</div>` }));
const ecos = (n) => n.eco.map((e, i) => { const w = t('eco_' + e); return esc(i ? w.toLowerCase() : w); }).join(', ');
addView('compare', (arg) => {
  const [a, b] = arg.split('/').map(nation); if (!a || !b) return gone();
  S.sel = null; S.terr = null; setTimeout(() => { S.compare = [a.id, b.id]; map.redraw(); map.fit([...a.main.map((i) => a.terr[i].box), ...b.main.map((i) => b.terr[i].box)], { maxZoom: 5 }); }, 0);
  const A = mainT(a), B = mainT(b), d = dist(A.center, B.center), touch = a.main.some((i) => b.main.some((j) => a.terr[i].rings.some((r) => r[0].some((q, k) => k % 3 === 0 && distTo(q, b.terr[j]) < 40))));
  const pa = popNow(a), pb = popNow(b), ar = (n) => +(n.main.reduce((s, i) => s + n.terr[i].area, 0)).toPrecision(2);
  const bars = (x, y, f) => { const m = Math.max(x || 0, y || 0, 1); return [x, y].map((v) => (v ? `<span class="cb"><i style="width:${Math.max(3, (v / m) * 100)}%"></i></span>${f(v)}` : '–')); };
  const line = (l, x, y) => `<tr><th colspan="2">${esc(l)}</th></tr><tr><td>${x}</td><td>${y}</td></tr>`;
  const [p1, p2] = bars(pa && pa.value, pb && pb.value, (v) => '≈ ' + num(v)), [r1, r2] = bars(ar(a), ar(b), (v) => `≈ ${wide(v)}`);
  const P1 = profile(a.id) || {}, P2 = profile(b.id) || {}, TL = twoLands(a, b);
  return { title: t('compareH'), tab: 'nations', html: `<div class="cmp"><h2 class="big">${esc(t('compareH'))}</h2><div class="ctop">${[a, b].map((n, i) => `<div class="cside c${i}"><button type="button" ${go('nation', n.id)}>${nationPic(n)}<b>${esc(nName(n))}</b></button>${btn('lnk', go('pick', (i ? a : b).id), null, t('change'))}</div>`).join('')}</div>
    <div class="body"><p class="lead">${esc(touch ? t('cTouch') : t('cDist', far(Math.round(d / 50) * 50)))} ${esc(a.family === b.family && a.family !== 'other' ? t('cSameFam') : t('cDiffFam'))}</p>
    <table class="ct">${a.own || b.own ? line(t('ownName'), esc(a.own || '–'), esc(b.own || '–')) : ''}${line(t('fRegion'), esc(L(D.regions[a.region].name)), esc(L(D.regions[b.region].name)))}${line(t('dwelling'), tile(a) + esc(L(HOUSES[a.house])), tile(b) + esc(L(HOUSES[b.house])))}${line(t('fEco'), ecos(a), ecos(b))}${line(t('language'), esc(L(a.lang)), esc(L(b.lang)))}${line(t('cPop'), p1, p2)}${line(t('cArea'), TL[0] + r1, TL[1] + r2)}${line(t('countries'), esc(L(a.countries)), esc(L(b.countries)))}${P1.food && P2.food ? line(t('secFood'), esc([].concat(P1.food)[0]), esc([].concat(P2.food)[0])) : ''}</table></div></div>` };
});

/* ---------- příběhy a události ---------- */
export function storyRow(s) {
  const r = nation((s.nations || [])[0]), rg = s.region || (r ? r.region : 'plains'), read = store.get('read', []).includes(s.id);
  return `<button type="button" class="srow" ${go('story', s.id)} style="${pigStyle(rg)}">${storyPic(s)}<span><b>${esc(L(s.title))}</b><small>${esc(L(s.sub))}</small><small class="k">${esc(L(s.years))}, ${esc(t('stopsN', s.steps.length))}${read ? ` · ${esc(t('readN'))}` : ''}</small></span></button>`;
}
/* Obrazová karta příběhu s krajinou, názvem a skutečnou trasou. */
export function storyCard(s, big) {
  const r = nation((s.nations || [])[0]), rg = s.region || (r ? r.region : 'plains'), read = store.get('read', []).includes(s.id);
  return `<button type="button" class="tale${big ? ' big1' : ''}" ${go('story', s.id)} style="${pigStyle(rg)}">${storyPic(s, big)}<span class="tt"><b>${esc(L(s.title))}</b>${routeMark(s)}<small>${esc(L(s.sub))}</small><small class="k">${esc(L(s.years))}, ${esc(t('stopsN', s.steps.length))}${read ? `<i>${icon('check')}${esc(t('readN'))}</i>` : ''}</small></span></button>`;
}
/* Výpravy a události mají společné hledání. Filtr žije jen na stránce v zásobníku,
   takže se po návratu z mapy obnoví i poloha v seznamu. */
function catalog(view) {
  const page = current(), state = page.catalog ??= { events: false, q: '' };
  const names = ids => (ids || []).map(nation).filter(Boolean).map(n => [nName(n), n.own].join(' '));
  const groups = [
    D.stories.map(s => {
      const years = L(s.years);
      const [from, to] = (years.match(/\d{4}/g) || []).map(Number);
      return {
        text: norm([L(s.title), L(s.sub), years, ...names(s.nations), ...s.steps.map(step => L(step.l || step.t))].join(' ')),
        from, to: to ?? (years.includes('–') ? new Date().getFullYear() : from)
      };
    }),
    D.events.map(e => ({ text: norm([e.y, L(e.t), t(EVK[e.k]), ...names(e.n)].join(' ')) }))
  ];
  const buttons = [...view.querySelectorAll('.catalog button')];
  const lists = [view.querySelector('.tales'), view.querySelector('.evl')];
  const input = view.querySelector('input'), note = view.querySelector('.catalog-note');
  const empty = view.querySelector('.catalog-empty');
  input.value = state.q;
  function refresh(searching) {
    const words = norm(input.value).trim().split(/\s+/);
    const totals = groups.map((group, i) => {
      let count = 0;
      const rows = lists[i].children;
      group.forEach(({ text, from, to }, j) => {
        rows[j].hidden = !words.every(word => text.includes(word) ||
          (/^\d{4}$/.test(word) && +word >= from && +word <= to));
        if (!rows[j].hidden) count++;
      });
      buttons[i].querySelector('span').textContent = count;
      return count;
    });
    if (searching && !totals[Number(state.events)] && totals.some(n => n > 0)) state.events = !state.events;
    buttons.forEach((button, i) => {
      const active = i === +state.events;
      button.setAttribute('aria-pressed', active);
      lists[i].hidden = !active || !totals[i];
    });
    note.textContent = t(state.events ? 'eventsP' : 'storiesP');
    empty.hidden = totals[Number(state.events)] > 0;
  }
  input.oninput = () => { state.q = input.value; refresh(true); };
  buttons.forEach((button, i) => { button.onclick = () => { state.events = !!i; refresh(false); }; });
  refresh(false);
}
addView('stories', () => ({
  title: t('storiesH'), tab: 'stories', hero: true, after: catalog,
  html: `<header class="xh library-head"><h2 class="big">${esc(t('storiesH'))}</h2>
      <div class="catalog" role="group" aria-label="${esc(t('storiesH'))}">
        <button type="button" aria-pressed="true">${icon('stories')}${esc(t('trips'))}<span>${D.stories.length}</span></button>
        <button type="button" aria-pressed="false">${icon('time')}${esc(t('historical'))}<span>${D.events.length}</span></button>
      </div>
    </header>
    <div class="body">
      <label class="field">${icon('search')}<input type="search" autocomplete="off" enterkeyhint="search" placeholder="${esc(t('findHistory'))}" aria-label="${esc(t('findHistory'))}"></label>
      <p class="note catalog-note">${esc(t('storiesP'))}</p>
      <p class="catalog-empty" role="status" hidden>${esc(t('nothingHere'))}</p>
      <div class="tales col">${D.stories.map((s, i) => storyCard(s, i % 5 === 0)).join('')}</div>
      <div class="evl" hidden>${D.events.map((e, i) => `<button type="button" ${go('event', i)}><b>${e.y}</b><span>${esc(L(e.t))}<small><i style="background:${map.EVCOL[e.k]}"></i>${esc(t(EVK[e.k]))}</small></span>${icon('next')}</button>`).join('')}</div>
    </div>`
}));
export const EVK = { epidemic: 'evEpidemic', battle: 'evBattle', treaty: 'evTreaty', removal: 'evRemoval', law: 'evLaw', culture: 'evCulture', contact: 'evContact', rights: 'evRights' };
addView('event', (i) => {
  const e = D.events[+i], ns = (e.n || []).map(nation).filter(Boolean), pv = D.events[+i - 1], nx = D.events[+i + 1];
  return { title: String(e.y), tab: 'stories', html: `<div class="body top" data-mini><p class="evk"><i style="background:${map.EVCOL[e.k]}"></i><b>${e.y}</b>${esc(t(EVK[e.k]))}</p><h2 class="big">${esc(L(e.t))}</h2><p class="lead">${esc(L(e.x))}</p></div><div class="body">${ns.length ? `<div class="rows">${ns.map((n) => row(n)).join('')}</div>` : ''}
    <div class="two">${pv ? btn('btn line', go('event', +i - 1), 'back', String(pv.y)) : '<span></span>'}${nx ? btn('btn line rev', go('event', +i + 1), 'next', String(nx.y)) : ''}</div></div>` };
});

/* ---------- deník ---------- */
/* ---------- nastavení, nápověda, zdroje ---------- */
const sw = (id, label, on, sub) => `<label class="sw"><span><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><input type="checkbox" data-sw="${id}"${on ? ' checked' : ''}><i></i></label>`;
addView('settings', () => ({ title: t('settingsH'), html: `<div class="body top"><h2 class="big">${esc(t('settingsH'))}</h2>
  <section class="sec"><h3>${esc(t('langH'))}</h3><div class="seg wide">${['cs', 'en'].map((l) => `<button type="button" data-lang="${l}" aria-pressed="${S.lang === l}">${l === 'cs' ? 'Čeština' : 'English'}</button>`).join('')}</div></section>
  <section class="sec"><h3>${esc(t('sizeH'))}</h3><div class="seg wide sizes">${t('sizes').map((x, i) => `<button type="button" data-size="${i}" aria-pressed="${(store.get('size', 0) || 0) === i}">${esc(x)}</button>`).join('')}</div></section>
  <section class="sec"><h3>${esc(t('startH'))}</h3>${sw('intro', t('introH'), store.get('intro', true), t('introP'))}${sw('sound', t('soundH'), store.get('sound', true), t('soundP'))}${btn('btn line', 'data-act="intro"', 'play', t('introPlay'))}</section>
  <section class="sec"><h3>${esc(t('offH'))}</h3>${btn('btn line', go('offline'), 'load', t('offRow'))}</section>
  <section class="sec"><h3>${esc(t('helpH'))}</h3>${t('help').map(([i, a, b]) => `<div class="hl">${icon(i)}<p><b>${esc(a)}</b>${esc(b)}</p></div>`).join('')}</section>
  <section class="sec"><h3>${esc(t('legalH'))}</h3>${legalList()}${btn('lnk', go('about'), 'info', t('aboutBtn'))}</section></div>${legalLine()}` }));
export const swRow = sw;
addView('about', () => {
  const li = (name, p) => `<li>${esc(name)}: <a href="${esc(p.s)}" target="_blank" rel="noopener">${esc(L(p.t))}</a>. ${esc(credit(p).who)}, ${esc(credit(p).place)}, ${credit(p).licA}</li>`;
  const lands = Object.entries(D.land.regions).filter(([, p]) => p.f.startsWith('land/')).map(([r, p]) => li(L(D.regions[r].name), p));
  const tales = D.stories.filter((s) => D.land.stories[s.id]).map((s) => li(L(s.title), D.land.stories[s.id]));
  const ph = [li(t('introPic'), D.land.extra.intro), ...lands, ...tales, ...Object.entries(D.gallery).flatMap(([id, g]) => g.map((p) => li(nName(nation(id)), p)))];
  return { title: t('aboutH'), html: `<div class="body top prose"><h2 class="big">${esc(t('aboutH'))}</h2>${t('about')}
    <h3>${esc(t('sourcesH'))}</h3><ul>${D.sources[S.lang].map((s) => `<li>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name)}${s.note ? '. ' + esc(s.note[0].toUpperCase() + s.note.slice(1)) : ''}</li>`).join('')}</ul>
    <h3>${esc(t('photosH'))}</h3><p>${esc(t('photosP'))}</p><ul class="small">${ph.join('')}</ul></div>${legalLine()}` };
});
