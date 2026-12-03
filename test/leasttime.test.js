// leasttime.test.js: node --test test/leasttime.test.js
// The least-time line beside the racing line (src/export/leasttime.js, D691 P1c): ai/t180_time_line.csv, the speed profile's columns read on the
// line across the road's width whose lap, as the profile times it, is least, kept inside the edges less the margin, plus the offset. Every folder
// is written under the OS temp directory and removed.
//
// TOLERANCES, stated before the runs:
// - Inside the edges: to 1e-6 m (every move is clamped to the bounds exactly).
// - A row's point on the road: within 0.05 m of the surface point at its s and offset (racingline.test.js's figure and reason).
// - Its own time: the lap the search reports equals the lap of the same offsets rebuilt from nothing to 1e-9 s (the same arithmetic in the same
//   order; only the rebuilding differs), and the file's lap, from its own rows, is within 1 % of it (rows per metre, linear between stations).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const D = require('../src/core/document.js'), AD = require('../src/core/adapter.js'), FW = require('../src/export/fromwords.js');
const Prof = require('../src/geom/profile.js');
const { surfaceAt } = require('../src/markers/place.js');
const { startLayout } = require('../app/core/coreshell.js');
const RL = require('../src/export/racingline.js'), LT = require('../src/export/leasttime.js');

const made = [];
test.after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
const fixture = (file) => D.parse(fs.readFileSync(path.join(__dirname, 'fixtures', file), 'utf8'));
function argsOf(doc, test) {
  const segs = AD.toSegments(doc), lift = (q) => AD.offsetPath(doc, segs, q), start = { pos: doc.start.pos.slice(), theta: doc.start.heading, p: doc.start.pitch };
  return [segs, { name: 'line', liftPath: lift, start }, { markers: startLayout(segs, lift, start, { open: !!test }), test: !!test }];
}
const rowsOf = (bytes) => { const [head, ...body] = bytes.toString('utf8').trim().split('\n'); return { head, rows: body.map((l) => l.split(',').map(Number)) }; };
const COL = Object.fromEntries(RL.LINE_HEADER.split(',').map((k, i) => [k, i]));
// the lap from a file's own rows: each step's length over the mean of its ends' speeds (km/h in the file)
const lapOfRows = (rows, closed) => { let t = 0; for (let m = 0; m < (closed ? rows.length : rows.length - 1); m++) { const a = rows[m], c = rows[(m + 1) % rows.length]; t += Math.hypot(c[1] - a[1], c[2] - a[2], c[3] - a[3]) / Math.max((a[4] + c[4]) / 7.2, 0.1); } return t; };
const built = new Map();
function build(file, test_) {
  if (!built.has(file)) { const doc = fixture(file), [segs, meta, o] = argsOf(doc, test_); built.set(file, { segs, meta, o, b: FW.buildFromSegments(segs, meta, o) }); }
  return built.get(file);
}

test('a closed lap\'s export writes ai/t180_time_line.csv beside the racing line: the profile\'s rows and columns, the offset, each point on the road', () => {
  const doc = fixture('F1-bowl-default-lap-closed.core2.json'), [segs, meta, o] = argsOf(doc, false), dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180b-time-')); made.push(dir);
  const r = FW.exportSegments(segs, meta, { ...o, outDir: dir, variant: 'block' }), f = r.folders[0];
  assert.ok(f.files.includes('ai/t180_time_line.csv') && f.files.includes('ai/t180_racing_line.csv') && f.files.includes('ai/fast_lane.ai'), f.files.join(', '));
  const { head, rows } = rowsOf(fs.readFileSync(path.join(f.dir, 'ai', 't180_time_line.csv'))), prof = rowsOf(fs.readFileSync(path.join(f.dir, 'ai', 't180_profile.csv')));
  assert.equal(head, 's_m,x,y,z,speed_kmh,floor_kmh,ceiling_kmh,air,holds,offset_m');
  assert.deepEqual(rows.map((x) => x[COL.s_m]), prof.rows.map((x) => x[0]), 'the same metres of road');
  assert.ok(rows.every((x) => x.length === 10 && x.every(Number.isFinite)), 'every row has ten numbers');
  const { b } = build('F1-bowl-default-lap-closed.core2.json', false);
  let worst = 0;
  for (const x of rows) { const q = surfaceAt(b.path, segs, x[COL.s_m], x[COL.offset_m]).pos; worst = Math.max(worst, Math.hypot(q[0] - x[1], q[1] - x[2], q[2] - x[3])); }
  assert.ok(worst <= 0.05, `a row is ${worst} m from the road surface at its s and offset`);
});

for (const [file, test_, what] of [['F2-halfpipe-default-lap-closed.core2.json', false, 'a cupped road (the half-pipe)'], ['F5-flat-20m-bank-30.core2.json', true, 'a banked road (20 m wide, banked to 30°)']]) {
  test(`on ${what} the line stays inside the edges less the margin, at every station`, () => {
    const { b, segs } = build(file, test_), u = b.timeLine.u, all = b.path.samples, S = b.path.closed ? all.slice(0, -1) : all, s0 = [];
    { let a = all[0].s; for (const g of segs) { s0.push(a); a += g.length; } }
    assert.equal(u.length, S.length);
    const out = [];
    S.forEach((sm, i) => { const g = segs[sm.seg]; if (g.kind !== 'road') return; const P = Prof.readAt(g, sm.s - s0[sm.seg]), lo = P.u[0] + RL.MARGIN_M, hi = P.u[P.u.length - 1] - RL.MARGIN_M;
      if (hi > lo && !(u[i] >= lo - 1e-6 && u[i] <= hi + 1e-6)) out.push(`${i}: ${u[i]} not in [${lo}, ${hi}]`); });
    assert.deepEqual(out.slice(0, 5), [], `${out.length} stations outside`);
  });
}

