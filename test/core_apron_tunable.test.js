// core_apron_tunable.test.js: node --test test/core_apron_tunable.test.js. D680 (the user, 2026-11-29 01:10: "I almost want to be able to let the user tweak the apron,
// so it comes normal how it is, but then can be tweaked in different ways from there, from how much room is on the edge for it to catch a tire like how it does now, to
// even how thick the bottom underside is"): the edge apron's SLOPE (edgeApronSlopeDeg) and the underside's DEPTH (undersideDepthM) are saved WITH THE TRACK beside its
// width (edgeApronM, core_edgeapron.test.js), each only when set: a track that never set one carries no field, in memory and in the file, and exports at today's default.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/core/document.js');
const { extend } = require('../src/core/extend.js');
const AP = require('../src/export/apron.js');
const { UNDERSKIN_OFFSET_M } = require('../src/export/underskin.js');

const doc = () => extend(D.createDoc('Apron'), { length: 200, family: 'bowl' });

test('a track that never set the slope or the depth has neither field, in memory or in its file, and reads today\'s defaults', () => {
  const d = doc(), text = D.serialize(d);
  assert.equal(d.edgeApronSlopeDeg, undefined); assert.equal(d.undersideDepthM, undefined);
  assert.ok(!/edgeApronSlopeDeg|undersideDepthM/.test(text), 'no field in the file');
  const back = D.parse(text);
  assert.ok(!('edgeApronSlopeDeg' in back) && !('undersideDepthM' in back), 'and none after Open');
  assert.equal(D.serialize(back), text);
  // the settings say whether the slope is from level (set) or follows the road's tilt (unset, the default)
  assert.deepEqual(AP.apronSettingsOf(d), { widthM: 2, slopeDeg: 25, depthM: 1.5, level: false });
});

test('a set slope and a set depth are kept through Save and Open, each quantised as a length is, and written after the width', () => {
  const lo = D.APRON_SLOPE_MIN_DEG, hi = D.APRON_SLOPE_MAX_DEG, dlo = D.UNDERSIDE_MIN_M, dhi = D.UNDERSIDE_MAX_M;
  for (const s of [lo, 27, 28.5, hi]) { const d = D.setEdgeApronSlope(doc(), s); assert.equal(d.edgeApronSlopeDeg, s); assert.equal(D.parse(D.serialize(d)).edgeApronSlopeDeg, s, `slope ${s}`); }
  for (const m of [dlo, 1.3, 1.45, dhi]) { const d = D.setUndersideDepth(doc(), m); assert.equal(d.undersideDepthM, m); assert.equal(D.parse(D.serialize(d)).undersideDepthM, m, `depth ${m}`); }
  assert.equal(D.setEdgeApronSlope(doc(), 27.123456).edgeApronSlopeDeg, 27.1235);
  assert.equal(D.setUndersideDepth(doc(), 1.23456).undersideDepthM, 1.2346);
  const all = D.setUndersideDepth(D.setEdgeApronSlope(D.setEdgeApron(doc(), 3), 30), 1.3), text = D.serialize(all);
  assert.ok(text.indexOf('"edgeApronM"') < text.indexOf('"edgeApronSlopeDeg"') && text.indexOf('"edgeApronSlopeDeg"') < text.indexOf('"undersideDepthM"') && text.indexOf('"undersideDepthM"') < text.indexOf('"pieces"'), 'width, slope, depth, then the pieces');
  assert.deepEqual(AP.apronSettingsOf(D.parse(text)), { widthM: 3, slopeDeg: 30, depthM: 1.3, level: true });   // a set slope is from level
});

test('setting null takes each field off again, so the track saves and exports as one that never set it', () => {
  const base = D.serialize(doc());
  assert.equal(D.serialize(D.setEdgeApronSlope(D.setEdgeApronSlope(doc(), 30), null)), base);
  assert.equal(D.serialize(D.setUndersideDepth(D.setUndersideDepth(doc(), 1.3), null)), base);
  assert.ok(!('edgeApronSlopeDeg' in D.setEdgeApronSlope(D.setEdgeApronSlope(doc(), 30), null)));
});

