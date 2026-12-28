/* Orel bělohlavý. Model v souřadnicích rozpětí původní fotografie (1800).
   X je směr od kořene křídla, Y k ocasu, Z výška nad rovinou zad.
   Každý průřez křídla má vlastní sklon, šípovitost, zkroucení a hloubku. */
import { calm } from 'nl/core';

const { sin, cos, PI, abs } = Math;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const images = () => [...document.querySelectorAll('#eagle-textures img')];
const loaded = () => images().every(i => i.complete && i.naturalWidth);
const rad = PI / 180;
const camber = a => -76 * smooth(.08, .68, a) + 77 * smooth(.70, 1.03, a);

// Délka jednotlivých záběrů v sekundách. Mezi sériemi orel nese roztažená křídla.
const PASS = [[0.10, .57, .51, .55], [3.33, .54, .59]];
const HOP = [[0, .56, .53]];
const BRAKE = [[0, .24, .22, .21, .2]];          // rychlé záběry proti pohybu těsně před dosednutím
function stroke(time, series) {
  for (const [start, ...beats] of series) {
    let t = time - start;
    if (t < 0) break;
    for (let i = 0; i < beats.length; ++i) {
      if (t < beats[i]) {
        const f = t / beats[i];
        // Návrat s ohnutým zápěstím je delší než silový záběr.
        const a = PI * (f < .56 ? f / .56 : 1 + (f - .56) / .44);
        const env = (i ? 1 : smooth(0, .55, f)) * (i === beats.length - 1 ? 1 - smooth(.57, 1, f) : 1);
        return { lift: -cos(a) * env, fold: Math.max(0, sin(a)) * env, speed: sin(a) * env };
      }
      t -= beats[i];
    }
  }
  return { lift: 0, fold: 0, speed: 0 };
}

// Otočení souřadnic textury o 90° bez kopírování obrazu. Zobák směřuje nahoru.
function photo(ctx, img, x, y, w, h, dx, dy, dw, dh) {
  ctx.save();
  ctx.translate(dx, dy + dh);
  ctx.rotate(-PI / 2);
  ctx.drawImage(img, 689 - y - h, x, h, w, 0, 0, dh, dw);
  ctx.restore();
}

// Rozestupy mezi ručními letkami ve výřezu. Ke konci křídla se peří
// při záběru rozevírá, proti proudu se naopak přikládá k sobě.
function primaries(ctx, img, source, width, step, u, side, { tip, time, bank }) {
  const flex = .55 * tip.fold + .13 * tip.lift - .07 * side * bank;
  function vane(y, bottom, start, lever, thickness) {
    const slip = 4 * sin(8 * time + lever * .061 + side) + 2.5 * sin(12 * time + side * lever * .12);
    const bend = slip + lever * flex;
    const a = smooth(start, 887, u), b = smooth(start, 887, u + step);
    const gain = (thickness - 1) * a;
    ctx.save();
    const slope = (b - a) * bend / step;
    ctx.transform(1, side * slope, 0, 1 + gain, 0,
      a * bend - gain * (y + bottom) / 2 + (side < 0 ? width * slope : 0));
    // Zubatý okraj druhé letky ve zdrojové fotografii. Okraj ořízneme
    // spojitou křivkou ještě před projekcí, aby při pohybu neproblikával.
    if (y === 100 && u + width > 810 && u < 852) {
      const x = value => side > 0 ? value - u : u + width - value;
      ctx.beginPath(); ctx.rect(0, 100, width, 244);
      ctx.moveTo(x(810), 228); ctx.lineTo(x(810), 264);
      ctx.quadraticCurveTo(x(832), 278, x(852), 236);
      ctx.lineTo(x(852), 228); ctx.closePath();
      ctx.clip('evenodd');
    }
    photo(ctx, img, source, y, width, bottom - y, 0, y, width, bottom - y);
    ctx.restore();
  }
  vane(100, 344, 764, 54, 1);
  vane(344, 380, 704, -36, 1.65);
  if (u < 762) vane(380, 560, 704, -80, 1);
}

