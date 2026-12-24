// app/test/hub-farms-far.test.js: THE FARMS FROM AFAR (areas/farms/far.js, farplants.js): what cannot be told by looking.
const test = require('node:test'), assert = require('node:assert/strict');
const { openSolids } = require('./world-solids.test.js');
let farms = null; const open = () => (farms = farms || (async () => { const W = await openSolids(), a = await W.area('farms'), P = await import('../home/world/areas/plan.js'), F = await import('../home/world/areas/farms/far.js'), G = await import('../home/world/areas/farms/farplants.js'), T3 = W.THREE, place = P.AREAS.farms; a.built.group.add(a.built.far);   // as the loader stands it
  // what an eye at own (x, y, z) is shown, looking at the middle
  const see = (x, y, z, fov = 45.7) => { const c = new T3.PerspectiveCamera(fov, 16 / 9, 0.1, 20000), [wx, wz] = P.toWorld(place, x, z); c.position.set(wx, place.y + y, wz); c.lookAt(...a.mid); c.updateMatrixWorld(true); a.built.tick(0.016, { camera: c, dist: c.position.distanceTo(new T3.Vector3(...a.mid)) });
    const shown = []; const walk = (o) => { if (!o.visible) return; if (o.isMesh) shown.push(o); o.children.forEach(walk); }; walk(a.built.group); return shown; };
  const trisOf = (o) => (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
  return { W, a, F, G, see, trisOf }; })());

test('it changes by the distance to its nearest edge, a long lens brings it near, and an eye on the line does not flicker', async () => {
  const { F } = await open(), X = F.EDGE.x, at = (x, y, z) => ({ x, y, z });
  assert.equal(F.sideOf(at(X + 100, 20, 0), 45.7, 'far'), 'near'); assert.equal(F.sideOf(at(X + F.SWITCH + 100, 20, 0), 45.7, 'near'), 'far'); assert.equal(F.sideOf(at(0, 1500, 0), 45.7, 'near'), 'far', 'high over it is far');
  assert.equal(F.sideOf(at(X + 2000, 20, 0), 5, 'far'), 'near'); const on = at(X + F.SWITCH * 1.03, 20, 0); assert.equal(F.sideOf(on, 45.7, 'near'), 'near'); assert.equal(F.sideOf(on, 45.7, 'far'), 'far');
});
test('one version stands at a time, it says which, and the water is there in both', async () => {
  const { a, see } = await open(), g = a.built.group, by = g.getObjectByName('farms-by'), far = g.getObjectByName('farms-far');
  for (const [eye, side] of [[[0, 30, 200], 'near'], [[0, 30, 2000], 'far'], [[0, 30, 200], 'near']]) { const shown = see(...eye); assert.equal(a.built.stats.side, side); assert.equal(by.visible, side === 'near'); assert.equal(far.visible, side === 'far'); assert.ok(shown.some((o) => o.name === 'farm-water')); assert.equal(shown.filter((o) => /^kit-apron-gravel/.test(o.name)).length, 1); }
});
test('the plants and stones of close by are shown within their own distance only', async () => {
  const { a, see } = await open(), close = a.built.group.getObjectByName('farm-near'); close.visible = true; see(0, 30, 100); assert.equal(close.visible, true); see(0, 30, 800); assert.equal(close.visible, false);
});
test('from afar it is some twenty meshes and seventy thousand triangles, its shade on the land apart', async () => {
  const { see, trisOf } = await open(), shown = see(0, 30, 2000).filter((o) => !/on-land|pools/.test(o.name)), own = shown.filter((o) => !/^farm-(water|rooms)$|glow/.test(o.name + o.material.name) && o.name), tris = own.reduce((s, o) => s + trisOf(o), 0);   // the water, the lamps and the lit rooms are the same at every distance
  assert.ok(shown.length <= 35, `${shown.length} meshes`); assert.ok(tris > 40000 && tris < 70000, `${tris} triangles`);
});
test('no joined piece has more points than a game\'s model can number', async () => {
  const { see } = await open(); for (const o of see(0, 30, 2000)) if (!/on-land|pools/.test(o.name)) assert.ok(o.geometry.attributes.position.count < 65536, `${o.name}: ${o.geometry.attributes.position.count}`);
});

// a row as index.js lays it: five points across at each station, joined to the last one unless there is a gap before it
const row = (line, gaps = []) => { const G = { p: [], n: [], u: [], c: [], ix: [] }; let o = -1; line.forEach(([x, y, z], i) => { const q = G.p.length / 3; if (gaps.includes(i)) o = -1; for (const [d, e, v] of [[-0.5, 0, 0], [-0.3, 0.75, 0.7], [0, 1, 1], [0.3, 0.75, 0.7], [0.5, 0, 0]]) { G.p.push(x + d, y + e, z); G.n.push(d, 0.7, 0); G.u.push(z, v); G.c.push(0.1, 0.2, 0.3, 0.8); } if (o >= 0) for (let j = 0; j < 4; j++) G.ix.push(o + j, o + j + 1, q + j, q + j, o + j + 1, q + j + 1); o = q; }); return G; };
const feet = (q) => { const out = []; for (let i = 0; i < q.p.length; i += 9) out.push([(q.p[i] + q.p[i + 6]) / 2, q.p[i + 1], q.p[i + 2]]); return out; };
test('a thinned row keeps its ends and its gaps, and never leaves its line', async () => {
  const { G } = await open(), line = Array.from({ length: 41 }, (_, i) => [6 * Math.sin(i / 5), 0.02 * i, i * 5]), f = feet(G.thinRows([row(line, [20])], { most: 4, off: 0.25 }));
  assert.ok(f.length < 41); for (const i of [0, 19, 20, 40]) assert.ok(f.some((q) => q[2] === i * 5), `the station at ${i * 5} m is gone`);
  for (const [x, , z] of line) { if (z > 95 && z < 100) continue; const k = f.findIndex((q) => q[2] >= z), a = f[Math.max(0, k - 1)], b = f[k], t = b[2] === a[2] ? 0 : (z - a[2]) / (b[2] - a[2]); assert.ok(Math.abs(a[0] + (b[0] - a[0]) * t - x) <= 0.2501, `${z} m along it is off its line`); }
});
test('a straight row takes the longest steps allowed, and no row at all gives no points', async () => {
  const { G } = await open(), line = Array.from({ length: 9 }, (_, i) => [0, 0, i * 5]); assert.equal(feet(G.thinRows([row(line)], { most: 4 })).length, 3); for (const none of [[], [row([])], [row([[0, 0, 0]])]]) assert.equal(G.thinRows(none).p.length, 0);
});
test('a channel\'s line keeps its ends and every step in it', async () => {
  const { F } = await open(), p = [[0, 5, 0], [0, 5, 10], [0, 5, 20], [0, 2, 20.5], [0, 2, 30], [0, 2, 40]]; assert.deepEqual(F.fewer(p, 0.1), [p[0], p[2], p[3], p[5]]); assert.deepEqual(F.fewer(p.slice(0, 1), 0.1), p.slice(0, 1));
});
test('every shade stands in one row, and a row is broken where one is missing or the step changes', async () => {
  const { F } = await open(), at = (x, y, z) => ({ x, y, z }), rows = F.rowsOf([at(0, 0, 0), at(4, 0, 0), at(0.5, 0.1, 4), at(4.5, 0.1, 4), at(1, 0.2, 12), at(0.5, 4.7, 8)]); assert.deepEqual(rows.map((r) => r.length).sort(), [1, 1, 2, 2]); assert.deepEqual(F.rowsOf([]), []);
});
