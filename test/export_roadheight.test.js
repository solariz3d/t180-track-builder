// export_roadheight.test.js: node --test test/export_roadheight.test.js. A road of the world is seen where a wheel stands on it (src/export/worldwrite.js ROAD, drivenPieces), and the land keeps clear of it (worldland.js SUNK).
const test = require('node:test'), assert = require('node:assert/strict');
const { ROAD, drivenPieces, paintDown } = require('../src/export/worldwrite.js'), { joined, clearOfTar } = require('../src/export/worldjoins.js'), { roadPieces, DRIVEN } = require('../src/export/worldroads.js'), { SUNK, underRoads, tileMeshes, sheetsOf } = require('../src/export/worldland.js');
const BAR = 0.01 + 1e-6;   // m

// a straight road from a to b, w metres wide with 2.2 m of sand on either side
const road = (name, [ax, az], [bx, bz], { w = 8, order = 0, give = () => 6, y = (x) => 0.02 * x, dress = 0 } = {}) => {
  const L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L, n = Math.round(L / 3), h = w / 2, across = [-h - 2.2, -h * 0.6, 0, h * 0.6, h + 2.2], P = [], N = [], R = [], K = [], D = [], I = [], m = across.length;
  for (let i = 0; i <= n; i++) for (const v of across) { const s = L * i / n, x = ax + tx * s + tz * v, z = az + tz * s - tx * v; P.push(x, y(x, z), z); N.push(0, 1, 0); R.push(v, s, h, 1000); K.push(0.9, 0, give(x, z), 1); D.push(dress, 0, 0, 0); }
  for (let i = 0; i < n; i++) for (let q = 0; q + 1 < m; q++) { const o = m * i + q; I.push(o, o + 1, o + m, o + 1, o + m + 1, o + m); }
  const f = (a, k) => [Float32Array.from(a), k]; return { name, order, data: { road: name, row: 0, across: m }, attributes: { position: f(P, 3), normal: f(N, 3), aRoad: f(R, 4), aRank: f(K, 4), aDress: f(D, 4) }, index: Uint32Array.from(I) }; };
const net = (earth, paved) => joined([{ beds: new Map(), lengths: earth }, { beds: new Map(), lengths: paved }]);
const crossing = () => net([road('track', [10, -40], [10, 40], { w: 5 })], [road('main', [-40, 0], [40, 0]), road('side', [-10, 40], [-10, 2], { w: 6, order: 0.1, give: (x, z) => z - 4 })]);
// the heights of all that lies at a place, the highest first
const heights = (pieces, x, z) => pieces.flatMap(({ positions: P, indices: I }) => { const out = []; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((q) => P[3 * I[t + k] + q])), d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (!d) continue; const s = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d, u = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d; if (s >= 0 && u >= 0 && s + u <= 1) out.push(a[1] + s * (b[1] - a[1]) + u * (c[1] - a[1])); } return out; }).sort((p, q) => q - p);
const drawn = (J) => J.flatMap((kept, i) => roadPieces(kept, { paved: i === 1, lift: ROAD[0].lift, dressed: true }));

test('a road is seen no more than a centimetre from where a wheel stands on it, where roads meet too', () => {
  const J = crossing(), seen = drawn(J), hit = drivenPieces(J); let asked = 0; for (let x = -38.03; x < 38; x += 0.71) for (let z = -38.07; z < 38; z += 0.73) { const [y] = heights(seen, x, z); if (y === undefined) continue; const [h] = heights(hit, x, z); asked++; assert.ok(h !== undefined && Math.abs(y - h) <= BAR, `at ${x.toFixed(1)}, ${z.toFixed(1)} the road is seen at ${y}, a wheel stands at ${h}`); } assert.ok(asked > 900, `${asked} places`); });
test('the strip beside a road goes down to the land there, and meets the tar at the tar\'s own height', () => {
  const J = net([], [road('main', [-40, 0], [40, 0], { y: () => 0 })]), hit = drivenPieces(J), at = (z) => heights(hit, 1.3, z)[0]; assert.ok(Math.abs(at(3.99)) < 1e-6); assert.ok(at(4.02) > -0.002, `${at(4.02)}`); assert.ok(Math.abs(at(6.19) + SUNK) < 0.002, `${at(6.19)}`); });
test('where the strip of one road reaches another\'s tar it stays at that tar\'s height', () => {
  const J = crossing(), tar = J.flatMap((kept, i) => roadPieces(kept, { paved: i === 1 })), hit = drivenPieces(J); for (const x of [-14.6, -5.4]) { const [a] = heights(tar, x, 3.99), [b] = heights(hit, x, 4.01); assert.ok(Math.abs(a - b) < 0.004, `by the side road's mouth, ${x}: the tar ends at ${a}, the sand begins at ${b}`); } });

