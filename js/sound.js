/* Zvuky osady: skutečné nahrávky přírody a zvířat (media/sounds, seznam, autoři a licence v data/sounds.json, výroba scripts/build_sounds.py). Nic se nedopočítává.
   Podklad tvoří voda, vítr, oheň a hmyz podle krajiny a denní doby. Zvíře se ozve, jen když v osadě právě je: z místa, kde stojí, a čím je dál, tím je tišší a tlumenější.
   Všechno začíná zvolna, žádný zvuk nemá prudký začátek, a na konci hlídá hlasitost omezovač, aby nic nemohlo zaznít jako rána. */
import { V, store } from 'nl/core';

const { sin, cos, atan2, hypot, min, max, random, exp } = Math, any = (a, b) => a + (b - a) * random();
let list;                                                                           // data/sounds.json se načte až s první osadou
export const wanted = () => store.get('nature', true);

export function nature() {
  const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return null;
  let ctx, out, room, muffle, dead = false, on = wanted(), beds = [], here = null, scene = null, yaw = 0, timer = 0, inside = false, songs = [], next = {}, turn = 0; const cache = new Map();
  const ready = (async () => { list ??= await (await fetch('data/sounds.json?v=' + V)).json(); })().catch(() => {});
  const load = (n) => { if (!cache.has(n)) cache.set(n, fetch('media/sounds/' + n + '.mp3?v=' + V).then((r) => { if (!r.ok) throw Error(n); return r.arrayBuffer(); }).then((b) => new Promise((yes, no) => ctx.decodeAudioData(b, yes, no))).catch((e) => { cache.delete(n); throw e; })); return cache.get(n); };
  function start() {
    if (dead || ctx) return; ctx = new Ctx({ latencyHint: 'playback' }); out = ctx.createGain(); out.gain.value = 0; room = ctx.createGain(); muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 18000; muffle.Q.value = .3;
    const guard = ctx.createDynamicsCompressor(); guard.threshold.value = -20; guard.knee.value = 12; guard.ratio.value = 12; guard.attack.value = .004; guard.release.value = .3; muffle.connect(room); room.connect(out); out.connect(guard); guard.connect(ctx.destination);
  }
  const ramp = (p, v, s) => { const t = ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + s); };
  /* prohlížeč smí hrát až po dotyku; volá se při otevření i při každém dalším doteku, dokud se zvuk nerozběhne */
  function wake() { if (!on || dead || document.hidden) return; start(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); if (out.gain.value < .02) ramp(out.gain, 1, 2.6); }
  function place(src, x, z, far, level, home) { const pan = ctx.createStereoPanner?.() ?? ctx.createGain(), g = ctx.createGain(); g.gain.value = level; src.connect(g); g.connect(pan); pan.connect(home ?? muffle); return { pan, g, x, z, far, level }; }
  const turnTo = (b) => { if (b.x == null || !b.pan.pan) return; const a = atan2(b.x, -b.z) - yaw, near = b.far ? 1 - exp(-hypot(b.x, b.z) / 9) : 1; const now = ctx.currentTime;
    b.pan.pan.setTargetAtTime(.72 * near * sin(a), now, .045);
    b.g.gain.setTargetAtTime(b.level * (.84 + .16 * cos(a)), now, .07); };
  async function bed(name, level, x, z, home) {
    const mine = turn; let buf; try { buf = await load(name); } catch (e) { return; } if (dead || mine !== turn) return; const i = list.beds[name], s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = i.a; s.loopEnd = i.a + i.d;
    const g = ctx.createGain(); g.gain.value = 0; ramp(g.gain, 1, 3); s.connect(g); const b = place(g, x, z, true, level, home); b.s = s; b.in = g; b.wind = name === 'wind' || name === list.lands[scene?.d?.land]?.wind?.[0]; b.home = !!home; turnTo(b); s.start(0, i.a + any(0, i.d * .9)); beds.push(b);
  }
  const calm = (list_, s = 1.2) => { for (const b of list_) { ramp(b.in.gain, 0, s); b.s.stop(ctx.currentTime + s + .05); } };
  /* jedno zavolání z daného místa; vzduch na dálku ubírá výšky */
  async function call(name, x, z, r, level) {
    const mine = turn; let buf; try { buf = await load(name); } catch (e) { return; } if (dead || mine !== turn || inside || ctx.state !== 'running') return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = buf; s.playbackRate.value = any(.97, 1.03); f.type = 'lowpass'; f.Q.value = .2; f.frequency.value = 1400 + 15000 * exp(-r / 55); s.connect(f);
    const b = place(f, x, z, false, level); b.s = s; b.in = b.g; b.once = true; beds.push(b); turnTo(b); s.onended = () => { beds = beds.filter((q) => q !== b); b.pan.disconnect(); }; s.start();
  }
  /* vítr sílí a slábne: každých pár vteřin se jeho hlasitost zvolna posune */
  let windTime, gust = 0; function breathe() { if (windTime != null || !ctx || ctx.currentTime < gust) return; gust = ctx.currentTime + any(5, 9); for (const b of beds) if (b.wind) ramp(b.in.gain, any(.5, 1.15), any(4, 6)); }
  /* co se má ozvat teď: jednou za chvíli jedno zvíře, mezi hlasy je vždy ticho */
  function speak() {
    timer = setTimeout(speak, any(900, 1500)); breathe(); if (!scene || !here || inside || !ctx || ctx.state !== 'running' || document.hidden || !list) return; const now = ctx.currentTime, t = scene.time; if (beds.some((b) => b.once) || now < (next.any ?? 0)) return;
    const pick = [];
    for (const [sp, x, z] of here()) { const c = list.calls[sp]; if (!c || !c.when.includes(t)) continue; next[sp] ??= now + any(3, 14); if (now > next[sp]) pick.push([sp, x, z, c]); }
    if (pick.length) { const [sp, x, z, c] = pick[Math.floor(random() * pick.length)], r = max(4, hypot(x, z)); next[sp] = now + any(...c.gap); next.any = now + any(3, 7); return call(c.f[Math.floor(random() * c.f.length)], x, z, r, c.g * min(1, 14 / (r + 6)) ** .8); }
    next.song ??= now + any(2, 6); if (now < next.song || !songs.length) return; const n = songs[Math.floor(random() * songs.length)], a = any(0, 6.28), r = any(18, 60); next.song = now + any(9, 24); next.any = now + any(2, 5); call(n, r * sin(a), r * cos(a), r, (list.songs[n].g ?? .5) * 14 / (r + 6));
  }
  const api = {
    get on() { return on; }, wake,
    /* nová scéna: d = krajina a místo, whereabouts() = kde právě jsou zvířata */
    async scene(d, time, whereabouts) {
      await ready; if (dead || !list) return; const mine = ++turn; if (!on) { scene = { d, time }; here = whereabouts; return; } start(); if (beds.length) calm(beds); beds = []; next = {}; scene = { d, time }; here = whereabouts;
      const l = list.lands[d.land] ?? {}, w = d.water, night = time === 'night', low = time !== 'day'; songs = (l[time] ?? []).filter((n) => !list.songs[n]?.at || w && list.songs[n].at.includes(w.k)); if (mine !== turn) return;
      const [wind, level] = l.wind ?? ['wind', .3]; bed(wind, level * (night ? .7 : 1));
      if (w?.k === 'river') { const big = min(1, w.w / 5); bed(d.land === 'swamp' || w.a < .3 ? 'lap' : 'stream', .55 * (.55 + .45 * big) * min(1.1, 10 / Math.abs(w.z)) * (w.a < .5 ? .4 : 1), 0, w.z); }
      else if (w?.k === 'sea') bed('sea', .5 + .3 * w.rough, w.d * sin(w.t), -w.d * cos(w.t)); else if (w) bed('lap', .3 + .4 * w.rough, w.d * sin(w.t), -w.d * cos(w.t));
      const insects = l.insects?.[time]; if (insects) bed(insects[0], insects[1]);
      const f = d.fires?.[0]; if (f) bed('fire', min(.6, 3.4 / (hypot(f[0], f[1]) + 2)), f[0], f[1]);
      if (!timer) speak();
    },
    look(a, clock) {
      yaw = a;
      if (!ctx || !on || dead) return;
      const update = clock != null && (windTime == null || Math.abs(clock - windTime) > .12);
      if (update) windTime = clock;
      for (const b of beds) {
        if (b.angle !== a) { turnTo(b); b.angle = a; }
        if (update && b.wind) b.g.gain.setTargetAtTime(b.level * (.84 + .19 * sin(clock * .69) + .12 * sin(clock * 1.17 + .8)), ctx.currentTime, .14);
      }
    },
    /* uvnitř obydlí: venek je slyšet tlumeně přes stěnu, praská jen vlastní oheň */
    within(kind) { inside = !!kind; if (!ctx) return; ramp(muffle.frequency, kind ? 420 : 18000, .8); for (const b of beds) if (b.home) calm([b], .8); beds = beds.filter((b) => !b.home); if (kind && kind !== 'igloo' && on) bed('fire', .5, 0, -2.2, room); },
    toggle() { on = !on; store.set('nature', on); if (on) { const s = scene, h = here; wake(); if (s && !beds.length) api.scene(s.d, s.time, h); else if (ctx) ramp(out.gain, 1, 1.2); } else if (ctx) { ramp(out.gain, 0, .5); setTimeout(() => { if (!on && !dead) ctx.suspend(); }, 600); } return on; },
    hide(h) { if (!ctx || dead || !on) return; if (h) { ramp(out.gain, 0, .25); setTimeout(() => { if (document.hidden && !dead) ctx.suspend(); }, 300); } else ctx.resume().then(() => ramp(out.gain, 1, 1.6)).catch(() => {}); },
    /* při zavření zvuk zvolna dozní, teprve potom se uklidí */
    close() { if (dead) return; dead = true; clearTimeout(timer); if (!ctx) return; const c = ctx; ramp(out.gain, 0, 1.1); setTimeout(() => c.close().catch(() => {}), 1300); cache.clear(); },
  };
  return api;
}
