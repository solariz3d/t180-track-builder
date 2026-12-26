'use strict';
// world-shotsees.test.js: node --test app/test/world-shotsees.test.js. What an idle shot never sees is away while the camera is on that shot's way, and at no other moment (app/home/world/outside/shotsees.js).
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
let S, W, THREE; test.before(async () => { globalThis.self = globalThis; S = await import('../home/world/outside/shotsees.js'); W = await import('../home/world/outside/seen.js'); THREE = await import('../vendor/three/build/three.webgpu.js'); });
const ends = (it) => { for (;;) { const s = it.next(); if (s.done) return s.value; } }, flat = () => 0, FILE = path.join(__dirname, '../home/world/outside/shotsees.json');

// a world of two sheds; the shot goes from x 0 to x 10 at z 100, looking along -z, and never sees the first
const world = async ({ mark = null, wide = 16 / 9, room = 'big' } = {}) => {
  const root = new THREE.Group(), camera = new THREE.PerspectiveCamera(30, 16 / 9), by = new THREE.PerspectiveCamera(); root.name = 'desert'; let held = null;
  const [never, seen, far] = ['a', 'b', 'c'].map((n, i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), new THREE.MeshBasicMaterial()); o.name = n; o.position.set(900 * i, 3, 0); root.add(o); return o; }); root.updateMatrixWorld(true); by.position.set(5, 2, 100);
  const table = S.packed({ mark: mark || ends(W.markOf(flat)), room: 'big', wide, shots: { one: { mid: [5, 2, 100], fov: 30, way: [[0, 2, 100, 0, 0, -1], [10, 2, 100, 0, 0, -1]], never: [W.wordOf(never), W.wordOf(far), 'unheard-of'], less: [W.wordOf(far)] } } });
  const s = S.createShotSees({ at: flat, camera, root, room: () => room, table: async () => JSON.parse(JSON.stringify(table)), eye: () => held, say: () => {} }); await s.find(async () => {});
  const at = (x, z = 100, turn = 0, fov = 30, aspect = 16 / 9) => { camera.position.set(x, 2, z); camera.rotation.set(0, turn, 0); camera.fov = fov; camera.aspect = aspect; camera.updateMatrixWorld(true); s.before(); return never.layers.isEnabled(0); };
  return { s, never, seen, far, camera, by, at, root, hold: (yes) => { held = yes ? by : null; } };
};

test('on the shot\'s way what it never sees is away, from its first frame to its last, and the rest is there', async () => { const w = await world(); w.hold(true); for (const x of [0, 3.3, 10]) assert.equal(w.at(x), false); assert.ok(w.seen.layers.isEnabled(0)); });
test('all is there once no shot holds the eye', async () => { const w = await world(); w.hold(true); w.at(3); w.hold(false); assert.equal(w.at(3), true); });
test('all is there while the camera is off the shot\'s way, or looks another way', async () => { const w = await world(); w.hold(true); assert.equal(w.at(3, 101), true); assert.equal(w.at(12), true); assert.equal(w.at(3, 100, 0.1), true); assert.equal(w.at(3), false); });
test('all is there in a picture wider or taller than the one that was measured', async () => { const w = await world(); w.hold(true); assert.equal(w.at(3, 100, 0, 30, 2.4), true); assert.equal(w.at(3, 100, 0, 40), true); assert.equal(w.at(3, 100, 0, 30, 1.2), false); });
test('another camera, a shadow\'s or a mirror\'s, finds all of it', async () => { const w = await world(); w.hold(true); w.at(3); w.s.after(); assert.ok(w.never.layers.isEnabled(0)); assert.equal(w.at(3.1), false); });
test('a piece that has moved is drawn', async () => { const w = await world(); w.hold(true); w.at(3); w.never.position.x = 2; w.root.updateMatrixWorld(true); assert.equal(w.at(4), true); });
test('a shot that stands elsewhere than when it was measured has no list', async () => { const w = await world(); w.by.position.x = 5.5; w.hold(true); assert.equal(w.at(3), true); });
test('in a hub of another size only what the land and the places hide is away', async () => { const w = await world({ room: 'small' }); w.hold(true); assert.equal(w.at(3), true); assert.equal(w.far.layers.isEnabled(0), false); });
test('lists of another land are not used', async () => { const w = await world({ mark: 'another' }); w.hold(true); assert.equal(w.at(3), true); });
test('no table at all leaves everything drawn', async () => { const camera = new THREE.PerspectiveCamera(), said = [], s = S.createShotSees({ at: flat, camera, root: new THREE.Group(), room: () => '', table: async () => { throw new Error('gone'); }, eye: () => camera, say: (t) => said.push(t) }); await s.find(async () => {}); assert.equal(s.before(), false); assert.equal(said.length, 1); });

test('the lists that ship are of the land that ships, and their shots stand where the table of shots says', { skip: !fs.existsSync(FILE) && 'not measured' }, () => {
  const t = JSON.parse(fs.readFileSync(FILE, 'utf8')); assert.ok(S.opened(t, ends(W.markOf(require('./landfile.js').openedLand().at))), 'after a bake they are measured again: tools/shot-sees.cjs');
  const names = new Set(require('../home/world/idleshots.js').SHOTS.map((s) => s.name)); for (const n of Object.keys(t.shots)) assert.ok(names.has(n), `${n} is no shot any more`); assert.ok(Object.keys(t.shots).length > 30);
});
