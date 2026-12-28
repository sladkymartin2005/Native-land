/* Použití bez internetu: stažení a smazání aplikace a jednotlivých osad, výměna za novou verzi. Čte je sw.js.
   Nic se nestahuje samo: první stažení vždy spustí člověk. Seznam souborů, jejich otisky a velikosti vyrábí scripts/build_offline.py (data/offline.json). */
import { D, S, V, L, t, esc, nation, nName, byName, num, getJson, emit, on } from 'nl/core';
import { addView, rerender, current } from 'nl/panel';
import { icon, houseIcon } from 'nl/art';

const BOX = 'nl-offline', BASE = new URL('./', location.href.split('#')[0]).href, STATE = BASE + '~state';
export const able = () => 'caches' in window && 'serviceWorker' in navigator && isSecureContext;
const box = () => caches.open(BOX), key = (h, p) => BASE + '~/' + h + '/' + p;
let man = null, st = null, job = null, fail = '';                                   // seznam souborů, co je stažené, co se právě stahuje
const manifest = async () => (man ??= await getJson('data/offline.json'));
export const kept = () => !!st;
export async function saved() { if (!able()) return null; try { if (!await caches.has(BOX)) return st = null; const r = await (await box()).match(STATE); st = r ? await r.json() : null; } catch (e) { st = null; } return st; }

const phone = Math.min(screen.width, screen.height) < 700 || matchMedia('(pointer:coarse)').matches;
const filesOf = (packs) => { const o = {}; for (const p of packs) for (let i of p === 'app' ? man.app : man.camps[p] ?? []) { if (phone) i = man.light[i] ?? i; o[man.files[i][0]] = man.files[i]; } return o; };          // telefon si ukládá menší podklady, stejné jako při běžném načítání
const packsOf = (s) => (s ? s.packs : []), size = (o) => Object.values(o).reduce((a, f) => a + f[2], 0);
/* kolik by přidání balíčku ještě zabralo; společné soubory se počítají jen jednou */
const extra = (p) => size(filesOf([...new Set([...packsOf(st), p])])) - size(filesOf(packsOf(st)));
const frees = (p) => size(filesOf(packsOf(st))) - size(filesOf(packsOf(st).filter((x) => x !== p)));
const mb = (b) => { const v = b / 1e6; return (v < 10 ? v.toLocaleString(S.lang === 'en' ? 'en-US' : 'cs-CZ', { maximumFractionDigits: 1 }) : num(Math.round(v))) + ' MB'; };
const hash = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('');
const tell = () => { for (const r of [navigator.serviceWorker.controller]) r?.postMessage('state'); navigator.serviceWorker.getRegistration().then((r) => r?.active?.postMessage('state')).catch(() => {}); };

