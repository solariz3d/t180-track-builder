// export_apron_level.test.js: node --test test/export_apron_level.test.js
// THE APRON'S SLOPE FROM LEVEL (src/export/underskin.js plankAt, levelRoll, plankIn; apron.js apronSettingsOf `level`). A slope the track sets is measured
// from level in the section: on each row the high side's plank is laid at the slope plus its roll, and the low side's mirrors it (the same fall from the road), so on
// a bank 0° is a level shelf on the high side and the low side drops away from the road as steeply (export_apron_low_side.test.js). A slope left
// unset keeps the road's own lateral, as before. Rows:
//   row 1  with no roll the level plank is the road-relative one, to the byte: on a flat road, a cup and a climbing turn, the edge laid from level equals the edge laid
//         road-relative, node for node, every position, normal and index; and a track that sets no slope is laid road-relative on a bank too
//   row 2  on a road banked 30° the plank at a set 0, 15 and 30° lies that far below level on the high side, and on the low side its mirror (twice the bank further), within 0.1°, on world axes
//   row 4  Undo and Redo of a set slope on a banked track: the document's text and its edge come back bit for bit
//   row 6  on that bank at 0, 15 and 30° the hull holds: the skin's edge vertex is the apron's join to the bit (no crack), and every run goes down and in from the tip
//   row 7  where level means nothing the roll used fades: rolled past 90° or with the section vertical, none; between 60° and 90°, part; never more than 30°
//   row 8  the pass-clearance rule reads the same plank: on the bank, a set slope's apron points lie at the export's angle from level
//   row 9  THE CAP (underskin.js levelFall, LEVEL_FALL_TABLE): the roll never takes a plank further from the road than the underside's depth allows. On
//         banks of 10, 20, 30 and 55° at the table's ends and the default depth, at 0, 15 and 30°, the hull keeps row 31's checks (down and in from the tip, only
//         flattening, no corner, 0.15 m off the road); apron.js levelCapOf finds exactly where it binds, and the page says it in words (Track ▸ Edge apron, the status line)
//   (rows 2 and 8 read the cap: on the 30° bank the high side lies at the cap, the low side mirrors it)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/core/document.js');
const { extend } = require('../src/core/extend.js');
const A = require('../src/core/adapter.js');
const G = require('../src/geom/index.js');
const S = require('../src/export/underskin.js');
const AP = require('../src/export/apron.js');
const { layEdge } = require('../src/export/edgelay.js');
const DEG = Math.PI / 180;

const meshOf = (doc) => { const segs = A.toSegments(doc), { path } = A.toPath(doc), mesh = G.buildMesh(path, segs); return { segs, mesh, path }; };
const road = (first, len = 60, extra = {}) => extend(D.createDoc('level'), { length: len, family: 'bowl', first, ...extra });
const BANK30 = () => road({ w: 20, c: 0, phi: 30 * DEG });
const turnWorld = (M, v) => [0, 1, 2].map((j) => v[0] * M[j] + v[1] * M[4 + j] + v[2] * M[8 + j]);
// every node of a scene, flattened in order: name, matrix, and each mesh's arrays as plain arrays
function flat(scene) { const out = []; const walk = (n) => { out.push({ name: n.name, matrix: n.matrix ? Array.from(n.matrix) : null, ...(n.type === 'mesh' ? { p: Array.from(n.positions), n: Array.from(n.normals), i: Array.from(n.indices) } : {}) }); (n.children || []).forEach(walk); }; walk(scene.root); return out; }
function lay(doc, opts, level) {
  const { segs, mesh } = meshOf(doc), a = AP.apronSettingsOf(opts);
  return AP.withApron(S.withUnderskin(mesh.scene, mesh, segs, { depthM: a.depthM, widthM: a.widthM, slopeDeg: a.slopeDeg, level }), mesh, segs, { widthM: a.widthM, slopeDeg: a.slopeDeg, depthM: a.depthM, level });
}
// each plank row's angle below level, on world axes, per side: { L: [..], R: [..] } (rows of full width only: a tapered row's tip is nearer)
function planks(scene) {
  const res = { L: [], R: [] };
  for (const tp of scene.root.children.filter((c) => /^APRON[LR]_/.test(c.name))) {
    const P = tp.children[0].positions, side = tp.name.startsWith('APRONL') ? 'L' : 'R';
    for (let i = 0; i < P.length / 3; i += 2) {
      const d = turnWorld(tp.matrix, [P[(i + 1) * 3] - P[i * 3], P[(i + 1) * 3 + 1] - P[i * 3 + 1], P[(i + 1) * 3 + 2] - P[i * 3 + 2]]), l = Math.hypot(...d);
      if (l >= 1.9) res[side].push(Math.asin(-d[1] / l) / DEG);
    }
  }
  return res;
}

