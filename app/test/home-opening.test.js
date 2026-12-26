// home-opening.test.js: node --test app/test/home-opening.test.js. How the hub's opening is written down (app/home/opening.js), and what draws the intro (app/home/intro/draw.js).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { createOpening, KEEP, UNTIL } = require('../home/opening.js');
const opened = (over = {}) => { const lines = []; let t = 0; const o = createOpening({ write: (x) => { lines.push(JSON.parse(x)); }, now: () => t, stamp: () => 'T', onError: (e) => { throw e; }, ...over });
  return { o, lines, to(ms, step = 5) { while (t < ms) { t = Math.min(ms, t + step); o.frame(t); } }, stop(ms) { t += ms; o.frame(t); }, at: (v) => { t = v; } }; };

test('a stop before the hub shows is in the first line, with the script that ran in it', () => {
  const H = opened(); H.to(4000); H.stop(700); H.o.long({ at: 4010, ms: 680, what: [['home/world/og.js warm', 600], ['home/world/world.js', 50]] }); H.to(6000); H.o.shown({ frames: 900, stop: 9, at: 40 });
  const [l] = H.lines; assert.deepEqual(l.stops, [{ at: 4000, ms: 700, what: [['home/world/og.js warm', 600], ['home/world/world.js', 50]] }]); assert.deepEqual([l.hub, l.intro.stop], [6000, 9]);
});
test('the first wait is counted from the page\'s own beginning', () => { const H = opened(); H.stop(300); H.o.shown(); assert.deepEqual(H.lines[0].stops.map((s) => [s.at, s.ms]), [[0, 300]]); });
test('a wait no script ran in has no name', () => { const H = opened(); H.to(100); H.stop(90); H.o.long({ at: 300, ms: 60, what: [['later.js', 60]] }); H.o.shown(); assert.deepEqual(H.lines[0].stops[0].what, []); });
test('what comes after it showed is a line of its own, and nothing is written past the end', () => {
  const H = opened(); H.to(5000); H.o.shown(); H.stop(80); H.to(UNTIL + 50, 20); H.stop(500); H.o.shown(); H.o.end();
  assert.deepEqual(H.lines.map((l) => [l.opening, l.stops.map((s) => s.ms)]), [['until it showed', []], ['after it showed', [80]]]);
});
test('a hub that never shows is written down too', () => { const H = opened(); H.to(1000); H.stop(2000); H.o.end(); assert.deepEqual([H.lines[0].hub, H.lines[0].stops[0].ms], [null, 2000]); });
test('only the longest are kept, longest first', () => { const H = opened(); for (let i = 0; i < 1000; i++) H.stop(30 + (i % 50)); H.o.shown(); const s = H.lines[0].stops.map((x) => x.ms); assert.equal(s.length, KEEP); assert.equal(s[0], 79); assert.ok(s.every((x, i) => !i || x <= s[i - 1])); });
test('it needs a way to write and a clock', () => { assert.throws(() => createOpening({ now: () => 0 }), /OPENING/); assert.throws(() => createOpening({ write() {} }), /OPENING/); });

test('the intro\'s light runs on the line, and is not in the still frame', () => {
  const D = require('../home/intro/draw.js'), dots = [], g = new Proxy({}, { get: (o, k) => (k === 'arc' ? (x, y) => dots.push([x, y]) : k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } }), at = (el, still) => D.frame(g, { W: 1000, H: 500, dpr: 1, el, still, C: { text: 't', dim: 'd', accent: 'a' } });
  at(D.RESOLVE_MS + D.LAP_MS / 2, false); at(0, true); assert.equal(dots.length, 1); assert.equal(dots[0][0], 500);
});
