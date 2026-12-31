/* Podrobná krajina zblízka (běží mimo hlavní program, aby se mapa nezasekávala).
   Nejjemnější hotové dlaždice mapy mají krok asi 230 m. Při větším přiblížení se jejich barva plynule zvětší
   a z podrobných výšek (dlaždice terrarium) se dopočítají hřebeny, žlaby, skalní stěny a zrnitost lesa, které v nich ještě nejsou.
   Stejné světlo a stejné barvy stínů jako ve scripts/build_tiles.py. */
const T = 512, { max, min, sqrt, abs, floor } = Math, jobs = new Map();
const board = (w, h = w) => new OffscreenCanvas(w, h), read = (c, w, h = w) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h);
const RISE = { 9: 1.75, 10: 1.5, 11: 1.3, 12: 1.15 };                          // převýšení stínů, navazuje na poslední hotovou úroveň
const get = async (url, signal) => { const r = await fetch(url, { signal }); if (!r.ok) throw Error(r.status); return r.blob(); };

/* některé prohlížeče čtení obrázku schválně zkreslují, výšky by pak byly samé jehly */
const exact = (() => { const c = board(4), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = 'rgb(129,37,214)'; g.fillRect(0, 0, 4, 4); return g.getImageData(0, 0, 4, 4).data.every((q, i) => q === [129, 37, 214, 255][i % 4]); })();

