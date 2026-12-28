/* Které soubory potřebuje která osada: spustí js/camp.js ve čtyřech denních dobách s nástrahou místo načítání a zapíše jména.
   Spustit po každé změně krajin, osad, zvířat nebo zvuků:   python3 -m http.server 8765 &   node scripts/offline/camps.cjs 8765   → scripts/offline/camps.json a first.json (co je potřeba hned po otevření, v pořadí důležitosti), potom build_offline.py */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
  await p.route('**/js/main.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: '' })); await p.goto(`http://localhost:${process.argv[2] || 8765}/?norelief`);
  const [out, first] = await p.evaluate(async () => {
    const { createCamp, compose, TIMES } = await import('nl/camp'), all = await (await fetch('data/scenes.json')).json(), book = await (await fetch('media/camera/fauna.json')).json(), out = {}, first = {};
    for (const id of Object.keys(all.camps)) {
      const got = new Set([id + '.webp', 'fog.webp']);
      for (const time of TIMES) {
        const scene = compose(all, id, time); for (const [n] of scene.wild ?? []) { got.add('f-' + n + '.bin'); if (book[n]?.ground) got.add('t-' + n + '.webp'); } if ((scene.wild ?? []).length) got.add('fauna.json'); scene.wild = [];
        const asked = [], c = document.createElement('canvas'), gl = c.getContext('webgl2'), note = (n) => { asked.push(n); got.add(n); return new Promise(() => {}); };
        createCamp({ canvas: c, gl, scene, small: false, lean: false, still: false, load: { image: note, texture: note, json: note, bytes: note } }).catch((e) => got.add('CHYBA ' + e.message)); await new Promise((r) => setTimeout(r, 30)); gl.getExtension('WEBGL_lose_context').loseContext();
        if (time === 'day') first[id] = asked;
      }
      out[id] = [...got].sort();
    }
    return [out, first];
  });
  for (const [f, o] of [['camps', out], ['first', first]]) fs.writeFileSync(path.join(__dirname, f + '.json'), JSON.stringify(o, null, 0).replace(/\],/g, '],\n')); console.log(Object.keys(out).length, 'osad', JSON.stringify(out).includes('CHYBA') ? 'CHYBA' : 'v pořádku', out.sioux.join(' ')); await b.close();
})();
