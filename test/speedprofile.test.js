// speedprofile.test.js: node --test test/speedprofile.test.js
// The speed profile written beside the AI line (src/export/speedprofile.js, D691 P1): ai/t180_profile.csv, one row per metre with the speed for an AI, the
// floor (the least speed that keeps the car on) and the ceiling (the most it holds). Every folder is written under the OS temp directory and removed.
//
// TOLERANCES, stated before the runs:
// - The floor on an inverted straight: with the road facing the ground (U = −ŷ) and not curving (κ⃗·U = 0), the car holds while the downforce d·v outweighs
//   g, so the floor is g·m/c (c the downforce per m/s, m the mass) = 9.81·850/200 = 41.69 m/s = 150.1 km/h. The file stores 0.1 km/h; the bisection stops at
//   1 mm/s (0.0036 km/h). So within 0.11 km/h.
// - The loop's own floor at its top (κ⃗·U = 1/r, U = −ŷ): the root of v²/r + d·v − g = 0; and with no downforce, sqrt(g·r). Within 0.01 m/s (1 mm/s bisection,
//   the path's own κ⃗ to 1e-6).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const D = require('../src/core/document.js'), AD = require('../src/core/adapter.js'), FW = require('../src/export/fromwords.js');
const { buildPath } = require('../src/geom/path.js');
const { startLayout } = require('../app/core/coreshell.js');
const SP = require('../src/export/speedprofile.js');

const G = 9.81, made = [];
test.after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
const fixture = (file) => D.parse(fs.readFileSync(path.join(__dirname, 'fixtures', file), 'utf8'));
/** The export's arguments as the page's button makes them: [segments, meta, opts]. */
function argsOf(doc, test) {
  const segs = AD.toSegments(doc), lift = (q) => AD.offsetPath(doc, segs, q), start = { pos: doc.start.pos.slice(), theta: doc.start.heading, p: doc.start.pitch };
  return [segs, { name: 'profile', liftPath: lift, start }, { markers: startLayout(segs, lift, start, { open: !!test }), test: !!test }];
}
/** The export written to a temp folder: { r, f } (the result and its one folder). */
function exportDoc(doc, test) {
  const [segs, meta, o] = argsOf(doc, test), dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180b-profile-')); made.push(dir);
  const r = FW.exportSegments(segs, meta, { ...o, outDir: dir, variant: 'block' });
  return { r, f: r.folders[0] };
}
/** The export built, nothing written. */
const built = (doc, test) => FW.buildFromSegments(...argsOf(doc, test));
const rowsOf = (bytes) => { const [head, ...body] = bytes.toString('utf8').trim().split('\n'); return { head, rows: body.map((l) => l.split(',').map(Number)) }; };
const COL = Object.fromEntries(SP.HEADER.split(',').map((k, i) => [k, i]));

test('a closed lap\'s export writes ai/t180_profile.csv beside ai/fast_lane.ai: one row per metre of the lap, each speed between its floor and its ceiling', () => {
  const { r, f } = exportDoc(fixture('F1-bowl-default-lap-closed.core2.json'), false);
  assert.ok(f.files.includes('ai/fast_lane.ai') && f.files.includes('ai/t180_profile.csv'), f.files.join(', '));
  const { head, rows } = rowsOf(fs.readFileSync(path.join(f.dir, 'ai', 't180_profile.csv')));
  assert.equal(head, 's_m,x,y,z,speed_kmh,floor_kmh,ceiling_kmh,air,holds');
  assert.equal(rows.length, Math.ceil(r.lengthM - 1e-9), `rows ${rows.length}, lap ${r.lengthM} m`);
  assert.deepEqual(rows.map((x) => x[COL.s_m]), rows.map((_, i) => i), 'the rows are s = 0, 1, 2, ... m');
  assert.ok(rows.every((x) => x.length === 9 && x.every(Number.isFinite)), 'every row has nine numbers');
  // the positions are the road's: each row about a metre from the one before. Within 5 %: s is the arc length of the centreline before the core's offsets lift
  // it (adapter.js offsetPath), so a metre of s is not exactly a metre of the lifted road (1.001 m seen on this lap)
  for (let i = 1; i < rows.length; i++) { const d = Math.hypot(rows[i][1] - rows[i - 1][1], rows[i][2] - rows[i - 1][2], rows[i][3] - rows[i - 1][3]); assert.ok(d < 1.05 && d > 0.95, `row ${i}: ${d} m from the last`); }
  const bad = rows.filter((x) => x[COL.holds] === 1 && !(x[COL.speed_kmh] <= x[COL.ceiling_kmh] + 0.1 && x[COL.speed_kmh] >= x[COL.floor_kmh] - 0.1));
  assert.deepEqual(bad.map((x) => x[COL.s_m]), [], 'rows that hold with the speed outside [floor, ceiling]');
  assert.ok(rows.some((x) => x[COL.speed_kmh] > 100), 'the car gets going on a closed lap');
});

