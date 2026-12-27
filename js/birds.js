/* Ptáci v krajině osad: plachtění v kroužcích, hejno v klínu, let nad břehem, chůze a pastva na zemi, plavání. Volá je js/fauna.js.
   Letící pták se řídí náklonem: čím víc se nakloní, tím ostřeji zatáčí, a výšku nabírá jen máváním nebo ve stoupavém proudu. */
import * as T from '../vendor/three/three.js';
import { parse, shelled, FUR, Spring, clamp, mix, smooth, wrap, V, any, pick } from 'nl/beasts';

const { sin, cos, tan, hypot, PI, max, min, abs, exp, sqrt, atan2, acos, floor } = Math, TAU = 2 * PI, rnd = Math.random;
/* how = způsob života; di = vzepětí křídel při plachtění, hang = svěšení konců křídel, beat = počet mávnutí za sekundu, v = rychlost letu */
export const BIRDS = {
  baldeagle: { how: 'soar', v: 10.5, di: .03, hang: .02, beat: 2.3, glide: .85 }, goldeneagle: { how: 'soar', v: 11, di: .12, hang: .02, beat: 2.3, glide: .9 },
  redtail: { how: 'soar', v: 8.5, di: .13, hang: .0, beat: 3, glide: .8 }, turkeyvulture: { how: 'soar', v: 9, di: .30, hang: .04, beat: 2.4, glide: .96, rock: .12 },
  raven: { how: 'rove', v: 9.5, di: .04, hang: .06, beat: 3.3, glide: .35, high: [9, 20] }, gulls: { how: 'rove', v: 8.5, di: .16, hang: .34, beat: 2.8, glide: .55, high: [5, 14], water: 1 },
  geese: { how: 'skein', v: 14, di: .04, hang: .05, beat: 4.2 }, cranes: { how: 'skein', v: 12, di: .02, hang: .03, beat: 2.6 },
  goose: { how: 'walk', walk: .42, eat: 1, space: 1.3, low: [1.5, 2.35, 1.5], tip: .30 }, turkey: { how: 'walk', walk: .55, eat: .75, space: 1.4, low: [1.25, 1.95, 1.1], tip: .42, bob: 1 },
  sagegrouse: { how: 'walk', walk: .3, eat: .7, space: 1.1, low: [.9, 1.4, .9], tip: .45, bob: 1 }, crow: { how: 'walk', walk: .32, eat: .5, space: 1.8, low: [.45, .6, .35], tip: .40, bob: .6, up: .55 }, gull: { how: 'walk', walk: .4, eat: .22, space: 1.6, low: [.9, 1.3, .7], tip: .45, bob: .4, shore: 1 },
  swan: { how: 'swim', v: .35, space: 2.4, low: [1.7, 2.6, 1.6], dip: .25 }, duck: { how: 'swim', v: .32, space: 1, low: [1.5, 2.2, 1.2], dip: .35, lean: .52 }, drake: { how: 'swim', v: .32, space: 1 },
  snowyowl: { how: 'sit' }, alligator: { how: 'bask', v: .28, space: 5 },
};
const F = ['body', 'neck', 'head', 'tail', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'], FP = [-1, 0, 1, 0, 0, 4, 5, 0, 7, 8], GP = [-1, 0, 1, 2, 0, 0, 5, 6, 0, 8, 9], LP = [-1, 0, 1, 2, 0, 4, 5, 6, 3, 0, 0];
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), pool = Array.from({ length: 24 }, () => new T.Quaternion()), ev = new T.Euler(), tv = V(), ts = V(), tw = V(); let pi = 0;
const next = () => pool[pi = (pi + 1) % 24], QE = (x, y, z) => next().setFromEuler(ev.set(x, y, z, 'YXZ'));

export function hatch(n, info, { bin, map }, w) {
  if (map) { map.colorSpace = T.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; map.needsUpdate = true; w.trash.push(map); }
  const count = info.joints.length, fur = info.fur > 0 ? (w.lite ? 7 : 10) : 1, geos = parse(bin, info).map((g) => { const h = shelled(g, fur); w.trash.push(h); return h; });
  const m = w.tune(w.std({ map, side: T.DoubleSide }), { ...FUR(count), pars: FUR(count).pars + w.sky, uniforms: w.skyU, through: info.ground ? .1 : .32, end: '{float dh=length(vW-cameraPosition);if(dh>40.){vec3 e=normalize(vW-cameraPosition);e.y=max(e.y,.015);outgoingLight=mix(outgoingLight,hazeAt(e),smoothstep(40.,420.,dh)*.7);}}' }); m.alphaToCoverage = true;
  return { geos, material: m, fur, info };
}

