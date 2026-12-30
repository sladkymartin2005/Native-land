/* Jádro: jazyk, uložená nastavení, data národů, hledání a výpočty nad územím. */
import { STR } from 'nl/strings';

export const V = window.APP_V || '28';
export const YEAR_MIN = 1000, YEAR_MAX = 2025;
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const isPhone = () => matchMedia('(max-width: 820px) and (orientation: portrait)').matches;
// Společné časování kamery a letu. Na 90/120/144Hz displeji nesmí
// zaokrouhlení na nejbližší obnovení pokaždé posouvat další termín.
export function frameClock() {
  let due = 0;
  return (now, prev, pace) => {
    if (now <= prev) return false;
    if (!pace) { due = 0; return true; }
    if (due <= prev) due = prev + pace;
    if (now < due - 1) return false;
    due = (now - due > pace * .4 ? now : due) + pace;
    return true;
  };
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const getJson = async (url) => { const r = await fetch(url + '?v=' + V); if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); };

/* ---------- ukládání v zařízení (v soukromém režimu nemusí jít) ---------- */
const mem = {};   // úložiště je plné nebo zakázané: zápis platí aspoň do zavření aplikace
let tongue = null;          // jazyk se uloží spolu s prvním zápisem, aby se aplikace příště neotevřela v jiném
export const store = {
  get(k, d = null) { if (k in mem) return mem[k]; try { const v = localStorage.getItem('nl2:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('nl2:' + k, JSON.stringify(v)); delete mem[k]; if (tongue && k !== 'lang' && localStorage.getItem('nl2:lang') === null) localStorage.setItem('nl2:lang', JSON.stringify(tongue())); } catch (e) { mem[k] = v; } },
};
// odznaky, sbírání zvířat a výpravy podle indicií v aplikaci už nejsou, jejich starý zápis se uklidí
try { ['badges', 'fauna', 'quests'].forEach((k) => localStorage.removeItem('nl2:' + k)); } catch (e) { /* nic */ }
{ const l = store.get('log', []), k = l.filter((x) => x[1] !== 'q'); if (k.length < l.length) store.set('log', k); }
// jazyk zvolený ve staré verzi aplikace platí dál
let old = null, known = false; try { old = localStorage.getItem('lang'); known = Object.keys(localStorage).some((k) => k.startsWith('nl2:')); } catch (e) { /* nic */ }
/* první otevření: podle jazyka telefonu nebo počítače. Kdo už aplikaci používal a jazyk nepřepínal, má dál češtinu. */
const first = old === 'en' ? 'en' : old || known || /^(cs|sk)\b/i.test(navigator.languages?.[0] || navigator.language || '') ? 'cs' : 'en';

/* ---------- stav ---------- */
export const S = {
  lang: store.get('lang', first) === 'en' ? 'en' : 'cs',
  mode: 'home',                                   // home = domoviny, today = dnes, time = v čase
  year: 1600,
  colorBy: store.get('colorBy', 'region'),        // region | family | eco
  ownNames: store.get('ownNames', false),
  filter: { q: '', region: null, family: null, eco: null, house: null, era: null },
  sel: null, terr: null, place: null, compare: null, overlap: null, story: null, ancient: false,
};
tongue = () => S.lang;
const subs = {};
export const on = (ev, fn) => { (subs[ev] ||= []).push(fn); };
export const emit = (ev, ...a) => (subs[ev] || []).forEach((fn) => fn(...a));

/* ---------- texty ---------- */
const stick = (s) => s.replace(/([ („>\u00a0])([ksvzaiou]) /gi, '$1$2\u00a0'); const year = (s) => s.replace(/\b(kolem )?(roku|roce|around|about) (?=\d)/gi, (m) => m.replace(/ /g, '\u00a0'));
export const glue = (s) => (typeof s !== 'string' ? s : year(S.lang === 'cs' ? stick(stick(s)) : s.replace(/\b(\w{2,8})-(day|called|known|year)\b/g, '$1-\u2060$2')));            // jednopísmenné předložky nezůstanou na konci řádku a „kolem roku 1750“ se nerozdělí
export function tidy(root) { if (!root) return root; const w = document.createTreeWalker(root, 4); for (let n; (n = w.nextNode());) { const v = n.data; if (v.length > 6) { const g = glue(v); if (g !== v) n.data = g; } } return root; }
export const t = (k, ...a) => { const s = STR[k]; if (!s) return k; const v = s[S.lang === 'en' ? 1 : 0]; return glue(typeof v === 'function' ? v(...a) : v); };
export const L = (o) => (o == null ? '' : typeof o === 'string' ? o : Array.isArray(o) ? o[S.lang === 'en' ? 1 : 0] : o[S.lang] ?? o.cs);
const NF = {}; export const num = (n) => (NF[S.lang] ??= new Intl.NumberFormat(S.lang === 'en' ? 'en-US' : 'cs-CZ')).format(n);
/* vzdálenost: česky kilometry, anglicky míle a kilometry; zaokrouhlená podle velikosti */
export const far = (km) => { const r = (v) => (v < 20 ? Math.max(1, Math.round(v)) : v < 200 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10); return S.lang === 'en' ? `${num(r(km / 1.609))} mi (${num(r(km))} km)` : `${num(r(km))}\u00a0km`; };
/* rozloha: česky km², anglicky čtvereční míle */
export const wide = (km2) => { const v = S.lang === 'en' ? km2 / 2.59 : km2, k = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 1); return `${num(Math.round(v / k) * k)}\u00a0${S.lang === 'en' ? 'sq\u00a0mi' : 'km²'}`; };
export const norm = (s) => String(s || '').toLocaleLowerCase('cs').normalize('NFD').replace(/[\u0300-\u036f\u0331ʼ'’]/g, '');

/* ---------- data ---------- */
export const D = { nations: [], byId: new Map(), regions: {}, families: {}, sources: [], land: { regions: {}, extra: {}, hero: {}, stories: {} }, terr: [], cities: [], names: [], profiles: {}, gallery: {}, stories: [], events: [], topics: {}, glow: [], places: [], fauna: [], means: [], camps: {}, eagle: null, exo: {} };
export async function loadProfiles() {
  const l = S.lang;
  if (!D.profiles[l]) D.profiles[l] = await getJson(`data/profiles.${l}.json`).catch(() => ({}));
}
/* pevné mezery v češtině: jednopísmenné předložky a čísla s jednotkou se na konci řádku neoddělí */
const nb = (s) => (s ? s.replace(/(^|[\s(„])([ksvzouaiKSVZOUAI]) (?=\S)/g, '$1$2\u00a0').replace(/(\d) (?=\d{3}(?!\d)|tisíc|mili|km|%|př\. n)/g, '$1\u00a0').replace(/(\d\.) (?=[a-záčďéěíňóřšťúůýž])/g, '$1\u00a0') : s);          // „12. století“ zůstane pohromadě
/* druhá vlna: místa, zvířata a lem území, na které se s prvním zobrazením nečeká */
export async function loadExtra() {
  const [pl, fa, gl, camps, means] = await Promise.all([getJson('data/places.json').catch(() => []), getJson('data/fauna.json').catch(() => ({ list: [] })), getJson('data/base/glow.geojson').catch(() => ({ features: [] })), getJson('data/camps.json').catch(() => ({})), getJson('data/placenames.json').catch(() => [])]);
  D.places = pl; D.fauna = fa.list; D.eagle = fa.eagle; D.glow = gl.features; D.camps = camps; D.means = means;
  for (const c of D.cities) if (c.cs !== c.en) D.exo[c.en] = c.cs;
}
export async function loadData() {
  const opt = (u, d) => getJson(u).catch(() => d);
  const [base, en, fac, land, shapes, cities, names, gallery, stories, events, topics] = await Promise.all([
    getJson('data/tribes.json'), opt('data/tribes.en.json', { nations: {}, families: {}, regions: {}, sources: [] }), getJson('data/facets.json'),
    getJson('data/land.json'), getJson('data/territories.geojson'), opt('data/base/cities.json', []), opt('data/base/names.json', []),
    opt('data/gallery.json', {}), opt('data/stories.json', []), opt('data/events.json', []), opt('data/topics.json', { regions: {}, families: {}, houses: {} }),
    loadProfiles(),
  ]);
  for (const g of Object.values(gallery)) for (const p of g) p.t[0] = nb(p.t[0]);
  D.land = land; D.cities = cities; D.names = names; D.gallery = gallery; D.stories = stories; D.events = events; D.topics = topics;
  D.sources = { cs: base.sources || [], en: en.sources && en.sources.length ? en.sources : base.sources || [] };
  for (const [id, r] of Object.entries(base.regions)) D.regions[id] = { id, name: [r.name, en.regions[id] || r.name] };
  for (const [id, f] of Object.entries(base.families)) D.families[id] = { id, name: [f.name, en.families[id] || f.name], color: f.color };
  const sh = {};
  shapes.features.forEach((f) => { sh[f.properties.id + ':' + f.properties.i] = f; });
  base.nations.forEach((n) => {
    const e = en.nations[n.id] || {}, f = fac[n.id] || { eco: [], house: 'tipi', main: [0], era: 'living' };
    const m = {
      id: n.id, name: [n.name, n.en], endonym: [n.endonym, e.endonym ?? n.endonym], aka: n.aka || [], region: n.region, family: n.family, ...f, art: f.art || f.house,
      lang: [n.lang, e.lang ?? n.lang], countries: [n.countries, e.countries ?? n.countries], lifeway: [n.lifeway, e.lifeway ?? n.lifeway], text: [nb(n.text), e.text ?? n.text],
      wiki: { cs: n.wikiCs, en: n.wikiEn }, flag: n.flag && n.flag.commons ? { caption: [n.flag.caption, e.flag ?? n.flag.caption], url: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(n.flag.commons.replace(/ /g, '_')) } : null,
      flagNote: [n.flag && n.flag.note, e.flag],
      pop: (n.population || []).map((p, i) => ({ ...p, note: [p.note, (e.pop || [])[i] ?? p.note] })),
      events: (n.events || []).map((v, i) => ({ year: v.year, text: [nb(v.text), (e.events || [])[i] ?? v.text] })),
      terr: [],
    };
    const own = m.endonym.map((x) => String(x || '').split(/[(„(/,;]/)[0].trim()); Object.defineProperty(m, 'own', { get: () => L(own) });
    n.territories.forEach((x, i) => {
      const s = sh[n.id + ':' + i];
      const g = s && s.properties.src === JSON.stringify(x.poly) ? s.geometry : { type: 'Polygon', coordinates: [smooth(x.poly, 3).map(([y, a]) => [a, y])] };
      const T = { n: m, i, k: n.id + ':' + i, from: x.from, to: x.to, kind: x.kind, label: [x.label, (e.terr || [])[i] || x.label], geometry: g };
      T.rings = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
      T.box = bounds(T.rings); T.area = area(T.rings);
      T.center = center(T.rings) || (s ? [s.properties.label[1], s.properties.label[0]] : T.rings[0][0][0]);
      m.terr.push(T); D.terr.push(T);
    });
    D.nations.push(m); D.byId.set(m.id, m);
  });
}
export const nation = (id) => D.byId.get(id);
export const profile = (id) => (D.profiles[S.lang] || {})[id] || (D.profiles.cs || {})[id] || null;
export const nName = (n) => L(n.name);

/* ---------- geometrie ([délka, šířka]) ---------- */
function smooth(p, k) { for (; k--;) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } p = o; } return p; }
export function bounds(rings) { let a = 999, b = 999, c = -999, d = -999; for (const r of rings) for (const [x, y] of r[0]) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; }
const ringArea = (r) => { let A = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) A += (r[j][0] - r[i][0]) * (Math.sin(r[i][1] * Math.PI / 180) + Math.sin(r[j][1] * Math.PI / 180)); return Math.abs(A) * 0.5 * (Math.PI / 180) * 6371 * 6371; };
const area = (rings) => rings.reduce((s, r) => s + ringArea(r[0]) - r.slice(1).reduce((q, h) => q + ringArea(h), 0), 0);      // km²
const inRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
export const inside = (p, T) => p[0] >= T.box[0] && p[0] <= T.box[2] && p[1] >= T.box[1] && p[1] <= T.box[3] && T.rings.some((r) => inRing(p, r[0]) && !r.slice(1).some((h) => inRing(p, h)));
function center(rings) {
  let best = null, bA = 0;
  for (const r of rings) { const A = ringArea(r[0]); if (A > bA) { bA = A; best = r; } }
  if (!best) return null;
  let a = 0, cx = 0, cy = 0; const q = best[0];
  for (let i = 0; i < q.length; i++) { const [x1, y1] = q[i], [x2, y2] = q[(i + 1) % q.length], f = x1 * y2 - x2 * y1; a += f; cx += (x1 + x2) * f; cy += (y1 + y2) * f; }
  const c = [cx / (3 * a), cy / (3 * a)];
  return isFinite(c[0]) && inRing(c, best[0]) && !best.slice(1).some((h) => inRing(c, h)) ? c : null;
}
export function dist(a, b) { const r = Math.PI / 180, s = Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(s)); }
export function distTo(p, T) { if (inside(p, T)) return 0; let m = 1e9; for (const r of T.rings) for (let i = 0; i < r[0].length; i += Math.max(1, Math.floor(r[0].length / 80))) m = Math.min(m, dist(p, r[0][i])); return m; }

/* ---------- co je na mapě ---------- */
export const activeIn = (T, y) => (T.from ?? -1e9) <= y && y < (T.to ?? 1e9);
export function matches(n) {
  const f = S.filter;
  if (f.region && n.region !== f.region) return false;
  if (f.family && n.family !== f.family) return false;
  if (f.eco && !n.eco.includes(f.eco)) return false;
  if (f.house && n.house !== f.house) return false;
  if (f.era && n.era !== f.era) return false;
  return true;
}
export const anyFilter = () => ['region', 'family', 'eco', 'house', 'era'].some((k) => S.filter[k]);
export function onMap(T) {
  if (S.sel === T.n.id) return S.mode !== 'time' || activeIn(T, S.year) || S.terr === T.i;
  if (S.compare && S.compare.includes(T.n.id)) return T.n.main.includes(T.i);
  if (!matches(T.n)) return false;
  if (S.mode === 'time') return activeIn(T, S.year);
  if (S.mode === 'today') return T.to == null;
  return T.n.main.includes(T.i) && (T.n.era !== 'ancient' || S.ancient || S.filter.era === 'ancient');
}
const coll = { cs: new Intl.Collator('cs'), en: new Intl.Collator('en') };
export const byName = (a, b) => coll[S.lang].compare(nName(a), nName(b));
export function search(q) {
  const k = norm(q.trim()); if (!k) return D.nations.filter(matches).sort(byName);
  const score = (n) => { let s = 0; for (const [i, x] of [n.name[S.lang === 'en' ? 1 : 0], n.name[S.lang === 'en' ? 0 : 1], ...n.endonym, ...n.aka].entries()) { const v = norm(x), p = v.indexOf(k); if (p === 0) s = Math.max(s, 10 - i * 0.5); else if (p > 0) s = Math.max(s, (/[\s/(-]/.test(v[p - 1]) ? 7 : 3) - i * 0.3); } return s; };
  return D.nations.filter(matches).map((n) => [n, score(n)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1] || byName(a[0], b[0])).map((x) => x[0]);
}
/* překlep: národy, jejichž jméno se od napsaného slova liší nejvýš o dvě písmena („cherakee“, „iriquois“) */
function apart(a, b) { let r = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(r[j] + 1, q[j - 1] + 1, r[j - 1] + (a[i - 1] !== b[j - 1])); r = q; } return r[b.length]; }
export function similar(q) {
  const k = norm(q.trim()); if (k.length < 4) return []; const l = D.nations.filter(matches).map((n) => [n, Math.min(...[...n.name, ...n.endonym, ...n.aka].flatMap((x) => norm(x).split(/[\s/(),-]+/)).filter((w) => w.length > 3).map((w) => Math.min(apart(k, w), apart(k, w.slice(0, k.length)))))]), best = Math.min(...l.map((x) => x[1]));
  return best > (k.length < 5 ? 1 : 2) ? [] : l.filter((x) => x[1] === best).map((x) => x[0]).sort(byName).slice(0, 5);
}
export const people = () => D.nations.flatMap((n) => ((profile(n.id) || {}).people || []).map((p) => ({ n, p })));
/* obrazovka pro odkaz, který nikam nevede */
/* prázdný stav: kompas, jehož střelka hledá sever */
export const lost = () => `<div class="lost" aria-hidden="true">${['dial-' + S.lang, 'needle', 'case'].map((n) => `<img src="media/compass-${n}.webp?v=${V}" width="104" height="104" alt="">`).join('')}</div>`;
export const gone = () => ({ title: t('goneH'), html: `<div class="body top"><h2 class="big">${esc(t('goneH'))}</h2>${lost()}<p class="lead">${esc(t('goneP'))}</p><p><button type="button" class="btn" data-go="nations">${esc(t('goneB'))}</button></p></div>` });
/* rozmezí let se nikdy nezalomí; mezi dvěma čísly je pomlčka bez mezer, vedle slov s mezerami */
const range = (a, b) => (a != null && b != null ? `${a}\u2060–\u2060${b}` : `${a ?? t('before')} –\u2060 ${b ?? t('now')}`.replace(/ /g, '\u00a0'));
export const span = (T) => range(T.from, T.to);
export function period(n) { const f = n.terr.some((x) => x.from == null) ? null : Math.min(...n.terr.map((x) => x.from)), o = n.terr.some((x) => x.to == null) ? null : Math.max(...n.terr.map((x) => x.to)); return [f, o]; }
export const periodText = (n) => range(...period(n));
export const popNow = (n) => [...n.pop].reverse().find((p) => p.year >= 1990 && p.value > 0);

/* ---------- deník ---------- */
export const seen = () => store.get('seen', []);
/* otázka dne: číslo dne v místním čase; dny v řadě platí, když je poslední odpověď z dneška nebo ze včerejška */
export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
export const streak = () => { const d = store.get('daily', null); return d && d.d >= today() - 1 ? d.run : 0; };
export const favs = () => store.get('favs', []);
/* zápis do deníku: den a co člověk poprvé otevřel; n = národ, s = příběh, p = místo, c = osada */
export const jot = (k, id) => { const l = store.get('log', []); if (l.some((x) => x[1] === k && x[2] === id)) return; l.push([today(), k, id]); store.set('log', l); };
export const markSeen = (id) => { jot('n', id); const s = seen(); if (!s.includes(id)) { s.push(id); store.set('seen', s); emit('journal'); } };
export const toggleFav = (id) => { const f = favs(), i = f.indexOf(id); if (i < 0) f.push(id); else f.splice(i, 1); store.set('favs', f); emit('journal'); return i < 0; };

/* ---------- fotky ----------
   Skutečné fotky krajin popisuje data/land.json. Kreslené krajiny jsou v js/scene.js. */
export const headPic = (x = '') => `<img class="vp${x ? ' vf' : ''}" src="media/smith-head${x}.webp?v=${V}" alt="" width="1190" height="708">`;                  // hora z úvodu v záhlaví Objevuj
