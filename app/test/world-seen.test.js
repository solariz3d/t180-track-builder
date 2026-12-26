'use strict';
// world-seen.test.js: node --test app/test/world-seen.test.js. The table of what the land hides from each cell of the hub's room (app/home/world/outside/seen.js), and that behind.js draws whatever it does not know.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
let S, B, THREE; test.before(async () => { globalThis.self = globalThis; S = await import('../home/world/outside/seen.js'); B = await import('../home/world/outside/behind.js'); THREE = await import('../vendor/three/build/three.webgpu.js'); });
const ends = (it) => { for (;;) { const s = it.next(); if (s.done) return s.value; } }, flat = () => 0;

test('every eye in the room is in a cell measured from above it and from all sides, and none outside it is', () => {
  const at = new Set(S.places().map((p) => p.join(' '))); for (let x = -61; x < 62; x += 3) for (let z = -61; z < 62; z += 3) for (const y of [0.3, 1.7, 4.4, 4.6, 11.9]) { const c = S.cellAt(x, y, z); if (Math.hypot(x, z) >= S.R) continue; assert.ok(c >= 0, `${x} ${y} ${z} is in no cell`);
    const l = y < S.TOPS[0] ? 0 : 1; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) assert.ok(at.has([Math.round(x / S.SIDE) + a, Math.round(z / S.SIDE) + b, l].join(' '))); assert.ok(S.eyeOf([0, 0, l])[1] > y); }
  for (const [x, y, z] of [[0, 12, 0], [0, 40, 0], [90, 2, 0], [0, -3, 0], [NaN, 2, 0]]) assert.equal(S.cellAt(x, y, z), -1);
});

test('a piece is hidden in a cell only when it showed from none of the nine places round it', () => {
  const places = S.places(), all = places.map((_, n) => n), one = places.findIndex((p) => p.join(' ') === '0 0 0'), t = S.opened(JSON.parse(JSON.stringify(S.packed({ mark: 'm', places, hidden: { never: all, once: all.filter((n) => n !== one), rare: [one] } }))), 'm');
  const c = (i, j, y = 1.7) => S.cellAt(i * S.SIDE, y, j * S.SIDE); assert.ok(S.hides(t.of('never'), c(0, 0)) && S.hides(t.of('never'), c(7, 0, 8))); for (const [i, j] of [[0, 0], [1, 1], [-1, 0]]) assert.equal(S.hides(t.of('once'), c(i, j)), false); assert.ok(S.hides(t.of('once'), c(2, 0)) && S.hides(t.of('once'), c(0, 0, 8))); const high = places.findIndex((p) => p.join(' ') === '0 0 1'), u = S.opened(S.packed({ mark: 'm', places, hidden: { above: all.filter((n) => n !== high) } }), 'm').of('above'); assert.ok(!S.hides(u, c(0, 0)) && !S.hides(u, c(0, 0, 8)) && S.hides(u, c(3, 0)), 'what shows from higher up may show from below');
  assert.equal(t.of('rare'), null); assert.equal(t.of('unheard of'), null); assert.equal(t.of(''), null); assert.equal(S.hides(t.of('never'), -1), false);
});

test('a table of another land, of other cells or none at all opens nothing', () => {
  const t = S.packed({ mark: 'm', places: S.places(), hidden: {} }); assert.equal(S.opened(t, 'n'), null); assert.equal(S.opened({ ...t, side: 9 }, 'm'), null); assert.equal(S.opened(null, 'm'), null); assert.notEqual(ends(S.markOf(flat)), ends(S.markOf((x, z) => (x === 0 && z === 400 ? 0.3 : 0))));
});

