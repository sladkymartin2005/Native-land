// node scripts/check_water.mjs (Node 22.7+). Kontrola časování bez grafické karty.
// Pro překlad shaderů a výsledný obraz použij také scripts/check_shaders.cjs.
import assert from 'node:assert/strict';
import { waves, stream } from '../js/water.js';

function check(hz, river) {
  // Každé pole místo pixelů nese čas, ve kterém vzniklo. Sledujeme vazby
  // skutečných textur včetně pořadí při střídání obou pracovních sad.
  const times = new Map(), initial = {};
  let target = initial, sample, shown, spectra = 0, solves = 0, draws = 0;
  const renderer = {
    autoClear: true,
    getRenderTarget: () => target,
    setRenderTarget(to) { target = to; },
    getClearAlpha: () => 1,
    getClearColor() {}, setClearColor() {}, clear() {},
    render(scene) {
      draws++;
      const m = scene.children[0].material, u = m.uniforms;
      if (u.h0) { sample = u.time.value; spectra++; }
      if (u.dt && m.fragmentShader.includes('soft(')) {
        assert.equal(u.dt.value, 1 / 30);
        solves++;
      }
      if (u.f && target.width === 64) {
        const a = times.get(u.a.value), b = times.get(u.b.value);
        shown = a + (b - a) * u.f.value;
      }
      times.set(target.texture, sample);
    },
  };
  const env = { renderer, keep: x => x, lite: true, rich: true, rough: .4, seed: 77, river, sun: true };
  const sea = waves(env);
  const current = river && stream({ ...env, mid: () => 0, slope: () => 0, bank: (x, z) => Math.abs(z) - 3, stones: [[0, 1, .6]] });
  if (current) for (let i = 0; i < 60; i++) current.prime();
  solves = 0;
  renderer.setRenderTarget(initial);
  for (let i = 1; i <= 2 * hz; i++) {
    sea.step(i / hz);
    if (current) current.step(1 / hz);
    assert.ok(Math.abs(shown - i / hz) < 1e-5, 'nespojitá fáze vln při ' + hz + ' Hz');
    assert.equal(renderer.autoClear, true);
    assert.equal(target, initial);
  }
  assert.equal(solves, river ? 60 : 0);
  assert.ok(spectra === 60 || spectra === 61);
  const before = draws, count = spectra;
  sea.step(2);
  if (current) current.step(0);
  assert.equal(draws, before, 'opakovaný snímek při ukládání fotky');
  sea.step(14);
  assert.equal(spectra, count + 1, 'po návratu k vodě se dohánějí zmeškané kroky');
  assert.equal(shown, 14);
}

for (const hz of [30, 60, 90, 120, 144]) {
  check(hz, true);
  check(hz, false);
  console.log(hz + ' Hz – řeka i otevřená hladina v pořádku');
}
