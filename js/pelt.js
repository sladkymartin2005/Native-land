/* Zvířata zblízka: jemnější síť těla, svaly a jednotlivé prameny srsti. Kostru, chůzi a vrstvenou srst počítá js/beasts.js.
   Všechno neměnné (kde který sval leží, kudy pramen roste, ke kterému chomáči patří) se spočítá jednou při načtení, za běhu se hýbe jen málo čísel. */
import * as T from '../vendor/three/three.js';

const { sin, hypot, PI, max, min, abs, exp, sqrt, floor, log } = Math;
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* ---------- adaptivní zjemnění sítě ----------
   Dělí se jen hrany, které jsou dlouhé nebo leží v ohybu; nové body se posunou na oblouk daný sousedními normálami, takže obrys není lomený. */
const LIST = ['position', 'normal', 'hair', 'coat', 'skinIndex', 'skinWeight', 'shade', 'uv'];
const seat = (sets) => { const w = new Map(); for (const [s, k] of sets) for (const [i, v] of s) w.set(i, (w.get(i) ?? 0) + v * k); const l = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4); let n = 0; for (const e of l) n += e[1]; for (const e of l) e[1] /= n || 1; return l; };
function open(g) {
  const A = g.attributes, out = [], n = A.position.count, get = (a, i, k) => [a.getX(i), a.getY(i), a.getZ(i), a.getW(i)].slice(0, k);
  for (let i = 0; i < n; i++) out.push({ p: get(A.position, i, 3), n: unit(get(A.normal, i, 3)), h: get(A.hair, i, 4), c: get(A.coat, i, 4), s: get(A.shade, i, 4), u: A.uv && [A.uv.getX(i), A.uv.getY(i)], b: get(A.skinIndex, i, 4).map((x, k) => [x, [A.skinWeight.getX(i), A.skinWeight.getY(i), A.skinWeight.getZ(i), A.skinWeight.getW(i)][k]]).filter((e) => e[1] > 0) });
  const F = ['flesh', 'grad1', 'grad2'].map((k) => A[k]); if (F[0]) out.forEach((e, i) => { e.f = F.map((a) => a.array.slice(i * 4, i * 4 + 4)); });
  return out;
}
function close(v, index, userData, uv) {
  const g = new T.BufferGeometry(), n = v.length, put = (name, Type, size, norm, k, f) => { const a = new Type(n * size); for (let i = 0; i < n; i++) { const e = f(v[i]); for (let j = 0; j < size; j++) a[i * size + j] = Math.round(clamp(e[j] ?? 0, k === 255 || k === 65535 || k === 1 ? 0 : -1, k === 1 ? 255 : 1) * k); } g.setAttribute(name, new T.BufferAttribute(a, size, norm)); };
  put('position', Int16Array, 4, true, 32767, (e) => e.p); put('normal', Int8Array, 4, true, 127, (e) => e.n); put('hair', Int8Array, 4, true, 127, (e) => e.h); put('coat', Uint8Array, 4, true, 255, (e) => e.c); put('shade', Uint8Array, 4, true, 255, (e) => e.s);
  put('skinIndex', Uint8Array, 4, false, 1, (e) => [0, 1, 2, 3].map((k) => e.b[k]?.[0] ?? 0)); put('skinWeight', Uint8Array, 4, true, 255, (e) => [0, 1, 2, 3].map((k) => e.b[k]?.[1] ?? 0)); if (uv) put('uv', Uint16Array, 2, true, 65535, (e) => e.u);
  g.setIndex(new T.BufferAttribute(n > 65535 ? Uint32Array.from(index) : Uint16Array.from(index), 1)); g.userData = userData; return g;
}
// Silueta srsti odvozená od vah kostry. Stejná úprava všech úrovní
// detailu drží prameny na povrchu při přechodu k blízkému modelu.
export function coatShape(g, name) {
  const { hair, position, normal, coat, skinWeight, skinIndex } = g.attributes;
  const bison = name === 'bison', bear = name.endsWith('bear');
  const ruff = bison ? .062 : bear ? .032 : name === 'wolf' ? .038 : name === 'elk' ? .029 : .016;
  const face = name === 'wolf' || name === 'coyote' ? .62 : 0;          // na hlavě mají krátkou srst, jinak zmizí uši a tvar tváře
  const at = Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i), position.getZ(i)]);
  for (let i = 0; i < position.count; i++) {
    const length = hair.getW(i);
    if (length <= 0 || coat.getW(i) > .08) continue;
    let neck = 0, shoulder = 0, head = 0;
    for (let j = 0; j < 4; j++) {
      const k = skinIndex.array[4*i+j], w = skinWeight.array[4*i+j] / 255;
      if (k === 3 || k === 4) neck += w;
      if (k === 2 || k === 10 || k === 15) shoulder += w;
      if (k >= 5 && k <= 7) head += w;
    }
    const collar = neck + shoulder * (bison ? 1 : bear ? .85 : .45);
    const bulge = collar * ruff * length * .35 / g.userData.s;
    at[i][0] += bulge * normal.getX(i); at[i][1] += bulge * normal.getY(i); at[i][2] += bulge * normal.getZ(i);
    hair.setW(i, min(1, length * (1 + .26 * collar) * (1 - face * head)));
  }
  // Poloha je uložená v rozsahu -1 až 1. Co by po přidání srsti přesáhlo (hrb bizona), by přeteklo na opačnou stranu těla, proto se měřítko zvětší.
  let far = 1; for (const p of at) far = max(far, abs(p[0]), abs(p[1]), abs(p[2])); g.userData = { ...g.userData, s: g.userData.s * far };
  at.forEach((p, i) => position.setXYZ(i, p[0] / far, p[1] / far, p[2] / far));
}

