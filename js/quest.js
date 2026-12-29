/* Výpravy: let orla podle indicií ke skutečným místům. Texty jsou v content/quests.txt (scripts/build_quests.py → data/quests.json), co místo znamená, se bere z data/places.json.
   Tady jsou obrazovky v panelu a průvodce, který běží při letu (follow; volá ho js/fly.js). Nesbírá se nic: jen se pamatuje, kde výprava skončila, aby se dalo pokračovat. */
import { S, D, L, t, esc, far, gone, store, jot, V } from 'nl/core';
import { addView } from 'nl/panel';
import { icon, PIGMENT, eagleMark } from 'nl/art';
import { placeIcon } from 'nl/ink';

const PI = Math.PI, get = (id) => D.quests.find((q) => q.id === id), spot = (id) => D.places.find((p) => p.id === id), saved = () => store.get('quests', {}), at = (q) => Math.min(q.s.length, saved()[q.id] | 0);
const keep = (q, i) => store.set('quests', { ...saved(), [q.id]: i });
const go = (name, arg) => `data-go="${name}" data-arg="${esc(arg)}"`, pig = (r) => `--pig:${PIGMENT[r].c};--pig-deep:${PIGMENT[r].deep}`;
const shot = (id, big) => `<img class="scene" src="media/fly/${big ? '' : 's/'}${id}.webp?v=${V}" width="${big ? 1200 : 640}" height="${big ? 750 : 400}" alt="" ${big ? '' : 'loading="lazy" '}decoding="async">`;
export const questPic = (id) => shot(id);

/* ---------- v panelu ---------- */
const state = (q) => { const i = at(q); return i >= q.s.length ? t('qsDone') : i ? t('qsAt', i + 1, q.s.length) : t('qsN', q.s.length); };
const card = (q) => `<button type="button" class="tale wide" ${go('quest', q.id)} style="${pig(q.r)}">${shot(q.id)}<span class="tt"><b>${esc(L(q.n))}</b><small>${esc(L(q.x))}</small><small class="k">${esc(state(q))}</small></span></button>`;
export const flySection = () => (!D.quests.length || S.noFly ? '' : `<section class="blk flyb"><div class="pad"><h3>${esc(t('flyH'))}</h3>
  <button type="button" class="flyc" data-act="fly">${shot('let', true)}<span class="flyt"><span class="flyo">${eagleMark()}${esc(t('flyGo'))}</span><small>${esc(t('flyP'))}</small></span></button>
  <h4 class="qh">${esc(t('qsH'))}</h4><p class="note">${esc(t('qsP'))}</p></div><div class="hs tales">${[...D.quests].sort((a, b) => (at(a) >= a.s.length) - (at(b) >= b.s.length)).map(card).join('')}</div></section>`);
addView('quest', (id) => {
  const q = get(id); if (!q || S.noFly) return gone(); const i = at(q), n = q.s.length, end = i >= n, found = q.s.slice(0, i).map(([p]) => spot(p));
  return { title: L(q.n), tab: 'explore', hero: true, pig: PIGMENT[q.r], html: `<header class="hero" data-mini>${shot(q.id, true)}<div class="hero-t go"><div><h2>${esc(L(q.n))}</h2><p>${esc(state(q))}</p></div><button type="button" class="btn" data-act="quest" data-arg="${q.id}">${icon('play')}<span>${esc(t(end ? 'qsAgain' : i ? 'qsOn' : 'qsGo'))}</span></button></div></header>
    <div class="body" data-mini><p class="lead">${esc(L(q.x))}</p></div><div class="body">
    ${found.length ? `<section class="sec"><h3>${esc(t(end ? 'qsAll' : 'qsFound'))}</h3><div class="rows">${found.map((p) => `<button type="button" class="row" ${go('spot', p.id)}><span class="tile plain">${placeIcon(p.k)}</span><span class="nm"><b>${esc(L(p.n))}</b><small>${esc(t('pl_' + p.k))}</small></span></button>`).join('')}</div>${i < n ? `<p class="note">${esc(t('qsLeft', n - i))}</p>` : ''}</section>` : ''}
    <p class="note">${esc(t('qsHow'))}</p>${i && !end ? `<p><button type="button" class="lnk" data-act="request" data-arg="${q.id}">${icon('reset')}${esc(t('qsAgain'))}</button></p>` : ''}</div>` };
});
export const restart = (id) => keep(get(id), 0);

