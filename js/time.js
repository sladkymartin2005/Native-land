/* Časová osa: doplněk, který se ukáže jen v režimu „V čase“. Sama se nespouští. */
import { S, D, L, t, $, esc, on, emit, YEAR_MIN, YEAR_MAX, calm } from 'nl/core';
import { icon } from 'nl/art';
import { layout } from 'nl/panel';

const ERAS = [[1000, 'era1', '#2c7b55'], [1492, 'era2', '#d97a14'], [1776, 'era3', '#b3213d'], [1890, 'era4', '#7c3f8b'], [1968, 'era5', '#0f918b']];
let playing = false, raf = 0, acc = 0, last = 0, speed = 1, count = 0;
const pct = (y) => ((y - YEAR_MIN) / (YEAR_MAX - YEAR_MIN)) * 100;
export const eraAt = (y) => [...ERAS].reverse().find((e) => y >= e[0]);

export function renderTime() {
  const el = $('timebar');
  el.innerHTML = `<div class="tb-top"><button type="button" id="tplay" aria-label="${esc(t('play'))}">${icon(playing ? 'pause' : 'play')}</button>
      <div class="tb-y"><output id="tyear" for="trange">${S.year}</output><p><b id="tera"></b><small id="tcount"></small></p></div>
      <button type="button" class="rnd" data-ev="-1" aria-label="${esc(t('prevEv'))}">${icon('back')}</button><button type="button" class="rnd" data-ev="1" aria-label="${esc(t('nextEv'))}">${icon('next')}</button>
      <button type="button" id="tspeed" aria-label="${esc(t('speed'))}">${speed}×</button></div>
    <div class="tb-line"><div class="tb-eras">${ERAS.map((e, i) => `<i style="left:${pct(e[0])}%;width:${pct(ERAS[i + 1] ? ERAS[i + 1][0] : YEAR_MAX) - pct(e[0])}%;background:${e[2]}"></i>`).join('')}</div>
      <input type="range" id="trange" min="${YEAR_MIN}" max="${YEAR_MAX}" value="${S.year}" aria-label="${esc(t('year'))}">
      <div class="tb-ticks">${[1000, 1200, 1400, 1600, 1800, 2000].map((y) => `<span style="left:${pct(y)}%">${y}</span>`).join('')}</div></div>
    <p class="tb-ev" id="tev" hidden></p>`;
  $('tplay').onclick = () => (playing ? stop() : play());
  $('trange').oninput = (e) => { stop(); setYear(+e.target.value); };
  $('tspeed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; $('tspeed').textContent = speed + '×'; };
  el.querySelectorAll('[data-ev]').forEach((b) => { b.onclick = () => jump(+b.dataset.ev); });
  paint();
}
function paint() {
  const r = $('trange'); if (!r) return;
  $('tyear').textContent = S.year; r.value = S.year; r.style.setProperty('--p', pct(S.year) + '%');
  $('tera').textContent = t(eraAt(S.year)[1]); $('tcount').textContent = t('onMapN', count);
}
let evT = 0;
function say(e) { const el = $('tev'); if (!el) return; el.innerHTML = `<b>${e.y}</b> ${esc(L(e.t))}`; el.hidden = false; clearTimeout(evT); evT = setTimeout(() => { el.hidden = true; }, 5200); }
export function setYear(y, quiet) {
  y = Math.max(YEAR_MIN, Math.min(YEAR_MAX, Math.round(y))); const was = S.year; if (y === was && !quiet) return; S.year = y;
  if (playing) { const e = D.events.filter((x) => x.y > was && x.y <= y).pop(); if (e) say(e); }
  emit('year'); emit('changed'); paint();
}
function jump(d) { stop(); const ys = D.events.filter((e) => (d > 0 ? e.y > S.year : e.y < S.year)); const e = d > 0 ? ys[0] : ys[ys.length - 1]; if (e) { setYear(e.y); say(e); emit('eventfocus', e); } }
export function play() {
  if (S.year >= YEAR_MAX) setYear(YEAR_MIN);
  playing = true; $('tplay').innerHTML = icon('pause'); $('tplay').setAttribute('aria-label', t('pause')); last = performance.now(); acc = 0;
  const step = (now) => { if (!playing) return; acc += ((now - last) / 1000) * 12 * speed; last = now; if (acc >= 1) { const k = Math.floor(acc); acc -= k; setYear(S.year + k); } if (S.year >= YEAR_MAX) return stop(); raf = requestAnimationFrame(step); };
  raf = requestAnimationFrame(step);
}
export function stop() { if (!playing) return; playing = false; cancelAnimationFrame(raf); const b = $('tplay'); if (b) { b.innerHTML = icon('play'); b.setAttribute('aria-label', t('play')); } }
export function setMode(m) {
  S.mode = m; if (m !== 'time') stop();
  document.body.dataset.mode = m; $('timebar').hidden = m !== 'time';
  if (m === 'time') renderTime();
  document.querySelectorAll('#modes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  layout(); emit('mode'); emit('changed');
}
on('mapcount', (n) => { count = n; const el = $('tcount'); if (el) el.textContent = t('onMapN', n); });
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
