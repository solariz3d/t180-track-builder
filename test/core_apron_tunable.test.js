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
  assert.deepEqual(AP.apronSettingsOf(d), { widthM: 2, slopeDeg: 25, depthM: 1.5 });
});

test('a set slope and a set depth are kept through Save and Open, each quantised as a length is, and written after the width', () => {
  const lo = D.APRON_SLOPE_MIN_DEG, hi = D.APRON_SLOPE_MAX_DEG, dlo = D.UNDERSIDE_MIN_M, dhi = D.UNDERSIDE_MAX_M;
  for (const s of [lo, 27, 28.5, hi]) { const d = D.setEdgeApronSlope(doc(), s); assert.equal(d.edgeApronSlopeDeg, s); assert.equal(D.parse(D.serialize(d)).edgeApronSlopeDeg, s, `slope ${s}`); }
  for (const m of [dlo, 1.3, 1.45, dhi]) { const d = D.setUndersideDepth(doc(), m); assert.equal(d.undersideDepthM, m); assert.equal(D.parse(D.serialize(d)).undersideDepthM, m, `depth ${m}`); }
  assert.equal(D.setEdgeApronSlope(doc(), 27.123456).edgeApronSlopeDeg, 27.1235);
  assert.equal(D.setUndersideDepth(doc(), 1.23456).undersideDepthM, 1.2346);
  const all = D.setUndersideDepth(D.setEdgeApronSlope(D.setEdgeApron(doc(), 3), 30), 1.3), text = D.serialize(all);
  assert.ok(text.indexOf('"edgeApronM"') < text.indexOf('"edgeApronSlopeDeg"') && text.indexOf('"edgeApronSlopeDeg"') < text.indexOf('"undersideDepthM"') && text.indexOf('"undersideDepthM"') < text.indexOf('"pieces"'), 'width, slope, depth, then the pieces');
  assert.deepEqual(AP.apronSettingsOf(D.parse(text)), { widthM: 3, slopeDeg: 30, depthM: 1.3 });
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
});

test('the defaults a track without the fields exports at are today\'s, and the measured ranges hold them', () => {
  assert.equal(AP.APRON_SLOPE_DEG, 25); assert.equal(UNDERSKIN_OFFSET_M, 1.5);
  assert.ok(D.APRON_SLOPE_MIN_DEG <= 25 && 25 <= D.APRON_SLOPE_MAX_DEG && D.UNDERSIDE_MIN_M <= 1.5 && 1.5 <= D.UNDERSIDE_MAX_M);
});