/* náhrada: obrázek PNG se rozbalí přímo, bez kreslení */
async function unpng(blob) {
  const b = new Uint8Array(await blob.arrayBuffer()), v = new DataView(b.buffer), part = []; for (let p = 8; p < b.length;) { const n = v.getUint32(p), k = String.fromCharCode(...b.subarray(p + 4, p + 8)); if (k === 'IDAT') part.push(b.subarray(p + 8, p + 8 + n)); p += n + 12; }
  if (b[24] !== 8 || b[25] !== 2 || b[28]) throw Error('png'); const d = new Uint8Array(await new Response(new Blob(part).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), R = 768, H = new Float32Array(65536), row = new Uint8Array(R), up = new Uint8Array(R);
  for (let y = 0; y < 256; y++) { const o = y * (R + 1), f = d[o]; for (let i = 0; i < R; i++) { const l = i > 2 ? row[i - 3] : 0, u = up[i], c = i > 2 ? up[i - 3] : 0; let q = 0; if (f === 1) q = l; else if (f === 2) q = u; else if (f === 3) q = (l + u) >> 1; else if (f === 4) { const e = l + u - c, A = abs(e - l), B = abs(e - u), C = abs(e - c); q = A <= B && A <= C ? l : B <= C ? u : c; } row[i] = d[o + 1 + i] + q; } up.set(row); for (let x = 0; x < 256; x++) H[y * 256 + x] = row[x * 3] * 256 + row[x * 3 + 1] + row[x * 3 + 2] / 256 - 32768; }
  return H;
}
/* Na spojích různých měření zůstaly ve výškách úzké příkopy a jehly, někdy stovky metrů. Co je užší než pár bodů a přitom příliš hluboké nebo vysoké, srovná se podle okolí; skutečné kaňony a hřebeny jsou širší. */
function mend(H, z, y) {
  /* kde měření chybí, je ve zdroji místy nesmysl (±32 km) a kolem něj zákmity stovek metrů; doplní se z okolních bodů, jinak z krajiny trčí jehla až do nebe */
  const patch = (gone) => { for (const i of gone) H[i] = NaN; while (gone.length) { const set = [], left = []; for (const i of gone) { const x = i & 255; let v = 0, n = 0; if (x && H[i - 1] === H[i - 1]) v += H[i - 1], n++; if (x < 255 && H[i + 1] === H[i + 1]) v += H[i + 1], n++; if (i > 255 && H[i - 256] === H[i - 256]) v += H[i - 256], n++; if (i < 65280 && H[i + 256] === H[i + 256]) v += H[i + 256], n++; if (n) set.push([i, v / n]); else left.push(i); } if (!set.length) { for (const i of left) H[i] = 0; return; } for (const [i, v] of set) H[i] = v; gone = left; } };
  const lost = []; for (let i = 0; i < 65536; i++) if (!(H[i] < 6400 && H[i] > -11500)) lost.push(i); patch(lost);
  const px = 156543 * Math.cos(Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + .5) / 2 ** z)))) / 2 ** z, R = z > 12 ? 3 : z > 10 ? 2 : 1; let bad = false; for (let i = 0; i < 65280 && !bad; i++) { const a = H[i] - H[i + 256], b = i % 256 < 255 ? H[i] - H[i + 1] : 0; bad = a > 60 || a < -60 || b > 60 || b < -60; }
  if (bad) {
    const run = (A, f) => { for (const [s, t] of [[1, 256], [256, 1]]) { const B = new Float32Array(65536); for (let j = 0; j < 256; j++) for (let k = 0; k < 256; k++) { let v = A[j * t + k * s]; for (let q = max(0, k - R), e = min(255, k + R); q <= e; q++) v = f(v, A[j * t + q * s]); B[j * t + k * s] = v; } A = B; } return A; };
    const full = run(run(H, max), min), bare = run(run(H, min), max), hit = new Uint8Array(65536), rough = (A, i) => { const x = i & 255, y = i >> 8; let a = 1e9, b = -1e9; for (let j = max(0, y - 6); j <= min(255, y + 6); j++) for (let k = max(0, x - 6); k <= min(255, x + 6); k++) { const v = A[j * 256 + k]; if (v < a) a = v; if (v > b) b = v; } return b - a; };
    /* skutečný kaňon nebo štít má členité okolí a zůstane, jak je; vada je hluboká přes 600 m, nebo trčí z roviny (v nížině u moře stačí 60 m) */
    for (let i = 0; i < 65536; i++) { const d = full[i] - H[i], u = H[i] - bare[i], k = max(d, u); if (k < max(full[i] < 200 ? 60 : 250, 2.2 * px) || k < 600 && k < 5 * rough(d > u ? full : bare, i)) continue; const x = i & 255, y = i >> 8; for (let j = max(0, y - 3); j <= min(255, y + 3); j++) for (let q = max(0, x - 3); q <= min(255, x + 3); q++) hit[j * 256 + q] = 1; }
    const l = []; for (let i = 0; i < 65536; i++) if (hit[i]) l.push(i); patch(l);
  }
  for (let i = 0; i < 65536; i++) if (!(H[i] > 0)) H[i] = 0; return H;
}
/* rozbalené výšky se chvíli pamatují, sousední dlaždice je potřebují taky */
const seen = new Map();
function dem(url, signal) {
  let j = seen.get(url); if (j) { seen.delete(url); seen.set(url, j); return j; }
  const [z, , y] = url.match(/(\d+)\/(\d+)\/(\d+)\.png/).slice(1).map(Number); j = (async () => {
    if (!exact) return mend(await unpng(await get(url)), z, y); const img = await createImageBitmap(await get(url), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = board(256), H = new Float32Array(65536); c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0); img.close();
    const d = read(c, 256).data; for (let i = 0, q = 0; i < 65536; i++, q += 4) H[i] = d[q] * 256 + d[q + 1] + d[q + 2] / 256 - 32768; return mend(H, z, y);
  })();
  j.catch(() => seen.delete(url)); seen.set(url, j); if (seen.size > 72) seen.delete(seen.keys().next().value); return j;
}
async function heights(urls, signal) {
  const w = 512, H = new Float32Array(w * w), l = await Promise.all(urls.map((u) => dem(u, signal)));
  l.forEach((h, i) => { const X = (i % 2) * 256, Y = (i >> 1) * 256; for (let y = 0; y < 256; y++) H.set(h.subarray(y * 256, y * 256 + 256), (y + Y) * w + X); });
  return { H, w };
}
/* výšky na síť dlaždice s okrajem 2 body; přes okraj pokračuje svah stejným sklonem, aby mezi dlaždicemi nebyly švy */
const P = 2, W = T + 2 * P;
function spread({ H }) {
  const o = new Float32Array(W * W); for (let y = 0; y < T; y++) o.set(H.subarray(y * T, y * T + T), (y + P) * W + P);
  for (let e = P - 1; e >= 0; e--) for (let i = 0; i < W; i++) { for (const [a, b, c] of [[e, e + 1, e + 2], [W - 1 - e, W - 2 - e, W - 3 - e]]) { o[a * W + i] = 2 * o[b * W + i] - o[c * W + i]; } }
  for (let e = P - 1; e >= 0; e--) for (let i = 0; i < W; i++) { for (const [a, b, c] of [[e, e + 1, e + 2], [W - 1 - e, W - 2 - e, W - 3 - e]]) { o[i * W + a] = 2 * o[i * W + b] - o[i * W + c]; } }
  return o;
}
/* Zvětšení hladkou křivkou třetího stupně. src = síť m × m s okrajem 3 body, n = kolikrát zvětšit, e = okraj výsledku, soft 0 = ostře, 1 = úplně hladce (velké zvětšení, aby nebyly vidět čtverečky). */
function swell(src, m, n, e, soft, ch = 1) {
  const O = (m - 6) * n + 2 * e, B = soft, C = (1 - soft) / 2, K = new Float32Array(O * 4), I = new Int32Array(O), cub = (x) => (x = abs(x)) < 1 ? ((12 - 9 * B - 6 * C) * x * x * x + (-18 + 12 * B + 6 * C) * x * x + 6 - 2 * B) / 6 : x < 2 ? ((-B - 6 * C) * x * x * x + (6 * B + 30 * C) * x * x + (-12 * B - 48 * C) * x + 8 * B + 24 * C) / 6 : 0;
  for (let i = 0; i < O; i++) { const u = max(1, min(m - 2.001, (i - e + .5) / n + 2.5)), a = floor(u); I[i] = a - 1; for (let j = 0; j < 4; j++) K[i * 4 + j] = cub(u - a + 1 - j); }
  const mid = new Float32Array(m * O * ch), out = new Float32Array(O * O * ch);
  for (let y = 0; y < m; y++) for (let x = 0; x < O; x++) { const a = (y * m + I[x]) * ch, o = (y * O + x) * ch, k = x * 4; for (let c = 0; c < ch; c++) mid[o + c] = src[a + c] * K[k] + src[a + ch + c] * K[k + 1] + src[a + 2 * ch + c] * K[k + 2] + src[a + 3 * ch + c] * K[k + 3]; }
  const r = O * ch; for (let y = 0; y < O; y++) { const a = I[y] * r, k = y * 4, p = K[k], q = K[k + 1], s = K[k + 2], v = K[k + 3], o = y * r; for (let i = 0; i < r; i++) out[o + i] = mid[a + i] * p + mid[a + r + i] * q + mid[a + 2 * r + i] * s + mid[a + 3 * r + i] * v; }
  return out;
}
/* okraj o dva body přesněji: velké tvary jsou skutečné i za hranou dlaždice (G), drobný rozdíl proti nim se za ni protáhne beze změny */
function hem(F, G) {
  const on = (i) => max(P, min(W - 1 - P, i)); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { if (j >= P && j < W - P && i === P) i = W - P; const p = j * W + i, q = on(j) * W + on(i); F[p] = G[p] + F[q] - G[q]; }
}
const SOFT = [0, 0, .5, .85, 1, 1];
/* hrubé výšky, ze kterých už jsou stíny v hotové dlaždici: přesně tytéž body, i se sousedními dlaždicemi */
async function coarse(F, { z, x, y, k, rough }, signal) {
  const n = 1 << k, m = T / n + 6, g = new Float32Array(m * m);
  if (rough && k > 1) {
    const L = z - k + 1, w = 2 ** L, x0 = x * T / n - 3, y0 = y * T / n - 3, need = new Map();
    for (const j of [y0, y0 + m - 1]) for (const i of [x0, x0 + m - 1]) { const a = i >> 8, b = j >> 8; if (b >= 0 && b < w) need.set(a + '_' + b, dem(rough.replace('*', `${L}/${(a + w) % w}/${b}`), signal)); }
    for (const [i, j] of need) need.set(i, await j);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const X = x0 + i, Y = y0 + j, h = need.get((X >> 8) + '_' + (Y >> 8)); g[j * m + i] = h ? h[(Y & 255) * 256 + (X & 255)] : 0; }
  } else {
    for (let j = 3; j < m - 3; j++) for (let i = 3; i < m - 3; i++) { let s = 0; const a = P + (i - 3) * n, b = P + (j - 3) * n; for (let v = b; v < b + n; v++) for (let u = a; u < a + n; u++) s += F[v * W + u]; g[j * m + i] = s / n / n; }
    for (let e = 2; e >= 0; e--) for (let i = 0; i < m; i++) { g[e * m + i] = 2 * g[(e + 1) * m + i] - g[(e + 2) * m + i]; g[(m - 1 - e) * m + i] = 2 * g[(m - 2 - e) * m + i] - g[(m - 3 - e) * m + i]; }
    for (let e = 2; e >= 0; e--) for (let j = 0; j < m; j++) { g[j * m + e] = 2 * g[j * m + e + 1] - g[j * m + e + 2]; g[j * m + m - 1 - e] = 2 * g[j * m + m - 2 - e] - g[j * m + m - 3 - e]; }
  }
  return swell(g, m, n, P, SOFT[k]);
}
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function light(sx, sy) { const n = sqrt(sx * sx + sy * sy + 1); return (.66 * (.6 * sx + .6 * sy + .62) + .18 * (.85 * sx + .62) + .16 * (.85 * sy + .62)) / n / .62 - 1; }

