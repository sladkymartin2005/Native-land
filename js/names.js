/* Co znamenají jména na mapě: seznam, karta jména a pruh, kterým se významy na mapě vypnou. Data: content/names.txt → data/placenames.json. */
import { gone, S, D, L, $, t, esc, nation, norm, dist, num, isPhone, on } from 'nl/core';
import { addView, setDetent, current } from 'nl/panel';
import { icon } from 'nl/art';
import * as map from 'nl/map';

const KINDS = ['state', 'river', 'lake', 'mount', 'city', 'site'];
const go = (name, arg) => `data-go="${name}"${arg == null ? '' : ` data-arg="${esc(arg)}"`}`;
/* překlad patří do uvozovek; věta jako „podle národa Kansů“ ne */
const plain = (x) => x.c === 'nezname' || x.c === 'smysleno' || /^(podle|původ|výklad)/.test(x.m[0]);
const quote = (x) => (plain(x) ? L(x.m) : S.lang === 'en' ? `“${L(x.m)}”` : `„${L(x.m)}“`);
const doubt = (x) => (x.c === 'ok' ? '' : `<i class="dbt">${esc(t('nmc_' + x.c))}</i>`);
export const nameRow = (x, sub) => `<button type="button" class="row nmr" ${go('name', x.id)}><span class="nm"><b>${esc(L(x.n))}</b><small>${esc(sub || quote(x))}</small></span>${doubt(x)}</button>`;
export const nameSaid = (x) => `<button type="button" class="row nmr" ${go('name', x.id)}><span class="nm"><b>${esc(quote(x))}</b><small>${esc(t('nmWhat'))}</small></span>${doubt(x)}${icon('next')}</button>`;
/* jméno obce nebo místa, které má v seznamu svůj význam */
export const meaningOf = (name, p) => { const k = norm(name).replace(/[^a-z]/g, ''); return D.means.find((x) => dist(x.p, p) < (x.k === 'state' ? 0 : 60) && x.n.some((n) => norm(n).replace(/[^a-z]/g, '') === k)); };
export const meanings = (k) => D.means.filter((x) => x.n.some((n) => (' ' + norm(n)).includes(' ' + k)));            // jen začátky slov: „nav“ nemá najít Nunavut ani Cuernavaku
/* ukázka do Objevuj: každý den jiná čtveřice */
export function nameSample() {
  const l = D.means.filter((x) => x.c === 'ok' && !plain(x) && L(x.m).length < 32), d = Math.floor(Date.now() / 864e5), out = [];
  for (let i = 0; out.length < 4 && i < l.length; i++) { const x = l[(d * 7 + i * 37) % l.length]; if (!out.includes(x) && !out.some((y) => y.k === x.k && x.k !== 'city')) out.push(x); }
  return out;
}

addView('names', (k) => ({
  title: t('nmH'), tab: 'explore', html: `<div class="body top"><h2 class="big">${esc(t('nmH'))}</h2><p>${esc(t('nmP'))}</p>
    <button type="button" class="btn" data-act="means">${icon('layers')}${esc(t('nmMap'))}</button>
    <div class="chips kinds">${KINDS.map((x) => `<button type="button" class="chip${k === x ? ' on' : ''}" ${go('names', k === x ? null : x)}>${esc(t('nm_' + x))}</button>`).join('')}</div>
    ${KINDS.filter((x) => !k || x === k).map((x) => { const l = D.means.filter((q) => q.k === x).sort((a, b) => L(a.n).localeCompare(L(b.n), S.lang)); return `<h4 class="gh">${esc(t('nm_' + x))}<i>${l.length}</i></h4><div class="rows">${l.map((q) => nameRow(q)).join('')}</div>`; }).join('')}
    <p class="note">${esc(t('nmSrc'))}</p></div>`,
}));
addView('name', (id) => {
  const x = D.means.find((q) => q.id === id); if (!x) return gone();
  const ns = x.nations.map(nation).filter(Boolean), near = D.means.filter((q) => q !== x).map((q) => ({ q, d: dist(q.p, x.p) })).sort((a, b) => a.d - b.d).slice(0, 4);
  return { title: L(x.n), tab: 'explore', html: `<div class="body top" data-mini><p class="evk">${esc(t('nmk_' + x.k))}</p><h2 class="big">${esc(L(x.n))}</h2><p class="mean">${esc(quote(x))}</p></div>
    <div class="body"><dl class="kv">${x.o ? `<div><dt>${esc(t('nmOrig'))}</dt><dd lang="und">${esc(x.o)}</dd></div>` : ''}${x.l ? `<div><dt>${esc(t('nmLang'))}</dt><dd>${esc(L(x.l))}</dd></div>` : ''}<div><dt>${esc(t('nmSure'))}</dt><dd>${esc(t('nms_' + x.c))}</dd></div></dl>
    ${x.t ? `<p>${esc(L(x.t))}</p>` : ''}<p class="exts"><a class="ext" href="${esc(x.s[1])}" target="_blank" rel="noopener">${esc(t('nmSource'))}: ${esc(x.s[0])}${icon('link')}</a></p>
    ${ns.length ? `<div class="rows">${ns.map((n) => `<button type="button" class="row" ${go('nation', n.id)}><span class="nm"><b>${esc(L(n.name))}</b><small>${esc(t('nmNation'))}</small></span></button>`).join('')}</div>` : ''}
    <section class="sec"><h3>${esc(t('nmNear'))}</h3><div class="rows">${near.map(({ q }) => nameRow(q)).join('')}</div></section><button type="button" class="btn line" ${go('names')}>${esc(t('nmAll', D.means.length))}</button></div>` };
});

/* významy na mapě: zapnuté ručně, nebo dokud je otevřený seznam či karta jména */
function bar() {
  let b = $('meanbar'); const v = map.layerOn('means');
  if (!v) { b?.remove(); return; }
  if (!b) { $('top').insertAdjacentHTML('beforeend', '<button type="button" id="meanbar" data-act="unmean"></button>'); b = $('meanbar'); }
  b.innerHTML = `${esc(t('nmBar'))}${icon('close')}`; b.setAttribute('aria-label', t('nmOff'));
}
export function setMeans(v) { map.setLayer('means', v); if (v && isPhone() && current()) setDetent('closed'); bar(); }
on('route', (c) => map.meansNow(!!c && (c.name === 'names' || c.name === 'name'))); on('closed', () => map.meansNow(false)); on('means', bar);
