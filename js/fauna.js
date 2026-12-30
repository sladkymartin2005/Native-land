/* Divoká zvířata v osadě: kdo se tu dnes objeví, kde se drží a co dělá. Tělo a chůzi počítá js/beasts.js, ptáky js/birds.js.
   Výběr je pokaždé jiný a řídí se krajinou (seznam `wild` v data/scenes.json), světlem a oblačností; nic se nepočítá ani neukládá. */
import * as T from '../vendor/three/three.js';
import { Beast, FUR, SHEEN, KIND, NAMES, parse, shelled, clamp, mix, smooth, wrap, V, any, pick } from 'nl/beasts';
import { Flock, BIRDS, hatch } from 'nl/birds';
import { STRAND, anatomy, coatShape, flesh, refine, strands } from 'nl/pelt';

const { sin, cos, hypot, PI, max, min, abs, exp, sqrt, atan2, floor } = Math, TAU = 2 * PI;
export const PUSH = 8, FEET = 16;
const SELF = '#define NL_SELF .0011\n';          // stín savce se počítá bez pohybu svalů a srsti; bez 25 cm vůle by si sval vrhal černé skvrny sám na sebe

export const NAME = {
  whitetail: ['jelenec běloocasý', 'white-tailed deer'], muledeer: ['jelenec ušatý', 'mule deer'], elk: ['jelen wapiti', 'elk'], caribou: ['sob karibu', 'caribou'], pronghorn: ['vidloroh', 'pronghorn'], bison: ['bizon', 'bison'],
  brownbear: ['medvěd hnědý', 'brown bear'], blackbear: ['medvěd baribal', 'black bear'], wolf: ['vlk', 'wolf'], coyote: ['kojot', 'coyote'], alligator: ['aligátor severoamerický', 'American alligator'],
  baldeagle: ['orel bělohlavý', 'bald eagle'], goldeneagle: ['orel skalní', 'golden eagle'], redtail: ['káně rudoocasá', 'red-tailed hawk'], turkeyvulture: ['kondor krocanovitý', 'turkey vulture'], raven: ['krkavec', 'raven'], crow: ['vrána americká', 'American crow'],
  gull: ['racek', 'gull'], gulls: ['racek', 'gull'], goose: ['berneška velká', 'Canada goose'], geese: ['berneška velká', 'Canada goose'], cranes: ['jeřáb kanadský', 'sandhill crane'], swan: ['labuť malá', 'tundra swan'], duck: ['polák americký', 'redhead duck'],
  turkey: ['krocan divoký', 'wild turkey'], sagegrouse: ['tetřívek pelyňkový', 'sage-grouse'], snowyowl: ['sovice sněžní', 'snowy owl'],
};

/* stín zvířat: samostatná malá mapa hloubky ze směru slunce, kterou čtou všechny povrchy (js/camp.js) */
export const herdU = () => { const t = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return { herd: { value: t }, crop: { value: new T.Vector4() }, push: { value: Array.from({ length: PUSH }, () => new T.Vector4(0, 0, 0, 0)) }, feet: { value: Array.from({ length: FEET }, () => new T.Vector4(0, 0, 0, 0)) } }; };

