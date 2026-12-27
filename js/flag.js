/* Vlajka na stožáru: látka je síť bodů, na které v každém okamžiku působí vítr, tíha a napětí tkaniny.
   Vzory jsou dnešní vlajky národů, které jsou prokazatelně volné dílo a nemají úřední pečeť (viz FLAGS v scripts/build_scenes.py
   a CREDITS v js/legal.js). Jsou „ušité“ kódem: našité díly s hustým obšitím, plátěný lem, tkanina po nitkách. */
const { sin, cos, floor, min, max, sqrt, abs, PI, hypot, round } = Math, TAU = PI * 2;
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => max(a, min(b, v));

/* ---------- vzory ---------- */
const LINEN = [222, 214, 196];
// box = rozměr předlohy, field = barva látky, parts = našité díly [barva, tvar, šířka čáry (jen obrys)]
const KINDS = {
  // Hiawathův pás: čtyři čtverce a strom míru uprostřed
  iroquois: { box: [360, 216], field: [64, 42, 134], parts: [[[238, 236, 230], 'M0 103H24V85H64V103H101V80H141V121H219V80H259V103H296V85H336V103H360V113H336V130H296V113H259V136H219V131H141V136H101V113H64V130H24V113H0ZM34 95V120H54V95ZM111 90V126H131V90ZM229 90V126H249V90ZM306 95V120H326V95Z'], [[238, 236, 230], 'm179.21687 67.519005-.12213 4.597155h-2.279v5.667856h-1.9668l.12488 5.431694h-2.27901v5.397958l-2.02923.067474.21853 5.36422h-2.27901v4.959373l-1.93558-.033737-.12488 5.904012h-1.99802l-.03121 4.92564h-1.37365v5.66786h-2.52875l.31219 21.76051 2.21656-.06748.03122 5.63413h1.34243l.03121 5.43169h1.99802v5.83654h10.05257l.90535 19.53386h5.68189l.43706-19.53386h10.02135v-5.83654h1.99802l.06244-5.43169h1.3112l.03122-5.63413 2.21656.06748.31219-21.76051h-2.52875v-5.66786h-1.34242l-.03123-4.92564h-2.02923l-.12488-5.904012-1.93558.033737v-4.959373h-2.27901l.24976-5.36422-2.06046-.067474V83.21571h-2.27901l.12488-5.431694h-1.9668V72.11616h-2.279v-4.520789h-.03121z']] },
  // Jitřenka: starý znak hvězdy, dva čtverce na špičce a čtyři ramena
  cheyenne: { box: [360, 216], field: [38, 82, 160], parts: [[[236, 235, 230], 'M180 43L207.55 70.55L244.05 34.05L253.95 43.95L217.45 80.45L245 108L217.45 135.55L253.95 172.05L244.05 181.95L207.55 145.45L180 173L152.45 145.45L115.95 181.95L106.05 172.05L142.55 135.55L115 108L142.55 80.45L106.05 43.95L115.95 34.05L152.45 70.55ZM180 62L134 108L180 154L226 108Z']] },
  // sedm pruhů (prostřední je poloviční) a bílý trojúhelník s kruhem
  arapaho: { box: [360, 216], field: [236, 232, 222], parts: [[[168, 30, 34], 'M0 0.00H360V33.23H0ZM0 182.77H360V216.00H0Z'], [[24, 22, 25], 'M0 66.46H360V99.69H0ZM0 116.31H360V149.54H0Z'], [[24, 22, 25], 'M0 0L105 108L0 216Z'], [[236, 232, 222], 'M0 10L95 108L0 206Z'], [[168, 30, 34], 'M5 106A33 33 0 0 1 71 106Z'], [[24, 22, 25], 'M5 110A33 33 0 0 0 71 110Z']] },
};
const noise = (() => { const P = new Float32Array(65536); let s = 7; for (let i = 0; i < 65536; i++) { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; P[i] = ((s ^ s >>> 13) >>> 0) / 4294967296; } return (x, y) => { const a = floor(x), b = floor(y); let f = x - a, g = y - b; f *= f * (3 - 2 * f); g *= g * (3 - 2 * g); const q = (i, j) => P[(i & 255) + ((j & 255) << 8)]; return mix(mix(q(a, b), q(a + 1, b), f), mix(q(a, b + 1), q(a + 1, b + 1), f), g); }; })();

