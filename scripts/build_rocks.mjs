// Naskenované kameny Poly Haven „rock_moss_set_01“ (CC0) → tři zjednodušené tvary v media/camera/rocks.bin
// node scripts/build_rocks.mjs <složka zdrojů> <cesta k meshoptimizer>
import fs from 'fs';
const [, , src, lib] = process.argv, { MeshoptSimplifier: M } = await import(lib); await M.ready;
const dir = src + '/rock_moss_set_01/', g = JSON.parse(fs.readFileSync(dir + 'm.gltf')), bin = fs.readFileSync(dir + g.buffers[0].uri);
const read = (i) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType], o = (v.byteOffset || 0) + (a.byteOffset || 0); return new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + a.count * n * T.BYTES_PER_ELEMENT)); };
const parts = [], head = [];
for (const m of [0, 3, 4]) {
  const p = g.meshes[m].primitives[0], pos = read(p.attributes.POSITION), nor = read(p.attributes.NORMAL), uv = read(p.attributes.TEXCOORD_0), idx = new Uint32Array(read(p.indices));
  const [out] = M.simplify(idx, pos, 3, 900 * 3, 0.05), map = new Map(), I = [], V = [];
  for (const i of out) { if (!map.has(i)) { map.set(i, map.size); V.push(i); } I.push(map.get(i)); }
  let lo = [9e9, 9e9, 9e9], hi = lo.map((x) => -x); for (const i of V) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pos[i * 3 + k]); hi[k] = Math.max(hi[k], pos[i * 3 + k]); }
  const s = Math.max(...hi.map((h, k) => h - lo[k])) / 2, c = hi.map((h, k) => (h + lo[k]) / 2), f = new Float32Array(V.length * 8);
  V.forEach((i, j) => { for (let k = 0; k < 3; k++) { f[j * 8 + k] = (pos[i * 3 + k] - c[k]) / s; f[j * 8 + 3 + k] = nor[i * 3 + k]; } f[j * 8 + 6] = uv[i * 2]; f[j * 8 + 7] = uv[i * 2 + 1]; });
  head.push(V.length, I.length); parts.push(Buffer.from(f.buffer), Buffer.from(new Uint32Array(I).buffer)); console.log(V.length, I.length / 3);
}
fs.writeFileSync('media/camera/rocks.bin', Buffer.concat([Buffer.from(new Uint32Array(head).buffer), ...parts]));
