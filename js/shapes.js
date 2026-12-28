/* Malé mapky v panelu: tvar domoviny, srovnání rozlohy, trasa příběhu a mapa objevů. Vše z map aplikace, nic není kreslené od ruky. */
import { D, esc, nName, getJson } from 'nl/core';
import { PIGMENT } from 'nl/art';

const RAD = Math.PI / 180;
/* Lambertovo plochojevné zobrazení se středem c, výsledek v kilometrech: stejná plocha na obrázku je stejná plocha ve skutečnosti. */
function laea([lo, la]) {
  const s0 = Math.sin(la * RAD), c0 = Math.cos(la * RAD);
  return ([x, y]) => { const d = (x - lo) * RAD, s = Math.sin(y * RAD), c = Math.cos(y * RAD), k = 6371 * Math.sqrt(2 / Math.max(1e-6, 1 + s0 * s + c0 * c * Math.cos(d))); return [k * c * Math.sin(d), -k * (c0 * s - s0 * c * Math.cos(d))]; };
}
const BASE = {}; let STATES = [], wait = null;
const undelta = (rs) => rs.map((f) => { const o = []; let x = 0, y = 0; for (let i = 0; i < f.length; i += 2) o.push([(x += f[i]) / 100, (y += f[i + 1]) / 100]); return o; });
export const loadShapes = () => (wait ||= Promise.all([getJson('data/base/outline.json'), getJson('data/base/states.json')]).then(([o, st]) => {
  for (const k in o) BASE[k] = undelta(o[k]);
  STATES = st.map(([id, cs, en, area, rs]) => ({ id, name: [cs, en], area, rings: undelta(rs) }));
}).catch(() => { wait = null; }));
/* stát USA, který má k dané rozloze nejblíž (poměrem, ne rozdílem, aby to sedělo u malých i obřích domovin) */
export const nearState = (area) => STATES.reduce((a, b) => (!a || Math.abs(Math.log(b.area / area)) < Math.abs(Math.log(a.area / area)) ? b : a), null);
const boxOf = (rs) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const r of rs) for (const [x, y] of r) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };
/* čára z bodů: body bližší než eps se vynechají, aby seznam 72 národů zůstal lehký */
function line(r, f, eps, close = true) { let o = '', px = 1e9, py = 1e9; r.forEach((p, i) => { const [x, y] = f(p); if (i && i < r.length - 1 && Math.hypot(x - px, y - py) < eps) return; o += (o ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); px = x; py = y; }); return o + (close ? 'Z' : ''); }
const rings = (n) => n.main.flatMap((i) => n.terr[i].rings.map((r) => r[0]));
const mid = (rs) => { const b = boxOf(rs); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
const memo = new Map();

/* tvar domoviny vyplní rámeček w × h */
export function homeland(n, w = 54, h = 44) {
  const k = n.id + w; if (memo.has(k)) return memo.get(k);
  const rs = rings(n), pr = laea(mid(rs)), q = rs.map((r) => r.map(pr)), b = boxOf(q), s = Math.min((w - 4) / (b[2] - b[0]), (h - 4) / (b[3] - b[1])), ox = (w - (b[0] + b[2]) * s) / 2, oy = (h - (b[1] + b[3]) * s) / 2;
  const v = `<svg class="hl-s" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${q.map((r) => line(r, ([x, y]) => [x * s + ox, y * s + oy], 0.7)).join('')}"/></svg>`;
  memo.set(k, v); return v;
}
/* domovina a stát USA s nejbližší rozlohou, správné tvary ve stejném měřítku */
export function scalePair(n, st, w = 300, h = 150) {
  const base = st?.rings; if (!base) return '';
  const a = rings(n), A = a.map((r) => r.map(laea(mid(a)))), B = base.map((r) => r.map(laea(mid(base)))), p = boxOf(A), q = boxOf(B), gap = 0.07, aw = p[2] - p[0], bw = q[2] - q[0], s = Math.min(w * (1 - gap) / (aw + bw), h / Math.max(p[3] - p[1], q[3] - q[1])), x0 = (w - (aw + bw) * s - w * gap) / 2;
  const put = (rs, b, x) => rs.map((r) => line(r, ([u, v]) => [(u - b[0]) * s + x, h - 1 - (b[3] - v) * s], 0.8)).join('');
  return `<svg class="pair" viewBox="0 -1 ${w} ${h + 2}" aria-hidden="true"><path class="a" d="${put(A, p, x0)}"/><path class="b" d="${put(B, q, x0 + aw * s + w * gap)}"/></svg>`;
}
/* dvě domoviny ve stejném měřítku, pro porovnání */
export function twoLands(m, n, w = 150, h = 110) {
  const R = [m, n].map((x) => { const r = rings(x); return r.map((q) => q.map(laea(mid(r)))); }), B = R.map(boxOf), s = Math.min(...B.map((b) => Math.min((w - 4) / (b[2] - b[0]), (h - 4) / (b[3] - b[1]))));
  return R.map((r, i) => { const b = B[i], ox = 2 - b[0] * s, oy = h - 2 - b[3] * s; return `<svg class="tl c${i}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${r.map((q) => line(q, ([x, y]) => [x * s + ox, y * s + oy], 0.8)).join('')}"/></svg>`; });
}
/* trasa příběhu: čára po skutečných bodech, zastávky, cíl plným bodem */
export function routeMark(s, w = 120, h = 76) {
  const st = s.steps.map((x) => x.p), pts = s.route && s.route.length > 1 ? s.route : st, pr = laea(mid([pts.concat(st)])), P = pts.map(pr), Q = st.map(pr), b = boxOf([P, Q]), m = 9, k = Math.min((w - 2 * m) / Math.max(60, b[2] - b[0]), (h - 2 * m) / Math.max(60, b[3] - b[1])), f = ([x, y]) => [(x - (b[0] + b[2]) / 2) * k + w / 2, (y - (b[1] + b[3]) / 2) * k + h / 2], c = Q.map(f), e = c[c.length - 1];
  return `<svg class="rt" viewBox="0 0 ${w} ${h}" aria-hidden="true">${s.route ? `<path pathLength="1" d="${line(P, f, 1, false)}"/>` : ''}${c.slice(0, -1).map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6"/>`).join('')}<circle class="end" cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="4.6"/></svg>`;
}
/* mapa objevů: domoviny otevřených národů svítí barvou své krajiny */
const frames = new Map(), once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
function frame(W) {
  if (frames.has(W)) return frames.get(W);
  const lands = BASE.na.filter((r) => !r.every(([x, y]) => x < -150 && y < 30));                  // Havaj leží daleko mimo a jen by mapu odsunula
  const pr = laea([-99, 44]), b = boxOf(lands.map((r) => r.map(pr))), m = W * .035, s = (W - 2 * m) / (b[2] - b[0]), H = Math.round((b[3] - b[1]) * s + m), f = (p) => { const [x, y] = pr(p); return [(x - b[0]) * s + m, (y - b[1]) * s + m / 2]; }, v = { H, f, land: lands.map((r) => line(r, f, 0.8)).join('') };
  frames.set(W, v); return v;
}
const inFrame = (n, W, eps) => once(['d', n.id, W, eps].join(), () => rings(n).map((r) => line(r, frame(W).f, eps)).join(''));
export function discovery(open, o = {}) {
  if (!BASE.na) return '';
  const W = o.w || 400, { H, land } = frame(W), set = new Set(open);
  const ns = D.nations.filter((n) => n.era !== 'ancient' || set.has(n.id)).sort((x, y) => y.terr[y.main[0]].area - x.terr[x.main[0]].area);
  return `<svg class="disc" viewBox="0 0 ${W} ${H}"${o.quiet ? ' aria-hidden="true"' : ''}><path class="land" d="${land}"/>${ns.map((n) => { const on = set.has(n.id); return `<path class="${on ? 'on' : ''}"${on ? ` style="--c:${PIGMENT[n.region].c}"` : ''}${o.quiet ? '' : ` data-go="nation" data-arg="${n.id}"`} d="${inFrame(n, W, on ? 0.8 : 1.4)}">${o.quiet ? '' : `<title>${esc(nName(n))}</title>`}</path>`; }).join('')}</svg>`;
}

/* tvary se připraví předem po kouskách, když aplikace nemá nic na práci */
export function warm(more = []) {
  const jobs = [() => BASE.na && frame(400), ...D.nations.map((n) => () => { homeland(n); if (BASE.na) { inFrame(n, 400, 1.4); inFrame(n, 400, 0.8); } }), ...more];
  const step = () => { const t = performance.now(); while (jobs.length && performance.now() - t < 5) jobs.shift()(); if (jobs.length) setTimeout(step, 40); };
  setTimeout(step, 1500);
}
