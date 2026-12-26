/* Kresby: krajiny 11 kulturních oblastí, obydlí a ikony. Vše je původní SVG kreslené kódem
   (styl linorytu: ploché vrstvy, omezené barvy, vyryté čárky). */

/* ---------- náhoda se semínkem: každý národ má svou krajinu, pokaždé stejnou ---------- */
export function rng(seed) {
  let h = 2166136261;
  for (const c of String(seed)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h |= 0; h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f1 = (n) => (Math.round(n * 10) / 10);

/* ---------- barvy: každá oblast podle skutečného barviva ---------- */
export const PIGMENT = {
  arctic: { c: '#3f8ea8', deep: '#1d4d60', soft: '#d6e6ea' },
  subarctic: { c: '#5468b3', deep: '#2a3568', soft: '#dcdff0' },
  nwcoast: { c: '#a8452d', deep: '#5e2216', soft: '#f0dcd4' },
  plateau: { c: '#7d62b8', deep: '#43306f', soft: '#e5def1' },
  california: { c: '#d97a14', deep: '#7c4006', soft: '#f7e4cb' },
  southwest: { c: '#0f918b', deep: '#07504f', soft: '#cfe8e4' },
  plains: { c: '#b98a12', deep: '#664a05', soft: '#f1e6c4' },
  northeast: { c: '#7c3f8b', deep: '#452052', soft: '#ebdcef' },
  southeast: { c: '#2c7b55', deep: '#14452f', soft: '#d3e7db' },
  aridamerica: { c: '#b4506f', deep: '#66263b', soft: '#f3dbe2' },
  mesoamerica: { c: '#b3213d', deep: '#640c1e', soft: '#f4d6da' },
};

const SKY = {
  arctic: ['#1c4557', '#37758b', '#79b2bd', '#d5e3d6'], subarctic: ['#262b52', '#4a558f', '#8d92bd', '#dcc7bd'],
  nwcoast: ['#33474b', '#56716f', '#8fa79d', '#d3d6c0'], plateau: ['#3b2c62', '#7059a0', '#b596be', '#f0cdb2'],
  california: ['#a53f17', '#dd7a26', '#f0ad49', '#f9dc97'], southwest: ['#0d5f66', '#2b9591', '#8cc7b0', '#f5deae'],
  plains: ['#2e5f80', '#5f98ab', '#a9c9bb', '#f6dc95'], northeast: ['#3b2350', '#7a4a86', '#c0859a', '#f3c39a'],
  southeast: ['#0f4437', '#2f7a60', '#86b48a', '#ebe2a8'], aridamerica: ['#58223f', '#a34a63', '#dd8876', '#f8cd9b'],
  mesoamerica: ['#570c26', '#a52b38', '#de6f45', '#f8c167'],
};

/* ---------- stavební kameny ---------- */
function ridge(R, y, amp, step, fill, o = {}) {
  const pts = []; let v = R();
  for (let x = -10; x <= 410 + step; x += step) { v = v * 0.45 + R() * 0.55; pts.push([x, y - v * amp * (o.shape ? o.shape(x) : 1)]); }
  let d = `M-10 250L${pts[0].map(f1).join(' ')}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    d += o.sharp ? `L${f1(x1)} ${f1(y1)}` : `C${f1(x0 + step / 2)} ${f1(y0)} ${f1(x1 - step / 2)} ${f1(y1)} ${f1(x1)} ${f1(y1)}`;
  }
  let s = `<path d="${d}V250Z" fill="${fill}"/>`;
  if (o.cut) {            // vyryté čárky po svahu
    let c = '';
    for (const [x, yy] of pts) {
      const n = o.cuts || 3;
      for (let k = 0; k < n; k++) {
        const sx = x + (R() - 0.5) * step, sy = yy + 7 + R() * amp * 0.5 + k * 5, l = 6 + R() * 12, dir = R() > 0.5 ? 1 : -1;
        c += `M${f1(sx)} ${f1(sy)}q${f1(l * 0.4 * dir)} ${f1(l * 0.25)} ${f1(l * dir)} ${f1(l)}q${f1(-l * 0.7 * dir)} ${f1(-l * 0.35)} ${f1(-l * dir)} ${f1(-l)}z`;
      }
    }
    s += `<path d="${c}" fill="${o.cut}"/>`;
  }
  if (o.snow) {           // sněhové čepice na ostrých štítech
    let c = '';
    for (let i = 1; i < pts.length - 1; i++) {
      const [x, yy] = pts[i], a = pts[i - 1], b = pts[i + 1];
      if (yy < a[1] && yy < b[1] && y - yy > amp * 0.35) {
        const h = Math.min(18, (y - yy) * 0.34), L = (p) => (p[0] - x) * (h / (p[1] - yy || 1)), lx = L(a), rx = L(b);
        c += `M${f1(x)} ${f1(yy)}L${f1(x + lx)} ${f1(yy + h)}L${f1(x + lx * 0.45)} ${f1(yy + h * 0.7)}L${f1(x)} ${f1(yy + h * 1.15)}L${f1(x + rx * 0.4)} ${f1(yy + h * 0.65)}L${f1(x + rx)} ${f1(yy + h)}Z`;
      }
    }
    s += `<path d="${c}" fill="${o.snow}"/>`;
  }
  return s;
}
const at = (x, y, s, inner, flip) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${flip ? -s : s} ${s})">${inner}</g>`;
const spruce = (c, c2) => `<path d="M0-44L-6-32H-3L-9-21H-5L-12-8H-2V0H2V-8H12L5-21H9L3-32H6Z" fill="${c}"/><path d="M0-40L4-32H1L7-21H3L9-9H1Z" fill="${c2}"/>`;
const cedar = (c, c2) => `<path d="M0-58C-4-48-3-44-9-37C-5-38-6-31-13-24C-8-25-9-17-16-10C-10-11-6-9-2-9V0H2V-9C6-9 10-11 16-10C9-17 8-25 13-24C6-31 5-38 9-37C3-44 4-48 0-58Z" fill="${c}"/><path d="M1-52C3-44 2-42 6-37C3-37 4-30 9-25C5-26 6-18 11-12C7-13 4-12 1-12Z" fill="${c2}"/>`;
const round = (c, c2, t) => `<path d="M-2 0L-1-14L-7-20L0-16L5-22L2-13L2 0Z" fill="${t}"/><path d="M0-46C12-48 20-39 17-31C24-26 18-15 9-17C5-12-6-12-9-17C-19-15-23-26-17-31C-20-40-11-48 0-46Z" fill="${c}"/><path d="M4-43C13-42 16-37 13-31C19-28 15-20 8-21C11-27 11-36 4-43Z" fill="${c2}"/>`;
const birch = (c, c2) => `<path d="M-1.6 0L-1-40H1L1.8 0Z" fill="#eee9dc"/><path d="M-1-10h2M-1.2-18h1.4M-.8-26h1.6" stroke="#4a4038" stroke-width="1"/><path d="M0-54C8-52 11-42 8-36C12-30 6-22 0-24C-7-22-12-30-8-36C-11-43-7-52 0-54Z" fill="${c}"/><path d="M2-50C8-47 8-40 5-35C9-31 5-26 2-26C5-33 5-42 2-50Z" fill="${c2}"/>`;
const saguaro = (c, c2) => `<path d="M-4 0V-40Q-4-46 0-46Q4-46 4-40V-20H9Q10-20 10-22V-32Q10-35 12.500-35Q15-35 15-32V-19Q15-14 10-14H4V0ZM-4-14H-9Q-14-14-14-19V-27Q-14-30-11.500-30Q-9-30-9-27V-21Q-9-20-8-20H-4Z" fill="${c}"/><path d="M1-42V0M12.500-32V-18M-11.500-27V-18" stroke="${c2}" stroke-width="1.300"/>`;
const agave = (c, c2) => `<path d="M0 0L-22-9L-6-6L-19-20L-3-9L-9-30L0-12L9-30L3-9L19-20L6-6L22-9Z" fill="${c}"/><path d="M0-1L9-28L4-9L18-19L6-5L21-9Z" fill="${c2}"/>`;
const maize = (c, c2, m) => `<path d="M-.9 0L-.5-34H.7L1 0Z" fill="${c}"/><path d="M0-6Q-12-20-15-10Q-8-13 0-1ZM0-14Q11-29 15-18Q8-21 0-9ZM0-22Q-9-34-13-25Q-7-28 0-17Z" fill="${c}"/><path d="M0-12Q11-27 14-18Q8-20 0-9Z" fill="${c2}"/><path d="M1-19Q6-28 5-15Q3-12 1-13Z" fill="${m}"/><path d="M0-34L-3-42M0-34V-44M0-34L3-42" stroke="${m}" stroke-width="1.200"/>`;
const grass = (R, y, n, c, h = 14) => { let d = ''; for (let i = 0; i < n; i++) { const x = R() * 410 - 5, l = h * (0.5 + R() * 0.8), b = (R() - 0.4) * 9; d += `M${f1(x)} ${f1(y + R() * 12)}q${f1(b * 0.2)} ${f1(-l * 0.6)} ${f1(b)} ${f1(-l)}q${f1(-b * 0.3)} ${f1(l * 0.6)} ${f1(-b + 2)} ${f1(l)}z`; } return `<path d="${d}" fill="${c}"/>`; };
const waves = (R, y0, y1, n, c) => { let d = ''; for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * Math.pow(R(), 0.8), l = 8 + 34 * R() * ((y - y0) / (y1 - y0) + 0.3), x = R() * 400; d += `M${f1(x)} ${f1(y)}q${f1(l / 2)} -2.200 ${f1(l)} 0q${f1(-l / 2)} 1.200 ${f1(-l)} 0z`; } return `<path d="${d}" fill="${c}"/>`; };
const bison = (c) => `<path d="M-13 0L-12-6C-15-9-14-15-9-16C-5-21 3-20 6-16C11-16 14-12 14-8L16-3L13-2L12-7L11 0H9L8-6H-5L-7-4L-8 0H-10L-10-5L-11 0Z" fill="${c}"/>`;
const birds = (x, y, c, n = 5) => { let d = ''; for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2; d += `M${f1(x + k * 11)} ${f1(y + Math.abs(k) * 5)}q3-3.500 5 0q2-3.500 5 0q-2.500-1.600-5 1.200q-2.500-2.800-5-1.200z`; } return `<path d="${d}" fill="${c}"/>`; };
const mesa = (x, y, w, h, c, c2) => `<path d="M${x} ${y}L${x + w * 0.1} ${y - h * 0.5}L${x + w * 0.14} ${y - h}H${x + w * 0.84}L${x + w * 0.9} ${y - h * 0.46}L${x + w} ${y}Z" fill="${c}"/><path d="M${x + w * 0.62} ${y - h}H${x + w * 0.84}L${x + w * 0.9} ${y - h * 0.46}L${x + w} ${y}H${x + w * 0.7}Z M${x + w * 0.13} ${y - h * 0.74}H${x + w * 0.6}v2.500H${x + w * 0.12}Z M${x + w * 0.1} ${y - h * 0.5}H${x + w * 0.65}v2H${x + w * 0.09}Z" fill="${c2}"/>`;
const canoe = (c, c2) => `<path d="M-24-7C-20-1-14 2 0 2S20-1 24-7C16-3 8-2.500 0-2.500S-16-3-24-7Z" fill="${c}"/><path d="M-16-1.500Q0 1.500 16-1.500L14 .5Q0 3-14 .5Z" fill="${c2}"/>`;

/* ---------- krajiny ---------- */
const LAND = {
  arctic(R) {
    return ridge(R, 128, 34, 26, '#a9c6c9', { sharp: 1, snow: '#e9f1ec' }) + ridge(R, 140, 18, 40, '#c9dcd9')
      + `<rect y="136" width="400" height="60" fill="#24596b"/>` + waves(R, 140, 176, 26, '#4a8798')
      + Array.from({ length: 9 }, () => { const x = R() * 400, y = 146 + R() * 34, w = 14 + R() * 40; return `<path d="M${f1(x)} ${f1(y)}l${f1(w * 0.2)}-4h${f1(w * 0.6)}l${f1(w * 0.2)} 3l${f1(-w * 0.15)} 4h${f1(-w * 0.7)}z" fill="#e6efe9"/>`; }).join('')
      + ridge(R, 192, 14, 60, '#dfe9e2', { cut: '#b5cdd0', cuts: 2 }) + ridge(R, 214, 9, 80, '#f0f4ec', { cut: '#c8dadb', cuts: 2 });
  },
  subarctic(R) {
    return ridge(R, 126, 26, 44, '#6a72a8') + ridge(R, 138, 18, 30, '#474f86', { cut: '#6a72a8' })
      + Array.from({ length: 34 }, (_, i) => at(i * 12.4 + R() * 7, 146 + R() * 3, 0.42 + R() * 0.2, spruce('#2c3463', '#3f4980'))).join('')
      + `<rect y="146" width="400" height="44" fill="#8d92bd"/><rect y="146" width="400" height="9" fill="#5a649f"/>` + waves(R, 154, 188, 24, '#c9bfcf')
      + ridge(R, 196, 12, 50, '#39426f', { cut: '#59638f' })
      + Array.from({ length: 9 }, (_, i) => at((i < 5 ? i * 21 - 4 : 300 + (i - 5) * 27) + R() * 8, 206 + R() * 8, 0.95 + R() * 0.55, spruce('#1a2044', '#2f3868'))).join('')
      + ridge(R, 222, 8, 60, '#1f2549', { cut: '#3a446f' });
  },
  nwcoast(R) {
    return ridge(R, 118, 62, 34, '#8aa29a', { sharp: 1, snow: '#dfe3d6' }) + ridge(R, 132, 44, 40, '#5c7772', { sharp: 1, cut: '#718c85' })
      + Array.from({ length: 30 }, (_, i) => at(i * 14 + R() * 8, 142 + R() * 3, 0.42 + R() * 0.22, cedar('#2f4a45', '#43625b'))).join('')
      + `<rect y="142" width="400" height="58" fill="#3d5c60"/>` + waves(R, 146, 196, 34, '#7f9c98')
      + at(92 + R() * 30, 176, 0.8, canoe('#7a2c1b', '#c9502f')) + ridge(R, 204, 10, 60, '#6b5f4d', { cut: '#8b7d66' })
      + Array.from({ length: 5 }, (_, i) => at((i < 3 ? i * 24 : 338 + (i - 3) * 34) + R() * 8, 212 + R() * 8, 1.35 + R() * 0.6, cedar('#152b29', '#2b4843'))).join('')
      + ridge(R, 226, 8, 60, '#22302b', { cut: '#3e5046' });
  },
  plateau(R) {
    return ridge(R, 120, 40, 30, '#9c86bb', { sharp: 1, snow: '#efe2e4' }) + mesa(-20, 158, 180, 34, '#6d5696', '#5a4582') + mesa(230, 160, 210, 42, '#735b9c', '#5a4582')
      + ridge(R, 164, 14, 50, '#8d7348', { cut: '#a98d5d' }) + `<path d="M150 250C176 214 236 206 214 188C196 174 170 170 196 158L216 158C196 172 246 178 254 192C264 210 250 226 262 250Z" fill="#4f79a8"/>` + waves(R, 176, 240, 9, '#a9c3d8')
      + ridge(R, 212, 14, 90, '#6e5a2f', { shape: (x) => (x > 130 && x < 270 ? 0 : 1), cut: '#8f7843' })
      + grass(R, 224, 50, '#4d4420', 16) + Array.from({ length: 60 }, () => { const x = R() * 400, y = 204 + R() * 34; return `<path d="M${f1(x)} ${f1(y)}l2-5l2 5l-2 3z" fill="${R() > 0.4 ? '#8a6fd0' : '#b59ae6'}"/>`; }).join('');
  },
  california(R) {
    return `<rect y="118" width="400" height="30" fill="#3f7f8d"/>` + waves(R, 120, 146, 16, '#a9c9b9')
      + ridge(R, 142, 26, 60, '#c98a35', { cut: '#dda550' }) + ridge(R, 162, 26, 70, '#d99c3e', { cut: '#efbd63' })
      + Array.from({ length: 8 }, () => at(R() * 400, 158 + R() * 12, 0.42 + R() * 0.22, round('#5d6a2a', '#77863a', '#4a2f16'))).join('')
      + ridge(R, 196, 18, 80, '#b87a28', { cut: '#d49b45' })
      + at(24 + R() * 20, 210, 1.5, round('#3e4c1e', '#586a2c', '#3a2410')) + at(362 + R() * 16, 204, 1.15, round('#47561f', '#61732f', '#3a2410'))
      + ridge(R, 220, 10, 60, '#7d5a1c', { cut: '#9c7630' }) + grass(R, 228, 46, '#5a4212', 13)
      + Array.from({ length: 46 }, () => { const x = R() * 400, y = 208 + R() * 28; return `<path d="M${f1(x - 3)} ${f1(y - 3)}q3 5 6 0l-1 4q-2 2-4 0z" fill="${R() > 0.3 ? '#f07a12' : '#fbb23c'}"/>`; }).join('');
  },
  southwest(R) {
    return mesa(-30, 150, 150, 40, '#c98a62', '#b3714c') + mesa(150, 148, 70, 54, '#cf9068', '#b3714c') + mesa(250, 152, 190, 34, '#c98a62', '#b3714c')
      + ridge(R, 158, 12, 60, '#d9a673', { cut: '#c58f5e' }) + mesa(286, 186, 150, 62, '#a8512f', '#863a20') + mesa(-60, 190, 130, 48, '#b05a35', '#8c4024')
      + ridge(R, 196, 12, 70, '#c47d48', { cut: '#db9d68' })
      + Array.from({ length: 15 }, (_, i) => at(16 + i * 9 + R() * 4, 210 + (i % 3) * 5, 0.62 + R() * 0.12, maize('#3f6b3a', '#5d8b4d', '#f2b632'))).join('')
      + ridge(R, 226, 8, 60, '#8c4526', { cut: '#b0643d' }) + at(372, 226, 0.9, agave('#2d6a5e', '#4a8b7a')) + at(338, 232, 0.6, agave('#2d6a5e', '#4a8b7a'));
  },
  plains(R) {
    const cloud = (x, y, s) => at(x, y, s, '<path d="M-40 0C-44-9-32-14-27-11C-26-24-6-26-2-15C6-24 24-20 22-8C32-12 42-6 38 0Z" fill="#f4eed3"/><path d="M-40 0C-20-4 16-5 38 0Z" fill="#cbd8c6"/>');
    return cloud(70 + R() * 40, 66, 1) + cloud(280 + R() * 50, 50, 1.3) + ridge(R, 136, 16, 90, '#a9a565', { cut: '#bdb87a' }) + ridge(R, 152, 14, 100, '#c3a748', { cut: '#d8bf62' })
      + Array.from({ length: 16 }, () => at(150 + R() * 230, 156 + R() * 12, 0.34 + R() * 0.16, bison('#4a3420'), R() > 0.5)).join('')
      + ridge(R, 178, 14, 100, '#d3b04a', { cut: '#e8cb6d' }) + at(330 + R() * 30, 196, 1.15, bison('#3a2716'), 1) + at(288, 190, 0.8, bison('#4a3420'))
      + ridge(R, 206, 12, 80, '#a98526', { cut: '#c9a744' }) + grass(R, 220, 90, '#7b5e14', 24) + grass(R, 236, 90, '#5b430c', 26);
  },
  northeast(R) {
    const m = [['#a8432f', '#c9603c'], ['#d08a26', '#e6a945'], ['#7f2f3a', '#a0444a'], ['#c2612a', '#dd8344']];
    return ridge(R, 122, 28, 60, '#8d6496') + ridge(R, 138, 26, 50, '#6b4576', { cut: '#83598d' })
      + Array.from({ length: 30 }, (_, i) => at(i * 14 + R() * 8, 152 + R() * 4, 0.42 + R() * 0.18, round(...m[Math.floor(R() * 4)], '#3a2230'))).join('')
      + `<rect y="152" width="400" height="42" fill="#a7758f"/><rect y="152" width="400" height="8" fill="#74455f"/>` + waves(R, 158, 192, 24, '#e9bda5')
      + at(270 + R() * 40, 178, 0.75, canoe('#e8dcc0', '#8a6a3e')) + ridge(R, 200, 12, 60, '#5a3440', { cut: '#7b4a50' })
      + Array.from({ length: 7 }, (_, i) => at((i < 4 ? i * 24 : 322 + (i - 4) * 32) + R() * 8, 212 + R() * 8, 1.05 + R() * 0.45, R() > 0.45 ? birch(...m[Math.floor(R() * 2)]) : round(...m[Math.floor(R() * 4)], '#2c1a22'))).join('')
      + ridge(R, 224, 9, 60, '#331c28', { cut: '#57323c' });
  },
  southeast(R) {
    return ridge(R, 112, 26, 70, '#8fb593') + ridge(R, 126, 26, 60, '#6b9c7f') + ridge(R, 142, 24, 60, '#437c62', { cut: '#5c9377' })
      + Array.from({ length: 26 }, (_, i) => at(i * 16 + R() * 8, 160 + R() * 5, 0.5 + R() * 0.2, round('#2a5e40', '#3f7a55', '#1d2f22'))).join('')
      + `<path d="M0 162H400V204H0Z" fill="#4f7f72"/>` + waves(R, 166, 202, 26, '#9cc0a2') + ridge(R, 208, 10, 60, '#8a6b3b', { cut: '#a78552' })
      + Array.from({ length: 10 }, (_, i) => at(8 + i * 12 + R() * 4, 222 + (i % 2) * 5, 0.95 + R() * 0.2, maize('#1f5136', '#3a7650', '#f2b632'))).join('')
      + at(366, 224, 1.7, round('#184430', '#2d6345', '#14251a')) + ridge(R, 230, 7, 60, '#173a29', { cut: '#2f5a41' });
  },
  aridamerica(R) {
    return ridge(R, 122, 56, 32, '#b06a78', { sharp: 1 }) + ridge(R, 144, 44, 38, '#8a4259', { sharp: 1, cut: '#a35a6c' }) + ridge(R, 168, 22, 60, '#b9704f', { cut: '#cf8b66' })
      + Array.from({ length: 7 }, () => at(R() * 400, 176 + R() * 10, 0.4 + R() * 0.25, saguaro('#47603a', '#637d50'))).join('')
      + ridge(R, 200, 14, 70, '#a15a3e', { cut: '#bd7653' }) + at(34, 214, 1.25, saguaro('#2f4a2f', '#4a6a45')) + at(372, 210, 1, saguaro('#35522f', '#527247'))
      + ridge(R, 224, 9, 60, '#6b2f33', { cut: '#8f4a45' }) + at(330, 232, 1.05, agave('#3b6b5a', '#5a8f78')) + at(84, 234, 0.85, agave('#3b6b5a', '#5a8f78')) + at(296, 238, 0.7, agave('#3b6b5a', '#5a8f78'));
  },
  mesoamerica(R) {
    const vx = 96 + R() * 40;
    return ridge(R, 126, 18, 50, '#a5473f') + `<path d="M${f1(vx - 110)} 140C${f1(vx - 60)} 120 ${f1(vx - 28)} 78 ${f1(vx - 12)} 52L${f1(vx - 4)} 55L${f1(vx + 5)} 51L${f1(vx + 13)} 54C${f1(vx + 30)} 84 ${f1(vx + 66)} 122 ${f1(vx + 120)} 140Z" fill="#7d2433"/><path d="M${f1(vx - 12)} 52L${f1(vx - 4)} 55L${f1(vx + 5)} 51L${f1(vx + 13)} 54L${f1(vx + 26)} 75L${f1(vx + 14)} 70L${f1(vx + 8)} 80L${f1(vx - 2)} 69L${f1(vx - 10)} 78L${f1(vx - 24)} 74Z" fill="#f7e6cf"/><path d="M${f1(vx + 2)} 46C${f1(vx - 6)} 36 ${f1(vx + 14)} 30 ${f1(vx + 8)} 20C${f1(vx + 26)} 28 ${f1(vx + 12)} 38 ${f1(vx + 8)} 47Z" fill="#f3cfa0" opacity=".7"/>`
      + ridge(R, 152, 22, 60, '#5d3a2c', { cut: '#77503a' }) + ridge(R, 172, 16, 70, '#4c6a34', { cut: '#678746' })
      + Array.from({ length: 20 }, (_, i) => at(i * 21 + R() * 8, 178 + R() * 6, 0.45 + R() * 0.2, round('#2f5a30', '#467a3e', '#2b1a12'))).join('')
      + ridge(R, 200, 12, 80, '#7c5a2c', { cut: '#9a7640' })
      + Array.from({ length: 14 }, (_, i) => at((i < 9 ? 6 + i * 12 : 326 + (i - 9) * 15) + R() * 4, 222 + (i % 3) * 5, 0.95 + R() * 0.2, maize('#24502a', '#3f7a3c', '#f8c23c'))).join('')
      + ridge(R, 232, 6, 60, '#3b1c18', { cut: '#613026' });
  },
};

/* ---------- obydlí (počátek souřadnic = střed na zemi, šířka asi 90) ---------- */
const FIRE = '#f8c23c';
export const HOUSE = {
  snowhouse: () => `<path d="M-34 0C-34-30-14-40 4-40S40-28 40 0Z" fill="#f3f6ef"/><path d="M10-39C30-34 40-22 40 0H22C22-16 20-28 10-39Z" fill="#b9d0d3"/><path d="M-31-12H38M-24-25H33M-16-12V0M4-12V0M24-12V0M-8-25V-12M14-25V-12M4-40V-25" stroke="#8fb3ba" stroke-width="1.400" fill="none"/><path d="M-50 0C-50-14-42-18-34-18S-22-12-22 0Z" fill="#dce7e2"/><path d="M-45 0C-45-9-41-12-36-12S-28-9-28 0Z" fill="${FIRE}"/>`,
  sodhouse: () => `<path d="M-52 0C-44-20-24-30 2-30S46-18 54 0Z" fill="#6f7d3e"/><path d="M14-29C36-25 47-14 54 0H34C32-12 26-22 14-29Z" fill="#4f5a2b"/><path d="M-40-8q3-7 6 0M-26-16q3-7 6 0M-8-21q3-7 6 0M22-14q3-7 6 0M-14-9q3-7 6 0" stroke="#93a157" stroke-width="1.600" fill="none"/><path d="M-9 0V-16H9V0Z" fill="#3a2a1b"/><path d="M-6 0V-13H6V0Z" fill="${FIRE}"/><path d="M-12-16H12V-19H-12Z" fill="#a98a5c"/><path d="M-3-30H7V-34H-3Z" fill="#3a2a1b"/>`,
  tipi: () => `<path d="M-5-66L6-50M7-68L-4-50M0-70V-50" stroke="#4a3018" stroke-width="2"/><path d="M0-58L-30 0H30Z" fill="#efe3c6"/><path d="M0-58L30 0H8Z" fill="#c9b183"/><path d="M-22-15.500L-30 0H30L22-15.500Z" fill="#a8452d" opacity=".9"/><path d="M-17.500-24H17.500L16-27H-16Z" fill="#2e5f80"/><path d="M-6 0L0-24L6 0Z" fill="${FIRE}"/><path d="M0-58L-9-50L-4-44Z M0-58L10-51L4-44Z" fill="#8f7547"/>`,
  wigwam: () => `<path d="M-36 0C-36-32-18-42 0-42S36-32 36 0Z" fill="#c69a5f"/><path d="M8-41C26-37 36-26 36 0H20C20-18 18-32 8-41Z" fill="#8f6737"/><path d="M-35-8C-10-14 14-14 35-8M-31-20C-10-26 12-26 31-20M-22-32C-8-36 8-36 22-32M-18-40C-26-24-26-12-24 0M0-42V0M18-38C26-24 26-12 24 0" stroke="#6e4c25" stroke-width="1.500" fill="none"/><path d="M-9 0C-9-16-4-20 0-20S9-16 9 0Z" fill="${FIRE}"/><path d="M-4-43H5V-46H-4Z" fill="#4a3018"/>`,
  longhouse: () => `<path d="M-66 0V-22C-66-40-52-44-40-44H44C58-44 66-34 66-22V0Z" fill="#b5834a"/><path d="M44-44C58-44 66-34 66-22V0H40V-24C40-36 40-42 34-44Z" fill="#8a5c2c"/><path d="M-66-14H40M-66-27H40M-52 0V-42M-38 0V-44M-22 0V-44M-6 0V-44M10 0V-44M26 0V-44" stroke="#6b4520" stroke-width="1.400"/><path d="M46 0V-18Q53-26 60-18V0Z" fill="${FIRE}"/><path d="M-42-47H-34M-10-47H-2M20-47H28" stroke="#3f2812" stroke-width="3"/><path d="M-38-50q-5-6 0-12q4-5 0-10M-6-50q-5-6 0-12q4-5 0-10" stroke="#f3e3cf" stroke-width="2.200" fill="none" opacity=".7"/>`,
  plankhouse: () => `<path d="M-50 0V-28L0-44L50-28V0Z" fill="#8a4a2b"/><path d="M-56-26L0-46L56-26L54-22L0-41L-54-22Z" fill="#4d2414"/><path d="M-40 0V-29M-30 0V-33M-20 0V-36M20 0V-36M30 0V-33M40 0V-29" stroke="#5e2f1a" stroke-width="1.500"/><ellipse cx="0" cy="-12" rx="9" ry="12" fill="${FIRE}"/><path d="M-26-16h9M17-16h9" stroke="#d8c39a" stroke-width="3"/>`,
  totemhouse: () => `<g transform="translate(8 0)">${HOUSE.plankhouse()}</g><path d="M-62 2V-74H-48V2Z" fill="#6e2a1a"/><path d="M-66-70L-55-82L-44-70ZM-68-52C-60-60-50-60-42-52L-46-46H-64Z" fill="#a8452d"/><path d="M-60-66h3v3h-3zM-53-66h3v3h-3zM-60-44h3v3h-3zM-53-44h3v3h-3zM-60-22h3v3h-3zM-53-22h3v3h-3z" fill="#f3e6cb"/><path d="M-60-57h10l-5 6zM-61-36h12v4h-12zM-61-14h12v4h-12zM-62-28h14v2h-14z" fill="#143a3a"/>`,
  pithouse: () => `<path d="M-46 0C-38-20-20-30 0-30S38-20 46 0Z" fill="#9a7a4a"/><path d="M12-29C32-24 40-14 46 0H28C26-12 22-22 12-29Z" fill="#6f5530"/><path d="M-34-8L-8-29M-14-2L-4-30M34-8L8-29M14-2L4-30" stroke="#5a4324" stroke-width="1.500"/><path d="M-9-29H9V-35H-9Z" fill="${FIRE}"/><path d="M-3-22L4-54M3-22L10-54M-1-30H6M1-38H8M3-46H9" stroke="#3a2716" stroke-width="2"/>`,
  matlodge: () => `<path d="M-60 0L-44-36H44L60 0Z" fill="#c8b070"/><path d="M44-36L60 0H34L26-36Z" fill="#97803f"/><path d="M-56-9H56M-52-18H52M-48-27H48" stroke="#806a34" stroke-width="1.500"/><path d="M-46-36L-40-46M-24-36L-20-46M0-36V-46M24-36L20-46M44-36L38-46" stroke="#4a3018" stroke-width="2"/><path d="M-8 0V-20H8V0Z" fill="${FIRE}"/>`,
  wickiup: () => `<path d="M-32 0C-30-28-14-40 0-40S30-28 32 0Z" fill="#a98a4e"/><path d="M6-39C22-34 31-22 32 0H16C16-16 14-30 6-39Z" fill="#7a6130"/><path d="M-28-6l5-9l2 9M-20-18l6-9l2 9M-14-4l5-9l2 9M-4-24l5-9l2 9M10-20l5-9l2 9M14-4l5-9l2 9M-12-32l5-7l2 7" stroke="#d2b678" stroke-width="1.500" fill="none"/><path d="M-8 0C-8-13-4-17 0-17S8-13 8 0Z" fill="${FIRE}"/>`,
  hogan: () => `<path d="M-40 0L-42-18L-28-22H28L42-18L40 0Z" fill="#a8693a"/><path d="M-42-18C-34-34-16-40 0-40S34-34 42-18L28-22H-28Z" fill="#c4854f"/><path d="M10-39C28-35 38-28 42-18L28-22H14C16-28 14-34 10-39Z" fill="#8f5429"/><path d="M-41-6H41M-42-12H42" stroke="#6b3f1e" stroke-width="1.500"/><path d="M-8 0V-20H8V0Z" fill="${FIRE}"/><path d="M-3-39H4V-44H-3Z" fill="#4a2a14"/>`,
  pueblo: () => `<path d="M-62 0V-22H-40V-38H-14V-54H16V-40H40V-24H62V0Z" fill="#d9a066"/><path d="M4-54H16V-40H4ZM30-40H40V-24H30ZM52-24H62V0H52ZM-24-38H-14V-22H-24Z" fill="#b0743f"/><path d="M-62-22H62M-40-38H40" stroke="#9c6233" stroke-width="1.500"/><path d="M-54-14h5v6h-5zM-32-32h5v6h-5zM-6-48h5v6h-5zM24-34h5v6h-5zM34-14h5v6h-5z" fill="#4a2a14"/><path d="M-6 0V-14H6V0Z" fill="${FIRE}"/><path d="M-20 0L-12-26M-15 0L-7-26M-18-6h5M-16-13h5M-14-20h5M10-22L16-46M15-22L21-46M11-28h5M13-36h5" stroke="#5a3418" stroke-width="1.700"/>`,
  earthlodge: () => `<path d="M-54 0C-46-24-24-34 0-34S46-24 54 0Z" fill="#8f7a45"/><path d="M14-33C36-28 48-16 54 0H34C32-14 26-26 14-33Z" fill="#655429"/><path d="M-42-8q3-6 6 0M-28-18q3-6 6 0M-12-25q3-6 6 0M24-16q3-6 6 0M-30-6q3-6 6 0" stroke="#b7a262" stroke-width="1.500" fill="none"/><path d="M-14 0V-17H14V0Z" fill="#4a3018"/><path d="M-9 0V-13H9V0Z" fill="${FIRE}"/><path d="M-17-17H17V-21H-17Z" fill="#a5824c"/><path d="M-5-34H6V-38H-5Z" fill="#33210f"/><path d="M0-40q-5-6 0-12q4-5 0-10" stroke="#f3e3cf" stroke-width="2.200" fill="none" opacity=".7"/>`,
  grasshouse: () => `<path d="M0-62C-12-48-34-34-38 0H38C34-34 12-48 0-62Z" fill="#d3ab4c"/><path d="M0-62C12-48 34-34 38 0H20C20-28 10-46 0-62Z" fill="#a27a26"/><path d="M-37-9H37M-33-21H33M-26-32H26M-17-43H17" stroke="#7d5c1a" stroke-width="1.500"/><path d="M-9 0C-9-15-4-19 0-19S9-15 9 0Z" fill="${FIRE}"/>`,
  daubhouse: () => `<path d="M-32 0V-20H32V0Z" fill="#c98f57"/><path d="M14 0V-20H32V0Z" fill="#a06a38"/><path d="M-42-18L0-52L42-18Z" fill="#b9913f"/><path d="M0-52L42-18H16Z" fill="#8a6825"/><path d="M-32-26H32M-22-34H22M-12-42H12" stroke="#6f5218" stroke-width="1.400"/><path d="M-7 0V-16H7V0Z" fill="${FIRE}"/>`,
  chickee: () => `<path d="M-34 0V-28M34 0V-28M-12 0V-28M12 0V-28" stroke="#5a3a1c" stroke-width="3.400"/><path d="M-40-10H40V-15H-40Z" fill="#8a5c2c"/><path d="M-50-24L-22-52H22L50-24Z" fill="#a9924a"/><path d="M22-52L50-24H26L10-52Z" fill="#7a672c"/><path d="M-44-30H44M-37-37H37M-30-44H30" stroke="#5f5020" stroke-width="1.500"/><path d="M-5-15q5-11 9 0z" fill="${FIRE}"/>`,
  ki: () => `<path d="M-34 0C-34-24-16-34 0-34S34-24 34 0Z" fill="#b98f55"/><path d="M8-33C26-28 34-18 34 0H18C18-14 16-26 8-33Z" fill="#876433"/><path d="M-26 0C-26-18-16-30-10-33M-9 0V-33M26 0C26-18 16-30 10-33M9 0V-33M-33-12H33M-26-23H26" stroke="#6b4a22" stroke-width="1.400" fill="none"/><path d="M-6 0V-11H6V0Z" fill="${FIRE}"/>`,
  domed: () => `<path d="M-38 0C-38-32-18-44 0-44S38-32 38 0Z" fill="#c2a44f"/><path d="M8-43C28-38 38-26 38 0H20C20-18 18-34 8-43Z" fill="#8c7230"/><path d="M-37-8H37M-35-17H35M-31-26H31M-22-35H22" stroke="#6d5721" stroke-width="1.600"/><path d="M-8 0C-8-15-4-19 0-19S8-15 8 0Z" fill="${FIRE}"/><path d="M-4-44H4V-47H-4Z" fill="#4a3018"/>`,
  thatched: () => `<path d="M-36 0V-18H36V0Z" fill="#e2cda0"/><path d="M16 0V-18H36V0Z" fill="#b89a66"/><path d="M-46-15C-34-24-20-44-14-56H14C20-44 34-24 46-15Z" fill="#b08b3c"/><path d="M14-56C20-44 34-24 46-15H18C16-28 10-46 6-56Z" fill="#7f6120"/><path d="M-38-23H38M-30-32H30M-22-42H22" stroke="#6a4f18" stroke-width="1.500"/><path d="M-6 0V-15H6V0Z" fill="${FIRE}"/>`,
  pyramid: () => `<path d="M-66 0L-56-16H56L66 0ZM-54-18L-44-34H44L54-18ZM-42-36L-32-52H32L42-36Z" fill="#d9b98a"/><path d="M34 0L30-16H56L66 0ZM28-18L24-34H44L54-18ZM22-36L18-52H32L42-36Z" fill="#a9824f"/><path d="M-12 0L-8-52H8L12 0Z" fill="#f0dab2"/><path d="M-11.500-6h23M-11-13h22M-10.500-20h21M-10-27h20M-9.500-34h19M-9-41h18M-8.500-47h17" stroke="#a9824f" stroke-width="1.300"/><path d="M-20-54V-68H20V-54Z" fill="#b3213d"/><path d="M-23-68L-17-78H17L23-68Z" fill="#6e1226"/><path d="M-5-54V-64H5V-54Z" fill="${FIRE}"/>`,
  mound: () => `<path d="M-72 0L-50-30H50L72 0Z" fill="#6f8a45"/><path d="M34-30H50L72 0H44Z" fill="#4e652e"/><path d="M-10 0L-6-30H6L10 0Z" fill="#c9a869"/><path d="M-9-6h18M-8.500-12h17M-8-18h16M-7-24h14" stroke="#8a6a35" stroke-width="1.300"/><g transform="translate(0 -30) scale(.62)">${HOUSE.daubhouse()}</g><path d="M-50-16q3-6 6 0M-38-8q3-6 6 0M26-10q3-6 6 0M-32-22q3-6 6 0" stroke="#93ab62" stroke-width="1.500" fill="none"/>`,
  cliffhouse: () => `<path d="M-78 6C-80-40-50-66 0-66S80-40 78 6Z" fill="#5e2a18"/><path d="M-60 0V-20H-46V-34H-30V-24H-14V-46H4V-30H20V-38H38V-22H58V0Z" fill="#dba56b"/><path d="M-4-46H4V-30H-4ZM30-38H38V-22H30ZM48-22H58V0H48ZM-36-34H-30V-24H-36Z" fill="#b27a45"/><path d="M-54-13h4v6h-4zM-40-27h4v6h-4zM-9-40h4v6h-4zM-24-17h4v6h-4zM26-31h4v6h-4zM12-22h4v6h-4zM42-15h4v6h-4z" fill="#3f1c0e"/><path d="M-5 0V-14H5V0Z" fill="${FIRE}"/><ellipse cx="24" cy="1" rx="13" ry="4" fill="#b27a45"/><ellipse cx="24" cy="0" rx="9" ry="2.500" fill="#3f1c0e"/>`,
  cabin: () => `<path d="M-34 0V-26H34V0Z" fill="#a5713c"/><path d="M16 0V-26H34V0Z" fill="#7f5228"/><path d="M-34-6.500H34M-34-13H34M-34-19.500H34" stroke="#5b3818" stroke-width="1.600"/><path d="M-42-23L-24-46H24L42-23Z" fill="#6e4a26"/><path d="M24-46L42-23H22L12-46Z" fill="#4d3217"/><path d="M-31-23L-17-46M-15-23L-7-46M1-23L3-46" stroke="#8d6538" stroke-width="1.400"/><path d="M-8 0V-17H7V0Z" fill="${FIRE}"/><path d="M-26-17h9v8h-9z" fill="#3a2412"/>`,
  tent: () => `<path d="M-3-50L5-40M4-52L-3-40" stroke="#3a2716" stroke-width="2"/><path d="M0-45C-14-28-28-12-38 0H38C28-12 14-28 0-45Z" fill="#a78a66"/><path d="M0-45C14-28 28-12 38 0H14Z" fill="#75593a"/><path d="M-24-15L20-20M-33-6L30-9" stroke="#5a4228" stroke-width="1.400"/><path d="M-8 0L0-21L8 0Z" fill="${FIRE}"/>`,
  ramada: () => `<path d="M-40 0C-38-18-22-26 0-26S38-18 40 0Z" fill="#a8864d"/><path d="M10-25C30-21 38-13 40 0H20C20-11 18-19 10-25Z" fill="#7a5d2f"/><path d="M-34-6l6-10M-22-10l6-10M-8-12l5-11M8-12l5-11M22-8l5-11M-14 0l5-9M14 0l5-9" stroke="#d1b073" stroke-width="1.700"/><path d="M-8 0C-8-11-4-14 0-14S8-11 8 0Z" fill="${FIRE}"/>`,
};

/* ---------- celá scéna ---------- */
const cache = new Map();
export function scene(region, house, seed, o = {}) {
  const key = [region, house, seed, o.plain].join('|');
  if (cache.has(key)) return cache.get(key);
  const R = rng(seed || region), sky = SKY[region] || SKY.plains;
  const sx = 210 + R() * 130, sy = 62 + R() * 30, sr = 15 + R() * 8;
  let s = `<rect width="400" height="240" fill="${sky[3]}"/>`;
  s += `<path d="M0 0H400V${f1(96 + R() * 8)}C300 ${f1(88 + R() * 12)} 120 ${f1(108 - R() * 10)} 0 ${f1(92 + R() * 10)}Z" fill="${sky[2]}"/><path d="M0 0H400V${f1(60 + R() * 10)}C280 ${f1(72 - R() * 14)} 140 ${f1(48 + R() * 14)} 0 ${f1(66 - R() * 8)}Z" fill="${sky[1]}"/><path d="M0 0H400V${f1(26 + R() * 8)}C260 ${f1(38 - R() * 12)} 130 ${f1(20 + R() * 12)} 0 ${f1(32 - R() * 8)}Z" fill="${sky[0]}"/>`;
  s += `<circle cx="${f1(sx)}" cy="${f1(sy)}" r="${f1(sr)}" fill="#fbe3a0"/><circle cx="${f1(sx)}" cy="${f1(sy)}" r="${f1(sr + 7)}" fill="none" stroke="#fbe3a0" stroke-width="1.500" stroke-dasharray="2 5" opacity=".7"/>`;
  if (!['mesoamerica', 'plains'].includes(region)) s += birds(70 + R() * 80, 44 + R() * 16, sky[3], 3 + Math.floor(R() * 4));
  s += (LAND[region] || LAND.plains)(R);
  if (house && HOUSE[house]) {
    const big = ['pyramid', 'mound', 'cliffhouse'].includes(house), hx = 206 + (R() - 0.5) * 26, hy = 213;
    if (!big && !['cliffhouse', 'longhouse', 'totemhouse', 'pueblo'].includes(house)) s += at(hx - 74, hy - 9, 0.52, HOUSE[house]()) + at(hx + 72, hy - 12, 0.46, HOUSE[house]());
    s += `<ellipse cx="${f1(hx)}" cy="${hy + 1}" rx="${big ? 86 : 62}" ry="5" fill="#000" opacity=".16"/>` + at(hx, hy, big ? 1.02 : 1, HOUSE[house]());
  }
  const out = `<svg class="scene" viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${s}</svg>`;
  cache.set(key, out);
  return out;
}
export const houseIcon = (house) => `<svg class="house-ico" viewBox="-80 -86 160 92" aria-hidden="true">${(HOUSE[house] || HOUSE.tipi)()}</svg>`;

/* ---------- ikony (24 px, tah 1,8) ---------- */
const I = {
  search: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m15.300 15.300 5.200 5.200"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>', back: '<path d="M14.500 5 8 12l6.500 7"/>', next: '<path d="m9.500 5 6.500 7-6.500 7"/>', down: '<path d="m6 9.500 6 6 6-6"/>',
  explore: '<path d="M3 18.500 9 7.500l4 6.500 2.500-4L21 18.500Z"/><circle cx="17" cy="5.500" r="1.800"/>',
  nations: '<path d="M12 3.500 4.500 19.500h15Z"/><path d="M12 11.500 8.800 19.500M12 11.500l3.200 8M10.500 2.500 12 5.500l1.500-3"/>',
  stories: '<path d="M5 19c0-5 4-4 6-7s1-6 7-7"/><circle cx="5" cy="19" r="1.800"/><circle cx="19" cy="5" r="1.800"/><path d="m9 6 1.500 1.500M15 16l1.500 1.500" />',
  quiz: '<path d="M8.500 9a3.500 3.500 0 1 1 5.200 3c-1.200.7-1.700 1.400-1.700 2.800"/><path d="M12 18.700v.1"/>',
  journal: '<path d="M6 3.500h11.500v17H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z"/><path d="M8 3.500v17M11.500 8.500h3.500M11.500 12h3.500"/>',
  heart: '<path d="M12 20C5.500 15.500 3.500 12 3.500 9A4.500 4.500 0 0 1 12 6.800 4.500 4.500 0 0 1 20.500 9c0 3-2 6.500-8.500 11Z"/>',
  layers: '<path d="m12 3.500 9 4.800-9 4.800-9-4.800Z"/><path d="m3.500 12.500 8.500 4.500 8.500-4.500M3.500 16.500 12 21l8.500-4.500"/>',
  compare: '<path d="M8 4v16M16 4v16"/><path d="M8 7H3.500v10H8M16 7h4.500v10H16"/>',
  share: '<path d="M12 15V3.500M8 7l4-3.500L16 7"/><path d="M6 11H4.500v9.500h15V11H18"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3.500"/><path d="M8.500 8.500v.1M15.500 15.500v.1M12 12v.1M15.500 8.500v.1M8.500 15.500v.1" stroke-width="2.600"/>',
  pin: '<path d="M12 21c-4-5-6.500-8-6.500-11.500a6.500 6.500 0 0 1 13 0C18.500 13 16 16 12 21Z"/><circle cx="12" cy="9.500" r="2.300"/>',
  time: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5.200l3.500 2"/>', play: '<path d="M8 5.500v13l10.500-6.500Z" fill="currentColor"/>', pause: '<path d="M8.500 6v12M15.500 6v12" stroke-width="3"/>',
  music: '<path d="M9 17.500V6l10-2v11.500"/><circle cx="6.500" cy="17.500" r="2.500"/><circle cx="16.500" cy="15.500" r="2.500"/>', mute: '<path d="M9 17.500V11M9 6l10-2v11.500M4 4l16 16"/><circle cx="6.500" cy="17.500" r="2.500"/>',
  filter: '<path d="M4 6.500h16M7 12h10M10 17.500h4"/>', settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5.500M12 7.700v.1"/>',
  home: '<path d="M4 11.500 12 4l8 7.500M6.500 9.500V20h11V9.500"/>', check: '<path d="m5 12.500 4.500 4.500L19 7"/>', target: '<circle cx="12" cy="12" r="7.500"/><path d="M12 2.500v4M12 17.500v4M2.500 12h4M17.500 12h4"/>', link: '<path d="M9 15 19 5M12 5h7v7M17 14v5H5V7h5"/>',
  minus: '<path d="M5 12h14"/>', plus: '<path d="M5 12h14M12 5v14"/>', mountain: '<path d="M2.500 19 9 8l4 6 2.500-3.500 6 8.500Z"/>', person: '<circle cx="12" cy="8" r="3.800"/><path d="M4.500 20c.8-4.500 3.700-6.500 7.500-6.500s6.700 2 7.500 6.500"/>',
  speech: '<path d="M4 5h16v11h-9l-4.500 4V16H4Z"/>', pot: '<path d="M8 4h8M9 4v3c-3 1.500-4.500 4-4.500 7 0 4 3 6.500 7.500 6.500s7.500-2.500 7.500-6.500c0-3-1.500-5.500-4.500-7V4M5 12.500h14"/>', feather: '<path d="M5 19.500C6 11 11 5 19.500 4c.5 8-4.500 14-12 13.500M5 19.500 14 10"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M18.400 5.600l-1.800 1.800M7.400 16.600l-1.800 1.800"/>', book: '<path d="M12 6.500C9.500 4.500 6.500 4.500 3.500 5v13.500c3-.5 6-.5 8.500 1.500 2.500-2 5.500-2 8.500-1.500V5c-3-.5-6-.5-8.500 1.500ZM12 6.500V20"/>', photo: '<rect x="3.500" y="5" width="17" height="14" rx="2"/><path d="m4 17 5-5 3.500 3.500 3-3L20 17"/><circle cx="15.500" cy="9" r="1.300"/>',
  people: '<circle cx="8.500" cy="9" r="3"/><circle cx="16.500" cy="10" r="2.500"/><path d="M2.500 19c.5-4 3-5.500 6-5.500s5.500 1.500 6 5.500M15 14.500c3.500-.5 6 1 6.500 4.500"/>',
  /* obživa */
  farm: '<path d="M12 21V8M12 14c-4 0-6-2-6-5.500 4 0 6 2 6 5.500ZM12 11c0-4 2-6 6-6.500C18 9 16 11 12 11ZM12 8c-1.500-1.500-1.500-3.500 0-5 1.500 1.500 1.500 3.500 0 5Z"/>',
  bison: '<path d="M4 18v-4.500C3 12 3 9 5.500 8 8 5 13 5 15 8c3 0 5 2 5 4.500l1 2.500-2 .8L17.500 14v4M8 18v-3h6v3"/><path d="M18 8.500c.8-.6 1.300-1.500 1-2.500"/>',
  forest: '<path d="M12 3 7 10h2.500L5.500 16H18.500L14.500 10H17ZM12 16v5"/>', fish: '<path d="M3 12c3-5 9-6 13-1.500L21 7v10l-5-3.500C12 18 6 17 3 12Z"/><path d="M7.500 11.300v.1"/>',
  sea: '<path d="M3 14.500c2 1.800 4 1.800 6 0s4-1.800 6 0 4 1.800 6 0M3 19c2 1.800 4 1.800 6 0s4-1.800 6 0 4 1.800 6 0"/><path d="M5 10.500c2-5 9-6.500 13-2.500-3 .5-5 2-6 4"/>',
  gather: '<path d="M4.500 11h15l-2 9.500h-11ZM4.500 11C6 6 9 4 12 4s6 2 7.500 7M8 14.500h8M7.500 17.500h9"/>', herd: '<path d="M6 19v-4c-2-.5-3-2-3-4s2-4 5-3.500C9.500 5.500 13 5.500 14.500 7.500c2 0 3.500 1 3.500 2.500l3 1-1 2.500-3 .5V19M10 19v-3.500h3.500V19"/>',
  city: '<path d="M3 20h18l-2.500-4h-13ZM6.500 16l2-4h7l2 4M9.500 12V7.500h5V12M10.500 20l.8-8M13.500 20l-.8-8"/>',
};
export const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;
