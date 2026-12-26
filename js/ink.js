/* Kresby na mapě: hory, stromy, tráva a kaktusy tuší, větrná růžice s orlem, zvířata a značky míst.
   Vše se kreslí v kódu při spuštění; siluety zvířat a orla jsou volná díla z PhyloPic (data/fauna.json). */
const INK = '#2f3a2c';
const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const P = (c, pts, close) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (close) c.closePath(); };
const pen = (c, w = 1, col = INK) => { c.lineWidth = w; c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; };

function mount(c, r, w, h, snow) {
  const px = w * (0.42 + r() * 0.12), lf = [[0, h], [w * 0.13, h * 0.72], [w * 0.22, h * 0.66], [px * 0.82, h * 0.2], [px, 1]], rt = [[px, 1], [px + (w - px) * 0.3, h * 0.36], [px + (w - px) * 0.42, h * 0.42], [px + (w - px) * 0.78, h * 0.8], [w, h]];
  const ridge = [[px, 1], [px - w * 0.05, h * 0.26], [px + w * 0.06, h * 0.44], [px - w * 0.02, h * 0.66], [px + w * 0.07, h]];
  P(c, [...lf, ...rt], true); c.fillStyle = snow ? '#f7f4e8' : '#e9e0c4'; c.fill();
  P(c, [...rt, ...ridge.slice().reverse()], true); c.fillStyle = snow ? '#8f9a90' : '#9a9275'; c.fill();
  pen(c, 0.8); for (let i = 1; i < 5; i++) { const y = h * (0.18 + i * 0.17), x = px + (w - px) * (0.06 + i * 0.165); P(c, [[x, y], [x - w * 0.05, y + h * 0.19]]); c.stroke(); }
  P(c, [[w * 0.17, h * 0.84], [w * 0.24, h * 0.74]]); c.stroke(); P(c, [[px * 0.72, h * 0.62], [px * 0.8, h * 0.48]]); c.stroke();
  pen(c, 0.9); P(c, lf); c.stroke(); pen(c, 1.5); P(c, rt); c.stroke();
}
function hill(c, r, w, h) {
  c.beginPath(); c.moveTo(0, h); c.bezierCurveTo(w * 0.2, h * 0.1, w * 0.42, -h * 0.1, w * 0.58, h * 0.18); c.bezierCurveTo(w * 0.78, h * 0.5, w * 0.9, h * 0.9, w, h); c.fillStyle = 'rgba(240,232,200,.6)'; c.fill(); pen(c, 1); c.stroke();
  pen(c, 0.7); for (let i = 0; i < 4; i++) { const x = w * (0.58 + i * 0.09), y = h * (0.34 + i * 0.15); P(c, [[x, y], [x - 1.4, y + h * 0.24]]); c.stroke(); }
}
function fir(c, x, y, w, h, col) {
  P(c, [[x, y], [x + w * 0.24, y + h * 0.3], [x + w * 0.14, y + h * 0.32], [x + w * 0.38, y + h * 0.6], [x + w * 0.22, y + h * 0.62], [x + w * 0.5, y + h * 0.9], [x - w * 0.5, y + h * 0.9], [x - w * 0.22, y + h * 0.62], [x - w * 0.38, y + h * 0.6], [x - w * 0.14, y + h * 0.32], [x - w * 0.24, y + h * 0.3]], true);
  c.fillStyle = col; c.fill(); pen(c, 0.6); c.stroke(); pen(c, 1); P(c, [[x, y + h * 0.9], [x, y + h]]); c.stroke();
}
function crown(c, x, y, s, col) {
  c.beginPath(); [[-0.5, 0.1, 0.42], [0, -0.28, 0.5], [0.5, 0.1, 0.42], [0, 0.22, 0.42]].forEach(([a, b, q]) => { c.moveTo(x + a * s + q * s, y + b * s); c.arc(x + a * s, y + b * s, q * s, 0, 7); });
  c.fillStyle = col; c.fill();
  pen(c, 0.8); c.beginPath(); c.arc(x + 0.5 * s, y + 0.1 * s, 0.42 * s, -0.9, 1.6); c.stroke(); c.beginPath(); c.arc(x, y - 0.28 * s, 0.5 * s, -2.9, -0.4); c.stroke(); c.beginPath(); c.arc(x - 0.5 * s, y + 0.1 * s, 0.42 * s, 1.4, 3.9); c.stroke();
  pen(c, 1.2); P(c, [[x, y + 0.6 * s], [x, y + 1.05 * s]]); c.stroke();
}
function frond(c, x, y, s, col) { pen(c, 1.3, col); [-2.9, -2.4, -1.9, -1.2, -0.7, -0.2].forEach((a) => { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * s * 0.7, y + Math.sin(a) * s * 0.9, x + Math.cos(a) * s, y + Math.sin(a) * s * 0.5 + s * 0.28); c.stroke(); }); }
const DRAW = {
  mount: [30, 21, (c, r) => mount(c, r, 30, 21)], peak: [40, 31, (c, r) => { mount(c, r, 25, 20, 1); c.save(); c.translate(11, 3); mount(c, r, 29, 28, 1); c.restore(); }], hill: [22, 10, (c, r) => hill(c, r, 22, 10)],
  spruce: [22, 19, (c, r) => { fir(c, 5, 5, 7, 13, '#5b7a62'); fir(c, 17, 4 + r() * 2, 7, 14, '#557459'); fir(c, 11, 1, 8, 17.5, '#4b6a52'); }],
  conifer: [23, 20, (c, r) => { fir(c, 5.5, 6, 9, 13, '#688a5c'); fir(c, 17, 5 + r() * 2, 9, 14, '#618454'); fir(c, 11, 1, 10, 18, '#567a4d'); }],
  pine: [20, 20, (c) => { [[5, 8, 7], [15, 6, 8], [10, 4, 9]].forEach(([x, y, s]) => { pen(c, 1.1); P(c, [[x, y], [x, 19]]); c.stroke(); c.beginPath(); c.ellipse(x, y, s * 0.55, s * 0.34, 0, 0, 7); c.fillStyle = '#6f8f55'; c.fill(); pen(c, 0.7); c.stroke(); }); }],
  leaf: [25, 19, (c, r) => { crown(c, 6, 9.5, 6, '#8fa35c'); crown(c, 18.5, 9 + r(), 6, '#889c55'); crown(c, 12.3, 7.5, 7.4, '#7d934c'); }],
  oak: [20, 16, (c) => { crown(c, 10, 7.4, 7.6, '#959553'); }],
  jungle: [26, 21, (c) => { crown(c, 6.5, 11, 6.4, '#5e8f55'); crown(c, 19, 10.5, 6.6, '#58884f'); pen(c, 1.2); P(c, [[13, 20], [12.4, 6]]); c.stroke(); frond(c, 12.4, 6, 7.5, '#3f6d43'); }],
  palm: [17, 20, (c) => { pen(c, 1.4); c.beginPath(); c.moveTo(9.5, 19); c.quadraticCurveTo(7.4, 12, 8.6, 6); c.stroke(); frond(c, 8.6, 6, 8, '#5f7f45'); }],
  grass: [19, 10, (c, r) => { pen(c, 1, '#94752f'); [[4, 9, -2.6, 6], [5, 9, 0, 7.5], [6, 9, 2.6, 6.2], [13, 9.4, -2.2, 5], [14, 9.4, 0.4, 6.4], [15, 9.4, 2.6, 4.8]].forEach(([x, y, dx, h]) => { h += r(); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + dx * 0.2, y - h * 0.6, x + dx, y - h); c.stroke(); }); }],
  sage: [18, 10, (c, r) => { pen(c, 0.9, '#7d7a4e'); [[5, 9], [13, 9.3]].forEach(([x, y]) => [-1, -0.6, -0.2, 0.2, 0.6, 1].forEach((a) => { const h = 5 + r() * 2; P(c, [[x, y], [x + a * 3.6, y - h + Math.abs(a) * 1.6]]); c.stroke(); c.beginPath(); c.arc(x + a * 3.6, y - h + Math.abs(a) * 1.6, 0.9, 0, 7); c.fillStyle = '#8f9166'; c.fill(); })); }],
  saguaro: [15, 20, (c) => { pen(c, 3.6, '#5b7a4f'); P(c, [[7.5, 19], [7.5, 3]]); c.stroke(); pen(c, 2.7, '#5b7a4f'); P(c, [[7.5, 12.5], [2.6, 12], [2.4, 7.4]]); c.stroke(); P(c, [[7.5, 14], [12.4, 13], [12.5, 6.6]]); c.stroke(); pen(c, 0.7, '#e3dcb2'); P(c, [[7.5, 18], [7.5, 3.4]]); c.stroke(); pen(c, 0.8); P(c, [[9.6, 18.6], [9.6, 14.6]]); c.stroke(); }],
  cactus: [17, 15, (c) => { [[8.5, 10, 3.4, 4.6, 0], [4.6, 5.6, 2.6, 3.6, -0.5], [11.8, 5, 2.7, 3.7, 0.4]].forEach(([x, y, a, b, q]) => { c.beginPath(); c.ellipse(x, y, a, b, q, 0, 7); c.fillStyle = '#718f55'; c.fill(); pen(c, 0.8); c.stroke(); }); }],
  agave: [18, 11, (c) => { [-2.95, -2.5, -2.05, -1.57, -1.1, -0.65, -0.2].forEach((a) => { const x = 9 + Math.cos(a) * 8, y = 10 + Math.sin(a) * 9; P(c, [[8, 10], [x, y], [10, 10]], true); c.fillStyle = '#7c9270'; c.fill(); pen(c, 0.6); c.stroke(); }); }],
  butte: [32, 17, (c) => { P(c, [[1, 16], [6, 10], [8, 9], [8.6, 3], [17, 2.4], [18, 9], [21, 11], [25, 16]], true); c.fillStyle = '#d28a55'; c.fill(); P(c, [[13.6, 2.6], [17, 2.4], [18, 9], [21, 11], [25, 16], [16, 16], [14, 9]], true); c.fillStyle = '#a2603a'; c.fill(); pen(c, 0.9); P(c, [[1, 16], [6, 10], [8, 9], [8.6, 3], [17, 2.4], [18, 9], [21, 11], [25, 16]]); c.stroke(); pen(c, 0.7); [[10.4, 4, 8.6], [12.4, 4, 9]].forEach(([x, a, b]) => { P(c, [[x, a], [x, b]]); c.stroke(); }); P(c, [[25.4, 16], [27, 12], [27.3, 7], [30, 7], [30.4, 12], [32, 16]], true); c.fillStyle = '#bd7446'; c.fill(); pen(c, 0.8); c.stroke(); }],
  reed: [18, 14, (c) => { [[4, 3], [7, 1.6], [10, 4], [13.4, 2.6]].forEach(([x, y]) => { pen(c, 0.9, '#5d7a4a'); P(c, [[x, 12], [x, y]]); c.stroke(); pen(c, 2.1, '#7a5a34'); P(c, [[x, y + 0.6], [x, y + 3]]); c.stroke(); }); pen(c, 0.9, '#4d8d93'); P(c, [[1, 12.6], [17, 12.6]]); c.stroke(); }],
  tundra: [15, 7, (c, r) => { pen(c, 0.9, '#78805f'); [[-2, 4], [0, 5], [2, 3.8]].forEach(([a, h]) => { P(c, [[5, 6], [5 + a, 6 - h]]); c.stroke(); }); c.fillStyle = '#8b9070'; [[10, 5], [12.6, 6], [11.4, 3.2 + r()]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 0.75, 0, 7); c.fill(); }); }],
  wave: [26, 9, (c) => { pen(c, 1.1, '#8fc0c0'); [[1, 4, 3], [9, 4, 3], [12, 8, 2.4]].forEach(([x, y, s]) => { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s, y - s, x + 2 * s, y); c.quadraticCurveTo(x + 3 * s, y - s * 0.9, x + 4 * s, y); c.stroke(); }); }],
};
const VAR = { mount: 3, peak: 3, hill: 2, spruce: 2, conifer: 2, leaf: 2, grass: 3, tundra: 2 };
export const variants = (k) => VAR[k] || 1;
const R = 3;                                                              // hustota kresby (body na bod)
function canvas(w, h, fn) { const c = document.createElement('canvas'); c.width = Math.ceil(w * R); c.height = Math.ceil(h * R); const x = c.getContext('2d'); x.scale(R, R); fn(x); return x.getImageData(0, 0, c.width, c.height); }
export function addMarks(map) {
  for (const [k, [w, h, fn]] of Object.entries(DRAW)) for (let i = 0; i < variants(k); i++) if (!map.hasImage(k + i)) map.addImage(k + i, canvas(w + 2, h + 2, (c) => { c.translate(1, 1); fn(c, rnd(77 + i * 991)); }), { pixelRatio: R });
}

