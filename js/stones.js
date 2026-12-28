/* Kameny s podrobností podle velikosti na obrazovce: z jednoho skenu vzniknou čtyři stupně, od hrubého obrysu po síť s prasklinami a zrnem.
   Kamera stojí na místě, takže každý kámen ví, kolik obrazových bodů zabere; při otočení nebo přiblížení se jen přerozdělí do stupňů a co je mimo záběr, se nekreslí.
   Stíny vrhají všechny, i ty za zády. */
import * as T from '../vendor/three/three.js';

const { hypot, min, max, floor, abs, atan2, PI } = Math;
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), f = (v) => v * v * (3 - 2 * v), u = f(x - i), v = f(y - j), w = f(z - k); let s = 0; for (let a = 0; a < 8; a++) s += hash(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2)) * ((a & 1 ? u : 1 - u) * ((a >> 1) & 1 ? v : 1 - v) * (a >> 2 ? w : 1 - w)); return s; };
const crack = (p, f) => 1 - abs(2 * noise(p[0] * f, p[1] * f, p[2] * f) - 1);
const read = (g) => { const P = g.attributes.position, U = g.attributes.uv, N = g.attributes.normal, v = []; for (let i = 0; i < P.count; i++) v.push({ p: [P.getX(i), P.getY(i), P.getZ(i)], n: [N.getX(i), N.getY(i), N.getZ(i)], u: [U.getX(i), U.getY(i)] }); return { v, ix: Array.from(g.index.array) }; };
const spot = (p) => p.map((x) => Math.round(x * 20000)).join();
/* hladké normály i přes šev textury */
function smooth({ v, ix }) { const sum = new Map(), key = v.map((e) => spot(e.p)); for (const k of key) sum.set(k, [0, 0, 0]); for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], A = v[a].p, B = v[b].p, C = v[c].p, x = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], y = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; for (const q of [a, b, c]) { const s = sum.get(key[q]); s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; } } v.forEach((e, i) => { const s = sum.get(key[i]), l = hypot(...s) || 1; e.n = s.map((t) => t / l); }); }
const make = ({ v, ix }) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v.flatMap((e) => e.p), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(v.flatMap((e) => e.n), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(v.flatMap((e) => e.u), 2)); g.setIndex(ix); return g; };
/* jemnější stupeň: každá hrana se rozdělí, body se posunou na oblouk a do prasklin */
function finer(m, amount, f) {
  const { v, ix } = m, out = [], made = new Map(), w = v.map((e) => ({ ...e, p: [...e.p] })), mid = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (made.has(k)) return made.get(k); const A = v[a], B = v[b], p = A.p.map((x, i) => (x + B.p[i]) / 2), d = (e) => (p[0] - e.p[0]) * e.n[0] + (p[1] - e.p[1]) * e.n[1] + (p[2] - e.p[2]) * e.n[2], da = d(A), db = d(B); for (let i = 0; i < 3; i++) p[i] -= (da * A.n[i] + db * B.n[i]) * .30; const n = A.n.map((x, i) => x + B.n[i]), l = hypot(...n) || 1; w.push({ p, n: n.map((x) => x / l), u: [(A.u[0] + B.u[0]) / 2, (A.u[1] + B.u[1]) / 2] }); made.set(k, w.length - 1); return w.length - 1; };
  for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], p = mid(a, b), q = mid(b, c), r = mid(c, a); out.push(a, p, r, p, b, q, r, q, c, p, q, r); }
  for (const e of w) { const h = (noise(e.p[0] * f, e.p[1] * f, e.p[2] * f) - .5) * 1.1 - max(0, crack(e.p, f * .55) - .86) * 5 * .9, q = spot(e.p); e.q = q; e.p = e.p.map((x, i) => x + e.n[i] * h * amount); }
  const same = new Map(); for (const e of w) { const s = same.get(e.q); if (s) e.p = s; else same.set(e.q, e.p); } const r = { v: w, ix: out }; smooth(r); return r;          // body na švu textury zůstanou spolu
}
/* hrubší stupeň: blízké body splynou do jednoho */
function coarser({ v, ix }, cell) {
  const at = new Map(), map = v.map((e) => { const k = [...e.p.map((x) => floor(x / cell)), ...e.u.map((x) => floor(x * 5))].join(), s = at.get(k) ?? { p: [0, 0, 0], u: [0, 0], n: [0, 0, 0], c: 0, i: at.size }; at.set(k, s); for (let i = 0; i < 3; i++) { s.p[i] += e.p[i]; s.n[i] += e.n[i]; } s.u[0] += e.u[0]; s.u[1] += e.u[1]; s.c++; s.g = e.p.map((x) => floor(x / cell)).join(); return s; });
  const box = new Map(); for (const s of at.values()) { const b = box.get(s.g) ?? { p: [0, 0, 0], c: 0 }; box.set(s.g, b); for (let i = 0; i < 3; i++) b.p[i] += s.p[i]; b.c += s.c; }
  const w = [...at.values()].map((s) => { const b = box.get(s.g), l = hypot(...s.n) || 1; return { p: b.p.map((x) => x / b.c), n: s.n.map((x) => x / l), u: s.u.map((x) => x / s.c) }; }), out = []; for (let i = 0; i < ix.length; i += 3) { const a = map[ix[i]], b = map[ix[i + 1]], c = map[ix[i + 2]]; if (a.g !== b.g && b.g !== c.g && a.g !== c.g) out.push(a.i, b.i, c.i); } return { v: w, ix: out };
}

