// The Paint mode's exact drag (app/home/paint/exact.js) and what its menu says (words.js). node --test app/test/home-paint-exact.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeValue, makeHand } = require('../home/paint/exact.js');
const { menuFor, hintFor, HINT } = require('../home/paint/words.js');

const value = (more) => makeValue({ value: 10, step: 0.01, per: 0.45, snap: 5, ...more });

test('a slow hand is one small step a pixel, a quick one the full rate', () => {
  assert.equal(value().move(1, 0.05), 10.01);
  assert.equal(value().move(10, 2), 14.5);
  const between = value().move(10, 0.5); assert.ok(between > 10.1 && between < 14.5, `${between}`);
});
test('Shift is the small step however quick the hand is', () => { assert.equal(value().move(7, 3, { shift: true }), 10.07); });
test('Ctrl lands on round numbers, and what was dragged between them is not lost', () => {
  const v = value(); assert.equal(v.move(4, 1, { ctrl: true }), 10); assert.equal(v.move(4, 1, { ctrl: true }), 15);
});
test('a value stops at its ends and comes back at once', () => {
  const v = value({ min: 0, max: 12 }); assert.equal(v.move(100, 2), 12); assert.equal(v.move(-1, 0.05), 11.99);
});
test('near the car, where a pixel is less than the small step, the drag still moves by whole steps', () => { assert.equal(value({ per: 0.001 }).move(3, 2), 10.03); });

/** A window whose native side puts the cursor back, or refuses to; the clock is the test's. */
function windowOf(works = true) {
  const sent = [], clock = { t: 0 };
  return { sent, clock, win: { performance: { now: () => clock.t }, __TAURI__: { window: { getCurrentWindow: () => ({ setCursorPosition: (p) => { sent.push([p.x, p.y]); return works ? Promise.resolve() : Promise.reject(new Error('no')); } }) }, dpi: { LogicalPosition: class { constructor(x, y) { this.x = x; this.y = y; } } } } } };
}
const at = (x, y) => ({ clientX: x, clientY: y });

test('the hidden cursor is put back before it runs out of screen, and none of the way is lost or counted twice', () => {
  const w = windowOf(), h = makeHand({ win: w.win }); h.start(at(500, 300)); let way = 0;
  for (const x of [560, 625]) { w.clock.t += 10; way += h.feed(at(x, 300)).dx; }
  assert.deepEqual(w.sent, [[500, 300]]); w.clock.t += 10; way += h.feed(at(630, 300)).dx;   // still on its way out: a real move of the hand
  w.clock.t += 10; way += h.feed(at(504, 300)).dx;   // it is back
  assert.equal(way, 134);
});
test('at the end the cursor comes out where it was taken, or where it is told to', () => {
  const w = windowOf(), h = makeHand({ win: w.win }); h.start(at(5, 6)); h.feed(at(9, 6)); h.stop(); h.start(at(5, 6)); h.feed(at(9, 6)); h.stop([70, 80]); assert.deepEqual(w.sent, [[5, 6], [70, 80]]);
});
test('without a native window the drag goes on, only as far as the screen does', () => {
  const h = makeHand({ win: { performance: { now: () => 0 } } }); h.start(at(0, 0)); assert.equal(h.feed(at(400, 0)).dx, 400); assert.equal(h.feed(at(500, 0)).dx, 100); h.stop();
});

const layer = (more) => ({ id: 'a', kind: 'sticker', name: 'x', design: { kind: 'shape' }, lie: {}, shown: true, keep: { ok: true, why: '' }, ...more });
test('a line of the menu that cannot be used says why', () => {
  for (const picked of [[], [layer()], [layer(), layer({ id: 'b', kind: 'old' })], [layer({ kind: 'group', lie: null, design: null, keep: { ok: false, why: 'several ways' } })], [layer({ kind: 'old', design: null, lie: null })]]) {
    for (const l of menuFor({ picked, first: true, last: false })) if (l && l.off) assert.ok(l.why, `${l.word} with ${picked.length} chosen`); }
});
test('the foot says what the hand can do now: a graphic in the hand comes before the tool it is from', () => {
  const now = { tool: 'number', held: {}, over: false, picked: [], layers: 0, designs: 0 };
  assert.equal(hintFor(now), HINT.away); assert.equal(hintFor({ ...now, over: true }), HINT.held); assert.equal(hintFor({ ...now, held: null, tool: null }), HINT.empty); assert.equal(hintFor({ ...now, held: null, tool: 'designs' }), HINT.nodesigns);
});
