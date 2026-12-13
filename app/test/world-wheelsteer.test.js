// world-wheelsteer.test.js: node --test app/test/world-wheelsteer.test.js
// WHERE EACH WHEEL POINTS (L361 A, his 16:13; app/home/world/themes/wheelsteer.js): per wheel, along the way its own contact patch moves (the travel plus
// the turn's omega x r), held under HOLD_SPEED, slewed at 200 degrees a second. Pure numbers, no browser.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path'), { pathToFileURL } = require('url');

const load = () => import(pathToFileURL(path.join(__dirname, '..', 'home', 'world', 'themes', 'wheelsteer.js')).href);
const RS = [[-0.9, -1.4], [0.9, -1.4], [-0.85, 1.5], [0.85, 1.5]];   // four axle centres from the turn's centre (x across, z along), a T-180's spread
const near = (a, b, what, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${what}: ${a} against ${b}`);

test('pure travel: all four wheels point down the travel, whatever the lag, either side the nose is on', async () => {
  const S = await load();
  for (const fwd of [1, -1]) for (const lag of [0, 0.4, -1.08, 2.5, -3]) {
    const yaws = S.step(null, { speed: 20, fwd, lag, omega: 0, rs: RS, dt: 1 / 60 });
    yaws.forEach((y, q) => near(S.wrap(y - lag), 0, `fwd ${fwd} lag ${lag} wheel ${q}`));
  }
});

test('pure spin: each wheel is tangent to its own circle about the turn\'s centre, and front and rear point different ways', async () => {
  const S = await load();
  for (const omega of [1.5, -4]) {
    const yaws = S.step(null, { speed: 0, fwd: 1, lag: 0, omega, rs: RS, dt: 1 / 60 });
    yaws.forEach((y, q) => { const dir = [Math.sin(y), Math.cos(y)], r = RS[q];
      near(dir[0] * r[0] + dir[1] * r[1], 0, `omega ${omega} wheel ${q}: perpendicular to r`, 1e-9);
      near(Math.sign(r[0] * dir[1] - r[1] * dir[0]), -Math.sign(omega), `omega ${omega} wheel ${q}: the way the turn goes`); });
    assert.ok(Math.abs(S.wrap(yaws[0] - yaws[2])) > 2, `omega ${omega}: a rear and a front wheel point different ways (${yaws[0]} against ${yaws[2]})`);
  }
});

test('the drift: travel and spin together give each wheel its own angle between the two', async () => {
  const S = await load();
  const yaws = S.step(null, { speed: 20, fwd: 1, lag: -1.08, omega: 0.36, rs: RS, dt: 1 / 60 });
  for (let q = 0; q < 4; q++) { const t = S.target({ speed: 20, fwd: 1, lag: -1.08, omega: 0.36, r: RS[q] }); near(yaws[q], t.yaw, `wheel ${q}`); }
  assert.ok(new Set(yaws.map((y) => y.toFixed(6))).size === 4, 'each wheel has its own angle');
});

test('the servo: a wheel turns at most 200 degrees a second, the short way round, and stays in [-pi, pi)', async () => {
  const S = await load(), dt = 1 / 60, m = S.SLEW * dt;
  near(S.slew(0, 3, dt), m, 'toward a far aim, one step of the slew');
  near(S.slew(0, m / 2, dt), m / 2, 'a near aim is reached');
  near(S.slew(3, -3, dt), S.wrap(3 + m), 'across pi, the short way (up through pi, not down through 0)');
  for (const [cur, to] of [[3.1, -3.1], [-3.1, 3.1], [0, Math.PI]]) { const y = S.slew(cur, to, 1); assert.ok(y >= -Math.PI && y < Math.PI, `${cur} -> ${to}: ${y}`); }
  near(S.slew(0.2, 1, 0), 0.2, 'no time, no turn');
});

test('below the hold speed a wheel keeps the angle it had; with none yet it has none', async () => {
  const S = await load();
  const still = { speed: 0, fwd: 1, lag: 0, omega: 0, rs: RS, dt: 1 / 60 };
  assert.deepEqual(S.step([0.3, -0.2, 1, 2], still), [0.3, -0.2, 1, 2]);
  assert.deepEqual(S.step(null, still), [null, null, null, null]);
  assert.equal(S.target({ speed: 0.2, fwd: 1, lag: 0, omega: 0, r: [1, 1] }).yaw, null, 'a crawl under HOLD_SPEED');
  assert.notEqual(S.target({ speed: S.HOLD_SPEED + 0.01, fwd: 1, lag: 0, omega: 0, r: [1, 1] }).yaw, null, 'just over it');
});

test('a value that is not a number is refused loudly, not turned into an angle', async () => {
  const S = await load();
  for (const bad of [{ speed: NaN }, { lag: undefined }, { omega: Infinity }, { r: null }, { r: [1] }]) {
    assert.throws(() => S.target({ speed: 20, fwd: 1, lag: 0, omega: 0, r: [1, 1], ...bad }), /WHEEL_STEER/, JSON.stringify(bad));
  }
});

// THE TYRE SMOKE (L361 smoke, his 17:56): a wheel's slide is the angle between the car's own line at that wheel (where it would point rolling true with
// the body) and where its patch moves, which is where it points (its own steer); rolling straight back is true too. The smoke is a little rolling true
// and rises with that angle
test('slip: a wheel\'s own steer off the car\'s line, either side and either way along it, and none with no angle yet', async () => {
  const S = await load();
  near(S.slip(0), 0, 'rolling true');
  near(S.slip(0.3), 0.3, 'turned 0.3 off the line'); near(S.slip(-0.3), 0.3, 'the other side, the same');
  near(S.slip(Math.PI / 2), Math.PI / 2, 'fully sideways'); near(S.slip(-Math.PI / 2), Math.PI / 2, 'the other side');
  near(S.slip(Math.PI - 0.2), 0.2, 'rolling nearly straight back is nearly true'); near(S.slip(-Math.PI), 0, 'straight back is true');
  assert.equal(S.slip(null), 0, 'a wheel with no angle yet');
  assert.throws(() => S.slip(NaN), /WHEEL_STEER/);
});

test('smoke: a wheel rolling true makes a little, more the more it slides, and no more than all', async () => {
  const S = await load();
  near(S.smoke(0), S.SMOKE_TRUE, 'rolling true');
  assert.ok(S.SMOKE_TRUE > 0 && S.SMOKE_TRUE < 0.15, 'a little, not none and not much');
  assert.ok(S.smoke(0.1) < S.smoke(0.25) && S.smoke(0.25) < S.smoke(0.4), 'rises with the slip');
  near(S.smoke(S.SMOKE_FULL), 1, 'all at SMOKE_FULL');
  near(S.smoke(S.SMOKE_FULL + 0.5), 1, 'and no more beyond it');
  assert.throws(() => S.smoke(-0.1), /WHEEL_STEER/); assert.throws(() => S.smoke(NaN), /WHEEL_STEER/);
});