test('a piece that moved, grew or changed its number has another key, and what follows the eye, shines, stands close by or is not known to be broad has none', () => {
  const root = new THREE.Group(), area = new THREE.Group(); root.name = 'desert'; area.name = 'area-x'; area.position.set(2000, 0, 0); root.add(area); const add = (o, name) => { o.name = name; area.add(o); root.updateMatrixWorld(true); if (o.isInstancedMesh) o.computeBoundingSphere(); else o.geometry.computeBoundingSphere(); return o; }, box = () => new THREE.BoxGeometry(4, 4, 4);
  const a = add(new THREE.Mesh(box(), new THREE.MeshBasicMaterial()), 'yard-ground'), was = S.keyOf(a); assert.ok(was); assert.equal(S.keyOf(a), was); a.position.x = 1; root.updateMatrixWorld(true); assert.notEqual(S.keyOf(a), was); a.position.x = 0; root.updateMatrixWorld(true); assert.equal(S.keyOf(a), was);
  a.geometry = new THREE.BoxGeometry(4, 9, 4); a.geometry.computeBoundingSphere(); assert.notEqual(S.keyOf(a), was); const m = add(new THREE.InstancedMesh(box(), new THREE.MeshBasicMaterial(), 3), 'tracker-many'), k = S.keyOf(m); assert.ok(k); m.count = 2; assert.notEqual(S.keyOf(m), k);
  assert.equal(S.keyOf(add(new THREE.Mesh(box(), new THREE.MeshBasicMaterial()), 'wild-bush')), ''); assert.equal(S.keyOf(add(new THREE.Mesh(box(), new THREE.MeshBasicMaterial()), 'ground-glow')), '', 'a lamp too small for the picture it was measured in shines all the same'); assert.equal(S.keyOf(add(new THREE.Mesh(box(), new THREE.MeshBasicMaterial()), '')), '', 'nor may the cells speak of what they do not know'); area.position.x = 90; root.updateMatrixWorld(true); assert.equal(S.keyOf(a), '');
});

test('behind.js puts a piece away in the cells the table names, draws it in the others, and draws everything by a table of another land', async () => {
  const root = new THREE.Group(), camera = new THREE.PerspectiveCamera(), o = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), new THREE.MeshBasicMaterial()); root.name = 'desert'; o.name = 'desert-river-1'; o.position.set(900, 3, 0); root.add(o); root.updateMatrixWorld(true); o.geometry.computeBoundingSphere();
  const places = S.places(), hidden = { [S.keyOf(o)]: places.flatMap(([i], n) => (i > 0 ? [n] : [])) }, shown = async (mark) => { const b = B.createBehind({ at: flat, camera, root, table: async () => S.packed({ mark, places, hidden }) }); await b.find(async () => {}); const out = [32, -32, 32, 90].map((x) => { camera.position.set(x, 1.7, 0); camera.updateMatrixWorld(true); b.before(); return o.layers.isEnabled(0); }); b.dispose(); assert.ok(o.layers.isEnabled(0)); return out; };
  assert.deepEqual(await shown(ends(S.markOf(flat))), [false, true, false, true]); assert.deepEqual(await shown('another'), [true, true, true, true]);
});

test('with a table of this land no sum is done, and what they had found is away from everywhere in the room', async () => {
  const root = new THREE.Group(), camera = new THREE.PerspectiveCamera(), box = (x, name, lies) => { const o = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), new THREE.MeshBasicMaterial()); o.name = name; o.position.set(x, 3, 0); if (lies) o.userData.lies = lies; root.add(o); return o; }; root.name = 'desert';
  const shed = box(900, 'shed'), tile = box(1500, 'desert-land-1-0', [1, 2, 3, 4]), other = box(-900, 'other'); root.updateMatrixWorld(true); const always = [S.wordOf(shed), S.wordOf(tile)]; tile.name = 'desert-land-1-2'; tile.geometry = new THREE.BoxGeometry(1, 1, 1); let asked = 0; const at = () => { asked++; return 0; };
  ends(S.markOf(at)); const once = asked, b = B.createBehind({ at, camera, root, table: async () => S.packed({ mark: ends(S.markOf(flat)), places: S.places(), hidden: {}, always }) }); asked = 0; await b.find(async () => {}); assert.equal(asked, once, 'the land is read for its word and for nothing else');
  for (const x of [-50, 0, 50]) { camera.position.set(x, 1.7, 0); camera.updateMatrixWorld(true); b.before(); assert.deepEqual([shed, tile, other].map((o) => o.layers.isEnabled(0)), [false, false, true]); } b.dispose();
  shed.geometry = new THREE.BoxGeometry(5, 9, 5); assert.notEqual(S.wordOf(shed), always[0]); shed.geometry.attributes.position.array = new Float32Array(0); assert.equal(S.wordOf(shed), '', 'a shape whose numbers are gone');
});

test('the table that ships is of the land that ships', { skip: !fs.existsSync(path.join(__dirname, '../home/world/outside/seen_from.json')) && 'not measured' }, () => {
  const t = JSON.parse(fs.readFileSync(path.join(__dirname, '../home/world/outside/seen_from.json'), 'utf8')); assert.ok(S.opened(t, ends(S.markOf(require('./landfile.js').openedLand().at))), 'after a bake it is measured again: tools/hub-seen.cjs'); assert.ok(Object.keys(t.keys).length > 100);
});
