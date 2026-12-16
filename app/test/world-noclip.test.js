// world-noclip.test.js: node --test app/test/world-noclip.test.js. F7, the hub's free camera (app/home/world/noclip.js, over app/camera/cameras.js's
// free camera): F7 off gives back exactly the pose the hub has, a flight's keys never change the car, and a lost key-up does not leave it drifting.
// The world is a stand-in made as world.js makes its frame and its keys: each frame the world places the camera, the orbit (orbit.js, the real one)
// turns it round the chosen car, and a flight lays its pose over that; a key is heard on window in the capture phase by the flight first, and only a
// key it does not take reaches the arrows' glide.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createNoclip, HELD_NET_MS } = require('../home/world/noclip.js');
const { createRig } = require('../camera/cameras.js');
const { createOrbit } = require('../home/world/orbit.js');

const FRAME = 1 / 60;
const CAR = [[0, 0, 0], [12, 0, 4], [24, 0, 8]];   // the cars' places, the chosen one's is the orbit's pivot
const turnY = (p, c, a) => { const x = p[0] - c[0], z = p[2] - c[2], s = Math.sin(a), k = Math.cos(a); return [c[0] + x * k + z * s, p[1], c[2] - x * s + z * k]; };

function world() {
  const orb = createOrbit(), nc = createNoclip({ createRig });
  const camera = { eye: null, target: null };
  let chosen = 0, flying = false;
  const place = () => { const c = CAR[chosen]; camera.eye = [c[0] - 6, 1.8, c[2] - 6]; camera.target = [c[0], 0.6, c[2]]; };   // the world's place(): every frame
  const frame = (dt = FRAME) => {
    const home = orb.step(dt); if (home !== null) chosen = home;
    place();
    const a = orb.angle(), c = CAR[chosen];
    if (a) { camera.eye = turnY(camera.eye, c, a); camera.target = turnY(camera.target, c, a); }
    if (flying) { const fp = nc.frame(dt); camera.eye = fp.eye; camera.target = fp.target; }
    return { eye: camera.eye.slice(), target: camera.target.slice() };
  };
  const go = (i) => { const now = orb.choose(i); if (now !== null) chosen = now; };
  // window, capture: the flight first (world.js flyKey); then the document's glide keys (world.js keys)
  const key = (code, o = {}) => {
    if (flying) { const r = nc.down(code, o); if (r === 'exit') flying = false; if (r) return; }
    else if (code === 'F7' && !o.repeat) { nc.enter(camera.eye, camera.target); flying = true; return; }
    if (code === 'ArrowRight') go((chosen + 1) % CAR.length);
    if (code === 'ArrowLeft') go((chosen + CAR.length - 1) % CAR.length);
  };
  const keyUp = (code, o = {}) => { if (flying) nc.up(code, o); };
  return { orb, nc, frame, key, keyUp, go, chosen: () => chosen, flying: () => flying };
}

const fly = (w, frames) => { w.key('KeyW'); w.key('KeyD'); w.nc.look(120, -40); for (let k = 0; k < frames; k++) w.frame(); w.keyUp('KeyW'); w.keyUp('KeyD'); };

test('F7 off gives back the exact pose the hub had: with the orbit at rest, and with it orbited and resting where the drag left it', () => {
  for (const angle of [0, -1.37]) {
    const w = world(); if (angle) w.orb.drag(angle);
    for (let k = 0; k < 30; k++) w.frame();
    const before = w.frame();
    w.key('F7');
    const first = w.frame();
    for (let i = 0; i < 3; i++) {
      assert.ok(Math.abs(first.eye[i] - before.eye[i]) < 1e-9, `the flight starts where the hub's camera is (eye ${first.eye} against ${before.eye})`);
      assert.ok(Math.abs(first.target[i] - first.eye[i] - (before.target[i] - before.eye[i]) / Math.hypot(...before.target.map((v, j) => v - before.eye[j]))) < 1e-9, 'and looks the same way');
    }
    fly(w, 90);
    const flown = w.frame();
    assert.notDeepEqual(flown.eye, before.eye, 'the flight moved the camera (else the check below proves nothing)');
    w.key('F7');
    assert.equal(w.flying(), false);
    assert.deepEqual(w.frame(), before, `orbit ${angle}: the first frame after the flight is the hub's pose, exactly`);
  }
});

