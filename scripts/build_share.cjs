/* Náhled při sdílení odkazu: media/share.jpg, 1200 × 630. Stejná fotka a nápis za skálou jako v úvodu.
   Spusť po změně názvu nebo úvodní fotky:  python3 -m http.server 8765  a potom  node scripts/build_share.cjs [adresa]   (Playwright) */
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.goto((process.argv[2] || 'http://localhost:8765') + '/index.html?norelief'); await p.evaluate(() => { localStorage.setItem('nl2:lang', '"en"'); localStorage.setItem('nl2:intro', 'true'); }); await p.reload();
  await p.waitForSelector('#intro-go:not([disabled])'); await p.addStyleTag({ content: '#intro-go{display:none!important}#intro-title{animation:none!important}.intro-cta{padding-bottom:54px}#intro-subtitle{font-size:32px}' }); await p.evaluate(() => document.fonts.ready); await p.waitForFunction(() => [...document.querySelectorAll('#intro img')].every(img => img.naturalWidth > 0));
  await p.screenshot({ path: path.join(__dirname, '..', 'media', 'share.jpg'), type: 'jpeg', quality: 88 }); await b.close();
})();
