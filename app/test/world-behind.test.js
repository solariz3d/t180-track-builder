'use strict';
// What the rock hides from the hub (app/home/world/outside/behind.js) is held to the land itself: lines from many eyes in the hub's room to many points of a thing called hidden.
const test = require('node:test'), assert = require('node:assert/strict');
const L = require('../home/world/outside/land.js'), { landBytes } = require('./landfile.js');
const land = L.parseLand(landBytes()), load = () => import('../home/world/outside/behind.js'), roll = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
const whole = (it) => { for (;;) { const s = it.next(); if (s.done) return s.value; } };
let made = null; const tables = async () => { const B = await load(); if (!made) made = B.cellsOf(B.ROOM).map((cell) => whole(B.skyline({ at: land.at, cell }))); return { B: { ...B, isBehind: (T, foot) => T.every((t) => B.isBehind(t, foot)) }, T: made }; };
const blocked = (e, p) => { const d = Math.hypot(p[0] - e[0], p[2] - e[2]), n = Math.ceil(d / 5); for (let i = 1; i < n; i++) { const t = i / n; if (land.at(e[0] + (p[0] - e[0]) * t, e[2] + (p[2] - e[2]) * t) > e[1] + (p[1] - e[1]) * t) return true; } return false; };

test('no point of a thing called hidden is in sight from anywhere in the hub', async (t) => {
  const { B, T } = await tables(), r = roll(5); let said = 0;
  for (let k = 0; k < 1500; k++) { const a = r() * 7, d = 400 + r() * 6500, x = d * Math.cos(a), z = d * Math.sin(a), w = 5 + r() * 60, tall = r() * r() * 80, y = land.at(x, z), top = y + tall;
    if (!B.isBehind(T, B.footOf([[x - w, z - w, x + w, z + w, top]]))) continue; said++;
    for (let i = 0; i < 25; i++) { const b = r() * 7, q = Math.sqrt(r()) * B.ROOM.r, e = [q * Math.cos(b), 0.3 + r() * (B.ROOM.y - 0.3), q * Math.sin(b)], p = [x + (r() * 2 - 1) * w, y + r() * tall, z + (r() * 2 - 1) * w]; assert.ok(blocked(e, p), `from ${e.map((v) => v.toFixed(1))} the point ${p.map((v) => v.toFixed(1))} is in sight`); } }
  t.diagnostic(`${said} of 1500 called hidden`); assert.ok(said > 150, 'too few to say anything');
});

test('open ground before the rock, and a thing taller than it, are not called hidden', async () => {
  const { B, T } = await tables(); assert.equal(B.isBehind(T, B.footOf([[290, 290, 310, 310, 2]])), false);
  const far = [-598, -5095, -578, -5075]; assert.equal(B.isBehind(T, B.footOf([[...far, 20]])), true); assert.equal(B.isBehind(T, B.footOf([[...far, 2500]])), false); assert.equal(B.isBehind(T, B.footOf([])), false, 'a thing nothing is known of');
});

test('a hidden thing is away only while the hub\'s camera draws from inside the hub, and one that moves is let go', async () => {
  const THREE = await import('../vendor/three/build/three.webgpu.js'), { B } = await tables(), root = new THREE.Group(), box = (x, z, name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial()); m.position.set(x, land.at(x, z) + 5, z); m.name = name; root.add(m); return m; };
  const hid = box(-588, -5085, 'hid'), goes = box(-560, -5085, 'goes'), seen = box(300, 300, 'seen'), wild = box(-600, -5085, 'wild-bush'), camera = new THREE.PerspectiveCamera(), behind = B.createBehind({ at: land.at, camera, root }); hid.layers.enable(9);
  await behind.find(async () => {}); assert.deepEqual(behind.state().names, ['hid', 'goes']); const drawn = () => [hid, goes, seen, wild].map((o) => o.layers.isEnabled(0));
  camera.position.set(30, 1.7, 0); camera.updateMatrixWorld(true); behind.before(); assert.deepEqual(drawn(), [false, false, true, true]); assert.ok(hid.layers.isEnabled(9)); behind.after(); assert.deepEqual(drawn(), [true, true, true, true], 'another camera draws'); behind.before(); behind.before(); assert.deepEqual(drawn(), [false, false, true, true]);
  camera.position.set(80, 1.7, 0); camera.updateMatrixWorld(true); behind.before(); assert.deepEqual(drawn(), [true, true, true, true], 'the eye is outside');
  camera.position.set(30, 1.7, 0); camera.updateMatrixWorld(true); behind.before(); goes.position.x += 3; root.updateMatrixWorld(true); behind.before(); assert.deepEqual(drawn(), [false, true, true, true], 'it moved'); hid.geometry = new THREE.BoxGeometry(10, 2000, 10); behind.before(); assert.ok(hid.layers.isEnabled(0), 'another shape'); behind.dispose(); assert.deepEqual(drawn(), [true, true, true, true]);
});

test('no piece of the land itself that shows from the hub is put away, with its points let go of', async (t) => {
  const THREE = await import('../vendor/three/build/three.webgpu.js'), { drawTiles } = await import('../home/world/outside/landdraw.js'), { B } = await tables(), mat = new THREE.MeshBasicMaterial(), { group } = drawTiles({ land, mat, mouthMat: mat, mouths: [] }), root = new THREE.Group(), behind = B.createBehind({ at: land.at, camera: new THREE.PerspectiveCamera(), root });
  // one side of the land, and its points let go of, as the page does once the card has them (letgo.js): what is left is the shape's own box
  for (const o of [...group.children]) if (Math.abs(o.position.x) < 2600 && o.position.z > 0 && o.position.z < 3300) root.add(o); const lots = new Set(); root.children.forEach((o) => lots.add(o.geometry.attributes.position)); for (const a of lots) a.array = new a.array.constructor(0);
  await behind.find(async () => {}); const names = new Set(behind.state().names), r = roll(9); let said = 0;
  for (const q of land.tiles) for (const n of [0, 1, 2]) { if (!names.has(`desert-land-${q.x0}_${q.z0}-${n}`)) continue; said++;
    for (let i = 0; i < 12; i++) { const b = r() * 7, d = Math.sqrt(r()) * B.ROOM.r, e = [d * Math.cos(b), 0.3 + r() * (B.ROOM.y - 0.3), d * Math.sin(b)], x = q.x0 + r() * q.size, z = q.z0 + r() * q.size; assert.ok(blocked(e, [x, land.at(x, z) + 0.5, z]), `tile ${q.x0}_${q.z0}-${n} shows from ${e.map((v) => v.toFixed(1))}`); } }
  t.diagnostic(`${said} pieces of ${root.children.length} put away`); assert.ok(said > 20);
});
