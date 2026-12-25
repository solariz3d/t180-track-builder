// world-turn.test.js: node --test app/test/world-turn.test.js. The chosen car's turn (app/home/world/turn.js, L361 A): the right-drag eases to its
// target (his 14:52: "the single pixel move of the right click turn is too jagged"), and the fling starts from the drawn angle. Driven frame by frame
// with a fake clock, as world.js's tick drives it.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createTurn, createTables, TURN } = require('../home/world/turn.js');

const FRAME = 1 / 144;   // s: his display's frame
// run frames of FRAME from (angle, now ms); -> { angle, now, angles }
function frames(t, angle, now, n) {
  const angles = [];
  for (let i = 0; i < n; i++) { now += FRAME * 1000; angle = t.step(angle, FRAME, now); angles.push(angle); }
  return { angle, now, angles };
}

test('a one-pixel drag moves the drawn angle by less than the full step in its first frame, and reaches it within 0.2 s', () => {
  const t = createTurn(), a0 = 1;
  t.down(a0, 0); t.move(1, 1);
  const r = frames(t, a0, 1, Math.ceil(0.2 / FRAME)), step = TURN.RAD_PER_PX;
  assert.ok(r.angles[0] - a0 > 0 && r.angles[0] - a0 < step * 0.5, `first frame moved ${r.angles[0] - a0} of ${step}`);
  assert.ok(Math.abs(r.angle - (a0 + step)) < step * 0.01, `after 0.2 s the angle is within 1 % of the step (off by ${r.angle - (a0 + step)})`);
  for (let i = 1; i < r.angles.length; i++) assert.ok(r.angles[i] >= r.angles[i - 1], 'the ease never turns back');
});

test('the drag is not laggy: half the step is drawn within 40 ms (TAU_DRAG)', () => {
  const t = createTurn(); t.down(0, 0); t.move(10, 0);
  const r = frames(t, 0, 0, Math.round(0.04 / FRAME));
  assert.ok(r.angle > 10 * TURN.RAD_PER_PX * 0.5, `drawn ${r.angle} of ${10 * TURN.RAD_PER_PX} after 40 ms`);
});

test('the step does not depend on the frame rate: 60 and 144 Hz reach the same angle at the same time', () => {
  const at = (hz) => { const t = createTurn(); t.down(0, 0); t.move(5, 0); let a = 0; for (let i = 0; i < hz / 12; i++) a = t.step(a, 1 / hz, (i + 1) * 1000 / hz); return a; };
  assert.ok(Math.abs(at(60) - at(144)) < 1e-9, `${at(60)} at 60 Hz, ${at(144)} at 144 Hz`);
});

test('a release flings from the drawn angle: the next frame continues from where the car is drawn, at the drag\'s speed', () => {
  const t = createTurn(); let a = 0, now = 0;
  t.down(a, now);
  for (let i = 0; i < 30; i++) { t.move(3, now); now += FRAME * 1000; a = t.step(a, FRAME, now); }   // a steady drag, 3 px a frame
  const drawn = a, target = t.state().target;
  assert.ok(target - drawn > 0.001, 'the drawn angle trails the target when released (else this row proves nothing)');
  t.up(drawn, now);
  const v = t.state().v, next = t.step(drawn, FRAME, now + FRAME * 1000);
  assert.ok(Math.abs(v - 3 * TURN.RAD_PER_PX / FRAME) / (3 * TURN.RAD_PER_PX / FRAME) < 0.05, `the fling's speed ${v} is the drag's (${3 * TURN.RAD_PER_PX / FRAME})`);
  assert.ok(next > drawn && next - drawn < v * FRAME * 1.01, `the first frame after release moves on from the drawn angle by one frame's fling (${next - drawn}), never to the target`);
});

test('a release after the mouse held still 60 ms or more goes back to the slow turn', () => {
  const t = createTurn(); let a = 0;
  t.down(a, 0); t.move(20, 0);
  const r = frames(t, a, 0, Math.ceil(0.08 / FRAME));
  t.up(r.angle, r.now);
  assert.equal(t.state().v, TURN.BASE);
});

test('under reduced motion the drawn angle is the target at once, and the slow turn is still', () => {
  const t = createTurn({ reduced: () => true });
  t.down(0, 0); t.move(1, 1);
  assert.equal(t.step(0, FRAME, 10), TURN.RAD_PER_PX);
  t.up(TURN.RAD_PER_PX, 200);
  const r = frames(t, TURN.RAD_PER_PX, 200, 2000);
  assert.ok(Math.abs(r.angle - r.angles[r.angles.length - 2]) < 1e-9, 'no slow turn under reduced motion');
});

