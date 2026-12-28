/* Kompas na mapě: mosazné pouzdro stojí, číselník se točí s mapou a střelka se za ním dokmitne.
   Klepnutí srovná mapu na sever, tažením se mapa otáčí. Obrázky vyrábí scripts/compass. */
import { $, S, t, on, calm, V } from 'nl/core';

const turn = (a) => ((a + 540) % 360 + 360) % 360 - 180;                                    // úhel mezi −180 a 180
const PUSH = (2 * Math.PI * .8) ** 2, DRAG = 2 * .17 * 2 * Math.PI * .8;                     // střelka: 0,8 kmitu za vteřinu, tlumená jako v oleji
export function startCompass(map, north) {
  const el = document.createElement('button'); el.id = 'compass'; el.type = 'button'; $('atlas').append(el);
  let dial, needle, a = 0, v = 0, last = 0, raf = 0;
  const face = () => { const p = (n, c) => `<img class="${c}" src="media/compass-${n}.webp?v=${V}" width="104" height="104" alt="" draggable="false">`; el.innerHTML = p('dial-' + S.lang, 'c-d') + `<span>${p('needle', 'c-n')}</span>` + p('case', ''); el.title = t('northA'); el.setAttribute('aria-label', t('northA')); dial = el.querySelector('.c-d'); needle = el.querySelector('.c-n'); draw(); };
  const draw = () => { dial.style.transform = `rotate(${(-map.getBearing()).toFixed(2)}deg)`; needle.style.transform = `rotate(${a.toFixed(2)}deg)`; };
  const tick = (now) => {
    let s = Math.min(.05, Math.max(0, now - last) / 1000); last = now; const to = -map.getBearing();
    if (calm()) { a = to; v = 0; } else for (; s > 0; s -= .006) { const d = Math.min(s, .006); v += (turn(to - a) * PUSH - v * DRAG) * d; a = turn(a + v * d); }
    draw(); raf = Math.abs(v) > .4 || Math.abs(turn(to - a)) > .15 ? requestAnimationFrame(tick) : 0; if (!raf) { a = to; v = 0; draw(); }
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const swing = (k) => { v += k; wake(); };
  on('lang', face); face(); map.on('rotate', wake); map.touchZoomRotate.enableRotation();
  /* tažení otáčí mapou, klepnutí ji srovná; když už na sever míří, střelka se jen zachvěje */
  let grip = null; const at = (e) => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 180 / Math.PI; };
  el.addEventListener('pointerdown', (e) => { grip = { a: at(e), b: map.getBearing(), x: e.clientX, y: e.clientY, moved: false }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (!grip) return; if (!grip.moved && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) < 6) return; grip.moved = true; map.setBearing(grip.b - turn(at(e) - grip.a)); });
  el.addEventListener('pointercancel', () => { grip = null; });
  el.addEventListener('click', (e) => { const g = grip; grip = null; if (g?.moved && e.detail) { if (Math.abs(map.getBearing()) < 6) map.easeTo({ bearing: 0, duration: 300 }); return; } if (Math.abs(turn(map.getBearing())) < .5) swing(110); else north(); });
  setTimeout(() => swing(160), 900);                                                         // po otevření mapy se střelka ustálí
}

/* Měřítko a souřadnice: dvoubarevné pravítko jako na papírové mapě, pod ním poloha středu mapy nebo ukazatele myši. */
export function scaleBar() {
  const el = document.createElement('div'); el.className = 'scale maplibregl-ctrl'; el.setAttribute('aria-hidden', 'true'); let map, pos = null, size = [0, 0]; const fit = () => { const m = map.getContainer(); size = [m.clientWidth, m.clientHeight]; };          // rozměr se měří jen při změně okna, ne při každém pohybu
  el.innerHTML = '<p></p><div><span></span><i></i><i></i><i></i><i></i><span></span></div>';
  const P = el.firstChild, D = el.lastChild, [from, to] = D.querySelectorAll('span');
  const deg = (v, s) => { let m = Math.round(Math.abs(v) * 60); const d = Math.floor(m / 60); m -= d * 60; return `${d}° ${String(m).padStart(2, '0')}′ ${s}`; };
  const draw = () => {
    const c = pos || map.getCenter(), cs = S.lang === 'cs', lon = ((c.lng + 540) % 360 + 360) % 360 - 180;
    P.textContent = deg(c.lat, c.lat < 0 ? (cs ? 'j. š.' : 'S') : cs ? 's. š.' : 'N') + '\u2002' + deg(lon, lon < 0 ? (cs ? 'z. d.' : 'W') : cs ? 'v. d.' : 'E');
    const x = size[0] / 2, y = size[1] / 2, km = map.unproject([x - 60, y]).distanceTo(map.unproject([x + 60, y])) / 1000 / 120, unit = cs ? 1 : 1.609344, most = 128 * km / unit;
    const ten = 10 ** Math.floor(Math.log10(most)), n = [8, 4, 2, 1].find((k) => k * ten <= most) * ten; if (!isFinite(n)) return;
    D.style.setProperty('--w', (n * unit / km / 4).toFixed(2) + 'px'); from.textContent = '0'; to.textContent = `${n.toLocaleString(S.lang)} ${cs ? 'km' : 'mi'}`;
  };
  return { onAdd(m) { map = m; fit(); map.on('resize', () => { fit(); draw(); }); map.on('move', draw); on('lang', draw); if (matchMedia('(hover: hover)').matches) { map.on('mousemove', (e) => { pos = e.lngLat; draw(); }); map.on('mouseout', () => { pos = null; draw(); }); } draw(); return el; }, onRemove() { el.remove(); } };
}