/* ---------- zvířata a orel (siluety) ---------- */
export function addFauna(map, F) {
  for (const f of F) { if (map.hasImage('f-' + f.id)) continue; const [w, h] = f.box, s = f.w / w, W = f.w + 6, H = h * s + 6;
    map.addImage('f-' + f.id, canvas(W, H, (c) => { c.translate(3, 3); c.scale(s, s); const p = new Path2D(f.d); c.lineJoin = 'round'; c.strokeStyle = f.sea ? 'rgba(190,221,218,.5)' : 'rgba(247,242,220,.85)'; c.lineWidth = 3.4 / s; c.stroke(p); c.fillStyle = f.sea ? '#0d2c34' : '#2b3327'; c.fill(p, 'evenodd'); }), { pixelRatio: R }); }
}
export function addRose(map, eagle) {
  if (!eagle || map.hasImage('rose')) return;
  const S = 132, m = S / 2;
  map.addImage('rose', canvas(S, S, (c) => {
    c.translate(m, m); const A = '#e8d9a6', B = 'rgba(16,45,53,.9)';
    c.strokeStyle = A; c.lineWidth = 0.9; [58, 55.6, 25].forEach((r) => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); });
    for (let i = 0; i < 72; i++) { c.save(); c.rotate(i * Math.PI / 36); P(c, [[0, -55.6], [0, i % 9 ? -53.4 : -51]]); c.stroke(); c.restore(); }
    const ray = (a, len, w) => { c.save(); c.rotate(a); P(c, [[0, -len], [w, -w], [0, 0]], true); c.fillStyle = B; c.fill(); c.stroke(); P(c, [[0, -len], [-w, -w], [0, 0]], true); c.fillStyle = A; c.fill(); c.stroke(); c.restore(); };
    for (let i = 0; i < 4; i++) ray(Math.PI / 4 + i * Math.PI / 2, 40, 8.5); for (let i = 0; i < 4; i++) ray(i * Math.PI / 2, 52, 10.5);
    c.beginPath(); c.arc(0, 0, 25, 0, 7); c.fillStyle = '#143a44'; c.fill(); c.stroke();
    const [w, h] = eagle.box, s = 43 / w; c.save(); c.scale(s, s); c.translate(-w / 2, -h / 2); c.fillStyle = '#fbf8ec'; c.fill(new Path2D(eagle.w)); c.fillStyle = '#f2b632'; c.fill(new Path2D(eagle.d), 'evenodd'); c.restore();
  }), { pixelRatio: R });
}

