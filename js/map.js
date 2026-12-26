/* Mapa: zeměkoule MapLibre s vlastním podkladem (reliéf z otevřených výškových dat, obrysy Natural Earth). */
import * as M from 'nl/maplibre';
import { S, D, L, t, on, emit, onMap, inside, dist, getJson, calm, isPhone, V, nation, esc } from 'nl/core';
import { PIGMENT } from 'nl/art';
import { ECOLOR, FLAGS } from 'nl/strings';

M.setWorkerUrl(new URL('vendor/maplibre/maplibre-gl-worker.js?v=' + V, document.baseURI).href);
export let map = null;
export const pad = { top: 0, bottom: 0, left: 0, right: 0 };             // místo zakryté panelem a lištami
const FC = (f = []) => ({ type: 'FeatureCollection', features: f });
const INK = '#10211d', HALO = 'rgba(240,243,234,.9)';
const zi = (...a) => ['interpolate', ['linear'], ['zoom'], ...a];
const layersOn = { names: true, geo: true, events: false, borders: false, cities: false, resus: false, resca: false, relief: true, d3: false };

/* ---------- styl ---------- */
function style() {
  return {
    version: 8, projection: { type: 'globe' },
    sky: { 'sky-color': '#0b1c1f', 'horizon-color': '#6fa3a3', 'fog-color': '#17383b', 'fog-ground-blend': 0.6, 'horizon-fog-blend': 0.5, 'sky-horizon-blend': 0.8, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.7, 5, 0.35, 7, 0] },
    sources: {
      dem: { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 10 },
      land: { type: 'geojson', data: 'data/base/land.geojson?v=' + V }, ocean: { type: 'geojson', data: 'data/base/ocean.geojson?v=' + V }, lakes: { type: 'geojson', data: 'data/base/lakes.geojson?v=' + V }, rivers: { type: 'geojson', data: 'data/base/rivers.geojson?v=' + V },
      borders: { type: 'geojson', data: FC() }, resus: { type: 'geojson', data: FC() }, resca: { type: 'geojson', data: FC() },
      terr: { type: 'geojson', data: FC(), promoteId: 'k' }, pts: { type: 'geojson', data: FC(), promoteId: 'k' }, names: { type: 'geojson', data: FC() }, cities: { type: 'geojson', data: FC() },
      events: { type: 'geojson', data: FC() }, route: { type: 'geojson', data: FC() }, stops: { type: 'geojson', data: FC() }, moves: { type: 'geojson', data: FC() },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#1a4650' } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#d3d8bf', 'fill-antialias': true } },
      { id: 'relief', type: 'color-relief', source: 'dem', paint: { 'color-relief-color': ['interpolate', ['linear'], ['elevation'],
        -6500, '#0e2a32', -4500, '#123640', -2500, '#174350', -600, '#1f5561', -150, '#2a6873', -25, '#357c86', -1, '#43909a', 0, '#b7c6a2', 120, '#c3cfac', 350, '#d2d7b6', 800, '#dfdbb8', 1300, '#dfd0a8', 1900, '#d3bd95', 2600, '#c9b294', 3200, '#ddd3c4', 3800, '#f6f6f1'] } },
      { id: 'hills', type: 'hillshade', source: 'dem', paint: { 'hillshade-exaggeration': zi(1, 0.42, 4, 0.55, 8, 0.45), 'hillshade-shadow-color': '#2b4238', 'hillshade-highlight-color': '#fffdf0', 'hillshade-accent-color': '#58705c', 'hillshade-illumination-direction': 315 } },
      { id: 'ocean', type: 'fill', source: 'ocean', paint: { 'fill-color': '#1d515d', 'fill-opacity': 0.5, 'fill-antialias': false } },     // uklidní mořské dno, pobřeží zůstane ostré
      { id: 'lakes', type: 'fill', source: 'lakes', filter: ['<=', ['get', 'z'], ['zoom']], paint: { 'fill-color': '#43909a' } },
      { id: 'rivers', type: 'line', source: 'rivers', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#4a959e', 'line-opacity': zi(2, 0.35, 4, 0.85), 'line-width': zi(2, 0.5, 5, ['interpolate', ['linear'], ['get', 'r'], 1, 1.9, 7, 0.9], 8, ['interpolate', ['linear'], ['get', 'r'], 1, 4, 7, 2]) } },
      { id: 'resca-f', type: 'fill', source: 'resca', paint: { 'fill-color': ['match', ['get', 't'], 'c', '#2f6f7d', '#3a2a1c'], 'fill-opacity': ['match', ['get', 't'], 'c', 0.2, 0.55] } },
      { id: 'resca-l', type: 'line', source: 'resca', paint: { 'line-color': ['match', ['get', 't'], 'c', '#2f6f7d', '#3a2a1c'], 'line-width': zi(3, 0.4, 7, 1), 'line-opacity': 0.8 } },
      { id: 'resus-f', type: 'fill', source: 'resus', paint: { 'fill-color': '#3a2a1c', 'fill-opacity': 0.42 } },
      { id: 'resus-l', type: 'line', source: 'resus', paint: { 'line-color': '#3a2a1c', 'line-width': zi(3, 0.5, 7, 1.2) } },
      { id: 'terr-f', type: 'fill', source: 'terr', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['*', ['coalesce', ['feature-state', 'v'], 0], ['case', ['boolean', ['feature-state', 'h'], false], 0.68, ['get', 'o']]] } },
      { id: 'terr-g', type: 'line', source: 'terr', layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': zi(2, 5, 6, 18), 'line-blur': zi(2, 5, 6, 18), 'line-opacity': ['*', ['coalesce', ['feature-state', 'v'], 0], 0.5] } },
      { id: 'terr-l', type: 'line', source: 'terr', layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'd'], 'line-width': zi(2, 0.8, 6, 1.8), 'line-opacity': ['*', ['coalesce', ['feature-state', 'v'], 0], 0.85] } },
      { id: 'terr-s', type: 'line', source: 'terr', filter: ['==', ['get', 'id'], ''], layout: { 'line-join': 'round' }, paint: { 'line-color': '#fffbe8', 'line-width': zi(2, 1.8, 6, 3.4), 'line-opacity': ['coalesce', ['feature-state', 'v'], 0] } },
      { id: 'borders', type: 'line', source: 'borders', layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': '#33463f', 'line-width': ['match', ['get', 'k'], 0, 1.6, 0.8], 'line-opacity': ['match', ['get', 'k'], 0, 0.75, 0.45], 'line-dasharray': [3, 2] } },
      { id: 'dots', type: 'circle', source: 'pts', filter: ['==', ['get', 'dot'], 1], maxzoom: 6.5, paint: { 'circle-radius': zi(2, 3.4, 5, 6), 'circle-color': ['get', 'c'], 'circle-stroke-color': '#fffbe8', 'circle-stroke-width': 1.6, 'circle-opacity': ['coalesce', ['feature-state', 'v'], 0], 'circle-stroke-opacity': ['coalesce', ['feature-state', 'v'], 0] } },
      { id: 'moves', type: 'line', source: 'moves', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fffbe8', 'line-width': 2.4, 'line-dasharray': [0.2, 2.2], 'line-opacity': 0.95 } },
      { id: 'route-b', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#10211d', 'line-width': zi(2, 5, 7, 8), 'line-opacity': ['match', ['get', 'p'], 1, 0.55, 0.2] } },
      { id: 'route-l', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 'p'], 1, '#f2b632', '#f4f1dc'], 'line-width': zi(2, 2.4, 7, 4.2), 'line-opacity': ['match', ['get', 'p'], 1, 1, 0.45] } },
      { id: 'n-sea', type: 'symbol', source: 'names', filter: ['all', ['in', ['get', 'k'], ['literal', ['sea', 'lake', 'river']]], ['<=', ['get', 'z'], ['zoom']]], layout: { 'text-field': ['get', 'n'], 'text-font': ['BC Sans Italic'], 'text-size': ['match', ['get', 'k'], 'sea', 13, 11], 'text-letter-spacing': ['match', ['get', 'k'], 'sea', 0.16, 0.06], 'text-max-width': 7 }, paint: { 'text-color': ['match', ['get', 'k'], 'river', '#1f5a64', '#cfe4e2'], 'text-halo-color': ['match', ['get', 'k'], 'river', 'rgba(228,233,214,.8)', 'rgba(20,60,70,.35)'], 'text-halo-width': 1, 'text-opacity': 0.9 } },
      { id: 'n-land', type: 'symbol', source: 'names', filter: ['all', ['in', ['get', 'k'], ['literal', ['mount', 'plain']]], ['<=', ['get', 'z'], ['zoom']]], layout: { 'text-field': ['get', 'n'], 'text-font': ['BC Sans Italic'], 'text-size': 11, 'text-letter-spacing': 0.14, 'text-max-width': 8 }, paint: { 'text-color': '#5a5135', 'text-halo-color': 'rgba(232,230,205,.75)', 'text-halo-width': 1.1, 'text-opacity': 0.85 } },
      { id: 'city-d', type: 'circle', source: 'cities', layout: { visibility: 'none' }, paint: { 'circle-radius': 2.6, 'circle-color': '#fff', 'circle-stroke-color': INK, 'circle-stroke-width': 1.4 } },
      { id: 'city-n', type: 'symbol', source: 'cities', layout: { visibility: 'none', 'text-field': ['get', 'n'], 'text-font': ['BC Sans'], 'text-size': 11.5, 'text-anchor': 'left', 'text-offset': [0.6, 0], 'text-optional': true }, paint: { 'text-color': '#24332d', 'text-halo-color': HALO, 'text-halo-width': 1.3 } },
      { id: 'label', type: 'symbol', source: 'pts', filter: ['==', ['get', 'k'], ''], layout: { 'text-field': ['get', 'n'], 'text-font': ['NL Label'], 'text-size': zi(1.6, ['match', ['get', 's'], 3, 13.5, 2, 12.5, 11.5], 3, ['match', ['get', 's'], 3, 17, 2, 15, 13.5], 6, ['match', ['get', 's'], 3, 27, 2, 23, 18]), 'text-letter-spacing': 0.015, 'text-max-width': 8, 'text-line-height': 1, 'text-padding': 2, 'symbol-sort-key': ['get', 'r'], 'text-variable-anchor': ['center', 'top', 'bottom'], 'text-radial-offset': 0.4 }, paint: { 'text-color': INK, 'text-halo-color': HALO, 'text-halo-width': 1.6, 'text-halo-blur': 0.4 } },
      { id: 'ev-d', type: 'circle', source: 'events', layout: { visibility: 'none' }, paint: { 'circle-radius': zi(2, 5, 6, 8), 'circle-color': '#fffbe8', 'circle-stroke-color': ['get', 'c'], 'circle-stroke-width': zi(2, 2.6, 6, 4) } },
      { id: 'ev-n', type: 'symbol', source: 'events', minzoom: 4, layout: { visibility: 'none', 'text-field': ['get', 'y'], 'text-font': ['NL Label'], 'text-size': 13, 'text-offset': [0, 1.1], 'text-anchor': 'top' }, paint: { 'text-color': INK, 'text-halo-color': HALO, 'text-halo-width': 1.5 } },
      { id: 'stop-d', type: 'circle', source: 'stops', paint: { 'circle-radius': ['match', ['get', 'on'], 1, 9, 5], 'circle-color': ['match', ['get', 'on'], 1, '#f2b632', '#fffbe8'], 'circle-stroke-color': INK, 'circle-stroke-width': 2 } },
      { id: 'stop-n', type: 'symbol', source: 'stops', layout: { 'text-field': ['get', 'n'], 'text-font': ['NL Label'], 'text-size': 15, 'text-anchor': 'left', 'text-offset': [0.9, 0], 'text-optional': true, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 0.9 }, paint: { 'text-color': INK, 'text-halo-color': HALO, 'text-halo-width': 1.8 } },
    ],
  };
}

