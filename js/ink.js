/* Značky na mapě: zvířata, města, zajímavá místa a směrovka s orlem.
   Vše se kreslí v kódu při spuštění; siluety zvířat a orla jsou volná díla z PhyloPic (data/fauna.json). */
const R = 3;                                                              // hustota kresby (body na bod)
function canvas(w, h, fn) { const c = document.createElement('canvas'); c.width = Math.ceil(w * R); c.height = Math.ceil(h * R); const x = c.getContext('2d'); x.scale(R, R); fn(x); return x.getImageData(0, 0, c.width, c.height); }

/* ---------- zvířata a orel (siluety) ---------- */
export function addFauna(map, F) {
  for (const f of F) { if (map.hasImage('f-' + f.id)) continue; const [w, h] = f.box, s = f.w / w, W = f.w + 6, H = h * s + 6;
    map.addImage('f-' + f.id, canvas(W, H, (c) => { c.translate(3, 3); c.scale(s, s); c.fillStyle = f.sea ? '#e3eceb' : '#2f3a35'; c.fill(new Path2D(f.d), 'evenodd'); }), { pixelRatio: R }); }
}
/* směrovka: tenký kruh se stupni, čtyři úzké hroty a orel uprostřed */
export function addRose(map, eagle) {
  if (!eagle || map.hasImage('rose')) return;
  const S = 132, m = S / 2, A = '#d5e0dd';
  map.addImage('rose', canvas(S, S, (c) => {
    c.translate(m, m); c.strokeStyle = c.fillStyle = A;
    const line = (w, a, b) => { c.lineWidth = w; c.beginPath(); c.moveTo(0, -a); c.lineTo(0, -b); c.stroke(); }, spin = (n, fn) => { for (let i = 0; i < n; i++) { c.save(); c.rotate(i * 2 * Math.PI / n); fn(i); c.restore(); } };
    c.lineWidth = 0.8; c.beginPath(); c.arc(0, 0, 50, 0, 7); c.stroke();
    spin(72, (i) => line(0.7, 50, i % 6 ? 48 : 45)); spin(4, (i) => { c.beginPath(); c.moveTo(0, i ? -56 : -63); c.lineTo(2.6, -45); c.lineTo(-2.6, -45); c.closePath(); c.fill(); });
    const [w, h] = eagle.box, s = 50 / w; c.scale(s, s); c.translate(-w / 2, -h / 2); c.fill(new Path2D(eagle.w)); c.fill(new Path2D(eagle.d), 'evenodd');
  }), { pixelRatio: R });
}

/* ---------- města a zajímavá místa ---------- */
export const PLCOL = { park: '#41644a', sacred: '#66517a', site: '#7a5a34', battle: '#84413a', museum: '#3c5c76' };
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
  // tábořiště: oheň na tmavém smrku, stejný pro všechny národy
  dot('camp', 28, (c) => { ring(c, 13.4, 'rgba(246,244,234,.95)'); ring(c, 12.2, '#163e35'); c.lineCap = 'round'; c.lineWidth = 2.1; c.strokeStyle = '#e9dcb4'; c.beginPath(); c.moveTo(-6.2, 7.2); c.lineTo(6.2, 4.6); c.moveTo(6.2, 7.2); c.lineTo(-6.2, 4.6); c.stroke();
    c.fillStyle = '#f2b632'; c.fill(new Path2D('M.4-9.2C1.4-6.2 5-4.4 5-.4 5 2.2 3 3.8 0 3.8S-5 2.2-5-.4C-5-2.6-3.6-3.8-2.8-5.4-2.4-4.4-2-3.8-1.4-3.4-1.6-5.6-1-7.8.4-9.2Z')); c.fillStyle = '#163e35'; c.fill(new Path2D('M.1-2.6C.9-1.4 2-.8 2 .8 2 2.2 1.1 3 0 3S-2 2.2-2 .8C-2-.4-1-1.2.1-2.6Z')); });
  for (const k of Object.keys(PLCOL)) dot('p-' + k, 20, (c) => { ring(c, 9.4, 'rgba(246,244,234,.92)'); ring(c, 8.5, PLCOL[k]); c.scale(0.5, 0.5); c.translate(-12, -12); c.fillStyle = '#f6f4ea'; c.fill(new Path2D(GLYPH[k])); });
}
