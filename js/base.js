/* Podklad mapy: vlastní dlaždice data/tiles (barvy a stíny) a data/heights (výšky pro 3D), obojí ze scripts/build_tiles.py,
   a podrobné pobřeží pro velké přiblížení (scripts/build_coast.py). Jedna dlaždice má 512 bodů na 256 bodů obrazovky, takže je mapa ostrá i na Retině.
   Úrovně 2 a 3 kryjí celou Zemi, vyšší Severní Ameriku; kde podrobná dlaždice není, vyřízne se kus hrubší. */
import { getJson } from 'nl/core';

const inRow = (r, x) => { if (r) for (let i = 0; i < r.length; i += 2) if (x >= r[i] && x <= r[i + 1]) return true; return false; };
const once = (url) => { let job = null; return () => job ??= getJson(url).catch((e) => { job = null; throw e; }); };
export const tileIndex = once('data/tiles/index.json'), heightIndex = once('data/heights/index.json');
export const tileUrl = (idx, z, x, y) => `data/tiles/${z}/${x}_${y}.webp?v=${idx.v}`;
const parse = (url) => url.slice(url.indexOf('://') + 3).split('/').map(Number);
const board = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
const get = async (url, signal) => { const r = await fetch(url, { signal }); if (!r.ok) throw new Error(url + ' ' + r.status); return r; };

async function picture({ url }, { signal }) {
  const [z, x, y] = parse(url), idx = await tileIndex(); let k = 0; while (z - k > 3 && !inRow(idx[z - k]?.[y >> k], x >> k)) k++;
  const r = await get(tileUrl(idx, z - k, x >> k, y >> k), signal);
  if (!k) return { data: await r.arrayBuffer() };
  const s = 512 >> k, img = await createImageBitmap(await r.blob()), n = Math.max(64, s), c = board(n), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(img, (x - (x >> k << k)) * s, (y - (y >> k << k)) * s, s, s, 0, 0, n, n); img.close();
  return { data: await createImageBitmap(c) };
}

/* Výšky: do úrovně 6 vlastní, podrobnější ze serveru Terrain Tiles; když nejde, dopočítají se z vlastních. Moře je vždy v nule, aby u břehů nevznikaly stěny. */
const OWN = 6, FAR = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'; let rest = 0;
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

/* břeh a moře zblízka; body jsou v souboru uložené jako rozdíly */
let shoreJob = null;
export const shore = () => shoreJob ??= getJson('data/base/shore.json').then((d) => {
  const ring = (a) => { let x = 0, y = 0; const o = []; for (let i = 0; i < a.length; i += 2) o.push([(x += a[i]) / d.q, (y += a[i + 1]) / d.q]); return o; };
  const f = (type, coordinates) => ({ type: 'Feature', properties: {}, geometry: { type, coordinates } });
  return [f('MultiPolygon', d.sea.map((p) => p.map(ring))), f('MultiLineString', d.line.map(ring))];
}).catch((e) => { shoreJob = null; throw e; });
