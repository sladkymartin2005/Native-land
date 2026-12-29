/* Mapa: zeměkoule MapLibre s vlastním podkladem (reliéf z otevřených výškových dat, obrysy Natural Earth). */
import * as M from 'nl/maplibre';
import { S, D, L, t, on, emit, onMap, inside, dist, getJson, calm, isPhone, V, nation, esc, store, norm } from 'nl/core';
import { PIGMENT } from 'nl/art';
import { ECOLOR } from 'nl/strings';
import { serveTiles, fine, detail, streams, streamLines, waterCell, waterNames, nameLine } from 'nl/base';
import { addFauna, addIcons, PLCOL } from 'nl/ink';
import { startCompass, scaleBar } from 'nl/compass';

M.setWorkerUrl(new URL('vendor/maplibre/maplibre-gl-worker.js?v=' + V, document.baseURI).href);
export let map = null;
export const pad = { top: 0, bottom: 0, left: 0, right: 0 };             // místo zakryté panelem a lištami
const FC = (f = []) => ({ type: 'FeatureCollection', features: f });
const INK = '#1c2a28', HALO = 'rgba(240,240,230,.82)', RED = '#8c2b1c';
const ASIDE = ['center', [0, 0], 'top', [0, 0.4], 'bottom', [0, -0.4], 'top', [0, 1.3], 'bottom', [0, -1.3], 'left', [1.4, 0], 'right', [-1.4, 0], 'top', [0, 2.2], 'bottom', [0, -2.2]];        // kam jméno národa uhne ikoně osady; zdálky jen o kousek
const CAMPZ = 4.6;                                                                                         // osady se ukážou až po větším přiblížení (přání majitele)
const zi = (...a) => ['interpolate', ['linear'], ['zoom'], ...a];
const KEEP = ['large', 'names', 'geo', 'events', 'borders', 'cities', 'places', 'fauna', 'camps', 'relief', 'means'];                                    // volby, které si aplikace pamatuje
const noRelief = new URLSearchParams(location.search).has('norelief');
const TILT = 58;                                                        // náklon mapy ve 3D
const layersOn = { large: false, names: true, geo: true, events: false, borders: false, cities: true, places: true, resus: false, resca: false, relief: true, fauna: true, camps: true, means: false, d3: false, ...store.get('layers', {}) };

/* Barvy podkladu jsou nezávislé na filtru, výběru i době. Při změně
   přenastavíme pouze kresbu. Mapa, kamera i načtené dlaždice zůstanou stejné. */
export const papers = ['terrain', 'paper', 'dusk'];
const savedPaper = store.get('paper');
export let paper = papers.includes(savedPaper) ? savedPaper : 'terrain';
/* výplň území: zdálky drží tvar, zblízka zeslábne, aby pod ní krajina nezšedla; barvu tam nese lem uvnitř hranice */
const wash = (k) => ['*', ['coalesce', ['feature-state', 'v'], 0], ['case', ['==', ['get', 'full'], 1], 1, k], ['case', ['boolean', ['feature-state', 'h'], false], ['+', ['get', 'o'], 0.14], ['get', 'o']]];
function pigments(id) {
  const dark = id === 'dusk', light = id === 'paper';
  const ink = dark ? '#fff5db' : light ? '#342c22' : '#102624';
  const halo = dark ? 'rgba(11,28,37,.96)' : light ? 'rgba(252,244,218,.95)' : 'rgba(244,245,226,.9)';
  const ocean = dark ? '#0c2232' : light ? '#9ebcbe' : '#345664';                 // stejný odstín, jaký mají dlaždice: než se načtou, není vidět rozdíl a na 180. poledníku ani spára
  const ground = dark ? '#364d50' : light ? '#f5ebd2' : '#abb191';
  const water = dark ? '#6891a0' : light ? '#5d8991' : '#38768b';
  const label = { 'text-color': ink, 'text-halo-color': halo, 'text-halo-width': 1.4, 'text-halo-blur': .5 };
  const small = { ...label, 'text-halo-width': 1.25, 'text-color': dark ? '#d2e3df' : '#384036' };
  return {
    bg: { 'background-color': ocean },
    land: { 'fill-color': ground },
    paint: { 'raster-opacity': dark ? .62 : light ? .50 : 1, 'raster-saturation': light ? -.52 : dark ? -.45 : 0,
      'raster-contrast': light ? .06 : 0, 'raster-brightness-max': dark ? .46 : 1 },
    hills: { 'hillshade-shadow-color': dark ? '#071723' : '#3a3a30', 'hillshade-highlight-color': dark ? '#8ca7a5' : '#fff8e4', 'hillshade-accent-color': dark ? '#0f2430' : '#6d6a55' },
    seam: { 'line-color': dark ? '#142c39' : light ? '#8ba9ae' : '#2b4d5c' },
    sea: { 'line-color': light ? '#526f75' : '#b5d4d7', 'line-opacity': zi(1, .34, 4, .26, 6, 0) },
    rivers: { 'line-color': water }, streams: { 'line-color': water }, brooks: { 'line-color': water },
    water: { 'fill-color': ['match', ['get', 'sea'], 1, dark ? '#25465a' : light ? '#a9c4c6' : '#7fa7ad', dark ? '#1b3d51' : light ? '#abc7cc' : '#6698a5'] },
    bank: { 'line-color': dark ? '#7fa3ae' : '#2f5d6b' },
    'terr-l': { 'line-color': dark ? ['get', 'night'] : ['get', 'd'], 'line-opacity': ['*', ['coalesce', ['feature-state', 'v'], 0], dark ? .72 : .85] },
    'terr-s': { 'line-color': dark ? '#f1cc7d' : '#153436', 'line-width': zi(2, 1.7, 6, 2.7) },
    borders: { 'line-color': dark ? '#b3c4be' : '#33463f' },
    'n-land': { ...small, 'text-color': dark ? '#c3cdbf' : '#5a4a30', 'text-halo-width': 1.1 }, 'n-range': { ...small, 'text-color': dark ? '#dcd6bd' : '#46361f', 'text-halo-width': 1.3 },
    'n-river': { ...small, 'text-color': dark ? '#afd6e0' : '#1d4a63', 'text-halo-width': 1.3 },
    'n-brook': { ...small, 'text-color': dark ? '#afd6e0' : '#1d4a63', 'text-halo-width': 1.2 }, 'n-lake': { ...small, 'text-color': dark ? '#c4e2ea' : '#143f56', 'text-halo-width': 1.1 },
    'n-sea': { ...small, 'text-color': light ? '#214d5e' : '#d4e5e9', 'text-halo-color': light ? '#d4e2dcaa' : '#153643aa' },
    'n-grid': { 'text-color': light ? '#3f6069' : '#c3d9db', 'text-halo-color': light ? '#c9dad8aa' : '#15364388', 'text-halo-width': .8 },
    label, city: small, place: small, 'ev-n': label, 'stop-n': label,
    dots: { 'circle-color': dark ? ['get', 'night'] : ['get', 'd'], 'circle-stroke-color': dark ? '#152b35' : '#f8f2db' }
  };
}
/* jména: když je vybraný národ nebo příběh, ostatní zůstanou čitelná, jen tenčí a bez obrysu (průhlednost celého popisku je dělala rozmazané) */
function inkNames() {
  const c = pigments(paper).label, hot = S.story ? ['in', ['get', 'id'], ['literal', S.story]] : S.sel ? ['==', ['get', 'id'], S.sel] : null, [soft, haze] = { dusk: ['rgba(255,245,219,.6)', 'rgba(11,28,37,.35)'], paper: ['rgba(52,44,34,.62)', 'rgba(252,244,218,.35)'], terrain: ['rgba(16,38,36,.66)', 'rgba(244,245,226,.3)'] }[paper];
  for (const [k, a, b] of [['text-color', c['text-color'], soft], ['text-halo-color', c['text-halo-color'], haze], ['text-halo-width', c['text-halo-width'], .9]]) map.setPaintProperty('label', k, hot ? ['case', hot, a, b] : a);
}
export function changePaper(id) {
  if (!papers.includes(id)) return;
  paper = id; store.set('paper', id);
  document.body.dataset.paper = id;
  if (!map?._nlReady) return;
  for (const [layer, paint] of Object.entries(pigments(id))) {
    for (const [key, value] of Object.entries(paint)) map.setPaintProperty(layer, key, value);
  }
  inkNames();
}