/* ---------- barvy území ---------- */
function mix(hex, to, k) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = p(hex), b = p(to); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join(''); }
export function colorOf(n) {
  const base = S.colorBy === 'family' ? (D.families[n.family] || {}).color || '#777777' : S.colorBy === 'eco' ? ECOLOR[n.eco[0]] : (PIGMENT[n.region] || PIGMENT.plains).c;
  const same = D.nations.filter((x) => x.region === n.region), k = same.indexOf(n) % 4;      // sousedé stejné barvy se jemně liší světlostí
  return mix(base, k % 2 ? '#ffffff' : '#0b1c1f', [0, 0.13, 0.12, 0.22][k]);
}
const keyName = (n) => (S.ownNames ? n.own : L(n.name));
function terrData() {
  const polys = [], pts = [];
  const order = D.terr.slice().sort((a, b) => b.area - a.area);
  order.forEach((T, r) => {
    const ci = S.compare ? S.compare.indexOf(T.n.id) : -1, c = ci === 0 ? '#0f918b' : ci === 1 ? '#b3213d' : colorOf(T.n), d = mix(c, '#0b1c1f', 0.45), big = Math.max(T.box[2] - T.box[0], T.box[3] - T.box[1]);
    const p = { k: T.k, id: T.n.id, c, d, o: T.kind === 'res' || T.kind === 'moved' ? 0.62 : 0.46 };
    polys.push({ type: 'Feature', properties: p, geometry: T.geometry });
    pts.push({ type: 'Feature', properties: { ...p, n: keyName(T.n), r, s: T.area > 6e5 ? 3 : T.area > 9e4 ? 2 : 1, dot: big < 2.2 ? 1 : 0 }, geometry: { type: 'Point', coordinates: T.center } });
  });
  return [FC(polys), FC(pts)];
}

