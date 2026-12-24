// hub-cliffs.test.js: node --test app/test/hub-cliffs.test.js. The dwellings' far version (app/home/world/areas/cliffs/far.js, lighter.js): what cannot be told by looking.
// The rock and the plan of the homes are asked in hub-rock.test.js; how it looks is seen in stills.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const P = require('../home/world/areas/plan.js'), { openSolids } = require('./world-solids.test.js'), place = P.AREAS.cliffs;

let site = null; const open = () => (site = site || (async () => { const W = await openSolids(), a = await W.area('cliffs'), F = await import('../home/world/areas/cliffs/far.js'), T3 = W.THREE, g = a.built.group; g.add(a.built.far); g.updateMatrixWorld(true);   // as the loader stands it
  // the dwellings as an eye at own (x, y, z) sees them, looking at their middle
  const see = (x, y, z, fov = 45.7) => { const c = new T3.PerspectiveCamera(fov, 16 / 9, 0.1, 20000), [wx, wz] = P.toWorld(place, x, z); c.position.set(wx, place.y + y, wz); c.lookAt(place.x, place.y, place.z); c.updateMatrixWorld(true); a.built.tick(0.016, { camera: c });
    const shown = []; const walk = (o) => { if (!o.visible) return; if (o.isMesh) shown.push(o); o.children.forEach(walk); }; walk(g); return shown; };
  // every point of what is under a group, in the place's own metres
  const points = (root, want = () => true) => { const inv = g.matrixWorld.clone().invert(), V = new T3.Vector3(), M = new T3.Matrix4(), I = new T3.Matrix4(), out = []; root.traverse((o) => { if (!o.isMesh || !want(o)) return; const p = o.geometry.attributes.position; for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { M.multiplyMatrices(inv, o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, I); M.multiply(I); } for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(M); out.push([V.x, V.y, V.z]); } } }); return out; };
  return { a, F, g, see, points, near: g.getObjectByName('cliffs-near'), far: a.built.far }; })());
const at = (x, y, z) => ({ x, y, z }), trisOf = (o) => (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);

test('it changes to its far version by the distance to its nearest edge, not to its middle', async () => {
  const { F } = await open(), { x, z1 } = F.BOX;
  assert.equal(F.sideOf(at(x + F.SWITCH - 20, 5, 0), 45.7, 'far'), 'near'); assert.equal(F.sideOf(at(0, 5, 0), 45.7, 'far'), 'near', 'and so is a point in it');
  assert.equal(F.sideOf(at(0, 5, z1 + F.SWITCH * 1.1), 45.7, 'near'), 'far'); assert.equal(F.sideOf(at(0, 900, 0), 45.7, 'near'), 'far', 'high over it is far');
});
test('a long lens brings it near, a wide one does not push it away, and an eye on the line does not flicker', async () => {
  const { F } = await open(), off = (d) => at(0, 5, F.BOX.z1 + d);
  assert.equal(F.sideOf(off(1700), 5, 'far'), 'near'); assert.equal(F.sideOf(off(F.SWITCH - 50), 100, 'near'), 'near');
  assert.equal(F.sideOf(off(F.SWITCH + 15), 45.7, 'near'), 'near'); assert.equal(F.sideOf(off(F.SWITCH + 15), 45.7, 'far'), 'far');
});
test('one version stands at a time, going away and coming back, and it says which', async () => {
  const { a, see, near, far } = await open();
  for (const [z, side] of [[200, 'near'], [1500, 'far'], [200, 'near']]) { see(0, 10, z); assert.equal(far.visible, side === 'far', `${z} m`); assert.equal(near.visible, side === 'near', `${z} m`); assert.equal(a.built.stats.side, side); }
});
test('the water, its rim and the worn ways stand in both', async () => {
  const { see } = await open(), names = (l) => new Set(l.map((o) => o.name)), n = names(see(0, 10, 200)), f = names(see(0, 10, 1500));
  for (const k of ['cliffs-pool', 'cliffs-pool-stone', 'cliffs-walks']) { assert.ok(n.has(k), `near: ${k}`); assert.ok(f.has(k), `far: ${k}`); }
});
test('from afar it is a couple of dozen meshes and under forty-five thousand triangles', async () => {
  const { see } = await open(), shown = see(0, 10, 1500), tris = shown.reduce((s, o) => s + trisOf(o), 0);
  assert.ok(shown.length <= 26, `${shown.length} meshes: ${shown.map((o) => o.name).join(' ')}`); assert.ok(tris > 25000 && tris < 45000, `${tris} triangles`);
});
test('the terraces and the towers of the village keep their outline: as high as near to, metre by metre along', async () => {
  const { points, near, far } = await open(), top = (pts) => { const h = new Array(24).fill(-Infinity); for (const [x, y, z] of pts) { const i = Math.floor(x / 4); if (i >= 1 && i < 24 && z > -37 && z < -12) h[i] = Math.max(h[i], y); } return h; }, wall = (o) => /^village_\d_far-masonry$/.test(o.name);
  const a = top(points(near, wall)), b = top(points(far, (o) => /adobe/.test(o.name))); let seen = 0;
  a.forEach((h, i) => { if (h < 5) return; seen++; assert.ok(Math.abs(b[i] - h) < 0.3, `${i * 4} m along: ${b[i].toFixed(1)} for ${h.toFixed(1)}`); }); assert.ok(seen > 15, `${seen} stretches of village`);
});
test('every new home stands in the far version, where it stands near to', async () => {
  const { points, far } = await open(), { homes } = await import('../home/world/areas/cliffs/index.js'), pts = points(far, (o) => /cast|earth/.test(o.name)), plan = homes(); let n = 0;
  for (const k of ['home_a', 'home_b', 'home_c']) for (const h of plan[k]) { n++; const over = pts.filter(([x, y, z]) => Math.abs(x - h.x) < 5.9 && Math.abs(z - h.z) < 4.2 && y > h.y + 3 && y < h.y + 5.5); assert.ok(over.length > 3, `${k} at ${h.x}, ${h.y.toFixed(1)}`); } assert.equal(n, 26);
});
test('no hedge of a far home reaches down behind the parapet, where it would come through it', async () => {
  const { hedged, RIM } = await import('../home/world/areas/cliffs/far.js'), { readShapes } = await import('../home/world/kit/index.js'), b = require('node:fs').readFileSync(require('node:path').join(__dirname, '../home/world/assets/cliffs/homes.glb')), s = await readShapes(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), 'the homes');
  for (const k of ['home_a_far', 'home_b_far', 'home_c_far']) { const low = (part, leaf) => Math.min(...part.prims.filter((p) => p.surface.startsWith('leaf') === leaf).map((p) => { p.geometry.computeBoundingBox(); return p.geometry.boundingBox.min.y; })), top = Math.max(...s[k].prims.filter((p) => p.surface === 'concrete').map((p) => { p.geometry.computeBoundingBox(); return p.geometry.boundingBox.max.y; }));
    assert.ok(Math.abs(top - RIM) < 0.01, `${k}: its rim is at ${top}`); assert.ok(low(s[k], true) < RIM - 0.1, 'the file has the foot'); assert.ok(low(hedged(s[k]), true) >= RIM - 1e-4, k); assert.ok(low(s[k], true) < RIM - 0.1, 'and is left alone'); }
});
test('the far sand lies under the ways that are laid over it', async () => {
  const { points, g, far } = await open(), ways = []; g.traverse((o) => { if (o.name === 'cliffs-walks') ways.push(o); }); assert.equal(ways.length, 1);
  const T3 = far.matrixWorld.constructor && (await openSolids()).THREE, inv = g.matrixWorld.clone().invert(), tris = [], C = [0, 1, 2].map(() => new T3.Vector3());
  far.traverse((o) => { if (!/^cliffs-far-rock/.test(o.name)) return; const p = o.geometry.attributes.position, x = o.geometry.index, M = inv.clone().multiply(o.matrixWorld); for (let t = 0; t < x.count; t += 3) { C.forEach((v, k) => v.fromBufferAttribute(p, x.getX(t + k)).applyMatrix4(M)); const up = C[1].clone().sub(C[0]).cross(C[2].clone().sub(C[0])).normalize().y; if (Math.abs(up) > 0.9 && C.every((v) => v.y < 3 && v.y > -12)) tris.push(C.map((v) => [v.x, v.y, v.z])); } });
  let over = 0, on = 0; for (const [x, y, z] of points(ways[0])) for (const [a, b, c] of tris) { if (x < Math.min(a[0], b[0], c[0]) || x > Math.max(a[0], b[0], c[0]) || z < Math.min(a[2], b[2], c[2]) || z > Math.max(a[2], b[2], c[2])) continue; const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]), u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d, v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d; if (u < 0 || v < 0 || u + v > 1) continue; on++; if (a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]) > y) over++; }
  assert.ok(on > 300, `${on} points of a way over the sand`); assert.ok(over < on * 0.03, `${over} of ${on} points of the ways lie under the sand`);
});