test('row 1: with no roll the level plank is the road-relative one, to the byte (a flat road, a cup, a climbing turn); unset, a bank is laid road-relative', () => {
  const NOROLL = [['flat', road({ w: 20, c: 0 })], ['cupped 40°', road({ w: 20, c: 40 })], ['a climbing turn', road({ w: 20, c: 0, kh: 1 / 300, kv: 1 / 2000 })]];
  for (const [label, doc] of NOROLL) for (const slope of [0, 15, 25, 30]) {
    const o = { edgeApronSlopeDeg: slope };
    assert.equal(AP.apronSettingsOf(o).level, true, 'control: a set slope is from level');
    assert.deepEqual(flat(lay(doc, o, true)), flat(lay(doc, o, false)), `${label} at ${slope}°: the edge laid from level is the road-relative edge`);
  }
  // unset: the default follows the road's tilt, so on a bank it is exactly the road-relative edge (and not the level one)
  assert.equal(AP.apronSettingsOf({}).level, false);
  const bank = BANK30();
  assert.deepEqual(flat(layEdge(meshOf(bank).mesh.scene, meshOf(bank).mesh, meshOf(bank).segs, { lightHull: false })), flat(lay(bank, {}, false)), 'unset on a bank: road-relative');
  assert.notDeepEqual(flat(lay(bank, { edgeApronSlopeDeg: 25 }, true)), flat(lay(bank, { edgeApronSlopeDeg: 25 }, false)), 'control: on a bank a set 25° is not the default');
});

test('row 2: on a road banked 30° the plank at a set 0, 15 and 30° lies that far below level on the high side (held at the cap) and mirrored on the low, within 0.1°, on world axes', () => {
  const doc = BANK30(), high = (slope) => Math.min(slope, S.levelFallMax(1.5) - 30), low = (slope) => high(slope) + 60;   // the cap over the default 1.5 m: 31° from the road, 1° below level here; the low side the same fall from the road, 30° + 30° further below level
  for (const slope of [0, 15, 30]) {
    const { segs, mesh } = meshOf(doc), pl = planks(layEdge(mesh.scene, mesh, segs, { edgeApronSlopeDeg: slope, lightHull: false }));
    // the high side at the slope or, where the cap binds, at the cap; the low side its mirror, the same fall from the road
    const off = (side, want) => Math.max(...pl[side].map((a) => Math.abs(a - want)));
    for (const side of ['L', 'R']) assert.ok(pl[side].length >= 50, `control: ${pl[side].length} ${side} rows read`);
    const best = Math.min(Math.max(off('L', low(slope)), off('R', high(slope))), Math.max(off('R', low(slope)), off('L', high(slope))));
    assert.ok(best <= 0.1, `${slope}°: the planks lie ${best.toFixed(3)}° off ${low(slope)}° (low side) and ${high(slope)}° (high side) below level`);
  }
  // control: the default (unset) still tilts with the road: 25° from the lateral is 55° below level on the high side and 5° above on the low
  const { segs, mesh } = meshOf(doc), pl = planks(layEdge(mesh.scene, mesh, segs, { lightHull: false })), all = [...pl.L, ...pl.R];
  assert.ok(all.some((a) => Math.abs(a - 55) < 0.1) && all.some((a) => Math.abs(a + 5) < 0.1), 'control: unset, the plank follows the bank');
});

