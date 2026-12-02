// export_apron_low_side.test.js: node --test test/export_apron_low_side.test.js
// THE LOW SIDE OF A BANK (src/export/underskin.js levelFall). A slope the track sets is laid from level on the high side of a bank (with its cap), and the low side
// mirrors it: it falls the same angle from the road's lateral, so on a cup with the same rim on both sides the same angle below the road's edge surface, the other way.
// It drops away from the road as steeply as the high side, and never lies nearer level than the slope.
// Rows:
//   row 1  on a cupped bowl that banks up from 0 to 30° (slope 0, underside 3 m), on every full-width plank row: the low side's fall from the road equals the high
//         side's within 0.01° (each read against the road-relative plank of that side), and the high side lies at the slope below level within 0.001°
//   row 2  a banked turn (100 m straight, a 90° turn of 200 m banking to 30°, 150 m on at 30°), banked either way, at 0, 15 and 30° over 1.5 m: on the stretch banked
//         30° the high side lies at the slope below level, held at the cap where it binds, and the low side mirrors it: 60° further below level
//   row 3  with no bank the plank from level is the road-relative plank to the byte, so nothing changes on a road that does not bank
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/core/document.js');
const { extend } = require('../src/core/extend.js');
const TB = require('../src/core/turnby.js');
const A = require('../src/core/adapter.js');
const G = require('../src/geom/index.js');
const S = require('../src/export/underskin.js');
const AP = require('../src/export/apron.js');
const DEG = Math.PI / 180;

const meshOf = (doc) => { const segs = A.toSegments(doc), { path } = A.toPath(doc), mesh = G.buildMesh(path, segs); return { segs, mesh, path }; };
const turnWorld = (M, v) => [0, 1, 2].map((j) => v[0] * M[j] + v[1] * M[4 + j] + v[2] * M[8 + j]);
function lay(doc, opts, level) {
  const { segs, mesh } = meshOf(doc), a = AP.apronSettingsOf(opts);
  return AP.withApron(S.withUnderskin(mesh.scene, mesh, segs, { depthM: a.depthM, widthM: a.widthM, slopeDeg: a.slopeDeg, level }), mesh, segs, { widthM: a.widthM, slopeDeg: a.slopeDeg, depthM: a.depthM, level });
}
function flat(scene) { const out = []; const walk = (n) => { out.push({ name: n.name, matrix: n.matrix ? Array.from(n.matrix) : null, ...(n.type === 'mesh' ? { p: Array.from(n.positions), n: Array.from(n.normals), i: Array.from(n.indices) } : {}) }); (n.children || []).forEach(walk); }; walk(scene.root); return out; }
// every full-width plank row (its edge and tip at least 1.9 m apart), as its angle below level on world axes, keyed by node and row: { 'L|k|i': deg, 'R|k|i': deg }
function planks(scene) {
  const res = new Map(), seen = {};
  for (const tp of scene.root.children.filter((c) => /^APRON[LR]_/.test(c.name))) {
    const side = tp.name[5], k = `${tp.name}#${(seen[tp.name] = (seen[tp.name] || 0) + 1)}`, P = tp.children[0].positions;
    for (let i = 0; i < P.length / 3; i += 2) {
      const d = turnWorld(tp.matrix, [P[(i + 1) * 3] - P[i * 3], P[(i + 1) * 3 + 1] - P[i * 3 + 1], P[(i + 1) * 3 + 2] - P[i * 3 + 2]]), l = Math.hypot(...d);
      if (l >= 1.9) res.set(`${side}|${k.slice(7)}|${i}`, Math.asin(-d[1] / l) / DEG);
    }
  }
  return res;
}
// each row of a lay from level against the same row laid road-relative at the same slope: the road-relative plank falls the bank further below level on the low side
// than on the high, so a row's two sides (same node index, same row) give its bank, rr(low) − rr(high) = 2 · bank, and its low side
function sides(lv, rr, slope) {
  const out = [];
  for (const [key, a] of lv) {
    if (key[0] !== 'L') continue;
    const kR = 'R' + key.slice(1); if (!lv.has(kR) || !rr.has(key) || !rr.has(kR)) continue;
    const lowIsL = rr.get(key) >= rr.get(kR), bank = Math.abs(rr.get(key) - rr.get(kR)) / 2;
    out.push({ key, bank, low: lowIsL ? a : lv.get(kR), high: lowIsL ? lv.get(kR) : a, rrLow: lowIsL ? rr.get(key) : rr.get(kR), rrHigh: lowIsL ? rr.get(kR) : rr.get(key), slope });
  }
  return out;
}
// a cupped bowl that banks from 0 to 30° over 1,000 m after a 100 m straight
const CUP_BANK = () => extend(extend(D.createDoc('cup bank'), { length: 100, family: 'bowl', first: { w: 31, c: 15.5 } }), { length: 1000, targets: { phi: 30 * DEG } });
// a banked turn: 100 m straight, a 90° turn of 200 m banking to `sign` · 30°, 150 m on at that bank
const BANKED_TURN = (sign) => extend(TB.extendCorner(extend(D.createDoc('banked turn'), { length: 100, family: 'bowl', first: { w: 20, c: 0 } }), { length: 200, turnDeg: 90, targets: { phi: sign * 30 * DEG } }), { length: 150 });

