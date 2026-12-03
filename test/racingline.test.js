// racingline.test.js: node --test test/racingline.test.js
// The racing line beside the AI line (src/export/racingline.js, D691 P1b): ai/t180_racing_line.csv, the speed profile's columns read on a line
// across the road's width of least curvature in the road's banked frame, kept inside the edges less a margin, plus the offset. Every folder is
// written under the OS temp directory and removed.
//
// TOLERANCES, stated before the runs:
// - Inside the edges: each station's offset within [right edge + margin, left edge − margin] to 1e-6 m (the solver clamps to the bounds exactly).
// - A row's point on the road: within 0.05 m of the surface point at its s and offset (src/markers/place.js surfaceAt). Both interpolate between
//   2 m stations, the row along the line's own chord, surfaceAt across the frame: the chord error is at most step²/(8R), 1.7 cm at R = 30 m
//   (place.js's own figure), and the offset is linear between stations on both.
// - The solver's known answers: 1e-5 m. It stops when no offset moves 1 µm; Gauss-Newton converges quadratically on a problem whose residual is
//   zero at the answer (the straightened wiggle) and the ring's answer is the edge itself, where the solver clamps exactly. (Restated before its
//   second run: the first statement, 1e-6 with a 1 mm stop, was written for a solver whose derivative froze the step lengths, which was wrong.)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const D = require('../src/core/document.js'), AD = require('../src/core/adapter.js'), FW = require('../src/export/fromwords.js');
const Prof = require('../src/geom/profile.js');
const { surfaceAt } = require('../src/markers/place.js');
const { startLayout } = require('../app/core/coreshell.js');
const RL = require('../src/export/racingline.js'), SP = require('../src/export/speedprofile.js');

const made = [];
test.after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
const fixture = (file) => D.parse(fs.readFileSync(path.join(__dirname, 'fixtures', file), 'utf8'));
function argsOf(doc, test) {
  const segs = AD.toSegments(doc), lift = (q) => AD.offsetPath(doc, segs, q), start = { pos: doc.start.pos.slice(), theta: doc.start.heading, p: doc.start.pitch };
  return [segs, { name: 'line', liftPath: lift, start }, { markers: startLayout(segs, lift, start, { open: !!test }), test: !!test }];
}
const rowsOf = (bytes) => { const [head, ...body] = bytes.toString('utf8').trim().split('\n'); return { head, rows: body.map((l) => l.split(',').map(Number)) }; };
const COL = Object.fromEntries(RL.LINE_HEADER.split(',').map((k, i) => [k, i]));
/** The stations of a built export with their allowed offsets, read here from the cross-sections (not from the module). */
function bounds(b, segs) {
  const all = b.path.samples, S = b.path.closed ? all.slice(0, -1) : all, s0 = []; { let a = all[0].s; for (const g of segs) { s0.push(a); a += g.length; } }
  return S.map((sm) => { const g = segs[sm.seg]; if (g.kind !== 'road') return null; const P = Prof.readAt(g, sm.s - s0[sm.seg]); return { lo: P.u[0] + RL.MARGIN_M, hi: P.u[P.u.length - 1] - RL.MARGIN_M, w: P.u[P.u.length - 1] - P.u[0] }; });
}

test('a closed lap\'s export writes ai/t180_racing_line.csv beside the profile: the profile\'s rows and columns, the offset, each point on the road', () => {
  const doc = fixture('F1-bowl-default-lap-closed.core2.json'), [segs, meta, o] = argsOf(doc, false), dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180b-line-')); made.push(dir);
  const r = FW.exportSegments(segs, meta, { ...o, outDir: dir, variant: 'block' }), f = r.folders[0];
  assert.ok(f.files.includes('ai/t180_racing_line.csv') && f.files.includes('ai/t180_profile.csv') && f.files.includes('ai/fast_lane.ai'), f.files.join(', '));
  const { head, rows } = rowsOf(fs.readFileSync(path.join(f.dir, 'ai', 't180_racing_line.csv'))), prof = rowsOf(fs.readFileSync(path.join(f.dir, 'ai', 't180_profile.csv')));
  assert.equal(head, 's_m,x,y,z,speed_kmh,floor_kmh,ceiling_kmh,air,holds,offset_m');
  assert.equal(rows.length, prof.rows.length, 'one row for each of the profile\'s metres');
  assert.deepEqual(rows.map((x) => x[COL.s_m]), prof.rows.map((x) => x[0]), 'the same metres of road');
  assert.ok(rows.every((x) => x.length === 10 && x.every(Number.isFinite)), 'every row has ten numbers');
  const b = FW.buildFromSegments(segs, meta, o);
  let worst = 0;
  for (const x of rows) { const q = surfaceAt(b.path, segs, x[COL.s_m], x[COL.offset_m]).pos; worst = Math.max(worst, Math.hypot(q[0] - x[1], q[1] - x[2], q[2] - x[3])); }
  assert.ok(worst <= 0.05, `a row is ${worst} m from the road surface at its s and offset`);
  assert.ok(rows.some((x) => Math.abs(x[COL.offset_m]) > 5), 'the line uses the width');
});

