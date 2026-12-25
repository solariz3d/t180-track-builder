// world-turbine.test.js: node --test app/test/world-turbine.test.js. The Reflection Point's turbine FX (app/home/world/themes/turbine.js, L361 O): where
// each T-180's plumes stand, read from its own extension/car_coordinates.lua (his 18:51: "you have to be wary of how each t-180s turbine is modeled"),
// the look taken from its flame{}, and the boost on a straight (his 18:48: "always slightly on ... then randomlly boost when the car would be doing a
// straight"). The files here are made up in each car's shape; no car's own numbers are in this repo.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readCoords, nozzlesOf, lookOf, blackbody, TEMP_K, createBoost, IDLE, BOOST, REAR, outletsOf, OUTLET_BACK } = require('../home/world/themes/turbine.js');

const FLAME = `flame = {
  color = rgbm(0.8, 0.5, 1, 1),
  afterburnerColor = rgbm(0.7, 0.9, 1, 1),
  size = 3,
  temperatureMultiplier = 2, afterburnerTemperatureMultiplier = 5,
  intensity = 0.6, afterburnerIntensity = 0.9,
}`;
const single = (nozzles) => `-- a single rear turbine
return {
  turbojetType = "single",
  turbines = { rear = { position = vec3(0, 0.5, -1.8), fuelPumpOffset = vec3(0, 0, 0.2), volume = 1 } },
  exhausts = { rear = { ${nozzles} } },
  ${FLAME}
}`;
const near = (a, b, e = 1e-9) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= e);

test('a single rear turbine gives one plume per nozzle, each pointed along the car\'s -Z', () => {
  for (const n of [1, 2, 3]) {
    const list = [[0.1, 0.4, -2.1], [-0.1, 0.4, -2.1], [0, 0.6, -2.05]].slice(0, n).map((p) => `vec3(${p.join(', ')})`).join(', ');
    const z = nozzlesOf(readCoords(single(list)));
    assert.equal(z.length, n, `${n} nozzles`);
    assert.ok(z.every((x) => x.group === 'rear' && near(x.d, REAR) && !x.fallback));
    assert.ok(near(z[0].p, [0.1, 0.4, -2.1]));
  }
});

test('a dual car gives a plume at each of its left and right nozzles', () => {
  const z = nozzlesOf(readCoords(`turbojetType = "dual"
    turbines = { left = { position = vec3(0.4, 0.5, -1.7) }, right = { position = vec3(-0.4, 0.5, -1.7) } }
    exhausts = { left = { vec3(0.42, 0.5, -2.0) }, right = { vec3(-0.42, 0.5, -2.0) } }`));
  assert.deepEqual(z.map((x) => x.group).sort(), ['left', 'right']);
  assert.ok(near(z.find((x) => x.group === 'left').p, [0.42, 0.5, -2.0]));
});

test('a turbine\'s own direction points its group\'s plumes, normalised; a group with no turbine of its name points -Z', () => {
  const c = readCoords(`turbines = { rear = { position = vec3(0, 0.5, -1.8) }, front = { position = vec3(0, 0.6, 1.5), direction = vec3(0, 3, 4) } }
    exhausts = { rear = { vec3(0, 0.5, -2.0) }, front = { vec3(0, 0.7, 1.6) }, side = { vec3(0.9, 0.3, 0) } }`);
  const z = nozzlesOf(c), by = (g) => z.find((x) => x.group === g);
  assert.ok(near(by('front').d, [0, 0.6, 0.8]));
  assert.ok(near(by('rear').d, REAR));
  assert.ok(near(by('side').d, REAR));
});

test('a car whose exhaust groups are empty falls back to a plume at each turbine\'s position', () => {
  const z = nozzlesOf(readCoords(`turbines = { rear = { position = vec3(0, 0.55, -1.9), volume = 1 } }
    exhausts = { rear = { } }`));
  assert.equal(z.length, 1);
  assert.ok(z[0].fallback && near(z[0].p, [0, 0.55, -1.9]) && near(z[0].d, REAR));
});

