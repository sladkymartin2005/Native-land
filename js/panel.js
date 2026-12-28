/* Panel: na telefonu na výšku výsuvný list se třemi polohami, jinak pevný sloupec vlevo. */
import { $, S, on, emit, isPhone, calm, esc, t, tidy } from 'nl/core';
import { icon } from 'nl/art';
import { setPad } from 'nl/map';

const P = () => $('panel'), B = () => $('view');
let det = 'closed', y = 0, pos = 0, sections = [], highlighted = null;
function highlightSection() {
  if (!sections.length) return;
  const edge = B().getBoundingClientRect().top + 136 * big();
  const active = sections.filter(([section]) => section.getBoundingClientRect().top <= edge).at(-1)?.[1];
  if (active === highlighted) return;
  highlighted?.removeAttribute('aria-current');
  highlighted = active;
  if (active) {
    active.setAttribute('aria-current', 'location');
    const bar = active.parentElement;
    bar.scrollTo({ left: active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2, behavior: calm() ? 'instant' : 'smooth' });
  }
}
export const stack = [];
const views = {};
export const addView = (name, fn) => { views[name] = fn; };
export const detent = () => det;

/* ---------- rozměry ---------- */
/* Míry obrazovky se zjišťují jen při změně velikosti nebo jazyka. Ptát se na ně při každém otevření by nutilo prohlížeč přepočítat celou stránku. */
let M = null;
const room = () => M ??= { h: innerHeight, tabs: isPhone() ? $('tabs').offsetHeight : 0, top: Math.max(10, parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0), rail: $('tabs').offsetWidth, panel: P().offsetWidth, peek: $('peek').offsetHeight || 66 };
export const remeasure = () => { M = null; };
const tabsH = () => room().tabs;
const fullH = () => room().h - room().tabs - room().top - 2;
const big = () => [1, 1.14, 1.3][document.documentElement.dataset.size] || 1;                 // zvětšené písmo v panelu, stejná čísla jsou ve style.css
function miniH() { const v = B(); let h = 0; for (const el of v.querySelectorAll(':scope > [data-mini]')) h += el.offsetHeight * big(); return Math.min(Math.max(150, h), room().h * 0.6); }
const visible = (d) => (d === 'closed' ? 0 : d === 'mini' ? miniH() : d === 'half' ? Math.round(room().h * 0.52) : fullH());
export function layout(move = true) {
  const phone = isPhone(), p = P(), root = document.documentElement;
  document.body.classList.toggle('phone', phone); document.body.dataset.det = det;
  if (phone) {
    const H = fullH(); p.style.height = H + 'px';
    y = det === 'closed' ? H + 40 : H - visible(det);
    p.style.transform = `translateY(${y}px)`;
    root.style.setProperty('--sheet', visible(det) + 'px');
  } else { p.style.height = ''; p.style.transform = ''; root.style.setProperty('--sheet', '0px'); }
  const tb = $('timebar'), th = tb.hidden ? 0 : tb.offsetHeight + 10;
  if (document.body.classList.contains('map-only')) setPad({ left: 0, right: 0, top: 0, bottom: 0 }, move);
  else if (phone) setPad({ top: det === 'half' ? 62 : 108, bottom: tabsH() + (det === 'closed' ? ($('peek').hidden ? 14 : room().peek + 22) : Math.min(visible(det), Math.round(room().h * 0.52))) + th, left: 0, right: det === 'mini' ? 44 : 0 }, move);
  else {
    const rail = room().rail, left = det === 'closed' ? rail : rail + room().panel;
    // Při přeletu ještě není vidět panel. Zachováme přiblížení a vycentrujeme glóbus pod orlem.
    const inset = document.body.classList.contains('at-intro') ? (left + 10) / 2 : 0;
    setPad({ top: innerHeight < 500 ? 56 : 76, bottom: 16 + th, left: inset || left, right: inset || 10 }, move);
  }
}
/* doběh po puštění prstu naváže na jeho rychlost: rychlý tah dosedne dřív, pomalý klidněji */
let back0 = 0;
function glide(way, speed) { const ms = Math.max(200, Math.min(460, speed > .15 ? 2.2 * way / speed : 400)); P().style.setProperty('--dur', ms + 'ms'); clearTimeout(back0); back0 = setTimeout(() => P().style.removeProperty('--dur'), ms + 60); }
export function setDetent(d, move = true) {
  const was = det; det = isPhone() || d === 'closed' ? d : 'full';
  if (det !== 'full' && pos) { B().scrollTop = 0; pos = 0; }
  P().inert = det === 'closed';
  layout(move);
  if (was !== det) emit('detent', det);
}

