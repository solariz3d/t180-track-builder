// Tests for src/validate/flight.js: the flight model fitted on his no-jack flights (the aero as a force along the body's
// normal that grows with speed squared and with how far the nose sits under the path), the jack as a kick at the lip, the
// jump window from that model, and the plan in the air (yaw toward a turn near touch-down, brake when it is nearer).
// node --test, no dependencies.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const F = require('../src/validate/flight.js');
const J = require('../src/validate/jumps.js');
const { G } = require('../src/validate/limits.js');

const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg || ''} ${a} vs ${b}`);
const deg = (d) => d * Math.PI / 180;
const NO_AERO = { ...F.FLIGHT, k0: 0, k1: 0, thrustG: 0, forwardG: 0 };
const straight = (D, dh, landDeg, length = 150) => [{ x: D, y: dh }, { x: D + length, y: dh + length * Math.tan(deg(landDeg)) }];

// ---- the forward model

test('with the aero switched off the flight is the plain projectile: it touches down where jumps.js\'s 1 g parabola meets the road', () => {
  const v = 120, th = deg(8), road = straight(100, -3, 0, 600);   // at 1 g it carries about 420 m
  const f = F.fly({ ...F.lipState({ v, thetaRad: th }), alpha: 3, landingRoad: road, constants: NO_AERO });
  // the 1 g parabola y = x·tanθ − g·x²/(2v²cos²θ) meets y = −3 at the larger root
  const k = G / (2 * v * v * Math.cos(th) ** 2), x = (Math.tan(th) + Math.sqrt(Math.tan(th) ** 2 + 4 * k * 3)) / (2 * k);
  close(f.touchdown.x, x, 0.05, 'touch-down x');
  close(J.flightY(f.touchdown.x, v, th, 1), -3, 0.01, 'jumps.js agrees at that x');
  close(f.touchdown.t, x / (v * Math.cos(th)), 0.001, 'time = x / horizontal speed');
});

test('the fall at a level path and a level-to-path body is 1 g plus the normal law: 1 + (v/150)²·(k0 + k1·alpha)', () => {
  for (const [v, a] of [[150, 0], [150, 4], [125, 2.5], [170, 6]]) close(F.fallG(v, a), 1 + (v / 150) ** 2 * (F.FLIGHT.k0 + F.FLIGHT.k1 * a), 1e-12);
  assert.ok(F.fallG(150, 5) > F.fallG(150, 1), 'more nose under the path pulls down harder');
  assert.ok(F.fallG(170, 3) > F.fallG(130, 3), 'faster pulls down harder');
});

test('his no-jack flight N2-3 #3, flown from its lip at its own held attitude, comes down at his 1.64 s (fit flight)', () => {
  // lip: horizontal 152.9 m/s, path +11.5°, landing 6.47 m under the lip; held attitude 2.54° (equivalent, from his flight)
  const vh = 550.4 / 3.6, vy = vh * Math.tan(deg(11.5));
  const f = F.fly({ vh, vy, alpha: 2.54, landingRoad: [{ x: 0, y: -6.47 }, { x: 400, y: -6.47 }] });
  close(f.touchdown.t, 1.64, 0.03, 'air time');
  // (not its top: held at one attitude it tops out about 1.2 m over his 10.08 m; he flies nose-down early, nose-up late)
});

test('a landing above anything the flight reaches is never touched: no touch-down, not clear', () => {
  const f = F.fly({ vh: 120, vy: 10, alpha: 3, landingRoad: straight(100, 30, 0) });
  assert.strictEqual(f.touchdown, null);
  assert.strictEqual(f.clear, false);
});

test('a flight that falls under the landing lip before reaching it is not clear, and has no touch-down on the road', () => {
  const f = F.fly({ vh: 80, vy: 2, alpha: 3, landingRoad: straight(150, 0, -10) });
  assert.strictEqual(f.clear, false);
  assert.strictEqual(f.touchdown, null);
});

test('fly refuses a lip state or attitude that is not a number, and a car going backwards or nowhere', () => {
  const road = straight(100, 0, 0);
  assert.throws(() => F.fly({ vh: 0, vy: 5, alpha: 3, landingRoad: road }), /horizontal speed/);
  assert.throws(() => F.fly({ vh: -50, vy: 5, alpha: 3, landingRoad: road }), /horizontal speed/);
  assert.throws(() => F.fly({ vh: 100, vy: NaN, alpha: 3, landingRoad: road }), /vertical speed/);
  assert.throws(() => F.fly({ vh: 100, vy: 5, alpha: NaN, landingRoad: road }), /attitude/);
  assert.throws(() => F.fly({ vh: 100, vy: 5, alpha: 3, landingRoad: [] }), /landing road/);
});

// ---- the jack: one kick at the lip

test('the jack adds its kick to the ramp\'s vertical speed at the lip and leaves the horizontal speed alone', () => {
  const s0 = F.lipState({ v: 125, thetaRad: deg(7.5) }), s1 = F.lipState({ v: 125, thetaRad: deg(7.5), kick: 5 });
  close(s0.vh, 125 * Math.cos(deg(7.5)), 1e-12); close(s0.vy, 125 * Math.sin(deg(7.5)), 1e-12);
  close(s1.vh, s0.vh, 1e-12); close(s1.vy, s0.vy + 5, 1e-12);
});

test('lipState refuses a negative kick or a speed that is not positive', () => {
  assert.throws(() => F.lipState({ v: 125, thetaRad: 0.1, kick: -1 }), /kick/);
  assert.throws(() => F.lipState({ v: 0, thetaRad: 0.1 }), /speed/);
});

// ---- the window

test('the window is a speed interval; the robust one (every attitude in the band lands) sits inside the reachable one (some attitude lands)', () => {
  const w = F.jumpWindow({ D: 120, dh: -2, thetaRad: deg(8), landingRoad: straight(120, -2, -6) });
  assert.ok(w.reachable && w.robust, JSON.stringify(w));
  assert.ok(w.reachable.min <= w.robust.min && w.robust.max <= w.reachable.max, JSON.stringify(w));
  assert.ok(w.robust.min < w.robust.max);
  // at the robust window's middle, both ends of the band touch down on the road
  const mid = (w.robust.min + w.robust.max) / 2;
  for (const a of F.FLIGHT.alphaBand) assert.ok(F.fly({ ...F.lipState({ v: mid, thetaRad: deg(8) }), alpha: a, landingRoad: straight(120, -2, -6) }).touchdown);
});

test('the kick opens a window that the bare ramp does not: a lip pointing under the landing', () => {
  // the aero grows with v², so the most a kick k can lift the flight at the landing lip is ½k²/g + D·tanθ − ½·g·c·D²
  // (c = (k0 + k1·alpha) / vref²): about 1.8 m for a 6 m/s kick over a 30 m gap
  const args = { D: 30, dh: 1, thetaRad: deg(1), landingRoad: straight(30, 1, -8) };
  const bare = F.jumpWindow(args), kicked = F.jumpWindow({ ...args, kick: 6 });
  assert.strictEqual(bare.reachable, null);
  assert.match(bare.why, /no take-off speed/);
  assert.ok(kicked.reachable, JSON.stringify(kicked));
});

test('jumpWindow refuses a gap that is not positive', () => {
  assert.throws(() => F.jumpWindow({ D: 0, dh: 0, thetaRad: 0.1, landingRoad: straight(1, 0, 0) }), /gap must be positive/);
});

// ---- the plan in the air (Ruled 12:3x (c′) and (d))

test('a turn within 150 m of touch-down: land yawed toward it; past 150 m: no yaw', () => {
  assert.deepStrictEqual(F.airPlan({ turnAfterTouchdownM: 150, turnDir: 'left' }).yaw, 'left');
  assert.deepStrictEqual(F.airPlan({ turnAfterTouchdownM: 40, turnDir: 'right' }).yaw, 'right');
  assert.strictEqual(F.airPlan({ turnAfterTouchdownM: 150.5, turnDir: 'left' }).yaw, null);
  assert.strictEqual(F.airPlan({ turnAfterTouchdownM: null }).yaw, null, 'no turn ahead');
});

test('brake in the air when the next turn is within 100 m of touch-down, and not otherwise', () => {
  assert.strictEqual(F.airPlan({ turnAfterTouchdownM: 100, turnDir: 'left' }).brakeInAir, true);
  assert.strictEqual(F.airPlan({ turnAfterTouchdownM: 60, turnDir: 'right' }).brakeInAir, true);
  assert.strictEqual(F.airPlan({ turnAfterTouchdownM: 100.5, turnDir: 'left' }).brakeInAir, false);
  assert.strictEqual(F.airPlan({ turnAfterTouchdownM: null }).brakeInAir, false);
});

test('airPlan refuses a turn with no side, a side it does not know, or a negative distance', () => {
  assert.throws(() => F.airPlan({ turnAfterTouchdownM: 50 }), /side/);
  assert.throws(() => F.airPlan({ turnAfterTouchdownM: 50, turnDir: 'up' }), /side/);
  assert.throws(() => F.airPlan({ turnAfterTouchdownM: -1, turnDir: 'left' }), /distance/);
});

test('the window stops at the car\'s top speed, and says when it reaches past the speeds his flights checked', () => {
  // a long gap off a steep lip: at the fitted aero the path tends to one arc at high speed, so the carry no longer ends it
  const { MACH6 } = require('../src/validate/limits.js');
  const w = F.jumpWindow({ D: 175, dh: -1.5, thetaRad: deg(7.5), landingRoad: straight(175, -1.5, -10), kick: 5 });
  assert.ok(w.reachable, JSON.stringify(w));
  assert.ok(w.reachable.max <= MACH6.vmaxKmh / 3.6 + 1e-9, `max ${w.reachable.max * 3.6} km/h`);
  assert.strictEqual(w.beyondChecked, true);
  const inside = F.jumpWindow({ D: 120, dh: -2, thetaRad: deg(8), landingRoad: straight(120, -2, -6), vHi: 160 });
  assert.strictEqual(inside.beyondChecked, (inside.reachable.min * 3.6 < F.FLIGHT.checkedKmh[0]) || (inside.reachable.max * 3.6 > F.FLIGHT.checkedKmh[1]));
});

test('full gas adds speed along the body (about thrustG·g·t), and the jets answer the pedal 0.1 s late: a pedal pressed only in the last 0.05 s changes nothing', () => {
  const lip = { vh: 550.4 / 3.6, vy: 550.4 / 3.6 * Math.tan(deg(11.5)) }, road = [{ x: 0, y: -6.47 }, { x: 400, y: -6.47 }];
  const none = F.fly({ ...lip, alpha: 2.54, landingRoad: road }), full = F.fly({ ...lip, alpha: 2.54, landingRoad: road, gas: () => 1 });
  // (not much farther: the body points down in the second half, so the thrust also brings it down sooner)
  assert.ok(full.touchdown.vh > none.touchdown.vh + 3, `${full.touchdown.vh} vs ${none.touchdown.vh}`);
  const T = none.touchdown.t, late = F.fly({ ...lip, alpha: 2.54, landingRoad: road, gas: (t) => (t >= T - 0.05 ? 1 : 0) });
  close(late.touchdown.x, none.touchdown.x, 1e-9, 'the late pedal');
});

test('the aero acts along the body: on a −25° path with the nose 3° under it, gravity plus Fn along the body\'s down and Ft along its forward', () => {
  const C = F.FLIGHT, v = 157, gam = deg(-25), vx = v * Math.cos(gam), vy = v * Math.sin(gam), th = gam - deg(3), s2 = (v / C.vrefMps) ** 2;
  const Fn = s2 * (C.k0 + C.k1 * 3), Ft = C.thrustG * 1 + C.forwardG * s2;
  const a = F.accel({ vx, vy, alpha: 3, gas: 1 });
  close(a.ax, G * (Fn * Math.sin(th) + Ft * Math.cos(th)), 1e-9, 'ax');
  close(a.ay, G * (-Fn * Math.cos(th) + Ft * Math.sin(th)) - G, 1e-9, 'ay');
  assert.ok(a.ax < 0, 'nose-down, the normal force slows the horizontal speed (his N2-3 #6 drop: −1.0 g at −25°)');
});

test('a flight that carries past the end of the road given is clear but has no touch-down', () => {
  const f = F.fly({ vh: 200, vy: 20, alpha: 2, landingRoad: straight(40, -1, 0, 30) });
  assert.strictEqual(f.clear, true);
  assert.strictEqual(f.touchdown, null);
});

test('where some attitude in the band never lands, there is a reachable window but no robust one', () => {
  const w = F.jumpWindow({ D: 175, dh: -1.5, thetaRad: deg(7.5), landingRoad: straight(175, -1.5, -10), kick: 5 });
  assert.ok(w.reachable, JSON.stringify(w));
  assert.ok(w.perAttitude.some((p) => p.window === null), 'an attitude that never lands');
  assert.strictEqual(w.robust, null);
  assert.match(w.why, /every attitude/);
});

test('when every attitude lands, the robust window is where all their windows overlap, and is narrower than the reachable one', () => {
  const w = F.jumpWindow({ D: 120, dh: -2, thetaRad: deg(8), landingRoad: straight(120, -2, -6) });
  const ws = w.perAttitude.map((p) => p.window);
  assert.ok(ws.every(Boolean), JSON.stringify(w.perAttitude));
  assert.strictEqual(w.robust.min, Math.max(...ws.map((x) => x.min)));
  assert.strictEqual(w.robust.max, Math.min(...ws.map((x) => x.max)));
  assert.ok(w.robust.min > w.reachable.min || w.robust.max < w.reachable.max, JSON.stringify(w));
});
