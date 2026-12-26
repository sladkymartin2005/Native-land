/* Kreslené krajiny s obydlími: příběhy, krajiny a národy. Vše je původní SVG kreslené kódem
   (styl plakátu: ploché vrstvy, omezené barvy, vyryté čárky), nic není převzaté odjinud. */
import { HOUSE } from 'nl/art';

/* ---------- náhoda se semínkem: každý národ má svou krajinu, pokaždé stejnou ---------- */
export function rng(seed) {
  let h = 2166136261;
  for (const c of String(seed)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h |= 0; h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f1 = (n) => (Math.round(n * 10) / 10);

const SKY = {
  arctic: ['#1c4557', '#37758b', '#79b2bd', '#d5e3d6'], subarctic: ['#262b52', '#4a558f', '#8d92bd', '#dcc7bd'],
  nwcoast: ['#33474b', '#56716f', '#8fa79d', '#d3d6c0'], plateau: ['#3b2c62', '#7059a0', '#b596be', '#f0cdb2'],
  california: ['#a53f17', '#dd7a26', '#f0ad49', '#f9dc97'], southwest: ['#0d5f66', '#2b9591', '#8cc7b0', '#f5deae'],
  plains: ['#2e5f80', '#5f98ab', '#a9c9bb', '#f6dc95'], northeast: ['#3b2350', '#7a4a86', '#c0859a', '#f3c39a'],
  southeast: ['#0f4437', '#2f7a60', '#86b48a', '#ebe2a8'], aridamerica: ['#58223f', '#a34a63', '#dd8876', '#f8cd9b'],
  mesoamerica: ['#570c26', '#a52b38', '#de6f45', '#f8c167'],
};

/* obloha podle roku a denní doby příběhu, aby dva příběhy z jedné krajiny nevypadaly stejně */
const HOUR = {
  dusk: ['#3a2550', '#7b4a72', '#c97a6b', '#f5c98f'], ember: ['#6f2a2a', '#bd5a35', '#e99a52', '#f8d894'], dawn: ['#33637a', '#76aaad', '#c6d6b4', '#fae4ac'],
  grey: ['#363c4c', '#676d7f', '#a59ea3', '#dac8b4'], sea: ['#1f5a78', '#4b97ab', '#9fd0c4', '#f7e6b0'],
};
const TIME = { dlouhypochod: 'dusk', sajeni: 'dusk', cernehory: 'ember', bizoni: 'dawn', sacagawea: 'dawn', stezkasmrti: 'grey', kolumbus: 'sea' };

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

const palm = (c, c2) => `<path d="M-2 0C-1-18 0-34 7-50L10-49C5-34 3-17 3 0Z" fill="#7a5530"/><path d="M8-50C-2-60-16-58-22-46C-14-51-6-51 2-47C-6-46-12-40-13-31C-7-39 1-44 8-46C12-40 13-33 10-25C17-31 18-40 14-46C22-46 28-41 31-33C33-43 27-51 17-51C23-55 30-55 36-51C31-60 17-61 8-50Z" fill="${c}"/><path d="M8-50C0-57-12-56-18-49C-9-53 0-52 8-48ZM9-49C17-57 26-57 32-53C24-54 16-51 9-47Z" fill="${c2}"/>`;
const ship = `<path d="M-32-13H-20V-8H16V-17H32L26 1Q0 6-24 1Z" fill="#5a3019"/><path d="M-30-6Q0 0 30-8L28-4Q0 4-28-2Z" fill="#8a5428"/><path d="M-1-66V-8M-20-44V-8M18-48V-14" stroke="#3d2010" stroke-width="2"/><path d="M-13-58Q0-52 13-58Q17-38 13-24Q0-19-13-24Q-9-40-13-58Z" fill="#f8efd6"/><path d="M-27-40Q-20-37-13-40Q-11-27-13-19Q-20-16-27-19Q-25-29-27-40Z" fill="#efe1bd"/><path d="M11-44Q18-41 26-44Q28-33 26-25Q18-22 11-25Q13-34 11-44Z" fill="#efe1bd"/><path d="M-1-66H11L7-63L11-60H-1Z" fill="#c8482b"/>`;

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
  /* Karibik: Kolumbovy tři lodě před ostrovem */
  carib(R) {
    return ridge(R, 128, 12, 70, '#6fa79c') + `<rect y="126" width="400" height="80" fill="#2a7f91"/><rect y="126" width="400" height="7" fill="#1f6b7f"/>` + waves(R, 134, 196, 36, '#8fd0c9')
      + at(214, 141, 0.42, ship) + at(262, 146, 0.56, ship) + at(326, 160, 1, ship)
      + `<path d="M-10 250V178C40 166 110 174 160 190C214 206 300 204 410 214V250Z" fill="#ecd59a"/><path d="M-10 176C40 164 108 172 158 188C120 184 60 182 -10 194Z" fill="#fff3cd"/>`
      + ridge(R, 204, 10, 70, '#5f8a3c', { cut: '#7da650', shape: (x) => (x < 150 ? 1.6 : 0) }) + at(28, 206, 1.25, palm('#2c6a3c', '#4b9150')) + at(64, 212, 0.95, palm('#347a44', '#57a05a')) + at(382, 236, 1.2, palm('#1f5530', '#3a7d45'), 1)
      + ridge(R, 232, 7, 60, '#c9a55c', { cut: '#e4c680' });
  },
};

const cache = new Map();
export function scene(region, house, seed, o = {}) {
  const key = [region, house, seed, o.land, o.view].join('|');
  if (cache.has(key)) return cache.get(key);
  const R = rng(seed || region), sky = HOUR[o.time] || SKY[region] || SKY.plains;
  const sx = 210 + R() * 130, sy = 62 + R() * 30, sr = 15 + R() * 8;
  let s = `<rect width="400" height="240" fill="${sky[3]}"/>`;
  s += `<path d="M0 0H400V${f1(96 + R() * 8)}C300 ${f1(88 + R() * 12)} 120 ${f1(108 - R() * 10)} 0 ${f1(92 + R() * 10)}Z" fill="${sky[2]}"/><path d="M0 0H400V${f1(60 + R() * 10)}C280 ${f1(72 - R() * 14)} 140 ${f1(48 + R() * 14)} 0 ${f1(66 - R() * 8)}Z" fill="${sky[1]}"/><path d="M0 0H400V${f1(26 + R() * 8)}C260 ${f1(38 - R() * 12)} 130 ${f1(20 + R() * 12)} 0 ${f1(32 - R() * 8)}Z" fill="${sky[0]}"/>`;
  s += `<circle cx="${f1(sx)}" cy="${f1(sy)}" r="${f1(sr)}" fill="#fbe3a0"/><circle cx="${f1(sx)}" cy="${f1(sy)}" r="${f1(sr + 7)}" fill="none" stroke="#fbe3a0" stroke-width="1.500" stroke-dasharray="2 5" opacity=".7"/>`;
  if (!['mesoamerica', 'plains'].includes(region)) s += birds(70 + R() * 80, 44 + R() * 16, sky[3], 3 + Math.floor(R() * 4));
  s += (LAND[o.land || region] || LAND.plains)(R);
  if (house && HOUSE[house]) {
    const big = ['pyramid', 'mound', 'cliffhouse'].includes(house), hx = 206 + (R() - 0.5) * 26, hy = 213;
    if (!big && !['cliffhouse', 'longhouse', 'totemhouse', 'pueblo'].includes(house)) s += at(hx - 74, hy - 9, 0.52, HOUSE[house]()) + at(hx + 72, hy - 12, 0.46, HOUSE[house]());
    s += `<ellipse cx="${f1(hx)}" cy="${hy + 1}" rx="${big ? 86 : 62}" ry="5" fill="#000" opacity=".16"/>` + at(hx, hy, big ? 1.02 : 1, HOUSE[house]());
  }
  const out = `<svg class="scene" viewBox="${o.view || '0 0 400 240'}" preserveAspectRatio="xMidY${o.view ? 'Mid' : 'Max'} slice" aria-hidden="true">${s}</svg>`;
  cache.set(key, out);
  return out;
}

/* ---------- použití v aplikaci ---------- */
export const landPic = (r) => scene(r, null, r + 'x');
export const bandPic = (r) => scene(r, null, r + 'x', { view: '0 122 400 72' });
export const nationPic = (n) => scene(n.region, n.art, n.id);
export const storyPic = (s, r) => scene(r, s.house || null, 's' + s.id, { time: TIME[s.id], land: s.ship ? 'carib' : '' });