test('a file with no turbines and no exhausts has no plumes, and empty or missing text is refused', () => {
  assert.deepEqual(nozzlesOf(readCoords('return { wheels = { vec3(1, 0, 1) } }')), []);
  assert.deepEqual(nozzlesOf(readCoords('-- nothing here\n')), []);
  for (const bad of ['', '   ', null, undefined]) assert.throws(() => readCoords(bad), /no car_coordinates text/);
});

test('the reader keeps negative numbers, exponents, comments and strings with braces, and skips what it does not know', () => {
  const c = readCoords(`--[[ exhausts = { rear = { vec3(9, 9, 9) } } ]]
    local note = "a } brace"
    exhausts = { rear = { vec3(-1.5e-1, .4, -2), helper(1, 2), vec3(1, 2) } } -- vec3(9,9,9)
    turbines = { rear = { position = vec3(0, 0.5, -1.8), direction = vec3(0, 0, 0) } }`);
  assert.equal(c.exhausts.rear.length, 1, 'only the well-formed vec3');
  assert.ok(near(c.exhausts.rear[0], [-0.15, 0.4, -2]));
  assert.ok(near(nozzlesOf(c)[0].d, REAR), 'a zero direction falls back to -Z');
});

test('the flame block gives the look: its colours times the blackbody at its temperature, its size against Black Box\'s, its heat rising', () => {
  const c = readCoords(single('vec3(0, 0.5, -2)'));
  assert.ok(near(c.flame.color, [0.8, 0.5, 1]) && near(c.flame.afterburnerColor, [0.7, 0.9, 1]));
  const L = lookOf(c.flame), bb = blackbody(TEMP_K * 2), want = [0.8 * bb[0], 0.5 * bb[1], 1 * bb[2]], m = Math.max(...want);
  assert.ok(near(L.c0, want.map((x) => x / m), 1e-9), 'idle: colour x blackbody(2500 K x 2), brightest channel 1');
  assert.ok(Math.abs(L.size - 3 / 2.75) < 1e-9);
  assert.ok(L.heat1 > L.heat0 && L.heat0 > 0 && L.heat1 <= 1);
  assert.ok(L.bright1 > L.bright0);
  assert.ok(near(readCoords('flame = { color = rgbm(0.5, 0.5, 0.5, 2) }').flame.color, [1, 1, 1]), 'rgbm multiplies');
});

test('a white flame burns orange on a cool engine and blue-white on a hot one, and cools toward the tip', () => {
  const cool = lookOf({ color: [1, 1, 1], temperatureMultiplier: 0.95 }), hot = lookOf({ color: [1, 1, 1], temperatureMultiplier: 8 });
  assert.ok(cool.c0[0] === 1 && cool.c0[2] < 0.5, 'cool: red first, little blue');
  assert.ok(hot.c0[2] === 1 && hot.c0[0] < 0.8, 'hot: blue first');
  assert.ok(hot.tip0[2] / hot.tip0[0] < hot.c0[2] / hot.c0[0], 'the tip is cooler than the mouth');
});

test('a car that tells its exhaust in a plume block burns in the colour it states, or at the heat it states', () => {
  const car = (inside) => lookOf(readCoords(`return { exhausts = { rear = { vec3(0, 0.5, -2) } }, plume = { radiusChoke = 0.13, ${inside} } }`).flame);
  const violet = car('color = rgb(0.6, 0.05, 1)'), cool = car('tempK = 1800'), hot = car('tempK = 4000'), plain = car('radiusEnd = 0.1');
  for (const k of ['c0', 'c1', 'tip0', 'tip1']) assert.ok(near(violet[k], [0.6, 0.05, 1]), `${k}: the stated colour, not tinted by any heat`);
  assert.ok(near(cool.c1, blackbody(1800)) && near(hot.c1, blackbody(4000)) && near(plain.c1, blackbody(2500)), 'no colour stated: the colour of its heat, 2500 K when that is not stated either');
  assert.ok(hot.heat1 > cool.heat1 && plain.size === 1);
});