test('a slope or a depth outside its measured range is refused by name, and a file carrying one does not open', () => {
  for (const s of [D.APRON_SLOPE_MIN_DEG - 0.01, D.APRON_SLOPE_MAX_DEG + 0.01, NaN, Infinity, '25', false]) {
    assert.throws(() => D.setEdgeApronSlope(doc(), s), (e) => e.name === 'CoreError' && e.code === 'BAD_APRON_SLOPE' && /degrees/.test(e.message), JSON.stringify(s));
  }
  for (const m of [D.UNDERSIDE_MIN_M - 0.01, D.UNDERSIDE_MAX_M + 0.01, 0, -1, NaN, '1.5', true]) {
    assert.throws(() => D.setUndersideDepth(doc(), m), (e) => e.name === 'CoreError' && e.code === 'BAD_UNDERSIDE' && / m/.test(e.message), JSON.stringify(m));
  }
  const withField = (k, v) => D.serialize(doc()).replace('"nextId"', `"${k}": ${v},\n  "nextId"`);
  assert.throws(() => D.parse(withField('edgeApronSlopeDeg', 89)), (e) => e.code === 'BAD_APRON_SLOPE');
  assert.throws(() => D.parse(withField('undersideDepthM', 0)), (e) => e.code === 'BAD_UNDERSIDE');
  assert.throws(() => D.checkDoc({ ...doc(), undersideDepthM: -2 }), (e) => e.code === 'BAD_UNDERSIDE');
  assert.throws(() => D.checkDoc({ ...doc(), edgeApronSlopeDeg: 89 }), (e) => e.code === 'BAD_APRON_SLOPE', 'the slope too (the D680 merge, pane C: mutant R13 survived without it)');
});

// the D680 merge (pane C): the rows above read the bounds from the constants, so moving a constant moved its test with it (the four mutants R9-R12 of
// core_apron_tunable_mutation.test.js survived them). The numbers are a measurement (p-d680-apron-tunable-A_2026-11-29.md §2.4: 24° at 1.2 m and 1.6 m are red on
// export_apron row 29, past 30.96° at 1.2 m the plank's tip goes under the underside), so they are pinned here by value
// AMENDED BY NAME (D683, the user 2026-11-30 23:51: "I want the slope angle change to be able to go down to 0 ... then make a little deeper underside depth M"): the
// ranges were re-measured with the hull shaped round the track's own plank (p-d683-apron-ranges-A_2026-11-30.md §2): a slope from 0 to 30°, a depth from 1.2 to 3 m;
// every value D680's ranges allowed is inside them, so a track saved with one still opens
test('the measured ranges are the ones the sweep measured: a slope from 0 to 30°, a depth from 1.2 to 3 m, and nothing past them', () => {
  for (const s of [0, 10, 13.7, 25, 30]) assert.equal(D.setEdgeApronSlope(doc(), s).edgeApronSlopeDeg, s, `slope ${s} is inside`);
  for (const s of [-0.01, 30.01]) assert.throws(() => D.setEdgeApronSlope(doc(), s), (e) => e.code === 'BAD_APRON_SLOPE', `slope ${s} is outside`);
  for (const m of [1.2, 1.5, 2, 3]) assert.equal(D.setUndersideDepth(doc(), m).undersideDepthM, m, `depth ${m} is inside`);
  for (const m of [1.19, 3.01]) assert.throws(() => D.setUndersideDepth(doc(), m), (e) => e.code === 'BAD_UNDERSIDE', `depth ${m} is outside`);
});

test('the defaults a track without the fields exports at are today\'s, and the measured ranges hold them', () => {
  assert.equal(AP.APRON_SLOPE_DEG, 25); assert.equal(UNDERSKIN_OFFSET_M, 1.5);
  assert.ok(D.APRON_SLOPE_MIN_DEG <= 25 && 25 <= D.APRON_SLOPE_MAX_DEG && D.UNDERSIDE_MIN_M <= 1.5 && 1.5 <= D.UNDERSIDE_MAX_M);
});
