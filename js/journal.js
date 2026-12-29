/* Cestovní deník: co a kdy člověk na mapě poznal a jeho vlastní poznámky. Všechno zůstává v tomto zařízení. */
import { S, D, L, t, esc, nation, nName, seen, favs, store, today, V } from 'nl/core';
import { addView } from 'nl/panel';
import { icon, PIGMENT } from 'nl/art';
import { nationPic, storyPic, landPic } from 'nl/scene';
import { placeIcon } from 'nl/ink';
import { discovery } from 'nl/shapes';
import { legalLine } from 'nl/legal';
import { row, card, cut, living } from 'nl/views';
import { questPic } from 'nl/quest';

const go = (name, arg) => `data-go="${name}" data-arg="${esc(arg)}"`;
const notes = () => store.get('notes', {});
/* den podle zvyku jazyka: „28. prosince 2026“, “December 28, 2026” */
const day = (d) => new Intl.DateTimeFormat(S.lang === 'en' ? 'en-US' : 'cs-CZ', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d * 864e5));

/* políčko na vlastní poznámku; zapisuje se samo při psaní */
export const noteBox = (k) => { const v = notes()[k] || ''; return `<details class="jot" id="jot"${v ? ' open' : ''}><summary>${icon('pen')}<b>${esc(t('jotH'))}</b>${icon('down')}</summary><textarea data-note="${esc(k)}" maxlength="1000" rows="4" aria-label="${esc(t('jotH'))}" placeholder="${esc(t('jotPh'))}">${esc(v)}</textarea><small>${esc(t('jotP'))}</small></details>`; };
document.addEventListener('input', (e) => { const k = e.target.dataset?.note; if (!k) return; const n = notes(), v = e.target.value; if (v.trim()) n[k] = v; else delete n[k]; store.set('notes', n); });
export function openNote() { const b = document.getElementById('jot'); if (!b) return; b.open = true; const f = b.querySelector('textarea'); f.focus({ preventScroll: true }); b.scrollIntoView({ block: 'center' }); }

/* jeden zápis: obrázek, jméno, co to je a kde */
const KIND = {
  n: (id) => { const n = nation(id); return n && { pig: n.region, go: go('nation', id), pic: nationPic(n), name: nName(n), sub: L(D.regions[n.region].name) }; },
  s: (id) => { const s = D.stories.find((x) => x.id === id); return s && { pig: s.region || nation((s.nations || [])[0])?.region, go: go('story', id), pic: storyPic(s), name: L(s.title), sub: t('jotS') }; },
  p: (id) => { const p = D.places.find((x) => x.id === id); return p && { pig: nation(p.nations[0])?.region, go: go('spot', id), pic: `<span class="jl-i">${placeIcon(p.k)}</span>`, name: L(p.n), sub: t('pl_' + p.k) }; },
  q: (id) => { const q = D.quests.find((x) => x.id === id); return q && !S.noFly && { pig: q.r, go: go('quest', id), pic: questPic(id), name: L(q.n), sub: t('jotQ') }; },
  c: (id) => { const n = nation(id), c = D.camps?.[id]; return n && c && { pig: n.region, href: '#camera/' + id, pic: `<img src="media/eve/${id}.webp?v=${V}" width="448" height="280" alt="" loading="lazy" decoding="async">`, name: L(c.n).split(' · ')[0], sub: `${t('jotC')}, ${nName(n)}` }; },
};
function entry([, k, id], N) {
  const x = KIND[k]?.(id); if (!x) return ''; const in_ = `<span class="jl-p">${x.pic}</span><span class="jl-t"><b>${esc(x.name)}</b><small>${esc(x.sub)}</small></span>`, note = N[k + ':' + id];
  return `<li style="--pig:${PIGMENT[x.pig]?.c || 'var(--ink2)'}">${x.href ? `<a class="jl" href="${x.href}">${in_}</a>` : `<button type="button" class="jl" ${x.go}>${in_}</button>`}${note ? `<p class="jl-n">${esc(note)}</p>` : ''}</li>`;
}
function log() {
  const l = store.get('log', []), has = new Set(l.map((x) => x[1] + x[2])), N = notes();
  const old = [...seen().map((id) => [0, 'n', id]), ...store.get('read', []).map((id) => [0, 's', id]), ...store.get('spots', []).map((id) => [0, 'p', id])].filter((x) => !has.has(x[1] + x[2]));
  let h = '', d = -1; for (const x of [...l].reverse().concat(old.reverse())) { const e = entry(x, N); if (!e) continue; if (x[0] !== d) { d = x[0]; h += `<li class="jl-d"><h4>${esc(d ? (d === today() ? `${t('jotToday')}, ${day(d)}` : day(d)) : t('jotOld'))}</h4></li>`; } h += e; }
  return h ? `<ol class="log cut" data-cut="12">${h}</ol>` : `<p class="note">${esc(t('jotNone'))}</p>`;
}

addView('journal', () => {
  const s = seen(), f = favs(), total = D.nations.length, k = s.filter((x) => nation(x)).length, best = store.get('best', null), next = living().filter((n) => !s.includes(n.id)).slice(0, 6);
  const known = (key, l) => store.get(key, []).filter((id) => l.some((x) => x.id === id)).length, nums = [[k, total, 'cNations'], [known('read', D.stories), D.stories.length, 'cStories'], [known('spots', D.places), D.places.length || 173, 'cPlaces']];
  return { title: t('journalH'), tab: 'journal', hero: true, after: cut, html: `<header class="xh jh"><h2 class="big">${esc(t('journalH'))}</h2><p>${esc(t('journalP'))}</p><dl>${nums.map(([a, b, l]) => `<div><dt>${esc(t(l))}<span class="meter"><i style="width:${Math.min(100, a / b * 100)}%"></i></span></dt><dd>${a}<small> / ${b}</small></dd></div>`).join('')}</dl></header>
    <figure class="dmap">${discovery(s)}<figcaption>${esc(t('dmapP'))}</figcaption></figure>
    <div class="body"><section class="sec logs"><h3>${esc(t('logH'))}</h3>${log()}</section>
    <section class="sec"><h3>${esc(t('favH'))}</h3>${f.length ? `<div class="rows">${f.map(nation).filter(Boolean).map((n) => row(n)).join('')}</div>` : `<p class="note">${esc(t('favNone'))}</p>`}</section>
    <section class="sec"><h3>${esc(t('landsJ'))}</h3></section>
    <div class="jr">${Object.keys(D.regions).map((r) => { const l = D.nations.filter((n) => n.region === r), a = l.filter((n) => s.includes(n.id)).length; return `<button type="button" ${go('region', r)} class="${a ? '' : 'none'}" style="--pig:${PIGMENT[r].c};--pig-deep:${PIGMENT[r].deep};--f:${(a / l.length) * 100}%"><span class="jp">${landPic(r)}</span><b>${esc(L(D.regions[r].name))}</b><small>${a} / ${l.length}</small></button>`; }).join('')}</div>
    ${next.length ? `<section class="sec bleed"><h3>${esc(t('nextH'))}</h3><div class="hs ncards">${next.map((n) => card(n)).join('')}</div></section>` : ''}
    ${best != null ? `<p class="note">${esc(t('best', best))}</p>` : ''}
    ${k || f.length || store.get('log', []).length ? `<p><button type="button" class="lnk" data-act="reset">${icon('close')}${esc(t('resetJ'))}</button></p>` : ''}</div>${legalLine()}` };
});