test('row 1: on a cupped bowl banking up to 30°, the low side falls as far from the road as the high side, and the high side lies at the slope below level', () => {
  const doc = CUP_BANK(), o = { edgeApronSlopeDeg: 0, undersideDepthM: 3 }, rows = sides(planks(lay(doc, o, true)), planks(lay(doc, o, false)), 0);
  assert.ok(rows.length >= 200 && rows.some((r) => r.bank > 14 && r.bank < 16) && rows.some((r) => r.bank > 29), `control: ${rows.length} rows read, banked up to ${Math.max(...rows.map((r) => r.bank)).toFixed(2)}°`);
  // each side's fall from the road, past the road-relative plank of that slope: the high side's is its roll, and the low side's must be the same
  const unmirrored = rows.filter((r) => Math.abs((r.low - r.rrLow) - (r.high - r.rrHigh)) > 0.01), highOff = rows.filter((r) => Math.abs(r.high - 0) > 0.001);
  assert.equal(unmirrored.length, 0, `${unmirrored.length} rows are not mirrored, the worst ${unmirrored.length ? (() => { const w = unmirrored.reduce((a, b) => (Math.abs((b.low - b.rrLow) - (b.high - b.rrHigh)) > Math.abs((a.low - a.rrLow) - (a.high - a.rrHigh)) ? b : a)); return `${((w.low - w.rrLow) - (w.high - w.rrHigh)).toFixed(3)}° at ${w.bank.toFixed(2)}`; })() : 0}° of bank`);
  assert.equal(highOff.length, 0, `${highOff.length} high-side rows are not level, the worst ${highOff.length ? Math.max(...highOff.map((r) => Math.abs(r.high))).toFixed(4) : 0}°`);
  // at 15° of bank the low side lies twice the bank below level (the high side level), so the cup's rim plus the bank under the road's edge surface, as the high side
  const mid = rows.filter((r) => Math.abs(r.bank - 15) < 0.5);
  assert.ok(mid.length > 0 && mid.every((r) => Math.abs(r.low - 2 * r.bank) < 0.01), `at 15° of bank the low side lies ${mid.map((r) => (r.low - 2 * r.bank).toFixed(4)).slice(0, 3)}° off twice the bank below level`);
});

test('row 2: on a turn banked 30°, either way, at 0, 15 and 30° over 1.5 m the high side lies at the slope below level (held at the cap) and the low side mirrors it', () => {
  const capDeg = S.levelFallMax(1.5);
  for (const sign of [1, -1]) {
    const doc = BANKED_TURN(sign);
    for (const slope of [0, 15, 30]) {
      const o = { edgeApronSlopeDeg: slope }, rows = sides(planks(lay(doc, o, true)), planks(lay(doc, o, false)), slope).filter((r) => r.bank > 29.95 && r.bank < 30.05);
      assert.ok(rows.length >= 50, `control: bank ${sign * 30}°, ${slope}°: ${rows.length} rows on the stretch banked 30°`);
      const high = Math.min(slope, capDeg - 30), low = high + 60;   // the same fall from the road, the lateral 30° down instead of 30° up
      const offHigh = Math.max(...rows.map((r) => Math.abs(r.high - high))), offLow = Math.max(...rows.map((r) => Math.abs(r.low - low)));
      assert.ok(offHigh <= 0.1, `bank ${sign * 30}°, ${slope}°: the high side lies ${offHigh.toFixed(3)}° off ${high}° below level`);
      assert.ok(offLow <= 0.1, `bank ${sign * 30}°, ${slope}°: the low side lies ${offLow.toFixed(3)}° off ${low}° below level (the high side's, mirrored)`);
    }
  }
});

test('row 3: with no bank the plank from level is the road-relative plank to the byte (flat, cupped, a climbing turn), at 0, 15, 25 and 30°', () => {
  const NOROLL = [['flat', extend(D.createDoc('f'), { length: 60, family: 'bowl', first: { w: 20, c: 0 } })], ['cupped 15.5°', extend(D.createDoc('c'), { length: 60, family: 'bowl', first: { w: 31, c: 15.5 } })], ['a climbing turn', extend(D.createDoc('t'), { length: 60, family: 'bowl', first: { w: 20, c: 0, kh: 1 / 300, kv: 1 / 2000 } })]];
  for (const [label, doc] of NOROLL) for (const slope of [0, 15, 25, 30]) {
    const o = { edgeApronSlopeDeg: slope, undersideDepthM: 3 };
    assert.deepEqual(flat(lay(doc, o, true)), flat(lay(doc, o, false)), `${label} at ${slope}°: the edge laid from level is the road-relative edge`);
  }
});
