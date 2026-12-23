// world-idlecam.test.js: node --test app/test/world-idlecam.test.js. The Showroom's idle cameras (L365 B): the director (app/home/world/idlecam.js)
// driven frame by frame with no DOM and no GPU, and the shot table he edits (app/home/world/idleshots.js) held to the research's rules
// (exo_memory/research/showroom_idle_cameras_2026-12-13.md): the cut rules, the pan speed per lens, and a loop of 60-90 s, in the round room of 7 and
// of 14 cars, as hub/sizes.js gives it.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createIdle, checkShots, poseOf, pointAt, measuresOf } = require('../home/world/idlecam.js');
const T = require('../home/world/idleshots.js');

const FRAME = 1 / 60;
const ROOMS = {}; let hubSizes;
// what W.solar.info() gives the cameras (themes/solar_carpark.js)
const infoOf = (S) => ({ rr: S.rr, edge: S.edge, gate: S.gate.a, gapStep: S.lower.step, trees: [1.05, 0.38, -1.64], cols: S.ribs.filter((r) => r.on.length).map((r) => r.a), ramp: { rc: S.spiral.rc, rout: S.spiral.r1, a0: S.spiral.a0, rise: S.deckY } });
test.before(async () => { ({ hubSizes } = await import('../home/world/hub/sizes.js')); for (const n of [7, 14]) ROOMS[n] = infoOf(hubSizes(n)); });
const SUN = Math.atan2(-0.89, -0.41);   // the car park's sun, toward it (themes/solar_carpark.js SUN)
const HUB = { pos: [0, 1.7, 26], dir: [0, -0.04, -1], fov: 32 };
const LENSES = [24, 28, 35, 40, 50, 85, 135];
const deg = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;
const director = (o = {}) => createIdle({ room: () => ROOMS[7], bay: () => Math.PI / 2, sun: () => SUN, ...o });
const run = (idle, secs, hub = HUB, ex = 1) => { let r = null; for (let i = 0; i < Math.round(secs / FRAME); i++) r = idle.frame(FRAME, hub, ex); return r; };

test('the shot table as shipped reads with no problems', () => {
  assert.deepEqual(checkShots(T.SHOTS), []);
});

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