/* ---------- navigace mezi obrazovkami ---------- */
export function open(name, arg, o = {}) {
  const top = stack[stack.length - 1];
  if (o.root) stack.length = 0;
  else if (top && top.name === name && (o.replace || JSON.stringify(top.arg) === JSON.stringify(arg))) stack.pop();
  else if (top) { top.scroll = B().scrollTop; top.det = det; }
  const on = document.activeElement, key = on?.closest?.('[data-go]');
  if (top) top.from = key && P().contains(key) ? [key.dataset.go, key.dataset.arg || ''] : null;
  if ((!top || o.root) && on !== document.body && !P().contains(on)) opener = on;
  stack.push({ name, arg });
  if (stack.length > 30) stack.shift();
  // Ve výběru příběhů, v kvízu a v deníku se musí dát hned listovat.
  const list = ['stories', 'quiz', 'journal'].includes(name);
  show(o.det || (isPhone() && !list ? 'half' : 'full'), 0);
}
export function back() {
  if (stack.length < 2) return close();
  stack.pop();
  const previous = current();
  show(previous.det && previous.det !== 'closed' ? previous.det : 'half', previous.scroll || 0, previous.from);
}
export function close() { const inside = P().contains(document.activeElement); stack.length = 0; S.sel = null; S.terr = null; S.compare = null; S.place = null; setDetent('closed'); mark(null); emit('closed'); emit('changed'); if (inside) (opener?.isConnected && !opener.closest('[inert]') ? opener : $('searchbtn')).focus({ preventScroll: true }); opener = null; }
export const current = () => stack[stack.length - 1] || null;
export function rerender() { const c = current(); if (c) { const s = pos; paint(c); if (s) seek(s); } }
/* návrat na místo, kde člověk skončil: delší seznamy se kvůli přesné poloze vykreslí celé */
function seek(s) { B().classList.toggle('whole', s > 0); B().scrollTop = s; pos = s; solid(); }
function paint(c, fresh = false) {
  const v = (views[c.name] || views.gone)(c.arg) || {};
  const p = P(); p.className = 'v-' + (c.name === 'play' && v.hero ? 'quiz' : c.name) + (v.hero ? ' has-hero' : ''); p.style.cssText = p.style.cssText.replace(/--pig[^;]*;?/g, '');
  if (v.pig) { p.style.setProperty('--pig', v.pig.c); p.style.setProperty('--pig-deep', v.pig.deep); p.style.setProperty('--pig-soft', v.pig.soft); }
  $('p-title').textContent = v.title || ''; $('p-back').hidden = stack.length < 2; $('p-close').hidden = false;
  B().classList.remove('whole'); B().classList.toggle('in', fresh && !calm()); B().innerHTML = v.html; tidy(B()); v.after && v.after(B());
  sections = [...B().querySelectorAll('.snav [data-jump]')].map(b => [$(b.dataset.jump), b]).filter(([s]) => s);
  highlighted = null;
  if (sections.length) requestAnimationFrame(highlightSection);
  p.setAttribute('aria-label', v.title || '');
  mark(v.tab); if (fresh) { if (pos) B().scrollTop = 0; pos = 0; } solid();
  return v;
}
/* Čtečka obrazovky a klávesnice pokračují od nadpisu nové obrazovky, po návratu od tlačítka, kterým se odešlo. */
let opener = null;
function land(from) {
  const v = B(), to = from && [...v.querySelectorAll('[data-go]')].find((b) => b.dataset.go === from[0] && (b.dataset.arg || '') === from[1]) || v.querySelector('h1,h2,h3') || (document.activeElement === document.body && v);
  if (!to) return; if (!to.matches('button,a')) to.tabIndex = -1; to.focus({ preventScroll: true });
}
function show(d, scroll, from) {
  const c = current(); S.compare = null; paint(c, true);
  setDetent(d); if (det === 'full' && scroll) seek(scroll); land(from);
  afterFrame(() => { if (current() !== c) return; emit('changed'); emit('route', c); });
}
/* nejdřív se panel pohne, mapa se překreslí hned po prvním snímku */
let late = 0; const afterFrame = (fn) => { const me = ++late; requestAnimationFrame(() => setTimeout(() => { if (me === late) fn(); }, 0)); };
const mark = (tab) => document.querySelectorAll('#tabs [data-tab]').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'));
const solid = () => P().classList.toggle('solid', pos > (P().classList.contains('has-hero') ? 90 : 26));

