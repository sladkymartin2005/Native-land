/* Tisk: profil národa jako list pro výuku (mapa, údaje, text, otázky), ostatní obrazovky jako čistý text. */
import { S, D, L, t, esc, num, wide, span, nation, nName, profile, popNow } from 'nl/core';
import { current } from 'nl/panel';
import { HOUSES } from 'nl/strings';
import { discovery } from 'nl/shapes';

const paras = (x) => (x ? (Array.isArray(x) ? x : [x]).map((p) => `<p>${esc(p)}</p>`).join('') : ''), part = (h, b) => (b ? `<section><h2>${esc(h)}</h2>${b}</section>` : '');
function lesson(n) {
  const p = profile(n.id) || {}, pop = popNow(n), area = +(n.main.reduce((s, i) => s + n.terr[i].area, 0)).toPrecision(2), T = n.terr[n.main[0]];
  const facts = [[t('ownName'), L(n.endonym)], [t('fRegion'), L(D.regions[n.region].name)], [t('fFamily'), L(D.families[n.family].name)], [t('countries'), L(n.countries)], [t('dwelling'), L(HOUSES[n.house])], [t('fEco'), n.eco.map((e, i) => (i ? t('eco_' + e).toLowerCase() : t('eco_' + e))).join(', ')], [t('area'), `≈ ${wide(area)}`], [t('shTerr'), `${L(T.label)} (${span(T)})`], pop && [t('popToday'), `${pop.approx === false ? '' : '≈ '}${num(pop.value)} (${pop.year})`]].filter((x) => x && x[1]);
  return `<header><h1>${esc(nName(n))}</h1><p>${esc(n.own || '')}</p></header><div class="sh-top"><dl>${facts.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl><figure>${discovery([n.id], { quiet: true })}<figcaption>${esc(t('shMap'))}</figcaption></figure></div>
    <p class="sh-lead">${esc(L(n.text))}</p>${part(t('secHistory'), paras(p.history))}${part(t('secLand'), paras(p.land))}${part(t('secFood'), paras(p.food))}${part(t('secCulture'), paras(p.culture))}${part(t('secLang'), p.language && paras(p.language) + ((p.words || []).length ? `<p>${p.words.map(([w, m]) => `<b>${esc(w)}</b> ${esc(m)}`).join(' · ')}</p>` : ''))}
    ${part(t('secPeople'), (p.people || []).length && `<ul>${p.people.map(([a, b, c]) => `<li><b>${esc(a)}</b> (${esc(b)}): ${esc(c)}</li>`).join('')}</ul>`)}${part(t('secToday'), paras(p.today))}
    <section class="sh-q"><h2>${esc(t('shQ'))}</h2><ol>${t(n.era === 'living' ? 'shQs' : 'shQa').map((q) => `<li>${esc(q)}<i></i><i></i></li>`).join('')}</ol></section>
    ${(p.links || []).length ? `<p class="sh-src">${esc(t('shWeb'))}: ${p.links.map(([l, u]) => `${esc(l)}, ${esc(u.replace(/^https?:\/\/(www\.)?|\/$/g, ''))}`).join(' · ')}</p>` : ''}`;
}
/* ostatní obrazovky: opíše se obsah panelu bez tlačítek a obrázků */
function plain() { const v = document.getElementById('view').cloneNode(true); v.removeAttribute('id'); v.querySelectorAll('.lf,nav,textarea,input,select,svg,.scene,.vista,.acts,.trip-map,.jot,[hidden]').forEach((x) => x.remove()); return v.innerHTML; }
export function sheet() {
  let el = document.getElementById('sheet'); if (!el) { el = document.createElement('div'); el.id = 'sheet'; document.body.append(el); }
  const c = current(), n = c?.name === 'nation' && nation(c.arg);
  el.innerHTML = `${n ? lesson(n) : plain()}<footer>${esc(t('shFoot', new Intl.DateTimeFormat(S.lang === 'en' ? 'en-US' : 'cs-CZ', { dateStyle: 'long' }).format(new Date())))}<br>${esc(location.href.split('?')[0].split('#')[0] + (n ? '#' + n.id : ''))}</footer>`;
}
