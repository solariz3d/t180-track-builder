// hub-town-homes.test.js: node --test app/test/hub-town-homes.test.js. THE TOWN'S HOUSES (app/home/world/areas/town_streets/row.js, house.js, cloth.js) without a page: what cannot be seen by looking, that they stay as
// light as the whole town needs them to be, whole, on their own lots, and on their own panels of the sheet.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const W = '../home/world/', R = require(W + 'areas/town_streets/row.js'), H = require(W + 'areas/town_streets/house.js'), L = require(W + 'areas/town_streets/lots.js'), { Cloth } = require(W + 'areas/town_streets/cloth.js'), { PANELS, SIDE } = require(W + 'areas/town_streets/panels.js');

const NEAR = 5200, SMALL = 1700, FAR = 170;   // triangles a house: with yard and green, what is seen from any distance near by; what is drawn of it within 46 m more; from the ring
const open = (async () => { const { readShapes } = await import('../home/world/kit/index.js'), b = fs.readFileSync(path.join(__dirname, '../home/world/assets/town_homes/homes.glb')); return R.bodiesOf(await readShapes(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))); })();
const blocks = open.then(async (bodies) => { const all = []; for (let i = 0; i < R.BLOCKS.length; i++) all.push(await R.blockOf(i, bodies)); return all; });

test('every lot past the shops has its house', () => { assert.equal(L.HOUSED.size, L.LOTS.length - L.SHOPS); assert.deepEqual(R.BLOCKS.flat().sort((a, b) => a - b), [...L.HOUSED].sort((a, b) => a - b)); });

test('a house with its yard and its green keeps to its share of the town, close by', async () => { const all = await blocks, n = L.HOUSED.size, each = all.reduce((s, b) => s + b.tris.body + b.tris.leaf, 0) / n, small = all.reduce((s, b) => s + b.tris.fine, 0) / n; assert.ok(each < NEAR, `${each.toFixed(0)} triangles a house`); assert.ok(small < SMALL, `${small.toFixed(0)} small ones`); });

test('from afar a house keeps to its share', () => {
  let n = 0; const w = { at(x, y, z, turn, fn) { fn(); return this; }, box() { n += 12; return this; }, put(s, g) { const q = typeof g === 'function' ? g() : g; n += (q.index ? q.index.count : q.attributes.position.count) / 3; return this; } }; R.homesFar(w); assert.ok(n / L.HOUSED.size < FAR, `${(n / L.HOUSED.size).toFixed(0)} triangles a house`);
});

test('every point of the rows is a number', async () => { for (const { body, cloth, leaf, fine } of await blocks) for (const g of [body, cloth, leaf, ...fine.map((q) => q.shape)]) for (const [name, a] of Object.entries(g.attributes)) assert.ok(a.array.every(Number.isFinite), name); });

test('no face runs from one panel of the sheet into another', async () => {
  const at = (u, v) => Object.entries(PANELS).find(([, [x, y, w, h]]) => u * SIDE > x && u * SIDE < x + w && (1 - v) * SIDE > y && (1 - v) * SIDE < y + h)?.[0];
  for (const { cloth, fine } of await blocks) for (const g of [cloth, ...fine.map((q) => q.shape)]) { const U = g.attributes.uv.array, I = g.index.array; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => at(U[2 * I[t + k]], U[2 * I[t + k] + 1])); assert.ok(a && a === b && b === c, `${a}, ${b}, ${c}`); } }
});

test('a house stays on its own lot, its yard walls too', async () => {
  const bodies = await open; for (const n of L.HOUSED) { const { s } = L.LOTS[n - 1], half = (s[1] - s[0]) / 2, m = new Cloth(() => 0), o = { ...R.HOMES[n], half: half - 0.2 }; H.lot(m, null, bodies, o); H.fine(m, bodies, o); let wide = 0, front = -Infinity, back = Infinity; for (const p of [m.p, m.c.p]) for (let i = 0; i < p.length; i += 3) { wide = Math.max(wide, Math.abs(p[i])); front = Math.max(front, p[i + 2]); back = Math.min(back, p[i + 2]); }
    assert.ok(wide <= half, `lot ${n} reaches ${wide.toFixed(2)} m from its middle`); assert.ok(front < 1.6 && back > -40, `lot ${n} from ${back.toFixed(1)} to ${front.toFixed(1)}`); }
});

test('a mirrored house still shows its outside', async () => {
  const bodies = await open, wear = R.HOMES[17].wear, sum = (flip) => { const m = new Cloth(() => 0); m.stand(bodies.stone.base, { flip, wear }); const { p, n, ix } = m.c; let wrong = 0; for (let t = 0; t < ix.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => p.slice(3 * ix[t + k], 3 * ix[t + k] + 3)), e = b.map((v, i) => v - a[i]), f = c.map((v, i) => v - a[i]), q = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (q.reduce((s, v, i) => s + v * n[3 * ix[t] + i], 0) < -1e-9) wrong++; } return wrong; };
  assert.equal(sum(1), 0); assert.equal(sum(-1), 0);
});

test('no two houses beside or behind each other have the same shape or paint', () => {
  for (const n of L.HOUSED) for (const m of [n - 1, n - 14]) { if (!L.HOUSED.has(m) || (m === n - 1 && (n - 17) % 14 === 0)) continue; const [a, b] = [R.HOMES[n], R.HOMES[m]]; assert.notEqual(a.shape, b.shape, `lots ${m} and ${n}`); assert.notEqual(a.paints[0], b.paints[0], `lots ${m} and ${n}`); }
});

test('about a third of the windows are lit', () => { let on = 0, all = 0; for (const h of Object.values(R.HOMES)) for (let k = 1; k < 12; k++) { all++; on += (h.lit >> k) & 1; } assert.ok(on / all > 0.27 && on / all < 0.4, (on / all).toFixed(2)); });