export const shape = (kind) => KINDS[kind].box[0] / KINDS[kind].box[1];
function paint(kind, wide, rand) {
  const K = KINDS[kind], ratio = K.box[0] / K.box[1], W = wide, H = round(W / ratio / 4) * 4, k = W / 2048, c = document.createElement('canvas'); c.width = W; c.height = H;
  const bump = document.createElement('canvas'); bump.width = W; bump.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }), y = bump.getContext('2d', { willReadFrequently: true }), css = (v, t = 1) => `rgb(${v.map((q) => round(clamp(q * t, 0, 255))).join()})`;
  const head = 46 * k, fill = (v, a, b, w, h, t = 1) => { x.fillStyle = css(v, t); x.fillRect(a, b, w, h); };
  y.fillStyle = '#808080'; y.fillRect(0, 0, W, H);
  const line = (g, a, b, d, e) => { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); };
  // plochý šev: přeložený pruh látky, dvě řady stehů a stín pod hranou
  const seam = (x0, y0, x1, y1, w = 13 * k) => {
    const l = hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l;
    x.save(); x.lineCap = 'butt'; x.strokeStyle = 'rgba(10,8,14,.12)'; x.lineWidth = w; line(x, x0, y0, x1, y1); x.strokeStyle = 'rgba(10,8,14,.34)'; x.lineWidth = 2 * k; line(x, x0 + nx * w / 2, y0 + ny * w / 2, x1 + nx * w / 2, y1 + ny * w / 2);
    x.setLineDash([7 * k, 4.5 * k]); x.lineWidth = 1.7 * k; for (const s of [-1, 1]) { const o = s * w * .32; x.strokeStyle = 'rgba(240,236,226,.42)'; line(x, x0 + nx * o, y0 + ny * o, x1 + nx * o, y1 + ny * o); } x.restore();
    y.save(); y.strokeStyle = '#a8a8a8'; y.lineWidth = w; line(y, x0, y0, x1, y1); y.setLineDash([7 * k, 4.5 * k]); y.lineWidth = 2.6 * k; y.strokeStyle = '#6c6c6c'; for (const s of [-1, 1]) { const o = s * w * .32; line(y, x0 + nx * o, y0 + ny * o, x1 + nx * o, y1 + ny * o); } y.restore();
  };
  // vzor se roztáhne na látku za lemem
  const sx = (W - head) / K.box[0], sy = H / K.box[1], u = 1 / sy; fill(K.field, 0, 0, W, H);
  for (const [col, d, w] of K.parts) {
    const path = new Path2D(d); for (const g of [x, y]) { g.save(); g.translate(head, 0); g.scale(sx, sy); g.lineJoin = 'round'; g.lineCap = 'butt'; }
    if (w) { x.strokeStyle = css(col); x.lineWidth = w; x.stroke(path); y.strokeStyle = '#9c9c9c'; y.lineWidth = w; y.stroke(path); }
    else {
      // hustě obšitý okraj: krátké stehy napříč hranou, pod nimi jemný stín
      x.strokeStyle = 'rgba(8,6,14,.30)'; x.lineWidth = 15 * k * u; x.stroke(path); x.fillStyle = css(col); x.fill(path, 'evenodd');
      x.strokeStyle = css(col, .80); x.lineWidth = 11 * k * u; x.stroke(path); x.setLineDash([2.7 * k * u, 1.5 * k * u]); x.strokeStyle = css(col, 1.04); x.lineWidth = 10.5 * k * u; x.stroke(path);
      y.fillStyle = '#929292'; y.fill(path, 'evenodd'); y.strokeStyle = '#a0a0a0'; y.lineWidth = 12 * k * u; y.stroke(path); y.setLineDash([2.7 * k * u, 1.5 * k * u]); y.strokeStyle = '#cfcfcf'; y.lineWidth = 9 * k * u; y.stroke(path);
    }
    x.restore(); y.restore();
  }
  /* plátěný lem s obšitými dírkami, na opačném konci dvojitá obruba */
  fill(LINEN, 0, 0, head, H); seam(head, 0, head, H, 12 * k); y.fillStyle = '#b0b0b0'; y.fillRect(0, 0, head, H); seam(W - 16 * k, 0, W - 16 * k, H, 10 * k); for (const q of [6, H / k - 6]) seam(head, q * k, W, q * k, 8 * k);
  for (const q of [.035, .5, .965]) { x.beginPath(); x.arc(head * .5, H * q, 13 * k, 0, 7); x.lineWidth = 7 * k; x.strokeStyle = '#a58f66'; x.stroke(); x.fillStyle = '#1c1510'; x.beginPath(); x.arc(head * .5, H * q, 9 * k, 0, 7); x.fill(); }
  /* tkanina po nitkách: plátnová vazba, silnější příze, vybledlá a zaprášená místa, roztřepený volný okraj */
  const I = x.getImageData(0, 0, W, H), P = I.data, B = y.getImageData(0, 0, W, H), Q = B.data, warp = new Float32Array(W), weft = new Float32Array(H);
  for (let i = 0; i < W; i++) warp[i] = (rand() - .5) * .10 + (rand() < .012 ? .10 : 0); for (let i = 0; i < H; i++) weft[i] = (rand() - .5) * .12 + (rand() < .014 ? .12 : 0);
  const fray = new Float32Array(H); for (let j = 0; j < H; j++) fray[j] = 2 * k + 5 * k * noise(j / (21 * k), 3.3) ** 2 + 3 * k * noise(j / (3 * k), 9.1);
  for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o += 4) {
    const u = i / W, v = j / H, over = (i + j) & 1 ? 1 : -1, lin = 1 + over * .035 + (over > 0 ? weft[j] : warp[i]) * .8, soot = noise(u * 7 + 3, v * 5 + 8) * .6 + noise(u * 23, v * 17) * .4, fade = .02 * u + .03 * noise(u * 3, v * 2 + 20), edge = min(j, H - j) / (30 * k), g = lin * (.95 + .08 * soot) * (edge < 1 ? .9 + .1 * edge : 1);
    const L = P[o] * .3 + P[o + 1] * .6 + P[o + 2] * .1, f = fade + .02; P[o] = mix(P[o], L * .8 + 44, f) * g; P[o + 1] = mix(P[o + 1], L * .8 + 40, f) * g; P[o + 2] = mix(P[o + 2], L * .8 + 34, f) * g;
    const end = W - i - fray[j]; P[o + 3] = end < 0 ? 0 : 255; const b = clamp(Q[o] + over * 9 + (over > 0 ? weft[j] : warp[i]) * 160, 0, 255); Q[o] = Q[o + 1] = Q[o + 2] = b;
  }
  x.putImageData(I, 0, 0); y.putImageData(B, 0, 0); return [c, bump, ratio];
}

