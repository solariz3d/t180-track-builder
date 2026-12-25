// world-rock.test.js: node --test app/test/world-rock.test.js. The body leaned by its engine (app/home/world/rock.js): the sums, the cut between body and wheels, and what a
// slot's car is shown as while it runs and at rest. The engine is the hub's own (sound/engine.js revs), driven frame by frame.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const FRAME = 1 / 60, TOP = 6000;
const load = async () => ({ ...(await import('../home/world/rock.js')), ...(await import('../home/world/sound/engine.js')), THREE: await import('../vendor/three/build/three.core.js') });
const heardOf = (rpm, state = 'running', kind = 'piston') => ({ rpm, state, top: TOP, kind });

// the engine idling, its foot down for `s`, then up: what the body did, in shares of ROCK
async function blip(s, kind = 'piston') {
  const { makeMotion, revs, ROCK } = await load(), E = revs({ idle: 800, top: TOP }, () => 0.5), M = makeMotion(); E.start(); const out = [];
  const go = (n, note) => { for (let k = 0; k < n; k++) { E.step(FRAME); M.step(FRAME, { rpm: E.rpm, state: E.state, top: TOP, kind }); if (note) out.push({ lean: M.lean / ROCK, nose: M.nose / ROCK, push: M.push }); } };
  go(480, false); E.press(true); go(Math.round(s / FRAME), true); const up = out.length; E.press(false); go(180, true);
  return { up: out.slice(0, up), after: out.slice(up), all: out };
}
const most = (a, k = 'lean') => Math.max(...a.map((o) => o[k])), least = (a, k = 'lean') => Math.min(...a.map((o) => o[k]));

test('the body goes over one way as the revs climb and is thrown the other way as the foot lifts', async () => {
  const r = await blip(0.6); assert.ok(most(r.up) > 0.2, `up ${most(r.up)}`); assert.ok(least(r.after) < -0.2, `lifted ${least(r.after)}`);
});
test('an engine that has just caught stirs the body far less than a rev does', async () => {
  const { makeMotion, revs, ROCK } = await load(), E = revs({ idle: 800, top: TOP }, () => 0.5), M = makeMotion(); let far = 0; E.start(); for (let k = 0; k < 480; k++) { E.step(FRAME); M.step(FRAME, { rpm: E.rpm, state: E.state, top: TOP, kind: 'piston' }); far = Math.max(far, Math.abs(M.lean) / ROCK); }
  const r = await blip(0.8), rev = Math.max(most(r.all), -least(r.all)); assert.ok(far > 0 && far < rev * 0.4, `${far} at the start, ${rev} revved`);
});
test('a big blip throws it further than a small one', async () => {
  const size = (r) => Math.max(most(r.all), -least(r.all)), small = size(await blip(0.1)), big = size(await blip(0.8)); assert.ok(big > small * 1.4, `${big} against ${small}`); assert.ok(small > 0.12, `a small one is still seen (${small})`);
});
test('it never leans past ROCK, whatever the revs do', async () => {
  const { makeMotion, ROCK } = await load(), M = makeMotion(); for (let k = 0; k < 600; k++) { M.step(FRAME, heardOf(k % 14 < 7 ? 0 : TOP * 1.5)); assert.ok(Math.abs(M.lean) <= ROCK && Math.abs(M.nose) <= ROCK, `${M.lean}`); }
});
test('the further the body leans the higher it rises, and at rest it has not risen', async () => {
  const { makeMotion, LIFT, ROCK } = await load(), M = makeMotion(); assert.equal(M.lift, 0); for (let k = 0; k < 300; k++) { M.step(FRAME, heardOf(k % 60 < 30 ? 800 : TOP)); assert.ok(M.lift >= LIFT * (M.lean / ROCK) ** 2 - 1e-9 && M.lift <= LIFT, `${M.lift} at ${M.lean}`); }
});
test('switched off, it comes to rest and says so', async () => {
  const { makeMotion } = await load(), M = makeMotion(); for (let k = 0; k < 60; k++) M.step(FRAME, heardOf(800 + k * 80)); assert.equal(M.still, false); for (let k = 0; k < 300; k++) M.step(FRAME, null); assert.equal(M.still, true); assert.equal(M.lean, 0);
});
test('a jet puts its nose down and strains forward for as long as it is held, and does not roll over', async () => {
  const { makeMotion, ROCK, FEEL } = await load(), M = makeMotion(); for (let k = 0; k < 240; k++) M.step(FRAME, heardOf(TOP, 'running', 'jet')); assert.ok(M.nose < -0.3 * ROCK && M.push > 0.5 * FEEL.jet.push, `${M.nose} ${M.push}`); assert.ok(Math.abs(M.lean) < 0.12 * ROCK, `${M.lean}`);
});
test('an electric car gives a lean with no tremble at a steady speed', async () => {
  const { makeMotion, ROCK } = await load(), M = makeMotion(); let far = 0; for (let k = 0; k < 120; k++) M.step(FRAME, heardOf(0, 'running', 'electric')); for (let k = 0; k < 20; k++) { M.step(FRAME, heardOf(k * 300, 'running', 'electric')); far = Math.max(far, M.lean); } for (let k = 0; k < 240; k++) M.step(FRAME, heardOf(5700, 'running', 'electric')); assert.ok(far > 0.2 * ROCK, `${far}`); assert.ok(Math.abs(M.lean) < 0.01, `${M.lean}`);
});
test('no frame at all, or one with nothing heard, moves nothing', async () => {
  const { makeMotion } = await load(), M = makeMotion(); M.step(0, heardOf(TOP)); M.step(FRAME, null); M.step(FRAME, { rpm: NaN, state: 'running', top: TOP }); assert.equal(M.lean, 0); assert.equal(M.still, true);
});
test('the wheels\' triangles and the body\'s are told apart, none lost', async () => {
  const { splitIndex } = await load(), s = splitIndex(new Uint32Array([0, 1, 2, 3, 4, 5, 2, 1, 0]), new Float32Array([0, 0, 0, 5, 5, 5])); assert.deepEqual([...s.body], [0, 1, 2, 2, 1, 0]); assert.deepEqual([...s.wheels], [3, 4, 5]);
  assert.equal(splitIndex(new Uint16Array(0), new Float32Array(0)).body.length, 0);
});