/* ---------- při letu ---------- */
const WAYS = [['Na sever', 'North'], ['Na severovýchod', 'Northeast'], ['Na východ', 'East'], ['Na jihovýchod', 'Southeast'], ['Na jih', 'South'], ['Na jihozápad', 'Southwest'], ['Na západ', 'West'], ['Na severozápad', 'Northwest']];
export const FOUND = 8500;                                                  // jak blízko (v metrech) stačí přiletět
export function follow(id, box, say) {
  const q = get(id); if (!q) return null; let i = at(q), mode = 'seek', hint = false, line = ''; if (i >= q.s.length) keep(q, i = 0);
  const start = i ? spot(q.s[i - 1][0]).p : q.from, n = q.s.length, turn = i ? null : q.to * PI / 180;
  const head = (small, big) => `<button type="button" class="sc-h" data-q="fold" aria-expanded="true"><span><small>${esc(small)}</small><b>${esc(big)}</b></span>${icon('down')}</button>`, act = (k, l, c = 'line') => `<button type="button" class="btn ${c}" data-q="${k}">${esc(l)}</button>`;
  function show() {
    line = ''; box.classList.remove('fold'); const p = spot((q.s[mode === 'seek' ? i : Math.max(0, i - 1)] || q.s[n - 1])[0]);
    if (mode === 'seek') box.innerHTML = `${head(L(q.n), t('qsClue', i + 1, n))}<div class="sc-b"><p>${esc(L(q.s[i][1]))}</p>${hint ? '<p class="sc-way" role="status"></p>' : act('hint', t('qsHint'))}</div>`;
    else if (mode === 'found') box.innerHTML = `${head(t('qsHere'), L(p.n))}<div class="sc-b"><p class="sc-k">${placeIcon(p.k)}${esc(t('pl_' + p.k))}</p><p>${esc(L(p.x))}</p>${act('next', t(i < n ? 'qsNext' : 'qsFin'), 'sun')}</div>`;
    else box.innerHTML = `${head(L(q.n), t('qsDone'))}<div class="sc-b"><p>${esc(t('qsBye', n))}</p><div class="sc-a">${act('home', t('qsHome'), 'sun')}${act('free', t('qsFree'))}</div></div>`;
    box.hidden = false;
  }
  show();
  return {
    start, turn, get aim() { return mode === 'seek' ? q.s[i][0] : null; }, get here() { return mode === 'found' ? q.s[i - 1][0] : null; }, get known() { return q.s.slice(0, i).map((x) => x[0]); }, get hint() { return hint && mode === 'seek'; }, get end() { return mode === 'end'; }, get over() { return mode === 'free'; },
    /* d = vzdálenost v metrech, b = směr v radiánech od severu; vrátí true ve chvíli, kdy je místo na dohled */
    look(d, b) {
      if (mode !== 'seek') return false;
      if (d < FOUND) { const p = q.s[i][0]; jot('p', p); const v = store.get('spots', []); if (!v.includes(p)) store.set('spots', [...v, p]); i++; keep(q, i); mode = 'found'; hint = false; show(); return true; }
      if (hint) { const s = t('qsWay', L(WAYS[Math.round(((b / PI * 4) % 8 + 8) % 8) % 8]), far(d / 1000)); if (s !== line) { line = s; const e = box.querySelector('.sc-way'); if (e) e.textContent = s; } }
      return false;
    },
    tap(k) {
      if (k === 'fold') { const f = box.classList.toggle('fold'); box.querySelector('.sc-h').setAttribute('aria-expanded', !f); }
      else if (k === 'hint') { hint = true; show(); }
      else if (k === 'next') { if (i < n) { mode = 'seek'; } else { mode = 'end'; jot('q', q.id); } show(); say?.(mode); }
      else if (k === 'free') { mode = 'free'; box.hidden = true; say?.(mode); }
      else if (k === 'home') say?.('home');
    },
  };
}