test('row 4: Undo and Redo of a set slope on a banked track bring back its text and its edge bit for bit', async () => {
  const { createCoreShell } = require('../app/core/coreshell.js');
  const sh = await createCoreShell({ brushFn: null, autosaveMs: 0 }); sh.adopt(BANK30()); const text = () => D.serialize(sh.getState().history.present), edge = () => { const d = sh.getState().history.present, { segs, mesh } = meshOf(d); return flat(layEdge(mesh.scene, mesh, segs, { ...require('../src/export/edgelay.js').edgeOptsOf(d), lightHull: false })); };
  const t0 = text(), e0 = edge();
  sh.setEdgeApronSlope(0);
  const t1 = text(), e1 = edge();
  assert.notEqual(t1, t0, 'control: the slope is set'); assert.notDeepEqual(e1, e0, 'control: the edge changed');
  sh.undo(); assert.equal(text(), t0); assert.deepEqual(edge(), e0, 'undo: the edge before');
  sh.redo(); assert.equal(text(), t1); assert.deepEqual(edge(), e1, 'redo: the edge after');
  assert.equal(sh.edgeApronSlopeFromLevel(), true);
});

// the full export, as export_apron row 9 makes it, and its final-scene check as export_finalscene reads it (the scene the kn5 is written from)
function exportDoc(doc, o = {}) {
  const FW = require('../src/export/fromwords.js'), { startLayout } = require('../app/core/coreshell.js');
  const segs = A.toSegments(doc), lift = (q) => A.offsetPath(doc, segs, q), start = { pos: doc.start.pos.slice(), theta: doc.start.heading, p: doc.start.pitch };
  return FW.buildFromSegments(segs, { name: 'apron', via: 'test', liftPath: lift, start }, { markers: startLayout(segs, lift, start), ...o });
}
function finalFindings(b) {
  const AR = require('../src/export/acready.js'), FS = require('../src/export/finalscene.js');
  return FS.checkFinalScene((AR.weldApronJoints || ((x) => x))(AR.weldSeams(AR.flattenForAc(b.scene))), { path: b.path, segments: b.segments, lane: b.pitLane, open: !b.path.closed });
}
// a closed lap that banks (test/fixtures finish-banked-end-leaves-road; the export takes a closed lap only)
function bankedLap() { return D.parse(require('fs').readFileSync(require('path').join(__dirname, 'fixtures', 'finish-banked-end-leaves-road.core2.json'), 'utf8')); }
test('row 6: on a closed lap that banks, at 0, 15 and 30° the final-scene check finds nothing the unset apron does not: no crack, no fold, no open edge of its own', () => {
  const doc = bankedLap(), kinds = (r) => [...new Set([...r.refuse, ...r.warn].map((x) => x.kind || x.message))].sort();
  const r0 = finalFindings(exportDoc(doc, { test: true }));
  { const { segs, mesh } = meshOf(doc); assert.notDeepEqual(flat(lay(doc, { edgeApronSlopeDeg: 15 }, true)), flat(lay(doc, { edgeApronSlopeDeg: 15 }, false)), 'control: the lap rolls, so its level edge is not the road-relative one'); }
  for (const slope of [0, 15, 30]) {
    const r = finalFindings(exportDoc(doc, { test: true, edgeApronSlopeDeg: slope }));
    assert.equal(r.refuse.length, 0, slope + '°: refused: ' + JSON.stringify(r.refuse).slice(0, 300));
    assert.deepEqual(kinds(r).filter((k) => !kinds(r0).includes(k)), [], slope + '°: findings the unset apron does not have: ' + JSON.stringify(r.warn).slice(0, 400));
  }
});

