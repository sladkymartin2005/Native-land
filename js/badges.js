/* Odznaky a postup: počítají se z deníku v tomto zařízení (otevřené národy, výpravy, zvířata, místa, kvíz, otázka dne). */
import { S, D, L, t, esc, store, seen, nation } from 'nl/core';
import { PIGMENT, houseIcon, eagleMark } from 'nl/art';
import { beast } from 'nl/ink';

export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const known = (k, list) => store.get(k, []).filter((id) => list.some((x) => x.id === id)).length;
export const count = {
  nations: () => seen().filter((id) => nation(id)).length, stories: () => known('read', D.stories), animals: () => known('fauna', D.fauna), places: () => known('spots', D.places),
  best: () => store.get('best', 0) || 0, run: () => (store.get('daily', null) || {}).best || 0,
};
/* dny v řadě: platí, když je poslední odpověď z dneška nebo ze včerejška */
export const streak = () => { const d = store.get('daily', null); return d && d.d >= today() - 1 ? d.run : 0; };

const NIGHT = '#17383b', EMBER = '#c9582a', MAIZE = '#d99a12', FOREST = '#2f6338', PLUM = '#6d3f86', LAKE = '#22587f';
/* id, [název], [za co], obrázek, barva, kolik je potřeba, jak se počítá */
const LIST = [
  ['first', ['První stopy', 'First tracks'], ['5 národů v deníku', '5 nations in the journal'], 'deer', FOREST, 5, count.nations],
  ['half', ['Půl kontinentu', 'Half the continent'], ['36 národů v deníku', '36 nations in the journal'], 'horse', EMBER, 36, count.nations],
  ['all', ['Celý kontinent', 'The whole continent'], ['Všechny národy v deníku', 'Every nation in the journal'], 'EAGLE', NIGHT, () => D.nations.length, count.nations],
  ['story', ['Na cestě', 'On the trail'], ['Dokončená výprava', 'One story finished'], 'salmon', LAKE, 1, count.stories],
  ['story5', ['Pět výprav', 'Five journeys'], ['5 dokončených výprav', '5 stories finished'], 'caribou', EMBER, 5, count.stories],
  ['stories', ['Všechny výpravy', 'Every journey'], ['Všechny příběhy do konce', 'Every story to the end'], 'turtle', FOREST, () => D.stories.length, count.stories],
  ['track', ['Stopař', 'Tracker'], ['5 zvířat nalezených na mapě', '5 animals found on the map'], 'wolf', NIGHT, 5, count.animals],
  ['tracks', ['Všechna zvířata', 'Every animal'], ['Každé zvíře na mapě', 'Every animal on the map'], 'bison', EMBER, () => D.fauna.length || 27, count.animals],
  ['spot10', ['Deset míst', 'Ten places'], ['10 navštívených míst na mapě', '10 places visited on the map'], 'elk', PLUM, 10, count.places],
  ['spot50', ['Padesát míst', 'Fifty places'], ['50 navštívených míst na mapě', '50 places visited on the map'], 'condor', LAKE, 50, count.places],
  ['quiz', ['Bez chyby', 'Not one mistake'], ['8 z 8 v kvízu Od všeho něco', '8 of 8 in the mixed quiz'], 'coyote', MAIZE, 8, count.best],
  ['run3', ['Tři dny v řadě', 'Three days running'], ['Otázka dne 3 dny za sebou', 'Daily question 3 days in a row'], 'beaver', FOREST, 3, count.run],
  ['run7', ['Týden v řadě', 'A week running'], ['Otázka dne 7 dní za sebou', 'Daily question 7 days in a row'], 'grizzly', PLUM, 7, count.run],
  ['run30', ['Měsíc v řadě', 'A month running'], ['Otázka dne 30 dní za sebou', 'Daily question 30 days in a row'], 'muskox', NIGHT, 30, count.run],
];
const regionHouse = (r) => { const c = {}; D.nations.filter((n) => n.region === r).forEach((n) => { c[n.house] = (c[n.house] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0]; };
export function badges() {
  const lands = Object.keys(D.regions).map((r) => { const ns = D.nations.filter((n) => n.region === r), s = seen(); return { id: 'r-' + r, land: r, name: D.regions[r].name, how: null, art: houseIcon(regionHouse(r)), color: PIGMENT[r].soft, rim: PIGMENT[r].c, of: ns.length, n: ns.filter((n) => s.includes(n.id)).length }; });
  const deeds = LIST.map(([id, name, how, a, color, of, fn]) => { const f = D.fauna.find((x) => x.id === a); return { id, name, how, art: a === 'EAGLE' ? eagleMark() : f ? beast(f) : '', color, rim: color, of: typeof of === 'function' ? of() : of, n: fn() }; });
  return [...deeds, ...lands].map((b) => ({ ...b, n: Math.min(b.n, b.of), got: b.of > 0 && b.n >= b.of }));
}
export const medal = (b) => `<span class="medal${b.got ? ' got' : ''}${b.land ? ' land-m' : ''}" style="--m:${b.color};--rim:${b.rim}">${b.art}</span>`;
export const badgeCell = (b) => `<li>${medal(b)}<b>${esc(L(b.name))}</b><small>${b.got ? esc(b.how ? L(b.how) : t('allOfLand')) : `${esc(b.how ? L(b.how) : t('allOfLand'))}<br>${b.n} / ${b.of}`}</small></li>`;

/* nově získané odznaky; při úplně první kontrole se jen zapíše, co už deník splňuje */
export function fresh() {
  const got = badges().filter((b) => b.got), had = store.get('badges', null), news = had ? got.filter((b) => !(b.id in had)) : [];
  if (!had || news.length) store.set('badges', { ...(had || {}), ...Object.fromEntries(got.filter((b) => !had || !(b.id in had)).map((b) => [b.id, today()])) });
  return news;
}