function wing(ctx, img, side, flight, sections) {
  const { shoulder, wrist, tip, bank, time } = flight;
  const air = .036 * sin(time * 4.1 + side) + .018 * sin(time * 7.7 - side * .7);
  const roll = -side * bank;
  const length = 900 / sections, step = 822 / sections;
  let x = 0, y = 0, z = 0, px = 0, py = 0;
  ctx.save();
  ctx.scale(side, 1);
  // Pravá a levá strana používají vlastní původní výřez.
  for (let i = 0; i < sections; i++) {
    const s = (i + .5) / sections;
    const arm = smooth(.04, .18, s), hand = smooth(.35, .63, s), end = smooth(.60, .98, s);
    const bend = shoulder.lift * (1 - hand) + wrist.lift * (hand - end) + tip.lift * end;
    const flex = wrist.fold * hand;
    const sweep = arm * (.025 + .18 * shoulder.speed + .51 * flex - .14 * hand * wrist.lift)
      + end * (.14 * tip.speed + air * 1.6) + side * bank * .13;
    // Od ramene k letkám integrujeme prostorovou křivku konstantní délky.
    const angle = roll + arm * (.095 + bend * .76 - .40 * flex + air)
      + end * (.10 - .26 * tip.speed + .04 * sin(time * 9 + side));
    const dx = length * cos(sweep);
    x += dx * cos(angle);
    z += dx * sin(angle);
    y += length * sin(sweep);
    const perspective = 3500 / (3500 - z);
    const nx = x * perspective;
    const ny = (y - z * .19) * perspective;
    // Mírné vyklenutí náběžné hrany a rozšíření ruční části křídla.
    const twist = (shoulder.speed * (1 - hand) + wrist.speed * hand) * (.18 + .52 * hand);
    const chord = (.83 + .45 * smooth(.12, .72, s) - .22 * end) * perspective * cos(twist);
    const w = Math.max(.01, nx - px);
    const u = 78 + i * step;
    const sw = step + (i === sections - 1 ? 0 : Math.min(step * .48, 2.8 * step / w));
    const a = camber(i / sections), b = camber((i + 1) / sections);
    ctx.save();
    ctx.transform(w / step, (ny - py + b - a) / step, 0, chord, px, py + a - 42 - 270 * chord);
    if (side < 0) { ctx.translate(sw, 0); ctx.scale(-1, 1); }
    const source = side > 0 ? 900 + u : 900 - u - sw;
    if (u >= 704 && sections > 20) primaries(ctx, img, source, sw, step, u, side, flight);
    else photo(ctx, img, source, 100, sw, 460, 0, 100, sw, 460);
    ctx.restore();
    px = nx; py = ny;
  }
  // Rozptýlené světlo na hřbetě, teplejší hrana proti slunci.
  ctx.globalCompositeOperation = 'source-atop';
  const light = ctx.createLinearGradient(0, 0, px, py);
  const incidence = clamp(.16 - .105 * shoulder.lift + side * bank * .21, .035, .31);
  light.addColorStop(0, 'rgba(107,73,53,.13)');
  light.addColorStop(.52, 'rgba(166,124,81,' + incidence + ')');
  light.addColorStop(.83, 'rgba(135,116,94,' + incidence * .69 + ')');
  light.addColorStop(1, 'rgba(66,94,117,.10)');
  ctx.fillStyle = light; ctx.fillRect(0, -600, 1250, 1300);
  ctx.restore();
}

// Dvanáct rýdovacích per ze skutečné kresby ocasu. Při zatáčce se vějíř
// natáčí u kořene a na straně sklopeného křídla se více rozevře.
function tail(ctx, img, { shoulder, tip, bank, time }, detailed) {
  ctx.save();
  ctx.translate(0, 64);
  ctx.rotate(bank * .32 + .023 * sin(time * 3.2) + tip.speed * .025);
  ctx.scale(.79, .84 - .036 * shoulder.lift);
  const spread = .32 * abs(bank) + .043 * tip.fold - .032 * tip.speed;
  if (detailed) {
    for (let i = 5; i >= 0; --i) for (const sign of [-1, 1]) {
      const k = (i + .5) / 6, root = k * 48, end = k * 128;
      const wind = .01 * sin(6.6 * time + 1.35 * i + sign);
      ctx.save();
      ctx.scale(sign, 1);
      ctx.translate(root, 12);
      ctx.rotate(-k * (spread + .072 * bank * sign) + wind * k);
      ctx.translate(-root, -12);
      ctx.beginPath();
      ctx.moveTo(root - 8, 0); ctx.lineTo(root + 8, 0);
      ctx.quadraticCurveTo(root + 67 * k + 21, 166, end + 17, 274 - 15 * k * k);
      const wear = 3.2 * sin(i * 2.45 + sign);
      ctx.quadraticCurveTo(end + 1, 311 - 24 * k * k + wear, end - 16, 281 - 20 * k * k + wear);
      ctx.closePath(); ctx.clip();
      ctx.scale(sign, 1);
      photo(ctx, img, 758, 374, 284, 315, -142, -9, 284, 315);
      ctx.scale(sign, 1);
      ctx.beginPath(); ctx.moveTo(root + 4, 52); ctx.lineTo(end + 12, 286 - 15 * k * k);
      ctx.strokeStyle = 'rgba(78,55,33,.22)'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.restore();
    }
  } else {
    ctx.scale(1 + spread, 1);
    photo(ctx, img, 758, 374, 284, 315, -142, -9, 284, 315);
  }
  // Jemný přechod od tmavých krovek ke světlému peří.
  ctx.beginPath(); ctx.moveTo(-44, 0); ctx.lineTo(-86, 154); ctx.lineTo(86, 154); ctx.lineTo(44, 0); ctx.closePath(); ctx.clip();
  ctx.globalCompositeOperation = 'source-atop';
  const base = ctx.createLinearGradient(0, 42, 0, 148);
  base.addColorStop(0, 'rgba(32,21,15,.94)');
  base.addColorStop(1, 'rgba(64,39,22,0)');
  ctx.fillStyle = base; ctx.fillRect(-142, -9, 284, 165);
  ctx.restore();
}

