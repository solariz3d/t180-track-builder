// hub-sound-sources.test.js: node --test app/test/hub-sound-sources.test.js. The sums behind the hub's sound: the engine's revs, what its layers are asked for, and what
// of a source reaches a listener. What it sounds like is not here: that is for an ear.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { revs, curveAt, layerAt } = require('../home/world/sound/engine.js');
const { reachOf, side, blocked, earsOf, hallShare, ceiling } = require('../home/world/sound/sources.js');
const { makeEcho } = require('../home/world/sound/echo.js'), { placeAt } = require('../home/world/sound/places.js');
const { hubSizes } = require('../home/world/hub/sizes.js');

const RANGE = { idle: 1500, top: 9000 }, seeded = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const go = (E, s, dt = 0.02) => { const out = []; for (let t = 0; t < s; t += dt) { E.step(dt); out.push(E.rpm); } return out; };
const running = () => { const E = revs(RANGE, seeded()); E.start(); go(E, 6); assert.equal(E.state, 'running'); return E; };

test('a started engine turns over slowly, flares, and settles at its idle', () => {
  const E = revs(RANGE, seeded()); E.start(); const turning = go(E, 0.8); assert.ok(Math.max(...turning) < RANGE.idle * 0.4); const flare = go(E, 1.5); assert.ok(Math.max(...flare) > RANGE.idle * 1.15, `${Math.max(...flare)}`); go(E, 4); const calm = go(E, 3); assert.ok(calm.every((r) => Math.abs(r / RANGE.idle - 1) < 0.06), `${Math.min(...calm)} to ${Math.max(...calm)}`); });
test('the idle is never quite still', () => { const r = go(running(), 10), mean = r.reduce((a, b) => a + b) / r.length, sd = Math.sqrt(r.reduce((s, x) => s + (x - mean) ** 2, 0) / r.length); assert.ok(sd / mean > 0.0005 && sd / mean < 0.03, `${sd / mean}`); });
test('the throttle leads and the revs follow, faster up than down', () => {
  const E = running(); E.rev(1, 0.6); E.step(0.02); const lead = E.throttle, moved = (E.rpm - RANGE.idle) / (RANGE.top - RANGE.idle); assert.ok(lead > 2 * moved, `${lead} ${moved}`);
  const r = go(E, 5), peak = Math.max(...r), k = r.indexOf(peak), half = RANGE.idle + (peak - RANGE.idle) / 2, up = r.findIndex((x) => x > half), down = r.findIndex((x, i) => i > k && x < half) - k; assert.ok(peak > RANGE.idle * 2.5); assert.ok(down > up, `${up} steps up, ${down} down`); });
test('no step of the revs is a jump, through start, revs and off', () => { const E = revs(RANGE, seeded()); let was = 0, most = 0; const watch = (s) => { for (const r of go(E, s)) { most = Math.max(most, Math.abs(r - was)); was = r; } }; E.start(); watch(4); E.rev(1, 0.5); watch(3); E.rev(0.6, 0.2); watch(3); E.off(); watch(6); assert.equal(E.state, 'still'); assert.equal(E.rpm, 0); assert.ok(most < (RANGE.top - RANGE.idle) * 0.12, `${most}`); });
test('a rev asked of an engine that is off does nothing', () => { const E = revs(RANGE); E.rev(1, 1); go(E, 1); assert.equal(E.rpm, 0); });
test('revs that make no sense are refused', () => { assert.throws(() => revs({ idle: 0, top: 9000 }), /idle/); assert.throws(() => revs({ idle: 3000, top: 2000 }), /top/); });

test('a layer sounds inside its box, not outside, and its pitch follows the revs', () => {
  const L = { sample: 0, over: 'rpms', from: 2000, to: 4000, gainDb: 0, semitones: 0, pitch: [], bus: [], pick: null, root: 3000, curves: [{ over: 'throttle', points: [[0, 0.5], [1, 1]] }] }, at = (rpms, throttle = 1) => layerAt(L, { rpms, throttle });
  assert.deepEqual(at(3000), { gain: 1, rate: 1 }); assert.equal(at(3000, 0).gain, 0.5); assert.equal(at(3900).rate, 1.3); assert.equal(at(1500).gain, 0); assert.equal(at(4500).gain, 0); assert.equal(layerAt({ ...L, over: 'unknown' }, { rpms: 3000 }).gain, 0);
  // the foot's own curve stands on the layer's group: one that is for a lifted foot is not heard with it down
  const lifted = { ...L, curves: [], bus: [{ over: 'throttle', points: [[0, 1], [1, 0]] }] }; assert.equal(layerAt(lifted, { rpms: 3000, throttle: 1 }).gain, 0); assert.equal(layerAt(lifted, { rpms: 3000, throttle: 0 }).gain, 1);
  assert.equal(layerAt({ ...L, semitones: -12 }, { rpms: 3000, throttle: 1 }).rate, 0.5);
  let most = 0; for (let r = 1000, was = 0; r < 5000; r += 5) { const g = at(r).gain; most = Math.max(most, Math.abs(g - was)); was = g; } assert.ok(most < 0.2, `a gate of ${most}`); });
test('a curve is straight between its points and flat outside them', () => { const p = [[0, 0], [10, 1]]; assert.equal(curveAt(p, -5), 0); assert.equal(curveAt(p, 5), 0.5); assert.equal(curveAt(p, 50), 1); assert.equal(curveAt([], 3), 1); });