/* ---------- plynulé rozsvěcení území ---------- */
const vis = new Map(); let raf = 0;
function animate() {
  cancelAnimationFrame(raf);
  let last = performance.now();
  const step = (now) => {
    const dt = Math.min(64, now - last) / (calm() ? 1 : 420); last = now; let more = false;
    for (const [k, o] of vis) {
      if (o.v === o.to) continue;
      o.v = o.v < o.to ? Math.min(o.to, o.v + dt) : Math.max(o.to, o.v - dt);
      if (o.v !== o.to) more = true;
      map.setFeatureState({ source: 'terr', id: k }, { v: o.v }); map.setFeatureState({ source: 'pts', id: k }, { v: o.v });
    }
    if (more) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
let quizHide = false, only = null;
// dvě blízká území téhož národa mají na mapě jen jeden popisek (u většího z nich)
const twin = (T) => T.n.terr.some((x) => x !== T && x.area > T.area && onMap(x) && dist(x.center, T.center) < (S.sel === T.n.id ? 150 : 1300));
export const setQuiz = (hide, ids = null) => { quizHide = hide; only = ids; refresh(); };
export function refresh() {
  if (!map || !map._nlReady) return;
  const act = [];
  for (const T of D.terr) {
    const show = quizHide ? !!(only && only.includes(T.k)) : onMap(T), dim = (S.sel && S.sel !== T.n.id) || (S.compare && !S.compare.includes(T.n.id)) || (S.story && !S.story.includes(T.n.id));
    const late = S.sel === T.n.id && S.mode !== 'time' && S.terr != null && S.terr !== T.i;
    const to = !show ? 0 : dim ? 0.22 : late ? 0.5 : 1, o = vis.get(T.k) || { v: 0 };
    o.to = to; vis.set(T.k, o);
    if (show && !quizHide && !twin(T)) act.push(T.k);
  }
  animate();
  map.setFilter('label', ['in', ['get', 'k'], ['literal', layersOn.names ? act : []]]);
  map.setPaintProperty('label', 'text-opacity', S.story ? ['case', ['in', ['get', 'id'], ['literal', S.story]], 1, 0.3] : S.sel ? ['case', ['==', ['get', 'id'], S.sel], 1, 0.35] : 1);
  map.setFilter('terr-s', ['==', ['get', 'id'], S.sel || '']);
  drawMoves();
  emit('mapcount', new Set(D.terr.filter((T) => onMap(T)).map((T) => T.n.id)).size);
}
// spojnice mezi po sobě jdoucími územími vybraného národa
function drawMoves() {
  const n = S.sel && nation(S.sel); const f = [];
  if (n && S.mode !== 'time' && n.terr.length > 1) {
    const from = n.terr[n.main[n.main.length - 1]] || n.terr[0];
    n.terr.forEach((T) => { if (T !== from && T.kind !== 'home' && T.kind !== 'state') f.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: arc(from.center, T.center) } }); });
  }
  map.getSource('moves').setData(FC(f));
}
export function arc(a, b, k = 0.16, n = 28) {
  const mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * k, my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * k, o = [];
  for (let i = 0; i <= n; i++) { const s = i / n, q = 1 - s; o.push([q * q * a[0] + 2 * q * s * mx + s * s * b[0], q * q * a[1] + 2 * q * s * my + s * s * b[1]]); }
  return o;
}
export function redraw() {
  if (!map || !map._nlReady) return;
  const [p, q] = terrData(); map.getSource('terr').setData(p); map.getSource('pts').setData(q);
  for (const [k, o] of vis) { map.setFeatureState({ source: 'terr', id: k }, { v: o.v }); map.setFeatureState({ source: 'pts', id: k }, { v: o.v }); }
  map.setLayoutProperty('label', 'text-font', [S.ownNames ? 'BC Sans Bold' : 'NL Label']);
  map.getSource('names').setData(FC(D.names.map((x) => ({ type: 'Feature', properties: { k: x.k, n: L(x), z: x.z }, geometry: { type: 'Point', coordinates: x.p } }))));
  map.getSource('cities').setData(FC(D.cities.map((x) => ({ type: 'Feature', properties: { n: L(x) }, geometry: { type: 'Point', coordinates: x.p } }))));
  drawEvents(); refresh();
}
export const EVCOL = { battle: '#b3213d', treaty: '#7c3f8b', removal: '#8a4a22', law: '#3d4f9e', culture: '#0f918b', contact: '#2f86a6', rights: '#2c7b55', epidemic: '#6d6a1e' };
export function drawEvents() {
  if (!map || !map._nlReady) return;
  map.getSource('events').setData(FC(D.events.map((e, i) => ({ e, i })).filter(({ e }) => S.mode !== 'time' || e.y <= S.year).map(({ e, i }) => ({ type: 'Feature', properties: { i, y: String(e.y), c: EVCOL[e.k] || INK }, geometry: { type: 'Point', coordinates: e.p } }))));
}