test('a car with both blocks is read by its flame block', () => {
  assert.ok(near(readCoords(`${FLAME.replace(/,\n}$/, '\n}')}\nplume = { color = rgb(1, 0, 0) }`).flame.color, [0.8, 0.5, 1]));
});

test('the blackbody runs red to white to blue, brightest channel 1, and holds at the ends of its range', () => {
  const r = blackbody(1500), w = blackbody(6600), b = blackbody(20000);
  assert.ok(r[0] === 1 && r[1] < 0.7 && r[2] < 0.2);
  assert.ok(w.every((x) => x > 0.95));
  assert.ok(b[2] === 1 && b[0] < b[2]);
  for (const T of [0, -5, 1e9, NaN]) { const x = blackbody(T); assert.ok(x.length === 3 && x.every((v) => v >= 0 && v <= 1), String(T)); }
});

test('a car with no flame block gets the default blue look, never nothing', () => {
  const L = lookOf(null);
  assert.ok(L.c0.length === 3 && L.c0[2] >= L.c0[0] && L.size === 1);
  assert.ok(Number.isFinite(L.heat0) && Number.isFinite(L.bright1));
});

// the drive: frames of 1/60 s
const F = 1 / 60;
const run = (b, s, omega) => { let lv = 0; for (let k = 0; k < Math.round(s / F); k++) lv = b.step(F, omega); return lv; };
const always = () => 0;   // rnd: every draw fires, and holds the shortest
const never = () => 0.999;

test('idle is slightly on, and a turn never boosts', () => {
  const b = createBoost({ rnd: always });
  assert.equal(run(b, 5, 0.3), IDLE);
  assert.equal(b.state().fired, 0);
});

test('a straight boosts once it has held for straightS: up to full over the ramp, held, then back to idle', () => {
  const b = createBoost({ rnd: always });
  assert.equal(run(b, BOOST.straightS - 0.05, 0), IDLE, 'not before the straight has held');
  run(b, 0.1 + BOOST.rampS, 0);
  assert.equal(b.state().phase, 'hold'); assert.equal(b.state().level, 1);
  run(b, BOOST.holdS[0] + BOOST.fallS + 0.1, 0);
  assert.equal(b.state().level, IDLE); assert.equal(b.state().fired, 1);
});

test('the ramp rises without a step: no frame jumps more than a smooth ramp allows', () => {
  const b = createBoost({ rnd: always }); let prev = run(b, BOOST.straightS, 0), worst = 0;
  for (let k = 0; k < 60; k++) { const lv = b.step(F, 0); worst = Math.max(worst, Math.abs(lv - prev)); prev = lv; }
  assert.ok(worst < (1 - IDLE) * 1.5 * F / BOOST.rampS + 1e-9, `largest step ${worst}`);
});

test('one draw per straight: a straight that lost its draw does not boost however long it lasts, and the next straight draws again', () => {
  let n = 0; const b = createBoost({ rnd: () => (n++ === 0 ? 0.999 : 0) });
  run(b, 6, 0);
  assert.equal(b.state().fired, 0, 'the lost draw holds for the whole straight');
  run(b, 0.2, 0.4); run(b, BOOST.straightS + 0.05, 0);
  assert.equal(b.state().fired, 1);
});

test('the boost is random over many straights: some fire and some do not, at about the chance', () => {
  let s = 12345; const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const b = createBoost({ rnd });
  for (let k = 0; k < 200; k++) { run(b, BOOST.straightS + 4, 0); run(b, 1, 0.4); }
  const f = b.state().fired / 200;
  assert.ok(f > BOOST.chance - 0.15 && f < BOOST.chance + 0.15, `fired ${f}`);
});

