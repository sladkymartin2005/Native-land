/* Obrázek na kartu letu přímo z letu orla (js/fly.js): media/fly/let.webp (1200×750) = oblet osady Šajenů.
   Potřebuje spuštěný server (python3 -m http.server 8765) a Playwright. Spuštění: node scripts/fly_shots.cjs [port] */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), OUT = path.join(__dirname, '..', 'media', 'fly'), port = process.argv[2] || 8765;
/* osada a kolik sekund po začátku obletu */
const VIEW = { let: ['cheyenne', 12] };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [name, [id, at]] of Object.entries(VIEW)) {
    const c = await b.newContext({ viewport: { width: 400, height: 250 }, screen: { width: 1440, height: 900 }, deviceScaleFactor: 1 }), p = await c.newPage(); p.setDefaultTimeout(110000);
    await p.addInitScript(() => { globalThis.nlCheck = true; }); await p.goto(`http://localhost:${port}/?norelief#fly/${id}`); await p.waitForFunction(() => window.nlFly?.land);
    /* napřed se v malém okně doletí na místo a načte všechno do plné ostrosti, teprve potom se kreslí velký obraz */
    const load = (dt = .001) => p.evaluate(async (dt) => { const F = nlFly; for (let q = 0, t = performance.now(); q < 5 && performance.now() - t < 60000;) { F.step(dt, 1); q = F.land.waiting ? 0 : q + 1; await new Promise((r) => setTimeout(r, 15)); } return JSON.stringify(F.land.stats); }, dt);
    await p.evaluate(() => nlFly.stop()); await load(.05); await p.evaluate((n) => { for (let i = 0; i < n * 10; i++) nlFly.step(.1, 1); }, at); console.log(await load());
    await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(400); await load();
    const big = await p.evaluate(async () => { nlFly.step(.016); const c = document.querySelector('.soar canvas'), i = new Image(); i.src = c.toDataURL('image/png'); await i.decode(); const o = document.createElement('canvas'); o.width = 1200; o.height = 750; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 1200, 750); return o.toDataURL('image/webp', .86).split(',')[1]; });
    fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name + '.webp'), Buffer.from(big, 'base64')); console.log(name, Math.round(big.length * .75 / 1024) + ' kB'); await c.close();
  }
  await b.close();
})();
