// hub-nuclear.test.js: node --test app/test/hub-nuclear.test.js. The nuclear plant's far version (app/home/world/areas/nuclear/far.js): what cannot be told by looking.
// Its layout is asked in hub-power.test.js; how it looks is seen in stills.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const L = require('../home/world/areas/nuclear/layout.js'), P = require('../home/world/areas/plan.js'), { openSolids } = require('./world-solids.test.js'), place = P.AREAS.nuclear;

let plant = null; const open = () => (plant = plant || (async () => { const W = await openSolids(), a = await W.area('nuclear'), F = await import('../home/world/areas/nuclear/far.js'), T3 = W.THREE, g = a.built.group; g.add(a.built.far); g.updateMatrixWorld(true);   // as the loader stands it
  // the plant as an eye at own (x, y, z) sees it, looking at its middle
  const see = (x, y, z, fov = 45.7) => { const c = new T3.PerspectiveCamera(fov, 16 / 9, 0.1, 20000), [wx, wz] = P.toWorld(place, x, z); c.position.set(wx, place.y + y, wz); c.lookAt(place.x, place.y, place.z); c.updateMatrixWorld(true); a.built.tick(0.016, { camera: c });
    const shown = []; const walk = (o) => { if (!o.visible) return; if (o.isMesh) shown.push(o); o.children.forEach(walk); }; walk(g); return shown; };
  const trisOf = (o) => { const q = o.geometry; return (q.index ? q.index.count : q.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); };
  return { W, a, F, g, see, trisOf, near: g.getObjectByName('plant-near'), far: a.built.far }; })());
const at = (x, y, z) => ({ x, y, z });