/* jeden pták: kosti, pero po peru připojené k tělu */
export class Bird {
  constructor(w, kit, size) {
    const { info, geos, material } = kit, n = info.joints.length; this.info = info; this.s = info.scale * size; this.J = info.joints.map((j) => V(...j)); this.p = this.J.map(() => V()); this.q = this.J.map(() => new T.Quaternion()); this.up = info.fly ? FP : info.long ? LP : GP; this.pos = V(); this.kit = kit; this.w = w;
    this.bones = Array.from({ length: n + 1 }, () => { const b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    this.meshes = geos.map((g) => { const l = g.userData, inv = this.J.map((j) => new T.Matrix4().makeScale(l.s, l.s, l.s).setPosition(l.c[0] - j.x, l.c[1] - j.y, l.c[2] - j.z)); inv.push(new T.Matrix4()); const m = new T.SkinnedMesh(g, material); m.bind(new T.Skeleton(this.bones, inv), new T.Matrix4()); m.receiveShadow = !!info.ground; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.boundingSphere = new T.Sphere(V(), this.s * .75); m.visible = false; if (info.ground) m.layers.enable(2); m.onBeforeRender = (r, sc, cam) => { g.instanceCount = cam === w.camera ? this.shells : 1; }; w.scene.add(m); return m; });
    const D = this.D = this.bones[n].matrixWorld.elements, t = any(.9, 1.08); D.fill(0); D[0] = t * any(.98, 1.02); D[1] = t; D[2] = t; D[3] = 1; this.age = any(0, 60); this.h = 0; this.v = 0; this.turn = new Spring(0, 7); this.nod = new Spring(0, 6); this.low = new Spring(0, 4.5); this.tw = new Spring(0, 5); this.blink = any(1, 6);
  }
  kid(i, r) { const a = this.up[i]; this.q[i].copy(this.q[a]).multiply(r); this.p[i].copy(this.J[i]).sub(this.J[a]).multiplyScalar(this.s).applyQuaternion(this.q[a]).add(this.p[a]); }
  done(cam) {
    const { info, D, s } = this, d = this.far = hypot(this.p[0].x, this.p[0].y - cam.position.y, this.p[0].z), i = this.meshes.length > 1 && d > 15 ? 1 : 0; this.shells = info.fur ? (d < 14 ? this.kit.fur : 4) : 1;
    this.meshes.forEach((m, k) => { m.visible = k === i && !this.away; if (k !== i) return; m.boundingSphere.center.copy(this.p[0]); const l = m.geometry.userData; D[4] = l.s; D[5] = info.fur; D[6] = info.fur / l.s; D[7] = s; D[8] = l.c[0]; D[9] = l.c[1]; D[10] = l.c[2]; D[11] = (this.kit.fur - 1) / max(1, this.shells - 1); });
    this.p.forEach((p, k) => this.bones[k].matrixWorld.compose(p, this.q[k], ts.setScalar(s)));
  }
  remove() { for (const m of this.meshes) { this.w.scene.remove(m); m.skeleton.dispose(); } }

  /* ---------- let ---------- */
  wings(dt, k, power) {
    this.amp ??= new Spring(power, 2.2); this.amp.to = power; const A = clamp(this.amp.go(dt), 0, 1), t = this.age += dt; this.beat = (this.beat ?? any(0, TAU)) + dt * TAU * k.beat * mix(.55, 1, A) * (1 + .06 * sin(t * .9));
    const b = this.beat, S = sin(b), down = cos(b), up = max(0, down), a = A * .62, gust = .035 * sin(t * 1.1 + 2) + .02 * sin(t * 2.7), s = this.s;
    const q = this.q[0].copy(QE(-(this.climb ?? 0) - .05 * A * cos(b + .4), this.h, 0)).multiply(QE(0, 0, this.bank ?? 0)); this.p[0].copy(this.pos); this.p[0].y -= S * .045 * s * A; void q;
    this.kid(1, QE((this.climb ?? 0) * .3 + .02 * sin(t * .7), this.turn.v * .4, 0)); this.kid(2, QE((this.climb ?? 0) * .3, this.turn.go(dt) * .6, -(this.bank ?? 0) * .7)); this.kid(3, QE(-.05 + .06 * A * sin(b - 1) - .10 * abs(this.bank ?? 0), 0, clamp((this.steer ?? 0) * .8, -.4, .4) + .05 * sin(t * 1.7)));
    for (const [i, m] of [[4, 1], [7, -1]]) {
      const g = gust * m + (this.bank ?? 0) * .10, e = k.di * (1 - A * .7) + g * m + a * S + a * .10, f = -k.hang * .5 * (1 - A) + a * .38 * sin(b - .75) - a * .30 * up, h = -k.hang * (1 - A * .5) + a * .62 * sin(b - 1.35) + .05 * (1 - A) + g * .5;
      this.kid(i, QE(-.16 * A * down, -m * (.16 * A * up), m * e)); this.kid(i + 1, QE(-.08 * A * down, m * (.30 * A * up + .03 * (1 - A)), m * f)); this.kid(i + 2, QE(-.10 * A * down, m * (.42 * A * up), m * h));
    }
  }

  /* ---------- na zemi a na vodě ---------- */
  neck(e, k, body, target) {                                                          // skloní krk tak, aby zobák došel na danou výšku
    const { J, s, info } = this, a0 = this.p[1], seg = [[J[2].z - J[1].z, J[2].y - J[1].y], [J[3].z - J[2].z, J[3].y - J[2].y], [info.tips.head[2] - J[3].z, info.tips.head[1] - J[3].y]], ang = (u) => [-k.low[0] * u, -k.low[1] * u, -k.low[2] * u];
    if (e < .02 || target === undefined) return ang(max(0, e) * .4); const y = (u) => { const a = ang(u); let v = a0.y; for (let i = 0; i < 3; i++) v += (seg[i][0] * sin(a[i] - body) + seg[i][1] * cos(a[i] - body)) * s; return v; };
    let a = 0, b = 1.25; for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (y(m) > target) a = m; else b = m; } return ang(a * e);
  }
  head(k, body, e, target, dt, bob = 0) {
    const t = this.age, look = this.turn.go(dt), nod = this.nod.go(dt); this.kid(1, QE(0, 0, 0)); const a = this.neck(e, k, body, target), up = (k.up ?? 0) * (1 - e);
    this.kid(1, QE(-a[0] - up * .3 - body * .5 * (1 - e) + bob * .30, look * .25, 0)); this.kid(2, QE(-(a[1] - a[0]) - up * .5 - body * .5 * (1 - e) - bob * .22, look * .30, 0)); this.kid(3, QE(-(a[2] - a[1]) - up * .3 - nod - bob * .08 + (e > .85 ? .10 * max(0, sin(t * 9)) : 0), look * .45, this.tilt ?? 0)); this.kid(4, QE(.04 * sin(t * .8) + (this.wag ?? 0), .04 * sin(t * 1.3), 0));
  }
  stand(dt, k, world) {
    const { J, s, info } = this, c = cos(this.h), n = sin(this.h), leg = (J[6].distanceTo(J[5]) + J[7].distanceTo(J[6])) * s, moving = this.v > .03, freq = this.v / (leg * 1.05 + .02); this.age += dt; if (moving) this.phase = ((this.phase ?? 0) + dt * freq) % 1; const ph = this.phase ?? 0;
    this.feet ??= [1, -1].map((m) => ({ m, f: null, t: -1, a: V(), b: V(), last: 0 })); const e = clamp(this.low.go(dt), 0, 1.05);
    for (const l of this.feet) {
      const hx = J[7].x * l.m * s * (moving ? .7 : 1), hz = J[7].z * s, x = this.pos.x + hx * c + hz * n, z = this.pos.z + hz * c - hx * n; l.f ??= V(x, world.height(x, z), z); const p = (ph + (l.m > 0 ? 0 : .5)) % 1;
      if (l.t < 0 && (moving ? p > .6 && l.last <= .6 : hypot(l.f.x - x, l.f.z - z) > leg * .3 && this.feet.every((o) => o.t < 0))) { l.t = 0; l.a.copy(l.f); l.d = moving ? clamp(.4 / max(freq, .5), .1, .4) : .25; }
      l.last = p; if (l.t >= 0) { l.t += dt / l.d; const u = min(1, l.t), q = u * u * (3 - 2 * u), ah = moving ? (1 - u) * l.d + .3 / max(freq, .5) : 0; if (u < .8) l.b.set(x + n * this.v * ah, 0, z + c * this.v * ah); l.f.x = mix(l.a.x, l.b.x, q); l.f.z = mix(l.a.z, l.b.z, q); l.f.y = world.height(l.f.x, l.f.z) + leg * .22 * sin(PI * u); l.u = sin(PI * u); if (l.t >= 1) { l.t = -1; l.u = 0; } }
    }
    const g = (this.feet[0].f.y + this.feet[1].f.y) / 2 - .5 * max(this.feet[0].t >= 0 ? leg * .22 * this.feet[0].u : 0, this.feet[1].t >= 0 ? leg * .22 * this.feet[1].u : 0), tip = e * k.tip, sway = moving ? .05 * sin(ph * TAU) : 0;
    this.q[0].copy(QE(tip, this.h, sway)); this.p[0].set(this.pos.x, g + (J[0].y - info.y0 - (info.squat ?? 0) - .015 * e) * s + (moving ? .008 * s * cos(ph * TAU * 2) : .002 * s * sin(this.age * 2.2)), this.pos.z); this.y = g;
    const saw = (ph * 2) % 1, bob = moving && k.bob ? k.bob * (saw < .7 ? mix(1, -1, saw / .7) : mix(-1, 1, (saw - .7) / .3)) * .5 : 0; this.head(k, tip, e, e > .05 ? world.height(this.pos.x + n * .3 * s, this.pos.z + c * .3 * s) + .012 : undefined, dt, bob);
    for (const l of this.feet) {
      const i = l.m > 0 ? 5 : 8, K = this.p[i].copy(J[i]).sub(J[0]).multiplyScalar(s).applyQuaternion(this.q[0]).add(this.p[0]), l1 = J[6].distanceTo(J[5]) * s, l2 = J[7].distanceTo(J[6]) * s, to = tv.copy(l.f); to.y += (J[7].y - info.y0) * s; const d = tw.copy(to).sub(K), L = clamp(d.length(), abs(l1 - l2) + .001, l1 + l2 - .0005); d.normalize();
      const fw = (l.fw ??= V()).set(n, 0, c); fw.addScaledVector(d, -fw.dot(d)).normalize(); const ca = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), sa = sqrt(1 - ca * ca), A = this.p[i + 1].copy(K).addScaledVector(d, l1 * ca).addScaledVector(fw, -l1 * sa); this.p[i + 2].copy(K).addScaledVector(d, L);
      const aim = (q, a, b, from) => { const r = V().copy(b).sub(a).normalize(); q.setFromUnitVectors(from, r.applyQuaternion(next().setFromAxisAngle(Y, -this.h))).premultiply(next().setFromAxisAngle(Y, this.h)); };
      aim(this.q[i], K, A, V().copy(J[6]).sub(J[5]).setX(0).normalize()); aim(this.q[i + 1], A, this.p[i + 2], V().copy(J[7]).sub(J[6]).setX(0).normalize()); this.q[i + 2].copy(QE((l.u ?? 0) * .9, this.h, 0));
    }
  }
  float(dt, k) {
    const { J, s, info } = this, t = this.age += dt, e = clamp(this.low.go(dt), 0, 1), lean = k.lean ?? 0, r = .03 * sin(t * 1.3) + .02 * sin(t * 2.1 + 1); this.q[0].copy(QE(lean + r * .6 + e * .12, this.h, r)); this.p[0].set(this.pos.x, (J[0].y - info.swim) * s + .012 * sin(t * 1.7) * s, this.pos.z);
    this.head(k, lean, e, e > .05 ? -.06 * s : undefined, dt, .10 * sin(t * 2.4) * min(1, this.v * 3)); for (const i of [5, 6, 7, 8, 9, 10]) this.kid(i, QE(i === 5 || i === 8 ? .9 : 0, 0, 0));
  }
  /* aligátor: na břehu se vyhřívá s otevřenou tlamou, ve vodě pluje a veslují mu ocas a trup */
  bask(dt, k, world) {
    const { J, s } = this, t = this.age += dt, c = cos(this.h), n = sin(this.h), h = (x, z) => world.height(this.pos.x + (x * c + z * n) * s, this.pos.z + (z * c - x * n) * s); let y, p = 0, r = 0;
    if (this.wet) y = -.60 * s + .008 * sin(t * .9); else { const a = h(0, 2.4), b = h(0, -.8), e = h(.6, .8), f = h(-.6, .8); p = atan2(a - b, 3.2 * s); r = atan2(e - f, 1.2 * s); y = max(h(0, .8), (a + b) / 2) - .02 * s; }
    this.q[0].copy(QE(-p, this.h, r + (this.wet ? .02 * sin(t * .8) : 0))); this.p[0].copy(J[0]).multiplyScalar(s).sub(tw.set(0, 0, J[0].z * s)).applyQuaternion(this.q[0]).add(tv.set(this.pos.x, y, this.pos.z)); if (!this.wet) this.p[0].y += .012 * s * sin(t * 1.1);
    const look = this.turn.go(dt), up = this.nod.go(dt), w = this.wet ? 1 : 0, g = this.v / k.v, S = (o) => (.05 + .20 * g) * w * sin(t * 2.3 - o) + (1 - w) * (.05 * sin(t * .13 + o) + this.tw.v * .5); this.tw.go(dt);
    this.kid(1, QE(-up * .4, look * .4 + .05 * w * g * sin(t * 2.3 + 1), 0)); this.kid(2, QE(-up * .3, look * .35, 0)); this.kid(3, QE(-up * .4 - (w ? .10 : 0), look * .35, 0)); this.kid(4, QE(0, S(0), 0)); this.kid(5, QE(0, S(.9) * 1.2, 0)); this.kid(6, QE(0, S(1.8) * 1.4, 0)); this.kid(7, QE(0, S(2.7) * 1.6, 0)); this.kid(8, QE(-.23 * this.low.go(dt, .9), 0, 0)); this.kid(9, QE(0, 0, 0)); this.kid(10, QE(0, 0, 0));
  }
  sit(dt, k, world) {
    const { J, s, info } = this, t = this.age += dt, y = this.seat ?? world.height(this.pos.x, this.pos.z);
    this.q[0].copy(QE(.006 * sin(t * 3), this.h, 0)); this.p[0].set(this.pos.x, y + (J[0].y - info.y0) * s, this.pos.z); const e = this.low.go(dt), look = this.turn.go(dt), nod = this.nod.go(dt);
    this.kid(1, QE(e * .5, look * .15, 0)); this.kid(2, QE(e * .5, look * .15, 0)); this.kid(3, QE(e * .4 - nod, look * .7, 0)); this.kid(4, QE(0, 0, 0)); for (const i of [5, 6, 7, 8, 9, 10]) this.kid(i, QE(0, 0, 0));
  }
}

