'use strict';
// app/home/world/room.js: one allowance a frame for everything but the drawing.
const test = require('node:test'), assert = require('node:assert/strict');
const load = () => import('../home/world/room.js');
/** a clock and a screen of `step` ms; frame(drawing) begins a frame at the next step and draws for so long */
async function rig({ step = 2.8, misses = 4 } = {}) {
  const R = await load(); let now = 0, at = 0; const room = R.createRoom({ now: () => now, step: () => step, misses });
  return { R, room, step, spend: (ms) => { now += ms; }, frame(drawing) { at = Math.max(at + step, Math.ceil(now / step) * step); now = at; room.begin(); now += drawing; room.drawn(); return room.left(); } };
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} and not ${b}`);
test('what the drawing leaves of a step is everybody\'s, once: what one uses the next has not', async () => { const r = await rig(); near(r.frame(0.5), 1.7); r.spend(1); near(r.room.left(), 0.7); assert.equal(r.room.has(), true); r.spend(0.8); assert.equal(r.room.has(), false); });
test('nothing begins while the picture is being drawn', async () => { const r = await rig(); r.room.begin(); r.spend(0.1); assert.equal(r.room.has(), false); r.room.drawn(); assert.equal(r.room.has(), true); });
test('a frame with nothing left is let go by, four on end, and the fifth is given up whole: the work gets the step after it', async () => {
  const r = await rig({ misses: 4 }), l = []; for (let i = 0; i < 10; i++) l.push(r.frame(2.3)); assert.deepEqual(l.map((x) => x > 0), [false, false, false, false, true, false, false, false, false, true]); near(l[4], 2 * 2.8 - 0.6 - 2.3); assert.deepEqual(r.room.info(), { frames: 10, by: 8, late: 2, took: {} }); });
test('a frame that has room begins the count anew', async () => { const r = await rig(); for (let i = 0; i < 3; i++) r.frame(2.3); assert.ok(r.frame(0.5) > 0); for (let i = 0; i < 4; i++) assert.equal(r.frame(2.3), 0); assert.ok(r.frame(2.3) > 0); });
test('a drawing longer than a step still leaves what is over of the second', async () => { const r = await rig(); near(r.frame(3), 2 * 2.8 - 0.6 - 3); });
test('on a slow screen the room ends well before the step', async () => { const r = await rig({ step: 16.7 }); near(r.frame(2), 4); });
test('a world that draws nothing has no frames to spoil', async () => { const r = await rig(); r.frame(2.3); assert.equal(r.room.has(), false); r.spend(r.R.STALE + 1); assert.equal(r.room.live(), false); assert.equal(r.room.has(), true); assert.equal(r.room.spare(1), true); });
test('work inside the drawing waits while frames like the last ones have no room, and not for ever', async () => { const r = await rig(); r.frame(0.5); assert.equal(r.room.spare(1), true); for (let i = 0; i < 8; i++) r.frame(2.3); const l = []; for (let i = 0; i < 5; i++) l.push(r.room.spare(1)); assert.deepEqual(l, [false, false, false, false, true]); });
test('who was turned away goes first in the next frame with room, though another asks before it', async () => { const r = await rig(), f = () => { r.frame(0.5); }; f(); assert.equal(r.room.has('places'), true); r.spend(3); assert.equal(r.room.has('shaders'), false); assert.equal(r.room.has('places'), false);
  f(); assert.equal(r.room.has('places'), false); assert.equal(r.room.has('shaders'), true); assert.equal(r.room.has('shaders'), true, 'as often as it asks'); r.spend(3); assert.equal(r.room.has('shaders'), false); f(); assert.equal(r.room.has('places'), true); });
test('who does not come for its turn holds nobody up after that frame', async () => { const r = await rig(); r.frame(2.3); assert.equal(r.room.has('gone'), false); r.frame(0.5); assert.equal(r.room.has('places'), false); r.frame(0.5); assert.equal(r.room.has('places'), true); });
test('it says what it needs', async () => { const { createRoom } = await load(); assert.throws(() => createRoom({ now() {} }), /needs step/); });
