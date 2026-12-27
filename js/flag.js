/* Vlajka na stožáru: látka je síť bodů, na které v každém okamžiku působí vítr, tíha a napětí tkaniny.
   Vzor je „ušitý“ kódem: vlněné pruhy se švy a stehy, bavlněné hvězdy, plátěný lem, roztřepený okraj.
   Vlajky stojí jen tam, kde je v té době a na tom místě doložil pramen (viz FLAGS v scripts/build_scenes.py). */
const { sin, cos, floor, min, max, sqrt, abs, PI, hypot, round } = Math;
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => max(a, min(b, v));

/* ---------- vzory ---------- */
const RED = [122, 28, 32], BLUE = [29, 38, 70], WHITE = [210, 199, 175], LINEN = [205, 190, 160];
// řady hvězd: 33 podle vlajky z let 1859–1861 (7-7-5-7-7), 15 v pěti střídavě posunutých řadách
const KINDS = {
  us33: { ratio: 1.62, stripes: 13, canton: [.41, 7], rows: [7, 7, 5, 7, 7], size: .30 },
  us15: { ratio: 1.45, stripes: 15, canton: [.44, 8], rows: [3, 3, 3, 3, 3], stagger: 1, size: .36 },
  gb1707: { ratio: 1.6 },
};
const noise = (() => { const P = new Float32Array(65536); let s = 7; for (let i = 0; i < 65536; i++) { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; P[i] = ((s ^ s >>> 13) >>> 0) / 4294967296; } return (x, y) => { const a = floor(x), b = floor(y); let f = x - a, g = y - b; f *= f * (3 - 2 * f); g *= g * (3 - 2 * g); const q = (i, j) => P[(i & 255) + ((j & 255) << 8)]; return mix(mix(q(a, b), q(a + 1, b), f), mix(q(a, b + 1), q(a + 1, b + 1), f), g); }; })();