test('a shape made lighter is as light as asked, made of its own points only, and keeps its border', async () => {
  const { THREE: T3 } = await openSolids(), { lighter } = await import('../home/world/areas/cliffs/lighter.js'), g = new T3.PlaneGeometry(20, 10, 40, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.3 * Math.sin(p.getX(i)) * Math.cos(p.getY(i))); g.computeVertexNormals();
  const had = new Set(Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)].join())), r = lighter(T3, g, { tris: 200 }), q = r.attributes.position; assert.ok(r.index.count / 3 <= 200 && r.index.count / 3 > 150, `${r.index.count / 3} triangles`);
  for (let i = 0; i < q.count; i++) assert.ok(had.has([q.getX(i), q.getY(i), q.getZ(i)].join())); r.computeBoundingBox(); assert.deepEqual([r.boundingBox.min.x, r.boundingBox.max.x, r.boundingBox.min.y, r.boundingBox.max.y], [-10, 10, -5, 5]);
  assert.equal(p.count, 41 * 21, 'the shape it was given is left alone');
});
test('a planted spire is still there when the flat round it is gone', async () => {
  const { THREE: T3 } = await openSolids(), { lighter } = await import('../home/world/areas/cliffs/lighter.js'), g = new T3.PlaneGeometry(20, 20, 40, 40), p = g.attributes.position; p.setZ(20 * 41 + 20, 3); g.computeVertexNormals();
  const r = lighter(T3, g, { tris: 40 }); r.computeBoundingBox(); assert.equal(r.boundingBox.max.z, 3); assert.ok(r.index.count / 3 <= 40);
});
test('asked for no triangles, or given a shape with no directions, it says so', async () => {
  const { THREE: T3 } = await openSolids(), { lighter } = await import('../home/world/areas/cliffs/lighter.js'), bare = new T3.PlaneGeometry(1, 1); bare.deleteAttribute('normal');
  assert.throws(() => lighter(T3, new T3.PlaneGeometry(1, 1), { tris: 0 }), /triangles above 0/); assert.throws(() => lighter(T3, bare, { tris: 1 }), /no normals/);
  assert.equal(lighter(T3, new T3.PlaneGeometry(1, 1), { tris: 50 }).index.count / 3, 2, 'one lighter than asked for is left as it is');
});