test('F7 off mid-orbit (a car change bringing the orbit home under the flight) gives back the pose the hub has now, as a hub that never flew has it', () => {
  const a = world(), b = world();   // the same hub, one of them flying
  for (const w of [a, b]) { w.orb.drag(1.1); w.frame(); }
  a.key('F7');
  for (const w of [a, b]) w.go(2);   // a car chosen in the panel while flying: the orbit goes home, then the car changes
  for (let k = 0; k < 5; k++) { a.frame(); b.frame(); }
  assert.ok(a.orb.homing() && b.orb.homing(), 'mid-orbit: still going home');
  a.key('Escape');
  assert.equal(a.flying(), false, 'Esc ends the flight too');
  assert.deepEqual(a.frame(), b.frame());
  for (let k = 0; k < 60; k++) assert.deepEqual(a.frame(), b.frame());
  assert.equal(a.chosen(), 2);
});

test('while flying, the arrows and W A S D do not change the chosen car; after F7 the arrows do again', () => {
  const w = world(); w.frame();
  w.key('ArrowRight'); assert.equal(w.chosen(), 1, 'the stand-in glides on an arrow (else the check below proves nothing)');
  w.key('F7');
  for (const code of ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD']) {
    assert.equal(w.nc.down(code, {}), true, `${code} is the flight's while flying (world.js swallows it)`);
    w.key(code); w.frame();
    w.key(code, { repeat: true }); w.frame(); w.keyUp(code);
  }
  assert.equal(w.chosen(), 1, 'no key changed the car while flying');
  w.key('F7'); w.key('ArrowRight');
  assert.equal(w.chosen(), 2);
});

test('a lost key-up does not leave the camera drifting: with no keydown for the net\'s time it stops; a key really held (repeating) flies on', () => {
  const w = world(); w.frame(); w.key('F7');
  w.key('KeyW');   // its key-up never comes, and no repeat either
  let p = w.frame().eye, moved = 0, still = 0;
  for (let k = 0; k < Math.ceil((HELD_NET_MS / 1000 + 1) / FRAME); k++) { const q = w.frame().eye; if (q.some((v, i) => v !== p[i])) moved = k; p = q; }
  assert.ok(moved > 0, 'it flew while the key was held');
  assert.ok(moved * FRAME <= HELD_NET_MS / 1000 + 2 * FRAME, `it stopped within the net (${HELD_NET_MS} ms), at ${(moved * FRAME).toFixed(2)} s`);
  for (let k = 0; k < 120; k++) { const q = w.frame().eye; assert.deepEqual(q, p, 'and stays stopped'); still++; }
  assert.equal(still, 120);

  const h = world(); h.frame(); h.key('F7'); h.key('KeyW');
  let last = h.frame().eye, frames = 0;
  for (; frames * FRAME < HELD_NET_MS / 1000 + 1; frames++) { if (frames % 2 === 0) h.key('KeyW', { repeat: true }); last = h.frame().eye; }
  const next = h.frame().eye;
  assert.notDeepEqual(next, last, 'a key the OS keeps repeating is still flying after the net\'s time');

  const b = world(); b.frame(); b.key('F7'); b.key('KeyW'); b.frame(); b.nc.letGo();   // the window lost focus
  const at = b.frame().eye; assert.deepEqual(b.frame().eye, at, 'letGo (blur) stops it at once');
});

test('createNoclip refuses without the builder\'s free camera, and enter refuses a pose that is not one', () => {
  assert.throws(() => createNoclip({}), /createRig/);
  const nc = createNoclip({ createRig });
  assert.throws(() => nc.enter([0, 1], [0, 0, 1]), /eye and a target/);
  assert.throws(() => nc.enter([0, 1, NaN], [0, 0, 1]), /eye and a target/);
  assert.equal(nc.down('KeyW', {}), false, 'off, no key is the flight\'s');
  assert.equal(nc.frame(FRAME), null);
});
