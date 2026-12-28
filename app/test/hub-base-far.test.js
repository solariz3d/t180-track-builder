// hub-base-far.test.js: node --test app/test/hub-base-far.test.js. The airfield's far version (app/home/world/areas/base/far.js): what cannot be told by looking.
// Where the pieces stand is asked in hub-stand-base.test.js; how it looks is seen in stills.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { openSolids } = require('./world-solids.test.js');

let site = null; const open = () => (site = site || (async () => { const W = await openSolids(), { PLACES } = await import('../home/world/areas/base/layout.js'), F = await import('../home/world/areas/base/face.js'), a = await W.area('base'), far = a.built.far, meshes = []; far.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const ground = []; a.built.group.traverseVisible((o) => { if (o.isMesh && /^base-(?!face)/.test(o.name) && !far.getObjectById(o.id)) ground.push(o); });
  // (traverseVisible: the near version hangs in the same group and is hidden from afar, and its loose things go by the place's name too)
  return { T3: W.THREE, PLACES, F, a, far, meshes, ground, rock: meshes.find((o) => o.name === 'base-face') }; })());
const trisOf = (o) => (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1), sum = (l) => l.reduce((s, o) => s + trisOf(o), 0);

test('from afar it is a couple of dozen draws and some twenty thousand triangles, the ground with it', async () => {
  const { meshes, ground } = await open(), names = [...meshes, ...ground].map((o) => o.name).join(' ');
  assert.ok(meshes.length > 5 && ground.length > 5 && meshes.length + ground.length <= 30, `${meshes.length} and ${ground.length}: ${names}`); assert.ok(sum(meshes) > 8000 && sum(meshes) + sum(ground) < 22000, `${sum(meshes)} and ${sum(ground)}`);
});

test('every building that is seen from afar stands in the far version, where the plan has it', async () => {
  const { T3, PLACES, meshes } = await open(), V = new T3.Vector3(), pts = []; for (const m of meshes) if (m.name !== 'base-face') { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) pts.push(V.fromBufferAttribute(p, i).toArray()); }
  for (const n of ['hangar', 'hangar_shut', 'hangar_doors', 'ctower', 'radar', 'watertank', 'bunker', 'tanks', 'mast', 'gatehouse', 'hut', 'flood']) for (const q of PLACES[n]) assert.ok(pts.some(([x, y, z]) => Math.abs(x - q.x) < 45 && Math.abs(z - q.z) < 45 && y > 1.5), `${n} at ${q.x}, ${q.z}`);
});

test('the fences run their whole length from afar, open at the gate, in a handful of triangles', async () => {
  const { PLACES, meshes } = await open(), { runs } = await import('../home/world/areas/base/far.js'), r = runs(PLACES.fence), at = (x, z) => r.some((q) => q.z === z && Math.abs(x - q.x) <= 3 * q.size[0] + 1e-6);
  assert.equal(r.length, 4); for (const p of PLACES.fence) for (const d of [-2.9, 0, 2.9]) assert.ok(at(p.x + d, p.z), `${p.x + d}, ${p.z}`); for (const z of [548, 562]) assert.ok(!at(-120, z), 'the gate');
  const wire = meshes.filter((o) => { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; return b.min.x < -1289 && b.max.x > 1289 && b.min.z > 540 && b.max.z < 570; }); assert.equal(wire.length, 1); assert.ok(trisOf(wire[0]) <= 16, `${trisOf(wire[0])}`);
});

test('the lighter rock still leaves every vault open and closes the wall between them', async () => {
  const { T3, F, rock } = await open(), mesh = new T3.Mesh(rock.geometry, new T3.MeshBasicMaterial({ side: T3.DoubleSide })), hits = (x, y) => new T3.Raycaster(new T3.Vector3(x, y, -300), new T3.Vector3(0, 0, -1)).intersectObject(mesh).length;
  for (const h of F.HANGARS) { for (const [dx, y] of [[0, 3], [-30, 6], [30, 6], [0, 20]]) assert.equal(hits(h.x + dx, y), 0, `the vault at ${h.x} is open at ${dx}, ${y}`); assert.ok(hits(h.x, 32) > 0, `rock over the vault at ${h.x}`); }
  for (const x of [-63, 183, -250, 380]) assert.ok(hits(x, 12) > 0, `rock at ${x}`);
});

test('the rock stands once: in the near version or in the far one, never in what both share', async () => {
  const { a, far } = await open(), shared = []; a.built.group.children.forEach((c) => { if (c !== far) c.traverse((o) => { if (o.name === 'base-face') shared.push(o.parent); }); });
  assert.equal(shared.length, 1, 'the near one has it'); assert.notEqual(shared[0], a.built.group, 'and it is not hung in the place itself');
});
