/* Obydlí a věci v osadách ve skutečném měřítku. Každý dům se skládá z dílů: kůly, pásy kůry, prkna, došky, kameny.
   Rozměry a tvary podle zdrojů uvedených u scén; obřadní stavby a rodové znaky se nekreslí. */
const { sin, cos, PI, max, min, abs, sqrt, floor, ceil, sign, exp } = Math, TAU = 2 * PI;
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const pow = (v, e) => sign(v) * abs(v) ** e;
/* plynulý šum 0–1 */
const WHITE = [1.86, 2.72, 3.75];          // čím vynásobit barvu hlíny, aby z ní byl vápenný nátěr
const dice = (x, y) => { const v = sin(x * 127.1 + y * 311.7) * 43758.5453; return v - floor(v); }, grain2 = (x, y) => { const i = floor(x), j = floor(y), a = smooth(0, 1, x - i), b = smooth(0, 1, y - j); return mix(mix(dice(i, j), dice(i + 1, j), a), mix(dice(i, j + 1), dice(i + 1, j + 1), a), b); };

/* převod 0–1 na parametr křivky tak, aby díly byly stejně dlouhé */
function evenly(fn, a, b, n = 400) { const T = [], S = [0], Q = Math.round((b - a) / (PI / 2)); let q; for (let i = 0; i <= n; i++) { const g = i / n * Q, e = min(Q - 1, floor(g)), r = g - e, t = a + (e + (r < .5 ? .5 * (2 * r) ** 4 : 1 - .5 * (2 - 2 * r) ** 4)) * PI / 2, p = fn(t); T.push(t); if (i) S.push(S[i - 1] + Math.hypot(p[0] - q[0], p[1] - q[1])); q = p; } return (u) => { const w = floor(u), s = (u - w) * S[n]; let l = 0, h = n; while (h - l > 1) { const m = (l + h) >> 1; S[m] <= s ? l = m : h = m; } return mix(T[l], T[h], (s - S[l]) / max(1e-6, S[h] - S[l])) + w * (b - a); }; }

