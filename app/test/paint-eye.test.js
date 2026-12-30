// app/home/world/painteye.js: the eye round the painted car. The car here is a ball of 1 m, so where its body is is known. node --test app/test/paint-eye.test.js
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = import(pathToFileURL(path.join(__dirname, '../home/world/painteye.js')).href); let createEye, NEAR, CLEAR; test.before(async () => { ({ createEye, NEAR, CLEAR } = await load); });
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, k) => v - b[k]), len = (a) => Math.hypot(...a);
const BALL = { hit(eye, dir) { const l = len(dir), d = dir.map((v) => v / l), b = dot(eye, d), c = dot(eye, eye) - 1, q = b * b - c; if (q < 0) return null; const s = -b - Math.sqrt(q); return s > 1e-4 ? { far: s, at: eye.map((v, k) => v + d[k] * s) } : null; }, room: (p, most) => Math.min(most, Math.abs(len(p) - 1)) };
const make = () => { const E = createEye({ middle: [0, 0, 0], bearing: 0, pitch: 10, dist: 8.9, angle: 0, far: 11, up: 84, down: 2, wheel: 1.12 }); E.sight = BALL; return E; };
const settle = (E) => { for (let i = 0; i < 200; i++) E.step(0.2); }, toward = (E, p) => { const eye = E.eyeOf(E.goal); return { eye, dir: sub(p, eye) }; };

test('the wheel brings it to a hand\'s breadth and no nearer', () => { const E = make(), p = BALL.hit(...Object.values(toward(E, [0.2, 0.3, 0]))).at; for (let i = 0; i < 80; i++) E.nearer(true, toward(E, p)); settle(E); const d = len(sub(E.eyeOf(E.now), p)); assert.ok(d > NEAR * 0.98 && d < NEAR * 1.3, `it is ${d} m off`); });
test('what is under the pointer stays under it all the way', () => {
  const E = make(), p = BALL.hit(...Object.values(toward(E, [0.4, 0.2, 0]))).at, spot = (q) => { const eye = E.eyeOf(q), f = sub(q.at, eye).map((v) => v / len(sub(q.at, eye))), d = sub(p, eye), z = dot(d, f), r = [f[2], 0, -f[0]].map((v) => v / Math.hypot(f[2], f[0])); return dot(d, r) / z; };
  const was = spot(E.now); for (let i = 0; i < 30; i++) { E.nearer(true, toward(E, p)); E.step(0.3); assert.ok(Math.abs(spot(E.now) - was) < 0.004, `after ${i + 1} steps it went from ${was} to ${spot(E.now)}`); } });
test('turned from near it is never inside the body', () => { const E = make(); for (let i = 0; i < 60; i++) E.nearer(true, toward(E, [0, 0.2, 0])); for (let i = 0; i < 200; i++) { E.turn(0.05 * Math.sin(i), 3 * Math.cos(i / 7)); E.step(0.3); assert.ok(len(E.eyeOf(E.goal)) > 1 + CLEAR * 0.95, `at step ${i} it wants to be ${len(E.eyeOf(E.goal))} m from the middle`); } });
test('all the way back it looks at the middle of the car again', () => { const E = make(); for (let i = 0; i < 40; i++) E.nearer(true, toward(E, [0.5, 0.3, 0])); for (let i = 0; i < 80; i++) E.nearer(false); settle(E); assert.ok(len(E.now.at) < 1e-6); assert.ok(Math.abs(E.now.dist - 11) < 1e-6); });
test('before the body is known it can be turned and brought nearer all the same', () => { const E = make(); E.sight = null; E.nearer(true, null); E.turn(0.2, 5); settle(E); assert.ok(E.now.dist < 8.9 && E.now.pitch > 14.9 && E.still()); });
test('it never stands higher than what hangs over the car, and is as far off as before once it is tipped back', () => {
  const E = createEye({ middle: [0, 0.4, 0], bearing: 0, pitch: 18, dist: 5.9, angle: 0, far: 7.3, up: 84, down: 2, wheel: 1.12, top: 3.2 }), high = () => { for (let i = 0; i < 60; i++) { E.step(0.2); const y = E.eyeOf(E.now)[1]; assert.ok(y <= 3.2 + 1e-9, `it stood at ${y}`); } };
  for (let i = 0; i < 9; i++) { E.turn(0.1, 9); high(); } assert.equal(E.goal.pitch, 84); assert.ok(E.now.dist > 2.7, 'and as high as it may'); for (let i = 0; i < 20; i++) E.nearer(false); high();
  E.turn(0, -66); high(); assert.ok(Math.abs(E.now.dist - 5.9) < 0.01, `back at ${E.now.dist}`); for (let i = 0; i < 5; i++) E.nearer(false); high(); assert.ok(Math.abs(E.now.dist - 7.3) < 0.01); });
