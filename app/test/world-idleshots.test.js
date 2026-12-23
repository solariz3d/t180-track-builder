// world-idleshots.test.js: node --test app/test/world-idleshots.test.js. The Showroom's idle shots: the shot table (app/home/world/idleshots.js)
// and where each shot's camera stands (app/home/world/idleplace.js), with no DOM and no GPU: the points read, the cut rules, the pan speed per
// lens, a loop of 60-90 s, and no camera inside a thing or under the ground, in the round room of 7 and of 14 cars, as hub/sizes.js gives it.
// The director that runs the shots is world-idlecam.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { checkShots, poseOf, pointAt, measuresOf } = require('../home/world/idleplace.js');
const T = require('../home/world/idleshots.js');

const ROOMS = {}; let hubSizes;
// what W.solar.info() gives the cameras (themes/solar_carpark.js)
const infoOf = (S) => ({ rr: S.rr, edge: S.edge, gate: S.gate.a, gapStep: S.lower.step, trees: [1.05, 0.38, -1.64], cols: S.ribs.filter((r) => r.on.length).map((r) => r.a), ramp: { rc: S.spiral.rc, rout: S.spiral.r1, a0: S.spiral.a0, rise: S.deckY } });
test.before(async () => { ({ hubSizes } = await import('../home/world/hub/sizes.js')); for (const n of [7, 14]) ROOMS[n] = infoOf(hubSizes(n)); });
const SUN = Math.atan2(-0.89, -0.41);   // the car park's sun, toward it (themes/solar_carpark.js SUN)
const LENSES = [24, 28, 35, 40, 50, 85, 135];
const deg = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;

test('the shot table as shipped reads with no problems', () => {
  assert.deepEqual(checkShots(T.SHOTS), []);
});

test('the loop runs 60-90 s', () => {
  const total = T.SHOTS.reduce((a, s) => a + s.dur, 0);
  assert.ok(total >= 60 && total <= 90, `${total} s`);
});

test('the cut rules: never two wides, two closes or two outward shots in a row, round the loop', () => {
  const S = T.SHOTS;
  for (let i = 0; i < S.length; i++) {
    const a = S[i], b = S[(i + 1) % S.length], at = `${i + 1} -> ${(i + 1) % S.length + 1}`;
    assert.ok(!(a.kind === 'wide' && b.kind === 'wide'), `${at}: two wides`);
    assert.ok(!(a.kind === 'close' && b.kind === 'close'), `${at}: two closes`);
    assert.ok(!(a.out && b.out), `${at}: two outward shots`);
  }
});

for (const n of [7, 14]) {
  test(`every cut turns the view more than 30 degrees or changes the lens two steps or more (the room of ${n}, from every bay)`, () => {
    const S = T.SHOTS, m = measuresOf(ROOMS[n]), bays = hubSizes(n).bays;
    for (let b = 0; b < n; b++) {
      const ctx = { bay: bays[b], sun: SUN };
      for (let i = 0; i < S.length; i++) {
        const a = S[i], c = S[(i + 1) % S.length], turn = deg(poseOf(a, 1, ctx, m).dir, poseOf(c, 0, ctx, m).dir);
        const steps = Math.abs(LENSES.indexOf(a.lens) - LENSES.indexOf(c.lens));
        assert.ok(turn > 30 || steps >= 2, `bay ${b}, cut ${i + 1} -> ${(i + 1) % S.length + 1}: turns ${turn.toFixed(1)} deg, ${steps} lens step(s)`);
      }
    }
  });
  test(`no shot pans faster than one frame width in 7 s for its lens (the room of ${n})`, () => {
    const m = measuresOf(ROOMS[n]), ctx = { bay: hubSizes(n).bays[0], sun: SUN };
    for (const s of T.SHOTS) {
      const ceil = 2 * Math.atan(18 / s.lens) * 180 / Math.PI / 7, n = 40;
      for (let k = 0; k < n; k++) {
        const v = deg(poseOf(s, k / n, ctx, m).dir, poseOf(s, (k + 1) / n, ctx, m).dir) / (s.dur / n);
        assert.ok(v <= ceil, `${s.name}: ${v.toFixed(2)} deg/s against ${ceil.toFixed(2)} at ${s.lens} mm`);
      }
    }
  });
}