/* ---------- vrstvy ---------- */
const lazy = {};
async function need(src, url, conv) { if (lazy[src]) return true; try { const d = await getJson(url); map.getSource(src).setData(conv ? conv(d) : d); lazy[src] = 1; return true; } catch (e) { emit('toast', t('layerFail')); return false; } }
const GROUP = { names: [], geo: ['n-sea', 'n-land'], events: ['ev-d', 'ev-n'], borders: ['borders'], cities: ['city-d', 'city-n'], resus: ['resus-f', 'resus-l'], resca: ['resca-f', 'resca-l'], relief: ['relief', 'hills'] };
export const layerOn = (k) => layersOn[k];
export async function setLayer(k, v) {
  layersOn[k] = v;
  if (!map) return;
  if (k === 'd3') { set3d(v); return; }
  if (v && k === 'borders') await need('borders', 'data/base/borders.geojson');
  if (v && k === 'resus') await need('resus', 'data/reservations-us.geojson');
  if (v && k === 'resca') await need('resca', 'data/reservations-ca.geojson');
  GROUP[k].forEach((id) => map.setLayoutProperty(id, 'visibility', layersOn[k] ? 'visible' : 'none'));
  if (k === 'names') refresh();
}
function set3d(v) { if (v && !map.getSource('dem3d')) map.addSource('dem3d', map.getStyle().sources.dem); map.setTerrain(v ? { source: 'dem3d', exaggeration: 1.6 } : null); map.easeTo({ pitch: v ? 52 : 0, bearing: 0, duration: calm() ? 0 : 900 }); }