// A level straight, a half loop of radius r (pitching up through vertical to upside down), then a straight driven upside down.
const R = 50;
const seg = (length, kp) => ({ kind: 'road', word: 'core', length, k0: 0, k1: 0, kp0: kp, kp1: kp, roll0: 0, roll1: 0, heartline: 0, profile: null, blend: null, speed: null });
const halfLoop = () => { const segs = [seg(300, 0), seg(Math.PI * R, 1 / R), seg(60, 0)]; return { segs, p: buildPath(segs, { step: 2, closed: false }) }; };

test('upside down the floor is the speed whose downforce outweighs gravity: g·m/c on the inverted straight, the loop\'s own root at its top', () => {
  const { segs, p } = halfLoop(), { rows } = rowsOf(SP.encodeProfile(SP.speedProfile(p, segs)));
  const c = SP.PROFILE_CAR.dfNPerMps, m = SP.PROFILE_CAR.massKg, d = c / m;
  const flat = rows[Math.round(300 + Math.PI * R + 30)];   // the middle of the inverted straight
  assert.ok(Math.abs(flat[COL.floor_kmh] - G / d * 3.6) <= 0.11, `floor ${flat[COL.floor_kmh]} km/h, want ${(G / d * 3.6).toFixed(2)}`);
  assert.equal(flat[COL.holds], 1, 'the car reaches it: the straight before is long enough');
  // at the loop's top: v²/r + d·v − g = 0
  const top = p.samples.filter((q) => q.s < 300 + Math.PI * R - 1).pop();   // the last sample inside the loop, within 3 m of its top
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], kn = dot(top.kvec, top.U), at = { kl: dot(top.kvec, top.L), kn, Uy: top.U[1], Ly: top.L[1], Ty: top.T[1] };
  assert.ok(Math.abs(kn - 1 / R) < 1e-6 && top.U[1] < -0.99, `the sample is on the loop near its top: κn ${kn}, Uy ${top.U[1]}`);
  const root = (-d + Math.sqrt(d * d - 4 * kn * G * at.Uy)) / (2 * kn);
  assert.ok(Math.abs(SP.holdAt(at).floor - root) <= 0.01, `floor ${SP.holdAt(at).floor}, the root ${root}`);
  assert.ok(Math.abs(SP.holdAt({ kl: 0, kn: 1 / R, Uy: -1, Ly: 0, Ty: 0 }, { ...SP.PROFILE_CAR, dfNPerMps: 0 }).floor - Math.sqrt(G * R)) <= 0.01, 'no downforce: sqrt(g·r)');
});

test('with no downforce nothing holds the car upside down on a straight: the stretch is named in the export\'s words and its rows say holds 0', () => {
  const { segs, p } = halfLoop(), sp = SP.speedProfile(p, segs, { car: { dfNPerMps: 0 } }), { rows } = rowsOf(SP.encodeProfile(sp));
  const run = sp.infeasible.find((x) => /floor above ceiling/.test(x.reason));
  assert.ok(run && run.s0 <= 300 + Math.PI * R + 2 && run.s1 >= 300 + Math.PI * R + 58, JSON.stringify(sp.infeasible));
  assert.equal(rows[Math.round(300 + Math.PI * R + 30)][COL.holds], 0);
});

// The grip, read on frames with a known answer (holdAt). On a level turn of radius r the side force κv² meets the grip μ(g + d·v) at
// v = (μd + sqrt(μ²d² + 4κμg)) / (2κ); within 0.01 m/s (the 1 mm/s bisection).
test('on a level turn the ceiling is where the side force meets the grip: κv² = μ(g + d·v)', () => {
  const car = SP.PROFILE_CAR, mu = car.mu, d = car.dfNPerMps / car.massKg, k = 1 / 100;
  const want = (mu * d + Math.sqrt(mu * mu * d * d + 4 * k * mu * G)) / (2 * k), h = SP.holdAt({ kl: k, kn: 0, Uy: 1, Ly: 0, Ty: 0 });
  assert.ok(h.holds && Math.abs(h.ceiling - want) <= 0.01 && h.floor === 0, `${JSON.stringify(h)}, want ceiling ${want}`);
});