function paint(kind, wide, rand) {
  const K = KINDS[kind], W = wide, H = round(W / K.ratio / 4) * 4, k = W / 2048, c = document.createElement('canvas'); c.width = W; c.height = H;
  const bump = document.createElement('canvas'); bump.width = W; bump.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }), y = bump.getContext('2d', { willReadFrequently: true }), css = (v, t = 1) => `rgb(${v.map((q) => round(clamp(q * t, 0, 255))).join()})`;
  const head = 46 * k, fill = (v, a, b, w, h, t = 1) => { x.fillStyle = css(v, t); x.fillRect(a, b, w, h); };
  y.fillStyle = '#808080'; y.fillRect(0, 0, W, H);
  // plochý šev: přeložený pruh látky, dvě řady stehů a stín pod hranou
  const seam = (x0, y0, x1, y1, w = 13 * k) => {
    const l = hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l;
    x.save(); x.lineCap = 'butt'; x.strokeStyle = 'rgba(24,12,6,.17)'; x.lineWidth = w; line(x, x0, y0, x1, y1); x.strokeStyle = 'rgba(20,10,5,.42)'; x.lineWidth = 2.2 * k; line(x, x0 + nx * w / 2, y0 + ny * w / 2, x1 + nx * w / 2, y1 + ny * w / 2);
    x.setLineDash([7 * k, 4.5 * k]); x.lineWidth = 1.9 * k; for (const s of [-1, 1]) { const o = s * w * .32; x.strokeStyle = 'rgba(238,226,200,.62)'; line(x, x0 + nx * o, y0 + ny * o, x1 + nx * o, y1 + ny * o); } x.restore();
    y.save(); y.strokeStyle = '#a8a8a8'; y.lineWidth = w; line(y, x0, y0, x1, y1); y.setLineDash([7 * k, 4.5 * k]); y.lineWidth = 2.6 * k; y.strokeStyle = '#6c6c6c'; for (const s of [-1, 1]) { const o = s * w * .32; line(y, x0 + nx * o, y0 + ny * o, x1 + nx * o, y1 + ny * o); } y.restore();
  };
  const line = (g, a, b, d, e) => { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); };
  const star = (g, cx, cy, r, turn, wob) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + turn + i * PI / 5, q = (i % 2 ? r * .39 : r) * (1 + wob[i]); g[i ? 'lineTo' : 'moveTo'](cx + cos(a) * q, cy + sin(a) * q); } g.closePath(); };
  if (kind === 'gb1707') {
    /* Union Flag 1707–1801: bílý ondřejský kříž na modré a přes něj červený svatojiřský s bílým lemem, ještě bez červených šikmých pruhů */
    fill(BLUE, 0, 0, W, H); const cx = head + (W - head) / 2, cy = H / 2, d = H * .2, L = hypot(W, H), a = Math.atan2(H, W - head);
    x.save(); x.beginPath(); x.rect(head, 0, W - head, H); x.clip(); x.strokeStyle = css(WHITE); x.lineWidth = d; line(x, cx - cos(a) * L, cy - sin(a) * L, cx + cos(a) * L, cy + sin(a) * L); x.strokeStyle = css(WHITE, .98); line(x, cx - cos(a) * L, cy + sin(a) * L, cx + cos(a) * L, cy - sin(a) * L); x.restore();
    for (const s of [-1, 1]) for (const o of [-1, 1]) { const ox = -sin(a) * d / 2 * o * s, oy = cos(a) * d / 2 * o; seam(cx - cos(a) * L + ox, cy - s * sin(a) * L + oy, cx + cos(a) * L + ox, cy + s * sin(a) * L + oy, 11 * k); }
    const r = H * .2, w = H * .067; fill(WHITE, cx - r / 2 - w, 0, r + 2 * w, H); fill(WHITE, head, cy - r / 2 - w, W, r + 2 * w); fill(RED, cx - r / 2, 0, r, H); fill(RED, head, cy - r / 2, W, r, 1); y.fillStyle = '#808080'; y.fillRect(cx - r / 2 - w, 0, r + 2 * w, H); y.fillRect(head, cy - r / 2 - w, W, r + 2 * w);
    for (const s of [-1, 1]) { const e = r / 2 + w; for (const q of [-1, 1]) { const m = cx + q * e, z = cy + s * e; seam(q < 0 ? head : m, z, q < 0 ? m : W, z); seam(m, s < 0 ? 0 : z, m, s < 0 ? z : H); const m2 = cx + q * r / 2, z2 = cy + s * r / 2; seam(q < 0 ? head : m2, z2, q < 0 ? m2 : W, z2, 10 * k); seam(m2, s < 0 ? 0 : z2, m2, s < 0 ? z2 : H, 10 * k); } }
  } else {
    const n = K.stripes, h = H / n, cw = head + (W - head) * K.canton[0], ch = h * K.canton[1];
    for (let i = 0; i < n; i++) fill(i % 2 ? WHITE : RED, 0, i * h, W, h + 1, .95 + rand() * .1);
    fill(BLUE, 0, 0, cw, ch); for (let i = 1; i < n; i++) seam(i * h < ch - 2 ? cw : head, i * h, W, i * h); seam(head, ch, cw, ch, 15 * k); seam(cw, 0, cw, ch, 15 * k);
    // každý vlněný pás je sešitý z více kusů
    for (let i = 0; i < n; i++) if (rand() < .4) { const q = mix(i * h < ch ? cw + 160 * k : head + 200 * k, W - 160 * k, rand()); seam(q, i * h + 8 * k, q, (i + 1) * h - 8 * k, 9 * k); }
    const rows = K.rows, m = max(...rows), R = min(ch / rows.length, (cw - head) / (m + (K.stagger ? .5 : 0))) * (K.size + .1);
    rows.forEach((q, j) => { for (let i = 0; i < q; i++) {
      const s = K.stagger ? (j % 2 ? .25 : -.25) : 0, X = head + (cw - head) * ((i + .5 + s) / m + (m - q) / 2 / m) + (rand() - .5) * 7 * k, Y = ch * (j + .5) / rows.length + (rand() - .5) * 7 * k, t = (rand() - .5) * .16, wob = Array.from({ length: 10 }, () => (rand() - .5) * .07);
      x.save(); x.shadowColor = 'rgba(4,6,16,.75)'; x.shadowBlur = 5 * k; x.shadowOffsetY = 1.5 * k; star(x, X, Y, R, t, wob); x.fillStyle = css(WHITE, 1.03); x.fill(); x.restore();
      star(x, X, Y, R * .87, t, wob); x.setLineDash([5 * k, 3.6 * k]); x.lineWidth = 1.7 * k; x.strokeStyle = 'rgba(112,92,62,.72)'; x.stroke(); x.setLineDash([]);
      star(y, X, Y, R, t, wob); y.fillStyle = '#a2a2a2'; y.fill(); star(y, X, Y, R * .87, t, wob); y.setLineDash([5 * k, 3.6 * k]); y.lineWidth = 2.6 * k; y.strokeStyle = '#707070'; y.stroke(); y.setLineDash([]);
    } });
  }
  /* plátěný lem s obšitými dírkami, na opačném konci dvojitá obruba */
  fill(LINEN, 0, 0, head, H); seam(head, 0, head, H, 12 * k); y.fillStyle = '#b0b0b0'; y.fillRect(0, 0, head, H); seam(W - 16 * k, 0, W - 16 * k, H, 10 * k); for (const q of [6, H / k - 6]) seam(head, q * k, W, q * k, 8 * k);
  for (const q of [.035, .5, .965]) { x.beginPath(); x.arc(head * .5, H * q, 13 * k, 0, 7); x.lineWidth = 7 * k; x.strokeStyle = '#a58f66'; x.stroke(); x.fillStyle = '#1c1510'; x.beginPath(); x.arc(head * .5, H * q, 9 * k, 0, 7); x.fill(); }
  /* tkanina po nitkách: plátnová vazba, silnější příze, vybledlá a zaprášená místa, roztřepený volný okraj */
  const I = x.getImageData(0, 0, W, H), P = I.data, B = y.getImageData(0, 0, W, H), Q = B.data, warp = new Float32Array(W), weft = new Float32Array(H);
  for (let i = 0; i < W; i++) warp[i] = (rand() - .5) * .10 + (rand() < .012 ? .10 : 0); for (let i = 0; i < H; i++) weft[i] = (rand() - .5) * .12 + (rand() < .014 ? .12 : 0);
  const fray = new Float32Array(H); for (let j = 0; j < H; j++) fray[j] = 3 * k + 16 * k * noise(j / (21 * k), 3.3) ** 2 + 7 * k * noise(j / (3 * k), 9.1) * noise(j / (60 * k), 40);
  for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o += 4) {
    const u = i / W, v = j / H, over = (i + j) & 1 ? 1 : -1, lin = 1 + over * .035 + (over > 0 ? weft[j] : warp[i]) * .8, soot = noise(u * 7 + 3, v * 5 + 8) * .6 + noise(u * 23, v * 17) * .4, fade = .055 * u + .05 * noise(u * 3, v * 2 + 20), edge = min(j, H - j) / (30 * k), g = lin * (.90 + .17 * soot) * (edge < 1 ? .9 + .1 * edge : 1);
    const L = P[o] * .3 + P[o + 1] * .6 + P[o + 2] * .1, f = fade + .05; P[o] = mix(P[o], L * .8 + 44, f) * g; P[o + 1] = mix(P[o + 1], L * .8 + 38, f) * g; P[o + 2] = mix(P[o + 2], L * .8 + 26, f) * g * .985;
    const end = W - i - fray[j]; P[o + 3] = end < 0 ? 0 : 255; const b = clamp(Q[o] + over * 9 + (over > 0 ? weft[j] : warp[i]) * 160, 0, 255); Q[o] = Q[o + 1] = Q[o + 2] = b;
  }
  x.putImageData(I, 0, 0); y.putImageData(B, 0, 0); return [c, bump, K.ratio];
}