test('a turn during a boost ends it: it falls back to idle', () => {
  const b = createBoost({ rnd: always });
  run(b, BOOST.straightS + BOOST.rampS + 0.2, 0);
  assert.equal(b.state().level, 1);
  assert.equal(run(b, BOOST.fallS + 0.1, 0.4), IDLE);
});

test('a zero or bad frame time changes nothing, and createBoost refuses no rnd', () => {
  const b = createBoost({ rnd: always }); run(b, 1, 0); const at = b.state();
  for (const dt of [0, -1, NaN, undefined]) b.step(dt, 0);
  assert.deepEqual(b.state(), at);
  assert.throws(() => createBoost({}), /needs rnd/);
});

test('force boosts at once from idle, for the proof\'s strip', () => {
  const b = createBoost({ rnd: never }); run(b, 0.2, 0.4);
  b.force(); run(b, BOOST.rampS + 0.05, 0.4 * 0);
  assert.equal(b.state().level, 1);
});

// L362 outlets: made-up funnels through a deck (two rings joined by a band: a wide mouth on top, a narrow throat below), as the one car's 8 are
function funnel(P, I, cx, cz, y, r0, r1, depth, seg = 16) {   // the mouth ring at y (radius r0), the throat ring depth below (radius r1)
  const v0 = P.length / 3;
  for (let k = 0; k < seg; k++) { const a = (2 * Math.PI * k) / seg; P.push(cx + r0 * Math.cos(a), y, cz + r0 * Math.sin(a)); }
  for (let k = 0; k < seg; k++) { const a = (2 * Math.PI * k) / seg; P.push(cx + r1 * Math.cos(a), y - depth, cz + r1 * Math.sin(a)); }
  for (let k = 0; k < seg; k++) { const a = v0 + k, b = v0 + ((k + 1) % seg), c = a + seg, d = b + seg; I.push(a, b, c, b, d, c); }
}
test('outletsOf: one nozzle a funnel, at its wide mouth, firing up and bent back by OUTLET_BACK', () => {
  const P = [], I = []; funnel(P, I, 0.2, -1.5, 1.0, 0.15, 0.08, 0.12);
  const o = outletsOf(P, I);
  assert.equal(o.length, 1);
  o[0].p.forEach((x, k) => assert.ok(Math.abs(x - [0.2, 1.0, -1.5][k]) < 1e-6, 'at the mouth ring centre, not the throat'));
  assert.ok(Math.abs(o[0].r - 0.15) < 1e-6);
  const want = [0, 1, -OUTLET_BACK], l = Math.hypot(...want);
  o[0].d.forEach((x, k) => assert.ok(Math.abs(x - want[k] / l) < 1e-6, `d ${o[0].d}`));
});
test('outletsOf: each separate piece is one outlet, sorted by x then z; a run picks only its own triangles', () => {
  const P = [], I = []; funnel(P, I, 0.3, -1, 1, 0.1, 0.05, 0.1); const mid = I.length; funnel(P, I, -0.3, -2, 1, 0.1, 0.05, 0.1);
  assert.deepEqual(outletsOf(P, I).map((n) => n.p[0].toFixed(2)), ['-0.30', '0.30']);
  assert.deepEqual(outletsOf(P, I, 0, mid).map((n) => n.p[0].toFixed(2)), ['0.30']);
});
test('outletsOf: a closed shape has no mouth, and nothing or a bad run gives none', () => {
  const P = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], I = [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3];   // a tetrahedron: every edge used twice
  assert.deepEqual(outletsOf(P, I), []);
  assert.deepEqual(outletsOf(null, I), []); assert.deepEqual(outletsOf(P, []), []); assert.deepEqual(outletsOf(P, I, 6, 12), []);
});
test('readCoords: the turbine glow mesh is read by its name, and is null when absent', () => {
  assert.equal(readCoords('local config = { turbineDamageGlowMesh = "deck_vents" }\nreturn config').glowMesh, 'deck_vents');
  assert.equal(readCoords('local config = { turbojetType = "single" }\nreturn config').glowMesh, null);
});