test('it changes to its far version by the distance to its nearest edge, not to its middle', async () => {
  const { F } = await open(), X = L.FENCE.x1;
  assert.equal(F.sideOf(at(X + 100, 20, 0), 45.7, 'far'), 'near'); assert.equal(F.sideOf(at(0, 40, 0), 45.7, 'far'), 'near', 'and so is a point in it');
  assert.equal(F.sideOf(at(X + F.SWITCH + 200, 20, 0), 45.7, 'near'), 'far'); assert.equal(F.sideOf(at(0, 1500, 0), 45.7, 'near'), 'far', 'high over it is far');
});
test('a long lens brings it near, a wide one does not push it away, and an eye on the line does not flicker', async () => {
  const { F } = await open(), off = (d) => at(L.FENCE.x1 + d, 20, 0);
  assert.equal(F.sideOf(off(2000), 5, 'far'), 'near'); assert.equal(F.sideOf(off(600), 100, 'near'), 'near');
  assert.equal(F.sideOf(off(F.SWITCH + 20), 45.7, 'near'), 'near'); assert.equal(F.sideOf(off(F.SWITCH + 20), 45.7, 'far'), 'far');
});
test('one version stands at a time, going away and coming back, and it says which', async () => {
  const { a, see, near, far } = await open();
  for (const [z, side] of [[900, 'near'], [2200, 'far'], [900, 'near']]) { see(0, 30, z); assert.equal(far.visible, side === 'far', `${z} m`); assert.equal(near.visible, side === 'near', `${z} m`); assert.equal(a.built.stats.side, side); }
});
test('the steam, the paving and the light on the ground stand in both', async () => {
  const { see } = await open(), names = (l) => new Set(l.map((o) => o.name)), n = names(see(0, 30, 900)), f = names(see(0, 30, 2200));
  for (const k of ['plant-steam', 'lamp-pools', 'yard-wear', 'plant-water', 'plant-fall', 'kit-shadow-on-land']) { assert.ok(n.has(k), `near: ${k}`); assert.ok(f.has(k), `far: ${k}`); }
});
test('from afar it is a handful of meshes and some eighty thousand triangles, its shade apart', async () => {
  const { see, trisOf } = await open(), shown = see(0, 30, 2200).filter((o) => o.name !== 'kit-shadow-on-land'), tris = shown.reduce((s, o) => s + trisOf(o), 0);
  assert.ok(shown.length <= 48, `${shown.length} meshes: ${shown.map((o) => o.name).join(' ')}`); assert.ok(tris > 40000 && tris < 85000, `${tris} triangles`);
});
test('every big thing of the plant stands in the far version, as high as it is near to and on the same spot', async () => {
  const { W, far } = await open(), T3 = W.THREE, V = new T3.Vector3(), inv = far.parent.matrixWorld.clone().invert(), pts = [];
  far.traverse((o) => { if (!o.isMesh || !/^plant-far-kit/.test(o.name)) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); pts.push([V.x, V.y, V.z]); } });
  const top = (x, z, r) => pts.reduce((h, q) => (Math.hypot(q[0] - x, q[2] - z) < r ? Math.max(h, q[1]) : h), -Infinity);
  for (const x of L.UNITS) { assert.ok(Math.abs(top(x, L.DOME.z, 8) - L.DOME.top) < 1.5, `a dome ${top(x, L.DOME.z, 8)} m high at ${x}`); assert.ok(Math.abs(top(x, L.HALL.z, 20) - L.HALL.h) < 1, `a hall ${top(x, L.HALL.z, 20)} m high at ${x}`); }
  for (const s of L.STACKS) assert.ok(Math.abs(top(s.x, s.z, 4) - s.h) < 1.5, `a stack ${top(s.x, s.z, 4)} m high`);
  for (const f of L.FANS) assert.ok(Math.abs(top(f.x, f.z, L.FAN.r) - L.FAN.h - L.FAN.stack) < 0.5, `a fan tower at ${f.x}, ${f.z}`);
});
test('each kind of plant stands as often in the far version as near to, and in the same shades', async () => {
  const { near, far } = await open(), count = (root, re) => { let n = 0; root.traverse((o) => { if (o.isInstancedMesh && re.test(o.name)) n += o.count; }); return n; };
  for (const [n, leaf] of [['palm', 'leaf'], ['tree', 'feather'], ['reed', 'reed'], ['bush', 'scrub']]) { const a = count(near, new RegExp(`^${n}-${leaf}$`)), b = count(far, new RegExp(`^${n}-far-list$`)); assert.ok(a > 50, `${n}: ${a}`); assert.equal(b, a, n); }
});
test('the leaves from afar cover as much as those the near plant still draws there, inside its outline', async () => {
  const { W, F } = await open(), { leafed } = await import('../home/world/kit/green.js'), { sizeAt, countAt } = await import('../home/world/kit/thin.js'), { plants } = await import('../home/world/areas/nuclear/green.js'), { partOf, geo } = await import('../home/world/kit/index.js'), T3 = W.THREE, G = plants({ THREE: T3, partOf, geo });
  const area = (g, scale = () => 1, n = g.attributes.position.count / 3) => { const [a, b, c] = [0, 1, 2].map(() => new T3.Vector3()); let s = 0; for (let t = 0; t < n; t++) { a.fromBufferAttribute(g.attributes.position, 3 * t); b.fromBufferAttribute(g.attributes.position, 3 * t + 1).sub(a); c.fromBufferAttribute(g.attributes.position, 3 * t + 2).sub(a); s += b.cross(c).length() / 2 * scale(t) ** 2; } return s; };
  for (const [n, s, most] of [['palm', 'leaf', Infinity], ['palm', 'leaf', 44], ['bush', 'scrub', 3]]) { const g = G[n].prims.find((p) => p.surface === s).geometry, l = leafed(g), all = l.attributes.position.count / 3, want = area(l, (t) => sizeAt(1e9, l.attributes.aLeafAt.getW(3 * t)), countAt(all, 1e9)), far = F.leavesOf(T3, g, most), got = area(far);
    assert.ok(far.attributes.position.count / 3 <= Math.min(most, countAt(all, 1e9))); assert.ok(got > want * 0.6 && got < want * 1.6, `${n}: ${got.toFixed(1)} m2 for ${want.toFixed(1)}`);
    far.computeBoundingBox(); g.computeBoundingBox(); const wide = (b) => b.max.x - b.min.x; assert.ok(wide(far.boundingBox) < wide(g.boundingBox) * 1.6, `${n} swells`); }
});
test('a planted fault is found: a piece too thin to be seen is left out, one that is not stays', async () => {
  const { W, F } = await open(), T3 = W.THREE, all = (g) => F.piecesOf(g).map((e) => F.seen(e));
  assert.deepEqual(all(new T3.BoxGeometry(12, 0.08, 0.08)), [false], 'a rail'); assert.deepEqual(all(new T3.BoxGeometry(0.3, 8, 0.3)), [true], 'a post'); assert.deepEqual(all(new T3.BoxGeometry(0.5, 0.5, 0.5)), [false], 'a small box');
  assert.deepEqual(all(new T3.PlaneGeometry(12, 2)), [true], 'a flat sheet');
});
test('the shade on the land from afar lies where the near one does, nowhere deep in the land', async () => {
  const { W, near, far } = await open(), V = new W.THREE.Vector3(), low = (root) => { let worst = Infinity, n = 0; root.traverse((o) => { if (o.name !== 'kit-shadow-on-land') return; const p = o.geometry.attributes.position, x = o.geometry.index, C = new W.THREE.Vector3(); for (let t = 0; t < x.count; t += 3) { V.set(0, 0, 0); for (const q of [0, 1, 2]) V.add(C.fromBufferAttribute(p, x.getX(t + q))); V.divideScalar(3).applyMatrix4(o.matrixWorld); worst = Math.min(worst, V.y - W.land.at(V.x, V.z)); n++; } }); return { worst, n }; };
  const a = low(near), b = low(far); assert.ok(b.n > 1000 && b.n < a.n / 4, `${b.n} of ${a.n} triangles`); assert.ok(b.worst > a.worst - 0.02, `${b.worst.toFixed(2)} m, near to ${a.worst.toFixed(2)}`);
});

test('the ramp from the gate meets the road outside with no step, and lies over the sand', async () => {
  const [N, { layLine }] = await Promise.all(['outside/network.js', 'roadside/lay.js'].map((f) => import('../home/world/' + f))), land = require('./landfile.js').openedLand(), line = layLine(N.ROADS.find((r) => r.name === 'to the nuclear plant'), { land, roads: N.ROADS, bridges: N.BRIDGES, river: N.RIVER }), { x, from: [z0, , y0], to: [z1, , y1] } = L.APPROACH, LIFT = 0.04;   // m: how far the hub lays a road over the land
  const top = (z) => place.y + y0 + (y1 - y0) * (z - z0) / (z1 - z0), road = (z) => { const [a, b] = P.toWorld(place, x, z); return line.stations.reduce((m, s) => (Math.hypot(s.x - a, s.z - b) < Math.hypot(m.x - a, m.z - b) ? s : m)).y + LIFT; };
  for (const z of [628.2, 629, 630, z1]) assert.ok(Math.abs(top(z) - road(z)) < 0.04, `at ${z}: ramp ${top(z).toFixed(3)}, road ${road(z).toFixed(3)}`);
  for (let z = z0 + 1; z < 628; z++) for (const s of [-3.5, 0, 3.5]) { const h = land.at(...P.toWorld(place, x + s, z)); assert.ok(top(z) > h + 0.02, `at ${z}, ${s} across: ramp ${top(z).toFixed(3)}, sand ${h.toFixed(3)}`); }
});