/* ---------- látka ---------- */
/* Vlnění: vítr za žerdí odtrhává víry a ty po látce běží k volnému konci. Každá nit útku se proto skládá z krátkých úseků stejné délky,
   jen se mění jejich směr, takže se látka nikde nenatahuje. Poryv vlny zrychlí, zvětší a vlajku nadzvedne, v bezvětří klesne. */
export function flag(T, { spec, mast, add, std, tune, keep, rand, lite, lean, still, aniso }) {
  const [art, bump, ratio] = paint(spec.k, lean ? 1536 : lite ? 3072 : 4096, rand), W = spec.w, H = W / ratio, nx = lite ? 52 : 84, ny = lite ? 22 : 34, ds = W / nx, WIND = [.94, .34];
  const skin = (c, srgb) => { const t = keep(new T.CanvasTexture(c)); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t; };
  const g = new T.PlaneGeometry(1, 1, nx, ny), P = g.attributes.position.array;
  // horní roh lemu je přivázaný kousek pod špičkou žerdi, lem se mírně prověsí mezi úvazy
  const top = mast.at(spec.h - .12), low = mast.at(spec.h - .12 - H), side = mast.r + .045;
  const breeze = (t) => { const a = noise((top.x - .94 * t * 5.2) * .05 + 60, (top.z - .34 * t * 5.2) * .075 + 60), b = noise((top.x - .94 * t * 7.6) * .17 + 90, (top.z - .34 * t * 7.6) * .17 + 90), e = clamp((a * .72 + b * .28 - .24) / .56, 0, 1); return clamp(.10 + .82 * e * e * (3 - 2 * e) + .5 * (b - .5), .08, 1); };   // stejné poryvy jako v trávě, 0 až 1
  const phase = [rand() * TAU, rand() * TAU, rand() * TAU, rand() * TAU]; let time = 40 + rand() * 60, gust = breeze(time), power = gust, turn = 0;
  function pose(dt) {
    time += dt; const now = breeze(time); gust += (now - gust) * (1 - Math.exp(-dt * 2.6)); power += (now - power) * (1 - Math.exp(-dt * 1.3)); turn += ((noise(time * .23, 7) - .5) * .85 - turn) * (1 - Math.exp(-dt * 1.6));
    const speed = .95 + 1.75 * gust, L = W * (.80 - .14 * gust), k1 = TAU / L, k2 = k1 * 1.93, k3 = k1 * 3.7;           // rychlost vln v m/s a jejich délka
    phase[0] += dt * speed * k1; phase[1] += dt * speed * 1.16 * k2; phase[2] += dt * speed * 1.4 * k3; phase[3] += dt * (.5 + gust);
    const wide = .62 + .40 * power, sag = mix(.62, .10, sqrt(power)), lean = 1.5 + 1.1 * sin(phase[3] * .47), a0 = Math.atan2(WIND[1], WIND[0]) + turn * .55;
    let q = 0;
    for (let j = 0; j <= ny; j++) {
      const v = j / ny, tuck = .02 * sin(v * TAU) ** 2, a1 = a0; let x = mix(top.x, low.x, v) + cos(a1) * (side + tuck), y = mix(top.y, low.y, v), z = mix(top.z, low.z, v) + sin(a1) * (side + tuck);
      for (let i = 0; i <= nx; i++) {
        P[q] = x; P[q + 1] = y; P[q + 2] = z; q += 3; if (i === nx) break;
        const e = (i + .5) / nx, s = e * W, grow = e * (1.25 - .25 * e) * wide, drift = 1.5 * (noise(s * .7 - phase[0] * .34, v * 1.1 + 21) - .5);
        const h1 = s * k1 - phase[0] + v * lean + drift, h2 = s * k2 - phase[1] - v * 1.9 + drift * 1.7 + 1.3, h3 = s * k3 - phase[2] + v * 3.4 + 4 * noise(s * 1.3 - phase[0] * .5, v * 2.2 + 4);
        // záhyby napjaté látky vybíhají z horního úvazu šikmo dolů
        const pull = (1 - e) * (1 - e) * .16 * sin((v * 13 - e * 7) + 2 * noise(phase[3] * .6, 5)) * min(1, e * 9);
        const a = a0 + turn * .45 * e + grow * (.92 * sin(h1) + .40 * sin(h2)) + (.10 + .20 * e) * e * wide * sin(h3) + pull, c = cos(a - a0);
        // volný konec se prověsí, spodní roh víc; vlna ho při každém průchodu trochu nadzvedne
        const d = sag * (.35 + .95 * e) * (.9 + .25 * v) + .15 * grow * sin(h1 + 1.1 - v * .8) + .10 * e * e * wide * sin(h2 + .7 + v * 1.5), l = ds * cos(d); x += cos(a) * l; z += sin(a) * l; y -= ds * sin(d) * (.55 + .45 * abs(c));
      }
    }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
  }
  pose(0);
  const cloth = tune(std({ map: skin(art, true), bumpMap: skin(bump), bumpScale: 1.4, side: T.DoubleSide, roughness: .82, alphaTest: .5 }), { through: .22 }); cloth.alphaToCoverage = true;
  const o = add(g, cloth, true, false); o.frustumCulled = false; o.userData.flag = spec.k;
  return { mesh: o, update(dt) { if (!still) pose(min(dt, .1)); } };
}
