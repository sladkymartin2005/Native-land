/* Podklad mapy: vlastní dlaždice data/tiles (barvy a stíny) a data/heights (výšky pro 3D), obojí ze scripts/build_tiles.py,
   a podrobná voda pro velké přiblížení. Jedna dlaždice má 512 bodů na 256 bodů obrazovky, takže je mapa ostrá i na Retině.
   Úrovně 2 a 3 kryjí celou Zemi, vyšší Severní Ameriku; kde podrobná dlaždice není, vyřízne se kus hrubší. */
import { getJson, V } from 'nl/core';

const inRow = (r, x) => { if (r) for (let i = 0; i < r.length; i += 2) if (x >= r[i] && x <= r[i + 1]) return true; return false; };
const once = (url) => { let job = null; return () => job ??= getJson(url).catch((e) => { job = null; throw e; }); };
export const tileIndex = once('data/tiles/index.json'), heightIndex = once('data/heights/index.json');
export const tileUrl = (idx, z, x, y) => `data/tiles/${z}/${x}_${y}.webp?v=${idx.v}`;
const parse = (url) => url.slice(url.indexOf('://') + 3).split('?')[0].split('/').map(Number);
const board = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
const get = async (url, signal) => { const r = await fetch(url, { signal }); if (!r.ok) throw new Error(url + ' ' + r.status); return r; };

/* Zblízka (úrovně 9 až 12) se svahy, skály a les dopočítají z podrobných výšek v js/shade.js. Když to přístroj neumí nebo není internet, zvětší se poslední hotová dlaždice. */
const crew = [], waiting = new Map(); let turn = 0, count = 0;
export const detail = { on: true };                                         // „Podrobný reliéf zblízka“ v nastavení mapy
export const fine = typeof Worker === 'function' && typeof OffscreenCanvas === 'function';
function hand() {
  if (crew.length < 2) { const w = new Worker(new URL('js/shade.js?v=' + V, document.baseURI)); w.onmessage = ({ data }) => { const f = waiting.get(data.id); waiting.delete(data.id); f?.(data); }; w.onerror = () => { for (const f of waiting.values()) f({ no: 1 }); waiting.clear(); }; crew.push(w); }
  return crew[turn++ % crew.length];
}
export const shade = (job, signal) => new Promise((done) => { const id = ++count, w = hand(); waiting.set(id, done); signal.addEventListener('abort', () => { if (waiting.delete(id)) { w.postMessage({ id, stop: 1 }); done({ no: 1 }); } }); w.postMessage({ id, ...job }); });
async function close(z, x, y, k, idx, signal) {
  const far = navigator.onLine && Date.now() > rest, up = z + 1, l = [0, 1, 2, 3].map((i) => `${FAR}${up}/${2 * x + i % 2}/${2 * y + (i >> 1)}.png`);
  const at = (a, b) => new URL(tileUrl(idx, z - k, a, b), document.baseURI).href, near = [], [l0, l1, m0, m1] = [x, x + 1, y, y + 1].map((v, i) => (v & (1 << k) - 1) === 0 ? (i % 2 ? 1 : -1) : 0);          // sousední hotové dlaždice, když tahle leží na jejich hranici
  for (let b = m0; b <= m1; b++) for (let a = l0; a <= l1; a++) if ((a || b) && inRow(idx[z - k]?.[(y >> k) + b], (x >> k) + a)) near.push([a, b, at((x >> k) + a, (y >> k) + b)]);
  const r = await shade({ z, x, y, k, base: at(x >> k, y >> k), near, dem: far ? l : null, rough: `${FAR}*.png` }, signal);
  return r.img;
}
async function picture({ url }, { signal }) {
  const [z, x, y] = parse(url), idx = await tileIndex(); let k = 0; while (z - k > 3 && !inRow(idx[z - k]?.[y >> k], x >> k)) k++;
  if (z > TOP && fine && detail.on && z - k > 5) { const img = await close(z, x, y, k, idx, signal); if (img) return { data: img }; if (signal.aborted) throw new DOMException('', 'AbortError'); }
  let r; while (!r) try { r = await get(tileUrl(idx, z - k, x >> k, y >> k), signal); } catch (e) { if (signal.aborted || z - k < 3) throw e; k++; }          // bez internetu nejpodrobnější dlaždice nejsou, poslouží hrubší
  if (!k) return { data: await r.arrayBuffer() };
  const s = 512 >> k, img = await createImageBitmap(await r.blob()), n = Math.max(64, s), c = board(n), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(img, (x - (x >> k << k)) * s, (y - (y >> k << k)) * s, s, s, 0, 0, n, n); img.close();
  return { data: await createImageBitmap(c) };
}

