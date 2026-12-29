/* Obrázky na karty letu a výprav přímo z letu orla (js/fly.js): media/fly/<id>.webp (1200×750) a media/fly/s/<id>.webp (640×400).
   Potřebuje spuštěný server (python3 -m http.server 8765) a Playwright. Spuštění: node scripts/fly_shots.cjs let skala …  (bez jmen vyrobí všechny; jeden trvá asi minutu) */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), OUT = path.join(__dirname, '..', 'media', 'fly');
/* délka, šířka, výška nad zemí v metrech, směr ve stupních, orel */
const VIEW = {
  let: [-110.98, 43.62, 1050, 32, true], skala: [-112.17, 36.06, 1000, 62], bizon: [-113.38, 49.03, 900, 238], josef: [-116.70, 45.28, 1000, 8], losos: [-121.52, 45.78, 1100, 196],
  mohyly: [-91.50, 31.42, 1300, 25], jezera: [-76.86, 42.36, 1700, 352], mexiko: [-98.42, 19.12, 1500, 262], ostrovy: [-135.18, 58.72, 1300, 338],
};
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(VIEW);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const id of ids) {
    const [lng, lat, agl, h, eagle] = VIEW[id], p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }); p.setDefaultTimeout(110000);
    await p.addInitScript(() => { globalThis.nlCheck = true; }); await p.goto(`http://localhost:8765/?norelief#fly/${lng},${lat}`); await p.waitForFunction(() => window.nlFly?.land);
    const [big, low] = await p.evaluate(async ({ lng, lat, agl, h, eagle }) => {
      const F = nlFly, P = F.P; F.stop(); F.bare = !eagle; const set = () => { P.u = (lng + 180) / 360; P.v = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2; P.h = h * Math.PI / 180; P.bank = P.climb = 0; P.z = Math.max(0, F.land.ground(P.u, P.v)) + agl; };
      for (let q = 0, t = performance.now(); q < 4 && performance.now() - t < 80000;) { set(); F.step(.12, 1); const s = F.land.stats; q = s.busy + s.ripe + s.want ? 0 : q + 1; await new Promise((r) => setTimeout(r, 20)); }
      for (let i = 0; i < 30; i++) { set(); F.step(.12, i < 28); } set(); F.step(.016); const c = document.querySelector('.soar canvas'), i = new Image(); i.src = c.toDataURL('image/png'); await i.decode();
      return [[1200, 750, .86], [640, 400, .84]].map(([w, k, q]) => { const o = document.createElement('canvas'); o.width = w; o.height = k; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, w, k); return o.toDataURL('image/webp', q).split(',')[1]; });
    }, { lng, lat, agl, h, eagle });
    fs.mkdirSync(path.join(OUT, 's'), { recursive: true }); fs.writeFileSync(path.join(OUT, id + '.webp'), Buffer.from(big, 'base64')); fs.writeFileSync(path.join(OUT, 's', id + '.webp'), Buffer.from(low, 'base64')); console.log(id, Math.round(big.length * .75 / 1024) + ' kB'); await p.close();
  }
  await b.close();
})();
