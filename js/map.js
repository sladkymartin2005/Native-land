/* Mapa: zeměkoule MapLibre s vlastním podkladem (reliéf z otevřených výškových dat, obrysy Natural Earth). */
import * as M from 'nl/maplibre';
import { S, D, L, t, on, emit, onMap, inside, dist, getJson, calm, isPhone, V, nation, esc, store } from 'nl/core';
import { PIGMENT } from 'nl/art';
import { ECOLOR } from 'nl/strings';
import { addMarks, addFauna, addRose, addIcons, variants, PLCOL } from 'nl/ink';

M.setWorkerUrl(new URL('vendor/maplibre/maplibre-gl-worker.js?v=' + V, document.baseURI).href);
export let map = null;
export const pad = { top: 0, bottom: 0, left: 0, right: 0 };             // místo zakryté panelem a lištami
const FC = (f = []) => ({ type: 'FeatureCollection', features: f });
const INK = '#10211d', HALO = 'rgba(240,243,234,.9)';
const ROSE = [-140, 33];                                                                                  // střed paprsků v data/base/sea.geojson
const zi = (...a) => ['interpolate', ['linear'], ['zoom'], ...a];
const KEEP = ['names', 'geo', 'events', 'borders', 'cities', 'places', 'marks', 'fauna', 'relief'];                                    // volby, které si aplikace pamatuje
const noRelief = new URLSearchParams(location.search).has('norelief');
const layersOn = { names: true, geo: true, events: false, borders: false, cities: true, places: true, resus: false, resca: false, relief: true, marks: true, fauna: true, d3: false, ...store.get('layers', {}) };