test('no idle camera passes through a column, a bay\'s mast, a turning car, the spiral\'s wall or the building\'s edge, for 1 to 24 cars and every bay', () => {
  const bad = new Set();
  for (let n = 1; n <= 24; n++) { const R = hubSizes(n), m = measuresOf(infoOf(R));
    for (const bay of R.bays) for (const s of T.SHOTS) for (let k = 0; k <= 8; k++) {
      const [x, y, z] = pointAt(s.cam, k / 8, { bay, sun: SUN }, m), r = Math.hypot(x, z), onRamp = String(s.cam[0][3]).startsWith('deck');
      if (s.out && r > R.lower.r1 + 10) continue;   // out on the land, clear of the building: held to the ground by the next test
      for (const b of R.bays) { const d = Math.hypot(x - R.rr * Math.cos(b), z - R.rr * Math.sin(b)); if (y < 2 && d < 3.4) bad.add(`${n} cars, ${s.name}: ${d.toFixed(2)} m from the middle of a car that turns`); }
      if (r > R.edge || (!onRamp && r < R.spiral.wallR + 0.5)) bad.add(`${n} cars, ${s.name}: ${r.toFixed(1)} m out`);
      for (const b of R.bays) for (const side of [-1, 1]) { const br = R.rr - 5.7, ba = b + side * 5.2 / br, d = Math.hypot(x - br * Math.cos(ba), z - br * Math.sin(ba)); if (d < 0.8) bad.add(`${n} cars, ${s.name}: ${d.toFixed(2)} m from a bay's mast`); }   // ringlayout.js buildSlot's blades
      for (const c of y < R.deckY ? R.columns : []) if (Math.hypot(x - c.x, z - c.z) < R.colR + 0.5) bad.add(`${n} cars, ${s.name}: ${Math.hypot(x - c.x, z - c.z).toFixed(2)} m from a ${c.ring} column, ${y.toFixed(1)} m up`);
    } }
  assert.deepEqual([...bad].slice(0, 40), []);
});

test('an idle camera out on the land stands clear of the ground by a metre and a half, and sees the hub over it where the hub is what it looks at', async () => {
  const L = await import('../home/world/outside/land.js'), f = require('node:fs').readFileSync(require('node:path').join(__dirname, '../home/world/outside/land.bin')), land = L.parseLand(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength));
  const R = hubSizes(14), m = measuresOf(infoOf(R)), ctx = { bay: R.bays[0], sun: SUN }, bad = []; let n = 0;
  for (const s of T.SHOTS.filter((q) => q.out)) for (let k = 0; k <= 8; k++) { const [x, y, z] = pointAt(s.cam, k / 8, ctx, m); if (Math.hypot(x, z) < R.lower.r1 + 10) continue; n++;
    const up = y - land.at(x, z); if (up < 1.5) bad.push(`${s.name}: ${up.toFixed(1)} m over the ground`);
    for (let t = 0.02; t < 1; t += 0.01) { const d = 1 - t; if (Math.hypot(x * d, z * d) < 130) break; const over = y * d + 12 * t - land.at(x * d, z * d); if (over < 0) { bad.push(`${s.name}: the land stands ${(-over).toFixed(1)} m over the line to the hub, ${Math.round(Math.hypot(x * d, z * d))} m out`); break; } } }
  assert.ok(n > 0, 'some shot stands out on the land'); assert.deepEqual(bad, []);
});

test('a room that does not give a measure is refused by that measure\'s name', () => {
  const { gate, ...rest } = ROOMS[7]; assert.ok(Number.isFinite(gate));
  assert.throws(() => measuresOf(rest), /does not give its gate/);
});
