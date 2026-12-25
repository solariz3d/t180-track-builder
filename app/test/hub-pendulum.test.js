// hub-pendulum.test.js: node --test app/test/hub-pendulum.test.js
// THE PENDULUM'S SUMS (app/home/world/areas/pendulum/sums.js): its tip keeps to the bowl, it comes back when it should, and its line turns as the ground under it does.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { at, bank, heap, LINE, REACH, PERIOD, TURN, HOURS } = require('../home/world/areas/pendulum/sums.js');
const NOW = Date.UTC(2026, 11, 25, 10), LAT = 45, moments = Array.from({ length: 200 }, (_, i) => at(NOW + i * 137, LAT));

test('the tip is on the sand all the way out and back', () => { for (const o of moments) assert.ok(Math.abs(o.up - bank(Math.abs(o.out))) < 1e-9, `${o.out.toFixed(2)} m out`); });
test('a stroke ends at its reach, and never past it', () => { const far = Math.max(...moments.map((o) => Math.abs(o.out))); assert.ok(far <= REACH + 1e-9 && far > REACH - 0.1, String(far)); });
test('it is back where it was after one period', () => { const a = at(NOW, LAT), b = at(NOW + PERIOD * 1000, LAT); assert.ok(Math.abs(a.out - b.out) < 0.01, `${a.out} and ${b.out}`); });
test('in an hour the line goes from one stake to the next, with the sun', () => { const step = ((at(NOW + 3600e3, LAT).line - at(NOW, LAT).line) + Math.PI) % Math.PI; assert.ok(Math.abs(step - 2 * Math.PI / HOURS) < 0.01, String(step)); });
test('on the equator the line does not turn, and at the pole it goes round in a day by the stars', () => { assert.equal(TURN(0), 0); assert.ok(Math.abs(TURN(90) * 86164.1 - 2 * Math.PI) < 1e-9); });
test('long before 1970 the line still has a bearing between nought and half a turn', () => { const o = at(Date.UTC(1851, 1, 3), LAT); assert.ok(o.line >= 0 && o.line < Math.PI && Math.abs(o.out) <= LINE, String(o.line)); });
test('with the world held at an hour the bob swings on without a jump, and its line lies still', () => { const row = Array.from({ length: 400 }, (_, i) => at(NOW, LAT, NOW + i * 16)); for (let i = 1; i < row.length; i++) { assert.equal(row[i].line, row[0].line); assert.ok(Math.abs(row[i].out - row[i - 1].out) < 0.16, `${i}: ${row[i].out - row[i - 1].out} m in a frame`); } });
test('the heap runs out into the land, and the bowl is the ball itself', () => { assert.ok(Math.abs(heap(75, 0, 0.3) - 0.3) < 0.01, String(heap(75, 0, 0.3))); assert.equal(heap(20, 10, 0.3), bank(Math.hypot(20, 10))); });
// ---- the same heap as ground, for the land's bake ----
const { dig, drawn, AT, BASE, TOP, CREST, BOWL } = require('../home/world/areas/pendulum/sums.js'), { BESIDE: PLACES } = require('../home/world/areas/plan.js');
const round = (f) => { for (let r = 0; r <= 200; r += 1.5) for (let a = 0; a < 6.28; a += 0.13) f(r * Math.cos(a), r * Math.sin(a), r); };
test('the ground the bake heaps is where the plan has the pendulum', () => assert.deepEqual([PLACES.pendulum.x, PLACES.pendulum.z], AT));
test('far from it the ground is as it was', () => assert.strictEqual(dig(171, 0, 6.2), 6.2));
test('on the baked ground the heap is drawn as high as on the old: it is not heaped twice', () => round((x, z, r) => { const old = 6.1, was = drawn(x, z, old - BASE, false), is = drawn(x, z, dig(x, z, old) - BASE, true); assert.ok(Math.abs(was - is) < 0.35, `${r.toFixed(1)} m out: ${was.toFixed(2)} and ${is.toFixed(2)}`); }));
test('no baked ground comes up through the bowl\'s strokes', () => round((x, z, r) => { if (r < BOWL - 2) assert.ok(dig(x, z, 6.1) <= BASE + drawn(x, z, 0, true) - 0.25, `${r} m out`); }));
test('the baked bank is one a car stands on, at the height it is drawn', () => { const y = dig(CREST[1], 0, 6.1) - BASE; assert.ok(y > TOP - 1.2 && y < TOP + 0.6, String(y)); });
