// world-orbit.test.js: node --test app/test/world-orbit.test.js. The left-drag orbit's state (app/home/world/orbit.js): it rests where a drag
// leaves it, and a car change brings it home first, so the world's glide starts with the orbit at 0 (the pivot never jumps to the new car mid-orbit).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createOrbit, HOME_S } = require('../home/world/orbit.js');

const FRAME = 1 / 60;
// a world stand-in: go(i) asks the orbit; a let-through change starts the glide and records the angle the glide starts with
function world(o = {}) {
  const orb = createOrbit(o), glides = [];
  const goNow = (i) => glides.push({ i, angle: orb.angle() });
  return { orb, glides, go: (i) => { const now = orb.choose(i); if (now !== null) goNow(now); },
    frame: (dt = FRAME) => { const j = orb.step(dt); if (j !== null) goNow(j); },
    drag: (d) => { const j = orb.drag(d); if (j !== null) goNow(j); } };
}

test('a released drag rests where it was left: no frame moves the angle', () => {
  const w = world(); w.drag(-1.52);
  for (let k = 0; k < 120; k++) w.frame();
  assert.equal(w.orb.angle(), -1.52);
});

test('with the orbit at 0, a car change goes at once', () => {
  const w = world(); w.go(3);
  assert.deepEqual(w.glides, [{ i: 3, angle: 0 }]);
});

test('orbited, a car change waits for home, and the glide starts with the orbit at 0', () => {
  const w = world(); w.drag(-1.52); w.go(2);
  assert.equal(w.glides.length, 0, 'the change waits while the orbit goes home');
  assert.ok(w.orb.homing());
  let frames = 0; while (!w.glides.length && frames < 600) { w.frame(); frames++; }
  assert.deepEqual(w.glides, [{ i: 2, angle: 0 }]);
  assert.ok(frames * FRAME >= HOME_S - 1e-9 && frames * FRAME <= HOME_S + FRAME + 1e-9, `home took ${frames} frames for HOME_S ${HOME_S} s`);
  assert.equal(w.orb.homing(), false);
});

test('going home eases: the angle falls without overshoot and without a jump', () => {
  const w = world(); w.drag(1.0); w.go(1);
  let prev = w.orb.angle();
  while (w.orb.homing()) { w.frame(); const a = w.orb.angle(); assert.ok(a <= prev + 1e-12 && a >= 0, `angle ${a} after ${prev}`); assert.ok(prev - a < 0.15, `a step of ${prev - a} rad`); prev = a; }
  assert.equal(w.orb.angle(), 0);
});

test('under reduced motion the orbit snaps to 0 and the change goes at once', () => {
  const w = world({ reduced: () => true }); w.drag(-0.8); w.go(4);
  assert.deepEqual(w.glides, [{ i: 4, angle: 0 }]);
});

test('a second choice while going home replaces the first (a retarget, never a queue)', () => {
  const w = world(); w.drag(0.9); w.go(1); w.frame(); w.go(5);
  for (let k = 0; k < 60; k++) w.frame();
  assert.deepEqual(w.glides, [{ i: 5, angle: 0 }]);
});

test('a drag that starts while going home ends the homing: the change goes from 0, then the next step turns', () => {
  const w = world(); w.drag(-1.2); w.go(6); w.frame();
  w.drag(-0.1);
  assert.deepEqual(w.glides, [{ i: 6, angle: 0 }]);
  assert.equal(w.orb.homing(), false);
  w.drag(-0.1);
  assert.equal(w.orb.angle(), -0.1);
});

test('the refusals name what is wrong', () => {
  assert.throws(() => createOrbit({ homeS: 0 }), /homeS/);
  assert.throws(() => createOrbit({ reduced: true }), /reduced/);
  assert.throws(() => createOrbit().drag(NaN), /angle/);
});
