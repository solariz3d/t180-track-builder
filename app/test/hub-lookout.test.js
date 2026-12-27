// app/test/hub-lookout.test.js: the car park at the mountain road's top keeps its wall for who looks up at it from below, where its level ground cannot be seen (areas/lookout/index.js).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { openSolids } = require('./world-solids.test.js');
test('from afar the lookout has its wall, not its ground alone', async () => {
  const W = await openSolids(), { far } = (await W.area('lookout')).built, v = new W.THREE.Vector3(); let long = 0;
  // upright faces, by the length they have along the ground
  far.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, at = (i) => v.fromBufferAttribute(p, ix ? ix.getX(i) : i).clone();
    for (let i = 0; i + 2 < n; i += 3) { const [a, b, c] = [at(i), at(i + 1), at(i + 2)], q = b.clone().sub(a).cross(c.clone().sub(a)); if (Math.abs(q.y) < 0.3 * q.length()) long += Math.max(Math.hypot(b.x - a.x, b.z - a.z), Math.hypot(c.x - b.x, c.z - b.z), Math.hypot(a.x - c.x, a.z - c.z)) / 2; } });
  assert.ok(long > 60, `${long.toFixed(0)} m of upright faces from afar: the wall alone is longer`);
});