/* Výšky: do úrovně 6 vlastní, podrobnější ze serveru Terrain Tiles; když nejde, dopočítají se z vlastních. Moře je vždy v nule, aby u břehů nevznikaly stěny. */
const TOP = 8, OWN = 6; export const FAR = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'; let rest = 0;
const exact = (() => { let v; return () => { if (v === undefined) { const g = board(4).getContext('2d'); g.fillStyle = 'rgb(129,37,214)'; g.fillRect(0, 0, 4, 4); v = [...g.getImageData(0, 0, 4, 4).data].every((q, i) => q === [129, 37, 214, 255][i % 4]); } return v; }; })();     // některé prohlížeče čtení obrázku schválně zkreslují
async function heightsOf(blob) { const img = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), g = board(256).getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); img.close(); return g; }
const flat = () => { const g = board(256).getContext('2d'); g.fillStyle = 'rgb(128,0,0)'; g.fillRect(0, 0, 256, 256); return createImageBitmap(g.canvas); };
async function own(z, x, y, signal) { const idx = await heightIndex(); return inRow(idx[z]?.[y], x) ? get(`data/heights/${z}/${x}_${y}.webp`, signal) : null; }
async function heights({ url }, { signal }) {
  const [z, x, y] = parse(url);
  if (z <= OWN) { const r = await own(z, x, y, signal); return { data: r ? await r.arrayBuffer() : await flat() }; }
  if (navigator.onLine && Date.now() > rest) {
    try {
      const b = await (await get(`${FAR}${z}/${x}/${y}.png`, signal)).blob(); if (!exact()) return { data: await b.arrayBuffer() };
      const g = await heightsOf(b), im = g.getImageData(0, 0, 256, 256), d = im.data; let sea = false;
      for (let i = 0; i < d.length; i += 4) if (d[i] < 128) { d[i] = 128; d[i + 1] = d[i + 2] = 0; sea = true; }
      if (!sea) return { data: await b.arrayBuffer() };
      g.putImageData(im, 0, 0); return { data: await createImageBitmap(g.canvas) };
    } catch (e) { if (signal.aborted) throw e; rest = Date.now() + 30000; }
  }
  const k = z - OWN, r = exact() && await own(OWN, x >> k, y >> k, signal); if (!r) return { data: await flat() };
  const s = (await heightsOf(await r.blob())).getImageData(0, 0, 256, 256).data, g = board(256).getContext('2d'), im = g.createImageData(256, 256), d = im.data, w = 256 / 2 ** k, X = (x - (x >> k << k)) * w, Y = (y - (y >> k << k)) * w;
  const at = (i, j) => { const q = (Math.min(255, Math.max(0, j)) * 256 + Math.min(255, Math.max(0, i))) * 4; return s[q] * 256 + s[q + 1]; };
  for (let j = 0, q = 0; j < 256; j++) for (let i = 0; i < 256; i++, q += 4) {
    const u = X + (i + .5) / 2 ** k - .5, v = Y + (j + .5) / 2 ** k - .5, a = Math.floor(u), b = Math.floor(v), p = u - a, o = v - b;
    const h = (at(a, b) * (1 - p) + at(a + 1, b) * p) * (1 - o) + (at(a, b + 1) * (1 - p) + at(a + 1, b + 1) * p) * o; d[q] = h >> 8; d[q + 1] = h & 255; d[q + 2] = (h % 1) * 256; d[q + 3] = 255;
  }
  g.putImageData(im, 0, 0); return { data: await createImageBitmap(g.canvas) };
}
export function serveTiles(M) { M.addProtocol('nl', picture); M.addProtocol('nlh', heights); }

/* Řeky, jezera a břehy zblízka (scripts/build_water.py). Body jsou v souborech uložené jako rozdíly.
   Čtverec 3° má plochy vody (moře a jezera), břehy bez hran čtverce a řeky podle síly toku. */
const path = (a, q, from = 0) => { let x = 0, y = 0; const o = []; for (let i = from; i < a.length; i += 2) o.push([(x += a[i]) / q, (y += a[i + 1]) / q]); return o; };
const piece = (type, coordinates, properties) => ({ type: 'Feature', properties, geometry: { type, coordinates } });
const byForce = (list, q) => { const m = new Map(); for (const r of list) { if (!m.has(r[0])) m.set(r[0], []); m.get(r[0]).push(path(r, q, 1)); } return [...m].map(([k, l]) => piece('MultiLineString', l, { k })); };
export const streams = once('data/base/streams.json'), waterNames = once('data/water/names.json');
export const streamLines = (d) => byForce(d.r, d.q);
export const nameLine = (r, q, from) => path(r, q, from);
export async function waterCell(x, y) {
  const d = await getJson(`data/water/${x}_${y}.json`), kinds = [[], []], bank = [], e = 3 / d.q;
  const edge = (a, b) => [0, 1].some((i) => [[x, y][i], [x, y][i] + 3].some((v) => Math.abs(a[i] - v) < e && Math.abs(b[i] - v) < e));
  for (const [sea, , ...rings] of d.w) {
    const p = rings.map((r) => path(r, d.q)); kinds[sea].push(p);
    for (const r of p) { let run = [r[0]]; for (let i = 1; i < r.length; i++) { if (edge(r[i - 1], r[i])) { if (run.length > 1) bank.push(run); run = []; } run.push(r[i]); } if (run.length > 1) bank.push(run); }
  }
  return [...kinds.map((c, sea) => c.length && piece('MultiPolygon', c, { sea })), bank.length && piece('MultiLineString', bank, { bank: 1 }), ...byForce(d.r, d.q)].filter(Boolean);
}