function body(ctx, img, state, detailed) {
  const { shoulder, bank, time } = state;
  tail(ctx, img, state, detailed);

  // Zaoblený přechod od lopatek k týlu odstraňuje hrany původního výřezu.
  ctx.save();
  ctx.scale(.86 * cos(bank), .95);
  ctx.translate(0, -313);
  ctx.beginPath();
  ctx.moveTo(-69, 164); ctx.quadraticCurveTo(-111, 209, -100, 295);
  ctx.bezierCurveTo(-90, 405, -67, 457, 0, 467);
  ctx.bezierCurveTo(48, 449, 90, 366, 94, 285);
  ctx.quadraticCurveTo(94, 212, 53, 162); ctx.closePath(); ctx.clip();
  photo(ctx, img, 760, 112, 280, 368, -140, 112, 280, 368);
  const rump = ctx.createLinearGradient(0, 402, 0, 469);
  rump.addColorStop(0, 'rgba(24,18,14,0)');
  rump.addColorStop(.7, 'rgba(24,18,14,.91)');
  rump.addColorStop(1, 'rgba(24,18,14,.5)');
  ctx.fillStyle = rump; ctx.fillRect(-94, 402, 188, 67);
  ctx.restore();

  // Hlava sleduje směr letu a pohyb trupu vyrovnává v krku.
  ctx.save();
  ctx.translate(0, -113 + 4 * shoulder.lift);
  // Během plachtění krátce stočí pohled do strany, potom se podívá zpět po směru letu.
  const glance = smooth(1.73, 1.98, time) - smooth(2.64, 3.06, time);
  ctx.rotate(-.17 + bank * .36 + .042 * sin(2.6 * time) + .17 * glance);
  ctx.scale(.82, .81);
  ctx.beginPath(); ctx.moveTo(-89, 2); ctx.lineTo(-13, -193);
  ctx.lineTo(82, -193); ctx.lineTo(46, -94); ctx.lineTo(42, -60); ctx.lineTo(72, 14);
  ctx.quadraticCurveTo(8, 89, -89, 2); ctx.clip();
  photo(ctx, img, 799, 0, 201, 255, -101, -188, 201, 255);
  ctx.restore();
}

/* Jedno plátno s omezeným rozlišením i na Retina displeji. Stín je menší kopie
   aktuální siluety, jeho posun je ve směru světla, nezávisle na otočení orla. */