export function refine(g, size, name) {
  const v = open(g), ix = g.index.array, body = g.userData.body ?? ix.length, place = v.map((e) => e.p.map((x) => Math.round(x * 16000)).join()), spot = new Map(), at = place.map((k) => spot.get(k) ?? (spot.set(k, spot.size), spot.size - 1)), edges = new Map(), key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a);
  const each = (f) => { for (let i = 0; i < ix.length; i += 3) for (let k = 0; k < 3; k++) f(ix[i + k], ix[i + (k + 1) % 3]); };
  each((a, b) => { const k = key(at[a], at[b]), e = edges.get(k) ?? { l: hypot(...sub(v[a].p, v[b].p)), bend: 0, ways: new Set() }; // Jemnější obrys hlavy, uší, krku a přechodu lopatky.
    if (name && !e.detail) e.detail = v[a].b.some(([bone, w]) => w > .24 && bone >= 2 && bone <= 7);
    e.ways.add(key(a, b)); e.bend = max(e.bend, Math.acos(clamp(dot(v[a].n, v[b].n), -1, 1))); if (v[a].c[3] > .6 || v[b].c[3] > .6) e.eye = true; edges.set(k, e); });
  for (const e of edges.values()) { e.seam = e.ways.size > 1; e.cut = !e.eye && e.l * (1 + 1.6 * min(e.bend, 1.2)) > size * (e.detail ? .68 : 1); }
  const made = new Map(), mid = (a, b) => {
    const e = edges.get(key(at[a], at[b])); if (!e.cut) return -1; const k = key(a, b); if (made.has(k)) return made.get(k); const A = v[a], B = v[b], m = A.p.map((x, i) => (x + B.p[i]) / 2);
    if (!e.seam) { const da = dot(sub(m, A.p), A.n), db = dot(sub(m, B.p), B.n), f = .62 * smooth(1.5, .7, e.bend), q = [0, 1, 2].map((i) => -(da * A.n[i] + db * B.n[i]) / 2 * f), l = hypot(...q), cap = e.l * .16, s = l > cap ? cap / l : 1; for (let i = 0; i < 3; i++) m[i] += q[i] * s; }
    const half = (x, y) => x.map((t, i) => (t + y[i]) / 2), hair = unit([0, 1, 2].map((i) => A.h[i] + B.h[i] + 1e-6)), len = (hypot(...A.h.slice(0, 3)) + hypot(...B.h.slice(0, 3))) / 2;
    v.push({ p: m, n: unit(half(A.n, B.n)), h: [...hair.map((x) => x * len), (A.h[3] + B.h[3]) / 2], c: half(A.c, B.c), s: half(A.s, B.s), u: A.u && half(A.u, B.u), b: seat([[A.b, .5], [B.b, .5]]) }); made.set(k, v.length - 1); return v.length - 1;
  };
  const cut = (from, to) => { const out = []; for (let i = from; i < to; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2], p = mid(a, b), q = mid(b, c), r = mid(c, a), n = (p >= 0) + (q >= 0) + (r >= 0);
    if (!n) out.push(a, b, c); else if (n === 3) out.push(a, p, r, p, b, q, r, q, c, p, q, r);
    else if (n === 1) { if (p >= 0) out.push(a, p, c, p, b, c); else if (q >= 0) out.push(a, b, q, a, q, c); else out.push(a, b, r, b, c, r); }
    else if (p < 0) out.push(q, c, r, a, b, q, a, q, r); else if (q < 0) out.push(a, p, r, p, b, c, p, c, r); else out.push(p, b, q, a, p, q, a, q, c); } return out; };
  const skin = cut(0, body), rest = cut(body, ix.length); return close(v, [...skin, ...rest], { ...g.userData, body: skin.length }, g.attributes.uv);
}