test('row 7: where level means nothing the roll used fades: past 90° or with the section vertical none, between 60° and 90° part, never more than 30°', () => {
  const at = (rollDeg, pitchDeg = 0) => { const r = rollDeg * DEG, c = Math.cos(pitchDeg * DEG); return S.levelRoll([Math.cos(r), Math.sin(r) * c, 0], [-Math.sin(r), Math.cos(r) * c, 0]); };
  assert.equal(at(0), 0); assert.ok(Math.abs(at(20) - 20) < 1e-9); assert.ok(Math.abs(at(-30) + 30) < 1e-9);
  assert.equal(at(45), 30); assert.equal(at(-60), -30);
  assert.ok(Math.abs(at(75) - 15) < 1e-9, `half faded at 75°: ${at(75)}`);
  assert.equal(at(90), 0); assert.equal(at(135), 0); assert.equal(at(180), 0);
  assert.equal(at(20, 85), 0, 'a section near vertical: none'); assert.ok(at(20, 0) === 20 || Math.abs(at(20, 0) - 20) < 1e-9);
  // continuous along a roll from 0 to 180 and along a pitch to vertical: no step over 1° between 0.5° apart
  let last = at(0), step = 0; for (let x = 0.5; x <= 180; x += 0.5) { const v = at(x); step = Math.max(step, Math.abs(v - last)); last = v; }
  last = at(20, 0); for (let p = 0.5; p <= 90; p += 0.5) { const v = at(20, p); step = Math.max(step, Math.abs(v - last)); last = v; }
  assert.ok(step <= 1, `the largest step is ${step.toFixed(3)}°`);
});

test('row 8: the pass-clearance rule reads the same plank: on the bank a set slope\'s apron points lie at the slope below level, and with none set, at the road\'s tilt', () => {
  const PC = require('../src/validate/passclear.js')._internal, doc = BANK30(), segs = A.toSegments(doc), { path } = A.toPath(doc), s = path.samples[Math.floor(path.samples.length / 2)];
  assert.ok(Math.abs(Math.abs(s.L[1]) - 0.5) < 1e-6 && Math.abs(s.U[1] - Math.cos(30 * DEG)) < 1e-6, `control: the path's frame is the world's, banked 30° (L.y ${s.L[1]}, U.y ${s.U[1]})`);
  const prof = require('../src/geom/profile.js').normalize(segs[s.seg].profile);
  for (const slope of [0, 15, 30]) {
    const rolls = [0, 1].map((i) => { const sec = PC.sectionOf(prof, 2, false, slope, 1.5); const o = sec.outs[i]; return S.levelRoll([s.L[0] * o, s.L[1] * o, s.L[2] * o], s.U); });
    const sec = PC.sectionOf(prof, 2, false, slope, 1.5, rolls);
    for (const [i, side] of [[0, 'A'], [1, 'B']]) {
      const pts = sec.pts.filter((p) => p.apron), tip = pts.filter((p) => p.u === (i === 0 ? sec.pts[0].u : pts[pts.length - 1].u)).pop();
      const e = sec.pts.find((p) => !p.apron && p.u === tip.u), dX = tip.X - e.X, dY = tip.Y - e.Y;
      const w = [s.L[0] * dX + s.U[0] * dY, s.L[1] * dX + s.U[1] * dY, s.L[2] * dX + s.U[2] * dY], below = Math.asin(-w[1] / Math.hypot(...w)) / DEG;
      const want = s.L[1] * sec.outs[i] > 0 ? Math.min(slope, S.levelFallMax(1.5) - 30) : Math.min(slope, S.levelFallMax(1.5) - 30) + 60;   // the high side held at the cap (row 9); the low side its mirror
      assert.ok(Math.abs(below - want) <= 0.1, `${slope}°, edge ${side}: the rule's plank lies ${below.toFixed(3)}° below level, not ${want}°`);
    }
  }
});

