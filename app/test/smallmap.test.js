// smallmap.test.js: node --test app/test/smallmap.test.js
// THE BUILDER'S SMALL MAP: what src/export/smallmap.js writes comes back out of app/preview/smallfile.js where it was, and the file the app is shipped with is whole.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const SM = require('../../src/export/smallmap.js'), FOLDER = path.join(__dirname, '../preview/world'), opened = import('../preview/smallfile.js');
const exact = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const box = (x, y, z, s, colour = [0.5, 0.4, 0.3]) => ({ positions: Float32Array.from([0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [x + (i & 1) * s, y + (i >> 1 & 1) * s, z + (i >> 2) * s])), indices: Uint32Array.from([0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]), colour, what: 'box' });

test('every corner comes back within half a step, in its order, also far from the middle and under the ground', async () => {
  const { openSmall, placeOf } = await opened, level = SM.joined([box(-7001.37, -33.3, 6900.21, 3), box(120.5, 1.25, -477.7, 6), box(479, 0, 479, 2)]), pack = SM.openPack(); pack.add('BOXES', [level]); const s = openSmall(exact(pack.bytes())), back = [];
  for (const c of s.chunks) for (let i = 0; i < c.count; i += 3) back.push([0, 1, 2].flatMap((k) => placeOf(s, c, i + k))); const want = []; for (let i = 0; i < level.indices.length; i += 3) want.push([0, 1, 2].flatMap((k) => [0, 1, 2].map((a) => level.positions[3 * level.indices[i + k] + a])));
  assert.equal(back.length, 36); for (const w of want) assert.ok(back.some((b) => b.every((v, k) => Math.abs(v - w[k]) <= 1 / 256 + 1e-6)), `no triangle at ${w}`);
});

test('a small thing is left out, and a wall of small things stays', () => {
  const wall = Array.from({ length: 6 }, (_, i) => box(10, i * 0.45, 10, 0.4)), kept = SM.loosened([['1WALL', [box(50, 0, 50, 0.5), ...wall, box(90, 0, 90, 4)]]]).flatMap(([, l]) => l).map((p) => p.positions[0]);
  assert.deepEqual([...new Set(kept)], [10, 90]);
});

test('the land lies lower only where a road lies on it, and by so much', async () => {
  const { openSmall, heightsOf } = await opened, pack = SM.openPack(), s = openSmall(exact(pack.bytes({ lower: [0, 7, 12, 0, 300, 3], holes: [] }))), tile = { x0: 0, z0: 0, step: 5, size: 640, lo: 10, hi: 10, h: new Float32Array(129 * 129).fill(10) }, { heights } = heightsOf({ tiles: [tile] }, s);
  assert.deepEqual([6, 7, 8, 300].map((i) => heights[i]), [5000, 4988, 5000, 4997]);
});

test('the shipped map is whole: every part under 10 MB, and every corner of every triangle one of its own points', async () => {
  const { files, bytes } = JSON.parse(fs.readFileSync(path.join(FOLDER, 'small.json'), 'utf8')), parts = files.map((f) => fs.readFileSync(path.join(FOLDER, f))); for (const p of parts) assert.ok(p.length < 10e6);
  const raw = zlib.gunzipSync(Buffer.concat(parts)); assert.equal(raw.length, bytes); const { openSmall } = await opened, s = openSmall(exact(raw)); assert.ok(s.lines.length > 0 && s.lower.tile.length > 0 && s.holes.length > 0);
  for (const c of s.chunks) { let most = 0; for (let i = c.from; i < c.from + c.count; i++) if (s.index[i] > most) most = s.index[i]; assert.equal(most, c.points - 1); }
});