/* ---------- svaly ----------
   Sval je napnutý mezi dvěma kostmi. Když se kloub ohne, úpon se přiblíží, sval se zkrátí a při stejném objemu ztloustne; opřená noha ho navíc napne. Břicho svalu je hmota na pružině: po dopadu kopyta se zachvěje, napjaté méně.
   Zápis: [kost začátku, bod, kost úponu, bod, kost, na které břicho leží, poloměr, kde je nejtlustší, čím se napíná]. Souřadnice jsou jako u kloubů (js/beasts.js). */
export const MUSCLES = 20, CELLS = 6;
const plus = (a, x, y, z) => [a[0] + x, a[1] + y, a[2] + z], part = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
export function anatomy(info, B) {
  const J = info.joints, list = [], tall = J[B.humL][1] + .08, k = tall / .55;
  for (const [s, m] of [['L', 1], ['R', -1]]) {
    const [scap, hum, rad, can, fem, tib, met] = ['scap', 'hum', 'rad', 'can', 'fem', 'tib', 'met'].map((n) => J[B[n + s]]), leg = s === 'L' ? 0 : 1;
    list.push(
      [B['scap' + s], plus(scap, m * .015, -.01 * k, -.055 * k), B['rad' + s], plus(rad, 0, .012 * k, -.022 * k), B['hum' + s], .052 * k, .42, leg],                 // trojhlavý sval pažní
      [B.chest, plus(J[B.neck1], m * .05 * k, .03 * k, .0), B['hum' + s], part(hum, rad, .62), B['scap' + s], .046 * k, .6, -1],                                             // ramenní sval
      [B['hum' + s], plus(rad, 0, .035 * k, .018 * k), B['can' + s], plus(can, 0, .015 * k, .004 * k), B['rad' + s], .026 * k, .26, leg],                                    // předloktí
      [B.pelvis, plus(fem, m * .0, .085 * k, -.005 * k), B['fem' + s], plus(part(fem, tib, .5), 0, 0, -.04 * k), B.pelvis, .058 * k, .5, leg + 2],                          // hýžďový sval
      [B.pelvis, plus(fem, 0, .02 * k, .065 * k), B['tib' + s], plus(tib, 0, .01 * k, .018 * k), B['fem' + s], .050 * k, .5, leg + 2],                                    // čtyřhlavý sval stehenní
      [B.pelvis, plus(fem, 0, .0, -.085 * k), B['tib' + s], plus(part(tib, met, .30), 0, 0, -.018 * k), B['fem' + s], .050 * k, .42, leg + 2],                            // zadní strana stehna
      [B['fem' + s], plus(tib, 0, .03 * k, -.030 * k), B['met' + s], plus(met, 0, .02 * k, -.012 * k), B['tib' + s], .030 * k, .32, leg + 2],                             // lýtko
      [B.chest, [hum[0] * .3, hum[1] - .015 * k, hum[2] + .015 * k], B['hum' + s], part(hum, rad, .55), B.chest, .040 * k, .5, leg],                                       // prsní sval
      [B.chest, plus(J[B.neck1], m * .045 * k, .02 * k, -.03 * k), B.head, plus(J[B.head], m * .012 * k, -.015 * k, -.03 * k), B.neck1, .048 * k, .38, -2]);                 // krk
  }
  const back = J[B.chest], hip = J[B.pelvis]; list.push([B.pelvis, plus(hip, 0, .10 * k, -.02 * k), B.chest, plus(back, 0, .13 * k, .02 * k), B.loin, .060 * k, .5, -1]);          // podél páteře
  const low = (info.belly ?? .28) + .05; list.push([B.pelvis, [0, low + .02, hip[2] + .10], B.chest, [0, low + .01, back[2] - .02], B.loin, .105 * k, .45, -3]);          // břicho: jen se pohupuje
  return list.map(([a, pa, b, pb, host, r, peak, by]) => ({ a, pa, b, pb, host, r, peak: log(.5) / log(peak), by, len: hypot(...sub(pa, pb)), side: pa[0] || pb[0], soft: by === -3, act: 0, x: null, d: [0, 0, 0] }));
}
const pull = (m, p) => { const ab = sub(m.pb, m.pa), t = clamp(dot(sub(p, m.pa), ab) / dot(ab, ab), 0, 1), q = m.pa.map((x, i) => x + ab[i] * t), d = max(0, hypot(...sub(p, q)) - m.r * .55) / m.r; return max(0, sin(PI * t ** m.peak)) ** .8 * exp(-d * d * .9) * (m.side ? smooth(-.012, .02, p[0] * Math.sign(m.side)) : 1); };
/* ke každému bodu těla dva svaly, které ho zvedají nejvíc, a sklon, který tím povrch dostane */
export function flesh(g, muscles) {
  const P = g.attributes.position, C = g.attributes.coat, n = P.count, { s, c } = g.userData, F = new Uint8Array(n * 4), G = [new Int8Array(n * 4), new Int8Array(n * 4)], e = .006, w = new Float32Array(muscles.length);
  for (let i = 0; i < n; i++) {
    const p = [P.getX(i) * s + c[0], P.getY(i) * s + c[1], P.getZ(i) * s + c[2]]; if (C.getW(i) > .08) continue; muscles.forEach((m, k) => { w[k] = pull(m, p); });
    for (let k = 0; k < 2; k++) { let b = 0; for (let j = 1; j < w.length; j++) if (w[j] > w[b]) b = j; if (w[b] < .03) break; const m = muscles[b], v = w[b]; F[i * 4 + k * 2] = b; F[i * 4 + k * 2 + 1] = Math.round(min(1, v * m.r / .12) * 255); for (let a = 0; a < 3; a++) { const q = [...p], r = [...p]; q[a] += e; r[a] -= e; G[k][i * 4 + a] = Math.round(clamp((pull(m, q) - pull(m, r)) / (2 * e) * m.r * .5, -1, 1) * 127); } w[b] = 0; }
  }
  g.setAttribute('flesh', new T.BufferAttribute(F, 4, true)); g.setAttribute('grad1', new T.BufferAttribute(G[0], 4, true)); g.setAttribute('grad2', new T.BufferAttribute(G[1], 4, true)); return g;
}
/* jeden krok: napětí naběhne rychle a povolí pomalu, hmota na pružině dohání kost */
const A = new T.Vector3(), Bv = new T.Vector3(), H = new T.Vector3(), O = new T.Vector3(), iq = new T.Quaternion();
export function flex(beast, cells, dt) {
  const { p, q, J, s, legs, gait = 0 } = beast, speed = min(1, beast.v / beast.kind.walk), n = Math.ceil(max(dt, .001) / .012), h = dt / n;
  const world = (bone, at, out) => out.set(at[0] - J[bone].x, at[1] - J[bone].y, at[2] - J[bone].z).multiplyScalar(s).applyQuaternion(q[bone]).add(p[bone]);
  beast.muscles.forEach((m, i) => {
    const E = cells[i >> 2], o = (i & 3) * 4; world(m.a, m.pa, A); world(m.b, m.pb, Bv); const len = A.distanceTo(Bv) / s, short = clamp(m.len / max(len, .02) - 1, -.35, .55);
    let want = max(0, short) * 1.6; if (m.by >= 0) { const l = legs[m.by]; if (l.t < 0) want += (.10 + .50 * speed + .55 * gait) * (1 - beast.lie.v); else want += .25 * sin(PI * l.t) * speed; } else if (m.by === -2) want += .30 * beast.graze.v * .5 + .25 * abs(beast.turn.v) * (beast.turn.v * m.side > 0 ? 1 : .3); else if (m.by === -1) want += .25 * gait;
    m.act += (clamp(want, 0, 1) - m.act) * (1 - exp(-dt * (want > m.act ? 16 : 7)));
    H.copy(A).lerp(Bv, .45); if (!m.x) m.x = H.clone(); const k = m.soft ? 210 : mix(520, 1500, m.act), c = 2 * sqrt(k) * (m.soft ? .16 : mix(.20, .55, m.act)); if (m.x.distanceTo(H) > s * .5) { m.x.copy(H); m.d = [0, 0, 0]; }
    if (dt > 0) { m.last ??= H.clone(); const vx = (H.x - m.last.x) / dt, vy = (H.y - m.last.y) / dt, vz = (H.z - m.last.z) / dt; for (let j = 1; j <= n; j++) { const f = j / n; O.copy(m.last).lerp(H, f); m.d[0] += (k * (O.x - m.x.x) + c * (vx - m.d[0])) * h; m.d[1] += (k * (O.y - m.x.y) + c * (vy - m.d[1])) * h; m.d[2] += (k * (O.z - m.x.z) + c * (vz - m.d[2])) * h; m.x.x += m.d[0] * h; m.x.y += m.d[1] * h; m.x.z += m.d[2] * h; } m.last.copy(H); }
    O.copy(m.x).sub(H); const l = O.length(), cap = s * m.r * (m.soft ? .34 : .30); if (l > cap) { O.multiplyScalar(cap / l); m.x.copy(H).add(O); } O.applyQuaternion(iq.copy(q[m.host]).invert()).divideScalar(s);
    // stejný objem: kratší sval je tlustší
    E[o] = O.x; E[o + 1] = O.y; E[o + 2] = O.z; E[o + 3] = m.soft ? 0 : clamp(sqrt(max(.4, 1 + short)) - 1 + .07 + .30 * m.act, -.10, .42);
  });
}