const papers = new Map();
function paper(url) { let j = papers.get(url); if (!j) { j = get(url).then((b) => createImageBitmap(b)); papers.set(url, j); if (papers.size > 9) papers.delete(papers.keys().next().value); } else { papers.delete(url); papers.set(url, j); } return j; }
async function draw(job, signal) {
  const { z, x, y, base, near = [], k, dem: urls } = job, c = board(T), g = c.getContext('2d', { willReadFrequently: true });
  /* barva z poslední hotové dlaždice; na jejím okraji pokračuje do sousedních, jinak by mezi nimi byl vidět šev */
  const n = 1 << k, s = T / n, m = s + 6, X = (x - (x >> k << k)) * s, Y = (y - (y >> k << k)) * s, all = board(m), h = all.getContext('2d', { willReadFrequently: true }); h.imageSmoothingEnabled = false;
  const [img, ...pic] = await Promise.all([paper(base), ...near.map(([, , u]) => paper(u).catch(() => null))]);
  for (let e = 3; e >= 0; e--) for (const [a, b] of e ? [[-e, 0], [e, 0], [0, -e], [0, e], [-e, -e], [e, e], [-e, e], [e, -e]] : [[0, 0]]) { const l = max(0, X - 3), t = max(0, Y - 3), r = min(T, X + s + 3), q = min(T, Y + s + 3); h.drawImage(img, l, t, r - l, q - t, 3 + l - X + a, 3 + t - Y + b, r - l, q - t); }
  near.forEach(([a, b], i) => pic[i] && h.drawImage(pic[i], 3 - X + a * T, 3 - Y + b * T));
  const src = read(all, m).data, col = new Float32Array(m * m * 3); for (let i = 0, a = 0, b = 0; i < m * m; i++, a += 4, b += 3) { col[b] = src[a]; col[b + 1] = src[a + 1]; col[b + 2] = src[a + 2]; }
  const big = swell(col, m, n, 0, SOFT[k], 3), im = g.createImageData(T, T), d = im.data; for (let i = 0, a = 0, b = 0; i < T * T; i++, a += 4, b += 3) { d[a] = big[b]; d[a + 1] = big[b + 1]; d[a + 2] = big[b + 2]; d[a + 3] = 255; }
  let F, G; if (urls) try { F = spread(await heights(urls, signal)); G = await coarse(F, job, signal); hem(F, G); } catch (e) { if (signal.aborted) throw e; F = null; }
  if (!F || signal.aborted) { g.putImageData(im, 0, 0); return c.transferToImageBitmap(); }
  const px = 40075016 / 2 ** z / T, rise = RISE[z] ?? 1.1;
  for (let j = 0, q = 0; j < T; j++) {
    const la = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + (j + .5) / T) / 2 ** z))), w = rise / (px * Math.cos(la)) / 2;
    for (let i = 0; i < T; i++, q += 4) {
      const p = (j + P) * W + i + P, sx = (F[p + 1] - F[p - 1]) * w, sy = (F[p + W] - F[p - W]) * w, cx = (G[p + 1] - G[p - 1]) * w, cy = (G[p + W] - G[p - W]) * w;
      let r = d[q], a = d[q + 1], b = d[q + 2]; if (b > r + 6 && F[p] < 1) continue;                                           // moře zůstane, jak je
      const steep = sqrt(sx * sx + sy * sy), ridge = (F[p] * 4 - F[p + 2] - F[p - 2] - F[p + 2 * W] - F[p - 2 * W]) * w * .22;
      let o = .82 * (light(sx, sy) - light(cx, cy)) + max(-.2, min(.16, ridge));
      /* les: drobné koruny; strmá holá stěna: vrstvy a suť */
      const green = max(0, min(1, (a - r + 2) / 16)) * max(0, min(1, (176 - a) / 46)) * (b < a ? 1 : 0), X_ = x * T + i, Y_ = y * T + j, n1 = hash(X_, Y_), n2 = hash(X_ >> 1, Y_ >> 1);
      if (b <= a + 2) o += green * ((n1 - .5) * .17 + (n2 - .5) * .13) + (1 - green) * min(1, steep * 1.1) * (n2 - .5) * .1 + (n1 - .5) * .025;
      o = max(-.62, min(.55, o));
      if (o < 0) { r *= 1 + o * .84; a *= 1 + o * .78; b *= 1 + o * .64; } else { const l = o * .72; r += (255 - r) * l; a += (249 - a) * l; b += (230 - b) * l; }
      d[q] = r; d[q + 1] = a; d[q + 2] = b;
    }
  }
  g.putImageData(im, 0, 0); return c.transferToImageBitmap();
}
/* Podklady pro let orla (js/fly.js): výšky dlaždice jako čísla, barvy z družice a obrys vody nakreslený ze skutečných břehů a řek. */
const cells = new Map();
function cell(url) { let j = cells.get(url); if (!j) { j = get(url).then((b) => b.text()).then(JSON.parse).then((d) => ({ q: d.q, w: d.w.map((r) => r.slice(2)), sea: d.w.map((r) => r[0]), r: d.r })); j.catch(() => cells.delete(url)); cells.set(url, j); if (cells.size > 14) cells.delete(cells.keys().next().value); } return j; }
async function stage({ z, x, y, dem: url, pic, water }, signal) {
  const [h, img, ...wet] = await Promise.all([url ? dem(url).catch(() => null) : null, pic ? get(pic, signal).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' })) : null, ...water.map((u) => cell(u).catch(() => null))]);
  let mask = null, H = h && h.slice();
  if (wet.some(Boolean)) {
    const c = board(T), g = c.getContext('2d'), n = 2 ** z * T, m = 40075016 / n * Math.cos(Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + .5) / 2 ** z)))), X = (v) => (v + 180) / 360 * n - x * T, Y = (v) => (1 - Math.asinh(Math.tan(v * Math.PI / 180)) / Math.PI) / 2 * n - y * T;
    const line = (a, q, from) => { let u = 0, v = 0; for (let i = from; i < a.length; i += 2) { u += a[i]; v += a[i + 1]; g[i === from ? 'moveTo' : 'lineTo'](X(u / q), Y(v / q)); } };
    g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
    for (const d of wet) if (d) { for (const rings of d.w) { g.beginPath(); for (const r of rings) { line(r, d.q, 0); g.closePath(); } g.fill('evenodd'); } for (const r of d.r) { g.lineWidth = max(.9, 7.5 * sqrt(4 * 2 ** r[0]) / m); g.globalAlpha = min(1, 7.5 * sqrt(4 * 2 ** r[0]) / m + .15); g.beginPath(); line(r, d.q, 1); g.stroke(); } g.globalAlpha = 1; }
    /* moře je všude v nule; ve výškách z různých zdrojů v něm jinak zůstávají schody. Břeh stoupá od vody pozvolna, protože čára břehu a výšky se často o pár metrů rozcházejí; první dílek sítě u vody je rovný, jinak by voda ležela na svahu */
    if (H && wet.some((d) => d?.sea.includes(1))) {
      const P = 28, N = 256 + 2 * P, e = board(N), k = e.getContext('2d', { willReadFrequently: true }), D = new Float32Array(N * N), px = 2 * m; k.translate(P, P); k.scale(.5, .5); k.fillStyle = '#fff'; for (const d of wet) if (d) d.w.forEach((rings, i) => { if (!d.sea[i]) return; k.beginPath(); for (const r of rings) { let u = 0, v = 0; for (let j = 0; j < r.length; j += 2) { u += r[j]; v += r[j + 1]; k[j ? 'lineTo' : 'moveTo'](X(u / d.q), Y(v / d.q)); } k.closePath(); } k.fill('evenodd'); });
      const p = read(e, N).data, q = 1.414 * px; for (let i = 0; i < D.length; i++) D[i] = p[i * 4 + 3] > 40 ? 0 : 1e9;
      for (let y = 1; y < N; y++) for (let x = 1, i = y * N + 1; x < N - 1; x++, i++) if (D[i]) D[i] = min(D[i], D[i - 1] + px, D[i - N] + px, D[i - N - 1] + q, D[i - N + 1] + q);
      for (let y = N - 2; y >= 0; y--) for (let x = N - 2, i = y * N + x; x > 0; x--, i--) if (D[i]) D[i] = min(D[i], D[i + 1] + px, D[i + N] + px, D[i + N + 1] + q, D[i + N - 1] + q);
      for (let y = 0, i = 0; y < 256; y++) for (let x = 0; x < 256; x++, i++) { const j = (y + P) * N + x + P, a = p[j * 4 + 3], b = D[j] - px / 2; if (a > 40) H[i] = min(H[i], .1) * max(0, 1 - a / 150); else if (b < 160) H[i] = min(H[i], .1 + max(0, b - 1.8 * px) * .6 + max(0, b - 70) * 4); }
    }
    mask = c.transferToImageBitmap();
  }
  return { h: H, pic: img, mask };
}
onmessage = async ({ data }) => {
  if (data.stop) { jobs.get(data.id)?.abort(); jobs.delete(data.id); return; }
  const a = new AbortController(); jobs.set(data.id, a);
  try {
    if (data.fly) { const r = await stage(data, a.signal); postMessage({ id: data.id, ...r }, [r.h?.buffer, r.pic, r.mask].filter(Boolean)); }
    else { const img = await draw(data, a.signal); postMessage({ id: data.id, img }, [img]); }
  } catch (e) { postMessage({ id: data.id, no: 1 }); }
  jobs.delete(data.id);
};