/* ---------- pohyb kamery ---------- */
export function homeView() {
  const w = innerWidth - pad.left - pad.right, h = innerHeight - pad.top - pad.bottom;
  const r = Math.min(w / 1.12, h / 1.42);
  return { center: [-98, 44.5], zoom: Math.max(1.1, Math.log2((r * 2 * Math.PI) / 512)), bearing: 0, pitch: layersOn.d3 ? 40 : 0, padding: { ...pad } };
}
export function goHome(jump) { if (!map) return; const v = homeView(); if (jump || calm()) map.jumpTo(v); else map.flyTo({ ...v, duration: 1400, essential: true }); }
export function fit(boxes, o = {}) {
  if (!map || !boxes.length) return;
  const b = boxes.reduce((a, x) => [Math.min(a[0], x[0]), Math.min(a[1], x[1]), Math.max(a[2], x[2]), Math.max(a[3], x[3])], [999, 999, -999, -999]);
  const w = innerWidth - pad.left - pad.right, h = innerHeight - pad.top - pad.bottom, m = Math.min(w, h) * 0.12;
  const lat = (b[1] + b[3]) / 2, cos = Math.max(0.2, Math.cos(lat * Math.PI / 180));
  const span = Math.max((b[2] - b[0]) / Math.max(80, w - 2 * m), (b[3] - b[1]) / cos / Math.max(80, h - 2 * m));   // stupňů na pixel
  const v = { center: [(b[0] + b[2]) / 2, lat], zoom: Math.min(o.maxZoom || 6.2, Math.max(1.2, Math.log2(360 / 512 / span))), pitch: layersOn.d3 ? 50 : 0, bearing: 0, padding: { ...pad } };
  if (calm()) map.jumpTo(v); else map.flyTo({ ...v, duration: o.duration || 1500, curve: 1.3, essential: true });
}
export const showNation = (n, i = null) => {
  if (i != null) return fit([n.terr[i].box]);
  const m = S.mode === 'today' ? n.terr.filter((T) => T.to == null) : n.main.map((k) => n.terr[k]);
  fit((m.length ? m : n.terr).map((T) => T.box));
};
export function fly(center, zoom, o = {}) { if (!map) return; const v = { center, zoom, pitch: o.pitch ?? (layersOn.d3 ? 50 : 0), bearing: o.bearing || 0, padding: { ...pad } }; if (calm()) map.jumpTo(v); else map.flyTo({ ...v, duration: o.duration || 1700, essential: true }); }
export function setPad(p, move) { Object.assign(pad, p); if (map && move) map.easeTo({ padding: { ...pad }, duration: calm() ? 0 : 380 }); }
export const zoomBy = (d) => map && map.easeTo({ zoom: map.getZoom() + d, duration: 260 });