/* ---------- jednotlivé prameny srsti ----------
   Každý pramen je úzký ohnutý proužek zasazený do kůže. Roste podle mapy směru srsti, konec se stáčí k nejbližšímu vodicímu chlupu, takže vznikají chomáče. */
export function strands(g, count, info) {
  const v = open(g), ix = g.index.array, body = g.userData.body ?? ix.length, sum = [], tri = [], s = g.userData.s; let all = 0, area = 0;
  for (let i = 0; i < body; i += 3) { const [a, b, c] = [v[ix[i]], v[ix[i + 1]], v[ix[i + 2]]]; if (max(a.c[3], b.c[3], c.c[3]) > .08) continue; const l = (a.h[3] + b.h[3] + c.h[3]) / 3; if (l < .03) continue; const f = hypot(...cross(sub(b.p, a.p), sub(c.p, a.p))) / 2; area += f; all += f * (.55 + 1.1 * l); sum.push(all); tri.push([a, b, c]); }
  if (!tri.length) return null; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const root = () => { const r = rnd() * all; let a = 0, b = sum.length - 1; while (a < b) { const m = (a + b) >> 1; if (sum[m] < r) a = m + 1; else b = m; } const t = tri[a]; let x = rnd(), y = rnd(); if (x + y > 1) { x = 1 - x; y = 1 - y; } const w = [1 - x - y, x, y], sumOf = (k, n) => Array.from({ length: n }, (_, i) => t[0][k][i] * w[0] + t[1][k][i] * w[1] + t[2][k][i] * w[2]); return { p: sumOf('p', 3), n: unit(sumOf('n', 3)), h: sumOf('h', 4), c: sumOf('c', 4), s: sumOf('s', 4), b: seat(t.map((e, i) => [e.b, w[i]])), f: t[w.indexOf(max(...w))].f }; };
  const guides = Array.from({ length: Math.ceil(count / 11) }, root), cell = sqrt(area / guides.length) * 1.5, grid = new Map(), id = (p) => p.map((x) => floor(x / cell)).join(); for (const e of guides) { e.k = rnd(); const k = id(e.p); grid.get(k)?.push(e) ?? grid.set(k, [e]); }
  const N = count, arr = { position: new Int16Array(N * 4), normal: new Int8Array(N * 4), hair: new Int8Array(N * 4), coat: new Uint8Array(N * 4), skinIndex: new Uint8Array(N * 4), skinWeight: new Uint8Array(N * 4), clump: new Int8Array(N * 4), flesh: new Uint8Array(N * 4), grad1: new Int8Array(N * 4), grad2: new Int8Array(N * 4) }, reach = cell * 1.6;
  for (let i = 0; i < N; i++) {
    const e = root(), c = e.p.map((x) => floor(x / cell)); let best = null, d = reach; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const q of grid.get([c[0] + x, c[1] + y, c[2] + z].join()) ?? []) { const l = hypot(...sub(q.p, e.p)); if (l < d && dot(q.n, e.n) > .5) { d = l; best = q; } }
    const o = i * 4, to = best ? sub(best.p, e.p).map((x) => x / reach * (.45 + .55 * best.k)) : [0, 0, 0], bend = best ? [0, 1, 2].map((k) => mix(e.h[k], best.h[k], .5)) : e.h, set = (a, l, k) => l.forEach((x, j) => { a[o + j] = Math.round(clamp(x, -1, 1) * k); });
    set(arr.position, e.p, 32767); set(arr.normal, e.n, 127); set(arr.hair, [...bend.slice(0, 3), e.h[3]], 127); set(arr.coat, [...e.c.slice(0, 3), e.s[0]], 255); e.b.forEach(([k, w], j) => { arr.skinIndex[o + j] = k; arr.skinWeight[o + j] = Math.round(w * 255); }); set(arr.clump, [...to, rnd() * 2 - 1], 127); if (e.f) { arr.flesh.set(e.f[0], o); arr.grad1.set(e.f[1], o); arr.grad2.set(e.f[2], o); }
  }
  const h = new T.InstancedBufferGeometry(), K = 4, strip = [], index = []; for (let j = 0; j <= K; j++) { strip.push(j / K, -1, j / K, 1); if (j < K) index.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); }
  h.setAttribute('strip', new T.Float32BufferAttribute(strip, 2)); h.setIndex(index); for (const k in arr) h.setAttribute(k, new T.InstancedBufferAttribute(arr[k], 4, k !== 'skinIndex')); h.instanceCount = N; h.userData = { ...g.userData, reach, count: N }; return h;
}
/* svaly se v kartě čtou z matic hned za kostrou: sloupec = posun břicha svalu a o kolik ztloustl */
export const SWELL = (n) => ({
  pars: `attribute vec4 flesh,grad1,grad2;\n#define NL_FLESH(i) getBoneMatrix(float(${n}+(i)/4))[(i)%4]\n`,
  turn: 'int nl1=int(flesh.x*255.+.5),nl2=int(flesh.z*255.+.5);vec4 nlA=NL_FLESH(nl1),nlB=NL_FLESH(nl2);{vec3 g=(grad1.xyz*nlA.w+grad2.xyz*nlB.w)*4.2;g-=objectNormal*dot(g,objectNormal);objectNormal=normalize(objectNormal-g);}',
  move: 'transformed+=(normal*.12*(flesh.y*nlA.w+flesh.w*nlB.w)+nlA.xyz*min(1.,flesh.y*2.4)+nlB.xyz*min(1.,flesh.w*2.4))/nlD[1].x;',
});
/* n = pořadí datové kosti zvířete */
export const STRAND = (n) => ({
  turn: SWELL(n + 1).turn,
  vertex: SWELL(n + 1).pars + 'uniform float thin;attribute vec2 strip;attribute vec4 hair,coat,clump;varying vec3 vT,vK,vTint;varying vec4 vS;',
  begin: `mat4 nlD=getBoneMatrix(${n}.);vec4 nlE=getBoneMatrix(${n + CELLS}.)[0];float t=strip.x,r1=clump.w*.5+.5,r2=fract(clump.w*37.7),fl=hair.w*nlD[1].z*(.80+.75*r1)*mix(.62,1.18,nlE.w),up=t*(.92-.42*t)*mix(.62,1.,nlE.w);
    vec3 h0=hair.xyz,tug=clump.xyz*nlE.x;transformed+=normal*(up*fl)+h0*(t*(.22+.78*t))*fl+tug*smoothstep(.08,1.,t)*min(1.,fl/nlE.x*1.1);
    vec3 tan_=normalize(normal*(.92-.84*t)*fl+h0*(.22+1.56*t)*fl+tug*min(1.,fl/nlE.x)*1.1+vec3(1e-6));vK=pow(coat.rgb,vec3(2.2));vTint=nlD[0].xyz;vS=vec4(t,r2,coat.a,nlE.w);${SWELL(n + 1).move}`,
  wind: `{vec3 tw=normalize(mat3(skinMatrix)*tan_),to=cameraPosition-nlW.xyz;float ds=length(to),len=fl*nlD[1].x*nlE.y;nlW.xyz+=(nlE.z*vec3(sin(clock*2.3+nlW.x*1.7+r2*3.),-.35,cos(clock*1.9+nlW.z*1.3+r1*4.))-vec3(0.,.10,0.))*len*t*t;
    vec3 sd=normalize(cross(tw,to)+vec3(1e-6));float hw=max(.0011*nlE.y,thin*ds*1.15);nlW.xyz+=sd*strip.y*hw*(1.-t*.62);vT=mat3(viewMatrix)*tw;}`,
  pars: 'varying vec3 vT,vK,vTint;varying vec4 vS;',
  color: `{vec3 g=vec3(dot(vK,vec3(.3,.6,.1)));float t=clamp(vS.x,0.,1.);vec3 k=mix(g,vK,.86);k=mix(k,mix(g,k,mix(1.2,.82,t)),1.);diffuseColor.rgb=k*mix(mix(.72,.50,vS.w),mix(1.10,1.22,vS.w),pow(t,.7))*mix(mix(.86,1.12,vS.y),mix(.72,1.30,vS.y),vS.w)*vTint*mix(1.,vS.z,.92);diffuseColor.a=smoothstep(1.02,.55,t)*.95+.05;}`,
  end: `{
    #if NUM_DIR_LIGHTS>0
    vec3 t_=normalize(vT),v_=normalize(vViewPosition),l_=directionalLights[0].direction,h_=normalize(l_+v_);float a=dot(t_,h_),b=dot(normalize(t_+normal*.12),h_),lit_=smoothstep(-.15,.5,dot(normal,l_));
    outgoingLight+=lit_*directLight.color*(diffuseColor.rgb*(pow(max(1.-a*a,0.),34.)*.16+pow(max(1.-b*b,0.),7.)*.05)+NL_SHEEN*(pow(max(1.-a*a,0.),30.)*1.25+pow(max(1.-b*b,0.),7.)*.30))*(.5+vS.y);          // dva odlesky vlasu: povrch a vnitřek
    #endif
    float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.);outgoingLight*=1.+.42*pow(1.-nv,3.)-.08;}`,
});
