// export_worldcopies.test.js: node --test test/export_worldcopies.test.js. A farther copy of a thing comes in by the edge of its square, not by its middle (src/export/worldwrite.js stepped): nobody stands in a square and has its farther copy round them.
const test = require('node:test'), assert = require('node:assert/strict');
const { stepped, ROAD, SIDE, PLANT } = require('../src/export/worldwrite.js');

// a road that bends across every square, laid as many times as it has steps
const quad = (x, z, s) => ({ positions: new Float32Array([x, 0, z, x, 0, z + s, x + s, 0, z]), normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), uvs: new Float32Array(6), indices: new Uint16Array([0, 1, 2]), materialKey: 'k', what: 'tar' });
const tar = []; for (let x = -1900; x < 1900; x += 20) tar.push(quad(x, 700 * Math.sin(x / 500), 18)); const palette = { size: 8, pixels: new Uint8Array(192), at: { k: [0.5, 0.5] } }, laid = (steps) => stepped('S', steps.map((s) => ({ ...s, pieces: tar })), { palette, bothSides: (p) => p });
const boxOf = (m) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; m.positions.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); }); return { lo, hi, mid: lo.map((v, k) => (v + hi[k]) / 2) }; };
// for an eye at a place of the road: the nearest it has to a point of any farther copy that is drawn
const nearest = (made, eye) => { let d = Infinity; for (const { m, mid } of made) { const far = Math.hypot(...mid.map((v, k) => v - eye[k])); if (!m.lodIn || far < m.lodIn || far >= m.lodOut) continue; const P = m.positions; for (let i = 0; i < P.length; i += 3) d = Math.min(d, Math.hypot(P[i] - eye[0], P[i + 1] - eye[1], P[i + 2] - eye[2])); } return d; };
const kinds = { 'a road': ROAD, 'a plant': PLANT, 'what stands beside a road': SIDE.steps(200, 2000) };

for (const [what, steps] of Object.entries(kinds)) test(`${what}: no farther copy is drawn nearer than its distance`, () => { const made = laid(steps).map((m) => ({ m, mid: boxOf(m).mid })); assert.ok(made.some(({ m }) => m.lodIn));
  for (let x = -1500; x < 1500; x += 31) { const d = nearest(made, [x, 1.1, 700 * Math.sin(x / 500)]); assert.ok(d > steps[1].from - 1, `at ${x} one stands ${d.toFixed(0)} m off, and it comes in at ${steps[1].from}`); } });
test('a road\'s copy is gone before the land under it may lie higher than it', () => { const made = laid(ROAD), last = [800, 2200]; for (const m of made) { const step = Number(/^S_(\d)/.exec(m.name)[1]); if (step === 2) continue; const { lo, hi } = boxOf(m), half = Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2; assert.ok(m.lodOut + half <= last[step], `${m.name} to ${m.lodOut} and ${half.toFixed(0)} more`); } });
test('a place in one piece still changes at the distance it says', () => { const made = laid([{ from: 0, to: 700 }, { from: 700, to: 20000 }]); assert.deepEqual([...new Set(made.map((m) => `${m.lodIn} ${m.lodOut}`))].sort(), ['0 700', '700 20000']); });