// row 31's closest point on a triangle (test/export_apron.test.js pointTri), copied
function pointTri(p, a, b, c) {
  const ab = sub3(b, a), ac = sub3(c, a), ap = sub3(p, a), d1 = dot3(ab, ap), d2 = dot3(ac, ap);
  if (d1 <= 0 && d2 <= 0) return Math.hypot(...ap);
  const bp = sub3(p, b), d3 = dot3(ab, bp), d4 = dot3(ac, bp); if (d3 >= 0 && d4 <= d3) return Math.hypot(...bp);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return Math.hypot(...sub3(p, [a[0] + v * ab[0], a[1] + v * ab[1], a[2] + v * ab[2]])); }
  const cp = sub3(p, c), d5 = dot3(ab, cp), d6 = dot3(ac, cp); if (d6 >= 0 && d5 <= d6) return Math.hypot(...cp);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return Math.hypot(...sub3(p, [a[0] + w * ac[0], a[1] + w * ac[1], a[2] + w * ac[2]])); }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); const bc = sub3(c, b); return Math.hypot(...sub3(p, [b[0] + w * bc[0], b[1] + w * bc[1], b[2] + w * bc[2]])); }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return Math.hypot(...sub3(p, [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]));
}
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// row 9: row 31's checks (test/export_apron.test.js) on one scene, without row 2's top (a plank on a bank over 30° is turned by 30° at most, so it is not level there)
function hullFaults(out) {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
  const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))) / DEG, tops = out.root.children.filter((c) => /^APRON[LR]_/.test(c.name)), J = AP.RUN_COLUMNS - 1;
  const bad = []; let rows = 0, span = 0, join = 0, steepens = 0, closest = Infinity;
  for (const tp of tops) {
    const right = tp.name.startsWith('APRONR'), road = out.root.children.find((c) => /^CELL_/.test(c.name) && c.matrix === tp.matrix).children[0];
    const sk = out.root.children.find((c) => /^SKIN_/.test(c.name) && c.matrix === tp.matrix).children[0], R = tp.children[0].positions.length / 6, mine = tops.filter((a) => a.matrix === tp.matrix);
    const C = sk.positions.length / 3 / R - mine.length * J, base = R * C + (right || mine.length === 1 ? 0 : R * J), at = (i, j) => (j === J ? i * C + (right ? 0 : C - 1) : base + i * J + j);
    const P = sk.positions, Nn = sk.normals, pt = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], T = tp.children[0].positions, K = road.positions.length / 3 / R, sec = AP.sideRows(road, K, right ? 0 : K - 1);
    for (let i = 0; i < R; i++) {
      const q = sec[i];
      for (let j = 0; j < J; j++) { const x = at(i, j); if (!(Nn[x * 3] * q.N[0] + Nn[x * 3 + 1] * q.N[1] + Nn[x * 3 + 2] * q.N[2] < 0)) bad.push(`${tp.name} row ${i}: the run's normal is not down`); }
      if (Math.hypot(T[i * 6 + 3] - T[i * 6], T[i * 6 + 4] - T[i * 6 + 1], T[i * 6 + 5] - T[i * 6 + 2]) < 1.9) continue;
      const run = Array.from({ length: J + 1 }, (_, j) => pt(at(i, j))), next = pt(i * C + (right ? 1 : C - 2)); rows++;
      for (let j = 1; j <= J; j++) { const d = sub(run[j], run[j - 1]); if (!(dot(d, q.N) < 1e-6 && dot(d, q.X) < 0)) bad.push(`${tp.name} row ${i} point ${j}: not down and in from the last`); }
      for (let j = 1; j < J; j++) { const a = sub(run[j], run[j - 1]), b = sub(run[j + 1], run[j]); span = Math.max(span, (ang(a, b) * 0.3) / ((Math.hypot(...a) + Math.hypot(...b)) / 2)); }
      join = Math.max(join, ang(sub(run[J], run[J - 1]), sub(next, run[J])));
      const fall = (a, b) => { const d = sub(b, a); return Math.atan2(-dot(d, q.N), -dot(d, q.X)); };
      let last = Infinity; for (let j = 0; j < J; j++) { const f = fall(run[j], run[j + 1]); steepens = Math.max(steepens, f - last); last = f; }
    }
    // row 25's floor, as row 31 reads it: every third skin vertex against every triangle of its own cell's road
    const RP = road.positions, I = road.indices, tri = (t) => [0, 1, 2].map((k) => [RP[I[t + k] * 3], RP[I[t + k] * 3 + 1], RP[I[t + k] * 3 + 2]]);
    for (let v = 0; v < P.length / 3; v += 3) for (let t = 0; t < I.length; t += 3) closest = Math.min(closest, pointTri(pt(v), ...tri(t)));
  }
  if (!(rows > 20)) bad.push(`control: ${rows} plank rows read`);
  if (!(span <= 5 && join <= 3)) bad.push(`the run turns ${span.toFixed(2)}° in 0.3 m and ${join.toFixed(2)}° at the skin`);
  if (!(steepens < 1 * DEG)) bad.push(`a run steepens ${(steepens / DEG).toFixed(2)}° going in`);
  if (!(closest >= 0.15)) bad.push(`the run comes ${closest.toFixed(3)} m from the road`);
  return bad;
}