test('with no drag the car turns slowly at BASE, and a move with no drag changes nothing', () => {
  const t = createTurn(); t.move(50, 0);
  assert.equal(t.state().target, 0);
  assert.ok(Math.abs(t.step(0, 1, 1000) - TURN.BASE) < 1e-12);
});

test('another car chosen mid-drag: the drag carries on from that car\'s own angle, never jumping it to the old car\'s target', () => {
  const t = createTurn(); t.down(0, 0); t.move(100, 0);
  t.chose(2, 10);
  assert.equal(t.state().target, 2);
  t.move(1, 11);
  const r = frames(t, 2, 11, 200);
  assert.ok(Math.abs(r.angle - (2 + TURN.RAD_PER_PX)) < 1e-6, `moved from the new car's angle by one pixel's step (${r.angle})`);
});

test('the refusals name what is wrong', () => {
  assert.throws(() => createTurn({ reduced: 1 }), /reduced must be a function/);
  const t = createTurn(); t.down(0, 0);
  assert.throws(() => t.move(NaN, 0), /px must be a finite number/);
  assert.throws(() => t.step(0, Infinity, 0), /dt must be a finite number/);
  assert.throws(() => t.down(undefined, 0), /angle must be a finite number/);
});

test('baseAt sets the slow turn: with no drag the car turns at baseAt(now), eases between rates, and can go straight or the other way (his 18:17)', () => {
  let rate = -0.5; const t = createTurn({ baseAt: () => rate });
  let a = 0, now = 0; for (let i = 0; i < 600; i++) { now += 1000 / 60; a = t.step(a, 1 / 60, now); }
  assert.ok(Math.abs(t.state().v - -0.5) < 1e-3, `turns the other way at -0.5 rad/s, got ${t.state().v}`);
  rate = 0; const v0 = t.state().v; now += 1000 / 60; t.step(a, 1 / 60, now);
  assert.ok(t.state().v > v0 && t.state().v < 0, 'a change of rate eases, it does not snap');
  for (let i = 0; i < 600; i++) { now += 1000 / 60; a = t.step(a, 1 / 60, now); }
  assert.ok(Math.abs(t.state().v) < 1e-3, 'and settles straight at 0');
});

test('baseAt must be a function, and a non-finite rate from it is refused', () => {
  assert.throws(() => createTurn({ baseAt: 3 }), /baseAt must be a function/);
  const t = createTurn({ baseAt: () => NaN }); assert.throws(() => t.step(0, 1 / 60, 16), /baseAt gave NaN/);
});

const cars = (n) => Array.from({ length: n }, (_, i) => ({ angle: i, turn: { rotation: { y: i } }, sg: { position: { x: 1, z: 0 }, rotation: { y: 0 } } }));
const play = (t, secs, stop) => { for (let i = 0; i < secs * 60; i++) t.step(1 / 60, i * 1000 / 60, stop); };
test('all the cars turn at the slow rate, each on from its own angle', () => {
  const slots = cars(4); play(createTables({ slots, chosen: () => 1, turner: createTurn() }), 5);
  slots.forEach((s, i) => assert.ok(Math.abs(s.turn.rotation.y - i - 5 * TURN.BASE) < 1e-6, `car ${i} at ${s.turn.rotation.y}`));
});
test('the hand turns the chosen car alone', () => {
  const slots = cars(3), turner = createTurn(), t = createTables({ slots, chosen: () => 1, turner }); turner.down(1, 0); turner.move(500, 0); play(t, 2);
  assert.ok(Math.abs(slots[1].angle - (1 + 500 * TURN.RAD_PER_PX)) < 1e-3); for (const i of [0, 2]) assert.ok(Math.abs(slots[i].angle - i - 2 * TURN.BASE) < 1e-6);
});
test('they all stand while he walks, and under reduced motion, from the first frame', () => {
  for (const [o, stop] of [[{}, true], [{ reduced: () => true }, false]]) { const slots = cars(3); play(createTables({ slots, chosen: () => 1, turner: createTurn({ reduced: o.reduced }), ...o }), 2, stop); assert.deepEqual(slots.map((s) => s.angle), [0, 1, 2]); }
});
test('another car chosen: neither the old one nor the new one jumps', () => {
  const slots = cars(3); let on = 0; const t = createTables({ slots, chosen: () => on, turner: createTurn() }); play(t, 1); on = 2; const was = slots.map((s) => s.angle); t.step(1 / 60, 1001);
  slots.forEach((s, i) => assert.ok(Math.abs(s.angle - was[i] - TURN.BASE / 60) < 1e-9));
});
test('a world that turns its other cars itself is left to it', () => { const slots = cars(3); play(createTables({ slots, chosen: () => 1, turner: createTurn(), all: false }), 1); assert.deepEqual([slots[0].angle, slots[2].angle], [0, 2]); });
