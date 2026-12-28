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
function mesh(small) {
  const parts = [], indices = [];
  let vertices = 0;
  function grid(n, m, image) {
    const start = indices.length;
    for (let i = 0; i < n; ++i) for (let j = 0; j < m; ++j) {
      const a = vertices + i * (m + 1) + j, b = a + m + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
    parts.push({ start, count: indices.length - start, image });
    vertices += (n + 1) * (m + 1);
  }
  const span = small ? 24 : 56, chord = small ? 12 : 32;
  grid(span, chord, 0); grid(span, chord, 1);
  grid(18, 12, 2); grid(18, 14, 2); grid(16, 16, 2); // ocas, hřbet, hlava
  const data = new Float32Array(vertices * 6);
  let k;
  function vertex(x, y, z, u, v, light) {
    data[k++] = x; data[k++] = y; data[k++] = z;
    data[k++] = 1 - v / 689; data[k++] = .5 + u / 1800; data[k++] = light;
  }

  function pose(t, bank, orbit, still) {
    k = 0;
    const series = still ? [] : orbit ? CIRCLE : PASS;
    const time = orbit ? t % 21 : t;
    const arm = beat(time, series), hand = beat(time - .055, series), tips = beat(time - .102, series);
    const power = orbit ? .72 : 1;
    const heave = power * (-18 * hand.lift - 5 * hand.rate);
    for (const side of [-1, 1]) {
      let x = 0, y = -40, z = 2;
      for (let i = 0; i <= span; ++i) {
        const s = i / span, q = (i - .5) / span;
        const shoulder = smooth(.045, .12, q), elbow = smooth(.19, .32, q);
        const wrist = smooth(.42, .58, q), fingers = smooth(.67, .99, q);
        const air = .018 * sin(3.9 * t - s * 3 + side * .7) + .009 * sin(7.5 * t - 4 * s - side);
        const fold = power * hand.up;
        // Lomení v lokti: při návratu se loket přitáhne dozadu a zápěstí vede
        // dopředu. Dlouhé letky za zápěstím se skládají a zpožděně se narovnají.
        const sweep = shoulder * (.34 - .81 * elbow + .59 * wrist + .20 * fingers
          + fold * (.49 - .68 * elbow + 1.04 * wrist) - .14 * power * hand.lift * wrist);
        const lift = arm.lift + (hand.lift - arm.lift) * wrist + (tips.lift - hand.lift) * fingers;
        const angle = shoulder * (.065 + air + power * (.77 * lift - .30 * hand.up * wrist)
          + fingers * (.13 - .19 * power * tips.rate + .036 * sin(6.7 * t + side))
          - side * bank * (.06 + .13 * wrist));
        if (i) {
          const length = 960 / span;
          x += length * cos(sweep) * cos(angle);
          y += length * sin(sweep);
          z += length * cos(sweep) * sin(angle);
        }
        // Zkroucení kolem nosníku a klenutí profilu od náběžné k odtokové hraně.
        const twist = shoulder * (power * (.16 * arm.rate + .42 * hand.rate * wrist)
          - .095 - .12 * bank * side + air);
        const ux = side * (76 + 824 * s), center = 208 + 125 * smooth(.01, .74, s);
        const width = .77 + .46 * smooth(.06, .71, s) - .16 * fingers;
        for (let j = 0; j <= chord; ++j) {
          const v = 95 + j * 465 / chord;
          const d = (v - center) * width, u = (v - 330) / 118;
          const slot = smooth(.73, .98, s) * (1 - smooth(2, 2.6, abs(u)));
          const slip = slot * (u * (12 - 32 * fold + 10 * abs(bank)) + 2.4 * sin(8 * t + side + 3 * u));
          const arch = 29 * (1 - .68 * wrist) * (1 - Math.min(1, d * d / 38000));
          const flutter = slot * (9 * sin(2.2 * u + 6.5 * t + side) - 13 * u * tips.rate);
          vertex(side * x, y + d * cos(twist) + slip, heave + z + d * sin(twist) + arch + flutter,
            ux, v, .88 + .12 * shoulder - .16 * fold * wrist);
        }
      }
    }

    // Rýdovací pera se rozvírají od kořene, ocas při zatáčení kormidluje.
    const rudder = .34 * bank + .026 * sin(2.7 * t) + .024 * hand.rate;
    const fan = .57 * abs(bank) + .14 * arm.up - .07 * arm.rate;
    for (let i = 0; i <= 18; i++) for (let j = 0; j <= 12; j++) {
      const f = i / 18, u = (j - 6) / 6, d = (44 + 104 * f) * u;
      const x = d * (.76 + fan * f), y = f * 243;
      vertex(x * cos(rudder) - y * sin(rudder), 71 + y * cos(rudder) + x * sin(rudder),
        heave - 17 - 18 * u * u + f * (12 + 23 * arm.rate + 36 * abs(bank)),
        d, 377 + f * 312, .46 + .54 * smooth(.15, .55, f));
    }

    // Klenutý hrudník a lopatky. Krk tlumí zdvih trupu, pohled předbíhá obrat.
    for (let i = 0; i <= 18; i++) for (let j = 0; j <= 14; j++) {
      const f = i / 18, u = (j - 7) / 7;
      const r = 51 + 42 * sin(PI * f) - 32 * smooth(.7, 1, f);
      vertex(r * u, -140 + 313 * f - 17 * f * u * u,
        heave + 19 + (1 - u * u) * (36 + 34 * sin(PI * f)) - 39 * f * f,
        1 + u * r, 170 + f * 290, 1 - .31 * smooth(.69, 1, f));
    }
    const look = orbit ? .5 + .5 * sin(1.7 * t) : smooth(2.13, 2.39, t) - smooth(2.88, 3.13, t);
    const turn = -.22 + bank * .32 + .26 * look + .012 * sin(2.8 * t);
    for (let i = 0; i <= 16; i++) for (let j = 0; j <= 16; j++) {
      const f = i / 16, u = (j - 8) / 8;
      const x = u * 72, y = (f - .83) * 185 - 17 * u * u * f;
      vertex(x * cos(turn) - y * sin(turn), -106 + y * cos(turn) + x * sin(turn),
        heave * (.23 + .77 * f) + 60 + 35 * sin(PI * f) - 20 * u * u + x * sin(bank) * (1 - f),
        u * 86, f * (247 - 29 * u * u), 1.02);
    }
  }
  return { parts, data, indices: new Uint16Array(indices), pose };
}

// Šikmý pohled přes záda. Vršky křídel jsou při záběru blíž k objektivu.
// Hloubkový test určuje, co překryje rameno při náklonu nebo složení křídla.
const VERTEX = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 photo;
uniform vec3 view;
out vec3 p;
out vec3 uv;
void main(){
  float a = view.x, b = view.y, c = view.z;
  p = position;
  p.xz = mat2(cos(a),-sin(a),sin(a),cos(a)) * p.xz;
  p.xy = mat2(cos(b),sin(b),-sin(b),cos(b)) * p.xy;
  p.yz = mat2(cos(c),sin(c),-sin(c),cos(c)) * p.yz;
  gl_Position = vec4(p.x/1152., -p.y/720., -p.z/1800., 1.-p.z/4450.);
  uv = photo;
}`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D skin;
in vec3 p;
in vec3 uv;
out vec4 color;
void main(){
  vec3 n = normalize(cross(dFdx(p),dFdy(p)));
  if(n.z < 0.) n = -n;
  vec4 texel = texture(skin,uv.xy);
  if(texel.a < .14) discard;
  vec3 rgb = texel.rgb/texel.a;
  // Odbarvení azurového obrysu po vyříznutí z oblohy.
  float sky = smoothstep(.015,.13,min(rgb.g,rgb.b)-rgb.r);
  rgb = mix(rgb, vec3(.12,.093,.076),sky);
  float sun = max(0.,dot(n,normalize(vec3(-.44,-.62,.65))));
  vec3 light = vec3(.63,.67,.74) + sun * vec3(.56,.48,.36);
  vec3 brown = vec3(.064,.041,.023) * (1.-smoothstep(.17,.61,rgb.r));
  float a = smoothstep(.14,.94,texel.a);
  color = vec4((rgb+brown)*uv.z*light*a,a);
}`;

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
    const { indices, data, parts, pose } = mesh(small);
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
    const textures = photos.map(img => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);
      return texture;
    });
    if (gl.getError() !== gl.NO_ERROR) { dispose(); return null; }
    function draw(t, bank, yaw, tilt, still) {
      if (gl.isContextLost()) return false;
      pose(t, bank, small, still);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(view, bank, yaw, tilt);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      for (const part of parts) {
        gl.bindTexture(gl.TEXTURE_2D, textures[part.image]);
        gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_SHORT, 2 * part.start);
      }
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
  canvas.height = Math.round(canvas.width * .625);
  root.style.width = span * 1.28 + 'px'; root.style.height = span * .8 + 'px';
  let renderer = render(canvas, photos, small), fallback;
  if (renderer) root.replaceChildren(canvas);
  return {
    draw(t, heading, bank, size, yaw, tilt) {
      if (renderer && renderer.draw(t, bank, yaw, tilt, still)) {
        canvas.style.transform = 'rotate(' + (heading + PI / 2) + 'rad) scale(' + size + ')';
        return;
      }
      renderer = null;
      fallback ??= eagle(root, span, still ? [] : small ? CIRCLE : PASS);
      fallback?.(small ? t % 21 : t, heading, bank, size);
    },
    dispose() { renderer?.dispose(); renderer = fallback = null; root.replaceChildren(); }
  };
}