// A road banked 80° and not turning: gravity's share along the road's left, g·sin80°, against the grip μ(g·cos80° + d·v). The floor is
// v = g(sin − μ cos) / (μd); within 0.01 m/s.
test('on a steep bank that does not turn the floor is the speed whose downforce grips against gravity\'s slide', () => {
  const car = SP.PROFILE_CAR, mu = car.mu, d = car.dfNPerMps / car.massKg, a = 80 * Math.PI / 180;
  const want = G * (Math.sin(a) - mu * Math.cos(a)) / (mu * d), h = SP.holdAt({ kl: 0, kn: 0, Uy: Math.cos(a), Ly: Math.sin(a), Ty: 0 });
  assert.ok(want > 1 && h.holds && Math.abs(h.floor - want) <= 0.01, `${JSON.stringify(h)}, want floor ${want}`);
});

// A level straight of 2000 m, then a left turn of radius 50 m. Grip 20 and no downforce, so on the straight the brakes' cap (10 m/s²) sets the
// braking and in the turn the ceiling is sqrt(μ g r). 100 m before the turn the speed is then sqrt(v_turn² + 2·10·100). Within 0.01 m/s (the rows
// are the samples' own values here: step 2, whole metres).
const turnSeg = (length, k) => ({ ...seg(length, 0), k0: k, k1: k });
test('before a turn the speed is what the brakes can shed: v² = v_turn² + 2·b·d on a level straight', () => {
  const segs = [seg(2000, 0), turnSeg(200, 1 / 50), seg(300, 0)], p = buildPath(segs, { step: 2, closed: false });
  const sp = SP.speedProfile(p, segs, { car: { mu: 20, dfNPerMps: 0, brakeMps2: 10 } });
  const sc = p.samples.find((q) => Math.abs(dot3(q.kvec, q.L) - 1 / 50) < 1e-6).s, vt = Math.sqrt(20 * G * 50);
  assert.ok(Math.abs(sp.rows[sc].v - vt) <= 0.01, `in the turn ${sp.rows[sc].v}, want ${vt}`);
  const want = Math.sqrt(sp.rows[sc].v ** 2 + 2 * 10 * 100);
  assert.ok(Math.abs(sp.rows[sc - 100].v - want) <= 0.01, `100 m before ${sp.rows[sc - 100].v}, want ${want}`);
});
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// A closed stadium that starts 10 m before a turn: the braking for that turn begins at the END of the lap, across the seam at s = 0. 100 m before the
// lap's end the speed is sqrt(v_turn² + 2·10·(its distance to the seam + 10)), the car as above. Within 0.01 m/s.
test('on a closed lap the braking for a turn just after the start begins before the lap\'s end', () => {
  const segs = [seg(10, 0), turnSeg(Math.PI * 50, 1 / 50), seg(1000, 0), turnSeg(Math.PI * 50, 1 / 50), seg(990, 0)], p = buildPath(segs, { step: 2, closed: true });
  const sp = SP.speedProfile(p, segs, { car: { mu: 20, dfNPerMps: 0, brakeMps2: 10 } });
  const sc = p.samples.find((q) => Math.abs(dot3(q.kvec, q.L) - 1 / 50) < 1e-6).s, L = sp.rows.length;
  assert.ok(sc <= 12 && Math.abs(sp.rows[sc].v - Math.sqrt(20 * G * 50)) <= 0.01, `the turn starts at ${sc} m at ${sp.rows[sc].v}`);
  const want = Math.sqrt(sp.rows[sc].v ** 2 + 2 * 10 * (p.lengthM - (L - 100) + sc));   // the lap is not a whole number of metres: row L − 100 is that far from the seam
  assert.ok(Math.abs(sp.rows[L - 100].v - want) <= 0.01, `100 m before the lap's end ${sp.rows[L - 100].v}, want ${want} (lap ${p.lengthM} m, rows ${L})`);
});

// An open level straight from rest: the first 2 m step is sqrt(2·k·a(0)·2), a(0) the thrust table at rest; twice the thrust is √2 times the speed.
test('from rest on the level the first step is the thrust table\'s, scaled by the car\'s thrust factor', () => {
  const { MACH6, accelAt } = require('../src/validate/limits.js');
  const segs = [seg(500, 0)], p = buildPath(segs, { step: 2, closed: false }), at = (k) => SP.speedProfile(p, segs, { car: { thrustK: k } }).rows;
  const r1 = at(1), r2 = at(2), want = Math.sqrt(2 * accelAt(MACH6, 0) * 2);
  assert.equal(r1[0].v, 0, 'an open track starts at rest');
  assert.ok(Math.abs(r1[2].v - want) <= 1e-9, `${r1[2].v}, want ${want}`);
  assert.ok(Math.abs(r2[2].v - want * Math.SQRT2) <= 1e-9, `${r2[2].v}, want ${want * Math.SQRT2}`);
});