/* ---------- tažení prstem ---------- */
/* listování po puštění prstu ještě chvíli dojíždí */
function coast(speed) { const v = B(); let s = Math.min(3, speed), at = performance.now(), run = !calm() && s > .1; const stop = () => { run = false; }; v.addEventListener('touchstart', stop, { once: true, passive: true });
  const step = (now) => { if (!run || s < .03 || det !== 'full') return; const dt = Math.min(40, now - at); at = now; v.scrollTop += s * dt; s *= Math.exp(-dt / 325); requestAnimationFrame(step); }; requestAnimationFrame(step); }
export function initPanel() {
  const p = P(), v = B();
  v.addEventListener('scroll', () => { pos = v.scrollTop; solid(); highlightSection(); }, { passive: true });
  $('p-back').innerHTML = icon('back'); $('p-close').innerHTML = icon('close');
  $('p-back').addEventListener('click', back); $('p-close').addEventListener('click', close);
  let g = null;
  const start = (cy, cx, target) => { if (!isPhone() || det === 'closed') return; g = { y0: cy, x0: cx, base: y, on: false, last: cy, tm: performance.now(), vy: 0, inScroll: v.contains(target) }; };
  const move = (cy, cx, e) => {
    if (!g) return;
    const dy = cy - g.y0, dx = cx - g.x0;
    if (!g.on) {
      if (Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy)) { g = null; return; }
      if (Math.abs(dy) < 7) {                                              // tah dolů z vrcholu patří panelu, prohlížeč ho nesmí začít posouvat
        if (dy > 0 && dy > Math.abs(dx) && e.cancelable && !(det === 'full' && g.inScroll && pos > 0)) e.preventDefault();
        return;
      }
      if (det === 'full' && g.inScroll && (pos > 0 || dy < 0)) { g = null; return; }
      g.on = true; g.y0 = cy; p.classList.add('drag');
    }
    if (e.cancelable) e.preventDefault();
    const now = performance.now(), dt = Math.max(1, now - g.tm); g.vy = g.vy * 0.6 + ((cy - g.last) / dt) * 0.4; g.last = cy; g.tm = now;
    let ny = g.base + (cy - g.y0);
    if (ny < 0) { if (g.inScroll) { v.scrollTop = -ny; pos = v.scrollTop; ny = 0; } else ny *= 0.25; } else if (pos > 0 && det !== 'full') v.scrollTop = 0;          // panel je nahoře a prst jede dál: začne se listovat
    y = ny; p.style.transform = `translateY(${ny}px)`;
  };
  const end = () => {
    if (!g) return; const was = g; g = null; if (!was.on) return;
    p.classList.remove('drag');
    const H = fullH(), aim = y + was.vy * 190;                             // kam by list dojel setrvačností
    const opts = ['full', 'half', ...(v.querySelector(':scope > [data-mini]') ? ['mini'] : []), 'closed'];
    let best = opts[0], bd = 1e9; for (const o of opts) { const d = Math.abs((o === 'closed' ? H : H - visible(o)) - aim); if (d < bd) { bd = d; best = o; } }
    glide(Math.abs((best === 'closed' ? H + 40 : H - visible(best)) - y), Math.abs(was.vy)); if (best === 'closed') close(); else setDetent(best);
    if (best === 'full' && pos > 0) coast(-was.vy);
    const eat = (e) => { e.stopPropagation(); e.preventDefault(); };                 // konec tažení není klepnutí
    addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, { capture: true }), 60);
  };
  p.addEventListener('touchstart', (e) => { if (e.touches.length === 1) start(e.touches[0].clientY, e.touches[0].clientX, e.target); }, { passive: true });
  p.addEventListener('touchmove', (e) => move(e.touches[0].clientY, e.touches[0].clientX, e), { passive: false });
  p.addEventListener('touchend', end); p.addEventListener('touchcancel', end);
  $('grab').addEventListener('click', () => setDetent(det === 'full' ? 'half' : 'full'));
  v.addEventListener('wheel', () => { if (isPhone() && det !== 'full') setDetent('full'); }, { passive: true });
  v.addEventListener('focusin', (e) => { if (isPhone() && det !== 'full' && e.target.matches('input,select')) setDetent('full'); });
  let rt = 0; addEventListener('resize', () => { remeasure(); clearTimeout(rt); rt = setTimeout(() => { if (det !== 'closed') det = isPhone() ? (det === 'full' ? 'full' : det) : 'full'; layout(); }, 60); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]') && det !== 'closed') (stack.length > 1 ? back : close)(); });
}