test('row 9: the cap holds the hull: on banks of 10, 20, 30 and 55° over 1.2, 1.5 and 3 m, at 0, 15 and 30°, row 31\'s checks pass; the table rises with depth; row 31\'s red case holds, its plank at the cap, not 50° from the road', () => {
  for (const bank of [10, 20, 30, 55]) {
    const { segs, mesh } = meshOf(road({ w: 20, c: 0, phi: bank * DEG }));
    for (const depth of [1.2, 1.5, 3]) for (const slope of [0, 15, 30]) {
      const bad = hullFaults(layEdge(mesh.scene, mesh, segs, { edgeApronSlopeDeg: slope, undersideDepthM: depth, lightHull: false }));
      assert.deepEqual(bad.slice(0, 3), [], `${bank}° bank, ${depth} m, ${slope}°: ${bad.length} faults`);
    }
  }
  // the table is the measured one: deeper allows more, and the cap is 3° inside it
  const T = S.LEVEL_FALL_TABLE; assert.equal(T[0][0], D.UNDERSIDE_MIN_M); assert.equal(T[T.length - 1][0], D.UNDERSIDE_MAX_M);
  for (let k = 1; k < T.length; k++) assert.ok(T[k][1] > T[k - 1][1], `the table rises with depth (${T[k - 1]} then ${T[k]})`);
  assert.equal(S.levelFallMax(1.5), 31); assert.equal(S.levelFallMax(1.25), S.levelFallMax(1.2), 'between rows, the shallower row\'s (the smaller) cap');
  // row 31's red case before the cap (20° over 2 m on the 30° bank: the plank fell 50° from the road) holds, its plank at the cap (seen red with the cap taken out)
  const { segs, mesh } = meshOf(BANK30()), un = layEdge(mesh.scene, mesh, segs, { edgeApronSlopeDeg: 20, undersideDepthM: 2, lightHull: false });
  assert.deepEqual(hullFaults(un), [], 'with the cap, 20° over 2 m holds');
  const p = S.hullPlank(2, 20, true, 2), lp = S.plankAt({ ...p, fallMaxDeg: 90 }, [Math.cos(30 * DEG), Math.sin(30 * DEG), 0], [-Math.sin(30 * DEG), Math.cos(30 * DEG), 0]);
  assert.ok(Math.abs(Math.atan2(lp.drop, lp.W) / DEG - 50) < 1e-9 && !lp.capped, 'control: uncapped, the high side falls 50° from the road');
  const cp = S.plankAt(p, [Math.cos(30 * DEG), Math.sin(30 * DEG), 0], [-Math.sin(30 * DEG), Math.cos(30 * DEG), 0]);
  assert.ok(Math.abs(Math.atan2(cp.drop, cp.W) / DEG - S.levelFallMax(2)) < 1e-9 && cp.capped, `capped, it falls ${S.levelFallMax(2)}° from the road`);
});