test('farther is quieter, and close by it does not blow up', () => { assert.equal(reachOf(0), 1); assert.equal(reachOf(4), 1); assert.equal(reachOf(8), 0.5); assert.equal(reachOf(40), 0.1); });
test('a thing to the right comes to the right ear first, louder and brighter; and to the left the other way', () => {
  const me = { at: [0, 1.7, 0], forward: [0, 0, -1] }, R = earsOf([10, 1.7, 0], me), L = earsOf([-10, 1.7, 0], me); assert.ok(R.right > 0.99 && L.right < -0.99); for (const [near, far] of [[R.ears[1], R.ears[0]], [L.ears[0], L.ears[1]]]) { assert.ok(near.late < far.late && near.gain > far.gain && near.hz > far.hz); assert.ok(far.late - near.late > 0.0005 && far.late - near.late < 0.0008); }
  const B = earsOf([0, 1.7, 10], me), F = earsOf([0, 1.7, -10], me); assert.ok(F.ahead > 0.99 && B.ahead < -0.99 && B.ears[0].hz < F.ears[0].hz); assert.equal(F.ears[0].late, F.ears[1].late); });
test('the ears have no step in them as one turns or walks past', () => { let was = null, most = 0; for (let k = 0; k <= 3600; k++) { const a = k / 1800 * Math.PI, e = earsOf([7, 1.7, 3], { at: [0, 1.7, 0], forward: [Math.cos(a), 0, Math.sin(a)] }).ears; if (was) e.forEach((x, i) => { assert.ok(x.late >= 0); most = Math.max(most, Math.abs(x.gain - was[i].gain), Math.abs(x.late - was[i].late) * 1000, Math.abs(Math.log(x.hz / was[i].hz))); }); was = e; } assert.ok(most < 0.01, `${most}`); });
test('a thing with a front is louder before it than behind it', () => { assert.equal(side([0, 1, 0], [1, 0, 0], [5, 1, 0]), 1); assert.equal(side([0, 1, 0], [1, 0, 0], [-5, 1, 0]), 0); assert.equal(side([0, 1, 0], null, [-5, 1, 0]), 1); });
for (const n of [1, 14, 30]) test(`the slab hides the room from the roof, but not through its opening, with ${n} cars`, () => {
  const S = hubSizes(n), car = [S.rr, 1, 0], roof = S.deckY + 1.7; assert.equal(blocked(car, [S.rr, roof, 0], S), 1); assert.equal(blocked([0, 1, 0], [0, roof, 0], S), 0); assert.equal(blocked(car, [0, 1.7, 0], S), 0); assert.equal(blocked(car, [S.lower.r1 + 60, 1.7, 0], S), 0);
  let was = null, most = 0; const P = S.spiral; for (let s = 0; s <= P.turn; s += 0.1) { const a = P.a0 + s / P.rc, b = blocked(car, [P.rc * Math.cos(a), P.y(s) + 1.7, P.rc * Math.sin(a)], S); if (was !== null) most = Math.max(most, Math.abs(b - was)); was = b; } assert.ok(most < 0.1, `a step of ${most} on the way up`); });
test('the hall answers a car as loud as its own table says, counted from the sound 1 m off', () => {
  const S = hubSizes(14), me = [S.rr - 8, 1.7, 0], place = placeAt(me, S), reach = 5, front = [1, 0, 0], fs = 48000, n = fs * 6, E = makeEcho(fs), x = new Float32Array(n), l = new Float32Array(n), r = new Float32Array(n);
  // steady tones round 1000 Hz, and many: a few may stand between the hall's own, and 24 of them strayed by 2.5 dB with their choice, 240 by 0.1; what is sent is what makeSoundscape sends
  const tones = Array.from({ length: 240 }, (_, k) => 890 * 2 ** (k / 690)); for (let i = 0; i < n; i++) for (const [k, hz] of tones.entries()) x[i] += 0.02 * Math.sin(2 * Math.PI * hz * i / fs + k * k);
  const rms = (...c) => Math.sqrt(c.reduce((s, a) => { for (let i = fs * 3; i < n; i++) s += a[i] * a[i]; return s; }, 0) / (n - fs * 3)), sent = x.map((v) => v * hallShare(reach, front)); E.set(place); E.run(sent, l, r);
  let power = 0, ways = 0; for (let k = 0; k < 2000; k++) { const y = 1 - 2 * (k + 0.5) / 2000, a = k * 2.399963, q = Math.sqrt(1 - y * y), f = 0.4 + 0.6 * side([0, 0, 0], front, [q * Math.cos(a), y, q * Math.sin(a)]); power += f * f; ways++; }   // the car as heard from every side
  const at1m = rms(x) * (1 / reachOf(1, reach)) * reach * Math.sqrt(power / ways), dB = 20 * Math.log10(rms(l, r) / at1m / place.level); assert.ok(Math.abs(dB) < 2, `${dB.toFixed(1)} dB off its table`); });
test('a car is as loud as ever close by, and across the ring it has lost half as many dB as a thing in the open', () => { for (const d of [0, 3, 5]) assert.equal(reachOf(d, 5, 0.5), 1); for (const d of [10, 20, 40]) assert.ok(Math.abs(Math.log(reachOf(d, 5, 0.5)) / Math.log(reachOf(d, 5)) - 0.5) < 1e-9); });
test('nothing leaves the hub over full scale, and what is under 0.8 of it leaves as it was', () => { let was = -1; for (let x = -20; x <= 20; x += 0.001) { const y = ceiling(x); assert.ok(Math.abs(y) < 1 && y >= was, `${x}: ${y}`); was = y; if (Math.abs(x) <= 0.8) assert.equal(y, x); } });