/* ---------- města a zajímavá místa ---------- */
export const PLCOL = { park: '#2f6338', sacred: '#6d3f86', site: '#8a5216', battle: '#99261f', museum: '#22587f' };
const GLYPH = {
  park: 'M12 2.500l4.400 6h-2.300l4 5.200h-2.500l3.900 4.300h-6.300v3.500h-2.400V18H4.500l3.900-4.300H5.900l4-5.200H7.600z',
  sacred: 'M2.500 19.500l6.300-10 3.600 5.300 2.300-3.200 6.800 7.900zM16.300 3.600a2.900 2.900 0 1 1 0 5.800 2.900 2.900 0 0 1 0-5.800z',
  site: 'M2.500 19.500v-3H5v-3.500h2.500V9.500H10V6h4v3.500h2.500V13H19v3.500h2.500v3z',
  battle: 'M4 4l2.600.4L19 16.800 16.800 19 4.400 6.600zM14.200 19.600l5.400-5.400 1.300 1.300-5.400 5.400zM20 4l-2.600.4L5 16.800 7.200 19 19.600 6.600zM9.800 19.600l-5.400-5.400-1.300 1.300 5.400 5.400z',
  museum: 'M12 3.500l9 4.700v1.600H3V8.200zM5 11.300h2.500v5.500H5zM10.750 11.300h2.500v5.500h-2.500zM16.500 11.300H19v5.500h-2.500zM3 18.300h18v2.200H3z',
};
export const placeIcon = (k) => `<svg class="pi" viewBox="0 0 24 24" aria-hidden="true" style="fill:${PLCOL[k]}"><path d="${GLYPH[k]}"/></svg>`;
export const beast = (f, cls = '') => `<svg class="beast ${cls}" viewBox="0 0 ${f.box[0]} ${f.box[1]}" aria-hidden="true"><path fill-rule="evenodd" d="${f.d}"/></svg>`;
export function addIcons(map) {
  const dot = (id, s, fn) => map.addImage(id, canvas(s, s, (c) => { c.translate(s / 2, s / 2); fn(c); }), { pixelRatio: R }), ring = (c, r, f, w) => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = f; c.fill(); if (w) { c.lineWidth = w; c.strokeStyle = '#3a372b'; c.stroke(); } };
  dot('town0', 6, (c) => { ring(c, 2.6, 'rgba(243,240,222,.9)'); ring(c, 1.6, '#3a372b'); }); dot('town1', 8, (c) => ring(c, 2.5, '#f6f2dd', 1.3)); dot('town2', 11, (c) => { ring(c, 4, '#f6f2dd', 1.4); ring(c, 1.7, '#3a372b'); });
  for (const k of Object.keys(PLCOL)) dot('p-' + k, 25, (c) => { ring(c, 11.4, '#fbf6e2'); c.lineWidth = 1.8; c.strokeStyle = PLCOL[k]; c.beginPath(); c.arc(0, 0, 10.6, 0, 7); c.stroke(); c.scale(0.64, 0.64); c.translate(-12, -12); c.fillStyle = PLCOL[k]; c.fill(new Path2D(GLYPH[k])); });
}