/* kdo se dnes objeví: náhodný výběr podle krajiny, světla a oblačnosti; soubory se stahují hned */
/* v noci dravci, krkavci, krocani ani jeřábi nelétají: zůstanou vodní ptáci, tažné husy, sovy a savci */
const AWAKE = ['geese', 'goose', 'duck', 'swan', 'snowyowl', 'alligator'];
export async function choose(d, load, lite, still) {
  const rnd = Math.random, wild = (d.wild ?? []).filter((e) => d.time !== 'night' || e[0] in KIND || AWAKE.includes(e[0])), only = globalThis.nlWild, dusk = d.sky.height < 20, dull = (d.sky.cover ?? 0) > .6;
  const weight = (e) => (e[2] ?? 1) * (dusk || dull ? e[3]?.dusk ?? 1 : 1) * (e[0] in BIRDS && BIRDS[e[0]].how === 'soar' && dull ? .4 : 1);
  const draw = (list, n) => { const l = list.map((e) => [e, weight(e)]), out = []; while (l.length && out.length < n) { let s = 0; for (const e of l) s += e[1]; let r = rnd() * s, i = 0; while ((r -= l[i][1]) > 0 && i < l.length - 1) i++; out.push(l.splice(i, 1)[0][0]); } return out; };
  const beasts = wild.filter((e) => e[0] in KIND), ground = wild.filter((e) => ['walk', 'swim', 'sit', 'bask'].includes(BIRDS[e[0]]?.how)), air = wild.filter((e) => ['soar', 'rove', 'skein'].includes(BIRDS[e[0]]?.how));
  // vždycky přijde aspoň jedno stádo, které se pase a běhá; šelma nebo druhé stádo se k němu může přidat
  const herd = draw(beasts.filter((e) => !KIND[e[0]].hunter && !KIND[e[0]].forage), 1), more = still && herd.length ? [] : draw(beasts.filter((e) => e !== herd[0]), dusk || rnd() < .65 || !herd.length ? 1 : 0);
  const picks = only ? only.map((n) => wild.find((e) => e[0] === n) ?? [n, [3, 4], 1]) : [...herd, ...more, ...draw(ground, lite ? 1 : rnd() < .5 ? 2 : 1), ...draw(air, lite ? 1 : 2)];
  const book = picks.length ? await load.json('fauna.json') : {}, files = {};
  await Promise.all(picks.map(async ([n]) => { try { const [bin, map] = await Promise.all([load.bytes('f-' + n + '.bin'), book[n].ground ? load.image('t-' + n + '.webp', new T.Texture()) : null]); files[n] = { bin, map }; } catch (e) { console.warn(e); } }));
  return { picks: picks.filter((e) => files[e[0]]), book, files };
}

