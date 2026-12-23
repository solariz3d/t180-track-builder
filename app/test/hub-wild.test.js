'use strict';
// The desert's own plants and stones: app/home/world/hub/garden_wild_grow.js (where they stand, what they are cut from) and garden_wild.js.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const W = path.join(__dirname, '..', 'home', 'world');
let G, S, P;
test.before(async () => { globalThis.self = globalThis; G = await import('../home/world/hub/garden_wild_grow.js'); S = await import('../home/world/outside/scatter.js'); P = await import('../home/world/outside/plant.js'); });
const list = () => S.scatter({ seed: 51, keep: 90, field: P.plantAt() }), bare = { creosote: [], joshua: [], boulder: [], rubble: [] };

test('the small things keep off ground that is taken, and clear of the hub', () => {
  const free = (x, z) => Math.abs(z) > 12, l = list(), s = G.sites({ list: l, keep: 90, stands: free });
  // what the scatter placed itself was checked against the land there; what is added here must ask again
  const given = new Set([...l.creosote, ...l.boulder, ...l.joshua].map(([x, z]) => `${x},${z}`)); let added = 0;
  for (const rows of Object.values(s)) for (const r of rows) { if (given.has(`${r.x},${r.z}`)) continue; added++; assert.ok(free(r.x, r.z) && Math.hypot(r.x, r.z) >= 58 + G.CLEAR, `${r.x}, ${r.z}`); }
  assert.ok(added > 5000, `${added} were added`);
});

test('nothing wild stands in or against the building, however many cars it holds', async () => {
  const Z = await import('../home/world/hub/sizes.js'), l = list();
  for (const n of [1, 14, 24, 40]) { const r1 = Z.hubSizes(n).lower.r1, s = G.sites({ list: l, inner: r1 + G.CLEAR }); for (const [k, rows] of Object.entries(s)) for (const r of rows) assert.ok(Math.hypot(r.x, r.z) >= r1 + G.CLEAR, `${n} cars: ${k} at ${Math.hypot(r.x, r.z)}`); }
});

test('the green round the building thins from the wall to the sand', async () => {
  const Z = await import('../home/world/hub/sizes.js'), l = list();
  for (const n of [1, 14, 40]) { const inner = Z.hubSizes(n).lower.r1 + G.CLEAR, s = G.sites({ list: l, inner }), band = [0, 0, 0]; for (const k of ['creosote', 'bursage', 'grass']) for (const r of s[k]) { const d = Math.hypot(r.x, r.z) - inner; if (d < 21) band[Math.floor(d / 7)] += r.w * r.h; } assert.ok(band[0] > 2 * band[1] && band[1] > 0 && band[2] > 0, `${n} cars: ${band.map((b) => b.toFixed(1))}`); }
});

test('the same seed grows the same desert', () => { const a = G.sites({ list: list() }), b = G.sites({ list: list() }); assert.deepEqual(a, b); });

test('a desert with nothing scattered in it grows nothing', () => { for (const [k, l] of Object.entries(G.sites({ list: bare }))) assert.equal(l.length, 0, k); });

test('the plants need the scatter\'s lists', () => assert.throws(() => G.sites({ list: {} }), /scatter/));

test('a cutting covers as much of a small picture as of a large one, so far bushes do not vanish', () => {
  const { mips } = G.atlas(), cover = (m, c) => { const h = m.width / 2; let n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) n += Math.round(m.data[(((c >> 1) * h + y) * m.width + (c & 1) * h + x) * 4 + 3] / 255 * 4) / 4; return n / h / h; };
  for (let c = 0; c < 4; c++) { const full = cover(mips[0], c); assert.ok(full > 0.05, `cell ${c} is empty`); for (const m of mips.slice(1, 6)) assert.ok(Math.abs(cover(m, c) / full - 1) < 0.2, `cell ${c} at ${m.width}: ${cover(m, c)} of ${full}`); }
});

test('a tree near to and the same tree far off have the same height and nearly the same spread', () => {
  for (const seed of [551, 552, 553, 554]) { const [a, b] = [true, false].map((near) => { const g = G.joshuaShape(S.rng(seed), near); g.computeBoundingBox(); return g.boundingBox; }); assert.ok(Math.abs(a.max.y - b.max.y) < 1e-6); assert.ok(Math.abs((a.max.x - a.min.x) - (b.max.x - b.min.x)) < 0.2, `${seed}: ${a.max.x - a.min.x} and ${b.max.x - b.min.x}`); }
});

test('a stone fills its unit box, so its size on the ruler is its size on the sand', () => { for (const d of [1, 3, 9]) { const g = G.rockShape(S.rng(9), d); g.computeBoundingBox(); const { min, max } = g.boundingBox; assert.ok(Math.abs(max.x - min.x - 1) < 1e-5 && Math.abs(max.z - min.z - 1) < 1e-5 && Math.abs(max.y - 1) < 1e-5, `${d}`); } });

test('the stones wear the kit\'s sandstone at the kit\'s own size', () => {
  const row = JSON.parse(fs.readFileSync(path.join(W, 'assets', 'kit', 'surfaces.json'), 'utf8')).sandstone, m = /SANDSTONE = \{ size: ([\d.]+), mean: \[([^\]]+)\]/.exec(fs.readFileSync(path.join(W, 'hub', 'garden_wild.js'), 'utf8'));
  assert.equal(+m[1], row.size); assert.deepEqual(m[2].split(',').map(Number), row.mean);
});
