// world-idlecam.test.js: node --test app/test/world-idlecam.test.js. The Showroom's idle cameras: the director (app/home/world/idlecam.js)
// driven frame by frame with no DOM and no GPU. The shot table's own rules, and where a shot's camera stands, are world-idleshots.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createIdle } = require('../home/world/idlecam.js');
const { checkShots, poseOf, measuresOf } = require('../home/world/idleplace.js');
const T = require('../home/world/idleshots.js');

const FRAME = 1 / 60;
const ROOMS = {}; let hubSizes;
// what W.solar.info() gives the cameras (themes/solar_carpark.js)
const infoOf = (S) => ({ rr: S.rr, edge: S.edge, gate: S.gate.a, gapStep: S.lower.step, trees: [1.05, 0.38, -1.64], cols: S.ribs.filter((r) => r.on.length).map((r) => r.a), ramp: { rc: S.spiral.rc, rout: S.spiral.r1, a0: S.spiral.a0, rise: S.deckY } });
test.before(async () => { ({ hubSizes } = await import('../home/world/hub/sizes.js')); ROOMS[7] = infoOf(hubSizes(7)); });
const SUN = Math.atan2(-0.89, -0.41);   // the car park's sun, toward it (themes/solar_carpark.js SUN)
const HUB = { pos: [0, 1.7, 26], dir: [0, -0.04, -1], fov: 32 };
const director = (o = {}) => createIdle({ room: () => ROOMS[7], bay: () => Math.PI / 2, sun: () => SUN, ...o });
const run = (idle, secs, hub = HUB, ex = 1) => { let r = null; for (let i = 0; i < Math.round(secs / FRAME); i++) r = idle.frame(FRAME, hub, ex); return r; };

test('a mistyped distance names its shot and field, and the idle cameras stay off rather than fly a broken shot', () => {
  const bad = T.SHOTS.map((s, i) => (i === 2 ? { ...s, cam: [['room', 0, 'hlaf-3', 1], s.cam[1]] } : s));
  const p = checkShots(bad);
  assert.equal(p.length, 1); assert.match(p[0], /shot 3 .*cam from.*"hlaf-3" is not a distance/);
  const err = console.error; let said = ''; console.error = (m) => { said += m; };
  try { const idle = director({ table: { ...T, SHOTS: bad } }); assert.equal(idle.on, false); idle.start(); assert.equal(run(idle, 1), null); }
  finally { console.error = err; }
  assert.match(said, /idle cameras are off/);
});

test('nothing takes the camera before IDLE_S without input, and the loop starts at IDLE_S', () => {
  const idle = director();
  assert.equal(run(idle, T.IDLE_S - 0.5), null);
  assert.notEqual(run(idle, 1), null);
});

test('an input before IDLE_S starts the clock again', () => {
  const idle = director();
  run(idle, T.IDLE_S - 1); idle.input();
  assert.equal(run(idle, T.IDLE_S - 1), null);
});

test('the loop eases in from the hub\'s camera: its first frame stands where the hub\'s camera stood', () => {
  const idle = director(); idle.start();
  const r = idle.frame(FRAME, HUB, 1);
  assert.ok(Math.hypot(...r.pos.map((x, i) => x - HUB.pos[i])) < 0.01, `first frame ${r.pos} vs ${HUB.pos}`);
});

test('any input glides back to the hub\'s camera and exposure within RETURN_S, then gives the camera back', () => {
  const idle = director(); idle.start(); run(idle, 20);
  idle.input();
  const near = { ...HUB, pos: [...poseOf(T.SHOTS[2], 0.5, { bay: Math.PI / 2, sun: SUN }, measuresOf(ROOMS[7])).pos] };   // a hub pose within CUT_FAR
  let r = null, n = 0; const last = [];
  while (n < Math.ceil(T.RETURN_S / FRAME) + 1) { r = idle.frame(FRAME, near, 1); n++; last.push(r); if (idle.state().state === 'wait') break; }
  assert.equal(idle.state().state, 'wait', `still ${idle.state().state} after ${n} frames`);
  assert.ok(n * FRAME <= T.RETURN_S + FRAME, `took ${(n * FRAME).toFixed(3)} s`);
  assert.deepEqual(r.pos, near.pos); assert.equal(r.exposure, 1);
  assert.equal(idle.frame(FRAME, near, 1), null);
});

test('a return from further than CUT_FAR cuts in one frame', () => {
  const idle = director(); idle.start(); run(idle, 20);
  idle.input();
  const far = { ...HUB, pos: [500, 2, 500] };
  const r = idle.frame(FRAME, far, 1);
  assert.deepEqual(r.pos, far.pos); assert.equal(idle.state().state, 'wait');
});

test('under reduced motion, or in a world with no room measures, the loop never starts', () => {
  for (const idle of [director({ reduced: () => true }), director({ room: () => null })]) { idle.start(); assert.equal(run(idle, T.IDLE_S + 5), null); }
});