// opts.stepM (the racing line's, racingline.js): the steps given are the distances driven. Steps of 4 m over stations 2 m apart: the first station
// after rest is sqrt(2·a(0)·4), √2 times the path's own; steps that are not n lengths at or above 0 are refused by name.
test('the step lengths it is given are the distances it drives, and a bad list of them is refused', () => {
  const { MACH6, accelAt } = require('../src/validate/limits.js');
  const segs = [seg(500, 0)], p = buildPath(segs, { step: 2, closed: false }), n = p.samples.length;
  const rows = SP.speedProfile(p, segs, { car: { thrustK: 1 }, stepM: new Array(n).fill(4) }).rows, want = Math.sqrt(2 * accelAt(MACH6, 0) * 4);
  assert.ok(Math.abs(rows[2].v - want) <= 1e-9, `${rows[2].v}, want ${want}`);
  for (const stepM of [new Array(n - 1).fill(2), [...new Array(n - 1).fill(2), -1], [...new Array(n - 1).fill(2), NaN], 'x']) assert.throws(() => SP.speedProfile(p, segs, { stepM }), /stepM must be \d+ lengths at or above 0/);
});

test('a layouts export writes each layout\'s profile beside its line, the same bytes', () => {
  const { layoutSet } = require('../src/export/layouts.js'), b = built(fixture('F1-bowl-default-lap-closed.core2.json'), false);
  const { files } = layoutSet('t180b_x', [{ layout: 'long', name: 'Long', main: true, b }]);
  assert.ok(Buffer.isBuffer(files['long/ai/t180_profile.csv']) && files['long/ai/t180_profile.csv'].equals(b.profile), Object.keys(files).join(', '));
});

test('a car with a number missing, below zero or not finite is refused by name', () => {
  const { segs, p } = halfLoop();
  for (const car of [{ mu: -1 }, { thrustK: NaN }, { brakeMps2: Infinity }, { massKg: undefined }]) {
    const k = Object.keys(car)[0];
    assert.throws(() => SP.speedProfile(p, segs, { car }), new RegExp(`the car's ${k} must be a number`));
  }
});

// F7 (an open test track: a hill, then a jump 200 m from the start): the car starts at rest, and its 200 m of run-up cannot reach the speed the jump needs to
// clear its landing at the heavier fall. That is the case the profile must SAY, at the lip, and not hide inside a speed column
test('a jump\'s window is the lip\'s floor and ceiling; a take-off that cannot reach it is named at the lip (F7: 200 m from rest)', () => {
  const b = built(fixture('F7-hill-then-jump.core2.json'), true), sp = b.speedProfile, { rows } = rowsOf(b.profile);
  assert.equal(sp.jumps.length, 1, JSON.stringify(sp.jumps));
  const w = sp.jumps[0], lip = rows[Math.round(w.s)];
  assert.ok(Number.isFinite(w.min) && Number.isFinite(w.max) && w.min < w.max, JSON.stringify(w));
  assert.ok(Math.abs(lip[COL.floor_kmh] - w.min * 3.6) <= 0.1 && Math.abs(lip[COL.ceiling_kmh] - w.max * 3.6) <= 0.1, `lip row ${lip.join(',')}, window ${JSON.stringify(w)}`);
  assert.ok(lip[COL.speed_kmh] < lip[COL.floor_kmh] && lip[COL.holds] === 0, `lip row ${lip.join(',')}`);
  assert.ok(sp.infeasible.some((x) => /cannot reach the floor/.test(x.reason) && x.s0 <= w.s && x.s1 >= w.s), JSON.stringify(sp.infeasible));
  assert.ok(b.warnings.some((x) => /^speed profile: the car cannot reach the floor here from the road before at s \d+–\d+ m; an AI cannot drive this stretch$/.test(x)), b.warnings.join(' | '));
  assert.ok(rows.filter((x) => x[COL.s_m] > w.s + 1 && x[COL.s_m] < w.s1 - 1).every((x) => x[COL.air] === 1), 'the flight\'s rows are in the air');
});
