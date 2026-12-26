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

test('a plant cleared from under something built goes from the near copies too, though the eye never moves', async () => {
  const said = console.error; console.error = () => {};   // the stones' picture is not fetched here
  try {
    const THREE = await import('../vendor/three/build/three.webgpu.js'), { wildPlants } = await import('../home/world/hub/garden_wild.js');
    const group = new THREE.Group(), tiles = [], one = () => 1; wildPlants({ list: list(), stands: () => true, land: { normalAt: () => [0, 1, 0], at: () => 0 }, yAt: () => 0, light: { U: { toSun: new THREE.Vector3(0, 1, 0) }, lit: one, fog: one, shadeOf: one, skin: one }, basic: () => new THREE.MeshBasicNodeMaterial(), group, tiles, geos: [], owned: [] });
    const plants = (m) => /^wild-(near-)?(creosote|bursage|grass|joshua)/.test(m.name), near = group.children.filter((m) => /^wild-near/.test(m.name)), far = tiles.map((q) => q.im).filter(plants), [X, , Z] = far[0].geometry.attributes.aSeat.array, REACH = 25;
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 5000); camera.position.set(X, 2, Z + 40); camera.lookAt(X, 0, Z); camera.updateMatrixWorld(true);
    const draw = () => near.forEach((m) => m.onBeforeRender(null, null, camera)), inside = (x, z) => Math.hypot(x - X, z - Z) < REACH;
    const standing = () => near.filter(plants).reduce((n, m) => { const a = m.geometry.attributes.aSeat.array; for (let j = 0; j < m.count; j++) if (inside(a[4 * j], a[4 * j + 2])) n++; return n; }, 0);
    draw(); const before = standing(); assert.ok(before > 5, `${before} plants stood there`);
    const none = new THREE.Matrix4().makeScale(0, 0, 0); for (const im of far) { const a = im.geometry.attributes.aSeat.array; let hit = false; for (let j = 0; j < im.count; j++) if (inside(a[4 * j], a[4 * j + 2])) { im.setMatrixAt(j, none); hit = true; } if (hit) im.instanceMatrix.needsUpdate = true; }
    for (let k = 0; k < 150 && standing(); k++) { draw(); await new Promise((r) => setTimeout(r, 10)); }
    assert.equal(standing(), 0);
  } finally { console.error = said; }
});

// three hands the card a short list of matrices as it stands at every draw, marked or not; the seats beside it go only when they are marked. A list half gathered would stand a plant where none grows
test('while the near plants are gathered in pieces, the matrices the card reads stay those of the last whole gathering', async () => {
  const said = console.error, clock = performance.now; console.error = () => {};
  try {
    const THREE = await import('../vendor/three/build/three.webgpu.js'), { wildPlants, STEP } = await import('../home/world/hub/garden_wild.js');
    const group = new THREE.Group(), one = () => 1; wildPlants({ list: list(), stands: () => true, land: { normalAt: () => [0, 1, 0], at: () => 0 }, yAt: () => 0, light: { U: { toSun: new THREE.Vector3(0, 1, 0) }, lit: one, fog: one, shadeOf: one, skin: one }, basic: () => new THREE.MeshBasicNodeMaterial(), group, tiles: [], geos: [], owned: [] });
    const near = group.children.filter((m) => /^wild-near/.test(m.name)), camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 5000);
    const draw = (x) => { camera.position.set(x, 2, 0); camera.lookAt(x + 9, 2, 0); camera.updateMatrixWorld(true); near.forEach((m) => m.onBeforeRender(null, null, camera)); };
    draw(200); const held = near.map((m) => ({ version: m.geometry.attributes.aSeat.version, matrices: m.instanceMatrix.array.slice() }));
    let ms = clock.call(performance); performance.now = () => (ms += 1);   // every look at the clock costs a millisecond: a piece a frame
    let between = 0, sent = 0; for (let k = 0; k < 4000 && sent < near.length; k++) { draw(200 + STEP - 3); sent = 0; near.forEach((m, i) => { if (m.geometry.attributes.aSeat.version !== held[i].version) { sent++; return; } between++; assert.deepEqual(m.instanceMatrix.array, held[i].matrices, `${m.name}, frame ${k}`); }); }
    assert.equal(sent, near.length); assert.ok(between > near.length, `${between} looks at a list not yet sent`);
  } finally { console.error = said; performance.now = clock; }
});