/* ---------- styl ---------- */
function style() {
  return {
    version: 8, projection: { type: 'globe' },
    sky: { 'sky-color': '#07191e', 'horizon-color': '#8ab8b6', 'fog-color': '#17383b', 'fog-ground-blend': 0.6, 'horizon-fog-blend': 0.5, 'sky-horizon-blend': 0.8, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.7, 5, 0.35, 7, 0] },
    sources: {
      dem: { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 10 },
      land: { type: 'geojson', data: 'data/base/land.geojson?v=' + V }, ocean: { type: 'geojson', data: 'data/base/ocean.geojson?v=' + V }, lakes: { type: 'geojson', data: 'data/base/lakes.geojson?v=' + V }, rivers: { type: 'geojson', data: 'data/base/rivers.geojson?v=' + V },
      paint: { type: 'image', url: 'data/base/biomes.webp?v=' + V, coordinates: [[-180, 84], [-10, 84], [-10, -6], [-180, -6]] }, sea: { type: 'geojson', data: 'data/base/sea.geojson?v=' + V }, deep: { type: 'image', url: 'data/base/ocean.webp?v=' + V, coordinates: [[-180, 84], [-10, 84], [-10, -6], [-180, -6]] },
      marks: { type: 'geojson', data: FC(), buffer: 32 }, fauna: { type: 'geojson', data: FC(), promoteId: 'i' }, rose: { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: ROSE } } },
      borders: { type: 'geojson', data: FC() }, resus: { type: 'geojson', data: FC() }, resca: { type: 'geojson', data: FC() },
      terr: { type: 'geojson', data: FC(), promoteId: 'k' }, pts: { type: 'geojson', data: FC(), promoteId: 'k' }, names: { type: 'geojson', data: FC() }, cities: { type: 'geojson', data: FC(), buffer: 64 }, places: { type: 'geojson', data: FC() }, glow: { type: 'geojson', data: FC(), promoteId: 'k' },
      events: { type: 'geojson', data: FC() }, route: { type: 'geojson', data: FC() }, stops: { type: 'geojson', data: FC() }, moves: { type: 'geojson', data: FC() },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#17414b' } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#b9bfa0', 'fill-antialias': true } },
      { id: 'paint', type: 'raster', source: 'paint', paint: { 'raster-fade-duration': 500, 'raster-resampling': 'linear' } },       // malovaná krajina: lesy, prérie, pouště, tundra, led
      { id: 'hills', type: 'hillshade', source: 'dem', minzoom: 3.6, paint: { 'hillshade-exaggeration': zi(3.6, 0, 5, 0.34, 7, 0.5), 'hillshade-shadow-color': '#3b4637', 'hillshade-highlight-color': '#fff8e2', 'hillshade-accent-color': '#6a6b4f', 'hillshade-illumination-direction': 315 } },
      { id: 'ocean', type: 'fill', source: 'ocean', paint: { 'fill-color': ['match', ['get', 'k'], 1, '#4a9294', '#17414b'], 'fill-antialias': false } },                    // ostré pobřeží, mělká voda
      { id: 'deep', type: 'raster', source: 'deep', paint: { 'raster-fade-duration': 400, 'raster-resampling': 'linear' } },            // mořské dno podle skutečných hloubek (scripts/build_ocean.py)
      { id: 'relief', type: 'color-relief', source: 'dem', minzoom: 5, paint: { 'color-relief-opacity': zi(5, 0, 7, 0.72), 'color-relief-color': ['interpolate', ['linear'], ['elevation'],
        -6500, '#0c2730', -4500, '#11333d', -2500, '#17414d', -600, '#205865', -150, '#2c6d78', -40, '#3b8690', -8, '#4b98a0', -1, 'rgba(75,152,160,0)', 0, 'rgba(75,152,160,0)', 9000, 'rgba(75,152,160,0)'] } },
      { id: 'sea', type: 'line', source: 'sea', paint: { 'line-color': '#b9d6cf', 'line-width': 0.7, 'line-opacity': zi(1, 0.16, 4, 0.13, 6, 0) } },              // poledníky, rovnoběžky a paprsky růžice
      ...[[3, 0.5], [6.5, 0.32], [10.5, 0.18]].map(([o, a], i) => ({ id: 'shore' + i, type: 'line', source: 'land', layout: { 'line-join': 'round' }, paint: { 'line-color': '#a9d3cd', 'line-width': 0.8, 'line-offset': zi(2, -o * 0.45, 5, -o), 'line-opacity': zi(2, a * 0.5, 4, a, 8, a * 0.8) } })),       // rytecké linky podél břehů
      { id: 'coast', type: 'line', source: 'land', layout: { 'line-join': 'round' }, paint: { 'line-color': '#1d3b3a', 'line-width': zi(2, 0.6, 6, 1.3), 'line-opacity': 0.75 } },
      { id: 'lakes', type: 'fill', source: 'lakes', filter: ['<=', ['get', 'z'], ['zoom']], paint: { 'fill-color': '#3f8791' } },
      { id: 'lakes-l', type: 'line', source: 'lakes', filter: ['<=', ['get', 'z'], ['zoom']], paint: { 'line-color': '#1f4e55', 'line-width': zi(2, 0.3, 6, 0.9), 'line-opacity': 0.7 } },
      { id: 'rivers', type: 'line', source: 'rivers', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#3a808b', 'line-opacity': zi(2, 0.45, 4, 0.95), 'line-width': zi(2, 0.5, 5, ['interpolate', ['linear'], ['get', 'r'], 1, 1.9, 7, 0.9], 8, ['interpolate', ['linear'], ['get', 'r'], 1, 4, 7, 2]) } },
      { id: 'resca-f', type: 'fill', source: 'resca', paint: { 'fill-color': ['match', ['get', 't'], 'c', '#2f6f7d', '#3a2a1c'], 'fill-opacity': ['match', ['get', 't'], 'c', 0.2, 0.55] } },
      { id: 'resca-l', type: 'line', source: 'resca', paint: { 'line-color': ['match', ['get', 't'], 'c', '#2f6f7d', '#3a2a1c'], 'line-width': zi(3, 0.4, 7, 1), 'line-opacity': 0.8 } },
      { id: 'resus-f', type: 'fill', source: 'resus', paint: { 'fill-color': '#3a2a1c', 'fill-opacity': 0.42 } },
      { id: 'resus-l', type: 'line', source: 'resus', paint: { 'line-color': '#3a2a1c', 'line-width': zi(3, 0.5, 7, 1.2) } },
      { id: 'marks', type: 'symbol', source: 'marks', filter: ['<=', ['get', 'z'], ['zoom']], layout: { 'icon-image': ['get', 'i'], 'icon-size': zi(2, 0.68, 4, 1, 6, 1.22, 9, 1.7), 'icon-padding': 0, 'icon-anchor': 'bottom', 'symbol-z-order': 'viewport-y' }, paint: { 'icon-opacity': zi(2, 0.8, 6.5, 0.85, 8.5, 0) } },
      { id: 'terr-f', type: 'fill', source: 'terr', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['*', ['coalesce', ['feature-state', 'v'], 0], ['case', ['boolean', ['feature-state', 'h'], false], 0.5, ['get', 'o']]] } },
      { id: 'terr-g', type: 'line', source: 'glow', layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': zi(2, 4, 4, 9, 7, 24), 'line-offset': zi(2, 3, 4, 5, 7, 13), 'line-blur': zi(2, 2, 4, 4, 7, 14), 'line-opacity': ['*', ['coalesce', ['feature-state', 'v'], 0], ['case', ['boolean', ['feature-state', 'h'], false], 0.95, 0.48]] } },
      { id: 'terr-l', type: 'line', source: 'terr', layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'd'], 'line-width': zi(2, 0.9, 6, 2), 'line-opacity': ['*', ['coalesce', ['feature-state', 'v'], 0], 0.9] } },
      { id: 'terr-s', type: 'line', source: 'terr', filter: ['==', ['get', 'id'], ''], layout: { 'line-join': 'round' }, paint: { 'line-color': '#fffbe8', 'line-width': zi(2, 1.8, 6, 3.4), 'line-opacity': ['coalesce', ['feature-state', 'v'], 0] } },
      { id: 'borders', type: 'line', source: 'borders', layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': '#33463f', 'line-width': ['match', ['get', 'k'], 0, 1.6, 0.8], 'line-opacity': ['match', ['get', 'k'], 0, 0.75, 0.45], 'line-dasharray': [3, 2] } },
      { id: 'dots', type: 'circle', source: 'pts', filter: ['==', ['get', 'dot'], 1], maxzoom: 6.5, paint: { 'circle-radius': zi(2, 3.4, 5, 6), 'circle-color': ['get', 'c'], 'circle-stroke-color': '#fffbe8', 'circle-stroke-width': 1.6, 'circle-opacity': ['coalesce', ['feature-state', 'v'], 0], 'circle-stroke-opacity': ['coalesce', ['feature-state', 'v'], 0] } },
      { id: 'moves', type: 'line', source: 'moves', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fffbe8', 'line-width': 2.4, 'line-dasharray': [0.2, 2.2], 'line-opacity': 0.95 } },
      { id: 'route-b', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#10211d', 'line-width': zi(2, 5, 7, 8), 'line-opacity': ['match', ['get', 'p'], 1, 0.55, 0.2] } },
      { id: 'route-l', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 'p'], 1, '#f2b632', '#f4f1dc'], 'line-width': zi(2, 2.4, 7, 4.2), 'line-opacity': ['match', ['get', 'p'], 1, 1, 0.45] } },
      { id: 'n-sea', type: 'symbol', source: 'names', filter: ['all', ['in', ['get', 'k'], ['literal', ['sea', 'lake', 'river']]], ['<=', ['get', 'z'], ['zoom']]], layout: { 'text-field': ['get', 'n'], 'text-font': ['BC Sans Italic'], 'text-size': ['match', ['get', 'k'], 'sea', 13, 11], 'text-letter-spacing': ['match', ['get', 'k'], 'sea', 0.16, 0.06], 'text-max-width': 7 }, paint: { 'text-color': ['match', ['get', 'k'], 'river', '#1f5a64', '#cfe4e2'], 'text-halo-color': ['match', ['get', 'k'], 'river', 'rgba(228,233,214,.8)', 'rgba(20,60,70,.35)'], 'text-halo-width': 1, 'text-opacity': 0.9 } },
      { id: 'n-land', type: 'symbol', source: 'names', filter: ['all', ['in', ['get', 'k'], ['literal', ['mount', 'plain']]], ['<=', ['get', 'z'], ['zoom']]], layout: { 'text-field': ['get', 'n'], 'text-font': ['BC Sans Italic'], 'text-size': 11, 'text-letter-spacing': 0.14, 'text-max-width': 8 }, paint: { 'text-color': '#5a5135', 'text-halo-color': 'rgba(232,230,205,.75)', 'text-halo-width': 1.1, 'text-opacity': 0.85 } },
      { id: 'rose', type: 'symbol', source: 'rose', maxzoom: 5.5, layout: { 'icon-image': 'rose', 'icon-size': zi(1, 0.55, 3, 1.3, 5, 2.4), 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true }, paint: { 'icon-opacity': zi(1, 0.8, 4.4, 0.8, 5.4, 0) } },
      { id: 'fauna', type: 'symbol', source: 'fauna', filter: ['<=', ['get', 'z'], ['zoom']], layout: { 'icon-image': ['get', 'f'], 'icon-size': zi(1.5, 0.62, 4, 0.92, 7, 1.35), 'icon-padding': 1 }, paint: { 'icon-opacity': ['case', ['boolean', ['feature-state', 'on'], false], 1, 0.86] } },
      { id: 'city', type: 'symbol', source: 'cities', minzoom: 3.6, filter: ['<=', ['get', 'z'], ['zoom']], layout: { 'icon-image': ['step', ['get', 'p'], 'town0', 2e4, 'town1', 3e5, 'town2'], 'text-field': ['get', 'n'], 'text-font': ['BC Sans Map'], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, ['step', ['get', 'p'], 10.5, 2e4, 11, 3e5, 12], 8, ['step', ['get', 'p'], 11.5, 2e4, 13, 3e5, 16]], 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 0.55, 'text-padding': 3, 'icon-padding': 1, 'text-max-width': 9, 'symbol-sort-key': ['-', 0, ['get', 'p']] }, paint: { 'text-color': '#3a372b', 'text-halo-color': 'rgba(243,240,222,.92)', 'text-halo-width': 1.3, 'text-opacity': zi(3.6, 0, 4, 1), 'icon-opacity': zi(3.6, 0, 4, 1) } },
      { id: 'place', type: 'symbol', source: 'places', minzoom: 3.2, filter: ['<=', ['get', 'z'], ['zoom']], layout: { 'icon-image': ['concat', 'p-', ['get', 'k']], 'icon-size': zi(3.4, 0.72, 6, 1, 10, 1.25), 'icon-padding': 1, 'text-field': ['step', ['zoom'], '', 5.4, ['get', 'n']], 'text-font': ['NL Label'], 'text-size': zi(5, 12.5, 9, 16), 'text-anchor': 'top', 'text-offset': [0, 0.75], 'text-max-width': 8, 'text-line-height': 1, 'text-optional': true, 'text-padding': 2 }, paint: { 'text-color': ['get', 'c'], 'text-halo-color': 'rgba(246,243,226,.95)', 'text-halo-width': 1.6, 'icon-opacity': zi(3.2, 0, 3.6, 1) } },
      { id: 'label', type: 'symbol', source: 'pts', filter: ['==', ['get', 'k'], ''], layout: { 'text-field': ['get', 'n'], 'text-font': ['NL Label'], 'text-size': zi(1.6, ['match', ['get', 's'], 3, 13.5, 2, 12.5, 11.5], 3, ['match', ['get', 's'], 3, 17, 2, 15, 13.5], 6, ['match', ['get', 's'], 3, 27, 2, 23, 18]), 'text-letter-spacing': 0.018, 'text-max-width': 8, 'text-line-height': 1.06, 'text-padding': 4, 'symbol-sort-key': ['get', 'r'], 'text-variable-anchor': ['center', 'top', 'bottom'], 'text-radial-offset': 0.4 }, paint: { 'text-color': INK, 'text-halo-color': HALO, 'text-halo-width': 1.45, 'text-halo-blur': 0.25 } },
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
    const p = { k: T.k, id: T.n.id, c, d, o: T.kind === 'res' || T.kind === 'moved' ? 0.55 : 0.24 };
    polys.push({ type: 'Feature', properties: p, geometry: T.geometry });
    pts.push({ type: 'Feature', properties: { ...p, n: keyName(T.n), r, s: T.area > 6e5 ? 3 : T.area > 9e4 ? 2 : 1, dot: big < 2.2 ? 1 : 0 }, geometry: { type: 'Point', coordinates: T.center } });
  });
  const col = new Map(polys.map((f) => [f.properties.k, f.properties]));
  const gl = D.glow.map((f) => ({ type: 'Feature', properties: col.get(f.properties.id + ':' + f.properties.i) || {}, geometry: f.geometry })).filter((f) => f.properties.k);
  return [FC(polys), FC(pts), FC(gl)];
}