// a slot with a car of one mesh: a body triangle a metre up and a wheel's on the floor
async function standing() {
  const { THREE, createRock } = await load(), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0.3, 1, 0.8, 0, 1]), 3)); geo.setAttribute('aWheel', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 1]), 1)); geo.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 3, 4, 5]), 1));
  const placed = new THREE.Group(), mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial()), turn = new THREE.Group(); placed.add(mesh); placed.position.set(0, 0.2, 0); turn.add(placed); const o = (x, z) => ({ wheel: { o: [x, 0.3, z] } }); placed.userData.assembly = [o(1, 1), o(-1, 1), o(1, -1), o(-1, -1)];
  const said = { h: null, reduced: false }, sl = { i: 0, turn, placed, size: { fwd: 1 } }, rock = createRock({ THREE, slots: [sl], heard: () => said.h, reduced: () => said.reduced });
  return { THREE, rock, sl, mesh, said, run: (n, h) => { for (let k = 0; k < n; k++) { said.h = typeof h === 'function' ? h(k) : h; rock.step(FRAME); } } };
}
const climb = (k) => heardOf(800 + k * 200);
test('a running car shows its body leaned and its wheels where they stood, and is itself again at rest', async () => {
  const s = await standing(), body = s.rock.body(s.sl), feet = s.sl.turn.getObjectByName('car-feet'); s.run(12, climb);
  assert.equal(s.mesh.visible, false); assert.ok(body.rotation.z > 0.0005, `${body.rotation.z}`); assert.deepEqual(feet.position.toArray(), [0, 0.2, 0]); assert.equal(feet.rotation.z, 0);
  s.run(400, null); assert.equal(s.mesh.visible, true); assert.equal(feet.visible, false); assert.ok(Math.abs(body.rotation.z) < 1e-12 && Math.abs(body.position.y - 0.2) < 1e-12);
});
test('what is hung on body(slot) is in the car\'s own metres and rides with the body', async () => {
  const s = await standing(), lamp = new s.THREE.Object3D(), at = new s.THREE.Vector3(); lamp.position.set(1, 1, 2); s.rock.body(s.sl).add(lamp); s.sl.turn.updateMatrixWorld(true); lamp.getWorldPosition(at); assert.deepEqual(at.toArray().map((v) => +v.toFixed(6)), [1, 1.2, 2]);
  s.run(12, climb); s.sl.turn.updateMatrixWorld(true); lamp.getWorldPosition(at); assert.ok(at.y > 1.2015, `the left side rose to ${at.y}`);
});
test('a car whose engine never ran is given nothing, and reduced motion keeps a running one still', async () => {
  const s = await standing(), n = s.sl.turn.children.length; s.run(10, null); assert.equal(s.sl.turn.children.length, n); s.said.reduced = true; s.run(12, climb); assert.equal(s.mesh.visible, true);
});
test('a car far off, drawn as its copy, shows no body of its own while it rocks', async () => {
  const s = await standing(); s.run(12, climb); s.sl.placed.visible = false; s.run(1, climb(12)); assert.equal(s.sl.turn.getObjectByName('car-feet').visible, false);
});
test('another car put in the slot while the first one rocks is met whole', async () => {
  const s = await standing(), first = s.sl.placed, body = s.rock.body(s.sl); s.run(12, climb); const next = first.clone(); next.children[0].visible = true; next.userData.assembly = first.userData.assembly; next.position.set(0, 0.5, 0); s.sl.placed = next; s.run(1, null); assert.equal(s.mesh.visible, true); assert.equal(s.rock.body(s.sl), body); assert.equal(body.position.y, 0.5);
});
