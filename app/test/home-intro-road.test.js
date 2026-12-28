// home-intro-road.test.js: node --test app/test/home-intro-road.test.js
// What nobody can see by looking at the hub's intro: that its road is the builder's and never ends, and that the light copies of the cars are whole, chosen in turn and kept small.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const R = require('../home/intro/road.js'), K = require('../home/intro/keep.js'), { cupProfile } = require('../../src/core/adapter.js'), { makeDoc, samplesOf, check } = require('../../tools/intro/make_track.js');
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('the stretch written down is the one the builder\'s core makes, and ends the way it began', () => {
  const t = samplesOf(makeDoc()); check(t); assert.ok(Math.abs(t.length - R.LONG) < 1e-6);
  for (let i = 0; i < t.samples.length - 1; i += 7) assert.ok(far(t.samples[i].p, R.at(i * R.STEP).P) < 2e-3, `row ${i}`);
});
test('the car crosses from one stretch to the next without a step', () => { for (const lap of [1, 2, 3]) { const a = R.on(lap * R.LONG - 0.01, 4), b = R.on(lap * R.LONG + 0.01, 4); assert.ok(far(a.P, b.P) < 0.03, `${far(a.P, b.P)}`); assert.ok(far(a.N, b.N) < 0.01); } });
test('its cross-section is the builder\'s cup', () => { const c = 66, w = 24, p = cupProfile('bowl', w, c); p.u.forEach((u, i) => assert.ok(Math.abs(Math.abs(R.section(u, w, c * Math.PI / 180)[2]) - Math.abs(p.psi[i])) < 2e-3, `at ${u} m`)); });
test('the car stays on the road for as long as an intro may last, and changes sides', () => { const v = [], drive = R.driver(); for (let t = 0; t <= 60; t += 0.05) { const d = drive(t); v.push(d.v); assert.ok(Math.abs(d.v) < R.at(d.s).w / 2 - 2); assert.ok(Number.isFinite(d.slip)); } assert.ok(Math.min(...v) < -5 && Math.max(...v) > 5); });

test('a light copy keeps no large picture, and its own bytes', () => {
  const big = new Uint8Array(1024 * 1024 * 4).fill(90), p = K.pictureOf({ format: 'rgba8', mips: [{ width: 1024, height: 1024, data: big }] }); assert.equal(p.mips[0].width, K.SIDE); assert.equal(p.mips[0].data[5], 90);
  const file = new Uint8Array(4000), bc = K.pictureOf({ format: 'bc3', mips: [1024, 512, 256].map((s) => ({ width: s, height: s, data: file.subarray(0, 16) })) }); assert.deepEqual(bc.mips.map((m) => m.width), [512, 256]); assert.notEqual(bc.mips[0].data.buffer, file.buffer);
});
test('32-bit dots come back from the store as they went in', async () => { const d = new Uint8Array(64 * 64 * 4).map((_, i) => i * 7), p = await K.unpack(await K.pack({ format: 'rgba8', mips: [{ width: 64, height: 64, data: d.slice() }] })); assert.deepEqual(p.mips[0].data, d); });