/* Měření po oblouku hlavní kružnice. Jednotlivé délky jsou v km.
   Body existují jen do ukončení měření. */
let pathPoints = null;
export const measuring = () => pathPoints !== null;
export function circleArc(a, b) {
  const R = Math.PI / 180;
  const [lon, lat] = a.map(x => x * R), [end, phi] = b.map(x => x * R);
  const x = Math.cos(phi) * Math.sin(end - lon);
  const y = Math.cos(lat) * Math.sin(phi) - Math.sin(lat) * Math.cos(phi) * Math.cos(end - lon);
  const angle = Math.atan2(Math.hypot(x, y), Math.sin(lat) * Math.sin(phi) + Math.cos(lat) * Math.cos(phi) * Math.cos(end - lon));
  const bearing = Math.atan2(x, y), count = Math.max(1, Math.ceil(angle / R));
  const line = [a];
  for (let i = 1; i < count; i++) {
    const s = angle * i / count;
    const h = Math.sin(lat) * Math.cos(s) + Math.cos(lat) * Math.sin(s) * Math.cos(bearing);
    const l = lon + Math.atan2(Math.sin(bearing) * Math.sin(s) * Math.cos(lat), Math.cos(s) - Math.sin(lat) * h);
    line.push([l / R, Math.asin(Math.max(-1, Math.min(1, h))) / R]);
  }
  line.push(b);
  return line;
}
function measureDraw() {
  const points = pathPoints || [], features = [], line = [];
  let length = 0;
  points.forEach((p, i) => {
    features.push({ type: 'Feature', properties: { i: String(i + 1) }, geometry: { type: 'Point', coordinates: p } });
    if (!i) return;
    const arc = circleArc(points[i - 1], p);
    length += dist(points[i - 1], p);
    for (const [lng, lat] of arc.slice(i === 1 ? 0 : 1)) {
      const prev = line.length ? line[line.length - 1][0] : lng;
      line.push([lng + 360 * Math.round((prev - lng) / 360), lat]);
    }
  });
  if (line.length) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line } });
  map.getSource('measure').setData(FC(features));
  emit('distance', points.length, length);
}
export function measure(action) {
  if (!map?._nlReady) return false;
  if (action === 'start') {
    pathPoints = [];
    map.doubleClickZoom.disable();
    map.getCanvas().style.cursor = 'crosshair';
  } else if (action === 'end') {
    pathPoints = null;
    map.doubleClickZoom.enable();
    map.getCanvas().style.cursor = '';
  } else if (action === 'undo') pathPoints?.pop();
  else if (action === 'clear') pathPoints = [];
  measureDraw();
  return true;
}