/* ---------- plynulé rozsvěcení území ---------- */
const vis = new Map(), SRC = ['terr', 'pts', 'glow']; let raf = 0;
function animate() {
  cancelAnimationFrame(raf);
  let last = performance.now();
  const step = (now) => {
    const dt = Math.min(64, now - last) / (calm() ? 1 : 420); last = now; let more = false;
    for (const [k, o] of vis) {
      if (o.v === o.to) continue;
      o.v = o.v < o.to ? Math.min(o.to, o.v + dt) : Math.max(o.to, o.v - dt);
      if (o.v !== o.to) more = true;
      for (const source of SRC) map.setFeatureState({ source, id: k }, { v: o.v });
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
  drawMoves(); quiet();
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
  const [p, q, g] = terrData(); map.getSource('terr').setData(p); map.getSource('pts').setData(q); map.getSource('glow').setData(g);
  for (const [k, o] of vis) for (const source of SRC) map.setFeatureState({ source, id: k }, { v: o.v });
  map.setLayoutProperty('label', 'text-font', [S.ownNames ? 'BC Sans Bold' : 'NL Label']);
  map.getSource('names').setData(FC(D.names.map((x) => ({ type: 'Feature', properties: { k: x.k, n: L(x), z: x.z }, geometry: { type: 'Point', coordinates: x.p } }))));
  drawTowns(); drawPlaces();
  drawEvents(); refresh();
}
export const EVCOL = { battle: '#b3213d', treaty: '#7c3f8b', removal: '#8a4a22', law: '#3d4f9e', culture: '#0f918b', contact: '#2f86a6', rights: '#2c7b55', epidemic: '#6d6a1e' };
export function drawEvents() {
  if (!map || !map._nlReady) return;
  map.getSource('events').setData(FC(D.events.map((e, i) => ({ e, i })).filter(({ e }) => S.mode !== 'time' || e.y <= S.year).map(({ e, i }) => ({ type: 'Feature', properties: { i, y: String(e.y), c: EVCOL[e.k] || INK }, geometry: { type: 'Point', coordinates: e.p } }))));
}

/* ---------- kresby: značky krajiny, růžice, zvířata ---------- */
async function drawInk() {
  try {
    const m = await getJson('data/base/marks.json'), out = [];
    for (const [k, z, a] of m.m) { let x = 0, y = 0; const n = m.k[k], v = variants(n); for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; out.push({ type: 'Feature', properties: { i: n + ((i / 2) % v), z: z > 2 ? z : 0 }, geometry: { type: 'Point', coordinates: [x / 20, y / 20] } }); } }
    map.getSource('marks').setData(FC(out));
  } catch (e) { /* bez kreseb mapa funguje dál */ }
}
export function drawFauna() {
  if (!map || !map._nlReady || !D.fauna.length) return;
  addRose(map, D.eagle); addFauna(map, D.fauna);
  map.getSource('fauna').setData(FC(D.fauna.flatMap((a, i) => a.p.map((p, j) => ({ type: 'Feature', properties: { i: i * 10 + j, f: 'f-' + a.id, id: a.id, z: j ? 2.6 : 0 }, geometry: { type: 'Point', coordinates: p } })))));
}
export function drawPlaces() {
  if (!map || !map._nlReady) return;
  map.getSource('places').setData(FC(D.places.map((x) => ({ type: 'Feature', properties: { id: x.id, k: x.k, n: L(x.n), c: PLCOL[x.k], z: Math.max(3.2, x.z) }, geometry: { type: 'Point', coordinates: x.p } }))));
}
/* města přibývají s přiblížením: základ se načte hned, menší obce po čtvercích 4° až pro viditelný výřez */
const cells = new Map(); let towns = [], cellNames = null, townJob = false;
function drawTowns() {
  if (!map || !map._nlReady) return;
  const cs = S.lang === 'cs' ? D.exo : {};
  map.getSource('cities').setData(FC(towns.map(([n, x, y, z, p]) => ({ type: 'Feature', properties: { n: cs[n] || n, z: Math.max(3.6, z), p }, geometry: { type: 'Point', coordinates: [x, y] } }))));
}
export const townList = () => towns;
export async function needTowns() { if (cellNames) return false; try { const d = await getJson('data/towns/base.json'); if (cellNames) return false; cellNames = new Set(d.cells); towns = towns.concat(d.c); drawTowns(); return true; } catch (e) { return false; } }
async function loadTowns() {
  if (!layersOn.cities || !map || map.getZoom() < 3.4 || townJob) return;
  townJob = true;
  try {
    let add = false;
    if (!cellNames) await needTowns(); if (!cellNames) throw 0;
    if (map.getZoom() >= 5.9) {
      const b = map.getBounds(), want = [];
      for (let x = Math.floor(b.getWest() / 4) * 4; x <= b.getEast(); x += 4) for (let y = Math.floor(b.getSouth() / 4) * 4; y <= b.getNorth(); y += 4) { const k = x + '_' + y; if (cellNames.has(k) && !cells.has(k)) want.push(k); }
      if (want.length && want.length < 60) await Promise.all(want.map(async (k) => { cells.set(k, 1); try { towns = towns.concat(await getJson(`data/towns/${k}.json`)); add = true; } catch (e) { cells.delete(k); } }));
    }
    if (add) drawTowns();
  } catch (e) { /* zkusí se znovu při dalším pohybu */ }
  townJob = false;
}
/* při kvízu nic nenapovídá, v příběhu a na časové ose nic neruší */
function quiet() {
  const off = quizHide || S.mode === 'time', o = (id, v) => map.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none');
  o('place', layersOn.places && !off && !S.story); o('fauna', layersOn.fauna && !off && !S.story); o('city', layersOn.cities && !off);
}

/* ---------- vrstvy ---------- */
const lazy = {};
async function need(src, url, conv) { if (lazy[src]) return true; try { const d = await getJson(url); map.getSource(src).setData(conv ? conv(d) : d); lazy[src] = 1; return true; } catch (e) { emit('toast', t('layerFail')); return false; } }
const GROUP = { names: [], geo: ['n-sea', 'n-land'], events: ['ev-d', 'ev-n'], borders: ['borders'], cities: ['city'], places: ['place'], resus: ['resus-f', 'resus-l'], resca: ['resca-f', 'resca-l'], relief: ['relief', 'hills'], marks: ['marks', 'shore0', 'shore1', 'shore2', 'sea', 'rose'], fauna: ['fauna'] };
export const layerOn = (k) => layersOn[k];
export async function setLayer(k, v) {
  layersOn[k] = v; if (KEEP.includes(k)) store.set('layers', Object.fromEntries(KEEP.filter((x) => x !== 'relief' || !noRelief).map((x) => [x, layersOn[x]])));
  if (!map) return;
  if (k === 'd3') { set3d(v); return; }
  if (v && k === 'borders') await need('borders', 'data/base/borders.geojson');
  if (v && k === 'resus') await need('resus', 'data/reservations-us.geojson');
  if (v && k === 'resca') await need('resca', 'data/reservations-ca.geojson');
  GROUP[k].forEach((id) => map.setLayoutProperty(id, 'visibility', layersOn[k] ? 'visible' : 'none'));
  if (k === 'cities' && v) loadTowns();
  refresh();
}
function set3d(v) { if (v && !map.getSource('dem3d')) map.addSource('dem3d', map.getStyle().sources.dem); map.setTerrain(v ? { source: 'dem3d', exaggeration: 1.6 } : null); map.easeTo({ pitch: v ? 52 : 0, bearing: 0, duration: calm() ? 0 : 900 }); }

/* ---------- pohyb kamery ---------- */
export function homeView() {
  const w = innerWidth - pad.left - pad.right, h = innerHeight - pad.top - pad.bottom;
  const r = Math.min(w / 1.22, h / 1.48);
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
  await Promise.all([document.fonts.load('20px "NL Label"', 'Čřá A'), document.fonts.load('20px "BC Sans Bold"', 'Čřá A ᐃ'), document.fonts.load('16px "BC Sans Italic"', 'Čřá A'), document.fonts.load('16px "BC Sans Map"', 'Čřá A')]).catch(() => {});
  if (noRelief) layersOn.relief = false;                 // rychlé zkoušení bez výškových dat
  const st = style();
  if (!layersOn.relief) st.layers.forEach((l) => { if (GROUP.relief.includes(l.id)) l.layout = { visibility: 'none' }; });
  try {
    map = new M.Map({ container: 'map', style: st, attributionControl: false, ...homeView(), minZoom: 0.8, maxZoom: 11, maxPitch: 65, dragRotate: true, pitchWithRotate: true, touchPitch: true, fadeDuration: 250, renderWorldCopies: false, canvasContextAttributes: { antialias: !isPhone() } });
  } catch (e) { map = null; emit('toast', t('noGl')); return; }
  window.nlMap = map;
  map.touchZoomRotate.disableRotation();
  map.addControl(new M.ScaleControl({ unit: S.lang === 'en' ? 'imperial' : 'metric', maxWidth: 90 }), 'bottom-right');
  let demErr = false;
  map.on('error', (e) => { if (e && e.sourceId === 'dem' && !demErr && !navigator.onLine) { demErr = true; emit('toast', t('offline')); } });
  await new Promise((ok) => { let d = false; const f = () => { if (!d) { d = true; ok(); } }; map.once('style.load', f); setTimeout(f, 8000); });
  map._nlReady = true;
  addIcons(map); redraw(); addMarks(map); drawInk(); drawFauna();
  for (const k of KEEP) if (!layersOn[k] && k !== 'names') GROUP[k].forEach((id) => map.setLayoutProperty(id, 'visibility', 'none'));
  if (layersOn.events) setLayer('events', true); if (layersOn.borders) setLayer('borders', true);
  map.on('moveend', loadTowns);

  const terrAt = (pt) => { const p = isPhone() ? 6 : 1; const q = map.queryRenderedFeatures([[pt.x - p, pt.y - p], [pt.x + p, pt.y + p]], { layers: ['dots', 'terr-f'] }); const ks = [...new Set(q.map((f) => f.properties.k))].filter((k) => (vis.get(k) || {}).to > 0); return ks.map((k) => D.terr.find((T) => T.k === k)); };
  const spotAt = (pt) => { const p = isPhone() ? 9 : 2, ls = ['place', 'fauna', 'city'].filter((k) => map.getLayoutProperty(k, 'visibility') !== 'none'); return ls.length ? map.queryRenderedFeatures([[pt.x - p, pt.y - p], [pt.x + p, pt.y + p]], { layers: ls }).sort((a, b) => ls.indexOf(a.layer.id) - ls.indexOf(b.layer.id))[0] : null; };
  let hov = null; const tip = document.getElementById('tip');
  const setHov = (k) => { if (hov === k) return; for (const source of ['terr', 'glow']) { if (hov) map.setFeatureState({ source, id: hov }, { h: false }); if (k) map.setFeatureState({ source, id: k }, { h: true }); } hov = k; };
  if (matchMedia('(hover: hover)').matches) {
    map.on('mousemove', (e) => {
      if (quizHide) { map.getCanvas().style.cursor = 'crosshair'; tip.hidden = true; return; }
      const ev = layersOn.events ? map.queryRenderedFeatures(e.point, { layers: ['ev-d'] })[0] : null;
      const x0 = ev ? null : spotAt(e.point), T = ev || x0 ? null : terrAt(e.point).sort((a, b) => a.area - b.area)[0];
      setHov(T ? T.k : null); map.getCanvas().style.cursor = T || ev || x0 ? 'pointer' : '';
      tip.hidden = !(T || ev || x0);
      if (x0) { const q = x0.properties, k = x0.layer.id; tip.innerHTML = k === 'place' ? `<b>${esc(q.n)}</b><span>${esc(t('pl_' + q.k))}</span>` : k === 'fauna' ? `<b>${esc(L(D.fauna.find((f) => f.id === q.id).n))}</b><span>${esc(t('animal'))}</span>` : `<b>${esc(q.n)}</b><span>${esc(t('whoH'))}</span>`; }
      if (T) tip.innerHTML = `<b>${esc(L(T.n.name))}</b><span>${esc(L(T.label))}</span>`;
      if (ev) { const x = D.events[ev.properties.i]; tip.innerHTML = `<b>${x.y}</b><span>${esc(L(x.t))}</span>`; }
      if (T || ev || x0) tip.style.transform = `translate(${Math.min(e.point.x + 16, innerWidth - 230)}px, ${Math.max(8, e.point.y - 14)}px)`;
    });
    map.on('mouseout', () => { setHov(null); tip.hidden = true; });
  }
  map.on('click', (e) => {
    tip.hidden = true;
    const p = [e.lngLat.lng, e.lngLat.lat];
    if (quizHide) { emit('quizclick', p); return; }
    if (layersOn.events) { const f = map.queryRenderedFeatures([[e.point.x - 8, e.point.y - 8], [e.point.x + 8, e.point.y + 8]], { layers: ['ev-d'] })[0]; if (f) { emit('event', f.properties.i); return; } }
    const sp = spotAt(e.point);
    if (sp) { const k = sp.layer.id; if (k === 'city') emit('town', sp.properties.n, sp.geometry.coordinates); else emit(k === 'place' ? 'spot' : 'animal', sp.properties.id); return; }
    const hits = terrAt(e.point).sort((a, b) => a.area - b.area);
    if (hits.length) { const cur = hits.findIndex((T) => T.n.id === S.sel), T = cur >= 0 && hits.length > 1 ? hits[(cur + 1) % hits.length] : hits[0]; emit('pick', T, hits, p); return; }
    const res = ['resus-f', 'resca-f'].filter((id) => layersOn[id.split('-')[0]]); const r = res.length && map.queryRenderedFeatures(e.point, { layers: res })[0];
    if (r) { emit('reservation', r.properties, r.layer.id, p); return; }
    emit('place', p);
  });
  if (layersOn.relief) map.on('idle', () => document.documentElement.classList.add('map-idle')); else document.documentElement.classList.add('map-idle');
  on('changed', refresh);
}