export function eagle(root, span, series = PASS) {
  const textures = images(), [left, right, trunk] = textures;
  const canvas = document.createElement('canvas'), shadow = document.createElement('canvas');
  canvas.width = Math.min(1680, Math.ceil(span * Math.min(2, devicePixelRatio) * 1.25));
  canvas.height = Math.ceil(canvas.width * .6);
  shadow.width = Math.ceil(canvas.width / 4); shadow.height = Math.ceil(canvas.height / 4);
  const ctx = canvas.getContext('2d'), shade = shadow.getContext('2d');
  if (!ctx || !shade) return null;
  const scale = canvas.width / 2250;
  const count = span < 120 ? 16 : span < 500 ? 42 : 72;
  shadow.className = 'bird-shadow'; canvas.className = 'bird';
  root.style.width = span * 1.25 + 'px'; root.style.height = span * .75 + 'px';
  shadow.style.filter = 'brightness(0) blur(' + Math.max(2, span * .023) + 'px)';
  root.replaceChildren(shadow, canvas);
  const draw = (time, heading, bank, size = 1, height = 1) => {
    const shoulder = stroke(time, series), wrist = stroke(time - .063, series), tip = stroke(time - .111, series);
    const state = { shoulder, wrist, tip, time, bank };
    ctx.resetTransform(); ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width / 2, canvas.height / 2); ctx.scale(scale, scale);
    if (textures.every(i => i.complete && i.naturalWidth)) {
      wing(ctx, left, -1, state, count);
      wing(ctx, right, 1, state, count);
      body(ctx, trunk, state, span >= 140);
    }
    shade.clearRect(0, 0, shadow.width, shadow.height);
    shade.drawImage(canvas, 0, 0, shadow.width, shadow.height);
    const altitude = height - .065 * shoulder.lift + .025 * sin(time * 3);
    const turn = 'rotate(' + (heading + PI / 2) + 'rad)';
    canvas.style.transform = turn + ' scale(' + size * (1 - shoulder.lift * .019) + ')';
    const offset = span < 120 ? 26 : span * .115;
    shadow.style.transform = 'translate(' + offset * .46 * altitude + 'px,' + offset * altitude + 'px) ' + turn + ' scale(' + size * (.98 - altitude * .055) + ')';
    shadow.style.opacity = clamp(.39 - altitude * .14, .12, .32);
  };
  draw.wings = (s) => { series = s; }; return draw;
}

/* Průvodce příběhem: letí po trase a na jejím konci si sedne. */
const PERCH = 'media/eagle-perch.webp';
export function guide(size = 84) {
  const el = document.createElement('div'), bird = document.createElement('div'), perch = new Image();
  el.className = 'guide'; bird.className = 'flyer'; el.setAttribute('aria-hidden', 'true');
  perch.className = 'perch'; perch.alt = ''; perch.src = PERCH; perch.style.height = size * .95 + 'px'; el.append(bird, perch);
  const draw = eagle(bird, size, HOP);
  let angle = -PI / 2, t0, prev, lastK = 1, raf = 0;
  const show = (gone, here, low) => {                                    // gone = letící orel složil křídla, here = sedící je vidět, low = jak hluboko klesl
    bird.style.transform = low ? `translate(-50%, -50%) translateY(${24 * low}px) scale(${1 - .6 * gone}, ${1 - .25 * gone})` : ''; bird.style.opacity = 1 - gone;
    perch.style.opacity = here; perch.style.scale = `${1 + .14 * (1 - here)} ${.8 + .2 * here}`;
  };
  function rise() { if (!el.classList.contains('down')) return; cancelAnimationFrame(raf); el.classList.remove('down'); perch.classList.remove('calm'); show(0, 0, 0); draw?.wings(HOP); t0 = null; }
  return { el,
    /* dosednutí: klesne na místo, stín se k němu přiblíží, pár rychlými záběry zabrzdí, složí křídla a zůstane sedět */
    sit(quick) {
      if (el.classList.contains('down')) return;
      const from = performance.now(), T = quick ? 1 : 1100; el.classList.add('down'); el.style.setProperty('--w', cos(angle) < -.05 ? 1 : -1); draw?.wings(BRAKE);
      const step = (now) => {
        const u = clamp((now - from) / T), low = smooth(0, .64, u), gone = smooth(.54, .74, u);
        if (gone < 1) draw?.((now - from) / 1000, angle, 0, 1 - .36 * low, 1 - low);
        show(gone, smooth(.58, .82, u), low); if (u < 1) raf = requestAnimationFrame(step); else perch.classList.add('calm');
      };
      raf = requestAnimationFrame(step);
    },
    turn(deg, k, now) {
      if (!draw) return; rise();
      const start = t0 == null || k < lastK;
      if (start) t0 = now;
      const target = deg * rad, delta = Math.atan2(sin(target - angle), cos(target - angle));
      angle += delta * (start || k === 1 ? 1 : 1 - Math.exp(-(now - prev) / 95));
      prev = now; lastK = k;
      draw(k === 1 ? 2 : (now - t0) / 1000, angle, start ? 0 : clamp(delta, -.37, .37) * (1 - smooth(.8, 1, k)));
    } };
}