export class Flock {
  constructor(sp, count, kit, w) {
    Object.assign(this, { sp, w, k: BIRDS[sp], list: [] }); const { k } = this, { view, d, world, free, bank, taken } = w; this.at = V(); this.spin = rnd() < .5 ? 1 : -1; this.wait = any(4, 16);
    const add = (size = any(.94, 1.06)) => { const b = new Bird(w, kit, size); b.k = k; this.list.push(b); return b; }, face = (o, r) => [r * sin(view.yaw + o), -r * cos(view.yaw + o)], lim = view.aspect < 1 ? .32 : .6;
    if (k.how === 'soar') { for (let i = 0; i < min(count, 3); i++) { const b = add(), q = any(30, 46) * (kit.info.scale > 1.6 ? 1.2 : 1), [x, z] = face(any(-lim, lim), q); b.c = V(x, 2 + q * any(.19, .31) + i * 2.5, z); b.r = any(10, 17); const a = any(0, TAU); b.pos.set(x + b.r * cos(a), b.c.y, z + b.r * sin(a)); b.h = -a * 1 + (this.spin > 0 ? PI : 0); b.v = k.v; } }
    if (k.how === 'rove') for (let i = 0; i < count; i++) { const b = add(), [x, z] = this.airy(i); b.pos.set(x, any(...k.high), z); b.goal = V(...this.airy(i, 1)); b.h = any(0, TAU); b.v = k.v; b.power = 1; b.flap = any(.5, 2); }
    if (k.how === 'skein') for (let i = 0; i < min(count, w.lite ? 9 : 13); i++) { const b = add(), m = i % 2 ? 1 : -1, j = floor((i + 1) / 2); b.slot = [m * j * (1.35 + .1 * rnd()) * kit.info.scale * .75, -j * 1.5 * kit.info.scale]; b.away = true; b.v = k.v; b.drift = any(0, 9); }
    const tall = (d.grass.n ?? 1) * (d.grass.h ?? 1) > .7 ? 1 : 0;                              // ve vysoké trávě se menší ptáci drží na kraji osady, kde je sešlapaná
    if (k.how === 'walk') { let best = null, sc = -1e9; for (let i = 0; i < 380; i++) { const o = rnd() < .8 ? any(-lim, lim) : any(-1.3, 1.3), r = any(5.5, 15), [x, z] = face(o, r); if (!free(x, z, .5, k.shore ? .25 : .9, -1)) continue; const s = -tall * max(0, hypot(x - d.camp[0], z - d.camp[1]) - d.radius - 1) * .7 - abs(o) * 5 - abs(r - 8.5) * .25 - (k.shore ? abs(bank(x, z) - 1) * 1.6 : 0) - (taken.some((t) => hypot(t[0] - x, t[1] - z) < 4.5) ? 6 : 0) + (w.seen(x, z) ? 5 : 0) + rnd(); if (s > sc) { sc = s; best = [x, z]; } }
      if (best) { taken.push(best); this.at.set(best[0], 0, best[1]); for (let i = 0; i < count; i++) for (let t = 0; t < 50; t++) { const a = any(0, TAU), r = k.space * sqrt(count) * .6 * sqrt(rnd()) * (1 + t * .03), x = best[0] + r * cos(a), z = best[1] + r * sin(a); if (!free(x, z, .3, k.shore ? .2 : .7) || this.list.some((b) => hypot(b.pos.x - x, b.pos.z - z) < k.space * .7)) continue; const b = add(); b.pos.set(x, 0, z); b.h = any(0, TAU); this.think(b); b.low.v = b.low.to; break; } } }
    if (k.how === 'swim') { let best = null, sc = -1e9; for (let i = 0; i < 380; i++) { const o = rnd() < .8 ? any(-lim, lim) : any(-1.4, 1.4), r = any(5, 24), [x, z] = face(o, r); if (bank(x, z) > -1.1) continue; const s = -abs(o) * 5 - abs(r - 11) * .2 + (w.seen(x, z) ? 5 : 0) - (taken.some((t) => hypot(t[0] - x, t[1] - z) < 3) ? 4 : 0) + rnd(); if (s > sc) { sc = s; best = [x, z]; } }
      if (best) { taken.push(best); this.at.set(best[0], 0, best[1]); const h0 = any(0, TAU); for (let i = 0; i < count; i++) for (let t = 0; t < 50; t++) { const a = any(0, TAU), r = k.space * sqrt(count) * .7 * sqrt(rnd()) * (1 + t * .03), x = best[0] + r * cos(a), z = best[1] + r * sin(a); if (bank(x, z) > -.7 || this.list.some((b) => hypot(b.pos.x - x, b.pos.z - z) < k.space * .7)) continue; const b = add(); b.pos.set(x, 0, z); b.h = h0 + any(-.7, .7); this.think(b); break; } } }
    if (k.how === 'bask') for (let i = 0; i < count; i++) { let best = null, sc = -1e9; const swims = i > 0; for (let j = 0; j < 420; j++) { const o = rnd() < .8 ? any(-lim, lim) : any(-1.4, 1.4), r = any(swims ? 8 : 6.5, 24), [x, z] = face(o, r), b = bank(x, z); if (swims ? b > -2.4 : b < .7 || b > 3.6 || !free(x, z, 1, .6) || !free(x + 1.2, z, .5, .3) || !free(x - 1.2, z, .5, .3)) continue; const s = -abs(o) * 5 - abs(r - 10) * .25 + (w.seen(x, z) ? 5 : 0) - (taken.some((t) => hypot(t[0] - x, t[1] - z) < 4) ? 6 : 0) + rnd(); if (s > sc) { sc = s; best = [x, z]; } }
      if (!best) continue; taken.push(best); this.at.set(best[0], 0, best[1]); const b = add(any(.8, 1.1)); b.pos.set(best[0], 0, best[1]); b.wet = swims; b.h = PI - view.yaw + (rnd() < .5 ? 1 : -1) * any(.7, 1.7); b.aim = b.h; b.low.v = b.low.to = swims ? 1 : 0; this.think(b); }
    if (k.how === 'sit') { let best = null, sc = -1e9; const st = [...w.stones]; for (let i = 0; i < 300; i++) { const o = any(-lim, lim) * 1.1, r = any(4.8, 13), [x, z] = face(o, r); if (free(x, z, .3)) st.push([x, z]); } for (const [x, z, y] of st) { const r = hypot(x, z), o = abs(wrap(atan2(x, -z) - view.yaw)); if (r < 4.6 || r > 22 || hypot(x - d.camp[0], z - d.camp[1]) < d.radius + 1.5) continue; const s = -o * 5 - abs(r - 8) * .3 + (y !== undefined ? 3.5 : 0) + (w.seen(x, z) ? 5 : 0) - (taken.some((t) => hypot(t[0] - x, t[1] - z) < 3) ? 5 : 0) + rnd(); if (s > sc) { sc = s; best = [x, z, y]; } }
      if (best) { taken.push(best); this.at.set(best[0], 0, best[1]); const b = add(); b.pos.set(best[0], 0, best[1]); b.seat = best[2]; b.h = PI - view.yaw + any(-1.1, 1.1); this.think(b); } }
  }
  airy(i, y) { const { w, k } = this, a = w.view.yaw + any(-1.2, 1.2), r = any(16, 58); let x = r * sin(a), z = -r * cos(a); if (k.water && w.d.water) for (let j = 0; j < 20 && w.bank(x, z) > 6; j++) { const c = any(0, TAU), q = any(12, 60); x = q * sin(c); z = -q * cos(c); } return y ? [x, any(...k.high), z] : [x, z]; }
  think(b) {
    const { k, w } = this, r = rnd();
    if (k.how === 'walk') { b.goal = null; if (r < k.eat) { b.low.to = 1; b.until = any(2.5, 9); } else if (r < k.eat + (1 - k.eat) * .6) { b.low.to = 0; b.until = any(1.5, 5); b.turn.to = any(-1.1, 1.1); b.nod.to = any(-.05, .2); } else { b.low.to = 0; b.until = 9; b.turn.to = 0; for (let i = 0; i < 14; i++) { const a = any(0, TAU), q = any(.5, 1) * k.space * sqrt(this.list.length) + 1, x = this.at.x + q * cos(a), z = this.at.z + q * sin(a); if (w.free(x, z, .3, k.shore ? .2 : .7)) { b.goal = [x, z]; break; } } } }
    if (k.how === 'swim') { b.until = any(4, 13); b.low.to = r < k.dip ? 1 : 0; b.turn.to = b.low.to ? 0 : any(-.6, .6); b.want = b.low.to ? .04 : any(.4, 1.1) * k.v; b.aim = b.h + any(-1.1, 1.1); if (rnd() < .3) b.wagging = 1; }
    if (k.how === 'bask') { b.until = any(6, 18); b.turn.to = any(-.35, .35) * (b.wet ? .5 : 1); b.nod.to = b.wet ? 0 : any(-.02, .08); if (b.wet) { b.want = k.v * (rnd() < .4 ? 0 : any(.6, 1)); b.aim = b.h + any(-.6, .6); } else { b.low.to = rnd() < .4 ? 1 : 0; if (rnd() < .4) b.tw.to = any(-.35, .35); } }
    if (k.how === 'sit') { b.until = any(2, 9); b.turn.to = any(-1.5, 1.5); b.nod.to = any(-.1, .1); }
  }
  update(dt, cam) {
    const { k, w, list } = this; if (k.how === 'skein') this.skein(dt);
    for (const b of list) {
      if (k.how === 'soar') {
        // stoupavý proud: kroužek se pomalu posouvá po větru, náklon drží poloměr
        b.c.x += dt * .22; b.c.z += dt * .08; if (hypot(b.c.x, b.c.z) > 85) b.c.multiplyScalar(1 - dt * .02); const dx = b.pos.x - b.c.x, dz = b.pos.z - b.c.z, r = hypot(dx, dz), tan_ = atan2(dx, dz) + this.spin * PI / 2, off = wrap(tan_ + this.spin * clamp((r - b.r) / b.r, -1, 1) * .9 - b.h);
        const want = clamp(this.spin * b.v / b.r / 9.8 * b.v + off * 1.2, -.75, .75); b.bankS ??= new Spring(want, 1.6); b.bankS.to = want + (k.rock ?? .03) * sin(b.age * 1.9) * sin(b.age * .7); const ba = b.bankS.go(dt); b.steer = off; b.h = wrap(b.h + dt * 9.8 * tan(ba) / b.v); b.bank = -ba; const cl = .055 * sin(b.age * .21 + b.r) + .02 * sin(b.age * .9); b.climb = cl; b.v += (k.v * (1 - cl * 2) - b.v) * dt;
        b.flap = (b.flap ?? any(4, 12)) - dt; if (b.flap < 0) { b.beating = !b.beating; b.flap = b.beating ? any(.9, 2) : any(6, 20) * k.glide; if (rnd() < .3) b.turn.to = any(-.7, .7); } b.pos.addScaledVector(tv.set(sin(b.h) * cos(cl), sin(cl), cos(b.h) * cos(cl)), b.v * dt); b.wings(dt, k, b.beating ? .75 : 0);
      } else if (k.how === 'rove') {
        const dx = b.goal.x - b.pos.x, dz = b.goal.z - b.pos.z, r = hypot(dx, dz); if (r < 9) b.goal.set(...this.airy(0, 1)); const g = w.height(b.pos.x, b.pos.z), want = clamp(wrap(atan2(dx, dz) - b.h) * 1.1, -.8, .8); b.bankS ??= new Spring(0, 2); b.bankS.to = want; const ba = b.bankS.go(dt); b.steer = want; b.h = wrap(b.h + dt * 9.8 * tan(ba) / b.v); b.bank = -ba;
        b.flap -= dt; if (b.flap < 0) { b.beating = !b.beating; b.flap = b.beating ? any(1.2, 4) : any(1, 5) * k.glide * 2; } const low = b.pos.y < max(g, 0) + 4; if (low) b.beating = true; b.cl ??= new Spring(0, 1.3); b.cl.to = b.beating ? clamp((b.goal.y - b.pos.y) * .06, -.1, .22) + (low ? .15 : 0) : -.07; b.climb = b.cl.go(dt); b.v += (k.v * (1 - b.climb) - b.v) * dt; b.pos.addScaledVector(tv.set(sin(b.h), sin(b.climb), cos(b.h)), b.v * dt); b.wings(dt, k, b.beating ? .85 : 0);
      } else if (k.how === 'skein') { if (!b.away) b.wings(dt, k, .8 + .12 * sin(b.age * .4)); }
      else if (k.how === 'walk') {
        b.until -= dt; let want = 0; if (b.goal) { const dx = b.goal[0] - b.pos.x, dz = b.goal[1] - b.pos.z, r = hypot(dx, dz), off = wrap(atan2(dx, dz) - b.h); b.h = wrap(b.h + clamp(off * 2.5, -2, 2) * dt); want = abs(off) < 1 ? k.walk * min(1, .3 + r) : 0; if (r < .2) { b.goal = null; b.until = 0; } } else if (b.low.to && rnd() < dt * .35) { const x = b.pos.x + sin(b.h) * .5, z = b.pos.z + cos(b.h) * .5; if (w.free(x, z, .3, k.shore ? .2 : .7)) b.nudge = .8; }
        if (b.nudge > 0) { b.nudge -= dt; want = k.walk * .5; } b.v += clamp(want - b.v, -1.6 * dt, 1.1 * dt); if (b.v < .01) b.v = 0; const x = b.pos.x + sin(b.h) * b.v * dt, z = b.pos.z + cos(b.h) * b.v * dt; if (w.free(x + sin(b.h) * .2, z + cos(b.h) * .2, .15, k.shore ? .1 : .5)) { b.pos.x = x; b.pos.z = z; } else { b.v = 0; b.goal = null; b.nudge = 0; } if (b.until < 0) this.think(b); b.stand(dt, k, w.world);
      } else if (k.how === 'bask' && !b.wet) { b.until -= dt; if (b.until < 0) this.think(b); b.bask(dt, k, w.world); }
      else if (k.how === 'swim' || k.how === 'bask') {
        b.until -= dt; if (b.until < 0) this.think(b); let a = b.aim, near = 0; for (const o of [0, .6, -.6, 1.3, -1.3, 2.2, -2.2, 3.1]) if (w.bank(b.pos.x + sin(a + o) * 2.2, b.pos.z + cos(a + o) * 2.2) < (k.how === 'bask' ? -2 : -.8)) { a += o; near = 1; break; } if (hypot(b.pos.x - this.at.x, b.pos.z - this.at.z) > 7 + list.length) a = atan2(this.at.x - b.pos.x, this.at.z - b.pos.z); for (const o of list) if (o !== b) { const dx = b.pos.x - o.pos.x, dz = b.pos.z - o.pos.z, r = hypot(dx, dz); if (r < k.space * .8) a += wrap(atan2(dx, dz) - a) * .5 * (1 - r / k.space); } b.aim = near ? a : a + PI; b.tw.to = clamp(wrap(a - b.h), -.7, .7); b.h = wrap(b.h + b.tw.go(dt, 1.4) * dt); b.v += (b.want - b.v) * dt * .8; b.pos.x += sin(b.h) * b.v * dt; b.pos.z += cos(b.h) * b.v * dt; b[k.how === 'bask' ? 'bask' : 'float'](dt, k, w.world);
      } else { b.until -= dt; if (b.until < 0) this.think(b); b.sit(dt, k, w.world); }
      if (!b.away) { b.blink -= dt; if (b.blink < 0) b.blink = any(2, 7); b.D[3] = b.blink < .14 ? 0 : 1.02; }
      b.done(cam);
    }
  }
  /* hejno v klínu: přiletí, přeletí krajinu a za čas se objeví další */
  skein(dt) {
    const { w, k, list } = this, L0 = list[0]; if (!L0) return;
    if (!this.fly) { this.wait -= dt; if (this.wait > 0) return; const s = this.spin = rnd() < .5 ? 1 : -1, o = w.view.yaw, r = any(48, 74), side = 150; this.fly = { h: 0, x: r * sin(o) + s * side * cos(o), z: -r * cos(o) + s * side * sin(o), y: any(17, 25) + r * .05, t: 0 }; const tx = r * .9 * sin(o) - s * 60 * cos(o), tz = -r * .9 * cos(o) - s * 60 * sin(o); this.fly.h = atan2(tx - this.fly.x, tz - this.fly.z); list.forEach((b) => { b.away = false; }); }
    const f = this.fly; f.t += dt; f.h += .02 * sin(f.t * .17) * dt; f.x += sin(f.h) * k.v * dt; f.z += cos(f.h) * k.v * dt; const c = cos(f.h), n = sin(f.h);
    for (const b of list) { const t = b.age * .5 + b.drift, x = b.slot[0] + .35 * sin(t * .8), z = b.slot[1] + .5 * sin(t * .55 + 1); b.pos.set(f.x + x * c + z * n, f.y + .4 * sin(t * .6 + 2) + .02 * b.slot[1], f.z + z * c - x * n); b.h = f.h + .03 * sin(t * .8); b.climb = .02 * sin(t * .6); b.bank = -.05 * cos(t * .8); }
    if (f.t > 330 / k.v) { this.fly = null; this.wait = any(45, 110); list.forEach((b) => { b.away = true; }); }
  }
  casters() { return this.k.how === 'walk' || this.k.how === 'sit' ? this.list : this.k.how === 'bask' ? this.list.filter((b) => !b.wet) : []; }
  rings() { return this.k.how === 'swim' || this.k.how === 'bask' ? this.list.filter((b) => this.k.how === 'swim' || b.wet).map((b) => [b.pos.x + sin(b.h) * .12 * b.s, b.pos.z + cos(b.h) * .12 * b.s, .35 + b.v * 1.6 + b.low.v * .3, .3]) : []; }
  voices() { return this.list.filter((b) => !b.away).map((b) => [b.p[0].x, b.p[0].y, b.p[0].z, b]); }
  dispose() { for (const b of this.list) b.remove(); }
}