export async function fauna(w, { picks, book, files }) {
  const { scene, d, lite, still, height, bank, clear, blocks, leafy, U, renderer, sun, span, tune, std, view } = w, rnd = Math.random;
  const [cx, cz] = d.camp, pack = {}, herds = [], flocks = [], trash = [], life = {};

  /* ---------- kde se dá chodit ---------- */
  const grid = new Map(), key = (x, z) => floor(x / 3) + ',' + floor(z / 3); for (const b of blocks) { const k = key(b[0], b[1]); grid.get(k)?.push(b) ?? grid.set(k, [b]); }
  const near = (x, z, m) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b, r] of grid.get(key(x + i * 3, z + j * 3)) ?? []) if (hypot(x - a, z - b) < r + m) return true; return false; };
  const home = d.radius + (d.wildRoom ?? 30), free = (x, z, m = .5, wet = 1.2, off = 0, gap = 26) => { const r = hypot(x, z); return r > gap && r < 128 && bank(x, z) > wet && hypot(x - cx, z - cz) > home + off && clear(x, z, m + 1) && !near(x, z, m); };
  // je zvíře vidět? Výhled nesmí zakrýt dům, kopec ani keř: napřed se podle směru vyberou koruny v cestě, potom se zkouší terén
  const fans = Array.from({ length: 180 }, () => []); for (const [x, z, r] of leafy) { const e = hypot(x, z), a = atan2(x, z), q = Math.asin(min(.9, r / max(e, r))); for (let i = floor((a - q + TAU) / TAU * 180); i <= floor((a + q + TAU) / TAU * 180); i++) fans[i % 180].push([e, a, q]); }
  const eyeY = w.camera.position.y, seen = (x, z, tall = .8) => {
    const r = hypot(x, z), a = atan2(x, z), top = height(x, z) + tall; for (const [e, b, q] of fans[floor((a + TAU) / TAU * 180) % 180]) if (e < r - .5 && abs(wrap(a - b)) < q) return false;
    for (let t = 3; t < r - 1; t += t < 30 ? .9 : 2) { const u = x / r * t, v = z / r * t; if (!clear(u, v, .2) || height(u, v) > eyeY + (top - eyeY) * t / r) return false; } return true;
  };
  const small = (x, z, m, wet, off) => free(x, z, m, wet, off, 20), world = { scene, height, bank, free: small, camera: w.camera, deep: null };

  const material = tune(std({ side: T.FrontSide, envMapIntensity: 1.1 }), { lit: false, shiny: true, ...FUR(undefined, true), pars: SELF + FUR().pars + w.sky, uniforms: w.skyU, through: .34, end: FUR().rim + '{float dh=length(vW-cameraPosition);if(dh>50.){vec3 e=normalize(vW-cameraPosition);e.y=max(e.y,.015);outgoingLight=mix(outgoingLight,hazeAt(e),smoothstep(60.,420.,dh)*.42);}}' }); material.alphaToCoverage = true;
  const haze = '{float dh=length(vW-cameraPosition);if(dh>50.){vec3 e=normalize(vW-cameraPosition);e.y=max(e.y,.015);outgoingLight=mix(outgoingLight,hazeAt(e),smoothstep(60.,420.,dh)*.42);}}', hair_ = STRAND(NAMES.length); hair_.pars = SELF + SHEEN + hair_.pars;
  const lock = tune(std({ side: T.DoubleSide, roughness: .8, envMapIntensity: 1.1 }), { lit: false, ...hair_, flat: true, pars: hair_.pars + w.sky, uniforms: w.skyU, through: .4, end: hair_.end + haze }); lock.alphaToCoverage = true;
  let shells = lite ? 14 : 22;
  for (const [n] of picks) {
    if (n in KIND) {
      const B = Object.fromEntries(NAMES.map((e, i) => [e, i])), body = parse(files[n].bin, book[n], n), M = anatomy(book[n], B), P = body[0].index.array, at = body[0].attributes.position, len = []; for (let i = 0; i < body[0].userData.body; i += 9) len.push(hypot(at.getX(P[i]) - at.getX(P[i + 1]), at.getY(P[i]) - at.getY(P[i + 1]), at.getZ(P[i]) - at.getZ(P[i + 1]))); len.sort((a, b) => a - b);
      for (const g of body) coatShape(g, n);
      const all = [refine(body[0], len[floor(len.length * (lite ? .72 : .5))] * 1.15, n), ...body]; for (const g of all) flesh(g, M);
      pack[n] = all.map((g) => { const full = shelled(g, shells), bare = shelled(g, shells); bare.setDrawRange(0, g.userData.body); trash.push(full, bare); return [bare, full]; }); pack[n].locks = strands(all[0], lite ? 5000 : 16000, book[n]); if (pack[n].locks) trash.push(pack[n].locks);
    }
    else pack[n] = hatch(n, book[n], files[n], { ...w, trash });
  }

  /* místo pro stádo: vždycky stranou od domů. První se pase v dálce za osadou nebo vedle ní tak, aby bylo hned po otevření vidět; další jsou kolem dokola, kde se dá přijít na dohled. */
  function field(size, big, taken) {
    const lim = view.aspect < 1 ? .26 : .52, first = !taken.length;
    const room = (x, z) => { let n = 0; for (let k = 0; k < 8; k++) n += free(x + size * cos(k * PI / 4), z + size * sin(k * PI / 4), .6) ? 1 : 0; return n; };
    const look = (first) => {
    let best = null, score = -1e9, open = false;
    for (let i = 0; i < 900; i++) {
      const o = first ? any(-lim, lim) : (rnd() < .5 ? 1 : -1) * any(lim * .8, 2.6), r = first ? any(34, 118) : any(28 + big * 2, 86), a = view.yaw + o, x = r * sin(a), z = -r * cos(a); if (!free(x, z, 1)) continue;
      const bid = room(x, z) * .8 - (first ? max(0, r - 62) * .12 + abs(o) * 2 : abs(r - 40 - big * 4) * .08 + abs(o) * (taken.length ? 1.2 : 5)) - (taken.some((t) => hypot(t[0] - x, t[1] - z) < 20) ? 9 : 0) + rnd(); if (bid + 21 < score) continue;
      const vis = seen(x, z, big * .7), c = z / r * 2.6, e = -x / r * 2.6, s = bid + (vis ? 12 : 0) + (seen(x + c, z + e, big * .7) ? 4.5 : 0) + (seen(x - c, z - e, big * .7) ? 4.5 : 0);
      if (s > score) { score = s; best = [x, z]; open = vis; }
    }
    return [best, open]; };
    const [a, open] = look(first); if (!first || open) return a; const [b, ok] = look(false); return ok ? b : a;                       // když domy zakryjí celý výhled, usadí se stranou
  }
  const taken = [];
  const calm = (e) => (KIND[e[0]]?.hunter ? 1 : 0);                                    // napřed místo pro stáda, šelmy až potom
  for (const [n, [a, b], , o = {}] of [...picks].sort((p, q) => calm(p) - calm(q))) {
    if (!pack[n]) continue;
    if (!(n in KIND)) { flocks.push(new Flock(n, floor(any(a, b + .99)), pack[n], { ...w, world, free: small, seen, taken })); continue; }
    const k = KIND[n], count = floor(any(a, b + .99) * (b > 3 ? lite ? 1.3 : 1.7 : 1)), size = k.space * sqrt(count) * .5, at = field(max(1.5, size), book[n].scale, taken); if (!at) continue; taken.push(at);
    const g = { sp: n, k, list: [], x: at[0], z: at[1], off: 0, until: any(15, 40), alarm: 0, dash: any(2, 9) }; herds.push(g);
    const lead = view.yaw + any(-.6, .6) + (rnd() < .5 ? PI / 2 : -PI / 2);
    for (let i = 0; i < count; i++) {
      let x, z, t = 0; do { const r = i ? size * sqrt(rnd()) * (1 + t * .03) : t * .05, q = any(0, TAU), e = hypot(at[0], at[1]), u = r * cos(q) * .75, v = r * sin(q) * 1.25; x = at[0] + (u * at[1] + v * at[0]) / e; z = at[1] + (v * at[1] - u * at[0]) / e; } while (++t < 60 && (!free(x, z, .7) || g.list.some((m) => hypot(m.x - x, m.z - z) < k.space * .8)));
      if (t >= 60) continue; const male = o.males === false ? false : n === 'bison' || n === 'pronghorn' ? rnd() < .8 : n === 'caribou' ? rnd() < .75 : count === 1 || i === 0, female = male ? 1 : .86;
      const m = new Beast(world, n, book[n], pack[n].map((p) => p[male ? 1 : 0]), material, { locks: pack[n].locks, lock, x, z, h: PI - lead + any(-.7, .7), male, size: any(.95, 1.04) * female * (count > 3 && i === count - 1 ? .72 : 1) });
      m.g = g; g.list.push(m); decide(m, true); if (rnd() < k.rest && count > 1 && !globalThis.nlWild) act(m, 'rest', true); if (m.act === 'graze') m.graze.v = m.graze.to = 1;
    }
  }

  /* ---------- rozhodování ---------- */
  function act(m, a, now) {
    const k = m.k ??= KIND[m.sp]; m.act = a; m.goal = null; m.lie.to = a === 'rest' ? 1 : 0; m.drink = false; m.bite = .045; m.pace = k.walk; m.crouch.to = 0; if (now && a === 'rest') m.lie.v = 1;
    if (a === 'graze') { m.graze.to = 1; m.until = any(9, 34); m.hop = any(1.5, 7); m.nod.to = 0; m.turn.to = 0; }
    if (a === 'look') { m.graze.to = 0; m.until = any(2.5, 7); m.nod.to = any(.02, .14); m.turn.to = any(-.9, .9); m.glance = any(1.2, 2.6); for (const e of m.ears) e.to = any(-.1, .25); }
    if (a === 'walk') { m.graze.to = k.hunter || k.forage ? (rnd() < .45 ? .62 : .12) : .06; m.nod.to = 0; m.until = 40; m.turn.to = 0; }
    if (a === 'rest') { m.graze.to = 0; m.until = any(50, 160); m.nod.to = 0; m.glance = any(3, 9); }
    if (a === 'drink') { m.graze.to = 0; m.until = 60; }
    if (a === 'flee') { m.graze.to = 0; m.nod.to = .12; m.until = any(3, 5); m.pace = k.run * any(.82, .98); m.turn.to = 0; for (const e of m.ears) e.to = .7; }
    if (a === 'hunt') { m.graze.to = .18; m.crouch.to = .9; m.until = any(1.6, 3.4); m.turn.to = 0; for (const e of m.ears) e.to = -.3; }
  }
  function spotNear(g, x, z, r, m = .7, off = 2.5) { if (g.off < 0) off = g.off; for (let i = 0; i < 24; i++) { const a = any(0, TAU), q = r * sqrt(rnd()), X = x + q * cos(a), Z = z + q * sin(a); if (free(X, Z, m, 1.2, off)) return [X, Z]; } return null; }
  function shore(m) { let best = null, e = 1e9; for (let i = 0; i < 90; i++) { const a = any(0, TAU), r = any(2, 26), x = m.x + r * cos(a), z = m.z + r * sin(a), b = bank(x, z), h = hypot(x, z); if (b < .35 || b > .9 || h < 6 || hypot(x - cx, z - cz) < home || near(x, z, .5) || !clear(x, z, 1)) continue; if (r < e) { e = r; best = [x, z]; } } return best; }
  function decide(m, first) {
    const g = m.g, k = g.k, far = hypot(m.x - g.x, m.z - g.z), r = rnd();
    if (!first && far > k.space * sqrt(g.list.length) + 2.5) { act(m, 'walk'); m.goal = spotNear(g, g.x, g.z, k.space * sqrt(g.list.length) * .6); if (m.goal) return; }
    if (k.hunter) { if (r < .30) return act(m, 'look'); if (r < .48 && m.sp === 'coyote') return act(m, 'hunt'); act(m, 'walk'); m.goal = spotNear(g, m.x, m.z, 14); if (!m.goal) act(m, 'look'); return; }
    if (d.water && !first && r < .07) { const s = shore(m); if (s) { act(m, 'drink'); m.goal = s; return; } }
    if (r < .07 + k.look * .45 && m.act !== 'look') return act(m, 'look');
    if (r > 1 - k.rest * .3 && !first && !m.v) return act(m, 'rest');
    if (r > .86 && !first) { act(m, 'walk'); m.goal = spotNear(g, m.x, m.z, 5); if (m.goal) return; }
    act(m, 'graze');
  }
  function brain(m, dt) {
    const g = m.g, k = g.k; m.until -= dt; let want = 0, head = m.h;
    // mouchy, vítr a šelesty: švihnutí ocasem, natočení boltce
    if (rnd() < dt * .22) { const e = pick(m.ears); e.d += any(-9, 9); } if (rnd() < dt * .10) for (const e of m.ears) e.to = any(-.35, .55); if (rnd() < dt * k.tail) { m.tail[0].d += any(-9, 9); if (rnd() < .3) m.lift.d += 2.5; }
    m.tail[0].to = m.v * m.w * .3;
    if (m.act === 'graze') { m.hop -= dt; if (m.hop < 0 && !m.goal) { m.hop = any(2, 9); const a = m.h + any(-.7, .7), r = any(.5, 1.7), x = m.x + r * sin(a), z = m.z + r * cos(a); if (free(x, z, .6, 1.2, g.off)) { m.goal = [x, z]; m.pace = k.walk * .36; } else { m.goal = spotNear(g, m.x, m.z, 3); m.pace = k.walk * .5; } } }
    if (m.act === 'look' || m.act === 'rest') { m.glance -= dt; if (m.glance < 0) { m.glance = any(1.4, m.act === 'rest' ? 11 : 4); m.turn.to = any(-1, 1); m.nod.to = any(-.05, .15); if (m.act === 'rest' && rnd() < .2) m.nod.to = -.22; } }
    if (m.act === 'drink' && m.goal === null) { m.graze.to = 1; m.drink = true; m.bite = .012; }
    if (m.act === 'hunt' && m.until < .02 && !m.leap) { m.leap = 1e-4; m.crouch.to = 0; m.leapH = any(.45, .75); m.leapV = 2.1; }
    if (m.goal) { const dx = m.goal[0] - m.x, dz = m.goal[1] - m.z, r = hypot(dx, dz); head = atan2(dx, dz); want = m.pace * min(1, .25 + r / 1.4); if (r < .35 + m.v * .2) { m.goal = null; if (m.act === 'drink') { const a = atan2(m.x, m.z); let b = 9, q = a; for (let i = 0; i < 24; i++) { const c = i / 24 * TAU, v = bank(m.x + 1.2 * sin(c), m.z + 1.2 * cos(c)); if (v < b) { b = v; q = c; } } m.face = q; m.until = any(7, 14); } else if (m.act !== 'graze') m.until = min(m.until, 0); } }
    else if (m.act === 'drink' && m.face !== undefined) { head = m.face; if (abs(wrap(head - m.h)) < .1) m.face = undefined; }
    if (m.act === 'flee') { want = m.pace; head = m.away; const dx = m.x - cx, dz = m.z - cz, e = hypot(dx, dz) - home - 7; if (e < 0) { const out = atan2(dx, dz), q = wrap(head - out); if (abs(q) > 1.2) head = out + (q < 0 ? -1.2 : 1.2) * (1 + max(-1, e / 7)); m.away += clamp(wrap(head - m.away), -.6 * dt, .6 * dt); } }
    // rozestup a překážky
    let push = 0; for (const h of herds) for (const o of h.list) if (o !== m) { const dx = m.x - o.x, dz = m.z - o.z, r = hypot(dx, dz), s = (h === g ? k.space : 7) * .62; if (r < s && r > .01) { const a = atan2(dx, dz); if (want > .05) head += clamp(wrap(a - head), -1, 1) * (1 - r / s) * 1.1; else if (r < s * .6 && m.act !== 'rest' && !m.goal) { m.goal = [m.x + dx / r * 1.4, m.z + dz / r * 1.4]; m.pace = k.walk * .5; if (!free(...m.goal, .4, 1.2, g.off)) m.goal = null; } push++; } }
    if (want > .05) { let best = 0, cost = 1e9; for (const o of [0, .35, -.35, .8, -.8, 1.4, -1.4, 2.2, -2.2]) { const a = head + o; let c = abs(o) * 1.1; for (const r of [.9, 1.9, 3.2]) if (!free(m.x + r * sin(a), m.z + r * cos(a), .35, m.act === 'drink' ? .3 : .9, g.off)) c += 6 / r; if (c < cost) { cost = c; best = o; } } head += best; if (cost > 9) { want *= .3; if (rnd() < dt) { m.goal = null; m.until = 0; } } }
    const off = wrap(head - m.h), run = m.pace > k.walk * 1.8, lim = run ? 1.9 : 1.05; let tw = want > .05 || m.act === 'drink' ? clamp(off * 2.2, -lim, lim) : 0; if (abs(off) > 1.1 && want > .05) want *= .35;
    m.w += clamp(tw - m.w, -3.2 * dt, 3.2 * dt); if (m.lie.v > .03 || m.lie.to) want = 0, m.w *= .8; const acc = run ? 4.2 : 1.15; m.v += clamp(want - m.v, -acc * 1.4 * dt, acc * dt); if (!want && m.v < .02) m.v = 0; m.bend.to = clamp(m.w * .38, -.42, .42); if (want > .1 && m.act !== 'look') m.turn.to = clamp(off * .7, -.6, .6);
    if (m.leap) { m.leap += dt; const T_ = .62, u = m.leap / T_; if (u < 1) { m.jump = m.leapH * 4 * u * (1 - u); m.v = m.leapV; m.nod.to = .3 - u * 1.1; } else { m.leap = 0; m.jump = 0; m.v = .2; act(m, 'graze'); m.graze.v = .7; m.nod.to = 0; m.until = any(2, 5); } }
    else if (m.until < 0) { if (m.act === 'flee') { act(m, 'look'); m.until = any(5, 10); } else decide(m); }
    if (m.act !== 'look' && g.alarm > 0 && !m.lie.to && rnd() < dt * 1.6 * k.shy) { act(m, 'look'); m.turn.to = clamp(wrap(g.alarmAt - m.h), -1.2, 1.2); m.nod.to = .14; m.until = any(3, 7); m.glance = 5; }
  }
  function group(g, dt) {
    g.until -= dt; g.alarm -= dt; if (g.until < 0) { g.until = any(24, 60); const s = spotNear(g, g.x, g.z, 19, 1.4, 1); if (s && seen(...s)) { [g.x, g.z] = s; if (!g.k.hunter) for (const m of g.list) if (m.act !== 'rest' && rnd() < .7) m.until = min(m.until, any(0, 5)); } }
    // občas se celé stádo rozběhne a o kus dál se zase uklidní
    if (!g.k.forage && (g.dash -= dt) < 0) { g.dash = any(14, 34); let to = null; const wide = view.aspect < 1 ? .3 : .55; for (let i = 0; i < 190 && !to; i++) { const a = any(0, TAU), r = any(i < 150 ? 30 : 18, i < 120 ? 100 : 64), x = g.x + r * cos(a), z = g.z + r * sin(a); if (i < 120 && abs(wrap(atan2(x, -z) - view.yaw)) > wide) continue; if (free(x, z, 1.5, 1.2, 1) && [.25, .5, .75].every((q) => free(mix(g.x, x, q), mix(g.z, z, q), .8)) && (i > 160 || seen(x, z))) to = [x, z]; } if (to) { const a = atan2(to[0] - g.x, to[1] - g.z), t = hypot(to[0] - g.x, to[1] - g.z) / (g.k.run * .8); [g.x, g.z] = to; g.until = any(12, 30); for (const m of g.list) if (!m.lie.to || rnd() < .6) { m.lie.to = 0; m.away = a + any(-.12, .12); act(m, 'flee'); m.until = t * any(.85, 1.15); } } }
    if (rnd() < dt * .012 * g.k.shy) { g.alarm = any(1.5, 3); g.alarmAt = any(0, TAU); }
    // šelma v okolí: stádo zvedne hlavy, když se přiblíží, odběhne
    if (!g.k.hunter) for (const o of herds) if (o.k.hunter) for (const h of o.list) for (const m of g.list) { const dx = m.x - h.x, dz = m.z - h.z, r = hypot(dx, dz); if (r < 15) { g.alarm = max(g.alarm, 1); g.alarmAt = atan2(-dx, -dz); } if (r < 6.5 && m.act !== 'flee' && g.sp !== 'bison') { m.away = atan2(dx, dz); act(m, 'flee'); } }
  }

  /* ---------- stín a tráva ---------- */
  const size = lite ? 768 : 1024, map = new T.WebGLRenderTarget(size, size, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }), eye = new T.OrthographicCamera(-1, 1, 1, -1, 1, span.deep + 1), depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), q = V(), was = new T.Color(), white = new T.Color(1, 1, 1);
  eye.position.copy(sun.position); eye.lookAt(sun.target.position); eye.updateMatrixWorld(); const inv = eye.matrixWorld.clone().invert(); eye.layers.set(2);
  function shadow() {
    let a = 1e9, b = -1e9, c = 1e9, e = -1e9, any_ = 0; const all = []; for (const h of herds) all.push(...h.list); for (const f of flocks) all.push(...f.casters());
    for (const m of all) { if (m.far > 80) continue; q.copy(m.p?.[2] ?? m.pos).applyMatrix4(inv); const r = (m.s ?? .4) * 1.15 + .12; if (abs(q.x) > span.w / 2 || abs(q.y) > span.h / 2) continue; a = min(a, q.x - r); b = max(b, q.x + r); c = min(c, q.y - r); e = max(e, q.y + r); any_++; }
    if (!any_) { U.crop.value.set(0, 0, 0, 0); return; }
    Object.assign(eye, { left: a, right: b, bottom: c, top: e }); eye.updateProjectionMatrix();
    renderer.getClearColor(was); const al = renderer.getClearAlpha(); renderer.setClearColor(white, 1); scene.overrideMaterial = depth; renderer.setRenderTarget(map); renderer.render(scene, eye); scene.overrideMaterial = null; renderer.setClearColor(was, al);
    U.herd.value = map.texture; U.crop.value.set(a / span.w + .5, c / span.h + .5, span.w / (b - a), span.h / (e - c));
  }

  const eyeAt = { x: 0, z: 0 };
  function update(dt, cam) {
    const steps = dt > .05 ? 2 : 1, h = min(dt, .12) / steps * (still ? .0 : 1);
    for (let i = 0; i < steps; i++) for (const g of herds) { group(g, h); for (const m of g.list) { brain(m, h); m.x += sin(m.h) * m.v * h; m.z += cos(m.h) * m.v * h; m.h = wrap(m.h + m.w * h); m.step(h); } }
    { let i = 0; const F = U.feet.value; for (const g of herds) for (const m of g.list) if (i < FEET) F[i++].set(m.x, m.z, sin(m.h) / m.s, cos(m.h) / m.s); while (i < FEET) F[i++].set(0, 0, 0, 0); }
    { const all = herds.flatMap((g) => g.list).sort((a, b) => a.far - b.far); all.forEach((m, i) => { m.rank = i; }); }
    let p = 0; const P = U.push.value; for (const g of herds) for (const m of g.list) { m.pose(min(dt, .12) * (still ? .25 : 1)); m.show(eyeAt, shells, w.tall?.()); if (p < PUSH && m.far < 60) P[p++].set(m.x, m.z, m.s * mix(.55, .8, m.lie.v), 1); } for (const f of flocks) for (const b of f.casters()) if (p < PUSH && b.far < 24) P[p++].set(b.pos.x, b.pos.z, b.s * .9 + .12, 1); while (p < PUSH) P[p++].set(0, 0, 0, 0);
    for (const f of flocks) f.update(min(dt, .12) * (still ? .3 : 1), cam);
    shadow();
  }
  return Object.assign(life, {
    /* kde kdo právě je: nejbližší zvíře od každého druhu, pro zvuk (js/sound.js) */
    whereabouts() { const all = {}; for (const g of herds) for (const m of g.list) { const r = hypot(m.x, m.z); if (!(all[g.sp]?.[3] < r)) all[g.sp] = [g.sp, m.x, m.z, r]; } for (const f of flocks) for (const b of f.list) { const p = b.pos, r = hypot(p.x, p.z); if (!b.away && !(all[f.sp]?.[3] < r) || !all[f.sp] && r < 160) all[f.sp] = [f.sp, p.x, p.z, r]; } return Object.values(all); },
    update, herds, flocks, names: [...new Set([...herds, ...flocks].filter((g) => g.list.length).map((g) => g.sp))],
    lighten() { shells = max(7, shells - 4); },
    dispose() { for (const g of herds) for (const m of g.list) m.remove(); for (const f of flocks) f.dispose(); trash.forEach((t) => t.dispose()); material.dispose(); lock.dispose(); map.dispose(); depth.dispose(); U.crop.value.set(0, 0, 0, 0); },
  });
}