for (const [file, test_, what] of [['F2-halfpipe-default-lap-closed.core2.json', false, 'a cupped road (the half-pipe, walls to 31°)'], ['F5-flat-20m-bank-30.core2.json', true, 'a banked road (20 m wide, banked to 30°)']]) {
  test(`on ${what} the line stays inside the edges less the margin, at every station`, () => {
    const doc = fixture(file), [segs, meta, o] = argsOf(doc, test_), b = FW.buildFromSegments(segs, meta, o), lim = bounds(b, segs), u = b.racingLine.u;
    assert.equal(u.length, lim.length);
    const out = [];
    lim.forEach((x, i) => { if (x && x.w > 2 * RL.MARGIN_M && !(u[i] >= x.lo - 1e-6 && u[i] <= x.hi + 1e-6)) out.push(`${i}: ${u[i]} not in [${x.lo}, ${x.hi}]`); });
    assert.deepEqual(out.slice(0, 5), [], `${out.length} stations outside`);
    assert.ok(Math.max(...Array.from(u, Math.abs)) > 2, 'the line leaves the centre');
  });
}

// What the line promises is the least turn in the road's plane, not the least time. First written as "on a cupped closed lap the racing line is quicker
// than the centreline", which is FALSE for this method and was replaced before any commit: on F2 the converged line laps in 14.00 s and the centreline in
// 13.13 s at the same car, because riding the wall is carried by the surface's own curvature, which this cost does not count (D691 P1b hand-back §4).
test('on a cupped and a bowled closed lap the line turns less in the road\'s plane than the centreline does (the cost read here from the points)', () => {
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
  // Σ ds (L̂ · κ)², κ the second difference of three points, L̂ = U × (the chord's direction): written here, not taken from the module
  const turn = (S) => { const n = S.length; let J = 0; for (let i = 0; i < n; i++) { const a = S[(i - 1 + n) % n].pos, p = S[i].pos, c = S[(i + 1) % n].pos;
    const h0 = Math.hypot(...[0, 1, 2].map((k) => p[k] - a[k])), h1 = Math.hypot(...[0, 1, 2].map((k) => c[k] - p[k])), k = [0, 1, 2].map((j) => 2 * (a[j] / (h0 * (h0 + h1)) - p[j] / (h0 * h1) + c[j] / (h1 * (h0 + h1))));
    const L = unit(cross(S[i].U, unit([0, 1, 2].map((j) => c[j] - a[j])))); J += (h0 + h1) / 2 * (L[0] * k[0] + L[1] * k[1] + L[2] * k[2]) ** 2; } return J; };
  for (const file of ['F2-halfpipe-default-lap-closed.core2.json', 'F1-bowl-default-lap-closed.core2.json']) {
    const doc = fixture(file), [segs, meta, o] = argsOf(doc, false), b = FW.buildFromSegments(segs, meta, o), line = RL.racingLine(b.path, segs);
    const centre = turn(b.path.samples.slice(0, -1)), mine = turn(line.samples);
    assert.ok(mine < 0.99 * centre, `${file}: the line's ${mine}, the centreline's ${centre}`);
  }
});

// F7 itself is straight, and its line is the centre everywhere with or without the pins (a pin dropped there changed nothing: the harness's R8 survived
// it, so the row was empty). The turned copy below bends both roads (0.005 per m, the landing's first two values and the grid's 80 m left straight, as
// the document rules ask) so the line leaves the centre away from the jump and only the pins keep it there near the jump.
const turnedF7 = () => { const j = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'F7-hill-then-jump.core2.json'), 'utf8'));
  j.pieces[0].channels.kh = j.pieces[0].channels.kh.map((x, i) => (i < 6 ? 0 : 0.005)); j.pieces[2].channels.kh = j.pieces[2].channels.kh.map((x, i) => (i < 2 ? 0 : 0.005));
  return D.parse(JSON.stringify(j)); };