export function homes({ V, R, rand, height, tipi, lite }) {
  const bags = {}, smoke = [], mark = [], turf = [], sod = [];                          // mark = půdorysy: kudy nesmí tráva a kde je ušlapáno
  const bag = (k) => bags[k] ??= { p: [], n: [], u: [], c: [], i: [] };
  const grey = (t) => Array.isArray(t) ? t : [t, t, t];
  /* plocha daná funkcí fn(u,v) → bod; m = metrů textury na jednotku */
  const radial = (p, size, a, b) => { const dx = p.x - at[0], dz = p.z - at[1], r = Math.hypot(dx, dz) || 1e-6, s = (r + max(0, at[2] - p.y) * .55) / r; return [dx * s / size + a, dz * s / size + b]; };
  let at = [0, 0, 0];                                      // střed a vrchol právě stavěné kupole
  function sheet(k, nu, nv, fn, { uv = null, tone = 1, size = 1.6, wrap = false, flip = false, plan = false } = {}) {
    if (plan) { const q = fn(.25, 1), w = fn(.75, 1); at = [(q.x + w.x) / 2, (q.z + w.z) / 2, q.y]; }
    const b = bag(k), o = b.p.length / 3, P = [], W = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv));
    let su = 0; const U = new Array(W * (nv + 1)); const off = rand() * 3, of2 = rand() * 3;
    for (let j = 0; j <= nv; j++) { su = 0; for (let i = 0; i <= nu; i++) { const e = j * W + i; if (i) su += P[e].distanceTo(P[e - 1]); const sv = j ? U[e - W][1] + P[e].distanceTo(P[e - W]) : 0; U[e] = [su, sv]; } }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const e = j * W + i, p = P[e], l = P[j * W + (i ? i - 1 : wrap ? nu - 1 : 0)], r = P[j * W + (i < nu ? i + 1 : wrap ? 1 : nu)], d = P[max(0, j - 1) * W + i], t = P[min(nv, j + 1) * W + i];
      const n = r.clone().sub(l).cross(t.clone().sub(d)); if (flip) n.negate(); if (n.lengthSq() < 1e-12) n.set(0, 1, 0); n.normalize();
      b.p.push(p.x, p.y, p.z); b.n.push(n.x, n.y, n.z); const q = uv ? uv(i / nu, j / nv) : plan ? radial(p, size, off, of2) : [U[e][0] / size + off, U[e][1] / size + of2]; b.u.push(q[0], q[1]); b.c.push(...grey(typeof tone === 'function' ? tone(i / nu, j / nv, p) : tone));
      if (i < nu && j < nv) { const a = o + e; flip ? b.i.push(a, a + W, a + 1, a + 1, a + W, a + W + 1) : b.i.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    }
  }
  /* závěs vchodu: těžká kůže visí z horního kůlu a je odhrnutá ke straně; nahoře je napnutá, dolů se skládá do nepravidelných záhybů. Rohož je tužší a skoro rovná. */
  const ONE = [[.512, .612, .195, .352], [.634, .748, .205, .368], [.383, .490, .195, .345], [.637, .785, .410, .590]];          // výřezy obrázku kůže mezi švy: závěs je z jednoho kusu
  function drape(k, at, w, h, shift) {
    const mat = k === 'mat', a = R(0, 6), n = R(2.4, 3.6), c = mat ? [.82, .7, .5] : [.92, .73, .54].map((v) => v * R(.85, 1.1)), pull = sign(shift) || 1, soft = mat ? .30 : 1, one = ONE[floor(R(0, 1) * 3.999)];
    const fold = (u, d) => { const q = u * n + .35 * sin(u * 3.1 + a) + .10 * d; return (.62 * (.5 + .5 * sin(q * TAU + a)) ** 1.5 + .38 * (.5 + .5 * sin(q * 2.3 * TAU + a * 2 + d)) ** 2) * soft; };
    sheet(mat ? 'mat' : 'hide', 30, 16, (u, v) => {
      const d = 1 - v, g = mat ? 1 : 1 - .30 * smooth(0, .55, d) + .10 * smooth(.55, 1, d), hem = mat ? 0 : .035 * sin(u * 5 + a) + .022 * sin(u * 13 + a * 2) + .03 * abs(u - .5);
      return at((u - .5) * w * g + pull * w * (1 - g) * .5 + shift, max(.012, h - d * h * (.965 + hem)), .045 + .10 * smooth(0, .8, d) * fold(u, d) + .035 * d * d);
    }, mat ? { size: 1.5, tone: (u, v) => c.map((q) => q * (.86 + .16 * v)) } : { uv: (u, v) => [mix(one[0], one[1], u), mix(one[2], one[3], v)], tone: (u, v) => { const s = (.80 + .26 * fold(u, 1 - v)) * (.90 + .10 * v); return c.map((q) => q * s); } });
  }
  /* trubka po dané čáře: kůl, trám, prut */
  function rod(k, pts, r0, r1, tone = 1, side = 7, size = .9) {
    const n = pts.length - 1, len = pts.map((p, i) => i ? p.distanceTo(pts[i - 1]) : 0), L = []; len.reduce((s, v, i) => L[i] = s + v, 0);
    let X = null; const b = bag(k), o = b.p.length / 3, u0 = rand();
    for (let i = 0; i <= n; i++) {
      const d = pts[min(n, i + 1)].clone().sub(pts[max(0, i - 1)]).normalize(); X ??= (abs(d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0)).cross(d).normalize(); X.addScaledVector(d, -X.dot(d)).normalize(); const Y = d.clone().cross(X), r = mix(r0, r1, L[i] / L[n]);
      for (let j = 0; j <= side; j++) { const a = j / side * TAU, c = cos(a), s = sin(a), nx = X.x * c + Y.x * s, ny = X.y * c + Y.y * s, nz = X.z * c + Y.z * s; b.p.push(pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r); b.n.push(nx, ny, nz); b.u.push(u0 + j / side * max(.2, r * 6), L[i] / size); b.c.push(...grey(tone)); if (i < n && j < side) { const e = o + i * (side + 1) + j; b.i.push(e, e + 1, e + side + 1, e + 1, e + side + 2, e + side + 1); } }
    }
    for (const [i, q] of [[0, -1], [n, 1]]) { const c = b.p.length / 3, d = pts[i].clone().sub(pts[i ? i - 1 : 1]).normalize(); b.p.push(pts[i].x, pts[i].y, pts[i].z); b.n.push(d.x, d.y, d.z); b.u.push(u0, 0); b.c.push(...grey(tone).map((v) => v * 1.25)); for (let j = 0; j < side; j++) { const e = o + i * (side + 1) + j; q > 0 ? b.i.push(e, e + 1, c) : b.i.push(e + 1, e, c); } }
  }
  const WOOD = [1.0, .84, .64], pole = (a, b, r0 = .05, r1 = .035, t = 1, side = 7) => { const w = V(R(-1, 1), 0, R(-1, 1)).multiplyScalar(a.distanceTo(b) * .006); rod('bark', [0, .25, .5, .75, 1].map((q) => a.clone().lerp(b, q).addScaledVector(w, sin(q * PI) + .5 * sin(q * 9))), r0, r1, WOOD.map((v) => v * t), side); };
  /* kvádr (prkno, trám, kámen) s mírně nerovnými hranami */
  function brick(k, c, X, Y, Z, a, h, d, tone = 1, size = 1.2, turn = false) {
    const b = bag(k), C = [], j = min(a, h, d) * .06; for (const z of [-1, 1]) for (const y of [-1, 1]) for (const x of [-1, 1]) C.push(c.clone().addScaledVector(X, x * a / 2 + R(-j, j)).addScaledVector(Y, y * h / 2 + R(-j, j)).addScaledVector(Z, z * d / 2 + R(-j, j)));
    const o1 = rand() * 4, o2 = rand() * 4, wood = k === 'planks', f1 = wood && o1 * 8 % 1 < .5 ? -1 : 1, f2 = (wood && o2 * 8 % 1 < .5 ? -1 : 1) * (wood ? .52 + .5 * (o1 * 21 % 1) : 1), foot = wood && !turn && h > 1.1 && Y.y > .9 ? .60 : 1,          // každé prkno má jinou kresbu a u země je vlhkem tmavší
      F = [[4, 5, 6, 7, Z, 1, a, h], [1, 0, 3, 2, Z, -1, a, h], [5, 1, 7, 3, X, 1, d, h], [0, 4, 2, 6, X, -1, d, h], [6, 7, 2, 3, Y, 1, a, d], [0, 1, 4, 5, Y, -1, a, d]];
    for (const [p, q, r, s, N, g, w, v] of F) { const o = b.p.length / 3; [p, q, r, s].forEach((e, i) => { b.p.push(C[e].x, C[e].y, C[e].z); b.n.push(N.x * g, N.y * g, N.z * g); const m = [(i % 2) * w / size * (turn ? f2 : f1) + o1, (i >> 1) * v / size * (turn ? f1 : f2) + o2], sh = e & 2 ? 1 : foot; b.u.push(...(turn ? [m[1], m[0]] : m)); b.c.push(...grey(tone).map((q) => q * sh)); }); b.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  }
  /* jeden ložný kámen: plochý, s oblými rohy a vlastní barvou; kresba skály přes něj běží bez švů */
  function slabStone(c, X, Y, Z, a, h, d, T) {
    const e = R(.24, .55), p1 = R(0, 9), p2 = R(0, 9), g = R(.62, 1.12), hue = R(-1, 1), tone = [g * T[0] * (1 + .05 * hue), g * T[1] * .98, g * T[2] * (1.12 - .10 * hue)], O = [R(0, 3), R(0, 3)], p3 = R(0, 9), K = [[.05, -.5], [.95, -.47], [1, -.33], [1, .28], [.94, .46], [.05, .5]];
    sheet('cliff', lite ? 8 : 12, 5, (u, v) => { const t = -u * TAU, [r, y] = K[Math.round(v * 5)], b = r * (1 + .07 * sin(t * 2 + p1) + .06 * sin(t * 3 + p2) + .035 * sin(t * 5 + p3 + y * 3)); return c.clone().addScaledVector(X, pow(cos(t), e) * b * a / 2).addScaledVector(Z, pow(sin(t), e) * b * d / 2).addScaledVector(Y, h * (y + (.07 * sin(t + p2) + .06 * sin(t * 2 + p3)) * r)); },
      { wrap: true, tone, uv: (u, v) => { const t = -u * TAU, [r, y] = K[Math.round(v * 5)], z = pow(sin(t), e) * r * d / 2, x = pow(cos(t), e) * r * a / 2; return [O[0] + (x + z * .7) / 1.5, O[1] + (y * h + z * .7) / 1.5]; } });
  }
  /* sníh, mech nebo hlína nahrnuté ke stěně: nerovný val, který u dveří končí; at(h) = poloměr stěny ve výšce h */
  function bank(k, f, r, at, dw, ph, tall = 1) {
    sheet(k, lite ? 110 : 190, 12, (u, v) => { const t = u * TAU, d = abs((u + .5) % 1 - .5) * TAU * r, g = smooth(dw * .5 + .02, dw * .5 + .75, d), q = min(u, 1 - u) * 16, h = g * tall * (.40 + .52 * grain2(q + ph, 3 + (u > .5 ? 9 : 0))), w = .12 + g * (.62 + .55 * grain2(q * .8 + ph + 7, 5)), a = mix(r + w, at(h) - .10, v ** .9), p = f.at(sin(t) * a, 0, cos(t) * a);
      p.y = height(p.x, p.z) - .05 - .12 * (1 - g) + (h + .05) * smooth(0, 1, v) ** .8 + .05 * g * (grain2(p.x * 3.1, p.z * 3.1) - .5) * sin(v * PI); return p; }, { wrap: true, size: 2, plan: true });
  }
  /* sloupek z kamenů naskládaných na sebe: podstavec domu nebo sýpky */
  function pier(f, x, z, h, T = [1.05, 1.05, 1.0]) {
    let y = -.18; while (y < h - .03) { const t = min(R(.11, .19), h - y + .02), two = rand() < .45, c = f.at(x, 0, z), g = height(c.x, c.z) - f.O.y;
      for (let i = 0; i < (two ? 2 : 1); i++) { const a = R(-.35, .35), X = f.S.clone().applyAxisAngle(f.U, a), Z = X.clone().cross(f.U), l = two ? R(.24, .30) : R(.46, .58); slabStone(f.at(x + (two ? (i - .5) * .27 : R(-.03, .03)), max(y, g - .12) + t / 2, z + R(-.03, .03)), X, f.U.clone(), Z, l, t * 1.08, R(.42, .54), T); }
      y += t; }
  }
  /* štípané šindele: úzké, různě tmavé, s nerovným spodním okrajem */
  const SHAKES = { lap: 1.32, side: .96, lift: .04, base: .02, tones: [.55, 1.2], jitter: .15, seg: 1, grain: [.42, .17] };
  /* obklad plochy S(u,v) jednotlivými díly: kůra, rohože, šindele, sněhové kvádry */
  function clad(k, S, nu, nv, { lap = 1.18, lift = .05, base = .015, tones = [.8, 1.15], size = 1.6, jitter = .06, hue = null, skip = null, shift = .5, seg = 3, turn = false, grain = null, side = lap, foot = false } = {}) {          // foot = spodní řada stojí na zemi, takže nesmí začínat výš a ukázat tmavý podklad
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const u0 = (i + (j % 2) * shift + R(-jitter, jitter)) / nu, at_ = (j + R(-jitter, jitter)) / nv, v0 = foot && !j ? 0 : at_; if (skip?.((u0 + .5 / nu) % 1, v0 + .5 / nv)) continue;
      const w = side * R(.94, 1.06) / nu, h = lap * R(.96, 1.1) / nv, sk = R(-jitter, jitter) / nu, t = R(...tones), T = hue ? hue(t, j / nv) : t, l0 = lift * R(.7, 1.3), curl = R(-.4, 1) * lift * .5;
      sheet(k, seg, seg, (a, b) => { const u = u0 + a * w + sk * b, v = min(1, v0 + b * h), p = S(u, v), e = .002, X = S(u + e, v).sub(S(u - e, v)), Y = S(u, min(1, v + e)).sub(S(u, max(0, v - e))), N = X.cross(Y); if (N.lengthSq() < 1e-14) N.set(0, 1, 0); N.normalize(); return p.addScaledVector(N, base + l0 * (1 - b) + curl * abs(a - .5) * 2 * (1 - b)); }, { tone: T, size, uv: turn || grain ? ((a, b) => { const o = i * .37 + j * .61; return grain ? [o + a * grain[1], o + b * h * nv * grain[0]] : [o + b * h * nv * .8, o + a * .8]; }) : null });
    }
  }
  /* došky a chrastí: trsy stébel kladené v řadách po ploše dolů (průhlednost z alfa masky); kde se plocha sbíhá do špičky, jsou užší, jinak by trčely do stran */
  function shag(S, rows, per, len, { tone = [.95, .85, .66], out = .09, from = 0, to = 1, vary = .15, skip = null, wide = 1.5, lie = 1 } = {}) {
    const b = bag('straw'); if (lite) per = ceil(per * .72);
    for (let j = 0; j <= rows; j++) for (let i = 0; i < per; i++) {
      const v = mix(from, to, clamp((j + R(-.3, .3)) / max(1, rows), 0, 1)), u = (i + R(0, 1)) / per; if (skip?.(u, v)) continue;
      const e = .004, m = min(v, .95), p = S(u, v), X = S(u + e, m).sub(S(u - e, m)), Y = S(u, min(1, v + e)).sub(S(u, max(0, v - e))), span = X.length() / (2 * e); let room = 9; if (v > .4) { const c = S(u, m), g = .0065 / max(1e-4, S(u + .005, .05).distanceTo(S(u - .005, .05))); room = .07 + 1.75 * min(S(u + g, m).distanceTo(c), S(u - g, m).distanceTo(c)); } if (span < 1e-4) X.set(1, 0, 0); X.normalize(); Y.normalize(); const N = X.clone().cross(Y).normalize(), up = out * R(.4, 1.5), lean = R(-.16, .16);
      const l = len * R(.8, 1.25), w = min(l * wide * R(.8, 1.2), room), q = floor(rand() * 2), o = b.p.length / 3, k = R(1 - vary, 1 + vary), edge = [];
      // každý okraj snopku leží na střeše zvlášť, takže se snopek ohne podle ní; rovný by na bocích trčel jako taška
      const half = min(.12, w * .5 / max(span, .05)), deep = p.distanceTo(S(u - half, v).add(S(u + half, v)).multiplyScalar(.5)), slim = min(1, sqrt(.03 / max(.03, deep))), rise = .02 + min(.03, deep) * .85;          // na rohu střechy je snopek užší a leží výš, aby jeho střed nezapadl pod ni
      for (let s = 0; s <= 1; s++) {
        const us = u + (s * 2 - 1) * half * slim, Xs = S(us + e, m).sub(S(us - e, m)), Ys = S(us, min(1, v + e)).sub(S(us, max(0, v - e))), bent = Xs.length() / (2 * e) > max(.05, span * .3) && Ys.lengthSq() > 1e-12;
        if (bent) { Xs.normalize(); Ys.normalize(); } else { Xs.copy(X); Ys.copy(Y); } const Ns = Xs.clone().cross(Ys).normalize(), D = Ys.clone().multiplyScalar(-lie).addScaledVector(Ns, up).addScaledVector(Xs, lean).normalize();
        edge.push([(bent ? S(us, v) : p.clone().addScaledVector(X, (s - .5) * w)).addScaledVector(Ns, bent ? rise : .02).addScaledVector(D, -l * .12), D, Ns]);
      }
      for (let a = 0; a <= 1; a++) for (let s = 0; s <= 1; s++) { const [r0, D, n] = edge[s], z = r0.clone().addScaledVector(D, a * l); b.p.push(z.x, z.y, z.z); b.n.push(n.x, n.y, n.z); b.u.push(mix(.05, .95, s), mix(1 - (q * 560 + 478) / 2048, 1 - (q * 560 + 60) / 2048, a)); const g = k * mix(.97, 1.04, a); b.c.push(tone[0] * g, tone[1] * g, tone[2] * g); }
      b.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  /* kajak: kůže napnutá na podélných prutech (proto hranatý trup), špičatá příď a záď, kulatý otvor s dřevěnou obroučkou, řemínky na palubě a dvoulisté pádlo. Leží na podstavcích: v zimě na sněhových kvádrech, jinak na kmíncích. */
  function kayak(x, z, t, k = 1) {
    const f0 = frame(x, z, t), L = 5.6 * k, W = .31 * k, snow = !!bags.snow, S = [-.46, .44].map((q) => f0.ground(0, q * L / 2)), up = snow ? .27 : .20, y = (q) => mix(S[0].y, S[1].y, (q + .46) / .90) + up - f0.O.y, f = { at: (a, h, q) => f0.at(a, h * k + y(q), q * L / 2) };
    for (const p of S) if (snow) brick('snow', p.clone().add(V(0, up / 2 - .05, 0)), f0.S, f0.U, f0.F, .80, up + .10, .38, [.97, .98, 1], 2.4); else rod('bark', step(6).map((q) => p.clone().addScaledVector(f0.S, (q - .5) * .9).add(V(0, up / 2, 0))), up * .52, up * .46, [.85, .76, .66], 10, 1.2);
    const wide = (q) => W * max(.02, 1 - abs(q) ** 2.1), deck = (q) => .245 + .17 * max(0, q) ** 2.6 + .11 * max(0, -q) ** 3, keel = (q) => (deck(q) - .02) * smooth(.52, 1.04, abs(q)) ** 1.25 / smooth(.52, 1.04, 1) ** 1.25, tone = [1.0, .80, .60], C = [[-1, 1], [-.80, .26], [-.34, .03], [0, 0], [.34, .03], [.80, .26], [1, 1]];
    const hull = (u, q) => { const e = u * 6, i = min(5, floor(e)), r = e - i, w = wide(q), a = keel(q), b = deck(q); return f.at(mix(C[i][0], C[i + 1][0], r) * w, mix(a, b, mix(C[i][1], C[i + 1][1], r)) - .012 * sin(r * PI) * w / W, q); }, ridge = (q) => .035 + .03 * smooth(-.1, .35, q) * (1 - max(0, q) ** 3);
    const top = (u, q) => f.at(u * wide(q), deck(q) + ridge(q) * (1 - abs(u)) - .008 * sin(abs(u) * PI), q), dye = (u, v) => { const g = .80 + .22 * sin(v * 23 + 1.4 * sin(u * 5)) ** 2 - .34 * exp(-((((v * 5) % 1 - .5) / .035) ** 2)); return tone.map((c) => c * g); };          // švy mezi kůžemi
    for (let i = 0; i < 6; i++) sheet('skin', 3, 44, (u, v) => hull((i + u) / 6, v * 2 - 1), { tone: dye, size: 1.4, flip: true });
    for (const s of [-1, 1]) sheet('skin', 5, 44, (u, v) => top(s > 0 ? 1 - u : -u, v * 2 - 1), { tone: (u, v) => dye(u, v).map((c) => c * 1.08), size: 1.4, flip: true });
    for (const s of [-1, 1]) rod('bark', step(26).map((v) => top(s, v * 2 - 1).add(V(0, .004, 0))), .012 * k, .012 * k, .7, 6);
    const qc = -.07, ring = (h, g) => step(22).map((v) => { const a = v * TAU, q = qc + sin(a) * .30 * g * 2 / L; return f.at(cos(a) * .235 * g, deck(q) + ridge(q) * (1 - abs(cos(a) * .235 * g) / wide(q)) + h, q); });
    sheet('dark', 10, 6, (u, v) => { const a = (v - .5) * PI, q = qc + sin(a) * .29 * 2 / L; return f.at((.5 - u) * 2 * cos(a) * .225, deck(q) + .052, q); }, { tone: [.03, .02, .012], flip: true }); for (const h of [.012, .035, .058]) rod('bark', ring(h, 1 + h * .5), .017 * k, .017 * k, [1.0, .80, .58], 6);
    for (const q of [.16, .30, .46, .62, -.34, -.52]) rod('bark', step(8).map((v) => top(v * 2 - 1, q).add(V(0, .006, 0))), .006, .006, .45, 4);
    const P = (b) => f.at(mix(-.13, .11, b / 2.2 + .5), .335, .22 + b * 2 / L), A = P(-1.05), B = P(1.05), D = B.clone().sub(A).normalize(), N = V(0, 1, 0).addScaledVector(D, -D.y).normalize(), X = D.clone().cross(N); rod('bark', step(6).map((v) => A.clone().lerp(B, v)), .015, .015, [1.1, .9, .66], 7);
    for (const p of [A, B]) brick('planks', p, X, N, D, .085, .016, .56, [1.0, .80, .58], .8, true);
    mark.push([x, z, W * 1.5, L * .5, t]);
  }
  const dark = (fn, warm = 0) => sheet('dark', 4, 4, fn, { tone: (u, v) => { const g = warm * .42 * (1 - v) ** 2.2 * (1 - 1.5 * abs(u - .5)); return [.014 + .55 * g, .011 + .19 * g, .009 + .045 * g]; } });
  /* místní osy domu: s = do strany, y = nahoru, f = směrem ke vchodu */
  function frame(x, z, face, y = null) {
    const F = V(sin(face), 0, cos(face)), S = V(cos(face), 0, -sin(face)), O = V(x, y ?? height(x, z), z), at = (s, h, f) => V(O.x + S.x * s + F.x * f, O.y + h, O.z + S.z * s + F.z * f);
    return { F, S, O, at, U: V(0, 1, 0), ground: (s, f) => { const p = at(s, 0, f); p.y = height(p.x, p.z); return p; } };
  }
  const step = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);

  /* ---------- stavby ---------- */
  const build = {
    tipi: (x, z, r, face, warm, o = {}) => tipi(x, z, r, face, warm, o),
    /* klenba z ohnutých prutů: vigvam (krátká) i dlouhý dům (dlouhá); s = šířka */
    vault(x, z, w, face, warm, { L = w, H = w * .62, p = 2.3, skin = 'slab', lashed = true, doors = 1, tri = false, shagLen = 0, tone = null } = {}) {
      const f = frame(x, z, face), door = min(.95, w * .24), dh = min(1.55, H * .72);
      const turn = evenly((q) => [pow(sin(q), 2 / p) * L / 2, max(0, cos(q)) ** (2 / p) * w / 2], -PI / 2, PI / 2);
      const S = (u, v, out = 0) => { const a = u * PI, q = turn(clamp(v, 0, .99999)), t = pow(sin(q), 2 / p), k = max(.001, cos(q)) ** (2 / p); const c = cos(a), s = sin(a), hs = tri ? 1 - abs(1 - 2 * u) : pow(s, .78), ws = tri ? 1 - 2 * u : pow(c, .82); return f.at(ws * (w / 2 * k + out), hs * (H * k ** .7 + out) - .05 - .35 * (1 - smooth(0, .07, hs)), t * (L / 2 + out)); };          // spodní okraj je zapuštěný do země, takže dům nevisí ani na svahu
      const run = L + w * .75;
      const ns = max(4, Math.round(run / 1.15)), nr = tri ? 6 : max(5, Math.round((w * .5 + H) * 1.6 / 1.15)), T = skin;
      sheet(T, 22, max(10, ns * 3), (u, v) => S(1 - u, v, -.03), { tone: (u) => min(u, 1 - u) < .03 ? .8 : .42, size: 1.5 });
      if (skin === 'thatch' || shagLen) for (const q of [0, 1]) { const at = (u, v) => q ? S(v * .5, 1 - u) : S(1 - v * .5, u), l = shagLen || .8;
        const hall = (p, up) => { const g = p.sub(f.O), a = abs(g.dot(f.S)), b = g.dot(f.F); return g.y < dh + up && a < door * .5 + .16 && (b > L / 2 - 1.5 || doors > 1 && b < 1.5 - L / 2); };          // nad vchodem jen krátké došky, do otvoru žádné
        shag(at, 8, ceil(run * 5), l, { tone: tone || undefined, skip: (u, v) => hall(at(u, v), l * .9) }); shag(at, 14, ceil(run * 9), .34, { tone: tone || undefined, wide: .8, skip: (u, v) => !hall(at(u, v), l * 1.1) || hall(at(u, v), .22) }); }
      else {
        const hue = skin === 'birch' ? (t) => [1.02 * t, .93 * t, .80 * t] : skin === 'mat' ? (t) => [1.0 * t, .92 * t, .72 * t] : (t) => [1.75 * t, 1.42 * t, 1.16 * t];
        // pásy se kladou od země k hřebeni, horní překrývá dolní
        for (const side of [0, 1]) clad(T, (u, v) => side ? S(v * .51, 1 - u) : S(1 - v * .51, u), ns, ceil(nr / 2), { lap: 1.2, lift: skin === 'mat' ? .02 : .055, size: skin === 'mat' ? 1 : 1.3, hue, jitter: .09, tones: [.7, 1.12], turn: skin !== 'mat', foot: true });
      }
      const ribs = max(3, Math.round(L / 1.25));
      const gate = (p) => { const q = p.clone().sub(f.O), a = q.dot(f.S), b = q.dot(f.F); return q.y < dh + .1 && abs(a) < door * .62 && (b > L / 2 - 1.3 || doors > 1 && b < 1.3 - L / 2); };
      const lash = (pts, a, tone) => { let run_ = []; for (const p of [...pts, null]) { if (p && !gate(p)) { run_.push(p); continue; } if (run_.length > 1) rod('bark', run_, a, a, tone, 5); run_ = []; } };          // pruty končí u rámu dveří, nevedou přes vchod
      if (lashed) { for (let i = 0; i <= ribs; i++) { const e = w * .36 / run, v = mix(e, 1 - e, i / ribs) + R(-.006, .006); lash(step(i && i < ribs ? 16 : 40).map((u) => S(u, v, .085)), .024, .8); } for (const u of [.14, .3, .5, .7, .86]) lash(step(max(8, ns * 5)).map((v) => S(u, .02 + .96 * v, .1)), .02, .75); }
      if (tri) for (let i = 0; i <= ribs * 2; i++) { const t = -.94 + 1.88 * i / (ribs * 2), k = .5; for (const q of [-1, 1]) pole(f.at(q * w * .5, -.05, t * L / 2), f.at(-q * w * .07, H + k * R(.6, 1.3), t * L / 2 + R(-.1, .1)), .04, .025, R(.7, 1)); }
      for (let e = 0; e < doors; e++) { const g = e ? -1 : 1, D = L / 2 + .06, slope = (h) => D - L / 2 * (1 - max(0, 1 - min(1, h / H) ** (p / .7)) ** (1 / p)) + .05;
        dark((u, v) => f.at((u - .5) * 2 * door * .5, v * dh, g * slope(v * dh)), warm); for (const s of [-1, 1]) pole(f.at(s * door * .56, -.1, g * (slope(0) + .04)), f.at(s * door * .56, dh + .08, g * (slope(dh) + .04)), .04, .035, .8); pole(f.at(-door * .7, dh + .04, g * (slope(dh) + .06)), f.at(door * .7, dh + .04, g * (slope(dh) + .06)), .035, .035, .8);
        drape(skin === 'thatch' ? 'mat' : 'skin', (x, y, o) => f.at(x, y, g * (slope(y) + .15 + o)), door * 1.05, dh, R(.15, .75) * door); }
      const holes = max(1, Math.round(L / 6)); for (let i = 0; i < holes; i++) { const v = (i + .5) / holes, c = S(.5, v, .07); sheet('dark', 6, 1, (u, q) => c.clone().add(V(cos(u * TAU) * .34 * q, .03, sin(u * TAU) * .34 * q)), { tone: .01, flip: true }); if (warm > .3) smoke.push([c.add(V(0, .1, 0)), .55]); }
      mark.push([x, z, w * .62, L * .56, face]);
    },
    /* kuželový stan nebo chýše: tyče a na nich pásy kůry či kůže, zvenku přitížené dalšími tyčemi */
    cone(x, z, r, face, warm, { H = r * 1.45, skin = 'birch', banks = 0, outer = 9, tops = .7 } = {}) {
      if (skin === 'skin') return tipi(x, z, r, face, warm, { flaps: false, hides: 2, tall: H, tops, hue: [.97, .87, .74] });
      const f = frame(x, z, face), ph = rand() * 9, S = (u, v) => { const t = u * TAU, a = mix(r, .16, v) * (1 + .02 * sin(t * 4 + ph) - .025 * (1 - v) * abs(cos(t * 6))); return f.at(sin(t) * a, v * H - .04 - .3 * (1 - smooth(0, .03, v)), cos(t) * a); }, dw = min(.95, r * .4), dh = min(1.45, H * .42), hole = (u, v) => v * H < dh && min(u, 1 - u) * TAU * r * (1 - v) < dw * .52;
      const logs = skin === 'trunks', hue = skin === 'birch' ? (t) => [1.02 * t, .91 * t, .77 * t] : (t) => [1.5 * t, 1.12 * t, .88 * t]; sheet(logs ? 'slab' : skin, 40, 10, (u, v) => S(u, v * .97), { tone: hue(logs ? .16 : .5), wrap: true, size: 1.4 });
      /* kmínky opřené o sebe: třetina dosáhne až nahoru a vyčnívá, kratší leží přes mezery mezi nimi */
      if (logs) { const N = Math.round(r * TAU / (lite ? .17 : .135)); for (let i = 0; i < N; i++) {
        const t = (i + R(-.35, .35)) / N * TAU, long = i % 3 === 0, front = abs(((t / TAU + .5) % 1 + 1) % 1 - .5) * TAU * r < dw * .60, rb = r + (long ? 0 : R(.05, .13)), tw = R(-.5, .5), g = f.at(sin(t) * rb, 0, cos(t) * rb), a = V(g.x, height(g.x, g.z) - .1, g.z), b = f.at(sin(t + tw) * .13, H * R(.95, 1.03), cos(t + tw) * .13); if (front && !long) continue;
        const e = a.clone().lerp(b, long ? 1 + R(.05, .22) : R(.62, .97)), k0 = R(.038, .072), old = R(.62, 1.12), grey_ = R(0, 1), c = [mix(1.02, .98, grey_) * old, mix(.76, .92, grey_) * old, mix(.54, .82, grey_) * old]; if (front) a.lerp(b, (dh + .04) / H);
        const w = V(R(-1, 1), 0, R(-1, 1)).multiplyScalar(.035); rod('bark', [0, .2, .4, .6, .8, 1].map((q) => a.clone().lerp(e, q).addScaledVector(w, sin(q * PI) + .5 * sin(q * 8 + i))), k0, k0 * R(.5, .7), c, lite ? 6 : 9);
      } }
      const rows = skin === 'slab' ? 2 : max(3, Math.round(H / .85));
      if (!logs) for (let j = 0; j < rows; j++) { const v0 = j / rows * .96, n = max(3, Math.round(r * (1 - v0) * TAU / (skin === 'slab' ? .42 : 1.15))); clad(skin, (u, v) => S(u, v0 + v * 1.12 / rows), n, 1, { lap: 1.16, lift: .05, hue, tones: [.72, 1.12], size: 1.3, turn: true, shift: j * .37, seg: 4, foot: !j, skip: j ? null : (u) => hole(u, .05) }); }
      if (!logs) for (let i = 0; i < 15; i++) { const a = (i + .5) / 15 * TAU, b = f.at(sin(a) * .14, H * .96, cos(a) * .14), g = f.at(sin(a) * r * .97, -.1, cos(a) * r * .97), d = b.clone().sub(g).normalize(); pole(b.clone().addScaledVector(d, -.3), b.clone().addScaledVector(d, tops * R(.5, 1.3)), .035, .02, R(.7, 1)); }
      for (let i = 0; i < outer; i++) { const u = (i + .5) / outer; pole(S(u, 0).add(f.at(sin(u * TAU) * .12, 0, cos(u * TAU) * .12).sub(f.O)), S(u, .93).add(f.at(sin(u * TAU) * .1, .3, cos(u * TAU) * .1).sub(f.O)), .03, .018, R(.6, .9)); }
      if (banks) bank(banks, f, r, (h) => mix(r, .16, h / H), dw, ph, 1.05);
      const k = (h) => mix(r, .16, h / H) + .09; dark((u, v) => f.at((u - .5) * dw, v * dh, k(v * dh)), warm); for (const s of [-1, 1]) pole(f.at(s * dw * .54, -.1, k(0) + .03), f.at(s * dw * .5, dh, k(dh) + .04), .035, .03, .8); drape('skin', (x, y, o) => f.at(x, y, k(y) + .02 + o), dw * 1.02, dh, dw * R(.3, .6));
      if (warm > .3) smoke.push([f.at(0, H, 0), .6]); mark.push([x, z, r * 1.04, r * 1.04, 0]);
    },
    /* plochá hliněná mohyla se schody z klád */
    mound(x, z, w, face, warm, { L = w * 1.2, H = 4, cover = 'green' } = {}) {
      const f = frame(x, z, face), O = (t, k) => [pow(cos(t), .28) * (L / 2 + k), pow(sin(t), .28) * (w / 2 + k)], S = (u, v) => { const [a, b] = O(-u * TAU, H * 1.15 * (1 - v)); return f.at(a, v * H - .15 + .06 * sin(u * 40 + v * 9), b); };
sheet(cover, 120, 12, S, { wrap: true, size: 2.4, plan: true, tone: [.62, .66, .42] }); turf.push({ x, z, y: f.at(0, 0, 0).y, face, L, w, H });          // stébla na stráni vysází js/camp.js
      sheet('soil', 16, 16, (u, v) => { const p = (q) => clamp((q - .5) * 2, -1, 1); return f.at(p(u) * L * .51, H - .12, -p(v) * w * .51); }, { size: 2.6 });
      const n = ceil(H / .24); for (let i = 0; i < n; i++) { const v = (i + .5) / n; rod('bark', [f.at(-1.3, v * H - .05, w / 2 + H * 1.15 * (1 - v) + .05), f.at(1.3, v * H - .05, w / 2 + H * 1.15 * (1 - v) + .05)], .13, .12, [.85, .74, .6], 7, 1.2); }
      mark.push([x, z, L / 2 + H * 1.2, w / 2 + H * 1.2, face]);
    },
    /* dům z došků kupovitého tvaru; prof: 'bee' vysoký úl, 'half' polokoule, 'low' nízký */
    dome(x, z, r, face, warm, { prof = 'half', H = null, rows = null, len = .75, tone = [.95, .85, .66], sticks = 0, bands = 0, skin = 'thatch', top = 0, earth = 0, bald = false, banks = 0, cover = 'soil' } = {}) {
      const f = frame(x, z, face); H ??= r * (prof === 'bee' ? 1.75 : prof === 'low' ? .8 : 1.02);
      const P = (v) => prof === 'bee' ? [r * (1 - v ** 1.9) ** .82 * (1 - .1 * v) + .05, H * v ** .93] : [r * cos(v * PI / 2) ** .82 + .02, H * sin(v * PI / 2) ** (prof === 'low' ? .9 : 1)], ph = rand() * 9;
      const S = (u, v) => { const [a, h] = P(clamp(v, 0, 1)), t = u * TAU, k = 1 + .025 * sin(t * 3 + ph) + .015 * sin(t * 7 + v * 9); return f.at(sin(t) * a * k, h - .05 - .3 * (1 - smooth(0, .03, v)), cos(t) * a * k); }, dw = min(.9, r * .34), dh = min(1.5, H * .5), gap = (u, v, side, over) => P(v)[1] < dh + over && min(u, 1 - u) * TAU * r < dw * .5 + side, hole = (u, v) => gap(u, v, .05, .05);
      if (skin === 'skin') sheet('hide', 120, 28, (u, v) => { const p = S(u, v), q = f.at(0, 0, 0), t = u * sticks; q.y = p.y; return p.add(p.clone().sub(q).normalize().multiplyScalar(-.05 * abs(sin(t * PI)) ** .8 * (1 - v) * smooth(0, .12, v))); }, { wrap: true, uv: (u, v) => [u * 2, .04 + v * .86], tone: [.94, .85, .72] });          // sešité kůže se mezi pruty trochu prohýbají
      else sheet(skin, 48, 20, S, { size: 1.5, wrap: true, tone: (u, v) => skin === 'thatch' ? tone.map((c) => c * .78) : .8 });
      if (!bald) shag(S, rows ?? ceil(H * 4), ceil(r * TAU * 4.6), len, { tone, skip: (u, v) => gap(u, v, len * .62, len * .9) });
      if (!bald) shag(S, (rows ?? ceil(H * 4)) * 2, ceil(r * TAU * 9), .36, { tone, wide: .8, skip: (u, v) => gap(u, v, .15, .36) || !gap(u, v, len * .8, len * 1.1) });          // kolem dveří krátké došky, aby nevisely do otvoru
      if (earth) sheet(cover, 48, 6, (u, v) => { const p = S(u, v * earth), q = f.at(0, 0, 0); return p.add(p.clone().sub(q).setY(0).normalize().multiplyScalar(.12 + .05 * sin(u * 40))); }, { wrap: true, size: 2, plan: true });
      if (banks) bank(banks, f, r, (h) => { let v = 0; while (P(v)[1] < h && v < 1) v += .02; return P(v)[0]; }, dw, ph);
      for (let i = 0; i < bands; i++) { const v = (i + .8) / (bands + .4), cut = P(v)[1] < dh + .06 ? dw * .56 / (TAU * r) : 0; rod('bark', step(40).map((t) => { const p = S(mix(cut, 1 - cut, t), v), q = f.at(0, 0, 0); q.y = p.y; return p.add(p.clone().sub(q).normalize().multiplyScalar(.13)); }), .018, .018, .8, 5); }
      for (let i = 0; i < sticks; i++) { const u = (i + R(-.3, .3)) / sticks; if (hole(u, .1)) continue; const pts = step(10).map((v) => S(u, v * .97)); rod('bark', pts.map((p, j) => { const q = f.at(0, 0, 0); q.y = p.y; return p.add(p.clone().sub(q).normalize().multiplyScalar(.12 + R(0, .02))); }), .022, .014, R(.6, .95), 5); if (rand() < .8) { const a = S(u, .92), b = S(u + .5, .93); pole(a.clone().lerp(b, .3).add(V(0, .05, 0)), b.clone().lerp(a, .45).add(V(R(-.2, .2), R(.25, .6), R(-.2, .2))), .02, .01, .8, 5); } }
      if (top) for (let i = 0; i < 5; i++) pole(f.at(R(-.08, .08), H - .2, R(-.08, .08)), f.at(R(-.3, .3), H + top * R(.6, 1.1), R(-.3, .3)), .03, .015, .9);
      const df = (h) => { let v = 0; while (P(v)[1] < h && v < 1) v += .01; return P(v)[0] * (1 + .025 * sin(ph) + .015 * sin(v * 9)) + (earth ? .23 : .12); };
      dark((u, v) => f.at((u - .5) * dw, v * dh, df(v * dh)), warm); for (const s of [-1, 1]) pole(f.at(s * dw * .54, -.1, df(0) + .05), f.at(s * dw * .54, dh + .05, df(dh) + .06), .04, .03, .8); pole(f.at(-dw * .66, dh, df(dh) + .07), f.at(dw * .66, dh, df(dh) + .07), .035, .03, .8);
      if (warm > .3) smoke.push([f.at(0, H, 0), .5]); mark.push([x, z, r * 1.08, r * 1.08, 0]);
    },
    /* hliněný dům: kopulovitý násep na trámech, chodba ke vchodu; cover = zem, drny nebo sníh */
    earth(x, z, r, face, warm, { H = r * .56, cover = 'soil', grassy = 0, entry = 'hall', hatch = false, wall = .3, whale = false } = {}) {
      const f = frame(x, z, face), ph = rand() * 9, S = (u, v) => { const t = u * TAU, q = 1 - v, k = 1 + .03 * sin(t * 3 + ph) + .02 * sin(t * 8 + v * 5), h = H * (1 - q ** 2.3) ** 1.32 * .94 + H * .06 * smooth(0, 1, v) + .05 * sin(t * 5 + v * 11) * q, w = r * q * k * (1 + .15 * q ** 3); return f.at(sin(t) * w, h - .10 - .8 * (1 - smooth(0, .03, v)), cos(t) * w); };
      if (cover === 'skin') { sheet('hide', 96, 26, (u, v) => S(u, mix(.10, 1, v)).add(V(0, .05, 0)), { wrap: true, uv: (u, v) => [u * 2, .05 + v * .80], tone: [.94, .85, .72] }); cover = 'soil'; sheet(cover, 64, 6, (u, v) => S(u, v * .24).add(V(0, .10 * sin(v * PI), 0)), { size: 2.3, wrap: true, plan: true, tone: .85 }); }
      else sheet(cover, 64, 24, S, { size: 2.3, wrap: true, plan: true, tone: (u, v) => mix(.75, 1, smooth(0, .3, v)) });
      if (grassy) sod.push({ S, r, H, k: grassy });                           // živá tráva na drnech: stébla vysází js/camp.js stejně jako na louce
      if (hatch) { const y = H - .02; for (let i = 0; i < 4; i++) { const a = i * PI / 2, c = cos(a), s = sin(a); brick('planks', f.at(c * .5, y, s * .5), f.S.clone().multiplyScalar(-s).addScaledVector(f.F, c), f.U, f.S.clone().multiplyScalar(c).addScaledVector(f.F, s), 1.15, .26, .13, .8, 1.15, true); } dark((u, v) => f.at((u - .5) * .95, y + .05, (.5 - v) * .95), warm); this.ladder(f.at(-.12, y - .8, 0), f.at(.12, y + 1.05, .28), .4); }
      else { sheet('dark', 10, 1, (u, q) => f.at(cos(u * TAU) * r * .09 * q, H + .02, sin(u * TAU) * r * .09 * q), { tone: .01, flip: true }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; pole(f.at(cos(a) * r * .1, H - .02, sin(a) * r * .1), f.at(cos(a + .8) * r * .11, H + .06, sin(a + .8) * r * .11), .05, .05, .7, 6); } }
      if (warm > .3) smoke.push([f.at(0, H + .15, 0), .7]);
      if (entry === 'hall') { const w = r * .125, h = min(1.85, H * .62), l0 = r * .72, l1 = r * 1.42; for (let i = 0; i < 9; i++) { const t = mix(l0, l1, i / 8); for (const s of [-1, 1]) pole(f.at(s * w, -.1, t), f.at(s * w, h, t), .075, .07, R(.7, .95)); pole(f.at(-w * 1.15, h + .06, t), f.at(w * 1.15, h + .06, t), .07, .065, R(.7, .95)); } sheet(cover, 12, 10, (u, v) => { const a = u * PI, e = v < .1 ? .92 : 1; return f.at(-cos(a) * (w + .35 * sin(a) ** .2) * 1.12 * e, h * .28 + sin(a) ** .55 * (h * .72 + .26) * e - (h * .28 + .7) * (1 - smooth(0, .16, sin(a))), mix(l1 - .12, l0, v)); }, { size: 2.3, tone: .85 }); dark((u, v) => f.at((u - .5) * w * 1.9, v * h, l1 - .28), warm * .8); }
      if (entry === 'tunnel') { const w = .62, h = 1.05, l0 = r * .8, l1 = r + 2.1; sheet(cover, 28, 14, (u, v) => { const a = u * PI, e = smooth(0, .10, v); return f.at(-cos(a) * (w + .16 + .30 * e + .10 * e * (1 - sin(a))) * (1 + .04 * sin(v * 9)), sin(a) ** .62 * (h + .08 + .20 * e) - .12 - .7 * (1 - smooth(0, .10, sin(a))), mix(l1, l0, v)); }, { size: 2.3, tone: .92, plan: true }); dark((u, v) => { const a = v * PI / 2; return f.at((u - .5) * w * 1.7 * cos(a * .75), sin(a) * h, l1 + .02); }, warm * .7); dark((u, v) => f.at((.5 - u) * -2.2 * (w + .3) * (1 - .35 * v * v), v * (h + .1) - .2, l1 - .16), 0); const m = cover === 'snow' ? 0 : 1; if (m) { for (const s of [-1, 1]) pole(f.at(s * w * .95, -.6, l1 + .04), f.at(s * w * .8, h, l1 + .04), .06, .05, .8); pole(f.at(-w, h, l1 + .05), f.at(w, h, l1 + .05), .06, .05, .8); } }
      if (entry === 'ramp') { const w = .55, l1 = r + 1.5; for (let i = 0; i < 7; i++) { const t = mix(r * .8, l1, i / 6); for (const s of [-1, 1]) pole(f.at(s * w, -.1, t), f.at(s * w * .8, 1.25, t), .05, .04, .8); } sheet('thatch', 10, 8, (u, v) => { const a = u * PI; return f.at(-cos(a) * w * 1.25, .1 + sin(a) ** .6 * 1.3, mix(l1, r * .7, v)); }, { size: 1.6, tone: .7 }); dark((u, v) => f.at((u - .5) * w * 1.8, v * 1.22, l1 - .15), warm); }
      mark.push([x, z, r * 1.05, r * 1.05, 0]);
    },
    /* sněhový dům z kvádrů kladených do spirály */
    snow(x, z, r, face, warm) {
      const f = frame(x, z, face), S = (u, v) => { const t = u * TAU, a = v * PI / 2; return f.at(sin(t) * r * cos(a) ** .92, r * .92 * sin(a) - .05, cos(t) * r * cos(a) ** .92); }, rows = 8;
      sheet('snow', 48, 16, (u, v) => S(u, v), { wrap: true, tone: [.42, .50, .66], size: 2 });
      for (let j = 0; j < rows; j++) { const v0 = j / rows, n = max(4, Math.round(r * TAU * cos(v0 * PI / 2) / .82)); for (let i = 0; i < n; i++) { const u0 = (i + j * .43) / n, g = .035, tn = R(.93, 1.03), l = R(.03, .06), lean = R(-.012, .012); sheet('snow', 5, 4, (a, b) => { const e = (q) => min(q, 1 - q), edge = min(1, min(e(a) * .8, e(b) * .42) / .035), v = v0 + (mix(g, 1 - g, b) + (i / n) * .0) / rows, u = u0 + mix(g * .5, 1 - g * .5, a) / n, p = S(u, min(.995, v)), c = f.at(0, 0, 0), N = p.clone().sub(c).normalize(); return p.addScaledVector(N, l * sqrt(edge) + lean * (a - .5) * 4 - .01); }, { size: 2.6, tone: tn }); } }
      const w = .55, h = .95, P = (u, v, k = 1) => { const a = u * PI; return f.at(-cos(a) * (w + .28) * k, sin(a) ** .8 * (h + .2) * k - .05, mix(r + 2, r * .7, v)); };
      sheet('snow', 16, 14, (u, v) => P(u, v, .985), { size: 2, tone: [.72, .78, .88] });
      for (let j = 0; j < 6; j++) for (let i = -1; i < 7; i++) { const c = (i + (j % 2) * .5) / 6.5, u0 = max(0, c), u1 = min(1, c + 1 / 6.5); if (u1 - u0 < .04) continue; const l = R(.035, .06), tn = R(.93, 1.03), e = (q) => min(q, 1 - q), v0 = j / 6; sheet('snow', 5, 5, (a, b) => { const g = min(1, min(e(a) * .8, e(b) * .6) / .05), u = mix(u0 + .006, u1 - .006, a), v = v0 + mix(.02, .98, b) / 6, q = P(u, v), o = f.at(0, .3, mix(r + 2, r * .7, v)); return q.addScaledVector(q.clone().sub(o).normalize(), l * sqrt(g) - .012); }, { size: 2.6, tone: tn }); }
      sheet('snow', 14, 2, (u, v) => { const a = u * PI, k = mix(.63, 1.01, v); return f.at(-cos(a) * (w + .28) * k, sin(a) ** .8 * (h + .2) * k - .05, r + 1.985); }, { size: 2, tone: [.66, .73, .84] });
      for (let i = 0; i < 7; i++) { const tn = R(.9, 1.0), l = R(.04, .07), e = (q) => min(q, 1 - q); sheet('snow', 5, 4, (a, b) => { const g = min(1, min(e(a) * .8, e(b) * .7) / .07), q = (i + mix(.02, .98, a)) / 7 * PI, k = mix(.62, 1.03, b); return f.at(-cos(q) * (w + .28) * k, sin(q) ** .8 * (h + .2) * k - .05, r + 1.97 + l * sqrt(g)); }, { size: 2.6, tone: tn }); }
      dark((u, v) => f.at((u - .5) * w * 1.9 * cos(v * 1.1), v * h * .95, r + 1.97), warm * .5);
      mark.push([x, z, r * 1.1, r * 1.1, 0]);
    },
    /* dům s vlastními stěnami a střechou nad půdorysem (n = 2 ovál, 8 obdélník) */
    hall(x, z, w, face, warm, { L = w * 1.4, h = 1.9, H = h + w * .62, n = 8, wall = 'clay', tint = [1, 1, 1], roof = 'thatch', ridge = .55, over = .45, bulge = 0, rtone = [.95, .85, .66], open = false, floor = 0, sticks = false, side = true, rows = null, band = null, base = 0, lime = 0, mud = 0, cover: o_cover = 'soil' } = {}) {
      const f = frame(x, z, face); if (base) f.O.y += base; const O = (t, k = 0) => { const c = cos(t), s = sin(t), e = 2 / n; return [pow(c, e) * (L / 2 + k), pow(s, e) * (w / 2 + k)]; };       // s = podél hřebene, f = ke vchodu
      const go = evenly((t) => O(t), 0, TAU, 900);
      const len = (L + w) * 1.7;
      if (!open) {
        const ph = lime ? R(0, 40) : 0;
        sheet(wall, lime ? (lite ? 220 : 380) : 96, lime ? (lite ? 26 : 44) : 6, (u, v) => { const [s, q] = O(go(-u), .012 * sin(u * 60 + v * 5) + .02 * sin(u * 23)), g = f.at(s, 0, q); return f.at(s, mix(min(-.1, height(g.x, g.z) - f.O.y - .12), h - .1, v), q); }, { size: wall === 'stones' ? 2.3 : 1.5, wrap: true, tone: (u, v) => { if (lime) { const q = u * len, y = v * h, low = smooth(.55, 0, v + .30 * (grain2(q * .9 + ph, y * .5) - .5)), rub = smooth(.70, .77, .72 * grain2(q * 1.9 + ph, y * 2.3 + ph) + .28 * grain2(q * 6.1, y * 6.7 + ph) - .16 + .34 * low), m = (.90 + .14 * grain2(q * .6, y * .5 + ph)) * mix(1, .80, low) * (1 - .10 * smooth(.6, .9, grain2(q * 4, y * .4 + ph))), W = [lime * m, lime * m * mix(.985, .93, low), lime * m * mix(.93, .80, low)]; return W.map((c, i) => mix(c * WHITE[i], tint[i] * .8, rub)); }          // vápenný nátěr: bílý, dole od deště zašlý, místy odřený na hlínu
          const b = band && v > band[0] && v < band[1] ? band[2] : tint; return b.map((c) => c * mix(.62, 1, smooth(0, .3, v))); } });
        /* rákos omazaný hlínou: tam, kde hlína odpadla, je vidět rákosová stěna */
        if (mud) { const ph2 = R(0, 40); sheet('clay', lite ? 260 : 420, lite ? 26 : 40, (u, v) => { const [a, b] = O(go(-u)), q = a - b, y = v * h, n = .62 * grain2(q * .8 + ph2, y * .9 + ph2) + .38 * grain2(q * 3.3, y * 3.7 + ph2) + .10 * grain2(q * 11, y * 11), door = b > 0 && abs(a) < .60 && y < min(1.84, h * .97), [s1, q1] = O(go(-u), door ? -.04 : .055 + clamp((n - 1 + mud) * .5, -.085, .02)), g = f.at(s1, 0, q1); return f.at(s1, mix(min(-.1, height(g.x, g.z) - f.O.y - .12), h - .06, v), q1); }, { size: 1.6, wrap: true, tone: (u, v) => { const [a, b] = O(go(-u)), m = (.86 + .24 * grain2((a - b) * .7 + ph2, v * h)) * mix(.80, 1, smooth(0, .3, v)); return [1.02 * m, .84 * m, .66 * m]; } }); }
        if (sticks) for (let i = 0; i < len * 7; i++) { const [s, q] = O(go(i / (len * 7)), .05); if (q > 0 && abs(s) < .5) continue; pole(f.at(s, -.1, q), f.at(s + R(-.03, .03), h + .05, q + R(-.02, .02)), .03, .026, R(.65, 1.1), 5); }
        dark((u, v) => f.at((u - .5) * .92, v * min(1.75, h * .93), w / 2 + .055 + .02), warm); for (const s of [-1, 1]) pole(f.at(s * .5, -.1, w / 2 + .1), f.at(s * .5, min(1.8, h * .95), w / 2 + .1), .05, .045, .8); pole(f.at(-.62, min(1.8, h * .95), w / 2 + .1), f.at(.62, min(1.8, h * .95), w / 2 + .1), .05, .045, .8);
      } else for (let i = 0; i < 8; i++) { const s = [-1, -.34, .34, 1][i % 4] * L * .46, q = (i < 4 ? -1 : 1) * w * .45; pole(f.ground(s, q).add(V(0, -.2, 0)), f.at(s, h + .1, q), .085, .07, R(.6, .8), 9); }
      if (floor) { for (let i = 0; i < 14; i++) { const q = mix(-w * .42, w * .42, i / 13); brick('planks', f.at(0, floor, q), f.S, f.U, f.F, L * .92, .05, w * .062, R(.8, 1.1), 1.15, true); } for (const q of [-.42, 0, .42]) pole(f.at(-L * .48, floor - .09, q * w), f.at(L * .48, floor - .09, q * w), .06, .055, .7); }
      const RF = (u, v) => { const t = go(-u), [s, q] = O(t, over), k = clamp(v, 0, 1), rs = clamp(s, -L / 2 * ridge, L / 2 * ridge), up = mix(k, sin(k * PI / 2), bulge); return f.at(mix(s, rs, k ** (1 + bulge * .6)), mix(h - over * .55, H, up) + .02, mix(q, 0, k ** (1 + bulge * .6))); };
      if (roof === 'thatch' || roof === 'palm') { const c = roof === 'palm' ? [1.02, .80, .68] : rtone, sl = sqrt((H - h) ** 2 + (w / 2) ** 2); sheet('thatch', 96, 10, RF, { size: 1.5, wrap: true, tone: c.map((v) => v * .8) }); sheet('dark', 72, 4, (u, v) => RF(u, v * .5).add(V(0, -.09, 0)), { tone: [.018, .012, .0075], flip: true }); shag(RF, rows ?? ceil(sl * 3.6), ceil((L + w) * 9), .8, { tone: c }); shag(RF, 1, ceil((L + w) * 10), .62, { tone: c.map((v) => v * .9), to: .02, out: -.1 }); { const t = (H - h) / (w / 2), cap = (u, v) => RF(u, v).add(V(0, .04 + .03 * smooth(.8, 1, v), 0)), lo = 1 - .42 / sl, m = (L * ridge + 1) * 2;          // hřeben: válec z došků, přes něj na obě strany krátké snopky a zavětrované kolíky
        rod('thatch', step(8).map((q) => f.at((q - .5) * L * ridge * 1.02, H + .12, 0)), .13, .13, c.map((v) => v * .95), 10); for (const [r, l] of [[lo, .62], [mix(lo, 1, .5), .56], [.997, .52]]) shag(cap, 0, ceil(m * 11), l, { tone: c.map((v) => v * 1.06), from: r, to: r, out: .16, wide: 1.1 });
        for (let i = 0; i < 6; i++) { const s = (i / 5 - .5) * L * ridge; for (const q of [-1, 1]) pole(f.at(s - .1, H + .15 - .46 * t, q * .46), f.at(s + .1, H + .42, -q * .07), .025, .02, .8, 5); } } }
      else if (roof === 'earth') sheet(o_cover, 72, 10, RF, { size: 2, wrap: true, plan: true });
      else { sheet('planks', 72, 6, RF, { tone: .4, wrap: true }); clad('planks', (u, v) => RF(u, v), ceil((L + w) * (lite ? 9.5 : 12.5)), ceil((H - h + w * .4) * 3.1), { ...SHAKES }); }
      if (warm > .3) smoke.push([f.at(0, H + .1, 0), .45]); mark.push([x, z, L * .55, w * .6, face]);
    },
    /* prkenný dům severozápadu: sloupy, silné trámy, stěny a střecha z cedrových prken */
    plank(x, z, w, face, warm, { L = w * 1.15, h = 2.3, H = null, shed = false, sunk = 0, posts = true, up = true, round = true } = {}) {
      const f = frame(x, z, face); H ??= shed ? h + w * .16 : h + w * .24; f.O.y -= sunk; const top = (s) => shed ? mix(H, h, (s / w) + .5) : mix(H, h, abs(s) / (w / 2)), C = [.80, .79, .75];
      const wall = (sd, len, at, Y) => { let q = -len / 2; if (up) while (q < len / 2 - .05) { const a = min(R(.38, .72), len / 2 - q), c = q + a / 2, y = Y(c), t = R(.62, 1.05); brick('planks', at(c, y / 2 - .05, R(0, .035)), sd, f.U, sd.clone().cross(f.U), a * .985, y + .1, .06, C.map((v) => v * t), 1.15); q += a; } else for (let e = 0; e < 7; e++) { const y = Y(0), b = y / 7; q = -len / 2; while (q < len / 2 - .05) { const a = min(R(2.2, 3.8), len / 2 - q), c = q + a / 2, t = R(.62, 1.05); if (b * (e + .5) < Y(c) - .05) brick('planks', at(c, b * (e + .5), .02 + (e % 2) * .03), sd, f.U, sd.clone().cross(f.U), a * .99, b * 1.14, .055, C.map((v) => v * t), 1.15, true); q += a; } } };
      wall(f.S, w, (s, y, o) => f.at(s, y, L / 2 + o), top); wall(f.S, w, (s, y, o) => f.at(s, y, -L / 2 - o), top); wall(f.F, L, (s, y, o) => f.at(w / 2 + o, y, s), () => h); wall(f.F, L, (s, y, o) => f.at(-w / 2 - o, y, s), () => shed ? H : h);
      const rise = (a, b, ya, yb) => { const n = 4, D = f.at(b, yb, 0).sub(f.at(a, ya, 0)), len = D.length() * 1.06; D.normalize(); let q = -L / 2 - .3; while (q < L / 2 + .3) { const wd = R(.42, .7); for (let i = 0; i < 2; i++) { const t = R(.55, 1), m = f.at(mix(a, b, .27 + i * .5), mix(ya, yb, .27 + i * .5) + .12 + (i ? .045 : 0) + R(0, .035), q + wd / 2); brick('planks', m, D, D.clone().cross(f.F).multiplyScalar(-1), f.F, len * .56, .05, wd * 1.08, C.map((v) => v * t), 1.15, true); } q += wd * .93; } };
      if (shed) rise(-w / 2 - .35, w / 2 + .35, H + .05, h - .05); else { rise(-w / 2 - .4, 0, h - .06, H); rise(w / 2 + .4, 0, h - .06, H); for (const s of [-.27, .27]) rod('bark', step(6).map((t) => f.at(s * w, top(s * w) + .02, mix(-L / 2 - .7, L / 2 + .7, t))), .2, .19, [.85, .78, .7], 12, 1.4); }
      if (posts) for (const s of [-1, 1]) for (const e of [-1, 1]) rod('bark', step(4).map((t) => f.at(s * (w / 2 + .06), t * (h + .25) - .2, e * (L / 2 + .06))), .17, .15, [.85, .78, .7], 11, 1.4);
      if (!up) for (let i = 0; i <= 5; i++) { const q = mix(-L / 2, L / 2, i / 5), s = mix(-w / 2, w / 2, i / 5); pole(f.at(w / 2 + .14, -.1, q), f.at(w / 2 + .14, h + .25, q), .06, .05, .8); pole(f.at(s, -.1, L / 2 + .14), f.at(s, top(s) + .25, L / 2 + .14), .06, .05, .8); }
      const y0 = round ? .55 : .05, dw = round ? .95 : 1.0, dh = round ? 1.05 : 1.7, D = L / 2 + .115; if (round) { const c = (u, v) => { const a = u * TAU, k = v; return f.at(cos(a) * dw / 2 * k, y0 + dh / 2 + sin(a) * dh / 2 * k, D); }; sheet('dark', 28, 7, c, { tone: (u, v) => { const g = warm * .42 * (.5 - .5 * v * sin(u * TAU)) ** 2.2 * (1 - .75 * abs(v * cos(u * TAU))); return [.014 + .55 * g, .011 + .19 * g, .009 + .045 * g]; } }); rod('planks', Array.from({ length: 33 }, (_, i) => c(i / 32, 1.03)), .045, .045, .62); }          // žár ohniště je vidět dole, ne uprostřed; kolem otvoru otesaný okraj
      else { dark((u, v) => f.at((u - .5) * dw, y0 + v * dh, D), warm); for (const s of [-1, 1]) brick('planks', f.at(s * (dw / 2 + .08), y0 + dh / 2, D), f.S, f.U, f.F, .16, dh + .1, .08, .8, 1.15); }
      if (shed) for (const e of [-1, 1]) for (const q of L > 20 ? [-.34, -.05, .40] : [.14]) { const X = e * (w / 2 + .135), g = f.at(X, 0, q * L), y1 = max(.05, height(g.x, g.z) - f.O.y); dark((u, v) => f.at(X, y1 + v * dh, q * L - e * (u - .5) * dw), warm); for (const k of [-1, 1]) brick('planks', f.at(X, y1 + dh / 2, q * L + k * (dw / 2 + .08)), f.F, f.U, f.S, .16, dh + .1, .08, .8, 1.15); brick('planks', f.at(X, y1 + dh + .08, q * L), f.F, f.U, f.S, dw + .36, .15, .09, .85, 1.15, true); }          // dům pro víc rodin má vchody i v dlouhé stěně
      if (warm > .3) smoke.push([f.at(0, H + .2, 0), .75]); mark.push([x, z, w * .58, L * .58, face]);
    },
    /* srub z otesaných klád; veranda a šindel volitelně */
    cabin(x, z, w, face, warm, { L = w * 1.3, h = 1.9, porch = false, raised = 0, pitch = .5 } = {}) {
      const f = frame(x, z, face), y0 = raised, n = Math.round(h / .2), H = y0 + h + w * pitch; f.O.y += 0;
      if (raised) for (const s of [-1, 0, 1]) for (const q of [-1, 1]) pier(f, s * L * .44, q * w * .44, y0);
      for (let i = 0; i < n; i++) { const y = y0 + .1 + i * .2; for (const q of [-1, 1]) { const e = .28, t = R(.7, 1.05); if (q > 0 && i < 8) for (const g of [-1, 1]) rod('logs2', [f.at(g * .48, y, w / 2), f.at(g * (L / 2 + e), y, w / 2)], .105, .1, [t, t * .9, t * .78], 8, 1.4); else rod('logs2', [f.at(-L / 2 - e, y, q * w / 2), f.at(L / 2 + e, y, q * w / 2)], .105, .1, [t, t * .9, t * .78], 8, 1.4); const g = R(.7, 1.05); rod('logs2', [f.at(q * L / 2, y + .1, -w / 2 - e), f.at(q * L / 2, y + .1, w / 2 + e)], .105, .1, [g, g * .9, g * .78], 8, 1.4); } }
      sheet('dark', 2, 2, (u, v) => f.at((u - .5) * (L - .2), y0 + v * h, w / 2 - .08), { tone: .02 }); dark((u, v) => f.at((u - .5) * .92, y0 + v * 1.6, w / 2 - .02), warm);
      for (const s of [-1, 1]) sheet('planks', 6, 6, (u, v) => f.at(s * L / 2, y0 + h + v * w * pitch, (u - .5) * w * (1 - v) * s * -1), { tone: .75, size: 1.7 });
      const ov = porch ? 1.7 : .45, front = (u, v) => f.at(mix(-1, 1, u) * (L / 2 + .4), mix(y0 + h - ov * pitch * .8, H, v), mix(w / 2 + ov, 0, v)), back = (u, v) => f.at(mix(1, -1, u) * (L / 2 + .4), mix(y0 + h - .2, H, v), -mix(w / 2 + .45, 0, v)); for (const S of [front, back]) { sheet('planks', 8, 6, S, { tone: .4 }); clad('planks', S, ceil(L * (lite ? 5 : 6.6)), ceil((w / 2 + ov) * 3.4), { ...SHAKES }); }
      if (porch) { for (let i = 0; i < 5; i++) rod('logs2', step(3).map((t) => f.at(mix(-L / 2, L / 2, i / 4), y0 - .1 + t * (h - ov * pitch * .75), w / 2 + ov - .25)), .09, .085, [.9, .8, .68], 9, 1.4); for (let i = 0; i < 6; i++) brick('planks', f.at(0, y0 - .02, w / 2 + .12 + i * .27), f.S, f.U, f.F, L + .4, .06, .26, R(.7, 1), 1.15, true); }
      if (warm > .3) smoke.push([f.at(L * .2, H, 0), .45]); mark.push([x, z, L * .58, (w + ov) * .56, face]);
    },
    /* hogan: osmiboká hradba klád, klenutá střecha z klád a hlíny */
    hogan(x, z, r, face, warm, { forked = false } = {}) {
      const f = frame(x, z, face), n = 8, h = 1.65, c = (i, k = 1) => { const a = (i + .5) / n * TAU; return [sin(a) * r * k, cos(a) * r * k]; };
      if (forked) { const S = (u, v) => { const t = u * TAU, a = r * (1 - v ** 1.25 * .94) * (1 + .03 * sin(t * 5)); return f.at(sin(t) * a, v * r * 1.12 - .08, cos(t) * a); }; sheet('reddirt', 48, 16, S, { wrap: true, size: 2, plan: true }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; pole(f.at(sin(a) * .2, r * .98, cos(a) * .2), f.at(sin(a) * -.2, r * 1.12 + R(.2, .5), cos(a) * -.2), .06, .045, .8); } const w = .9, l = r * 1.12; for (let i = 0; i < 6; i++) { const t = mix(r * .5, l, i / 5); pole(f.at(-w * .6, 1.62, t), f.at(w * .6, 1.62, t), .06, .06, .8); } for (const s of [-1, 1]) { pole(f.at(s * w * .5, -.1, l), f.at(s * w * .5, 1.65, l), .07, .06, .8); sheet('reddirt', 6, 6, (u, v) => f.at(s * (w * .6 + .1 * u), v * 1.6, mix(l, r * .5, s > 0 ? u : 1 - u)), { size: 2 }); } dark((u, v) => f.at((u - .5) * w * .95, v * 1.58, l - .1), warm); }
      else {
        for (let j = 0; j < 9; j++) for (let i = 0; i < n; i++) { const a = c(i), b = c(i + 1), t = R(.75, 1.05), y = .08 + j * .19 + (i % 2) * .09, A = f.at(a[0], y, a[1]), B = f.at(b[0], y, b[1]), D = B.clone().sub(A).normalize(); if (i === n - 1 && j < 9) { for (const g of [0, 1]) { const m = A.clone().lerp(B, g ? 1 : 0), e = A.clone().lerp(B, g ? .5 : .5).addScaledVector(D, g ? .48 : -.48); rod('logs2', [m.addScaledVector(D, g ? .2 : -.2), e], .1, .1, [t * .95, t * .8, t * .64], 8, 1.4); } continue; } rod('logs2', [A.addScaledVector(D, -.2), B.addScaledVector(D, .2)], .1, .1, [t * .95, t * .8, t * .64], 8, 1.4); }
        const S = (u, v) => { const t = u * TAU, a = r * 1.04 * (1 - v ** 1.6 * .95) * (1 + .025 * sin(t * 6)); return f.at(sin(t) * a, h + sin(v * PI / 2) ** .8 * r * .44, cos(t) * a); }; sheet('reddirt', 48, 14, S, { wrap: true, size: 2, plan: true }); sheet('dark', 24, 2, (u, v) => f.at(sin(u * TAU) * r * .9, .1 + v * h, cos(u * TAU) * r * .9), { tone: .02, wrap: true }); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; rod('logs2', [f.at(sin(a) * r * .8, h + .1, cos(a) * r * .8), f.at(sin(a) * r * 1.09, h - .02, cos(a) * r * 1.09)], .065, .07, [.85, .7, .55], 7, 1.4); }
        const d = r * cos(PI / n) + .06; dark((u, v) => f.at((u - .5) * .96, v * 1.6, d), warm); for (const s of [-1, 1]) brick('planks', f.at(s * .5, .82, d), f.S, f.U, f.F, .12, 1.7, .2, .8, 1.15); sheet('mat', 5, 7, (u, v) => f.at((u - .5) * .95 + .3, .08 + v * 1.5, d + .07 + .03 * sin(u * 6)), { size: 1, tone: [.8, .55, .45] });
      }
      if (warm > .3) smoke.push([f.at(0, h + r * .45, 0), .5]); mark.push([x, z, r * 1.12, r * 1.12, 0]);
    },
    /* pueblo: kvádrové místnosti s plochou střechou; rooms = [s, f, šířka, hloubka, patro od, výška] */
    pueblo(x, z, k, face, warm, { rooms = [[0, 0, 4, 4, 0, 2.5]], skin = 'clay', tint = [1, .86, .68], ladders = [], vigas = true, windows = true, sharp = false, coat = 0 } = {}) {
      const f = frame(x, z, face);
      for (const [s, q, w0, d, y, h] of rooms) {
        const w = w0 + .14;
        const e = sharp ? .035 : .16, ph = rand() * 9, O = (t, g = 0) => { const c = cos(t), n = sin(t), m = sharp ? .06 : .17; return [pow(c, m) * (w / 2 + g), pow(n, m) * (d / 2 + g)]; };
        const prof = [[.03, 0], [0, .25], [0, .6], [-.01, .93], [-.03, 1], [-.16, 1.012], [-.24, .99], [-.25, .93]], NU = 88, step4 = (u) => { const t = u * 4, i = floor(min(3.9999, t)), r = t - i, w2 = r < .5 ? .5 * (2 * r) ** 2.2 : 1 - .5 * (2 * (1 - r)) ** 2.2; return (i + mix(r, w2, .85)) / 4 * TAU + PI / 4; };
        sheet(skin, NU, prof.length - 1, (u, v) => { const [g, hh] = prof[Math.round(v * (prof.length - 1))], [a, b] = O(-step4(u), g + e * .12 * sin(u * 31 + ph) + .015 * sin(hh * 9 + u * 17)); return f.at(s + a, y + hh * h - (y ? 0 : .15) + .02 * sin(u * 19 + ph) * (hh > .9 ? 1 : 0), q + b); }, { size: skin === 'stones' ? 2.3 : 2, wrap: true, tone: (u, v) => tint.map((c) => c * mix(.7, 1, smooth(0, .25, v)) * (v > .8 ? .92 : 1) * (skin === 'stones' ? .84 + .30 * grain2(u * 26 + ph, v * 3) : 1)) });
        /* zbytky hliněné omítky: vrstva leží střídavě před kameny a za nimi, takže okraj vychází roztrhaný; déšť ji smývá nahoře a u země odprýskává */
        if (skin === 'stones' || skin === 'clay') { const all = skin === 'clay', nu = lite ? 130 : 240, nv = lite ? 22 : 38, go = evenly((t) => O(t), 0, TAU, 900), bare = all ? -1 : R(.46, .60) - coat; sheet('clay', nu, nv, (u, v) => { const t = go(-u), yy = v * h * .985, hv = yy / h, [a0, b0] = O(t), q0 = a0 - b0 + ph, n = .46 * grain2(q0 * .62 + yy * .34, yy * .60 - q0 * .28 + ph) + .32 * grain2(q0 * 1.5 - yy * .9 + ph, yy * 1.4 + q0 * .8) + .22 * grain2(q0 * 4.1 + yy * 2, yy * 3.9 - q0 * 1.6 + ph), k = n - bare - .16 * smooth(.75, 1, hv) - .20 * smooth(.16, 0, hv), [a, b] = O(t, mix(.03, -.012, smooth(0, .3, hv)) + clamp(k * .55, -.07, .022) * (all ? 1 - smooth(.92, 1, hv) : 1) + (all ? .05 * (n - .5) * (1 - smooth(.9, 1, hv)) : 0)); return f.at(s + a, y + yy, q + b); }, { size: 2, wrap: true, tone: (u, v) => { const [a0, b0] = O(go(-u)), q0 = a0 - b0 + ph, m = .90 + .24 * grain2(q0, v * h + ph); if (!all) return [1.02 * m, .80 * m, .60 * m]; const rain = smooth(.55, .85, grain2(q0 * 3.2, v * h * .35 + ph)) * smooth(.1, .6, v), damp = smooth(.20 + .16 * grain2(q0 * 1.3, ph), 0, v) * (y ? .5 : 1), g = (.84 + .28 * grain2(q0 * .7, v * h * .8 + ph) + .08 * grain2(q0 * 4, v * h * 4)) * (1 - .15 * rain) * (1 - .30 * damp); return [tint[0] * g, tint[1] * g * (1 - .03 * damp), tint[2] * g * (1 - .06 * damp)]; } }); }
        sheet('soil', 8, 8, (u, v) => f.at(s + (u - .5) * (w - .42), y + h * .945, q + (.5 - v) * (d - .42)), { size: 2.4 });
        if (vigas) for (let i = 0; i < w / .75 - 1; i++) rod('logs2', [f.at(s - w / 2 + .6 + i * .75, y + h * .83, q + d / 2 - .1), f.at(s - w / 2 + .6 + i * .75 + R(-.03, .03), y + h * .83, q + d / 2 + R(.22, .42))], .075, .07, [.85, .7, .55], 8, 1.4);
        if (windows) { const m = w > 4.5 ? 2 : 1; for (let i = 0; i < m; i++) { const c = s + (m === 1 ? R(-.2, .2) * w : (i - .5) * w * .5), big = y > 0 || rand() < .55, a = big ? .72 : .42, b = big ? 1.35 : .42, y1 = y + (big ? .12 : 1.2); sheet('dark', 4, 4, (u, v) => f.at(c + (u - .5) * a, y1 + v * b, q + d / 2 + .055), { tone: (u, v) => { const g = warm * .4 * (1 - v) ** 2.2 * (1 - 1.5 * abs(u - .5)); return [.014 + .5 * g, .011 + .17 * g, .009 + .04 * g]; } }); rod('logs2', [f.at(c - a * .72, y1 + b + .04, q + d / 2 + .03), f.at(c + a * .72, y1 + b + .04, q + d / 2 + .03)], .05, .05, [.8, .66, .5], 7, 1.4); } }
        mark.push([f.at(s, 0, q).x, f.at(s, 0, q).z, w * .56, d * .56, face]);
      }
      for (const [s, q, y, h] of ladders) this.ladder(f.at(s, y - .05, q + h * .28), f.at(s, y + h * 1.32, q - .12), .5);
      if (warm > .3) smoke.push([f.at(rooms[0][0], rooms[0][4] + rooms[0][5] + .3, rooms[0][1]), .45]);
    },
    ladder(a, b, w) { const D = b.clone().sub(a), X = V(D.z, 0, -D.x); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize().multiplyScalar(w / 2); pole(a.clone().add(X), b.clone().add(X), .045, .035, .9); pole(a.clone().sub(X), b.clone().sub(X), .045, .035, .9); const n = floor(D.length() / .33); for (let i = 1; i < n; i++) { const p = a.clone().lerp(b, i / n); pole(p.clone().addScaledVector(X, 1.18), p.clone().addScaledVector(X, -1.18), .025, .025, .85, 5); } },
    /* skalní převis: stěna s mělkou jeskyní, ve které stojí domy */
    alcove(x, z, w, face, warm, { H = 26, deep = 13, cave = 9, floor = 2.2 } = {}) {
      const f = frame(x, z, face), nz = (a, b) => sin(a * 2.1 + b * 1.3) * .5 + sin(a * 5.3 - b * 2.7 + 1) * .28 + sin(a * 11.7 + b * 7.1) * .13 + sin(a * 23 + b * 17) * .06;
      sheet('buff', 150, 96, (u, v) => { const s = (u - .5) * w, y = v * H, m = 1 - (s / (w * .34)) ** 2, ce = max(0, m) ** .5 * cave + floor, inC = m > 0 && y > floor && y < ce, t = m > 0 ? clamp((y - floor) / max(.1, ce - floor), 0, 1) : 0; let dpt = 0; if (m > 0) dpt = -deep * min(1, max(0, m) ** .6) * (y <= floor ? smooth(floor - .5, floor, y) : inC ? (1 - t ** 2.4) : 0) ; const wall = -((s / (w * .5)) ** 2) * -6 - y * .10 + nz(s * .13, y * .16) * 1.5 + .35 * sin(y * 1.9 + nz(s * .1, 1)) ; return f.at(s, y - .3, wall * (inC ? .3 : 1) + dpt); }, { size: 5, tone: (u, v, p) => { const k = .9 + .18 * nz(u * 9, v * 30), s = (u - .5) * w, m = 1 - (s / (w * .34)) ** 2, y = v * H, deepIn = m > 0 ? smooth(floor - 1, floor + 1, y) * (1 - smooth(max(0, m) ** .5 * cave + floor - 1.5, max(0, m) ** .5 * cave + floor + .5, y)) : 0; const q = k * mix(1, .92, deepIn); return [q, q, q]; } });          // světlý pískovec Mesa Verde (barva, déšť a kresba kamene bez roztažení: 'buff' v js/camp.js)
      sheet('soil', 40, 10, (u, v) => { const s = (u - .5) * w * .66, m = max(0, 1 - (s / (w * .34)) ** 2) ** .6; return f.at(s, floor - .28 + .1 * nz(s, v * 5), 1 - v * (deep * m + 1.5)); }, { size: 3 });
      mark.push([x, z, w * .5, 3, face]);
    },
  };
  /* ---------- věci kolem domů ---------- */
  const props = {
    /* oloupaná žerď na vlajku: mírně křivá, dole obložená kameny, nahoře se třemi řemínky */
    mast(x, z, h, r = .055) {
      const f = frame(x, z, 0), a = R(0, TAU), at = (y) => f.at(cos(a) * .012 * h * sin(y / h * 2.6), y, sin(a) * .012 * h * sin(y / h * 2.6));
      rod('bark', step(18).map((v) => at(mix(-.25, h, v))), r, r * .5, [1.05, .92, .74], 12, 1.2); rod('bark', [at(h - .01), at(h + .03)], r * .52, r * .2, [.9, .78, .6], 10); mark.push([x, z, .35, .35, 0]);
      return { at, r: r * .55, tie: (y) => { const p = at(y); for (let i = 0; i < 4; i++) rod('bark', step(12).map((v) => V(p.x + cos(v * TAU) * r * .68, p.y + (i - 1.5) * .014 + .006 * sin(v * TAU), p.z + sin(v * TAU) * r * .68)), .0075, .0075, [.72, .56, .36], 5); rod('bark', [V(p.x + r * .5, p.y, p.z + r * .2), V(p.x + .94 * (r * .55 + .06), p.y - .006, p.z + .34 * (r * .55 + .06))], .006, .006, [.72, .56, .36], 5); } };
    },
    /* ohniště: vypálený kruh s popelem, žhavé uhlíky, ohořelá polena opřená o sebe. Barva vrcholu = [zuhelnatění, žár, popel], kreslí ji js/fire.js */
    fire(x, z, side = 1) {
      for (let i = 0; i < 21; i++) rand();                                  // ostatní náhodná rozmístění v osadě zůstávají, jak byla
      let q = floor(abs(x * 7919 + z * 104729)) + 7; const rnd = () => { q = q * 16807 % 2147483647; return q / 2147483647; }, Q = (a, b) => a + rnd() * (b - a), y = height(x, z), b = bag('coal');
      const put = (p, n, u, v, c) => { b.p.push(p.x, p.y, p.z); b.n.push(n.x, n.y, n.z); b.u.push(u, v); b.c.push(...c); };
      { const N = 40, M = 12, o = b.p.length / 3, H = (a, r) => .075 * max(0, 1 - (r / .60) ** 2) + .012 * sin(a * 5 + r * 21) * (1 - r / .8) + .010 * sin(a * 11 - r * 33), P = (a, r) => { const X = x + r * cos(a), Z = z + r * sin(a); return V(X, height(X, Z) + .006 + H(a, r) * min(1, (.80 - r) * 6), Z); };
        for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = i / N * TAU, r = .80 * (j / M) ** .8 + .001, e = .02, n = P(a + e / r * .5, r).sub(P(a, r)).cross(P(a, r + e).sub(P(a, r))); if (n.y < 0) n.negate(); put(P(a, r), n.normalize(), r * cos(a), r * sin(a), [.55, max(0, 1 - r / .42) ** .7, r < .02 ? 1 : max(0, 1 - (r / .80) ** 3) + 2]); if (i < N && j < M) { const c = o + j * (N + 1) + i; b.i.push(c, c + 1, c + N + 1, c + 1, c + N + 2, c + N + 1); } } }
      const log = (A, B, r0, r1, from, to, heat) => {                       // poleno: nerovný povrch, od místa from do to (podíl délky) zuhelnatělé
        const n = 22, side = 14, d = B.clone().sub(A), len = d.length(); d.normalize(); const X = (abs(d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0)).cross(d).normalize(), Y = d.clone().cross(X), o = b.p.length / 3, a1 = Q(0, 9), a2 = Q(0, 9), u0 = Q(0, 5);
        for (let i = 0; i <= n; i++) { const t = i / n, burn = clamp((t - from) / .16, 0, 1) * clamp((to + .10 - t) / .10, 0, 1), thin = 1 - .34 * burn * (.6 + .4 * sin(t * 17 + a1)), end = i === 0 || i === n ? .80 : 1, c = A.clone().lerp(B, t).addScaledVector(X, .012 * sin(t * 5 + a1)).addScaledVector(Y, .010 * sin(t * 7 + a2));
          for (let k = 0; k <= side; k++) { const a = k / side * TAU, r = mix(r0, r1, t) * thin * end * (1 + .07 * sin(a * 3 + a1 + t * 4) + .05 * sin(a * 5 + a2 - t * 9)), N_ = X.clone().multiplyScalar(cos(a)).addScaledVector(Y, sin(a)); put(c.clone().addScaledVector(N_, r), N_, u0 + a * r0, t * len, [burn, burn * heat * (1 - .55 * max(0, N_.y)), .75 * burn * max(0, N_.y) ** 1.5]); if (i < n && k < side) { const e = o + i * (side + 1) + k; b.i.push(e, e + 1, e + side + 1, e + 1, e + side + 2, e + side + 1); } } }
        for (const [i, g] of [[0, -1], [n, 1]]) { const c = b.p.length / 3, m = d.clone().multiplyScalar(g), bu = i ? (to > .9 ? 1 : 0) : (from < .1 ? 1 : 0); put(A.clone().lerp(B, i / n).addScaledVector(m, .004), m, u0, i ? len : 0, [bu, bu * heat * 1.1, 0]); for (let k = 0; k < side; k++) { const e = o + i * (side + 1) + k; g > 0 ? b.i.push(e, e + 1, c) : b.i.push(e + 1, e, c); } }
      };
      const a0 = Q(0, TAU);
      for (let i = 0; i < 3; i++) { const a = a0 + i * 1.05 + Q(-.15, .15), l = Q(.42, .56), s = Q(-.08, .08), r = Q(.055, .072); log(V(x + l * cos(a) - s * sin(a), y + .085 + i * .035, z + l * sin(a) + s * cos(a)), V(x - l * cos(a) - s * sin(a), y + .085 + i * .035 + Q(-.02, .03), z - l * sin(a) + s * cos(a)), r, r * .9, .26, .74, 1); }
      for (let i = 0; i < 6; i++) { const a = a0 + .5 + i / 6 * TAU + Q(-.2, .2), l = Q(.44, .58), h = Q(.36, .52), r = Q(.034, .052); log(V(x + l * cos(a), y + .05, z + l * sin(a)), V(x - .07 * cos(a + .7), y + h, z - .07 * sin(a + .7)), r, r * .72, Q(.30, .42), 1, .75); }
      for (let i = 0; i < 46; i++) {                                        // uhlíky: hranaté kousky ve žhavém loži
        const a = Q(0, TAU), r = .40 * rnd() ** .6, k = Q(.013, .034), c = V(x + r * cos(a), y + .075 * (1 - (r / .6) ** 2) + k * .5, z + r * sin(a)), o = b.p.length / 3, hot = max(0, 1 - r / .46) * Q(.6, 1.15), up = Q(.2, .9);
        const C = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((v) => V(...v).multiplyScalar(k * Q(.7, 1.3)).applyAxisAngle(V(0, 1, 0), a * 3));
        for (const [e, f, g] of [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]]) { const m = C[f].clone().sub(C[e]).cross(C[g].clone().sub(C[e])).normalize(); if (m.dot(C[e]) < 0) m.negate(); const w = b.p.length / 3; for (const v of [e, f, g]) put(c.clone().add(C[v]), m, a + C[v].x, r + C[v].y + C[v].z, [1, hot, up * max(0, m.y)]); b.i.push(w, w + 1, w + 2); }
      }
      mark.push([x, z, .62, .62, 0]); this.wood(side > 0 ? x + 2.1 : x - 2.8, z, 0); smoke.push([V(x, y + .42, z), .55, 1]);
    },
    wood(x, z, t, n = 16) { const f = frame(x, z, t); for (let i = 0; i < n; i++) { const h = floor(i / 6), k = i % 6; pole(f.at(k * .13 + h * .06, .07 + h * .12, -.5 + R(-.1, .1)), f.at(k * .13 + h * .06 + R(-.05, .05), .07 + h * .12, .5 + R(-.1, .1)), R(.04, .065), .045, 1.25); } },
    /* sušák: maso, ryby nebo kukuřice */
    rack(x, z, t, kind = 'meat') {
      /* svazek klasů pověšený za stažené šustí: každý klas má řady zrn (kreslí je povrch „flesh“ podle v > 100) */
      const ears = (b, top, X, Z, k, q0) => { let q = q0 * 7919 + 13; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647; for (let e = 0; e < 3; e++) { const o = b.p.length / 3, a0 = e * 2.1 + rnd(), len = .15 + .05 * rnd(), rad = .021 + .005 * rnd(), out = .028, NJ = 12, NI = 9, hang = .05 + .06 * e + .02 * rnd(), c = top.clone().addScaledVector(X, cos(a0) * out).addScaledVector(Z, sin(a0) * out), hue = rnd() < .22 ? [.42, .10, .30] : rnd() < .5 ? [1.05, 1.12, 1.25] : [1, 1, 1];
        for (let j = 0; j <= NJ; j++) { const t = j / NJ, husk = t < .30, R1 = husk ? mix(.004, .017, (t / .30) ** .7) : rad * sqrt(max(.02, 1 - ((t - .48) / .55) ** 4)), y = husk ? -hang * t / .30 : -hang - len * (t - .30) / .70; for (let i = 0; i <= NI; i++) { const a = i / NI * TAU, n = X.clone().multiplyScalar(cos(a)).addScaledVector(Z, sin(a)), p = c.clone().addScaledVector(n, R1 * (husk ? 1 + .25 * sin(a * 4 + e) : 1)).add(V(0, y, 0)); b.p.push(p.x, p.y, p.z); b.n.push(n.x, t > .9 ? -.8 : 0, n.z); b.u.push(i / NI + e, (husk ? 200 : 100) + (t - .30) * len / .70 * 100); b.c.push(...(husk ? [.55, .44, .26] : [.60 * hue[0], .36 * hue[1], .085 * hue[2]]).map((v) => v * k)); if (j < NJ && i < NI) { const r = o + j * (NI + 1) + i; b.i.push(r, r + 1, r + NI + 1, r + 1, r + NI + 2, r + NI + 1); } } } } };
      const f = frame(x, z, t), X = f.S, Z = f.F, C = { meat: [.13, .062, .042], fish: [.46, .19, .11], corn: [.62, .42, .12] }[kind];
      for (const s of [-1, 1]) for (const k of [-1, 1]) pole(f.at(s * 1.5, -.1, k * .75), f.at(s * 1.5, 2.05, -k * .16), .035, .025);
      const b = bag('flesh'); for (const [h, dz] of [[1.78, 0], [1.4, .2], [1.4, -.2]]) { pole(f.at(-1.75, h, dz), f.at(1.75, h + .04, dz), .025, .02); for (let i = 0; i < 15; i++) { const o = b.p.length / 3, c0 = f.at(-1.4 + i * .2 + R(-.04, .04), 0, dz), w = R(.05, .08), l = R(.32, .52), k = R(.7, 1.2), NJ = 14, NI = 6, a1 = i * 2.4 + h * 7, a2 = i * 5.1 + dz * 11, fish = kind === 'fish';
          if (kind === 'corn') { ears(b, c0.add(V(0, h - .02, 0)), X, Z, k, i * 7 + floor(h * 10 + dz * 20)); continue; }
          // plátek přehozený přes tyč: krátký konec vzadu, dlouhý vpředu, zkroucený, s nerovnými okraji
          for (let j = 0; j <= NJ; j++) { const t = j / NJ, s0 = t * (l + .13) - .10, wrap = clamp(s0 / .028, -PI / 2, PI / 2), y = s0 < -.044 ? s0 + .044 : s0 > .044 ? .044 - s0 : 0, z0 = s0 < 0 ? -1 : 1, body = max(0, s0) / l, wide = fish ? [.55, 1.05, 1.1, .85, .5, .22, .75][min(6, floor(body * 6.99))] : .78 + .22 * sin(t * 7 + a1) + .10 * sin(t * 19 + a2), tw = (.5 * sin(a1) + .35 * sin(t * 3 + a2)) * body;
            for (let q = 0; q <= NI; q++) { const v = q / NI - .5, e = 1 + .10 * sin(t * 31 + a1 + (v > 0 ? 3 : 0)), x = 2 * v * w * wide * e, bow = (.020 * cos(v * PI) + .008 * sin(v * 9 + t * 8 + a2)) * (.4 + body), p = c0.clone().addScaledVector(X, x * cos(tw)).addScaledVector(Z, .030 * sin(wrap) + bow * z0 + x * sin(tw) + .02 * sin(t * 4 + a1) * body).add(V(0, h + .024 * cos(wrap) + y - (q === 0 || q === NI ? 0 : .004), 0)), g = .82 + .25 * sin(v * 7 + a1 + t * 3); b.p.push(p.x, p.y, p.z); const nx = 2.2 * v * z0 + tw * .8; b.n.push(Z.x * z0 + X.x * nx, .15, Z.z * z0 + X.z * nx); b.u.push(i * 3 + v + .5, h * 7 + t * (l + .13) * 6 + i); b.c.push(C[0] * k * g, C[1] * k * g, C[2] * k * g); if (j < NJ && q < NI) { const r = o + j * (NI + 1) + q; b.i.push(r, r + 1, r + NI + 1, r + 1, r + NI + 2, r + NI + 1); } } } } }
      mark.push([x, z, 1.9, .9, t]);
    },
    /* loď: 'bark' březová kánoe, 'dugout' dlabaná, 'sea' velká mořská s vysokou přídí, 'plank' prkenná; 'skin' = kajak (vlastní tvar) */
    boat(x, z, t, kind = 'bark', k = 1) {
      if (kind === 'skin') return kayak(x, z, t, k);
      const fr = frame(x, z, t), [L, w, h, rise, m, tone] = { bark: [5, .95, .42, .32, 'birch', [1, .86, .68]], dugout: [6, .8, .46, .1, 'planks', [.8, .68, .55]], sea: [10, 1.5, .85, .95, 'planks', [.62, .52, .44]], plank: [6.5, 1.1, .6, .5, 'planks', [.95, .72, .52]] }[kind], tilt = R(-.1, .1);
      // trup kopíruje sklon břehu a mírně se do něj zaboří
      const e = L * .36 * k, g0 = height(x, z), [gp, gm, gr, gl] = [[0, e], [0, -e], [w * .4 * k, 0], [-w * .4 * k, 0]].map(([a, b]) => { const q = fr.at(a, 0, b); return height(q.x, q.z); }), lift = ((gp + gm) / 2 - g0) * .5 - .07 * k;
      const f = { at: (a, y, b) => fr.at(a, y + lift + (gp - gm) / 2 * b / e + (gr - gl) / (w * .8 * k) * a, b) };
      const S = (o) => (u, v) => { const q = v * 2 - 1, g = max(0, 1 - abs(q) ** 2.4) ** .7, a = (u - .5) * PI, up = rise * abs(q) ** 3.2, ww = (w / 2 + o) * g * k; return f.at(sin(a) * ww + tilt * .1, up * k + h * k * (1 - cos(a) ** 1.4) - (o < 0 ? o : 0) + .04, q * L / 2 * k); };
      sheet(m, 14, 34, S(0), { tone, size: 1.3, flip: true }); sheet(m, 14, 34, S(-.035), { tone: tone.map((v) => v * .62), size: 1.3 }); for (const s of [0, 1]) rod('bark', step(24).map((v) => S(.01)(s, v)), .022 * k, .022 * k, .9, 6); for (const q of [-.5, 0, .5]) pole(S(0)(.03, .5 + q * .5), S(0)(.97, .5 + q * .5), .025, .025, .9);
      mark.push([x, z, w * k, L * .52 * k, t]);
    },
    /* hliněná nádoba stavěná z válečků: oblé dno, břicho, zúžené hrdlo a vyhnutý okraj; dole začazená od ohně */
    pot(x, z, k = 1, tone = [.75, .48, .32]) {
      const f = frame(x, z, 0), O = [[.02, 0], [.11, .008], [.178, .045], [.222, .11], [.240, .185], [.232, .255], [.198, .315], [.160, .352], [.146, .378], [.152, .398], [.176, .418], [.186, .424], [.180, .430], [.166, .420], [.140, .392], [.136, .36]], n = O.length - 1;
      const P = (v) => { const g = v * n, i = min(n - 1, floor(g)), t = g - i, q = (e, c) => O[clamp(i + e, 0, n)][c], C = (c) => .5 * (2 * q(0, c) + (q(1, c) - q(-1, c)) * t + (2 * q(-1, c) - 5 * q(0, c) + 4 * q(1, c) - q(2, c)) * t * t + (3 * q(0, c) - q(-1, c) - 3 * q(1, c) + q(2, c)) * t ** 3); return [C(0) * k, C(1) * k]; };
      sheet('ware', 40, 45, (u, v) => { const [r, y] = P(v), a = u * TAU, w = 1 + .012 * sin(a * 2 + x) + .006 * sin(y * 90 / k + a); return f.at(sin(a) * r * w, y, cos(a) * r * w); }, { wrap: true, size: .5, tone: (u, v) => { const [, y] = P(v), s = .34 + .66 * smooth(.02, .20 + .05 * sin(u * TAU * 3 + z), y / k); return tone.map((c) => c * s); } });
      sheet('dark', 20, 1, (u, v) => f.at(sin(u * TAU) * .14 * k * v, .37 * k, cos(u * TAU) * .14 * k * v), { tone: .012 });
    },
    basket(x, z, k = 1) { const f = frame(x, z, 0); sheet('mat', 40, 8, (u, v) => f.at(sin(u * TAU) * k * mix(.16, .25, v ** .8), v * .3 * k, cos(u * TAU) * k * mix(.16, .25, v ** .8)), { wrap: true, size: .4, tone: [.8, .66, .5] }); sheet('dark', 40, 1, (u, v) => f.at(sin(u * TAU) * .24 * k * v, .25 * k, cos(u * TAU) * .24 * k * v), { tone: .03 }); },
    /* přístřešek z kůlů s chrastím na střeše */
    shade(x, z, t, k = 1, palm = false) { const f = frame(x, z, t), w = 3.4 * k, d = 2.6 * k, h = 2.15; for (const s of [-1, 0, 1]) for (const q of [-1, 1]) pole(f.ground(s * w / 2, q * d / 2).add(V(0, -.2, 0)), f.at(s * w / 2 + R(-.05, .05), h, q * d / 2), .065, .055, .85); for (const q of [-1, 1]) pole(f.at(-w / 2 - .3, h + .05, q * d / 2), f.at(w / 2 + .3, h + .05, q * d / 2), .055, .05, .8); for (let i = 0; i < 12; i++) pole(f.at(mix(-w / 2, w / 2, i / 11), h + .13, -d / 2 - .35), f.at(mix(-w / 2, w / 2, i / 11) + R(-.1, .1), h + .13, d / 2 + .35), .03, .025, .8, 5); const S = (u, v) => f.at((u - .5) * (w + .7), h + .2 + .05 * sin(u * 9), (.5 - v) * (d + .9)); sheet('thatch', 10, 8, S, { tone: [.5, .42, .3] }); sheet('dark', 4, 4, (u, v) => S(u, v).add(V(0, -.05, 0)), { tone: [.020, .0135, .008], flip: true }); shag(S, 6, ceil(w * 7), .8, { tone: palm ? [.8, .72, .5] : [.78, .66, .46], out: .35, vary: .4 }); shag((u, v) => S(u, 1 - v), 1, ceil(w * 7), .5, { tone: [.7, .6, .42], out: .1 }); mark.push([x, z, w * .6, d * .7, t]); },
    /* řada zašpičatělých kůlů kolem vesnice */
    palisade(pts, h = 3.6) { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = floor(Math.hypot(a[0] - b[0], a[1] - b[1]) / .29); for (let j = 0; j < n; j++) { const x = mix(a[0], b[0], j / n) + R(-.05, .05), z = mix(a[1], b[1], j / n) + R(-.05, .05), y = height(x, z), H = h * R(.9, 1.08), r = R(.085, .125), t = R(.6, .95), l = R(-.09, .09); rod('bark', [V(x, y - .2, z), V(x + l * .5, y + H * .5, z), V(x + l, y + H - .32, z)], r, r * .88, [t, t * .86, t * .7], 7, 1.2); rod('logs2', [V(x + l, y + H - .33, z), V(x + l, y + H, z)], r * .86, .012, [t * 1.1, t * .92, t * .7], 7, 1.2); } } },
    /* sýpka na nohách, kukuřičný seník */
    crib(x, z, t, roof = 'thatch') { const f = frame(x, z, t); for (const s of [-1, 1]) for (const q of [-1, 1]) pole(f.at(s * .75, -.2, q * .6), f.at(s * .75, 1.25, q * .6), .08, .07, .8); for (let i = 0; i < 9; i++) for (const q of [-1, 1]) { rod('logs2', [f.at(-.95, 1.3 + i * .13, q * .7), f.at(.95, 1.3 + i * .13, q * .7)], .06, .06, [.85, .72, .56], 6, 1.4); rod('logs2', [f.at(q * .85, 1.36 + i * .13, -.8), f.at(q * .85, 1.36 + i * .13, .8)], .06, .06, [.85, .72, .56], 6, 1.4); } const S = (u, v) => { const a = -u * TAU + PI / 4, c = pow(cos(a), .3), s = pow(sin(a), .3); return f.at(c * mix(1.25, .1, v), 2.35 + v * .95, s * mix(1.1, .02, v)); }; sheet('thatch', 40, 6, S, { tone: [.5, .43, .3], wrap: true }); shag(S, 5, 44, .55, {}); mark.push([x, z, 1.1, 1, t]); },
    /* zeď terasy nebo zahrádky z plochých kamenů */
    /* suchá zídka: jednotlivé ploché kameny kladené na sebe, nahoře nerovná a místy vypadlá; za nimi tmavé jádro, aby nebylo vidět skrz */
    wall(pts, h = .7, w = .45, k = 'stones', tint = 1) {
      const T = Array.isArray(tint) ? tint : [tint, tint, tint], long = pts.map((p, i) => i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), all = long.reduce((a, b) => a + b, 0), ph = rand() * 9; let past = 0;
      const top = (q) => h * (.93 + .06 * sin(q * 1.7 + ph) + .05 * sin(q * 4.3 + ph * 2)) * mix(.55, 1, smooth(0, .8, min(q, all - q)));
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1], pts[i]], L = long[i], D = V((b[0] - a[0]) / L, 0, (b[1] - a[1]) / L), N = V(-D.z, 0, D.x), at = (q, o) => { const x = a[0] + D.x * q + N.x * o, z = a[1] + D.z * q + N.z * o; return V(x, height(x, z), z); }, near = N.x * (a[0] + b[0]) + N.z * (a[1] + b[1]) < 0 ? 1 : -1;          // kamera stojí uprostřed scény: pečlivě jen ta strana, kterou je vidět
        const P = [[w * .30, -.3], [w * .30, .5], [w * .24, .86], [-w * .24, .86], [-w * .30, .5], [-w * .30, -.3]];
        sheet('soil', max(2, ceil(L * 2)), 5, (u, v) => { const [o, y] = P[Math.round(v * 5)], p = at(u * L, o); p.y += y * (y > 0 ? top(past + u * L) : 1); return p; }, { size: 1.4, tone: T.map((c) => c * .38), flip: true });
        for (const side of [near, -near]) { let y = -.05; const big = side === near ? 1 : 1.7; while (y < h * 1.04) {
          const t = R(.05, .135) * (h > 1 ? 1.25 : 1) * big; let q = -w * .3;
          while (q < L + w * .2) { const l = (rand() < .22 ? R(.09, .16) : R(.18, .50)) * (h > 1 ? 1.2 : 1) * big, c = q + l / 2, m = top(past + clamp(c, 0, L)); if (y + t * .55 < m) { const cap = y + t * 1.5 > m, d = cap ? w * R(.82, 1.02) : w * R(.42, .6), p = at(clamp(c, -w * .2, L + w * .2), side * (cap ? R(-.03, .03) : w * .5 - d * .5 + R(-.025, .02)));
              if (!cap || side === near) { const X = at(c + .1, 0).sub(at(c - .1, 0)).normalize(), Z = N.clone(), Y = Z.clone().cross(X).normalize(); X.applyAxisAngle(Y, R(-.10, .10)); X.applyAxisAngle(Z, R(-.07, .07)); Z.copy(X).cross(Y).normalize(); p.y += y + t / 2; slabStone(p, X, Y, Z, l * R(.96, 1.06), t * R(.98, 1.2), d, T); } }
            q += l; }
          y += t * .97; } }
        past += L;
      }
    },
    log(x, z, t, L = 3.4, r = .22) { const f = frame(x, z, t); rod('bark', step(8).map((q) => f.at((q - .5) * L, r * .75 + .03 * sin(q * 9), .05 * sin(q * 5))), r, r * .8, [.85, .76, .66], 12, 1.4); mark.push([x, z, L * .5, r * 1.4, t]); },
  };
  return { build, props, bags, smoke, mark, turf, sod, pole, sheet, rod, shag };
}