/* list[k] = matice kamenů tvaru k; vrací select(yaw, půl šířky záběru, bodů na metr v jednom metru) */
export function pile({ scene, material, shapes, list, lite }) {
  const items = [], casters = [], STEP = lite ? [420, 150, 30] : [300, 95, 22];
  shapes.forEach((g, k) => {
    if (!list[k].length) return; const base = read(g), a = finer(base, .030, 5.5), levels = [lite ? a : finer(a, .011, 15), a, null, coarser(base, .42)].map((m, i) => (i === 2 ? g : make(m))), n = list[k].length; g.computeBoundingSphere(); const size = g.boundingSphere.radius * 2;
    const L = levels.map((q) => { const o = new T.InstancedMesh(q, material, n); o.receiveShadow = true; o.castShadow = false; o.frustumCulled = false; o.layers.enable(3); o.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(o); return o; });
    const rocks = list[k].map((M) => { const e = M.elements, s = hypot(e[0], e[1], e[2]); return { M, r: hypot(e[12], e[14]), a: atan2(e[12], -e[14]), s: max(s, hypot(e[8], e[9], e[10])) * size }; });
    const c = new T.InstancedMesh(levels[3], material, n); list[k].forEach((M, i) => c.setMatrixAt(i, M)); c.castShadow = true; c.frustumCulled = false; c.count = 0; c.onBeforeShadow = () => { c.count = n; }; c.onAfterShadow = () => { c.count = 0; }; scene.add(c); casters.push(c); items.push({ L, rocks, k });
  });
  let last = '';
  return { count: () => items.map((e) => e.L.map((o) => o.count)), select(yaw, half, dots) {
    const key = [yaw.toFixed(2), half.toFixed(2), dots.toFixed(0)].join(); if (key === last) return; last = key;
    for (const { L, rocks } of items) { const n = [0, 0, 0, 0]; for (const q of rocks) { let d = q.a - yaw; d -= 2 * PI * Math.round(d / (2 * PI)); if (abs(d) > half + .03 + q.s / max(q.r, q.s) && q.r > q.s) continue; const px = q.s * dots / max(q.r, .5), i = px > STEP[0] ? 0 : px > STEP[1] ? 1 : px > STEP[2] ? 2 : 3; L[i].setMatrixAt(n[i]++, q.M); } L.forEach((o, i) => { o.count = n[i]; o.visible = n[i] > 0; o.instanceMatrix.needsUpdate = true; }); }
  } };
}