test('around a jump the line is the centre from PIN_JUMP_M before the lip to PIN_AFTER_M after the landing, so its flight and its window are the profile\'s (F7 turned: a hill, then a jump, in a bend)', () => {
  const doc = turnedF7(), [segs, meta, o] = argsOf(doc, true), b = FW.buildFromSegments(segs, meta, o), u = b.racingLine.u;
  assert.ok(Math.max(...u.map(Math.abs)) > 5, 'away from the jump the line leaves the centre');
  const all = b.path.samples, s0 = []; { let a = all[0].s; for (const g of segs) { s0.push(a); a += g.length; } }
  const gaps = segs.map((g, k) => (g.kind === 'gap' ? [s0[k] - RL.PIN_JUMP_M, s0[k] + g.length + RL.PIN_AFTER_M] : null)).filter(Boolean);
  assert.ok(gaps.length >= 1, 'F7 has a jump');
  const near = all.map((sm, i) => i).filter((i) => gaps.some(([a, z]) => all[i].s >= a && all[i].s <= z));
  assert.ok(near.length > 20);
  assert.deepEqual(near.filter((i) => u[i] !== 0), [], 'every station from PIN_JUMP_M before the lip to PIN_AFTER_M after the landing is at the centre');
  const line = rowsOf(b.racingLineCsv).rows, prof = rowsOf(b.profile).rows;
  assert.deepEqual(line.map((x) => x[COL.air]), prof.map((x) => x[7]), 'the same metres in the air');
  const lip = prof.findIndex((x) => x[7] === 1) - 1;
  assert.deepEqual([line[lip][COL.floor_kmh], line[lip][COL.ceiling_kmh]], [prof[lip][5], prof[lip][6]], 'the take-off\'s window is the centreline\'s');
});

test('the line\'s speeds are driven over the line\'s own length: its lap matches the profile of a path laid along the line itself to 1 %', () => {
  for (const [file, test_] of [['F2-halfpipe-default-lap-closed.core2.json', false], ['F5-flat-20m-bank-30.core2.json', true]]) {
    const doc = fixture(file), [segs, meta, o] = argsOf(doc, test_), b = FW.buildFromSegments(segs, meta, o), line = RL.racingLine(b.path, segs);
    // the path along the line: its own points, s its own arc length (so no step is handed over: the profile drives the distances it measures)
    const sm = line.samples, s = [0]; for (let i = 1; i < sm.length; i++) s.push(s[i - 1] + Math.hypot(...[0, 1, 2].map((k) => sm[i].pos[k] - sm[i - 1].pos[k])));
    const wrap = b.path.closed ? Math.hypot(...[0, 1, 2].map((k) => sm[0].pos[k] - sm[sm.length - 1].pos[k])) : 0, L = s[s.length - 1] + wrap;
    const samples = sm.map((x, i) => ({ ...x, s: s[i], seg: 0 })); if (b.path.closed) samples.push({ ...samples[0], s: L });
    const own = SP.speedProfile({ samples, closed: b.path.closed, lengthM: L }, [{ kind: 'road', length: L }]);
    let tOwn = 0; for (let m = 1; m < own.rows.length; m++) tOwn += 1 / Math.max(0.1, (own.rows[m].v + own.rows[m - 1].v) / 2);
    if (b.path.closed) tOwn += (L - (own.rows.length - 1)) / Math.max(0.1, (own.rows[0].v + own.rows[own.rows.length - 1].v) / 2);
    const r = rowsOf(b.racingLineCsv).rows; let t = 0;
    for (let m = 0; m < (b.path.closed ? r.length : r.length - 1); m++) { const a = r[m], c = r[(m + 1) % r.length]; t += Math.hypot(c[1] - a[1], c[2] - a[2], c[3] - a[3]) / Math.max((a[4] + c[4]) / 7.2, 0.1); }
    assert.ok(Math.abs(t - tOwn) / tOwn < 0.01, `${file}: the line's file ${t.toFixed(3)} s, the path along the line ${tOwn.toFixed(3)} s`);
    // and row by row: the lap alone let the centreline's step lengths through (0.03 % on these fixtures; the harness's R9 and R10). Each file row's
    // place along the line is the line's own arc at that row's centreline s; the speed there is the path-along-the-line's. Measured on the tip, the
    // median gap was 0.007 m/s on all three fixtures; with the centreline's steps it was 0.19 to 0.71 m/s.
    const cs = sm.map((x) => x.s - sm[0].s), along = (x) => { let k = 0; while (k < cs.length - 2 && cs[k + 1] < x) k++; const q = Math.min(1, Math.max(0, (x - cs[k]) / ((cs[k + 1] - cs[k]) || 1))); return s[k] + q * (s[k + 1] - s[k]); };
    const vOwn = (x) => { const m = Math.min(own.rows.length - 2, Math.floor(x)), q = x - m; return own.rows[m].v * (1 - q) + own.rows[m + 1].v * q; };
    const gaps = r.map((x) => Math.abs(x[4] / 3.6 - vOwn(along(x[0] - r[0][0])))).sort((p, q) => p - q);
    assert.ok(gaps[gaps.length >> 1] < 0.05, `${file}: the median gap per row is ${gaps[gaps.length >> 1].toFixed(3)} m/s`);
  }
});

