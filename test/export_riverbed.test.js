'use strict';
// the river in the hub's world as the game gets it: src/export/look/riverbed.js, and how its settings reach the patch (worldlook.js)
const test = require('node:test'), assert = require('node:assert/strict'), RIVER = require('../src/export/look/riverbed.js'), { openLook } = require('../src/export/look/index.js'), { decodeDds } = require('../src/lookmatch/dds.js'), { openDress } = require('../src/export/worldlook.js');
// three rows of fifteen points, as riverwater.js drawRiver lays them: 20 m of water, 1.6 m deep in the middle, 3.6 m of damp bank on each side
const ACROSS = [-13.6, -11.98, -10.72, -10, -9.4, -7.8, -5, 0, 5, 7.8, 9.4, 10, 10.72, 11.98, 13.6];
function mesh(name = 'desert-river-0') {
  const n = 3, nc = 15, at = (A, k) => ({ count: A.length / k, getX: (i) => A[k * i], getY: (i) => A[k * i + 1], getZ: (i) => A[k * i + 2] }), pos = [], water = [], ix = [];
  for (let i = 0; i < n; i++) for (const v of ACROSS) { pos.push(-v, 0, 5 * i); water.push(v, 4 * i, 1.6 * (1 - (v / 10) ** 2), 1); }
  for (let i = 0; i + 1 < n; i++) for (let q = 0; q + 1 < nc; q++) { const o = i * nc + q; ix.push(o, o + 1, o + nc, o + 1, o + nc + 1, o + nc); }
  return { name, matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 100, 7, 0, 1] }, geometry: { index: { getX: (i) => ix[i], count: ix.length }, attributes: { position: at(pos, 3), aWater: at(water, 4) } } };
}
const span = (p) => { const x = [...p.positions].filter((_, i) => i % 3 === 0); return [Math.min(...x), Math.max(...x)]; };
const alphaAt = (u) => { const { width: W, rgba } = decodeDds(RIVER.PICTURE.water().data, 4096); return rgba[4 * Math.min(W - 1, Math.floor(u * W)) + 3] / 255; };

test('the water ends at the water\'s edge, and does not climb the banks', () => { const { water } = RIVER.laid(mesh()); assert.deepEqual(span(water), [90, 110]); assert.equal(water.positions[1], 7); });
test('the banks are wet from the water\'s edge out, on both sides', () => {
  const { damp } = RIVER.laid(mesh()), [a, b] = span(damp); assert.ok(Math.abs(a - 86.4) < 1e-4 && Math.abs(b - 113.6) < 1e-4);
  for (let i = 0; i < damp.positions.length / 3; i++) { const off = Math.abs(damp.positions[3 * i] - 100) - 10; assert.ok(off >= -1e-4); assert.ok(Math.abs(damp.uvs[2 * i] - Math.min(0.996, Math.max(0.004, off / 3.6))) < 0.01); }
});
test('deep water hides its bed and shallow water shows it', () => {
  const { water } = RIVER.laid(mesh()), u = (x) => { for (let i = 0; i < water.positions.length / 3; i++) if (Math.abs(water.positions[3 * i] - x) < 1e-4) return water.uvs[2 * i]; throw new Error(`no point at ${x}`); };
  assert.ok(alphaAt(u(100)) > 0.94); assert.ok(alphaAt(u(110)) < 0.6);
});
test('water and banks face up, or the game would not draw them', () => {
  for (const p of Object.values(RIVER.laid(mesh()))) for (let t = 0; t < p.indices.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((j) => p.positions[3 * p.indices[t + k] + j])), up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); assert.ok(up > 0); }
});
test('a mesh that carries no depth is refused aloud', () => { const m = mesh(); delete m.geometry.attributes.aWater; assert.throws(() => RIVER.laid(m), /has no aWater/); });
test('the river is found in the group it stands in, and the lake is none', () => { const m = mesh(); assert.deepEqual(RIVER.meshesOf({ name: 'desert-river', children: [m] }), [m]); assert.deepEqual(RIVER.meshesOf({ name: 'desert-lake', children: [] }), []); assert.deepEqual(RIVER.meshesOf({}), []); });
test('without the patch the river is see-through water on a shader of the plain game', () => { const k = openLook(); RIVER.wear(k, { materialKey: 'river_water' }); const m = k.materials().find((q) => q.name === 'river_water'); assert.equal(m.alphaBlend, 1); assert.equal(m.shader, 'ksPerPixelMultiMap_NMDetail'); });
test('the patch is told of water by the key its templates know, in the settings of a whole world', () => {
  const dress = openDress({ light: { dark: () => 0.5, bounce: () => [1, 1, 1] } }), own = dress.open('rock_and_water');
  const pool = { positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]), normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), uvs: new Float32Array(6), indices: Uint32Array.of(0, 2, 1), materialKey: 'water', is: 'water', what: 'a pool' };
  const meshes = own.wear(pool, () => [0.05, 0.1, 0.1]).map((p, i) => ({ type: 'mesh', name: `M${i}`, ...p, material: p.materialKey })); own.scene(meshes, (name, list, materials, textures) => ({ textures, materials, root: { children: list } }));
  const parts = dress.ini().replace(/\r/g, '').split(/^(?=\[)/m).filter((s) => s.startsWith('[Material_')); assert.equal(parts.length, 1); assert.match(parts[0], /^Materials = look_water_\S+$/m);
});
