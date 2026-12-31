/* Plán osady: terén, voda, domy, věci, ohně, rostliny, tráva a kameny jako čistá čísla, bez grafiky.
   Bere si ho webkamera (js/camp.js) i let orla (js/village.js), proto je osada i s okolím v obou úplně stejná. 1 jednotka = 1 metr, kamera v počátku, −z = sever.
   Všechno náhodné jde z jedné řady čísel: na pořadí volání (stavba, rostliny, tráva, kameny) se nesmí nic změnit, jinak se přeskládá celá osada. */
const { sin, cos, hypot, PI, max, min, abs, exp, sqrt, atan2, floor, round } = Math, TAU = 2 * PI;
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const random = (seed) => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* scéna = krajina (společná) + to, co je u národa jiné */
export const TIMES = ['dawn', 'day', 'dusk', 'night'];
export function compose(data, id, time = 'day') {
  const c = data.camps[id], l = data.lands[c.land], both = (k) => ({ ...l[k], ...c[k] }), day = both('sky');
  const alt = time === 'day' ? {} : time === 'night' ? { sky: { ...day, ...data.night, day, height: max(26, day.height) } } : l.times?.[time] ? { ...l.times[time], ...c.times?.[time] } : {};
  return { ...l, ...c, id, time, sky: day, ground: both('ground'), grass: both('grass'), rocks: both('rocks'), plants: [...(c.plants ?? l.plants), ...(c.more ?? [])], ...alt };
}
/* směr ke slunci ve scéně */
export const sunAt = (sky) => { const a = (sky.sun - sky.turn) * TAU, h = sky.height * PI / 180; return [sin(a) * cos(h), sin(h), -cos(a) * cos(h)]; };
/* rostliny se kreslí po dvanácti výsečích kolem kamery */
export const PIES = 12, pie = (x, z) => floor(((atan2(x, -z) / TAU + 1.5) % 1) * PIES) % PIES;
export const slices = (list) => { const s = Array.from({ length: PIES }, () => []); for (const v of list) s[pie(v[0], v[1])].push(v); return s.filter((v) => v.length); };

/* V(x, y, z) = vektor s metodami jako v three.js, homes = stavby (js/homes.js), lite = telefon, names = { census, thing } pro klepnutí na věci.
   Nic se tu nedováží: let orla si plán počítá mimo hlavní program (js/hamlet.js), kde zkrácená jména souborů neplatí. */
