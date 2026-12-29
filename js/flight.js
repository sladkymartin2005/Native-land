/* Orel v přeletu a nad osadou. Stejné tři fotografie jako u malého průvodce,
   na prostorové síti. Souřadnice jsou v jednotkách původního rozpětí (1800):
   x doprava, y k ocasu, z nad hřbet. Kladný náklon znamená pravou zatáčku. */
import { eagle } from 'nl/eagle';

const { sin, cos, PI, abs } = Math;
const smooth = (a, b, x) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const PASS = [[.38, .56, .54, .58], [3.33, .57, .61]];
const CIRCLE = [[.09, .58, .63], [6.8, .64], [11.4, .61, .57], [17.6, .65]];

// Návrat začíná skrčením křídla, záběr dolů s plným rozpětím trvá kratší dobu.
// Čas měříme od začátku letu, takže po ztraceném snímku se nerozejdou klouby.
function beat(t, series) {
  for (const group of series) {
    let elapsed = t - group[0];
    if (elapsed < 0) break;
    for (let i = 1; i < group.length; i++) {
      const f = elapsed / group[i];
      if (f < 1) {
        const a = PI * (f < .29 ? f / .58 : f < .71 ? .5 + (f - .29) / .42 : 1.5 + (f - .71) / .58);
        const w = (i === 1 ? smooth(0, .23, f) : 1) * (i === group.length - 1 ? smooth(1, .71, f) : 1);
        return { lift: w * sin(a), rate: w * cos(a), up: w * Math.max(0, cos(a)) };
      }
      elapsed -= group[i];
    }
  }
  return { lift: 0, rate: 0, up: 0 };
}