/* ---------- látka ---------- */
export function flag(T, { spec, mast, add, std, tune, keep, rand, lite, still, aniso }) {
  const [art, bump, ratio] = paint(spec.k, lite ? 2048 : 3072, rand), W = spec.w, H = W / ratio, nx = lite ? 40 : 60, ny = lite ? 24 : 36, N = (nx + 1) * (ny + 1), dx = W / nx, dy = H / ny, WIND = [.94, .34];
  const skin = (c, srgb) => { const t = keep(new T.CanvasTexture(c)); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t; };
  const g = new T.PlaneGeometry(1, 1, nx, ny), P = g.attributes.position.array, O = new Float32Array(N * 3), F = new Float32Array(N * 3), at = (i, j) => j * (nx + 1) + i;
  // horní roh lemu je přivázaný kousek pod špičkou žerdi, lem se mírně prověsí mezi úvazy
  const top = mast.at(spec.h - .12), low = mast.at(spec.h - .12 - H), side = mast.r + .045, hoist = (j) => { const t = j / ny, s = .02 * sin(t * PI * 2) ** 2; return [mix(top.x, low.x, t) + WIND[0] * (side + s), mix(top.y, low.y, t), mix(top.z, low.z, t) + WIND[1] * (side + s)]; };
  for (let j = 0; j <= ny; j++) { const [a, b, c] = hoist(j); for (let i = 0; i <= nx; i++) { const q = at(i, j) * 3, s = i / nx; P[q] = O[q] = a + WIND[0] * i * dx * .97 - WIND[1] * .12 * sin(s * 9); P[q + 1] = O[q + 1] = b - .1 * s * s; P[q + 2] = O[q + 2] = c + WIND[1] * i * dx * .97 + WIND[0] * .12 * sin(s * 9); } }
  /* vazby: osnova a útek (skoro nepružné), úhlopříčky a tuhost v ohybu; jdou od žerdi ven, proto stačí málo průchodů */
  const A = [], C = [], D = [], S = [], tie = (a, b, l, s) => { A.push(a * 3); C.push(b * 3); D.push(l); S.push(s); }, dd = hypot(dx, dy);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const a = at(i, j); if (i) tie(at(i - 1, j), a, dx, 1); if (j) tie(at(i, j - 1), a, dy, 1); if (i && j) { tie(at(i - 1, j - 1), a, dd, .35); tie(at(i - 1, j), at(i, j - 1), dd, .35); } if (i > 1) tie(at(i - 2, j), a, dx * 2, .09); if (j > 1) tie(at(i, j - 2), a, dy * 2, .09); }
  const m = A.length, fixed = (q) => q / 3 % (nx + 1) === 0; const pin = Uint8Array.from({ length: N }, (_, i) => +fixed(i * 3)), step = 1 / 90; let time = 40 + rand() * 60, debt = 0;
  // stejné poryvy jako v trávě, jen přepočítané pro tohle místo
  const air = (t) => { const a = noise((top.x - .94 * t * 5.2) * .05 + 60, (top.z - .34 * t * 5.2) * .075 + 60), b = noise((top.x - .94 * t * 7.6) * .17 + 90, (top.z - .34 * t * 7.6) * .17 + 90), e = clamp((a * .72 + b * .28 - .24) / .56, 0, 1); return 3.4 + 4.2 * e * e * (3 - 2 * e) + .7 * b; };
  function advance() {
    time += step; const speed = air(time), veer = .16 * sin(time * .37) + .22 * (noise(time * .5, 7) - .5), wx = WIND[0] * cos(veer) - WIND[1] * sin(veer), wz = WIND[1] * cos(veer) + WIND[0] * sin(veer), press = 3.1, h2 = step * step;
    for (let j = 0; j <= ny; j++) for (let i = 1; i <= nx; i++) {
      const o = at(i, j), q = o * 3, l = (o - 1) * 3, r = (i < nx ? o + 1 : o) * 3, u = (j ? o - nx - 1 : o) * 3, d = (j < ny ? o + nx + 1 : o) * 3;
      const ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[d] - P[u], by = P[d + 1] - P[u + 1], bz = P[d + 2] - P[u + 2]; let X = ay * bz - az * by, Y = az * bx - ax * bz, Z = ax * by - ay * bx; const n = 1 / (sqrt(X * X + Y * Y + Z * Z) + 1e-9); X *= n; Y *= n; Z *= n;
      const vx = (P[q] - O[q]) / step, vy = (P[q + 1] - O[q + 1]) / step, vz = (P[q + 2] - O[q + 2]) / step, s = i * dx, e = i / nx;
      // víry odtržené za žerdí běží po látce a rozvlní ji
      const swirl = speed * (.34 + 1.05 * e) * ((noise(s * 2.3 - time * speed * 1.25, j * dy * .55 + s * .5 + 11) - .5) * 1.7 + (noise(s * 5.1 - time * speed * 2.6, j * dy * 1.3 + 31) - .5) * .7), lift = speed * .16 * (noise(s * 1.7 - time * speed, j * dy * 1.7 + 50) - .5);
      const ux = wx * speed - wz * swirl - vx, uy = lift - vy, uz = wz * speed + wx * swirl - vz, f = (ux * X + uy * Y + uz * Z), p = press * f * min(9, abs(f) + 1), t = 1.75 + .8 * e;
      F[q] = X * p + ux * t; F[q + 1] = Y * p + uy * t - 9.81; F[q + 2] = Z * p + uz * t;
    }
    for (let o = 0; o < N; o++) { if (pin[o]) continue; const q = o * 3; for (let c = 0; c < 3; c++) { const v = P[q + c], w = clamp((v - O[q + c]) * .986, -.11, .11); O[q + c] = v; P[q + c] = v + w + clamp(F[q + c], -260, 260) * h2; } }
    for (let e = 0; e < 5; e++) for (let i = 0; i < m; i++) {
      const a = A[i], b = C[i], X = P[b] - P[a], Y = P[b + 1] - P[a + 1], Z = P[b + 2] - P[a + 2], l = sqrt(X * X + Y * Y + Z * Z) + 1e-9, D0 = D[i]; if (S[i] < .1 && l > D0 * .99) continue;
      const w = (l - D0) / l * S[i], pa = pin[a / 3], pb = pin[b / 3]; if (pa && pb) continue; const ka = pa ? 0 : pb ? 1 : .5, kb = pb ? 0 : pa ? 1 : .5; P[a] += X * w * ka; P[a + 1] += Y * w * ka; P[a + 2] += Z * w * ka; P[b] -= X * w * kb; P[b + 1] -= Y * w * kb; P[b + 2] -= Z * w * kb;
    }
  }
  const settle = () => { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); };
  for (let i = 0; i < 260; i++) advance(); settle();
  const cloth = tune(std({ map: skin(art, true), bumpMap: skin(bump), bumpScale: 1.4, side: T.DoubleSide, roughness: .95, alphaTest: .5 }), { through: .22 }); cloth.alphaToCoverage = true;
  const o = add(g, cloth, true, false); o.frustumCulled = false; o.userData.flag = spec.k;
  return { mesh: o, update(dt) { if (still) return; debt = min(debt + dt, .07); if (debt < step) return; while (debt >= step) { advance(); debt -= step; } settle(); } };
}