/* ---------- značky a trasa ---------- */
let pinM = null;
export function pin(p) { if (pinM) { pinM.remove(); pinM = null; } if (p && map) { const el = document.createElement('div'); el.className = 'map-pin'; pinM = new M.Marker({ element: el, anchor: 'bottom' }).setLngLat(p).addTo(map); } }
export function setRoute(done, rest, stops) {
  if (!map || !map._nlReady) return;
  const ln = (c, p) => ({ type: 'Feature', properties: { p }, geometry: { type: 'LineString', coordinates: c } });
  map.getSource('route').setData(FC([rest && rest.length > 1 && ln(rest, 0), done && done.length > 1 && ln(done, 1)].filter(Boolean)));
  if (stops) map.getSource('stops').setData(FC(stops.map((s) => ({ type: 'Feature', properties: { n: s.n || '', on: s.on ? 1 : 0 }, geometry: { type: 'Point', coordinates: s.p } }))));
}
export const clearRoute = () => setRoute(null, null, []);
export const marker = (el, p, o = {}) => new M.Marker({ element: el, ...o }).setLngLat(p).addTo(map);

/* ---------- start ---------- */
export async function initMap() {
  await Promise.all([document.fonts.load('20px "NL Label"', 'Čřá A'), document.fonts.load('20px "BC Sans Bold"', 'Čřá A ᐃ'), document.fonts.load('16px "BC Sans Italic"', 'Čřá A'), document.fonts.load('16px "BC Sans"', 'Čřá A')]).catch(() => {});
  if (new URLSearchParams(location.search).has('norelief')) layersOn.relief = false;                 // rychlé zkoušení bez výškových dat
  const st = style();
  if (!layersOn.relief) st.layers.forEach((l) => { if (GROUP.relief.includes(l.id)) l.layout = { visibility: 'none' }; });
  try {
    map = new M.Map({ container: 'map', style: st, attributionControl: false, ...homeView(), minZoom: 0.8, maxZoom: 9.5, maxPitch: 65, dragRotate: true, pitchWithRotate: true, touchPitch: true, fadeDuration: 250, renderWorldCopies: false, canvasContextAttributes: { antialias: !isPhone() } });
  } catch (e) { map = null; emit('toast', t('noGl')); return; }
  window.nlMap = map;
  map.touchZoomRotate.disableRotation();
  map.addControl(new M.ScaleControl({ unit: S.lang === 'en' ? 'imperial' : 'metric', maxWidth: 90 }), 'bottom-right');
  let demErr = false;
  map.on('error', (e) => { if (e && e.sourceId === 'dem' && !demErr && !navigator.onLine) { demErr = true; emit('toast', t('offline')); } });
  await new Promise((ok) => { let d = false; const f = () => { if (!d) { d = true; ok(); } }; map.once('style.load', f); setTimeout(f, 8000); });
  map._nlReady = true;
  redraw();

  const terrAt = (pt) => { const p = isPhone() ? 6 : 1; const q = map.queryRenderedFeatures([[pt.x - p, pt.y - p], [pt.x + p, pt.y + p]], { layers: ['dots', 'terr-f'] }); const ks = [...new Set(q.map((f) => f.properties.k))].filter((k) => (vis.get(k) || {}).to > 0); return ks.map((k) => D.terr.find((T) => T.k === k)); };
  let hov = null; const tip = document.getElementById('tip');
  const setHov = (k) => { if (hov === k) return; if (hov) map.setFeatureState({ source: 'terr', id: hov }, { h: false }); hov = k; if (k) map.setFeatureState({ source: 'terr', id: k }, { h: true }); };
  if (matchMedia('(hover: hover)').matches) {
    map.on('mousemove', (e) => {
      if (quizHide) { map.getCanvas().style.cursor = 'crosshair'; tip.hidden = true; return; }
      const ev = layersOn.events ? map.queryRenderedFeatures(e.point, { layers: ['ev-d'] })[0] : null;
      const T = ev ? null : terrAt(e.point).sort((a, b) => a.area - b.area)[0];
      setHov(T ? T.k : null); map.getCanvas().style.cursor = T || ev ? 'pointer' : '';
      tip.hidden = !(T || ev);
      if (T) tip.innerHTML = `<b>${esc(L(T.n.name))}</b><span>${esc(L(T.label))}</span>`;
      if (ev) { const x = D.events[ev.properties.i]; tip.innerHTML = `<b>${x.y}</b><span>${esc(L(x.t))}</span>`; }
      if (T || ev) tip.style.transform = `translate(${Math.min(e.point.x + 16, innerWidth - 230)}px, ${Math.max(8, e.point.y - 14)}px)`;
    });
    map.on('mouseout', () => { setHov(null); tip.hidden = true; });
  }
  map.on('click', (e) => {
    tip.hidden = true;
    const p = [e.lngLat.lng, e.lngLat.lat];
    if (quizHide) { emit('quizclick', p); return; }
    if (layersOn.events) { const f = map.queryRenderedFeatures([[e.point.x - 8, e.point.y - 8], [e.point.x + 8, e.point.y + 8]], { layers: ['ev-d'] })[0]; if (f) { emit('event', f.properties.i); return; } }
    const hits = terrAt(e.point).sort((a, b) => a.area - b.area);
    if (hits.length) { const cur = hits.findIndex((T) => T.n.id === S.sel), T = cur >= 0 && hits.length > 1 ? hits[(cur + 1) % hits.length] : hits[0]; emit('pick', T, hits, p); return; }
    const res = ['resus-f', 'resca-f'].filter((id) => layersOn[id.split('-')[0]]); const r = res.length && map.queryRenderedFeatures(e.point, { layers: res })[0];
    if (r) { emit('reservation', r.properties, r.layer.id, p); return; }
    emit('place', p);
  });
  if (layersOn.relief) map.on('idle', () => document.documentElement.classList.add('map-idle')); else document.documentElement.classList.add('map-idle');
  on('changed', refresh);
}