// level land, fine only where the road is: a tile that holds the spot is four of half its step, down to 1.25 m
async function plain() { const L = await import('../app/home/world/outside/land.js'), V = L.TILE_N + 1, tiles = [], add = (x0, z0, step) => { const size = step * L.TILE_N; if (step > 1.25 && x0 <= 80 && 80 < x0 + size && z0 <= 80 && 80 < z0 + size) { for (const i of [0, 1]) for (const j of [0, 1]) add(x0 + i * size / 2, z0 + j * size / 2, step / 2); return; } tiles.push({ x0, z0, step, heights: new Float32Array(V * V).fill(3), cover: null }); }, wide = 20 * L.TILE_N;
  for (let x = -L.HALF; x < L.HALF; x += wide) for (let z = -L.HALF; z < L.HALF; z += wide) add(x, z, 20); return Object.assign(L.parseLand(L.packLand(tiles, new Uint8Array(L.SKY_N * L.SKY_N))), { indexFor: L.indexFor, TILE_N: L.TILE_N }); }
test('the land goes down under a road, seen and hit alike, and is as it was farther off', async () => {
  const land = await plain(), t = land.tiles.find((q) => q.step === 1.25 && q.x0 === 0 && q.z0 === 0), S = sheetsOf(land), z = 80; underRoads(land, [{ w: 8, p: [[-20, z], [400, z]] }]); const m = tileMeshes(land, t, S), as = (l) => l.map((q) => ({ positions: q.positions, indices: q.indices }));
  for (const [what, l] of [['seen', as(m.steps[0])], ['hit', as([m.hit])]]) { for (const x of [3.1, 71.3, 150.2]) for (const off of [0, 3.9, -5.7]) assert.ok(Math.abs(heights(l, x, z + off)[0] - 3 + SUNK) < 0.012, `${what} at ${x}, ${off}: ${heights(l, x, z + off)[0]}`); assert.ok(Math.abs(heights(l, 71.3, z + 40)[0] - 3) < 0.005, what); }
  underRoads(land, []); assert.ok(Math.abs(heights(as(tileMeshes(land, t, S).steps[0]), 71.3, z)[0] - 3) < 0.005, 'no road, no hollow'); });
test('between the tar and the land there is as much room as there was: 5 cm near by', () => assert.ok(ROAD[0].lift + SUNK >= 0.05 - 1e-9 && ROAD[0].lift <= BAR));

const sheet = (y, more) => ({ positions: Float32Array.from([-12, y, -12, 12, y, -12, 12, y, 12, -12, y, 12]), normals: Float32Array.from([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), uvs: new Float32Array(8), indices: Uint32Array.from([0, 2, 1, 0, 3, 2]), materialKey: 'worn+clear', what: 'worn', sheet: true, ...more });
test('a sheet laid over a road ends at its edge, at a road of earth too; a pavement that stands on it does not', () => {
  for (const J of [net([], [road('main', [-40, 0], [40, 0], { y: () => 0 })]), net([road('track', [-40, 0], [40, 0], { y: () => 0 })], [])]) { const out = clearOfTar([sheet(0.18)], J, { over: () => 0.04, lift: 0.01 }); assert.equal(heights(out, 1.3, 0.7).length, 0); assert.equal(heights(out, 1.3, 7.7).length, 1); const kerb = sheet(0.18, { sheet: false }); assert.equal(clearOfTar([kerb], J, { lift: 0.01 })[0], kerb); } });
test('paint on a road goes down with its tar, and what stands beside the road stays', () => {
  const J = net([], [road('main', [-40, 0], [40, 0], { y: () => 0 })]), line = (y, z) => ({ ...sheet(y, { sheet: false, materialKey: 'white' }), positions: Float32Array.from([-9, y, z, 9, y, z, 9, y, z + 0.2, -9, y, z + 0.2]) }), w = { joined: J }, out = paintDown([line(0.075, 0), line(0.075, 9)], w); assert.ok(Math.abs(out[0].positions[1] - 0.075 + SUNK) < 1e-6); assert.ok(Math.abs(out[1].positions[1] - 0.075) < 1e-6); });
test('the drive wears a picture of its own, and no other road does', () => { const kinds = (name) => drawn(net([], [road(name, [-40, 0], [40, 0], { w: 14, dress: 1 })])).map((p) => p.what); assert.deepEqual(kinds('the drive'), ['drive']); assert.deepEqual(kinds('main'), ['tar']);
  const [p] = drawn(net([], [road('the drive', [-40, 0], [40, 0], { w: 14, dress: 1 })])), columns = new Set(Array.from({ length: p.uvs.length / 2 }, (_, i) => DRIVEN[Math.floor(p.uvs[2 * i] * DRIVEN.length)])); assert.deepEqual([...columns], ['broad dashed']); });