/* ---------- styl ---------- */
function labelScale() {
  const size = (a, b, c) => {
    const k = layersOn.large ? 1.32 : 1;
    return ['match', ['get', 's'], 3, a * k, 2, b * k, c * k];
  };
  return zi(1.6, size(12.5, 11.4, 10.7), 3, size(15, 13.4, 12), 6, size(22, 18, 15));
}
/* síla čáry podle průtoku: k = log2(m³/s ÷ 4), tedy 0 = potok s průtokem 4 m³/s, 12 = ústí Mississippi */
const flow = (...a) => ['interpolate', ['linear'], ['get', 'k'], ...a], riverWidth = zi(2, flow(6, .4, 12, 1.1), 5, flow(4, .5, 8, 1.3, 12, 2.6), 8, flow(0, .6, 4, 1.4, 8, 2.8, 12, 4.4), 11, flow(0, 1.3, 4, 3, 8, 5.5, 12, 8));
function style() {
  const spec = {
    version: 8, projection: { type: 'globe' },
    sky: { 'sky-color': '#07191e', 'horizon-color': '#93b2b8', 'fog-color': '#1d3a42', 'fog-ground-blend': 0.6, 'horizon-fog-blend': 0.5, 'sky-horizon-blend': 0.8, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.7, 5, 0.35, 7, 0] },
    sources: {
      dem: { type: 'raster-dem', tiles: ['nlh://{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 128, minzoom: 2, maxzoom: 12 },
      land: { type: 'geojson', data: 'data/base/land.geojson?v=' + V }, rivers: { type: 'geojson', data: 'data/base/rivers.geojson?v=' + V },
      paint: { type: 'raster', tiles: ['nl://{z}/{x}/{y}'], tileSize: 256, minzoom: 2, maxzoom: fine && !noRelief ? 12 : 8 }, sea: { type: 'geojson', data: 'data/base/sea.geojson?v=' + V }, streams: { type: 'geojson', data: FC(), tolerance: .2 }, water: { type: 'geojson', data: FC(), tolerance: .2 }, wnames: { type: 'geojson', data: FC() },
      camps: { type: 'geojson', data: FC() }, fauna: { type: 'geojson', data: FC(), promoteId: 'i' }, grid: { type: 'geojson', data: FC() }, ranges: { type: 'geojson', data: FC() },
      borders: { type: 'geojson', data: FC() }, resus: { type: 'geojson', data: FC() }, resca: { type: 'geojson', data: FC() },
      terr: { type: 'geojson', data: FC(), promoteId: 'k' }, pts: { type: 'geojson', data: FC(), promoteId: 'k' }, names: { type: 'geojson', data: FC() }, cities: { type: 'geojson', data: FC(), buffer: 64 }, places: { type: 'geojson', data: FC() }, means: { type: 'geojson', data: FC() }, glow: { type: 'geojson', data: FC(), promoteId: 'k', tolerance: 1.6 },
      measure: { type: 'geojson', data: FC() },
      events: { type: 'geojson', data: FC() }, route: { type: 'geojson', data: FC() }, stops: { type: 'geojson', data: FC() }, moves: { type: 'geojson', data: FC() },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#345664' } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#b4b8a3', 'fill-antialias': true } },
      { id: 'paint', type: 'raster', source: 'paint', paint: { 'raster-fade-duration': 260, 'raster-resampling': 'linear' } },       // barvy krajiny, stínované hory a mořské dno (js/base.js)
      { id: 'hills', type: 'hillshade', source: 'dem', layout: { visibility: fine ? 'none' : 'visible' }, minzoom: 7.4, paint: { 'hillshade-exaggeration': zi(7.4, 0, 8.6, .3, 10, .5), 'hillshade-illumination-direction': 315 } },       // starší prohlížeče: svahy zblízka dokresluje mapa sama, jinak js/shade.js
      { id: 'seam', type: 'line', source: 'sea', filter: ['==', ['get', 's'], 1], paint: { 'line-color': '#2b4d5c', 'line-width': 1.8 } },
      { id: 'sea', type: 'line', source: 'sea', paint: { 'line-color': '#c6d5d6', 'line-width': 0.6, 'line-opacity': zi(1, 0.16, 4, 0.12, 6, 0) } },              // poledníky a rovnoběžky
      { id: 'resca-f', type: 'fill', source: 'resca', paint: { 'fill-color': ['match', ['get', 't'], 'c', '#2f6f7d', '#3a2a1c'], 'fill-opacity': ['match', ['get', 't'], 'c', 0.2, 0.55] } },
      { id: 'resca-l', type: 'line', source: 'resca', paint: { 'line-color': ['match', ['get', 't'], 'c', '#2f6f7d', '#3a2a1c'], 'line-width': zi(3, 0.4, 7, 1), 'line-opacity': 0.8 } },
      { id: 'resus-f', type: 'fill', source: 'resus', paint: { 'fill-color': '#3a2a1c', 'fill-opacity': 0.42 } },
      { id: 'resus-l', type: 'line', source: 'resus', paint: { 'line-color': '#3a2a1c', 'line-width': zi(3, 0.5, 7, 1.2) } },
      { id: 'terr-f', type: 'fill', source: 'terr', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4, wash(1), 6.4, wash(.42)] } },
      // hranice jsou přibližné: barva se od nich dovnitř ztrácí a čára je jen tečkovaná; u moře a jezer hranici tvoří sám břeh
      { id: 'terr-g', type: 'line', source: 'glow', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': zi(2, 3.6, 4, 11, 7, 30), 'line-offset': zi(2, -1.7, 4, -5, 7, -13.5), 'line-blur': zi(2, 1.2, 4, 6.5, 7, 19), 'line-opacity': ['*', ['coalesce', ['feature-state', 'v'], 0], ['case', ['boolean', ['feature-state', 'h'], false], 0.98, 0.74]] } },
      // voda leží nad barvou území, aby zůstala vodou: zdálky velké toky, uprostřed střední řeky, zblízka každá řeka, jezero a břeh (js/base.js, waterCell)
      { id: 'rivers', type: 'line', source: 'rivers', maxzoom: 6, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-opacity': zi(2, .5, 4, .85, 5.2, .85, 5.8, 0), 'line-width': riverWidth } },
      { id: 'streams', type: 'line', source: 'streams', minzoom: 5, maxzoom: 8, filter: ['>=', ['get', 'k'], ['step', ['zoom'], 5, 6, 4]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-opacity': zi(5.1, 0, 5.7, .88, 7.2, .88, 7.8, 0), 'line-width': riverWidth } },
      { id: 'brooks', type: 'line', source: 'water', minzoom: 7, filter: ['>=', ['coalesce', ['get', 'k'], -1], ['step', ['zoom'], 2, 8, 1, 9, 0]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-opacity': zi(7.1, 0, 7.7, .92), 'line-width': riverWidth } },
      { id: 'water', type: 'fill', source: 'water', minzoom: 7, filter: ['has', 'sea'], paint: { 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7.1, 0, 7.8, ['match', ['get', 'sea'], 1, 0, .8], 9.4, 1] } },
      { id: 'bank', type: 'line', source: 'water', minzoom: 7, filter: ['has', 'bank'], layout: { 'line-join': 'round' }, paint: { 'line-width': zi(7, .5, 9, .9, 11, 1.5), 'line-opacity': zi(7.1, 0, 8, .55, 9.4, .8) } },
      { id: 'terr-l', type: 'line', source: 'glow', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'd'], 'line-width': zi(2, 0.8, 6, 1.5), 'line-dasharray': [0.01, 2.4], 'line-opacity': ['*', ['coalesce', ['feature-state', 'v'], 0], 0.85] } },
      { id: 'terr-s', type: 'line', source: 'terr', filter: ['==', ['get', 'id'], ''], layout: { 'line-join': 'round' }, paint: { 'line-color': '#fbf8ec', 'line-width': zi(2, 1.4, 6, 2.4), 'line-opacity': ['coalesce', ['feature-state', 'v'], 0] } },
      { id: 'borders', type: 'line', source: 'borders', layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': '#33463f', 'line-width': ['match', ['get', 'k'], 0, 1.6, 0.8], 'line-opacity': ['match', ['get', 'k'], 0, 0.75, 0.45], 'line-dasharray': [3, 2] } },
      { id: 'dots', type: 'circle', source: 'pts', filter: ['==', ['get', 'dot'], 1], maxzoom: 6.5, paint: { 'circle-radius': zi(2, 2.8, 5, 4.6), 'circle-color': ['get', 'd'], 'circle-stroke-color': '#f4f2e6', 'circle-stroke-width': 1.1, 'circle-opacity': ['coalesce', ['feature-state', 'v'], 0], 'circle-stroke-opacity': ['coalesce', ['feature-state', 'v'], 0] } },
      { id: 'moves', type: 'line', source: 'moves', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fffbe8', 'line-width': 2.4, 'line-dasharray': [0.2, 2.2], 'line-opacity': 0.95 } },
      // trasa jako ve výpravném deníku: projitý kus inkoustem na světlém papíru, zbytek jen tečkovaně
      { id: 'route-b', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#f8f2df', 'line-width': zi(2, 5, 7, 8.5), 'line-opacity': ['match', ['get', 'p'], 1, .86, .34] } },
      { id: 'route-r', type: 'line', source: 'route', filter: ['==', ['get', 'p'], 0], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#4f2a1c', 'line-width': zi(2, 2, 7, 3), 'line-dasharray': [.01, 2.5], 'line-opacity': .8 } },
      { id: 'route-l', type: 'line', source: 'route', filter: ['==', ['get', 'p'], 1], layout: { 'line-join': 'round' }, paint: { 'line-color': RED, 'line-width': zi(2, 2.2, 7, 3.4), 'line-dasharray': [2.6, 1.3] } },
      // názvy krajiny jako v atlase: voda kurzívou, řeky podél toku, pohoří prostrkanými verzálkami podél hřebene, stupně u okrajů mřížky
      { id: 'n-grid', type: 'symbol', source: 'grid', maxzoom: 5.5, layout: { 'text-field': ['get', 'n'], 'text-font': ['BC Sans Map Italic'], 'text-size': zi(1.5, 9, 4, 11), 'text-anchor': 'bottom-left', 'text-offset': [.3, -.1], 'text-padding': 1 }, paint: { 'text-opacity': zi(1.5, .5, 4, .62, 5.4, 0) } },
      { id: 'n-river', type: 'symbol', source: 'ranges', filter: ['all', ['==', ['get', 'k'], 'river'], ['<=', ['get', 'z'], ['zoom']]], maxzoom: 6.4, layout: { 'text-field': ['get', 'n'], 'symbol-placement': 'line', 'symbol-spacing': 700, 'text-font': ['BC Sans Map Italic'], 'text-size': zi(4, 11, 7, 14), 'text-letter-spacing': .08, 'text-offset': [0, -.62], 'text-max-angle': 32, 'text-padding': 4 }, paint: {} },
      { id: 'n-sea', type: 'symbol', source: 'names', filter: ['all', ['in', ['get', 'k'], ['literal', ['sea', 'lake']]], ['<=', ['get', 'z'], ['zoom']]], layout: { 'text-field': ['get', 'n'], 'text-font': ['BC Sans Map Italic'], 'text-size': ['match', ['get', 'k'], 'sea', 14, 12], 'text-letter-spacing': ['match', ['get', 'k'], 'sea', .2, .05], 'text-line-height': 1.35, 'text-max-width': 7 }, paint: {} },
      { id: 'n-brook', type: 'symbol', source: 'wnames', minzoom: 5, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['<=', ['get', 'z'], ['zoom']]], layout: { 'text-field': ['get', 'n'], 'symbol-placement': 'line', 'symbol-spacing': 520, 'text-font': ['BC Sans Map Italic'], 'text-size': zi(5, 10.5, 8, 12.5, 11, 15), 'text-letter-spacing': .06, 'text-offset': [0, -.68], 'text-max-angle': 32, 'text-padding': 5, 'symbol-sort-key': ['get', 'z'] }, paint: { 'text-opacity': zi(5, .7, 6.4, 1) } },
      { id: 'n-lake', type: 'symbol', source: 'wnames', minzoom: 4.4, filter: ['all', ['==', ['geometry-type'], 'Point'], ['<=', ['get', 'z'], ['zoom']]], layout: { 'text-field': ['get', 'n'], 'text-font': ['BC Sans Map Italic'], 'text-size': zi(5, 11, 8, 12.5, 11, 15), 'text-max-width': 6, 'text-line-height': 1.15, 'text-padding': 4, 'symbol-sort-key': ['get', 'z'] }, paint: {} },
      { id: 'n-land', type: 'symbol', source: 'names', filter: ['all', ['==', ['get', 'k'], 'plain'], ['<=', ['get', 'z'], ['zoom']]], layout: { 'text-field': ['get', 'n'], 'text-font': ['BC Sans Bold'], 'text-size': 11, 'text-letter-spacing': .16, 'text-line-height': 1.3, 'text-max-width': 8 }, paint: {} },
      { id: 'fauna', type: 'symbol', source: 'fauna', filter: ['<=', ['get', 'z'], ['zoom']], layout: { 'icon-image': ['get', 'f'], 'icon-size': zi(1.5, 0.5, 4, 0.72, 7, 1), 'icon-padding': 1 }, paint: { 'icon-opacity': 0.72 } },
      { id: 'city', type: 'symbol', source: 'cities', minzoom: 3.6, filter: ['<=', ['get', 'z'], ['zoom']], layout: { 'icon-image': ['step', ['get', 'p'], 'town0', 2e4, 'town1', 3e5, 'town2'], 'text-field': ['get', 'n'], 'text-font': ['BC Sans Map'], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, ['step', ['get', 'p'], 10.5, 2e4, 11, 3e5, 12], 8, ['step', ['get', 'p'], 11.5, 2e4, 13, 3e5, 16]], 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 0.55, 'text-padding': 3, 'icon-padding': 1, 'text-max-width': 9, 'symbol-sort-key': ['-', 0, ['get', 'p']] }, paint: { 'text-color': '#3a372b', 'text-halo-color': 'rgba(243,240,222,.92)', 'text-halo-width': 1.3, 'text-opacity': zi(3.6, 0, 4, 1), 'icon-opacity': zi(3.6, 0, 4, 1) } },
      { id: 'place', type: 'symbol', source: 'places', minzoom: 3.2, filter: ['<=', ['get', 'z'], ['zoom']], layout: { 'icon-image': ['concat', 'p-', ['get', 'k']], 'icon-size': zi(3.4, 0.66, 6, 0.92, 10, 1.15), 'icon-padding': 1, 'text-field': ['step', ['zoom'], '', 5.4, ['get', 'n']], 'text-font': ['BC Sans Map'], 'text-size': zi(5, 11, 9, 13.5), 'text-anchor': 'top', 'text-offset': [0, 0.75], 'text-max-width': 9, 'text-line-height': 1.1, 'text-optional': true, 'text-padding': 2 }, paint: { 'text-color': ['get', 'c'], 'text-halo-color': 'rgba(244,242,230,.9)', 'text-halo-width': 1.3, 'icon-opacity': zi(3.2, 0, 3.6, 1) } },
      { id: 'n-range', type: 'symbol', source: 'ranges', filter: ['all', ['==', ['get', 'k'], 'mount'], ['<=', ['get', 'z'], ['zoom']]], layout: { 'symbol-placement': 'line', 'symbol-spacing': 900, 'text-field': ['get', 'n'], 'text-font': ['BC Sans Bold'], 'text-size': zi(3, 10.5, 6, 14), 'text-letter-spacing': zi(3, .14, 6, .4), 'text-max-angle': 40, 'text-padding': 0 }, paint: {} },               // má přednost před městy a zvířaty
      { id: 'label', type: 'symbol', source: 'pts', filter: ['==', ['get', 'k'], ''], layout: { 'text-field': ['get', 'n'], 'text-font': ['BC Sans Bold'], 'text-size': labelScale(), 'text-letter-spacing': 0.03, 'text-max-width': 8, 'text-line-height': 1.12, 'text-padding': 4, 'symbol-sort-key': ['get', 'r'], 'text-variable-anchor-offset': ['step', ['zoom'], ['literal', ASIDE.slice(0, 6)], 4, ['literal', ASIDE]] }, paint: { 'text-color': INK, 'text-halo-color': HALO, 'text-halo-width': 1.2, 'text-halo-blur': 0.4 } },
      { id: 'mean', type: 'symbol', source: 'means', filter: ['<=', ['get', 'z'], ['zoom']], layout: { visibility: 'none', 'text-field': ['format', ['get', 'n'], { 'text-font': ['literal', ['BC Sans Bold']] }, '\n', {}, ['get', 'm'], { 'text-font': ['literal', ['BC Sans Map']] }], 'text-font': ['BC Sans Bold'], 'text-size': zi(2, 12, 5, 13.5, 8, 15), 'text-max-width': 10, 'text-line-height': 1.22, 'text-padding': 4, 'symbol-sort-key': ['get', 'z'] }, paint: { 'text-color': '#2b2a1e', 'text-halo-color': 'rgba(246,243,228,.94)', 'text-halo-width': 1.7, 'text-halo-blur': 0.3 } },      // co znamenají jména (js/names.js)
      { id: 'camp', type: 'symbol', source: 'camps', minzoom: CAMPZ, filter: ['==', ['get', 'id'], ''], layout: { 'icon-image': 'camp', 'icon-size': zi(CAMPZ, 0.8, 7, 1.08), 'icon-padding': 0, 'symbol-sort-key': ['get', 'z'] } },                 // osady k navštívení (js/camera.js)
      { id: 'ev-d', type: 'circle', source: 'events', layout: { visibility: 'none' }, paint: { 'circle-radius': zi(2, 5, 6, 8), 'circle-color': '#fffbe8', 'circle-stroke-color': ['get', 'c'], 'circle-stroke-width': zi(2, 2.6, 6, 4) } },
      { id: 'ev-n', type: 'symbol', source: 'events', minzoom: 4, layout: { visibility: 'none', 'text-field': ['get', 'y'], 'text-font': ['BC Sans Bold'], 'text-size': 11.5, 'text-offset': [0, 1.1], 'text-anchor': 'top' }, paint: { 'text-color': INK, 'text-halo-color': HALO, 'text-halo-width': 1.5 } },
      { id: 'stop-d', type: 'circle', source: 'stops', paint: { 'circle-radius': ['match', ['get', 'on'], 1, 11, 9], 'circle-color': ['match', ['get', 'on'], 1, RED, '#f8f2df'], 'circle-stroke-color': ['match', ['get', 'on'], 1, '#f8f2df', RED], 'circle-stroke-width': ['match', ['get', 'on'], 1, 2, 1.6] } },
      { id: 'stop-k', type: 'symbol', source: 'stops', layout: { 'text-field': ['to-string', ['get', 'k']], 'text-font': ['BC Sans Bold'], 'text-size': ['match', ['get', 'on'], 1, 13, 12], 'text-allow-overlap': true, 'text-ignore-placement': true, 'symbol-sort-key': ['get', 'on'] }, paint: { 'text-color': ['match', ['get', 'on'], 1, '#fffaf0', RED] } },
      { id: 'stop-n', type: 'symbol', source: 'stops', layout: { 'text-field': ['format', ['get', 'n'], {}, ['case', ['==', ['get', 'd'], ''], '', ['concat', '\n', ['get', 'd']]], { 'text-font': ['literal', ['BC Sans Map Italic']], 'font-scale': .94 }], 'text-font': ['BC Sans Bold'], 'text-size': 13, 'text-justify': 'auto', 'text-line-height': 1.25, 'text-optional': true, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 1.15 }, paint: { 'text-color': INK, 'text-halo-color': HALO, 'text-halo-width': 1.8 } },
      { id: 'measure-edge', type: 'line', source: 'measure', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': 6, 'line-color': '#132c30' } },
      { id: 'measure-path', type: 'line', source: 'measure', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': 3, 'line-color': '#f7c151' } },
      { id: 'measure-dot', type: 'circle', source: 'measure', filter: ['has', 'i'], paint: { 'circle-radius': 11, 'circle-color': '#132c30', 'circle-stroke-color': '#f7c151', 'circle-stroke-width': 2 } },
      { id: 'measure-index', type: 'symbol', source: 'measure', filter: ['has', 'i'], layout: { 'text-field': ['get', 'i'], 'text-font': ['BC Sans Bold'], 'text-size': 12, 'text-allow-overlap': true }, paint: { 'text-color': '#fff9e8' } },
    ],
  };
  const colors = pigments(paper);
  for (const layer of spec.layers) if (colors[layer.id]) Object.assign(layer.paint, colors[layer.id]);
  return spec;
}

/* ---------- barvy území ---------- */
function mix(hex, to, k) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = p(hex), b = p(to); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join(''); }
/* na mapě jsou barvy tlumené: sytá barva se smísí se šedí stejné světlosti */
export const mute = (hex) => { const g = Math.round([1, 3, 5].reduce((s, i, k) => s + parseInt(hex.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0)).toString(16).padStart(2, '0'); return mix(hex, '#' + g + g + g, 0.12); };
export function colorOf(n) {
  const base = S.colorBy === 'family' ? (D.families[n.family] || {}).color || '#777777' : S.colorBy === 'eco' ? ECOLOR[n.eco[0]] : (PIGMENT[n.region] || PIGMENT.plains).c;
  const same = D.nations.filter((x) => x.region === n.region), k = same.indexOf(n) % 4;      // sousedé stejné barvy se jemně liší světlostí
  return mix(mute(base), k % 2 ? '#ffffff' : '#0b1c1f', [0, 0.13, 0.12, 0.22][k]);
}
const keyName = (n) => (S.ownNames && n.own || L(n.name));
function terrData() {
  const polys = [], pts = [];
  const order = D.terr.slice().sort((a, b) => b.area - a.area);
  order.forEach((T, r) => {
    const ci = S.compare ? S.compare.indexOf(T.n.id) : -1, c = ci === 0 ? '#0f918b' : ci === 1 ? '#b3213d' : colorOf(T.n), d = mix(c, '#0b1c1f', 0.45), big = Math.max(T.box[2] - T.box[0], T.box[3] - T.box[1]);
    const p = { k: T.k, id: T.n.id, full: T.kind === 'res' || T.kind === 'moved' ? 1 : 0, c, d, night: mix(c, '#e1e9d8', .48), o: T.kind === 'res' || T.kind === 'moved' ? 0.55 : .06 + .28 * Math.max(0, Math.min(1, (11 - big) / 9)) };        // velké území nese lem, malé výplň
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
    const dt = Math.max(0, Math.min(64, now - last)) / (calm() ? 1 : 420); last = now; let more = false;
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
  const act = [], home = new Set();
  for (const T of D.terr) {
    const show = quizHide ? !!(only && only.includes(T.k)) : onMap(T), dim = (S.sel && S.sel !== T.n.id) || (S.compare && !S.compare.includes(T.n.id)) || (S.story && !S.story.includes(T.n.id));
    const late = S.sel === T.n.id && S.mode !== 'time' && S.terr != null && S.terr !== T.i;
    const to = !show ? 0 : dim ? 0.22 : late ? 0.5 : 1, o = vis.get(T.k) || { v: 0 };
    o.to = to; vis.set(T.k, o);
    if (show && !quizHide && !twin(T)) act.push(T.k);
    if (show) home.add(T.n.id);
  }
  animate();
  const said = ['in', ['get', 'k'], ['literal', layersOn.names ? act : []]];
  map.setFilter('label', Math.min(innerWidth, innerHeight) < 500 ? ['all', said, ['any', ['!=', ['get', 'id'], 'aleut'], ['>=', ['zoom'], 2]]] : said);         // na celé zeměkouli by jméno Aleutů přesahovalo okraj telefonu
  inkNames();
  map.setFilter('camp', ['all', ['in', ['get', 'id'], ['literal', [...home]]], ['any', ['<=', ['get', 'z'], ['zoom']], ['==', ['get', 'id'], S.sel || '']]]);
  map.setLayoutProperty('camp', 'symbol-sort-key', S.sel ? ['case', ['==', ['get', 'id'], S.sel], 0, ['get', 'z']] : ['get', 'z']);
  map.setPaintProperty('camp', 'icon-opacity', zi(CAMPZ, 0, CAMPZ + 0.25, S.sel ? ['case', ['==', ['get', 'id'], S.sel], 1, 0.4] : 1));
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
/* hladká čára přes body hřebene, aby se název nelámal */
function smooth(P) { const o = []; for (let i = 0; i < P.length - 1; i++) { const [a, b, c, d] = [P[i - 1] ?? P[i], P[i], P[i + 1], P[i + 2] ?? P[i + 1]]; for (let k = 0; k < 8; k++) { const u = k / 8; o.push([0, 1].map((j) => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3))); } } return [...o, P.at(-1)]; }
export function redraw() {
  if (!map || !map._nlReady) return;
  const [p, q, g] = terrData(); map.getSource('terr').setData(p); map.getSource('pts').setData(q); map.getSource('glow').setData(g);
  for (const [k, o] of vis) for (const source of SRC) map.setFeatureState({ source, id: k }, { v: o.v });
  const point = (p, q) => ({ type: 'Feature', properties: q, geometry: { type: 'Point', coordinates: p } }), trail = (x, l, n) => ({ type: 'Feature', properties: { n, k: x.k, z: x.z }, geometry: { type: 'LineString', coordinates: l } });
  map.getSource('names').setData(FC(D.names.filter((x) => !x.l).map((x) => point(x.p, { k: x.k, n: x.k === 'plain' ? L(x).toLocaleUpperCase(S.lang) : L(x), z: x.z }))));
  map.getSource('ranges').setData(FC(D.names.filter((x) => x.l).flatMap((x) => (x.r ? x.l.map((l) => trail(x, l, L(x))) : trail(x, smooth(x.l), L(x).toLocaleUpperCase(S.lang))))));
  map.getSource('grid').setData(FC([...[20, 30, 40, 50, 60].flatMap((y) => [-150, -140, -50, -40].filter((x) => y < 50 || x === -40 || x === -150).filter((x) => !(y === 60 && x === -150)).map((x) => point([x, y], { n: y + '°' }))), ...[[-140, 10], [-130, 10], [-120, 10], [-110, 10], [-100, 10], [-60, 20], [-70, 30], [-60, 40]].map(([x, y]) => point([x, y], { n: -x + '°' }))]));
  if (wetDone.names) waterNames().then(wetNames, () => {});
  drawTowns(); drawPlaces(); drawMeans();
  drawEvents(); refresh();
}
export const EVCOL = { battle: '#b3213d', treaty: '#7c3f8b', removal: '#8a4a22', law: '#3d4f9e', culture: '#0f918b', contact: '#2f86a6', rights: '#2c7b55', epidemic: '#6d6a1e' };
export function drawEvents() {
  if (!map || !map._nlReady) return;
  map.getSource('events').setData(FC(D.events.map((e, i) => ({ e, i })).filter(({ e }) => S.mode !== 'time' || e.y <= S.year).map(({ e, i }) => ({ type: 'Feature', properties: { i, y: String(e.y), c: EVCOL[e.k] || INK }, geometry: { type: 'Point', coordinates: e.p } }))));
}

/* ---------- zvířata ---------- */
export function drawFauna() {
  if (!map || !map._nlReady) return;
  if (!D.fauna.length) return;
  addFauna(map, D.fauna);
  map.getSource('fauna').setData(FC(D.fauna.flatMap((a, i) => a.p.map((p, j) => ({ type: 'Feature', properties: { i: i * 10 + j, f: 'f-' + a.id, id: a.id, z: j ? 2.6 : 0 }, geometry: { type: 'Point', coordinates: p } })))));
}
export function drawCamps() {
  if (!map || !map._nlReady || !D.camps) return;
  map.getSource('camps').setData(FC(Object.entries(D.camps).map(([id, c]) => ({ type: 'Feature', properties: { id, z: c.z }, geometry: { type: 'Point', coordinates: c.p } }))));
}
export function drawPlaces() {
  if (!map || !map._nlReady) return;
  map.getSource('places').setData(FC(D.places.map((x) => ({ type: 'Feature', properties: { id: x.id, k: x.k, n: L(x.n), c: PLCOL[x.k], z: Math.max(3.2, x.z) }, geometry: { type: 'Point', coordinates: x.p } }))));
}
export function drawMeans() {
  if (!map || !map._nlReady) return;
  map.getSource('means').setData(FC(D.means.map((x) => ({ type: 'Feature', properties: { id: x.id, n: L(x.n), m: L(x.m) + (x.c === 'sporne' ? ' (?)' : ''), z: x.z - 2.3 }, geometry: { type: 'Point', coordinates: x.p } }))));
}
/* města přibývají s přiblížením: základ se načte hned, menší obce po čtvercích 4° až pro viditelný výřez */
const cells = new Map(); let towns = [], cellNames = null, townJob = false, STATES = {};
function drawTowns() {
  if (!map || !map._nlReady) return;
  const cs = S.lang === 'cs' ? D.exo : {};
  map.getSource('cities').setData(FC(towns.map(([n, x, y, z, p]) => ({ type: 'Feature', properties: { n: cs[n] || n, z: Math.max(3.6, z), p }, geometry: { type: 'Point', coordinates: [x, y] } }))));
}
export const townList = () => towns;
/* stát nebo provincie města; „phoenix az“ i „portland, oregon“ se rozdělí na jméno a stát */
export const stateName = (c) => (STATES[c] ? L(STATES[c]) : '');
export const stateCode = (k) => (Object.entries(STATES).find(([, n]) => n.some((x) => norm(x) === k)) || [])[0];
export function splitState(k) {
  const w = k.replace(/[\s,]+/g, ' ').trim();
  for (const [c, n] of Object.entries(STATES)) for (const e of [c, ...n]) { const x = ' ' + norm(e); if (w.endsWith(x) && w.length > x.length + 1) return [w.slice(0, -x.length), c]; }
  return null;
}
export async function needTowns() { if (cellNames) return false; try { const d = await getJson('data/towns/base.json'); if (cellNames) return false; cellNames = new Set(d.cells); STATES = d.s || {}; towns = towns.concat(d.c); drawTowns(); return true; } catch (e) { return false; } }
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
/* voda se načítá podle přiblížení: střední řeky, jména a nakonec čtverce 3° kolem středu mapy */
const NEAR = { streams: 4.6, names: 4.3, cells: 6.9 }, wet = new Map(); let wetIds = null, wetTimer = 0, wetDone = {};
function wetNames(d) {
  map.getSource('wnames').setData(FC([...d.r.map((r) => ({ type: 'Feature', properties: { n: S.lang === 'cs' && r[1] || r[0], z: r[2] }, geometry: { type: 'LineString', coordinates: nameLine(r, d.q, 3) } })), ...d.l.map(([en, cs, z, x, y]) => ({ type: 'Feature', properties: { n: S.lang === 'cs' && cs || en, z }, geometry: { type: 'Point', coordinates: [x, y] } }))]));
}
async function loadWater() {
  wetTimer = 0; if (!map || !map._nlReady) return; const z = map.getZoom(), one = (k, f) => { if (!wetDone[k] && z >= NEAR[k]) { wetDone[k] = 1; f().catch(() => { wetDone[k] = 0; }); } };
  one('streams', async () => map.getSource('streams').setData(FC(streamLines(await streams()))));
  one('names', async () => { const d = await waterNames(); wetIds = new Set(d.c); wetNames(d); if (map.getZoom() >= NEAR.cells) loadWater(); });
  if (z < NEAR.cells || !wetIds) return;
  const b = map.getBounds(), c = map.getCenter(), want = [], far = (k) => { const [x, y] = k.split('_').map(Number); return Math.hypot((x + 1.5 - c.lng) * Math.cos(c.lat * Math.PI / 180), y + 1.5 - c.lat); };
  for (let x = Math.floor(b.getWest() / 3) * 3; x <= b.getEast(); x += 3) for (let y = Math.floor(b.getSouth() / 3) * 3; y <= b.getNorth(); y += 3) if (wetIds.has(x + '_' + y)) want.push(x + '_' + y);
  const near = want.sort((p, q) => far(p) - far(q)).slice(0, isPhone() ? 9 : 16), fresh = near.filter((k) => !wet.has(k)); if (!fresh.length) return;
  for (const k of fresh) wet.set(k, []);
  await Promise.all(fresh.map(async (k) => { try { wet.set(k, await waterCell(...k.split('_').map(Number))); } catch (e) { setTimeout(() => wet.delete(k), 20000); } }));                // bez internetu se zkusí znovu až za chvíli
  if (wet.size > 36) for (const k of [...wet.keys()].sort((p, q) => far(q) - far(p)).slice(0, wet.size - 28)) wet.delete(k);          // vzdálené čtverce se uvolní
  map.getSource('water').setData(FC([...wet.values()].flat()));
}
const needWater = () => { wetTimer ||= setTimeout(loadWater, 160); };
/* při kvízu nic nenapovídá, v příběhu a na časové ose nic neruší */
function quiet() {
  const off = quizHide || S.mode === 'time', o = (id, v) => map.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none'), m = (layersOn.means || meanHere) && !off && !S.story, free = !off && !m;
  o('place', layersOn.places && free && !S.story); o('fauna', layersOn.fauna && free && !S.story); o('city', layersOn.cities && free); o('camp', layersOn.camps && free && !S.story);
  o('mean', m); o('n-sea', layersOn.geo && !m); o('n-lake', layersOn.geo && !m); o('n-brook', layersOn.geo && !m); o('n-land', layersOn.geo && !m); o('label', !m);
}
/* významy jmen se ukážou i jen na dobu, kdy je otevřený jejich seznam nebo karta */
let meanHere = false;
export function meansNow(v) { if (meanHere === v) return; meanHere = v; if (map && map._nlReady) quiet(); }

/* ---------- vrstvy ---------- */
const lazy = {};
async function need(src, url, conv) { if (lazy[src]) return true; try { const d = await getJson(url); map.getSource(src).setData(conv ? conv(d) : d); lazy[src] = 1; return true; } catch (e) { emit('toast', t('layerFail')); return false; } }
const GROUP = { large: [], names: [], geo: ['n-sea', 'n-river', 'n-brook', 'n-lake', 'n-range', 'n-land', 'n-grid'], events: ['ev-d', 'ev-n'], borders: ['borders'], cities: ['city'], means: [], places: ['place'], camps: ['camp'], resus: ['resus-f', 'resus-l'], resca: ['resca-f', 'resca-l'], relief: fine ? [] : ['hills'], fauna: ['fauna'] };
export const layerOn = (k) => layersOn[k];
/* now = jen na chvíli, volba člověka v nastavení se nemění */
export async function setLayer(k, v, now) {
  layersOn[k] = v; if (KEEP.includes(k) && !now) store.set('layers', Object.fromEntries(KEEP.filter((x) => x !== 'relief' || !noRelief).map((x) => [x, layersOn[x]])));
  if (!map) return;
  if (k === 'large') { map.setLayoutProperty('label', 'text-size', labelScale()); return; }
  if (k === 'd3') { set3d(v); return; }
  if (v && k === 'borders') await need('borders', 'data/base/borders.geojson');
  if (v && k === 'resus') await need('resus', 'data/reservations-us.geojson');
  if (v && k === 'resca') await need('resca', 'data/reservations-ca.geojson');
  if (k === 'relief' && fine && detail.on !== layersOn[k]) { detail.on = layersOn[k]; map.getSource('paint').setTiles(['nl://{z}/{x}/{y}' + (detail.on ? '' : '?0')]); }
  GROUP[k].forEach((id) => map.setLayoutProperty(id, 'visibility', layersOn[k] ? 'visible' : 'none'));
  if (k === 'cities' && v) loadTowns(); if (k === 'means') { quiet(); emit('means'); }
  refresh();
}
/* 3D: z dálky by skutečné hory nebyly poznat, proto je převýšení podle přiblížení od 13násobku (celý světadíl) po 1,8násobek (jedno údolí) */
const HIGH = [[2, 13], [4, 13], [5.5, 8.5], [7, 5], [9, 2.6], [11, 1.8]];
function high() {
  const z = map.getZoom(); let i = 0; while (i < HIGH.length - 2 && z > HIGH[i + 1][0]) i++;
  const [a, b] = [HIGH[i], HIGH[i + 1]], k = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * k;
}
let grow = 1, growing = 0;                                              // po zapnutí se hory zvednou z roviny
function lift() { const T = map.terrain, e = high() * grow; if (!T || Math.abs(T.exaggeration - e) < .004) return; T.exaggeration = T.coverage.exaggeration = e; T.resetElevationCache(); }
function set3d(v) {
  cancelAnimationFrame(growing); map.off('zoom', lift);
  if (!v) { map.setTerrain(null); map.easeTo({ pitch: 0, bearing: 0, duration: calm() ? 0 : 900 }); return; }
  if (!map.getSource('dem3d')) map.addSource('dem3d', { ...map.getStyle().sources.dem, tileSize: 256 });
  grow = calm() ? 1 : .001; map.setTerrain({ source: 'dem3d', exaggeration: high() * grow }); map.on('zoom', lift); map.easeTo({ pitch: TILT, bearing: 0, duration: calm() ? 0 : 900 });
  if (calm()) return;
  let from = 0; const due = performance.now() + 3000, step = (now) => {
    if (!map.terrain) return; if (!from && (now > due || map.isSourceLoaded('dem3d') && now > due - 2750)) from = now;
    if (from) { const k = Math.min(1, (now - from) / 1300); grow = Math.max(.001, 1 - (1 - k) ** 3); lift(); map.triggerRepaint(); if (k === 1) return; }
    growing = requestAnimationFrame(step);
  }; growing = requestAnimationFrame(step);
}

/* ---------- pohyb kamery ---------- */
export function homeView() {
  const w = innerWidth - pad.left - pad.right, h = innerHeight - pad.top - pad.bottom;
  const r = Math.min(w / 1.22, h / 1.48);
  return { center: [-98, 44.5], zoom: Math.max(1.1, Math.log2((r * 2 * Math.PI) / 512)), bearing: 0, pitch: layersOn.d3 ? 40 : 0, padding: { ...pad } };
}
/* kam kamera právě letí: když se uprostřed letu změní místo zakryté panelem, let se zopakuje s novým okrajem, jinak by ho posun okraje zrušil */
let flight = null; const flying = (again, ms) => { flight = { again, end: performance.now() + ms }; };
export function goHome(jump) { if (!map) return; const v = homeView(); if (jump || calm()) return void map.jumpTo(v); flying(goHome, 1400); map.flyTo({ ...v, duration: 1400, essential: true }); }
export function fit(boxes, o = {}) {
  if (!map || !boxes.length) return;
  const b = boxes.reduce((a, x) => [Math.min(a[0], x[0]), Math.min(a[1], x[1]), Math.max(a[2], x[2]), Math.max(a[3], x[3])], [999, 999, -999, -999]);
  const w = innerWidth - pad.left - pad.right, h = innerHeight - pad.top - pad.bottom, m = Math.min(w, h) * 0.12;
  const lat = (b[1] + b[3]) / 2, cos = Math.max(0.2, Math.cos(lat * Math.PI / 180));
  const span = Math.max((b[2] - b[0]) / Math.max(80, w - 2 * m), (b[3] - b[1]) / cos / Math.max(80, h - 2 * m));   // stupňů na pixel
  const v = { center: [(b[0] + b[2]) / 2, lat], zoom: Math.min(o.maxZoom || 6.2, Math.max(1.2, Math.log2(360 / 512 / span))), pitch: layersOn.d3 ? TILT : 0, bearing: 0, padding: { ...pad } };
  if (calm()) return void map.jumpTo(v);
  flying(() => fit(boxes, o), o.duration || 1500); map.flyTo({ ...v, duration: o.duration || 1500, curve: 1.3, essential: true });
}
export const showNation = (n, i = null) => {
  if (i != null) return fit([n.terr[i].box]);
  const m = S.mode === 'today' ? n.terr.filter((T) => T.to == null) : n.main.map((k) => n.terr[k]);
  fit((m.length ? m : n.terr).map((T) => T.box));
};
export function fly(center, zoom, o = {}) { if (!map) return; const v = { center, zoom, pitch: o.pitch ?? (layersOn.d3 ? TILT : 0), bearing: o.bearing || 0, padding: { ...pad } }; if (calm()) return void map.jumpTo(v); flying(() => fly(center, zoom, o), o.duration || 1700); map.flyTo({ ...v, duration: o.duration || 1700, essential: true }); }
export function setPad(p, move) { const same = Object.keys(p).every((k) => pad[k] === p[k]); Object.assign(pad, p); if (!map || !move || same) return; if (flight && performance.now() < flight.end && map.isMoving()) return flight.again(); flight = null; map.easeTo({ padding: { ...pad }, duration: calm() ? 0 : 380 }); }
export const zoomBy = (d) => map && map.easeTo({ zoom: map.getZoom() + d, duration: 260 });

/* ---------- značky a trasa ---------- */
let pinM = null;
export function pin(p, dy = 0) { if (pinM) { pinM.remove(); pinM = null; } if (p && map) { const el = document.createElement('div'); el.className = 'map-pin'; pinM = new M.Marker({ element: el, anchor: 'bottom', offset: [0, dy] }).setLngLat(p).addTo(map); } }
export function setRoute(done, all, stops) {
  if (!map || !map._nlReady) return;
  const ln = (c, p) => ({ type: 'Feature', properties: { p }, geometry: { type: 'LineString', coordinates: c } });
  map.getSource('route').setData(FC([all && all.length > 1 && ln(all, 0), done && done.length > 1 && ln(done, 1)].filter(Boolean)));
  if (stops) map.getSource('stops').setData(FC(stops.map((s) => ({ type: 'Feature', properties: { n: s.n || '', d: s.d || '', k: s.k, on: s.on ? 1 : 0 }, geometry: { type: 'Point', coordinates: s.p } }))));
}
export const clearRoute = () => setRoute(null, null, []);
export const marker = (el, p, o = {}) => new M.Marker({ element: el, ...o }).setLngLat(p).addTo(map);

/* ---------- start ---------- */
export async function initMap() {
  await Promise.all([document.fonts.load('20px "BC Sans Bold"', 'Čřá A ᐃ'), document.fonts.load('16px "BC Sans Map"', 'Čřá A'), document.fonts.load('16px "BC Sans Map Italic"', 'Čřá A')]).catch(() => {});
  if (noRelief) layersOn.relief = false;                 // rychlé zkoušení bez výškových dat
  document.body.dataset.paper = paper;
  serveTiles(M); const st = style();
  detail.on = layersOn.relief; if (!layersOn.relief) st.layers.forEach((l) => { if (GROUP.relief.includes(l.id)) l.layout = { visibility: 'none' }; });
  try {
    map = new M.Map({ container: 'map', style: st, attributionControl: false, ...homeView(), minZoom: 0.8, maxZoom: 11, maxPitch: 72, dragRotate: true, pitchWithRotate: true, touchPitch: true, fadeDuration: 250, renderWorldCopies: false, canvasContextAttributes: { antialias: !isPhone() } });
  } catch (e) { map = null; document.body.classList.add('nogl'); const say = () => { document.getElementById('map').innerHTML = `<p>${t('noGl')}</p>`; }; say(); on('lang', say); return; }
  window.nlMap = map;
  map.addControl(scaleBar(), 'bottom-right'); startCompass(map, () => map.easeTo({ bearing: 0, duration: calm() ? 0 : 900 }));
  map.on('error', (e) => { if (!e.sourceId) console.error(e.error); });       // výpadek dlaždice se obejde: ukáže se hrubší
  await new Promise((ok) => { let d = false; const f = () => { if (!d) { d = true; ok(); } }; map.once('style.load', f); setTimeout(f, 8000); });
  map._nlReady = true;
  map.on('movestart', (e) => { if (e.originalEvent) flight = null; });       // jakmile mapu vezme do ruky člověk, žádný let se už neopakuje
  map.on('move', needWater); needWater();
  const ruler = () => document.body.classList.toggle('far', map.getZoom() < 3.4); map.on('zoom', ruler); ruler();   // na celé zeměkouli měřítko v jednom místě nic neříká
  addIcons(map); redraw(); drawFauna(); drawCamps();
  for (const k of KEEP) if (!layersOn[k] && k !== 'names') GROUP[k].forEach((id) => map.setLayoutProperty(id, 'visibility', 'none'));
  if (layersOn.events) setLayer('events', true); if (layersOn.borders) setLayer('borders', true);
  map.on('moveend', loadTowns);
  const near = () => { if (map.getZoom() > CAMPZ && layersOn.camps !== false) { map.off('moveend', near); setTimeout(() => emit('nearcamps'), 1500); } }; map.on('moveend', near);          // první přiblížení k osadám: jejich program se připraví předem

  const terrAt = (pt) => { const p = isPhone() ? 6 : 1; const q = map.queryRenderedFeatures([[pt.x - p, pt.y - p], [pt.x + p, pt.y + p]], { layers: ['dots', 'terr-f'] }); const ks = [...new Set(q.map((f) => f.properties.k))].filter((k) => (vis.get(k) || {}).to > 0); return ks.map((k) => D.terr.find((T) => T.k === k)); };
  // osada má dotykovou plochu 44 bodů, a když je jich pod prstem víc, platí nejbližší
  const campAt = (pt) => { if (map.getLayoutProperty('camp', 'visibility') === 'none') return null; const p = matchMedia('(pointer: coarse)').matches ? 13 : 1, far = (f) => map.project(f.geometry.coordinates).dist(pt); return map.queryRenderedFeatures([[pt.x - p, pt.y - p], [pt.x + p, pt.y + p]], { layers: ['camp'] }).sort((a, b) => far(a) - far(b))[0] || null; };
  const spotAt = (pt) => { const c = campAt(pt); if (c) return c; const p = isPhone() ? 9 : 2, ls = ['mean', 'place', 'fauna', 'city'].filter((k) => map.getLayoutProperty(k, 'visibility') !== 'none'); return ls.length ? map.queryRenderedFeatures([[pt.x - p, pt.y - p], [pt.x + p, pt.y + p]], { layers: ls }).sort((a, b) => ls.indexOf(a.layer.id) - ls.indexOf(b.layer.id))[0] : null; };
  let hov = null; const tip = document.getElementById('tip');
  const setHov = (k) => { if (hov === k) return; for (const source of ['terr', 'glow']) { if (hov) map.setFeatureState({ source, id: hov }, { h: false }); if (k) map.setFeatureState({ source, id: k }, { h: true }); } hov = k; };
  if (matchMedia('(hover: hover)').matches) {
    map.on('mousemove', (e) => {
      if (quizHide || measuring()) { setHov(null); map.getCanvas().style.cursor = 'crosshair'; tip.hidden = true; return; }
      const ev = layersOn.events ? map.queryRenderedFeatures(e.point, { layers: ['ev-d'] })[0] : null;
      const x0 = ev ? null : spotAt(e.point), T = ev || x0 ? null : terrAt(e.point).sort((a, b) => a.area - b.area)[0];
      setHov(T ? T.k : null); map.getCanvas().style.cursor = T || ev || x0 ? 'pointer' : '';
      tip.hidden = !(T || ev || x0);
      if (x0) { const q = x0.properties, k = x0.layer.id; tip.innerHTML = k === 'mean' ? `<b>${esc(q.n)}</b><span>${esc(q.m)}</span>` : k === 'camp' ? `<b>${esc(L(nation(q.id).name))}</b><span>${esc(t('campTip'))}</span>` : k === 'place' ? `<b>${esc(q.n)}</b><span>${esc(t('pl_' + q.k))}</span>` : k === 'fauna' ? `<b>${esc(L(D.fauna.find((f) => f.id === q.id).n))}</b><span>${esc(t('animal'))}</span>` : `<b>${esc(q.n)}</b><span>${esc(t('whoH'))}</span>`; }
      if (T) tip.innerHTML = `<b>${esc(L(T.n.name))}</b><span>${esc(L(T.label))}</span>`;
      if (ev) { const x = D.events[ev.properties.i]; tip.innerHTML = `<b>${x.y}</b><span>${esc(L(x.t))}</span>`; }
      if (T || ev || x0) tip.style.transform = `translate(${Math.min(e.point.x + 16, innerWidth - 230)}px, ${Math.max(8, e.point.y - 14)}px)`;
    });
    map.on('mouseout', () => { setHov(null); tip.hidden = true; });
  }
  map.on('click', (e) => {
    tip.hidden = true;
    const p = [e.lngLat.lng, e.lngLat.lat];
    if (measuring()) {
      if (map.project(e.lngLat).dist(e.point) > 5) return;
      if (!p.every(Number.isFinite) || (pathPoints.length && dist(pathPoints.at(-1), p) < .001)) return;
      pathPoints.push(p); measureDraw(); return;
    }
    if (quizHide) { emit('quizclick', p); return; }
    if (layersOn.events) { const f = map.queryRenderedFeatures([[e.point.x - 8, e.point.y - 8], [e.point.x + 8, e.point.y + 8]], { layers: ['ev-d'] })[0]; if (f) { emit('event', f.properties.i); return; } }
    const sp = spotAt(e.point);
    if (sp) { const k = sp.layer.id; if (k === 'camp') emit('camp', sp.properties.id); else if (k === 'mean') emit('name', sp.properties.id); else if (k === 'city') emit('town', sp.properties.n, sp.geometry.coordinates); else emit(k === 'place' ? 'spot' : 'animal', sp.properties.id); return; }
    const hits = terrAt(e.point).sort((a, b) => a.area - b.area);
    if (hits.length) { const cur = hits.findIndex((T) => T.n.id === S.sel), T = cur >= 0 && hits.length > 1 ? hits[(cur + 1) % hits.length] : hits[0]; emit('pick', T, hits, p); return; }
    const res = ['resus-f', 'resca-f'].filter((id) => layersOn[id.split('-')[0]]); const r = res.length && map.queryRenderedFeatures(e.point, { layers: res })[0];
    if (r) { emit('reservation', r.properties, r.layer.id, p); return; }
    emit('place', p);
  });
  if (layersOn.relief) map.on('idle', () => document.documentElement.classList.add('map-idle')); else document.documentElement.classList.add('map-idle');
  on('changed', refresh);
}