export function layout(d, { V, homes, lite, names }) {
  let dice = random(d.seed); const rand = () => dice(), aside = (seed, make) => { const was = dice; dice = random(seed); make(); dice = was; }, R = (a, b) => a + rand() * (b - a);

  /* ---------- krajina jako funkce ---------- */
  const W = d.water, river = W?.k === 'river', sea = W?.k === 'sea', rk = W?.a ?? 1, rz = W?.z ?? -12.6, rw = (W?.w ?? 4.5) / 4.5;
  const mid = (x) => rz + rk * (4.6 * sin(x * .045 + .15) + 1.3 * sin(x * .12 + 1)), slope = (x) => rk * (.207 * cos(x * .045 + .15) + .156 * cos(x * .12 + 1));
  const half = (x) => rw * (4.5 + .6 * sin(x * .21 + 2) + .35 * sin(x * .53));
  const wob = (x, z) => .5 * sin(x * .9 + z * .4) + .28 * sin(x * 1.7 - z * 1.3 + 2);
  // jezero a moře: břeh je zvlněná přímka ve směru W.t (0 = před kamerou, π/2 = vpravo) a vzdálenosti W.d; W.far = protější břeh
  const wt = W?.t ?? 0, ws = sin(wt), wc = cos(wt), out = (x, z) => x * ws - z * wc, along = (x, z) => x * wc + z * ws, edge = (a) => W.d + (W.a ?? 1) * (2.6 * sin(a * .05 + d.seed) + 1.1 * sin(a * .13 + 1));
  const bank = !W ? () => 26 : river ? (x, z) => abs(z - mid(x)) / sqrt(1 + slope(x) ** 2) - half(x) - .45 * wob(x, z) : (x, z) => { const a = along(x, z), o = out(x, z), n = edge(a) - o - .35 * wob(x, z); return W.far ? max(n, o - W.far - 9 * sin(a * .021 + d.seed) - 4 * sin(a * .06)) : n; };
  const [cx, cz] = d.camp, hill = d.hill ?? .75, rise = d.rise ?? 0, bump = d.bump ?? 1;
  const s1 = d.seed * .7, s2 = d.seed * 1.3, swell = d.swell ?? 2.6;
  function height(x, z) {
    const b = bank(x, z), r = hypot(x, z), far = smooth(45, 120, r), off = smooth(d.radius + 5, d.radius + 46, hypot(x - cx, z - cz)) * smooth(16, 62, r) * smooth(5, 34, b);
    const bed = river ? -.12 - .85 * min(1, rw * 1.3) * smooth(0, -3.6 * rw, b) + .05 * sin(x * 2.3 + z * 3.1) : -.06 - 1.1 * smooth(0, -9, b) - 2.6 * smooth(-7, -50, b) + .03 * sin(x * 2.3 + z * 3.1);
    const land = (W ? river ? 1.12 * smooth(-.1, 5.2, b) + .5 * smooth(5, 17, b) : .95 * smooth(-.2, 11, b) + .7 * smooth(9, 24, b) : 1.3) + bump * (.16 * sin(x * .19 + 1) * sin(z * .23) * smooth(3, 10, b) + .035 * sin(x * 1.3 + z * .7) * smooth(1, 4, b)) + hill * sin(x * .021 + 2) * sin(z * .027 + 1) * far + swell * off * (sin(x * .036 + s1) * sin(z * .043 + s2) + .55 * sin(x * .083 + s2) * sin(z * .071 + s1) + .45) + rise * smooth(W?.far ? W.far + 6 : 52, W?.far ? W.far + 120 : 190, r) * (1 + .35 * sin(atan2(x, -z) * 5 + d.seed)) * smooth(4, 40, b);
    return b < 0 ? mix(land, bed, smooth(0, -.5, b)) : land - .05 * (1 - smooth(0, .7, b));
  }
  const camp = (x, z) => 1 - smooth(d.radius * .55, d.radius + 7, hypot(x - cx, z - cz));
  const eye = height(0, 0) + 1.66;

  /* ---------- obydlí a věci: nejdřív tvary, pak se načtou jen potřebné povrchy ---------- */
  const tents = { p: [], n: [], u: [], f: [], c: [], i: [] }, kit = homes({ V, R, rand, height, tipi, lite });
  // co by vyšlo do vody, posune se na břeh
  const dry = (x, z, need) => { for (let i = 0; W && i < 40 && bank(x, z) < need; i++) { if (river) z += z < mid(x) ? -.4 : .4; else { x -= ws * .4; z += wc * .4; } } return [x, z]; };
  const known = names?.census(kit, tents) ?? { add: (k, t, make) => make(), line() {} };          // co kde stojí, aby šlo na věci klepnout (js/what.js); let to nepotřebuje
  for (const home of d.homes) { const [k, x, z, s, face, warm, o] = home; known.add(k, face, () => kit.build[k](...dry(x, z, (k === 'vault' || k === 'plank' || k === 'hall' ? s * .8 : s) + 2), s, face, warm ?? 0, o ?? {}), { home, last: k === 'alcove', open: o?.open }); }
  for (const prop of d.props ?? []) { const [k, x, z, ...a] = prop, what = names?.thing(d.id, prop); if (typeof x === 'number') known.add(k, typeof a[0] === 'number' && !['pot', 'basket'].includes(k) ? a[0] : 0, () => kit.props[k](...dry(x, z, k === 'boat' ? 1.1 : 2.8), ...a), { what });
    else { kit.props[k](x, z, ...a); x.slice(1).forEach((q, i) => { const p = x[i]; known.line(k, p, q, height((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), .7, z ?? (k === 'palisade' ? 3.6 : .7), { what }); }); } }
  /* oheň hoří na volném místě: dost daleko od stěn, na suchu a tak, aby na něj bylo od kamery vidět */
  const open = (x, z, m) => { for (const [a, b, w, l, t] of kit.mark) { const dx = x - a, dz = z - b, c = cos(t), s = sin(t); if (abs(dx * c - dz * s) < w + m && abs(dx * s + dz * c) < l + m) return false; } return true; };
  const near = (names, m) => (d.props ?? []).filter(([k, x]) => names.includes(k) && typeof x === 'number').map(([, x, z]) => [...dry(x, z, 2.8), m]), things = [...near(['rack', 'shade'], 3.2), ...near(['crib'], 4.2), ...near(['pot', 'basket', 'wood'], 1.5), ...d.homes.map(([, x, z, r, f]) => [x + sin(f) * (r + 1.6), z + cos(f) * (r + 1.6), 2.9])];   // poslední = volno před vchody
  const lit = [], plain = (x, z, [wide, wall, m, k0, shore = 2.4]) => {                  // šířka záběru, metry od stěn, odstup od věcí, volný výhled
    const r = Math.hypot(x, z); if (r < 9.5 || r > 31 || abs(((atan2(x, -z) - (d.yaw ?? 0) + 3 * PI) % TAU) - PI) > wide || W && bank(x, z) < shore || !open(x, z, wall) || things.some(([a, b, q]) => Math.hypot(a - x, b - z) < q * m) || lit.some(([a, b]) => Math.hypot(a - x, b - z) < 7)) return false;
    for (let k = .15; k < .97; k += .03) if (!open(x * k, z * k, k0)) return false; return true;
  };
  for (const f of d.fires ?? []) {
    const [a, b] = dry(...f, 3.2); let at = plain(a, b, [.30, 2.4, 1, .45]) ? [a, b] : null;
    for (const how of [[.28, 2.8, 1, .45], [.32, 2.1, .9, .35], [.34, 1.4, .8, .3], [.34, 1, .62, .2], [.45, 1.2, .8, .3], [.44, 1, .55, .2, 1.7], [1, 1.2, .7, .3]]) for (let q = .4; !at && q < 16; q += .4) for (let i = 0; !at && i < 32; i++) { const t = (i % 2 ? -1 : 1) * (i >> 1) * PI / 16, X = a + q * sin(t), Z = b + q * cos(t); if (plain(X, Z, how)) at = [X, Z]; }
    if (at || !lit.length) lit.push(at ?? [a, b]);
  }
  d.fires = lit;
  for (const [x, z] of d.fires) known.add('fire', 0, () => kit.props.fire(x, z, open(x + 2.4, z, .5) ? 1 : -1));
  const shades = (x, z, r, h) => d.fires.some(([a, b]) => { const l = Math.hypot(a, b), n = (x * a + z * b) / l; return n > 1 && n < l && h > 1.55 * (1 - n / l) && abs(x * b - z * a) / l < .5 + h * .35; });     // rostlina by zakryla oheň
  const clear = (x, z, m = 0) => {
    for (const [a, b] of d.fires) { const j = .45 * sin(x * 2.3 + z * 1.7) * sin(z * 2.9 - x * 1.1) + .2 * sin(x * 7.1 - z * 5.3); if (Math.hypot(x - a, z - b) < 1.6 + m + j) return false; }      // kolem ohně je ušlapáno a kytky ho nezakrývají
    for (const [a, b, w, l, t] of kit.mark) { const dx = x - a, dz = z - b, c = cos(t), s = sin(t); if (abs(dx * c - dz * s) < w + m && abs(dx * s + dz * c) < l + m) return false; } return true; };
  // vyšlapaná zem kolem ohně a u stěn, do okolí přechází plynule
  const trod = (x, z) => { let v = 0; for (const [a, b] of d.fires) v = max(v, .62 * (1 - smooth(1.1, 4.2, Math.hypot(x - a, z - b)))); for (const [a, b, w, l, t] of kit.mark) { const dx = x - a, dz = z - b, c = cos(t), s = sin(t); v = max(v, .55 * (1 - smooth(.3, 1.9, Math.hypot(max(0, abs(dx * c - dz * s) - w), max(0, abs(dx * s + dz * c) - l))))); } return v; };
  // jak hluboko v půdorysu bod leží: u zdí je tma a sešlapaná zem
  const dim = (x, z) => { let v = 1; for (const [a, b, w, l, t] of kit.mark) { const dx = x - a, dz = z - b, c = cos(t), s = sin(t), q = max(abs(dx * c - dz * s) / w, abs(dx * s + dz * c) / l), e = max(0, q - 1) * min(w, l); if (q < .97) v = min(v, mix(.16, .5, smooth(.80, .97, q))); if (e < 2) v *= 1 - .45 * exp(-((e * 1.5) ** 2)); } return v; };

  /* ---------- rostliny: rozmístění podle pravidel (vzdálenost, výška nad vodou, volný výhled na osadu) ---------- */
  const seat = atan2(cx, -cz), seatR = hypot(cx, cz), front = d.yaw ?? 0;
  const patch = (x, z) => .5 + .5 * sin(x * .11 + 2.1 * sin(z * .083 + s1)) * cos(z * .127 + 1.8 * sin(x * .071 + s2));
  /* book = rozměry druhů (media/camera/plants.json), sunFace = odkud svítí slunce. Vrací druh po druhu seznam [x, z, velikost, posun výšky]
     a po výsečích i to, jak která rostlina vypadá: zrcadlení, fáze větru, jas, odstín a barva podzimního listí. */
  function plants(book, sunFace) {
    const all = [];
    const looks = (s, l, dye) => all.push({ s, dye, list: l, groups: !l.length ? [] : slices(l).map((list) => list.sort((a, b) => hypot(a[0], a[1]) - hypot(b[0], b[1])).map((v) => {
      const look = [rand() < .5 ? -1 : 1, rand() * 6.28, R(.82, 1.14), rand()]; let leaf = null; if (dye && rand() < dye.part * (d.fall ?? 1)) { const c = dye.c[floor(rand() * dye.c.length)], k = R(.85, 1.15); leaf = [c[0] * k, c[1] * k * R(.85, 1.15), c[2], R(.72, 1)]; }
      return { v, look, leaf };
    })) });
    for (const s of d.plants) {
      const l = []; if (s.at) for (const [x, z, k = 1] of s.at) l.push([x, z, k * R(.95, 1.05)]);
      if (s.field) { const [x, z, w, h, t = 0, gap = 1.1] = s.field, c = cos(t), n = sin(t); for (let a = -w / 2; a <= w / 2; a += gap) for (let b = -h / 2; b <= h / 2; b += gap) { const u = a + R(-.18, .18), v = b + R(-.18, .18), X = x + u * c + v * n, Z = z - u * n + v * c; if (hypot(X, Z) > 2.2) l.push([X, Z, R(.82, 1.12)]); } }
      if (s.n) { const [r0, r1] = s.r, [b0, b1] = s.b ?? [2, 999], [s0, s1] = s.s ?? [.8, 1.2], open = s.open ?? .34, gap = s.gap ?? 0, n = floor(s.n * (lite && r0 >= 50 ? .7 : 1) * (s.drift ? d.bloom ?? 1 : 1));
        for (let i = 0; i < n * 14 && l.length < n; i++) { const r = sqrt(mix(r0 * r0, r1 * r1, rand() ** (s.even ?? 1.25))), a = s.arc ? R(...s.arc) : R(0, TAU), x = r * sin(a), z = -r * cos(a), b = bank(x, z), da = abs(((a - seat + 3 * PI) % TAU) - PI); if (b < b0 || b > b1 || r < 78 && book[s.p][3] * s1 > 5 && cos(a - sunFace) > .93 || r < seatR + d.radius * .9 && da < open || shades(x, z, r, book[s.p][3] * s1) || camp(x, z) > (s.camp ?? .25) || !clear(x, z, s.room ?? 1.5)) continue; if (s.clump && patch(x, z) < .18 + rand() * .62) continue; if (s.drift && patch(x * 2.6 + s.drift * 37, z * 2.6 - s.drift * 23) < .52 + rand() * .3) continue; if (book[s.p][3] * s1 > 6 && r > 40 && min(da, abs(((a - front + 3 * PI) % TAU) - PI)) < .46 && rand() < (s.veil ?? d.veil ?? .72)) continue; if (gap && l.some((q) => hypot(q[0] - x, q[1] - z) < gap)) continue; l.push([x, z, R(s0, s1)]); } }
      looks(s, l, d.dyes?.[s.p]);
    }
    return all;
  }

  /* ---------- tráva: devět řad trsů [x, z, šířka, výška, natočení, barva, posun] podle vzdálenosti a volná stébla u kamery ---------- */
  const Y = d.grass ?? {}, wet0 = Y.wet ?? .6, dried = Y.dry ?? [1.34, 1.24, 1.0], lush = Y.lush ?? [.70, 1.09, .66], hh = Y.h ?? 1;
  const base = [.335, .262, .098], spring = [.102, .165, .036], tone = (g, green, jit) => dried.map((v, q) => g * mix(base[q] * v / [1.34, 1.24, 1][q], spring[q] * lush[q] / [.70, 1.09, .66][q], clamp(green + jit, 0, 1)));
  function grass() {
    const sets = Array.from({ length: 9 }, () => []), n = (lite ? 19000 : 52000) * (Y.n ?? 1), near1 = lite ? 8 : 12.5, near2 = lite ? 28 : 40;
    const put = (x, z, r, w, h, g, green) => sets[(r < near1 ? 0 : r < near2 ? 3 : 6) + floor(rand() * 3)].push([x, z, w, h, R(0, TAU), tone(g, green, R(-.16, .16)), -.02]);
    for (let i = 0; i < n; i++) {
      const r = .9 + (lite ? 104 : 134) * rand() ** 1.9, a = R(0, TAU), x = r * sin(a), z = -r * cos(a), b = bank(x, z), k = camp(x, z) ** 1.9, pat = .5 + .5 * sin(x * .31 + 2 * sin(z * .21)) * cos(z * .27 + x * .1);
      if (b < (Y.from ?? 1.5) + rand() * 1.1 || rand() < k * (Y.camp ?? 1.15) || rand() > (Y.even ?? .55) + pat || !clear(x, z, .15)) continue;
      const near = clamp(r / 6, .66, 1), g = R(.74, 1.12) * mix(.84, 1.06, pat), f2 = .5 + .5 * sin(x * .13 - z * .19 + 2.2 * sin(x * .07 + 1)), green = clamp((W && b < 9 ? wet0 * (1 - b / 9) : 0) + (Y.green ?? 0) + .75 * smooth(.62, .95, f2) + R(-.12, .2), 0, 1);
      const rim = W ? smooth(1.2, 6.5, b) : 1;
      put(x, z, r, R(.75, 1.25) * mix(.5, 1, rim) * mix(1, 2.6, smooth(20, 120, r)) * mix(.7, 1, hh), R(.34, .86) * hh * mix(.72, 1.25, pat) * (1 - .55 * k) * mix(.42, 1, rim) * near * mix(1, 1.35, smooth(40, 120, r)), g, green);
    }
    // zarostlé břehy: souvislý travnatý pás mezi vodou a loukou i na druhé straně řeky
    const low = (Y.from ?? 1.5) - .45; if (W && (Y.n ?? 1) > .3) for (let i = 0, m = (lite ? 11000 : 34000) * (Y.n ?? 1); i < m; i++) {
      const r = 58 * sqrt(rand()), a = R(0, TAU), x = r * sin(a), z = -r * cos(a), b = bank(x, z), k = camp(x, z); if (b < low + rand() * 1.1 || b > 13 - rand() * 7 || rand() < k * 1.4 || rand() > .35 + .9 * patch(x * 1.9 + 9, z * 1.9) || !clear(x, z, .15)) continue;
      const rim = smooth(low, low + 2.2, b); put(x, z, r, R(.8, 1.35) * mix(.7, 1.15, rim), R(.36, .82) * hh * mix(.5, 1, rim) * (1 - .6 * k), R(.72, 1.08), clamp(wet0 * (1 - b / 11) + (Y.green ?? 0) * .8 + R(-.2, .28), 0, 1));
    }
    // travnaté kopce v dálce: širší trsy až k okraji terénu
    if ((Y.n ?? 1) > .1) for (let i = 0, m = (lite ? 6000 : 17000) * min(1, .35 + (Y.n ?? 1) * .65); i < m; i++) { const r = sqrt(mix(42 ** 2, 178 ** 2, rand())), a = R(0, TAU), x = r * sin(a), z = -r * cos(a); if (bank(x, z) < 6 || camp(x, z) > .1 || patch(x * 1.7 + 40, z * 1.7) < rand() * .8 || !clear(x, z, 1)) continue; const g = R(.62, .98), green = clamp((Y.green ?? 0) + .8 * smooth(.45, .9, patch(z * .7, x * .7)) + R(-.15, .15), 0, 1); put(x, z, r, R(1.9, 3.4), R(.45, .95) * max(.55, hh), g, green); }
    // zarostlé boky mohyl (stejný tvar jako v js/homes.js): stébla hustě po celé stráni, jen schody zůstanou volné
    for (const t of kit.turf) {
      const e = 1.15 * t.H, X = t.L / 2, Z = t.w / 2, c = cos(t.face), s = sin(t.face), n = ((t.L + t.w + 4 * e) * 2 * e) * (lite ? 5 : 11);
      for (let i = 0; i < n; i++) {
        const p = R(-1, 1) * (X + e), q = R(-1, 1) * (Z + e), out = (k) => (abs(p) / (X + k)) ** 7.143 + (abs(q) / (Z + k)) ** 7.143 > 1; if (q < -Z * .4 || out(e) || !out(0) || abs(p) < 1.55 && q > 0) continue;
        let lo = 0, hi = e; for (let j = 0; j < 9; j++) { const m = (lo + hi) / 2; if (out(m)) lo = m; else hi = m; }
        const v = 1 - hi / e, x = t.x + c * p + s * q, z = t.z - s * p + c * q, f2 = patch(x * 1.6, z * 1.6 + v * 5);
        sets[3 + floor(rand() * 3)].push([x, z, R(.62, 1.05), R(.20, .46) * mix(.8, 1.25, f2), R(0, TAU), tone(R(.72, 1.08), clamp((Y.green ?? 0) + .25 + .5 * f2, 0, 1), R(-.2, .2)), t.y + v * t.H - .17 - height(x, z)]);
      }
    }
    // drnové střechy a náspy domů: stejná živá tráva jako okolo, k vrcholu řidší a nižší
    for (const { S, r, H, k } of kit.sod) for (let i = 0, n = PI * r * r * (lite ? 10 : 22) * min(1, .35 + k); i < n; i++) {
      const v = 1 - sqrt(mix(.012, 1, rand())), p = S(rand(), v), f2 = patch(p.x * 1.6, p.z * 1.6 + v * 5); if (v > .86 && rand() < .7) continue;
      sets[(p.length() < near1 ? 0 : 3) + floor(rand() * 3)].push([p.x, p.z, R(.6, 1.0), R(.20, .44) * mix(.8, 1.35, f2) * mix(1, .7, v), R(0, TAU), tone(R(.72, 1.08), clamp((Y.green ?? 0) + .10 + .5 * f2, 0, 1), R(-.2, .2)), p.y - .03 - height(p.x, p.z)]);
    }
    // volná stébla mezi trsy těsně u kamery
    const loose = []; for (let i = 0; i < (lite ? 5800 : 10000) * (Y.n ?? 1); i++) { const r = 1.1 + (lite ? 9 : 10.5) * rand() ** .8, a = R(0, TAU), x = r * sin(a), z = -r * cos(a); if (bank(x, z) < (Y.from ?? 1.5) + .2 + rand() * 2.4 || !clear(x, z, .15) || rand() < camp(x, z) ** 1.6) continue; loose.push([x, z, R(.8, 1.3), R(.16, .50) * hh, R(0, TAU), tone(R(.7, 1.1), clamp((Y.green ?? 0) + .45, 0, 1), R(-.5, .4)), -.02]); }
    return { sets, loose, tall: hh > .7 && dried[0] > 1.1 };
  }

  /* louka pro pohled ze vzduchu: stejná pravidla a barvy, ale trsy rovnoměrně po celém okolí (webkamera je zahušťuje kolem sebe).
     turf(x, z) = [porost 0–1, zelenost 0–1]; lawn(počet, dosah) = trsy [x, z, šířka, výška, barva]. Má vlastní náhodná čísla, plán osady se tím nezmění. */
  const turf = (x, z) => { const b = bank(x, z), k = camp(x, z) ** 1.9, pat = .5 + .5 * sin(x * .31 + 2 * sin(z * .21)) * cos(z * .27 + x * .1), f2 = .5 + .5 * sin(x * .13 - z * .19 + 2.2 * sin(x * .07 + 1)); return [smooth(Y.from ?? 1.5, (Y.from ?? 1.5) + 1.4, b) * (1 - (1 - max(0, 1 - k * (Y.camp ?? 1.15)) * min(1, (Y.even ?? .55) + pat)) ** 2) * min(1, 1.15 * (Y.n ?? 1)), clamp((W && b < 9 ? wet0 * (1 - b / 9) : 0) + (Y.green ?? 0) + .75 * smooth(.62, .95, f2), 0, 1), pat]; };
  function lawn(n, reach) {
    const dice = random(d.seed * 31 + 7), A = (a, b) => a + dice() * (b - a), list = [], slim = clamp(.3 + .9 * (Y.n ?? 1), .35, 1); if ((Y.n ?? 1) <= .02) return list;          // v poušti rostou jen úzké trsy
    for (let i = 0; i < n; i++) { const r = reach * sqrt(dice()), a = A(0, TAU), x = cx * .5 + r * sin(a), z = cz * .5 - r * cos(a), [cover, green, pat] = turf(x, z), take = dice(); if (take > (cover * .95 + .02 * +(cover > 0)) * (1 - smooth(.70, 1, r / reach)) || !clear(x, z, .15)) continue; const rim = W ? smooth(1.2, 6.5, bank(x, z)) : 1, k = camp(x, z);
      list.push([x, z, A(1.05, 1.75) * mix(.6, 1, rim) * slim, A(.34, .86) * hh * mix(.72, 1.25, pat) * (1 - .55 * k) * mix(.5, 1, rim) * 1.12, tone(A(.80, 1.10) * mix(.86, 1.06, pat), clamp(green + A(-.12, .2), 0, 1), A(-.10, .10))]); }
    return list;
  }

  /* ---------- kameny: tři tvary, [x, z, velikost, posun výšky, naklonění 3×, roztažení 2×] ---------- */
  function stones() {
    const L3 = [[], [], []], inWater = [], wide = [];
    const K = d.rocks ?? {}, put = (x, z, s, y) => { L3[floor(rand() * 3)].push([x, z, s, y]); if (s > .3 && hypot(x, z) < 76) wide.push([x, z, s * .9]); };
    if (river) for (let i = 0; i < (K.water ?? 8); i++) { const x = R(-15, 15), z = mid(x) + R(-.62, .62) * half(x), s = R(.28, .62) * min(1, rw * 1.4), deep = -height(x, z); inWater.push([x, z, s * .85]); put(x, z, s, .04 * s + deep); for (let y = deep - s * .62, k = 1.12; y > -.1; y -= s * .8, k += .16) L3[i % 3].push([x + .16 * s * sin(i * 2.4), z + .16 * s * cos(i * 2.4), s * k, y]); }          // pod vyčnívajícím kamenem pokračuje skála až na dno
    if (W) for (let i = 0; i < (K.edge ?? 420); i++) { const a = R(-46, 46), s = (.07 + .42 * rand() ** 4) * (K.size ?? 1); let x, z; if (river) { x = a; z = mid(x) + (rand() < .5 ? -1 : 1) * (half(x) * sqrt(1 + slope(x) ** 2) + R(-.7, 2.6)); } else { const o = edge(a) - R(-3.5, 4.5) * (K.wide ?? 1); x = a * wc + o * ws; z = a * ws - o * wc; } if (hypot(x, z) > 3 && clear(x, z, .4)) put(x, z, s, -.25 * s); }
    for (let i = 0; i < (K.land ?? 0); i++) { const r = 3 + 62 * rand() ** .8, a = R(0, TAU), x = r * sin(a), z = -r * cos(a), s = (.08 + .75 * rand() ** 5) * (K.big ?? 1); if (bank(x, z) > 1 && camp(x, z) < .5 && clear(x, z, s + .3)) put(x, z, s, -.22 * s); }
    // Arktida: hradba ledových ker, které k sobě natlačilo moře
    if (K.ridge) for (let i = 0; i < K.ridge * (lite ? .6 : 1); i++) { const a = R(0, TAU), q = rand(), r = (q < .55 ? 50 : 78) + 9 * sin(a * 2 + 1) + 5 * sin(a * 5) + R(-1, 1) * 3.2, x = r * sin(a), z = -r * cos(a), s = (.35 + 1.5 * rand() ** 2.4) * (.35 + 1.1 * patch(x * 1.3, z * 1.3)); if (camp(x, z) < .2 && bank(x, z) > 2) put(x, z, s, R(-.35, .25) * s); }
    for (const [x, z, s, y = -.2] of K.at ?? []) put(x, z, s, y * s);
    for (const [x, z] of d.fires ?? []) for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; put(x + .62 * cos(a), z + .62 * sin(a), R(.13, .19), .02); }
    return { inWater, wide, list: L3.map((l) => l.map(([x, z, s, y]) => { const a = R(-.3, .3), b = R(0, TAU), c = R(-.3, .3); return [x, z, s, y, a, b, c, s * R(.85, 1.25), s * R(.7, 1)]; })) };
  }

  /* ---------- týpí: šitý plášť vypnutý na tyčích ---------- */
  function tipi(x, z, r, face, warm, { flaps = true, hides = 1, tall = 0, tops = 1, hue = [1, 1, 1] } = {}) {          // flaps = kouřové klapky, hides = kolikrát se kolem opakují kůže (větší číslo = menší kůže)
    const c = tents, pole = kit.pole, q = floor(rand() * 3);
    const patch = (nu, nv, fn) => {
      const o = c.p.length / 3, P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, u, f] = fn(i / nu, j / nv); P.push(p); c.p.push(p.x, p.y, p.z); c.u.push(u[0] * hides, u[1]); c.f.push(...f); c.c.push(...hue); }
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = (a, b) => P[clamp(b, 0, nv) * (nu + 1) + a]; const wrap = P[j * (nu + 1)].distanceTo(P[j * (nu + 1) + nu]) < 1e-4, l = i === 0 && wrap ? nu - 1 : max(0, i - 1), r = i === nu && wrap ? 1 : min(nu, i + 1); const n = k(r, j).clone().sub(k(l, j)).cross(k(i, j + 1).clone().sub(k(i, j - 1))).normalize(); c.n.push(n.x, n.y, n.z); if (i < nu && j < nv) { const e = o + j * (nu + 1) + i; c.i.push(e, e + 1, e + nu + 1, e + 1, e + nu + 2, e + nu + 1); } }
    };
    {
      const y = height(x, z), H = r * R(1.72, 1.86) * (tall ? tall / (r * 1.79) : 1), n = 15, off = rand(), tilt = r * (flaps ? .2 : .07), sag = R(.03, .05), ph = rand() * 9, tone = R(.82, 1.06), F = V(sin(face), 0, cos(face)), S = V(cos(face), 0, -sin(face)), O = V(x, y, z);
      // a = úhel od vchodu, k = výška 0–1; vršek je posunutý dozadu, takže přední strana je delší a méně strmá
      const at = (a, k, out = 0) => {
        const pole = abs(cos(a * n / 2)), drape = 1 - sag * (1 - k) * (1 - (1 - pole) ** 1.7) * (1 + .5 * sin(a * 3 + ph)), wr = .006 * sin(a * 41 + ph + 5 * sin(k * 7)) * (1 - k) ** 2 + .008 * sin(k * 23 + a * 6 + ph) * (1 - k);
        const w = mix(r, .15, k) * (drape + wr) + out, hem = k < .02 ? .03 + .07 * pole * (1 + .6 * sin(a * 5 + ph)) : 0;
        return O.clone().addScaledVector(F, cos(a) * w * 1.05 - tilt * k).addScaledVector(S, sin(a) * w).add(V(0, k * H + hem, 0));
      };
      patch(lite ? 120 : 180, 30, (s, t) => { const a = (s - .5) * TAU, k = t * .985; return [at(a, k), [s + off, k], [cos(a) > 0 ? sin(a) * mix(r, .15, k) : 9, k * H, warm, tone]]; });
      // kouřové klapky, otevřené po větru
      if (flaps) for (const s of [-1, 1]) patch(7, 9, (u, v) => { const k = mix(.70, .985, v), p = at(s * .05, k, .02); const w = u * mix(.25, .95, v) * r * .34; return [p.addScaledVector(S, s * w).addScaledVector(F, .07 + w * .35 + .08 * sin(v * 4 + u * 3)).add(V(0, u * v * .42, 0)), [off + .5 + s * u * .12, k * .62], [9, 9, 0, tone * .95]]; });
      // závěs vchodu: jedna celá kůže přivázaná k hůlce, která visí na řemíncích ze spínacího kolíku; je odhrnutá ke straně a dolů se skládá do záhybů
      const slide = [.46, .30, .10][q % 3] * (rand() < .5 ? -1 : 1), a0 = rand() * 6, one = [[.512, .612, .195, .352], [.634, .748, .205, .368], [.383, .490, .195, .345], [.637, .785, .410, .590]][floor(a0 * 7) % 4];          // výřez mezi švy
      const side = (x, h, out) => at(x / mix(r, .15, h / H), h / H, out);
      patch(26, 18, (u, v) => { const d = 1 - v, g = 1 - .34 * smooth(0, .5, d) + .10 * smooth(.5, 1, d), rim = (2 * u - 1) ** 6 * Math.sign(u - .5), x = (u - .5) * .98 * g + Math.sign(slide) * .49 * (1 - g) + slide + rim * (.030 * sin(v * 9 + a0) + .014 * sin(v * 23 + a0 * 3)), fold = (.5 + .5 * sin(u * 15 + a0 + 1.3 * d)) ** 1.6 * .6 + (.5 + .5 * sin(u * 31 + a0 * 2 + 2 * d)) ** 2 * .3, tie = .5 + .5 * cos(u * TAU * 6), h = mix(.10, 1.585, v) + d * d * H * .012 * sin(u * 6 + a0) + d * d * .035 * sin(u * 17 + a0 * 2) - .030 * (1 - tie) * smooth(.90, 1, v), edge = 1 - .30 * smooth(.88, 1, abs(2 * u - 1)) - .22 * smooth(.12, 0, v);
        return [side(x, h, .045 + .10 * smooth(0, .7, d) * fold + .05 * d * d), [mix(one[0], one[1], u) / hides, mix(one[2], one[3], v)], [9, h, warm * .8, tone * (.72 + .24 * fold) * (.9 + .1 * v) * edge]]; });
      aside(floor(a0 * 1e4), () => {
        const top = (x, h = 1.60, out = .058) => side(slide + x, h, out); for (const e of [-1, 0]) pole(top(e * .56), top((e + 1) * .56), e ? .013 : .016, e ? .016 : .012, .95, 6);          // hůlka
        for (let i = 0; i < 7; i++) { const x = (i / 6 - .5) * .95; pole(top(x, 1.565, .066), top(x + .012, 1.622, .066), .007, .007, 1.25, 4); }          // uzlíky, kterými k ní kůže drží
        for (const e of [-1, 1]) { const P = [0, 1, 2, 3].map((i) => side(mix(slide + e * .30, 0, i / 3), mix(1.615, 1.66 + .2, i / 3), .050)); for (let i = 0; i < 3; i++) pole(P[i], P[i + 1], .006, .006, 1.2, 4); }          // řemínky ke kolíku
      });
      for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, b = at(a, 0, -.07), t = at(a, 1, 0), dir = t.clone().sub(b); b.y = y - .1; const hub = O.clone().addScaledVector(F, -tilt).add(V(0, H * .985, 0)); pole(b, hub.clone().add(V(R(-.05, .05), 0, R(-.05, .05))).addScaledVector(hub.clone().add(V(cos(i * 2.4) * .06, 0, sin(i * 2.4) * .06)).sub(b).normalize(), r * R(.34, .62) * tops), .055, .024, R(.75, 1.1)); }
      if (flaps) for (const s of [-1, 1]) { const tip = at(s * .05, .985, .02).addScaledVector(S, s * r * .32).addScaledVector(F, .25).add(V(0, .4, 0)), ft = O.clone().addScaledVector(F, -r * 1.05).addScaledVector(S, s * r * .75); ft.y = height(ft.x, ft.z) - .05; pole(ft, tip, .035, .02, .9); }
      for (let i = 0, k0 = 1.66 / H, k1 = flaps ? .69 : .90, m = round((k1 - k0) * H / .2); i <= m; i++) { const p = at(0, mix(k0, k1, i / m), .035); pole(p.clone().addScaledVector(S, -.13), p.clone().addScaledVector(S, .13), .011, .008, 1.1, 5); }
      for (let i = 0; i < 22; i++) { const p = at((i + .5) / 22 * TAU, 0, .06); p.y = y; pole(p.clone().add(V(0, -.05, 0)), p.clone().add(V(R(-.05, .05), .17, R(-.05, .05))), .014, .012, .7, 5); }
      kit.mark.push([x, z, r * 1.02, r * 1.02, 0]); if (warm > .5) kit.smoke.push([O.clone().addScaledVector(F, -tilt * .7).add(V(0, H * 1.02, 0)), .75]);
    }
  }

  return { rand, R, W, river, sea, rk, rz, rw, mid, slope, half, wob, wt, ws, wc, out, along, edge, bank, cx, cz, s1, s2, height, camp, eye, tents, kit, known, dry, open, shades, clear, trod, dim, patch, seat, seatR, front, plants, grass, stones, turf, lawn, tone };
}