test('row 9: where the cap binds the page says so with the angle it laid, in Track ▸ Edge apron and on the status line; where it does not, nothing is said', async () => {
  // levelCapOf on the path: the 30° bank at 15° over the default depth lays the high side 1° below level; at 1° it is not held back (31° from the road is the cap itself)
  const { path } = meshOf(BANK30());
  const c = AP.levelCapOf(path.samples, 15, 1.5);
  assert.ok(c && Math.abs(c.laidDeg - 1) < 1e-6 && Math.abs(c.bankDeg - 30) < 1e-6 && c.capDeg === 31, `held back to 1° below level on the 30° bank: ${JSON.stringify(c)}`);
  assert.equal(AP.levelCapOf(path.samples, 1, 1.5), null, 'at the cap exactly, not held back');
  assert.equal(AP.levelCapOf(meshOf(road({ w: 20, c: 0 })).path.samples, 30, 1.5), null, 'a road with no bank is never held back');
  assert.equal(AP.levelCapText(null), '');
  assert.match(AP.levelCapText(c), /Held back on the banking: where the road banks 30° \(at [0-9.]+ km\) the outer apron lies 1° below level, not 15° below\. Over this underside depth an apron may fall at most 31° from the road/);
  // the shell: the status line and Track ▸ Edge apron's line, on the bank and off it, set and unset
  const { createCoreShell } = require('../app/core/coreshell.js'), MI = require('../app/menubar/items.js');
  const menuText = (sh) => { const made = []; const doc = { createElement: (tag) => { const e = { tag, children: [], attrs: {}, value: '', textContent: '', append(...k) { this.children.push(...k); }, appendChild(k) { this.children.push(k); }, setAttribute(k, v) { this.attrs[k] = v; } }; made.push(e); return e; } }; MI.apronField(doc, sh); return made.filter((e) => /apron-help/.test(e.className || '')).map((e) => e.textContent).join(' | '); };
  const said = /Held back on the banking/;
  const sh = await createCoreShell({ brushFn: null, autosaveMs: 0 }); sh.adopt(BANK30());
  assert.doesNotMatch(menuText(sh), said, 'unset: the apron follows the road\'s tilt and nothing is held back');
  assert.match(menuText(sh), /Unset, the apron follows the road's tilt at 25°/, 'the menu says what unset does');
  const st = sh.setEdgeApronSlope(15), msg = (st && st.message) || sh.getState().message;
  assert.match(msg, /^edge apron slope 15°\. Held back on the banking: .* the outer apron lies 1° below level, not 15° below/, `the status line: ${msg}`);
  assert.match(menuText(sh), /Held back on the banking: .* lies 1° below level, not 15° below/, 'Track ▸ Edge apron says it');
  const st2 = sh.setUndersideDepth(3), msg2 = (st2 && st2.message) || sh.getState().message;
  assert.match(msg2, /^underside depth 3 m$/, `over 3 m the cap (52.25°) does not bind at 15° on a 30° bank: ${msg2}`);
  assert.doesNotMatch(menuText(sh), said);
  const flatSh = await createCoreShell({ brushFn: null, autosaveMs: 0 }); flatSh.adopt(road({ w: 20, c: 0 }));
  const st3 = flatSh.setEdgeApronSlope(30), msg3 = (st3 && st3.message) || flatSh.getState().message;
  assert.equal(msg3, 'edge apron slope 30°', 'no bank: nothing said'); assert.doesNotMatch(menuText(flatSh), said);
});