// Síť je společná pro oba záběry. Tvar křídla měníme po průřezech,
// nikoli změnou měřítka celého obrázku. Trojúhelníky sdílejí hrany.
export function mesh(small) {
  const indices = [];
  let vertices = 0;
  function grid(n, m) {
    for (let i = 0; i < n; ++i) for (let j = 0; j < m; ++j) {
      const a = vertices + i * (m + 1) + j, b = a + m + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
    vertices += (n + 1) * (m + 1);
  }
  const span = small ? 24 : 56, chord = small ? 12 : 32;
  grid(span, chord); grid(span, chord);
  grid(18, 12); grid(18, 14); grid(16, 16); // ocas, hřbet, hlava
  const data = new Float32Array(vertices * 6);
  // Vnější letky mají vlastní pružnost a zpoždění. Mezi sousedními
  // brky interpolujeme, aby se souvislá blána fotografie neroztrhla.
  const primary = new Float32Array(10), tailBend = new Float32Array(13);
  let k;
  function vertex(x, y, z, u, v, light) {
    data[k++] = x; data[k++] = y; data[k++] = z;
    data[k++] = 1 - v / 689; data[k++] = (900 + u) / 2112; data[k++] = light;
  }

  // V řízeném letu dostáváme plynulou fázi a sílu záběru z js/fly.js.
  function pose(t, bank, orbit, still, motion) {
    k = 0;
    const series = still ? [] : orbit ? CIRCLE : PASS;
    const time = orbit ? t % 21 : t;
    function joint(delay) {
      if (!motion) return beat(time - delay, series);
      const phase = motion.phase - delay * 1.8;
      const a = 2 * PI * phase - .24 * sin(2 * PI * phase);
      const rate = cos(a);
      return { lift: sin(a), rate, up: Math.max(0, rate) ** 2 };
    }
    const arm = joint(0), hand = joint(.055), tips = joint(.102);
    const power = motion ? motion.effort : orbit ? .72 : 1;
    const { dive = 0, lift: load = 0, roll = 0, flare = 0, thermal = 0, shear = 0, gust = 0 } = motion || {};
    const effort = motion ? power : 1;
    const heave = power * (-18 * hand.lift - 5 * hand.rate);
    for (const side of [-1, 1]) {
      if (motion) for (let n = 0; n < primary.length; n++) {
        const f = n / 9;
        const pressure = gust * (1 - .5 * f) + side * shear + .45 * thermal;
        primary[n] = (1 - .72 * dive) * (pressure * (12 + 6 * f)
          + (still ? 0 : (3 + 4 * abs(gust)) * sin((7.3 + .24 * n) * t + side + n * .63))
          - (14 + 10 * f) * power * cos(2 * PI * (motion.phase - .14 - .09 * f)));
      }
      let x = 0, y = -40, z = 2;
      for (let i = 0; i <= span; ++i) {
        const s = i / span, q = (i - .5) / span;
        const shoulder = smooth(.045, .12, q), elbow = smooth(.19, .32, q);
        const wrist = smooth(.42, .58, q), fingers = smooth(.67, .99, q);
        const air = (.056 * side * shear + .028 * gust + .046 * thermal) * wrist + (motion && still ? 0 : 1) * (.018 * sin(3.9 * t - s * 3 + side * .7) + .009 * sin(7.5 * t - 4 * s - side));
        const fold = power * hand.up;
        // Lomení v lokti: při návratu se loket přitáhne dozadu a zápěstí vede
        // dopředu. Dlouhé letky za zápěstím se skládají a zpožděně se narovnají.
        const sweep = shoulder * (.105 - .39 * elbow + .41 * wrist + .125 * fingers
          + dive * (.18 * elbow + .59 * wrist) - flare * .22 * wrist
          + fold * (.39 - .62 * elbow + .89 * wrist) - .12 * power * hand.lift * wrist);
        const lift = arm.lift + (hand.lift - arm.lift) * wrist + (tips.lift - hand.lift) * fingers;
        const angle = shoulder * (.065 + air + .09 * load - .15 * dive * wrist - .052 * roll * side * wrist + power * (.73 * lift - .21 * hand.up * wrist)
          + fingers * (.13 - .19 * power * tips.rate + (motion && still ? 0 : .036) * sin(6.7 * t + side))
          - side * bank * (.06 + .13 * wrist));
        if (i) {
          const length = 960 / span;
          x += length * cos(sweep) * cos(angle);
          y += length * sin(sweep);
          z += length * cos(sweep) * sin(angle);
        }
        // Zkroucení kolem nosníku a klenutí profilu od náběžné k odtokové hraně.
        const twist = shoulder * (power * (.13 * arm.rate + .35 * hand.rate * wrist)
          - .095 - .11 * flare + .055 * dive - .12 * bank * side + air);
        const ux = side * (76 + 824 * s), center = 214 + 204 * Math.min(.74, s);
        const width = .80 + .49 * smooth(.05, .72, s) - .18 * fingers;
        const ct = cos(twist), st = sin(twist), spread = smooth(.73, .98, s);
        for (let j = 0; j <= chord; ++j) {
          const v = 95 + j * 465 / chord;
          const d = (v - center) * width, u = (v - 330) / 118;
          const slot = spread * (1 - smooth(2, 2.6, abs(u)));
          const slip = slot * (u * (6 + 9 * thermal - 14 * dive + 9 * flare - 20 * fold + 8 * abs(bank)) + 2.9 * sin(8 * t + side + 3 * u));
          const arch = 29 * (1 - .68 * wrist) * (1 - Math.min(1, d * d / 38000));
          let flutter = 0;
          if (slot && motion) {
            const feather = j * 9 / chord, n = Math.min(8, Math.floor(feather));
            const weight = smooth(.18, .82, feather - n);
            flutter = slot * (primary[n] + weight * (primary[n + 1] - primary[n]));
          } else if (slot) flutter = slot * (9 * sin(2.2 * u + 6.5 * t + side) - 13 * u * tips.rate * effort);
          vertex(side * x, y + d * ct + slip, heave + z + d * st + arch + flutter,
            ux, v, .88 + .12 * shoulder - .16 * fold * wrist);
        }
      }
    }

    // Rýdovací pera se rozvírají od kořene, ocas při zatáčení kormidluje.
    const rudder = .09 * shear + .28 * bank + .047 * roll + .026 * sin(2.7 * t) + .024 * hand.rate * effort;
    const fan = .19 * thermal + .57 * abs(bank) + (.14 * arm.up - .07 * arm.rate) * effort + .21 * load - .31 * dive + .27 * flare;
    if (motion) for (let n = 0; n <= 12; n++) {
      tailBend[n] = (n - 6) * shear * 3 + (still ? 0 : 3.4 * sin(t * 7 - n * .64)) + 6 * gust;
    }
    for (let i = 0; i <= 18; i++) for (let j = 0; j <= 12; j++) {
      const f = i / 18, u = (j - 6) / 6, d = (44 + 104 * f) * u;
      const x = d * (.73 + fan * f), y = f * (255 - (motion ? 34 : 16) * u * u + 2.6 * sin(11 * u));
      vertex(x * cos(rudder) - y * sin(rudder), 63 + y * cos(rudder) + x * sin(rudder),
        heave + f * f * tailBend[j] - 9 - 18 * u * u + f * (12 + 23 * arm.rate * effort - 42 * flare + 16 * dive + 36 * abs(bank)),
        1056 + d, 377 + f * 312, .41 + .55 * smooth(.23, .66, f));
    }

    // Klenutý hrudník a lopatky. Krk tlumí zdvih trupu, pohled předbíhá obrat.
    for (let i = 0; i <= 18; i++) for (let j = 0; j <= 14; j++) {
      const f = i / 18, u = (j - 7) / 7;
      const r = 57 + (motion ? 41 + 6 * power * arm.lift : 34) * sin(PI * f) - 33 * smooth(.62, 1, f);
      vertex(r * u, -140 + 313 * f - 17 * f * u * u,
        heave + 28 + (motion ? (12 + 10 * arm.lift * power) * sin(PI * f) * u * u : 0) + (1 - u * u) * (38 + 22 * sin(PI * f)) - 36 * f * f - (24 + 13 * f) * u * u,
        1056 + u * r * .8 - 24 * f, 174 + f * 263, 1 - .24 * smooth(.68, 1, f));
    }
    const look = orbit ? .5 + .5 * sin(1.7 * t) : smooth(2.13, 2.39, t) - smooth(2.88, 3.13, t);
    const turn = motion ? -.09 + .49 * motion.look - .07 * shear + (still ? 0 : .055 * sin(t * 1.2)) : -.22 + bank * .32 + .26 * look + .012 * sin(2.8 * t);
    for (let i = 0; i <= 16; i++) for (let j = 0; j <= 16; j++) {
      const f = i / 16, u = (j - 8) / 8;
      // Hranice hlavy ve fotografii sleduje týl, vpravo vynechává výřez křídla.
      const left = -26 - 48 * smooth(.21, .85, f);
      const right = 59 - 22 * smooth(.18, .38, f) + 32 * smooth(.55, .91, f);
      const source = left + (right - left) * .5 * (1 + u);
      const x = .82 * source * (1 - .36 * smooth(.77, 1, f)), y = (f - .88) * 204 - 26 * u * u * f;
      vertex(x * cos(turn) - y * sin(turn), -88 + y * cos(turn) + x * sin(turn),
        (motion ? (12 * dive - 9 * load) * (1 - f) : 0) + heave * (.23 + .77 * f) + 50 + 34 * sin(PI * f) - 18 * u * u + x * sin(bank) * (1 - f),
        1056 + source, f * (247 - 26 * u * u), .96);
    }
  }
  return { data, indices: new Uint16Array(indices), pose };
}

// Šikmý pohled přes záda. Vršky křídel jsou při záběru blíž k objektivu.
// Hloubkový test určuje, co překryje rameno při náklonu nebo složení křídla.
const VERTEX = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 photo;
uniform vec4 view;
out vec3 p;
out vec3 uv;
void main(){
  float a = view.x, b = view.y, c = view.z;
  p = position;
  p.xz = mat2(cos(a),-sin(a),sin(a),cos(a)) * p.xz;
  p.xy = mat2(cos(b),sin(b),-sin(b),cos(b)) * p.xy;
  p.yz = mat2(cos(c),sin(c),-sin(c),cos(c)) * p.yz;
  gl_Position = vec4(p.x/1152., -p.y/936., -p.z/1800., 1.-p.z*abs(view.w)/4450.);
  uv = photo;
}`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D skin;
uniform vec4 view;
in vec3 p;
in vec3 uv;
out vec4 color;
void main(){
  vec3 n = normalize(cross(dFdx(p),dFdy(p)));
  if(n.z < 0.) n = -n;
  vec4 texel = texture(skin,uv.xy);
  float row = uv.y*2112.;
  if(row < 1800. && abs(row-900.) > 675.){
    // Dva roztřepené okraje na zdrojové fotografii se při pohybu třpytily.
    float u = abs(row-900.), v = 689.*(1.-uv.x);
    if(u > 722. && v > 418. + .49*(u-722.)) discard;
    if(u > 809. && u < 846. && v > 230. && v < 281.-.96*(u-809.)) discard;
    // Rozšíření jemných hran ručních letek podle průhlednosti zdrojové fotky.
    float s = smoothstep(675.,760.,abs(row-900.));
    vec2 d = vec2(3.2/689.,1.4/2112.)*s;
    vec4 l = texture(skin,uv.xy-d), r = texture(skin,uv.xy+d);
    if(l.a > texel.a) texel = l;
    if(r.a > texel.a) texel = r;
  }
  if(texel.a < .27) discard;
  vec3 rgb = texel.rgb/texel.a;
  // Odbarvení azurového obrysu po vyříznutí z oblohy.
  float sky = smoothstep(.015,.13,min(rgb.g,rgb.b)-rgb.r);
  rgb = mix(rgb, vec3(.12,.093,.076),sky);
  float sun = max(0.,dot(n,normalize(vec3(-.44,-.62,.65))));
  vec3 light = vec3(.63,.67,.74) + sun * vec3(.56,.48,.36);
  vec3 brown = vec3(.064,.041,.023) * (1.-smoothstep(.17,.61,rgb.r));
  if(view.w > 0.){
    // Teplé světlo na horních hranách, chladný odraz oblohy ve stínu.
    float rim = pow(1.-clamp(n.z,0.,1.),3.) * max(0.,-.7*n.x-.55*n.y);
    light += vec3(.32,.19,.075)*rim;
    brown += vec3(.018,.021,.029)*(1.-sun);
    // Jemné oddělení rýdovacích per od kořene k okraji vějíře.
    if(row > 1800. && uv.x < .45){
      float f = clamp((689.*(1.-uv.x)-377.)/312.,0.,1.);
      float vane = (row-1956.)/(44.+104.*f);
      light *= 1.-.14*f*f*pow(abs(cos(18.84956*vane)),12.);
    }
  }
  float a = smoothstep(.27,.78,texel.a);
  color = vec4((rgb+brown)*uv.z*light*a,a);
}`;

// Tři fotografie na jednom obrázku, stejné pro přelet i pro let nad krajinou.
export function feathers(photos, k) {
  const atlas = document.createElement('canvas');
  atlas.width = Math.ceil(689 * k); atlas.height = 2112 * k;
  const ctx = atlas.getContext('2d');
  ctx.scale(atlas.width / 689, k);
  ctx.drawImage(photos[0], 0, 0, 689, 900, 0, 0, 689, 900);
  ctx.drawImage(photos[1], 0, 900, 689, 900, 0, 900, 689, 900);
  ctx.drawImage(photos[2], 0, 744, 689, 312, 0, 1800, 689, 312);
  return atlas;
}

function render(canvas, photos, small) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const dispose = () => gl.getExtension('WEBGL_lose_context')?.loseContext();
  try {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader);
      gl.attachShader(program, shader); gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { dispose(); return null; }
    gl.useProgram(program);
    const view = gl.getUniformLocation(program, 'view');
    const { indices, data, pose } = mesh(small);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 2; ++i) {
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, 12 * i);
      gl.enableVertexAttribArray(i);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    // Průhledné části fotografií se do paměti grafické karty nekopírují.
    // Malá silueta nad osadou potřebuje jen čtvrtinové rozlišení.
    const atlas = feathers(photos, small ? .25 : 1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    atlas.width = atlas.height = 0;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (gl.getError() !== gl.NO_ERROR) { dispose(); return null; }
    function draw(t, bank, yaw, tilt, still, motion, size) {
      if (gl.isContextLost()) return false;
      pose(t, bank, small, still, motion);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(view, bank, yaw, tilt, motion ? size : -1);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      return true;
    }
    return { draw, dispose };
  } catch { dispose(); return null; }
}