test('on a cupped and a bowled closed lap and a banked open road the line is quicker than every start: the centreline, the racing line, the least grip demand', () => {
  for (const [file, test_] of [['F2-halfpipe-default-lap-closed.core2.json', false], ['F1-bowl-default-lap-closed.core2.json', false], ['F5-flat-20m-bank-30.core2.json', true]]) {
    const { b } = build(file, test_), t = b.timeLine;
    assert.equal(t.bad, 0, `${file}: every station drivable`);
    for (const k of ['centreLapS', 'racingLapS', 'gripLapS']) assert.ok(t.lapS < t[k], `${file}: the line's lap ${t.lapS} s, the ${k} ${t[k]} s`);
  }
});

test('the lap it reports is the lap of its offsets rebuilt from nothing, and the file\'s own rows lap within 1 % of it', () => {
  for (const [file, test_] of [['F2-halfpipe-default-lap-closed.core2.json', false], ['F5-flat-20m-bank-30.core2.json', true]]) {
    const { b, segs } = build(file, test_), { S, stations } = RL.stationsOf(b.path, segs, RL.MARGIN_M);
    const again = LT.lapOf(b.path, segs, S, stations, b.timeLine.u);
    assert.ok(Math.abs(again.lapS - b.timeLine.lapS) < 1e-9, `${file}: reported ${b.timeLine.lapS} s, rebuilt ${again.lapS} s`);
    const rows = rowsOf(b.timeLineCsv).rows, t = lapOfRows(rows, b.path.closed);
    assert.ok(Math.abs(t - again.lapS) / again.lapS < 0.01, `${file}: the file's lap ${t} s, the line's ${again.lapS} s`);
  }
});

// F7 turned, as racingline.test.js: both roads bent (0.005 per m) so a line has a reason to leave the centre near the jump
const turnedF7 = () => { const j = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'F7-hill-then-jump.core2.json'), 'utf8'));
  j.pieces[0].channels.kh = j.pieces[0].channels.kh.map((x, i) => (i < 6 ? 0 : 0.005)); j.pieces[2].channels.kh = j.pieces[2].channels.kh.map((x, i) => (i < 2 ? 0 : 0.005));
  return D.parse(JSON.stringify(j)); };
test('around a jump the line is the centre from PIN_JUMP_M before the lip to PIN_AFTER_M after the landing, and the take-off\'s window is the profile\'s (F7 turned)', () => {
  const doc = turnedF7(), [segs, meta, o] = argsOf(doc, true), b = FW.buildFromSegments(segs, meta, o), u = b.timeLine.u, all = b.path.samples, s0 = [];
  { let a = all[0].s; for (const g of segs) { s0.push(a); a += g.length; } }
  const gaps = segs.map((g, k) => (g.kind === 'gap' ? [s0[k] - RL.PIN_JUMP_M, s0[k] + g.length + RL.PIN_AFTER_M] : null)).filter(Boolean);
  const near = all.map((sm, i) => i).filter((i) => i < u.length && gaps.some(([a, z]) => all[i].s >= a && all[i].s <= z));
  assert.ok(near.length > 20 && Math.max(...u.map(Math.abs)) > 2, 'the line leaves the centre away from the jump');
  assert.deepEqual(near.filter((i) => u[i] !== 0), [], 'every pinned station is at the centre');
  const line = rowsOf(b.timeLineCsv).rows, prof = rowsOf(b.profile).rows, lip = prof.findIndex((x) => x[7] === 1) - 1;
  assert.deepEqual([line[lip][COL.floor_kmh], line[lip][COL.ceiling_kmh]], [prof[lip][5], prof[lip][6]], 'the take-off\'s window is the centreline\'s');
});

test('the same road gives the same bytes twice (a fixed number of tries, no clock)', () => {
  const doc = fixture('F5-flat-20m-bank-30.core2.json'), [segs, meta, o] = argsOf(doc, true);
  assert.ok(FW.buildFromSegments(segs, meta, o).timeLineCsv.equals(FW.buildFromSegments(segs, meta, o).timeLineCsv));
});

test('a bad margin, a start of the wrong length and a bad car are refused', () => {
  const { b, segs } = build('F5-flat-20m-bank-30.core2.json', true);
  assert.throws(() => LT.timeLine(b.path, segs, { marginM: -1 }), /margin must be a number at or above 0/);
  assert.throws(() => LT.timeLine(b.path, segs, { start: [0, 0, 0] }), /the start must be \d+ offsets/);
  assert.throws(() => LT.timeLine(b.path, segs, { car: { mu: NaN } }), /the car's mu must be a number/);
});

// (first written as "on a flat road the grip-demand line is the racing line"; F5's bank varies along it, so its surface carries normal curvature
// and the two lines differ: restated before the row ever ran)
test('the least-grip-demand start with no grip to spare (mu 0) is the racing line: the same cost squared, the same offsets to 1e-6 m', () => {
  for (const [file, test_] of [['F5-flat-20m-bank-30.core2.json', true], ['F2-halfpipe-default-lap-closed.core2.json', false]]) {
    const { b, segs } = build(file, test_), { stations } = RL.stationsOf(b.path, segs, RL.MARGIN_M), closed = !!b.path.closed;
    const a = RL.solveLine(stations, { closed }), g = RL.solveLine(stations, { closed, gripMu: 0 });
    const worst = Math.max(...Array.from(a, (x, i) => Math.abs(x - g[i])));
    assert.ok(worst <= 1e-6, `${file}: the two differ by ${worst} m`);
  }
});