// THE SOLVER on surfaces with a known answer (flat: the point is p0 + e·u, the normal straight up)
const flat = (p0, e, lo, hi, pin = false) => ({ at: (u) => ({ p: [p0[0] + e[0] * u, p0[1] + e[1] * u, p0[2] + e[2] * u], e, n: [0, 1, 0] }), lo, hi, pin, p0 });
test('the solver straightens a road that wiggles inside its width: the line is the straight between the pinned ends', () => {
  const A = 3, lam = 100, st = [];
  for (let i = 0; i <= 200; i++) { const x = i, z = A * Math.sin(2 * Math.PI * x / lam); st.push(flat([x, 0, z], [0, 0, -1], -A - 1, A + 1, i === 0 || i === 200)); }
  const u = RL.solveLine(st, { closed: false });
  const bad = st.map((s, i) => Math.abs(u[i] - s.p0[2])).filter((d) => d > 1e-5);
  assert.deepEqual(bad, [], 'every offset brings the line to z = 0');
});

test('the solver holds the line at an edge it would go past: a wiggle wider than the road is cut as far as the edges allow', () => {
  const A = 3, lam = 100, w = 1, st = [];
  for (let i = 0; i <= 200; i++) { const x = i, z = A * Math.sin(2 * Math.PI * x / lam); st.push(flat([x, 0, z], [0, 0, -1], -w, w, i === 0 || i === 200)); }
  const u = RL.solveLine(st, { closed: false });
  assert.ok(st.every((s, i) => u[i] >= -w - 1e-9 && u[i] <= w + 1e-9), 'inside the edges');
  // held AT the edge at each of the wiggle's peaks (stations 25, 75, 125, 175), and there only: the line is less curved than the edge it touches,
  // so it meets it at a point (first written as "more than 20 stations at an edge", which was wrong: corrected after its first run)
  assert.deepEqual([25, 75, 125, 175].map((i) => Math.abs(u[i])), [w, w, w, w], 'at the edge at each peak');
  const k2 = (z, i) => z[i - 1] - 2 * z[i] + z[i + 1], line = st.map((s, i) => s.p0[2] - u[i]), road = st.map((s) => s.p0[2]);
  for (let i = 1; i < 200; i++) assert.ok(Math.abs(k2(line, i)) < Math.abs(k2(road, 25)), `station ${i}: the line turns ${k2(line, i)}, the road's peak ${k2(road, 25)}`);
});

test('on a closed flat ring the least-curvature line is the outer edge, all the way round (the lap\'s wrap)', () => {
  const R = 100, n = 300, w = 5, st = [];
  for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n, p = [R * Math.cos(a), 0, R * Math.sin(a)], out = [Math.cos(a), 0, Math.sin(a)]; st.push(flat(p, out, -w, w)); }
  const u = RL.solveLine(st, { closed: true });
  assert.ok(Array.from(u).every((x) => Math.abs(x - w) < 1e-5), `offsets ${Math.min(...u)}–${Math.max(...u)}, want ${w}`);
});

test('a margin that is not a number at or above 0 is refused by name', () => {
  const doc = fixture('F1-bowl-default-lap-closed.core2.json'), [segs, meta, o] = argsOf(doc, false), b = FW.buildFromSegments(segs, meta, o);
  for (const marginM of [-1, NaN, Infinity]) assert.throws(() => RL.racingLine(b.path, segs, { marginM }), /the margin must be a number/);
});
