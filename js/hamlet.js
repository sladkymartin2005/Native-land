/* Osada a její okolí pro let orla: stejný plán jako ve webkameře (js/layout.js) přepočítaný do polí pro grafickou kartu.
   Běží mimo hlavní program (js/village.js ho pustí jako „worker“), takže se let při příletu k osadě nezasekne.
   Osy jsou jako ve scéně: x doprava, y vzhůru, z dozadu, kamera webkamery v počátku. Do krajiny scénu natočí až js/village.js podle data/fly/sites.json. */
const { sin, cos, hypot, PI, max, min, abs, sqrt, ceil, floor, round, atan2 } = Math, TAU = 2 * PI;
/* odstín trávy podle webkamery: tam louka stojí pod jiným sluncem a do kresby stébel se propisuje i stín mezi nimi; změřeno ze stejného místa u všech krajin */
const TURF = { woods: [.62, .68, .82], boreal: [.84, .92, 1.1], south: [.62, .78, .98], swamp: [.72, .84, 1.1], plains: [1.08, 1.04, 1.12], steppe: [.88, .86, .80], pines: [.76, .77, .72], oaks: [.64, .67, .74], rain: [.82, .80, .72], basin: [.66, .66, .55], desert: [.78, .79, .90], canyon: [.80, .80, .84], tundra: [.42, .58, .52], maize: [.72, .86, 1.05], agaves: [.68, .70, .92] };
/* odstíny louky dané krajiny: suchá, svěží a stonky květin; stejně je počítá js/layout.js, tady pro krajinu dál od osad (js/wilds.js) */
export function meadowHue(d) {
  const y = d.grass ?? {}, t = TURF[d.land] ?? [1, 1, 1], dry = [.335, .262, .098].map((v, i) => v * (y.dry ?? [1.34, 1.24, 1])[i] / [1.34, 1.24, 1][i] * t[i]), lush = [.102, .165, .036].map((v, i) => v * (y.lush ?? [.70, 1.09, .66])[i] / [.70, 1.09, .66][i] * t[i]), hay = dry.map((v, i) => v + (lush[i] - v) * .55), grey = .3 * hay[0] + .6 * hay[1] + .1 * hay[2];
  return { dry, lush, leafage: [...hay.map((v) => v / grey), .7] };
}
const clamp = (v, a, b) => max(a, min(b, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

class Vec {
  constructor(x, y, z) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } setX(v) { this.x = v; return this; } setY(v) { this.y = v; return this; } setZ(v) { this.z = v; return this; }
  clone() { return new Vec(this.x, this.y, this.z); } copy(v) { return this.set(v.x, v.y, v.z); } toArray() { return [this.x, this.y, this.z]; }
  add(v) { return this.set(this.x + v.x, this.y + v.y, this.z + v.z); } sub(v) { return this.set(this.x - v.x, this.y - v.y, this.z - v.z); }
  addVectors(a, b) { return this.set(a.x + b.x, a.y + b.y, a.z + b.z); } subVectors(a, b) { return this.set(a.x - b.x, a.y - b.y, a.z - b.z); } addScaledVector(v, k) { return this.set(this.x + v.x * k, this.y + v.y * k, this.z + v.z * k); }
  multiplyScalar(k) { return this.set(this.x * k, this.y * k, this.z * k); } divideScalar(k) { return this.multiplyScalar(1 / k); } negate() { return this.multiplyScalar(-1); }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; } lengthSq() { return this.dot(this); } length() { return sqrt(this.dot(this)); } normalize() { return this.divideScalar(this.length() || 1); } distanceTo(v) { return hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  cross(v) { return this.crossVectors(this, v); } crossVectors(a, b) { return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
  lerp(v, t) { return this.lerpVectors(this, v, t); } lerpVectors(a, b, t) { return this.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t); }
  applyAxisAngle(a, t) { const c = cos(t), s = sin(t), d = this.dot(a) * (1 - c), { x, y, z } = this; return this.set(x * c + (a.y * z - a.z * y) * s + a.x * d, y * c + (a.z * x - a.x * z) * s + a.y * d, z * c + (a.x * y - a.y * x) * s + a.z * d); }
}
const V = (x = 0, y = 0, z = 0) => new Vec(x, y, z), byte = (v) => clamp(round(v * 255), 0, 255), sign = (v) => clamp(round(v * 127), -127, 127);
const half = ((f, u) => (v) => { f[0] = v; const x = u[0], s = x >> 16 & 0x8000, e = (x >> 23 & 255) - 112; return e <= 0 ? s : e > 30 ? s | 0x7bff : s | e << 10 | x >> 13 & 0x3ff; })(...((f) => [f, new Int32Array(f.buffer)])(new Float32Array(1)));

/* d = složená scéna, book = míry rostlin webkamery, site = místo v krajině, lake = vzdálenost od skutečné vody (256², 16 m na bod, 128 = břeh) */
/* skutečné výšky kolem osady: dílky dem spojené dohromady, chybné body nahradí prostřední ze sousedů, mezi body vede hladká křivka; vrací výšku nad nulou scény */
function land(dem, site) {
  if (!dem) return () => 0; const { n, h, z, x, y, u, v, metre } = dem, w = n * 256, D = new Float32Array(w * w), k = 2 ** z * 256, q = [];
  h.forEach((t, i) => { const X = (i % n) * 256, Y = floor(i / n) * 256; for (let j = 0; j < 256; j++) D.set(t.subarray(j * 256, j * 256 + 256), (Y + j) * w + X); });
  const F = D.slice(); for (let j = 1; j < w - 1; j++) for (let i = 1; i < w - 1; i++) { const o = j * w + i, c = F[o]; let up = 0, dn = 0; for (const e of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) { const s = F[o + e] - c; up += s > 6; dn += s < -6; } if (up > 5 || dn > 5) { q.length = 0; for (const e of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) q.push(F[o + e]); q.sort((a, b) => a - b); D[o] = (q[3] + q[4]) / 2; } }
  /* jehly a jámy užší než asi 45 m jsou téměř vždy chyba měření: srovnají se podle okolí */
  const R = max(1, round(22 * k / metre)), run = (A, f) => { for (const [s, t] of [[1, w], [w, 1]]) { const B = new Float32Array(w * w); for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { let v = A[j * t + i * s]; for (let q = max(0, i - R), e = min(w - 1, i + R); q <= e; q++) { const a = A[j * t + q * s]; if (f ? a > v : a < v) v = a; } B[j * t + i * s] = v; } A = B; } return A; };
  const low = run(run(D, false), true), top = run(run(D, true), false); for (let i = 0; i < D.length; i++) D[i] = max(min(D[i], low[i] + 9), top[i] - 20);
  return (e, s) => { const X = clamp((u + e / metre) * k - x * 256 - .5, 1, w - 3), Y = clamp((v - s / metre) * k - y * 256 - .5, 1, w - 3), i = floor(X), j = floor(Y), a = X - i, b = Y - j, A = [(1 - a) ** 3 / 6, (3 * a ** 3 - 6 * a * a + 4) / 6, (-3 * a ** 3 + 3 * a * a + 3 * a + 1) / 6, a ** 3 / 6], B = [(1 - b) ** 3 / 6, (3 * b ** 3 - 6 * b * b + 4) / 6, (-3 * b ** 3 + 3 * b * b + 3 * b + 1) / 6, b ** 3 / 6]; let r = 0; for (let p = 0; p < 4; p++) { const o = (j + p - 1) * w + i - 1; r += B[p] * (A[0] * D[o] + A[1] * D[o + 1] + A[2] * D[o + 2] + A[3] * D[o + 3]); } return r - site.z; };
}

/* hrubší kámen: blízké body splynou do jednoho (jako coarser v js/stones.js); vrchol = místo, normála, výřez */
function lump(P, I, cell) {
  const at = new Map(), map = []; for (let i = 0; i < P.length / 8; i++) { const o = i * 8, k = [0, 1, 2].map((q) => floor(P[o + q] / cell)).join() + '|' + floor(P[o + 6] * 5) + ',' + floor(P[o + 7] * 5); let s = at.get(k); if (!s) at.set(k, s = { v: new Float64Array(8), c: 0, i: at.size, g: k.split('|')[0] }); for (let q = 0; q < 8; q++) s.v[q] += P[o + q]; s.c++; map.push(s); }
  const box = new Map(); for (const s of at.values()) { let b = box.get(s.g); if (!b) box.set(s.g, b = [0, 0, 0, 0]); for (let q = 0; q < 3; q++) b[q] += s.v[q]; b[3] += s.c; }
  const f = new Float32Array(at.size * 8), ix = []; for (const s of at.values()) { const b = box.get(s.g), l = hypot(s.v[3], s.v[4], s.v[5]) || 1; for (let q = 0; q < 3; q++) { f[s.i * 8 + q] = b[q] / b[3]; f[s.i * 8 + 3 + q] = s.v[3 + q] / l; } f[s.i * 8 + 6] = s.v[6] / s.c; f[s.i * 8 + 7] = s.v[7] / s.c; }
  for (let i = 0; i < I.length; i += 3) { const a = map[I[i]], b = map[I[i + 1]], c = map[I[i + 2]]; if (a.g !== b.g && b.g !== c.g && a.g !== c.g) ix.push(a.i, b.i, c.i); } return [f, new Uint16Array(ix)];
}

export function build({ d, lite, book, site, lake, dem, bin, turf: many, span }, { layout, sunAt, homes }) {
  const p = layout(d, { V, homes, lite }), { height, bank, camp, trod, dim, kit, tents, W, river, cx, cz } = p, G = d.ground, L = sunAt(d.sky), out = { move: [] }, keep = (a) => { out.move.push(a.buffer); return a; };
  const greens = p.plants(book, atan2(L[0], -L[2])), sod = p.grass().sets.flat().filter((v) => v[6] > .02); const rocks = p.stones();          // pořadí je dané, náhoda jde z jedné řady
  let wet = () => false;          // skutečná voda opodál, o které scéna neví: rostliny a kameny ze scény tam nepatří
  const real = land(dem, site), ca = cos(site.a), sa = sin(site.a); let high = height, low = height, inside = null, torn = null, buried = null;

  /* převis ve skále (stěna čelem k +z): webkamera za stěnu ani vedle ní nevidí, v letu tam ale musí být skála. Táž stěna proto pokračuje na obě strany, dokud nezmizí v suti, a nad ní leží země ve výšce její hrany.
     low = totéž pro stíny a hrubou síť: schod leží až za jeskyní, aby ji neucpal */
  const ledge = kit.cliffs[0];
  if (ledge) {
    const { x: x0, y: y0, z: z0, w, H, deep, cave, floor: shelf, wall, nz } = ledge, hw = w / 2, E = hw + 62, bag = kit.bags.buff, soft = (a, b, k) => { const q = max(0, k - abs(a - b)); return max(a, b) + q * q / (4 * k); };
    const bend = (s) => { const a = abs(s); if (a <= hw) return 6 * (s / hw) ** 2; const b = a - hw, t = min(1, b / 16), u = b - 16; return u < 0 ? 6 + 12 / hw * 16 * (t - t * t / 2) : 6 + 96 / hw - 8 * smooth(0, 50, u) - .16 * max(0, u - 25); };          // dopředu, pak zpátky podél svahu
    /* zdálky by pravidelné vlnky stěny z webkamery vypadaly jako cihly, proto má v letu nepravidelný povrch a vodorovné vrstvy pískovce, které kousek přečnívají */
    const chance = (a, b, k) => { const q = sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return (q - floor(q)) * 2 - 1; }, rough = (a, b, k) => { const i = floor(a), j = floor(b), u = smooth(0, 1, a - i), v = smooth(0, 1, b - j); return (chance(i, j, k) * (1 - u) + chance(i + 1, j, k) * u) * (1 - v) + (chance(i, j + 1, k) * (1 - u) + chance(i + 1, j + 1, k) * u) * v; };
    const face = (s, y) => { let v = 2.2 * rough(s * .037, y * .05, 1) + 1.15 * rough(s * .11, y * .06, 2) + .45 * rough(s * .31, y * .19, 3) + .16 * rough(s * .9, y * .7, 4); [6, 12.5, 17.5, 23].forEach((h, i) => { const t = h + 1.4 * rough(s * .05, i, 5); v += .75 * (.7 + .5 * rough(s * .12, i, 6)) * (smooth(t - .4, t + .2, y) - smooth(t + .2, t + 6, y)); }); return v; }, slab = (s, y) => bend(s) - y * .10 + face(s, y);
    { const nu = 150, nv = 96, W = nu + 1, P = bag.p, N = bag.n, at = (i, j) => { const k = 3 * (clamp(j, 0, nv) * W + clamp(i, 0, nu)); return V(P[k], P[k + 1], P[k + 2]); };
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = (i / nu - .5) * w, y = j / nv * H, m = 1 - (s / (w * .34)) ** 2, over = m > 0 ? max(0, y - (y > shelf ? sqrt(m) * cave + shelf : y)) : hypot(abs(s) - .34 * w, max(0, y - shelf)); P[3 * (j * W + i) + 2] += smooth(0, 2.5, over) * (face(s, y) - wall(s, y, 0) - y * .10); }
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const n = at(i + 1, j).sub(at(i - 1, j)).cross(at(i, j + 1).sub(at(i, j - 1))).normalize(), k = 3 * (j * W + i); N[k] = n.x; N[k + 1] = n.y; N[k + 2] = n.z; } }
    const edge = (s) => H - 8 * smooth(hw + 6, E, abs(s)) + 1.6 * nz(s * .05, 3) * smooth(hw, hw + 14, abs(s)), rim = (s) => z0 + slab(s, edge(s)), scree = (s) => smooth(hw - 2, E, abs(s));
    const lift = (x, z, y, back) => {
      const s = x - x0, a = abs(s), B = rim(s) - z - back * (1 - .75 * smooth(hw - 10, hw, a)), r = hypot(x, z); if (r > 240 || B < -60) return y; const top = y0 + edge(s);
      if (B <= 0) { const k = scree(s); return k > 0 ? soft(y, y + k * (top - y) + (.60 + .10 * sin(s * .3)) * B + .5 * sin(B * .5 + s * .2) * smooth(0, 6, -B), 3) : y; }
      const g = real(x * ca - z * sa, -(x * sa + z * ca)), p = top - .4 + .15 * min(B, 34) + (.9 * sin(x * .19 + 1) * sin(z * .16 + 2) + .5 * sin(x * .43 + z * .31)) * smooth(3, 12, B); return soft(p + (g - p) * smooth(hw - 6, E - 12, a) * smooth(2, 34, B), g, 7);
    };
    high = (x, z) => lift(x, z, height(x, z), 0); low = (x, z) => lift(x, z, height(x, z), deep + 4); inside = (x, z) => abs(x - x0) < E && z < rim(x - x0) + .3; buried = (x, z) => { const s = x - x0, y = high(x, z) - y0; return abs(s) < E && y < edge(s) - .5 && z < z0 + slab(s, max(0, y)) + .8; };          // keř, který by koukal ze stěny ven
    torn = (x, z) => abs(x - x0) < hw + 38 ? (z < rim(x - x0) ? 1 : 0) : -1;          // schod zakrývá stěna; trojúhelníky přes něj by ucpaly jeskyni
    const sheet = (nu, nv, fn, tone) => { const W = nu + 1, o = bag.p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = fn(u, v), e = 1e-3, n = fn(u + e, v).sub(fn(u - e, v)).cross(fn(u, v + e).sub(fn(u, v - e))).normalize(), t = tone(u, v); bag.p.push(p.x, p.y, p.z); bag.n.push(n.x, n.y, n.z); bag.u.push(p.x / 5, p.y / 5); bag.c.push(t, t, t);
      if (i < nu && j < nv) { const k = o + j * W + i; bag.i.push(k, k + 1, k + W, k + 1, k + W + 1, k + W); } } };
    for (const d of [-1, 1]) sheet(lite ? 72 : 128, 96, (u, v) => { const s = d * (hw + u * (E - hw)), y = v * edge(s); return V(x0 + s, y0 + y - .3, z0 + slab(s, y)); }, (u, v) => .9 + .18 * nz((d * (hw + u * (E - hw)) / w + .5) * 9, v * 30));
    const lip = [[0, -.3], [.35, .02], [1, .2], [1.9, .16], [2.8, .02], [3.8, -.55]]; sheet(lite ? 120 : 220, 5, (u, v) => {          // oblá hrana skály navazuje na zemi nad ní
      const s = (u - .5) * 2 * E, q = clamp(v, 0, 1) * 5, i = min(4, floor(q)), t = q - i, k = .5 + .5 * sin(s * 1.3 + i + t); return V(x0 + s, y0 + edge(s) + lip[i][1] + (lip[i + 1][1] - lip[i][1]) * t + .16 * k * smooth(.5, 2, q) * smooth(5, 4, q) - 1.8 * smooth(.76, .95, scree(s)), rim(s) - lip[i][0] - (lip[i + 1][0] - lip[i][0]) * t); }, () => .96);
  }

  /* ---------- domy a věci: 32 bajtů na vrchol: místo, normála, výřez povrchu, barva, [dveře, výška nad zemí] ---------- */
  {
    const list = Object.entries(kit.bags).filter(([k, b]) => k !== 'coal' && b.p.length); let n = tents.p.length / 3, m = tents.i.length; for (const [, b] of list) { n += b.p.length / 3; m += b.i.length; }
    const f = keep(new Float32Array(n * 8)), i8 = new Int8Array(f.buffer), u8 = new Uint8Array(f.buffer), i16 = new Int16Array(f.buffer), ix = keep(new Uint32Array(m)); let o = 0, q = 0; out.skins = [];
    const put = (k, b, tent) => {
      const base = o, from = q, c = b.p.length / 3; for (let i = 0; i < c; i++, o++) {
        const x = b.p[i * 3], y = b.p[i * 3 + 1], z = b.p[i * 3 + 2], e = o * 8, w = tent ? b.f[i * 4 + 3] : 1; f[e] = x; f[e + 1] = y; f[e + 2] = z; for (let j = 0; j < 3; j++) { i8[e * 4 + 12 + j] = sign(b.n[i * 3 + j]); u8[e * 4 + 24 + j] = byte(b.c[i * 3 + j] * w / 2); }
        f[e + 4] = b.u[i * 2]; f[e + 5] = b.u[i * 2 + 1]; i16[e * 2 + 14] = round(clamp(tent ? b.f[i * 4] : 9, -9, 9) * 1000); i16[e * 2 + 15] = round(clamp(tent ? b.f[i * 4 + 1] : y - height(x, z), -9, 30) * 1000);
      }
      for (const v of b.i) ix[q++] = v + base; out.skins.push([k, from, q - from]);
    };
    for (const [k, b] of list) put(k, b); if (tents.p.length) put('tent', tents, true); out.home = f; out.homeI = ix;
  }

  /* ---------- země: kruhová síť, výška scény; za 105 m přechází do skutečných výšek (js/village.js) ---------- */
  {
    const A = lite ? 360 : 512, R = [.01]; for (let r = lite ? 1.4 : 1; r < span - 8; r += max(lite ? 1.05 : .72, r * TAU / A)) R.push(r); R.push(span - 6, span);
    const f = keep(new Float32Array(R.length * (A + 1) * 4)), i8 = new Int8Array(f.buffer), ix = keep(new Uint32Array((R.length - 1) * A * 6)); let o = 0, q = 0;
    R.forEach((r, j) => { for (let i = 0; i <= A; i++, o += 4) {
      const a = i / A * TAU, x = r * sin(a), z = -r * cos(a), e = max(.35, r * .008), nx = high(x - e, z) - high(x + e, z), nz = high(x, z - e) - high(x, z + e), l = hypot(nx, 2 * e, nz); f[o] = x; f[o + 1] = high(x, z); f[o + 2] = z; const b = o * 4 + 12; i8[b] = sign(nx / l); i8[b + 1] = sign(2 * e / l); i8[b + 2] = sign(nz / l); i8[b + 3] = clamp(round(bank(x, z) * 8), -127, 127);
      if (j < R.length - 1 && i < A) { const k = j * (A + 1) + i; ix[q++] = k; ix[q++] = k + 1; ix[q++] = k + A + 1; ix[q++] = k + 1; ix[q++] = k + A + 2; ix[q++] = k + A + 1; } } });
    if (torn) { const T = new Int8Array(f.length / 4); for (let i = 0; i < T.length; i++) T[i] = torn(f[i * 4], f[i * 4 + 2]); q = 0; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [T[ix[i]], T[ix[i + 1]], T[ix[i + 2]]]; if (min(a, b, c) === 0 && max(a, b, c) === 1) continue; ix[q] = ix[i]; ix[q + 1] = ix[i + 1]; ix[q + 2] = ix[i + 2]; q += 3; } ix.fill(0, q); }
    out.land = f; out.landI = ix;
  }

  /* ---------- co kde na zemi je: vyšlapáno, šero u zdí, porost, zelenost (512 bodů na 256 m) ---------- */
  {
    const M = 512, H = 128, m = keep(new Uint8Array(M * M * 4)), near = new Uint8Array(M * M), mark = (x, z, r) => { const a = max(0, floor((x - r + H) * 2)), b = min(M - 1, ceil((x + r + H) * 2)), c = max(0, floor((z - r + H) * 2)), e = min(M - 1, ceil((z + r + H) * 2)); for (let j = c; j <= e; j++) near.fill(1, j * M + a, j * M + b + 1); };
    for (const [a, b, w, l] of kit.mark) mark(a, b, hypot(w, l) + 2.2); for (const [a, b] of d.fires) mark(a, b, 4.4);
    for (let j = 0, i = 0; j < M; j++) for (let k = 0; k < M; k++, i++) { const x = (k + .5) / 2 - H, z = (j + .5) / 2 - H, on = near[i] && !inside?.(x, z), [cover, green] = p.turf(x, z); m[i * 4] = byte(inside?.(x, z) ? 0 : min(1, camp(x, z) * (G.worn ?? .95) + (on ? trod(x, z) : 0))); m[i * 4 + 1] = byte(on ? dim(x, z) : 1); m[i * 4 + 2] = byte(cover); m[i * 4 + 3] = byte(green); }
    out.marks = m;
  }

  /* ---------- skutečné okolí: voda (1024 bodů na 4096 m: metry od břehu, směr proudu, hladina) a výšky (512 bodů na 3072 m: výška, sklony, les); osy východ a jih ---------- */
  {
    const N = 1024, S = 4, g = new Float32Array(N * N).fill(140), te = new Float32Array(N * N), tn = new Float32Array(N * N), lv = new Float32Array(N * N), X = (e, n) => e * ca - n * sa, Z = (e, n) => -(e * sa + n * ca); let any = !!W;
    const deep = real, pick = (m, c, u, v) => { u = clamp(u, 0, 254.999); v = clamp(v, 0, 254.999); const a = floor(u), b = floor(v), s = u - a, t = v - b, q = (b * 256 + a) * 4 + c; return (m[q] * (1 - s) + m[q + 4] * s) * (1 - t) + (m[q + 1024] * (1 - s) + m[q + 1028] * s) * t; };
    if (lake) for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i++) { const v = pick(lake, 0, (k + .5) / 4 - .5, (j + .5) / 4 - .5) - 128; g[i] = v > 126 ? 140 : v; if (v < 0) any = true; }
    if (site.r) {
      const P = site.r, C = [], K = 4; for (let i = 0; i < P.length - 1; i++) { const a = P[max(0, i - 1)], b = P[i], c = P[i + 1], e = P[min(P.length - 1, i + 2)]; for (let k = 0; k < K; k++) { const t = k / K; C.push([0, 1, 2].map((q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t ** 3))); } } C.push(P[P.length - 1]);
      /* hladina klesá po proudu: od osady jedním směrem dolů, druhým vzhůru, podle nejnižších míst údolí */
      const low = C.map(([e, n]) => { let v = 1e9; for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) v = min(v, deep(e + i * 9, n + k * 9)); return v; }), home = C.reduce((m, [e, n], i) => (hypot(e, n) < hypot(C[m][0], C[m][1]) ? i : m), 0), L = new Float32Array(C.length), end = (a, b) => { let v = 0, c = 0; for (let i = max(0, a); i < min(C.length, b); i++) { v += low[i]; c++; } return c ? v / c : 0; }, down = end(C.length - 60, C.length) < end(0, 60) ? 1 : -1;
      for (const way of [1, -1]) { let v = 0; for (let i = home; i >= 0 && i < C.length; i += way) { if (hypot(C[i][0], C[i][1]) > 170) { const q = low[i] + .2, step = hypot(C[i][0] - C[i - way][0], C[i][1] - C[i - way][1]); v += way === down ? max(-.05 * step, min(0, q - v)) : min(.05 * step, max(0, q - v)); } L[i] = v; } }
      for (let q = 0; q < 6; q++) for (let i = 1; i < C.length - 1; i++) if (hypot(C[i][0], C[i][1]) > 150) L[i] = (L[i - 1] + L[i] * 2 + L[i + 1]) / 4;
      const far = 110; for (let i = 0; i < C.length - 1; i++) {
        const [ax, ay, aw] = C[i], [bx, by, bw] = C[i + 1], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, u = sqrt(l) * down, x0 = max(0, floor((min(ax, bx) - far) / S + N / 2)), x1 = min(N - 1, ceil((max(ax, bx) + far) / S + N / 2)), y0 = max(0, floor(N / 2 - (max(ay, by) + far) / S)), y1 = min(N - 1, ceil(N / 2 - (min(ay, by) - far) / S));
        for (let j = y0; j <= y1; j++) for (let k = x0; k <= x1; k++) { const x = (k + .5 - N / 2) * S - ax, y = (N / 2 - j - .5) * S - ay, t = clamp((x * dx + y * dy) / l, 0, 1), v = hypot(x - dx * t, y - dy * t) - (aw + (bw - aw) * t) / 2, q = j * N + k; if (v < g[q]) { g[q] = v; te[q] = dx / u; tn[q] = dy / u; lv[q] = L[i] + (L[i + 1] - L[i]) * t; } }
      }
    }
    /* skutečné vody opodál mají vlastní hladinu; ve výškách je to rovina */
    const M = 512, O = 1536, D = 6, H = keep(new Float32Array(M * M)), Hs = ledge ? new Float32Array(M * M) : H, at = (f, e, n) => { const u = clamp(e / S + N / 2 - .5, 0, N - 1.001), v = clamp(N / 2 - n / S - .5, 0, N - 1.001), a = floor(u), b = floor(v), s = u - a, t = v - b, q = b * N + a; return (f[q] * (1 - s) + f[q + 1] * s) * (1 - t) + (f[q + N] * (1 - s) + f[q + N + 1] * s) * t; };
    if (any) wet = (x, z) => { const e = x * ca - z * sa, n = -(x * sa + z * ca), r = hypot(e, n); if (r < 100 || r > 2000) return false; const u = e / S + N / 2 - .5, v = N / 2 - n / S - .5; return g[clamp(round(v), 0, N - 1) * N + clamp(round(u), 0, N - 1)] < .6; };
    /* každá souvislá voda má jednu hladinu (prostřední z výšek pod ní), břeh patří k nejbližší vodě; výšky a mapa vody totiž často pocházejí z různých měření */
    if (any) {
      const own = new Uint16Array(N * N), wet = (i) => g[i] < 0 && !te[i] && !tn[i], high = (i) => deep((i % N + .5 - N / 2) * S, (N / 2 - floor(i / N) - .5) * S), Q = new Int32Array(N * N), lev = [0]; let home = -1, near = 1e9;
      for (let i = 0; i < own.length; i++) if (!own[i] && wet(i) && lev.length < 65535) {
        const id = lev.length, l = []; let a = 0, b = 0, d = 1e9; Q[b++] = i; own[i] = id; while (a < b) { const c = Q[a++], x = c % N, y = floor(c / N); d = min(d, hypot(x - N / 2, y - N / 2)); for (const q of [x && c - 1, x < N - 1 && c + 1, c - N, c + N]) if (q > 0 && q < own.length && !own[q] && wet(q)) { own[q] = id; Q[b++] = q; } }
        const step = max(1, floor(b / 600)); for (let q = 0; q < b; q += step) l.push(high(Q[q])); l.sort((p, q) => p - q); lev.push(W?.k === 'sea' && l[floor(l.length * .2)] < 12 ? 0 : l[l.length >> 1]); if (d < near && d < 60) { near = d; home = id; }
      }
      if (W && !river) lev.forEach((v, i) => { if (i === home || abs(v) < (W.k === 'sea' ? 7 : 1.5)) lev[i] = 0; });
      let a = 0, b = 0; for (let i = 0; i < own.length; i++) if (own[i]) { lv[i] = lev[own[i]]; Q[b++] = i; }
      while (a < b) { const c = Q[a++], x = c % N, y = floor(c / N); for (const q of [x && c - 1, x < N - 1 && c + 1, y && c - N, y < N - 1 && c + N]) if (q && !own[q] && g[q] < 64 && !te[q] && !tn[q]) { own[q] = own[c]; lv[q] = lv[c]; Q[b++] = q; } }
      for (let i = 0; i < own.length; i++) if (!own[i] && g[i] < 64 && !te[i] && !tn[i]) lv[i] = W && !river ? 0 : high(i);
    }
    /* dno pod hladinou, břeh pozvolna vzhůru; strmá věž hned u vody je chyba dat */
    const tame = (h, b, w) => { if (b < 45) { const y = b < 0 ? min(h, w - .25 - min(5, -b * (river ? .16 : .07))) : clamp(h, w + min(1.1, .12 + b * .13), w + .35 + b * .55); h += (y - h) * (b < 0 ? 1 : 1 - smooth(25, 45, b)); } return b > 0 && b < 125 ? min(h, w + 4 + b * .8 + max(0, b - 90) * 4) : h; };
    for (let j = 0, i = 0; j < M; j++) for (let k = 0; k < M; k++, i++) {
      const e = (k + .5) * D - O, n = O - (j + .5) * D, r = hypot(e, n), t = smooth(105, 205, r), b = any ? at(g, e, n) : 999, w = b < 125 ? at(lv, e, n) : 0; const d = t > 0 ? tame(deep(e, n), b, w) : 0, set = (y) => { let h = t < 1 ? y + (d - y) * t : d; if (r > 95) h += (tame(h, b, w) - h) * smooth(95, 150, r); return h; };
      H[i] = set(t < 1 ? high(X(e, n), Z(e, n)) : 0); if (ledge) Hs[i] = set(t < 1 ? low(X(e, n), Z(e, n)) : 0);
    }
    const R = keep(new Uint16Array(M * M * 4)); for (let j = 0, i = 0; j < M; j++) for (let k = 0; k < M; k++, i++) { const a = max(0, k - 1), b = min(M - 1, k + 1), c = max(0, j - 1), f = min(M - 1, j + 1), o = i * 4; R[o] = half(Hs[i]); R[o + 1] = half((Hs[j * M + b] - Hs[j * M + a]) / ((b - a) * D)); R[o + 2] = half((Hs[c * M + k] - Hs[f * M + k]) / ((f - c) * D)); R[o + 3] = half(lake ? pick(lake, 1, ((k + .5) * D - O) / 16 + 127.5, ((j + .5) * D - O) / 16 + 127.5) / 255 : .5); }
    if (any) { const Q = keep(new Uint16Array(N * N * 4)); for (let i = 0; i < g.length; i++) { const o = i * 4; Q[o] = half(g[i]); Q[o + 1] = half(te[i]); Q[o + 2] = half(tn[i]); Q[o + 3] = half(lv[i]); } out.shore = Q; } else out.shore = null;
    /* balvany i dál: podél řeky a břehu a po svazích, stejné kameny a stejně často jako ve scéně; vlastní řada náhodných čísel, aby se plán osady nepřeskládal */
    {
      const K = d.rocks ?? {}, bulk = { pines: 1.75, steppe: 1.5, basin: 1.6, rain: 1.4, boreal: 1.4, woods: 1.2, oaks: 1.2 }[d.land] ?? 1, far = [[], [], []], side = [], M_ = lite ? .5 : 1; let s = 77; const rnd = () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; };
      const ground = (e, n) => { const u = clamp((e + O) / D - .5, 0, M - 1.001), v = clamp((O - n) / D - .5, 0, M - 1.001), a = floor(u), b = floor(v), p = u - a, q = v - b, i = b * M + a; return (H[i] * (1 - p) + H[i + 1] * p) * (1 - q) + (H[i + M] * (1 - p) + H[i + M + 1] * p) * q; };
      const lay = (e, n, s, sink) => { const a = (rnd() - .5) * .3, b = rnd() * PI, c = (rnd() - .5) * .3, [c1, s1, c2, s2, c3, s3] = [cos(a), sin(a), cos(b), sin(b), cos(c), sin(c)]; far[floor(rnd() * 3)].push(X(e, n), ground(e, n) - sink * s, Z(e, n), s * (.85 + .4 * rnd()), s * (.7 + .3 * rnd()), s, s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3); };
      if (any && W && (K.edge ?? 420) > 0) { for (let i = 0; i < g.length; i++) if (g[i] > -2.6 && g[i] < 6.5) { const e = (i % N + .5 - N / 2) * S, n = (N / 2 - floor(i / N) - .5) * S, r = hypot(e, n); if (r > 190 && r < 760) side.push([e, n]); }
        const want = min(side.length * .35, 320 * min(1.4, (K.edge ?? 420) / 420)) * M_; for (let q = 0; q < want; q++) { const [e, n] = side[floor(rnd() * side.length)]; lay(e + (rnd() - .5) * S, n + (rnd() - .5) * S, (.26 + 1.05 * rnd() ** 2.6) * (K.size ?? 1) * bulk, .22); } }
      const land_ = (K.land ?? 0) * 2.4 * M_; for (let q = 0, t = 0; q < land_ && t < 6000; t++) { const r = sqrt(150 ** 2 + (700 ** 2 - 150 ** 2) * rnd()), a = rnd() * TAU, e = r * sin(a), n = r * cos(a), sl = hypot(ground(e + 5, n) - ground(e - 5, n), ground(e, n + 5) - ground(e, n - 5)) / 10; if (rnd() > .25 + 1.4 * sl || any && at(g, e, n) < 3) continue; const c = 1 + floor(rnd() * 3.4); for (let i = 0; i < c; i++, q++) lay(e + (rnd() - .5) * 7 * c, n + (rnd() - .5) * 7 * c, (.3 + 1.5 * rnd() ** 3.4) * (K.big ?? 1), .24); }
      out.stray = far.map((l) => keep(new Float32Array(l)));
    }
    out.relief = R; out.tall = H; const span = (q) => { let a = 1e9, b = -1e9; for (let j = q; j < M - q; j++) for (let k = q; k < M - q; k++) { const v = H[j * M + k]; if (v < a) a = v; if (v > b) b = v; } return [a, b]; }; out.span = span(0); out.near = span(M / 2 - 23);          // rozsah výšek v širokém okolí a do 138 m: podle něj se nastaví stíny
  }

  /* ---------- rostliny druh po druhu: [x, y, z, velikost], [natočení, jas, odstín, –], barva listí, tón ---------- */
  {
    const kinds = new Map(), ring = PI * (208 ** 2 - 90 ** 2), woods = [], low = []; const share = (b0, b1) => { let c = 0; for (let i = 0; i < 900; i++) { const r = sqrt(90 ** 2 + (208 ** 2 - 90 ** 2) * ((i * .618034) % 1)), a = i * 2.39996, b = bank(r * sin(a), -r * cos(a)); c += b >= b0 && b <= b1; } return max(.01, c / 900); };
    for (const { s: k0, dye, list, groups } of greens) {
      const k = /^rooi/.test(k0.p) && k0.tint ? { ...k0, tint: k0.tint.map((v, j) => v * [.86, 1, .80][j]) } : k0;          // v poledním světle letu by byly keře do modra
      if (!list.length) continue; const at = kinds.get(k.p) ?? []; kinds.set(k.p, at); for (const g of groups) for (const v of g) if (!wet(v.v[0], v.v[1])) at.push([v, k.tint]);
      const tall = (book[k.p]?.[3] ?? 0) * (k.s?.[1] ?? 1), bloom = /^(lupine|paint|balsam|aster|poppy|rod|fire|yarrow|tith|pick)/.test(k.p), [b0, b1] = k.b ?? [2, 999];
      /* květiny a drobné keříky: kde končí plán osady, pokračují stejně hustě dál, ale kreslí se jen kolem kamery */
      if (k.r && k.r[1] > 60 && (bloom || tall > .4 && tall <= 1.3) && list.length > 5) low.push({ p: k.p, n: list.length / (PI * (k.r[1] ** 2 - k.r[0] ** 2)) / (W ? share(b0, min(b1, 900)) : 1), b: [b0, b1], s: bloom ? k.s?.map((v) => v * 1.2) : k.s, clump: 0, h: book[k.p][3], tint: k.tint, dye: null, bloom, real: min(190, k.r[1]) });
      if (k.r && !bloom && tall > 1.3) { const n = list.filter(([x, z]) => hypot(x, z) > 90).length / (lite && k.r[0] >= 50 ? .7 : 1); if (n > 5) woods.push({ p: k.p, n: n / ring / (W ? share(b0, min(b1, 900)) : 1), b: [b0, b1], s: k.s, clump: k.clump ? 1 : 0, h: book[k.p][3], tint: k.tint, dye: dye && dye.part * (d.fall ?? 1) > .02 ? { c: dye.c, part: dye.part * (d.fall ?? 1) } : null }); }
    }
    /* suchý kraj, kde scéna stromy nemá: jen tam, kde je na družicovém snímku opravdu les, rostou nízké jalovce a borovice, v poušti keřové stromy */
    if (lake && (d.land === 'canyon' || d.land === 'desert')) {
      let c = 0, q = 0; for (let j = 0; j < 256; j += 3) for (let i = 0; i < 256; i += 3) if (hypot(i - 127.5, j - 127.5) < 94) { c += lake[(j * 256 + i) * 4 + 1] / 255; q++; }
      if (c / q > .1) for (const [p, n, s, tint] of d.land === 'canyon' ? [['burch_a', .0105, [1.05, 1.8], [.50, .66, .52]], ['pine_b', .0045, [.28, .46], [.9, .95, .9]]] : [['burch_a', .0055, [.95, 1.6], [.78, .86, .60]]]) woods.push({ p, n, b: [4, 999], s, clump: 0, h: book[p]?.[3] ?? 4, tint, dye: null, real: 1 });
    }
    const lay = (list, fill) => { const f = keep(new Float32Array(list.length * 7)), u = new Uint8Array(f.buffer); list.forEach((v, i) => fill(v, f, u, i * 7)); return f; };
    const turf = TURF[d.land] ?? [1, 1, 1], hue = (c) => c.map((v, j) => v * turf[j]), hay = hue(p.tone(1, .55, 0)), grey = .3 * hay[0] + .6 * hay[1] + .1 * hay[2], leafage = [...hay.map((v) => v / grey), .7];          // stonky květin mají odstín místní louky
    out.greens = [...kinds].map(([k, all]) => { const list = buried ? all.filter(([{ v }]) => !buried(v[0], v[1])) : all; const sink = /^firs?_/.test(k) ? -.28 : -.05, own = /^(lupine|paint|aster|poppy|rod|fire|yarrow)/.test(k) ? leafage : null; return [k, lay(list, ([{ v: [x, z, s, y = 0], look, leaf }, tint = [1, 1, 1]], f, u, o) => {
      f[o] = x; f[o + 1] = high(x, z) + y + sink * s; f[o + 2] = z; f[o + 3] = s; const b = o * 4 + 16; u[b] = floor(look[1] / 6.2832 * 255.9); u[b + 1] = byte(look[2] / 2); u[b + 2] = byte(look[3]); u[b + 3] = 255; if (leaf ?? own) { const c = leaf ?? own; for (let j = 0; j < 3; j++) u[b + 4 + j] = byte(c[j] / 4); u[b + 7] = byte(c[3]); } for (let j = 0; j < 3; j++) u[b + 8 + j] = byte(tint[j] / 8); u[b + 11] = 255;
    })]; });
    const lawn = p.lawn(many, 118), pair = [[], []], beds = new Uint8Array(65536);
    /* kolem květin je tráva nižší, jinak se v ní ztratí (webkamera má mezi stébly průhledy) */
    for (const [k, list] of kinds) if (/^(lupine|paint|balsam|aster|poppy|rod|fire|yarrow|tith)/.test(k)) for (const [{ v: [x, z] }] of list) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = floor(x + 128 + i * .6), b = floor(z + 128 + j * .6); if (a >= 0 && b >= 0 && a < 256 && b < 256) beds[b * 256 + a] = 1; }
    for (const v of lawn) if (abs(v[0]) < 127 && abs(v[1]) < 127 && beds[floor(v[1] + 128) * 256 + floor(v[0] + 128)]) v[3] *= .58;
    sod.forEach(([x, z, w, h, , c, y], i) => { if (i % (lite ? 3 : 2) === 0) lawn.push([x, z, w, h * 1.05, c.map((v) => v * .70), y]); });          // na drnových střechách roste stejná tráva jako ve webkameře
    lawn.forEach((v, i) => pair[i & 1].push(v)); ['lawn_a', 'lawn_b'].forEach((k, j) => { if (pair[j].length) out.greens.push([k, lay(pair[j], ([x, z, w, h, c, y], f, u, o) => { f[o] = x; f[o + 1] = y ? height(x, z) + y : high(x, z) - .03; f[o + 2] = z; f[o + 3] = w / 1.5; const b = o * 4 + 16; u[b] = floor(((x * 7.31 + z * 3.17) % 1 + 1) % 1 * 255.9); u[b + 1] = 128; u[b + 2] = 128; u[b + 3] = byte(h / .74 / (w / 1.5) / 2); u[b + 7] = 0; for (let q = 0; q < 3; q++) u[b + 8 + q] = byte(c[q] * turf[q]); u[b + 11] = 255; })]); });
    for (const w of low) if (w.bloom) w.stem = leafage; out.woods = woods; out.low = low;
  }

  /* ---------- kameny: tři tvary, [místo, velikost po osách, natočení (čtveřice)] ---------- */
  out.rocks = rocks.list.map((l) => { if (!river) l = l.filter(([x, z]) => !wet(x, z)); const f = keep(new Float32Array(l.length * 10)); l.forEach(([x, z, s, y, a, b, c, w, h], i) => { const e = [a, b, c].map((v) => [cos(v / 2), sin(v / 2)]), [[c1, s1], [c2, s2], [c3, s3]] = e; f.set([x, high(x, z) + y, z, w, h, s, s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3], i * 10); }); return f; });

  if (bin && rocks.list.some((l) => l.length)) { const head = new Uint32Array(bin, 0, 6); let o = 24; out.lumps = [0, 1, 2].map((k) => { const nv = head[k * 2], ni = head[k * 2 + 1], P = new Float32Array(bin.slice(o, o + nv * 32)); o += nv * 32; const I = new Uint32Array(bin.slice(o, o + ni * 4)); o += ni * 4; return [[P, new Uint16Array(I)], lump(P, I, .24)].map(([a, b]) => [keep(a), keep(b)]); }); }

  /* ---------- čísla pro výpočty povrchu ---------- */
  const y = d.grass ?? {}; Object.assign(out, {
    fires: d.fires.map(([x, z]) => [x, height(x, z), z]), smoke: kit.smoke.map(([v, k]) => [v.x, v.y, v.z, k]), camp: [cx, cz, d.radius], water: W ? { river, sea: p.sea, rk: p.rk, rz: p.rz, rw: p.rw, seed: d.seed, a: W.a ?? 1, d: W.d ?? 0, t: W.t ?? 0, far: W.far ?? 0 } : null,
    lawn: { n: y.n ?? 1, h: y.h ?? 1, even: y.even ?? .55, green: y.green ?? 0, wet: y.wet ?? .6, from: y.from ?? 1.5, dry: p.tone(1, 0, 0).map((v, j) => v * (TURF[d.land]?.[j] ?? 1)), lush: p.tone(1, 1, 0).map((v, j) => v * (TURF[d.land]?.[j] ?? 1)) }, seeds: [p.s1, p.s2]
  });
  return out;
}

/* samostatný běh: stejná verze souborů, jakou má celá aplikace */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const tag = self.location.search, parts = Promise.all([import('./layout.js' + tag), import('./homes.js' + tag)]);
  self.onmessage = async ({ data }) => { try { const [a, b] = await parts, o = build(data, { ...a, ...b }), move = o.move; delete o.move; self.postMessage({ id: data.id, o }, move); } catch (e) { self.postMessage({ id: data.id, bad: String(e?.stack || e) }); } };
}