/* stáhne, co chybí, ověří otisk každého souboru a teprve potom přepne seznam na nový */
async function settle(packs, signal, report) {
  await manifest(); const b = await box(), want = filesOf(packs), have = new Set((await b.keys()).map((r) => r.url)), list = Object.values(want).filter((f) => !have.has(new URL(key(f[1], f[0])).href)); let left = size(Object.fromEntries(list.map((f) => [f[0], f]))), all = left, i = 0; report?.(0, all);
  const one = async () => {
    while (i < list.length) {
      const [p, h, n] = list[i++]; let ok = false;
      for (let k = 0; k < 3 && !ok; k++) {
        signal?.throwIfAborted(); if (k) await new Promise((r) => setTimeout(r, 700 * k)); let r;
        try { r = await fetch((p === 'index.html' ? './' : p) + '?v=' + V + (k ? '&o=' + Date.now() : ''), { signal, cache: k ? 'reload' : 'default' }); } catch (e) { if (signal?.aborted || k === 2) throw e; continue; }
        if (!r.ok) continue; const d = await r.arrayBuffer(); if (await hash(d) !== h) continue;
        await b.put(key(h, p), new Response(d, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream', 'Content-Length': String(d.byteLength) } })); ok = true;
      }
      if (!ok) throw Error('soubor ' + p); left -= n; report?.(all - left, all);
    }
  };
  await Promise.all(Array.from({ length: 8 }, one));
  const next = { v: man.v, tiles: man.tiles, packs, files: Object.fromEntries(Object.values(want).map((f) => [f[0], f[1]])) };
  await b.put(STATE, new Response(JSON.stringify(next), { headers: { 'Content-Type': 'application/json' } })); st = next; tell();
  const keep = new Set(Object.values(want).map((f) => new URL(key(f[1], f[0])).href)); keep.add(STATE); for (const r of await b.keys()) if (!keep.has(r.url)) await b.delete(r);
}
async function run(kind, packs) {
  if (job) return; fail = ''; const stop = new AbortController(); job = { kind, stop, done: 0, all: 0 }; paint();
  try {
    await navigator.serviceWorker.register('sw.js'); await navigator.storage?.persist?.().catch(() => {});
    let last = 0; await settle(packs, stop.signal, (a, b) => { job.done = a; job.all = b; const now = performance.now(); if (now - last > 120 || a === b) { last = now; meter(); } });
  } catch (e) { if (!stop.signal.aborted) { console.warn(e); fail = t(e?.name === 'QuotaExceededError' ? 'offFull' : 'offFail'); } }
  job = null; paint(); emit('offline');
}
const add = (p) => run(p, [...new Set([...packsOf(st).filter((x) => x !== p), 'app', ...(p === 'app' ? [] : p === 'all' ? Object.keys(man.camps) : [p])])]);
/* smazat jednu osadu, nebo všechno i s hlídačem připojení */
async function cut(p) { if (job) return; if (p === 'app') await drop(); else await settle(packsOf(st).filter((x) => x !== p)).catch(() => {}); paint(); emit('offline'); }
export async function drop() { job?.stop.abort(); st = null; try { await caches.delete(BOX); for (const r of await navigator.serviceWorker.getRegistrations()) if (r.scope === BASE) await r.unregister(); } catch (e) { /* nic uloženého */ } }
/* po vydání nové verze se na pozadí vymění jen změněné soubory; do té doby zůstává použitelná celá stará */
export async function renew() { if (!able() || !await saved() || st.v === V || !navigator.onLine) return; try { await manifest(); if (man.v !== V) return; await settle(st.packs.filter((p) => p === 'app' || man.camps[p])); emit('offline'); } catch (e) { man = null; } }

/* ---------- obrazovka „Bez internetu“ ---------- */
const paint = () => { if (current()?.name === 'offline') rerender(); };
const meter = () => { const m = document.querySelector('.off-now'); if (!m || !job) return; const k = job.all ? job.done / job.all : 0; m.querySelector('i').style.width = k * 100 + '%'; m.querySelector('small').textContent = t('offOf', mb(job.done), mb(job.all)); };
const now = () => `<div class="off-now" role="status"><b>${esc(t(job.kind === 'app' ? 'offRunApp' : 'offRunCamp', job.kind !== 'app' && job.kind !== 'all' ? nName(nation(job.kind)) : ''))}</b><span class="meter"><i style="width:${job.all ? job.done / job.all * 100 : 0}%"></i></span><small>${esc(t('offOf', mb(job.done), mb(job.all)))}</small><button type="button" class="btn line" data-off="stop">${esc(t('offStop'))}</button></div>`;
addView('offline', () => {
  if (!able()) return { title: t('offH'), html: `<div class="body top"><h2 class="big">${esc(t('offH'))}</h2><p>${esc(t('offNo'))}</p></div>` };
  if (!man) { Promise.all([manifest(), saved()]).then(paint, () => { fail = t('offNet'); const p = document.querySelector('.off-wait'); if (p) p.textContent = fail; }); return { title: t('offH'), html: `<div class="body top"><h2 class="big">${esc(t('offH'))}</h2><p class="note off-wait">${esc(t('offWait'))}</p></div>` }; }
  const mine = packsOf(st), has = mine.includes('app'), busy = job ? ' disabled' : '', camps = D.nations.filter((n) => man.camps[n.id]).sort(byName), done = camps.filter((n) => mine.includes(n.id)), rest = camps.filter((n) => !mine.includes(n.id));
  const line = (n, on_) => `<div class="off-row">${houseIcon(n.house)}<span><b>${esc(nName(n))}</b><small>${mb(on_ ? frees(n.id) : extra(n.id))}</small></span><button type="button" class="btn line" data-off="${on_ ? 'cut' : 'add'}" data-arg="${n.id}"${busy} aria-label="${esc(t(on_ ? 'offCut' : 'offGet') + ': ' + nName(n))}">${icon(on_ ? 'trash' : 'load')}</button></div>`;
  return { title: t('offH'), html: `<div class="body top"><h2 class="big">${esc(t('offH'))}</h2><p>${esc(t(has ? 'offHave' : 'offP', has ? mb(size(filesOf(mine))) : '', mine.length - 1))}</p>
    ${job ? now() : `${fail ? `<p class="note warn" role="alert">${esc(fail)}</p>` : ''}${has ? '' : `<button type="button" class="btn" data-off="add" data-arg="app">${icon('load')}<span>${esc(t('offApp', mb(extra('app'))))}</span></button>`}`}
    ${has ? `<section class="sec"><h3>${esc(t('offCamps'))}</h3><p class="note">${esc(t('offCampsP'))}</p>${done.length ? `<div class="off-list">${done.map((n) => line(n, 1)).join('')}</div>` : ''}
    ${rest.length ? `<button type="button" class="btn line" data-off="add" data-arg="all"${busy}>${icon('load')}<span>${esc(t('offAll', rest.length, mb(size(filesOf(['app', ...Object.keys(man.camps)])) - size(filesOf(mine)))))}</span></button><div class="off-list">${rest.map((n) => line(n)).join('')}</div>` : ''}</section>
    <p><button type="button" class="lnk" data-off="cut" data-arg="app"${busy}>${icon('trash')}<span>${esc(t('offDrop'))}</span></button></p>` : ''}
    <p class="note">${esc(t('offNote'))}</p></div>` };
});
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-off]'); if (!b) return; const { off, arg } = b.dataset; if (off === 'stop') job?.stop.abort(); else if (off === 'add') add(arg); else if (off === 'cut') cut(arg); });