// Životnost grafického kontextu je omezena na skutečně viditelný přelet.
// Při nedostatku paměti zůstane funkční i verze na 2D plátně.
export function flight(root, span, small, still) {
  const canvas = document.createElement('canvas'), photos = [...document.querySelectorAll('#eagle-textures img')];
  canvas.className = 'bird';
  canvas.width = Math.min(small ? 288 : 1552, Math.ceil(1.28 * span * Math.min(2, devicePixelRatio)));
  canvas.height = Math.round(canvas.width * .8125);
  root.style.width = span * 1.28 + 'px'; root.style.height = span * 1.04 + 'px';
  let renderer = render(canvas, photos, small), fallback;
  if (renderer) root.replaceChildren(canvas);
  return {
    draw(t, heading, bank, size, yaw, tilt, motion) {
      if (renderer && renderer.draw(t, bank, yaw, tilt, still, motion, size)) {
        // Vyrovnat natočení objektivu, aby zobák sledoval tečnu k dráze.
        const offset = motion ? Math.atan2(sin(yaw), cos(yaw) * cos(tilt)) : 0;
        canvas.style.transform = 'rotate(' + (heading + PI / 2 - offset) + 'rad) scale(' + size + ')';
        return;
      }
      renderer = null;
      fallback ??= eagle(root, span, still ? [] : small ? CIRCLE : PASS);
      fallback?.(small ? t % 21 : t, heading, bank, size);
    },
    dispose() { renderer?.dispose(); renderer = fallback = null; root.replaceChildren(); }
  };
}
