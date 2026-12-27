// export_opponentlap.test.js: node --test test/export_opponentlap.test.js. The stand-in for the car maker's opponent (src/export/opponentlap.js) on made roads, and the note our own world carries.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { lapOf } = require('../src/export/opponentlap.js'), { layNote } = require('../src/export/worldrace.js');

// a closed road from straights and bends, [metres, radius or 0]: a point every 4 m, w wide, its height given by the metre
function made(parts, { w = 14, high = () => 0 } = {}) {
  let x = 0, z = 0, a = 0; const p = []; for (const [long, r] of parts) { const n = Math.round(long / 4), d = long / n; for (let i = 0; i < n; i++) { p.push([x, z]); a += r ? d / r / 2 : 0; x += d * Math.cos(a); z += d * Math.sin(a); a += r ? d / r / 2 : 0; } }
  const n = p.length, y = p.map((_, i) => high(4 * i)), road = { p, w: new Array(n).fill(w), tar: (i) => y[i] }, half = new Array(n).fill(w / 2);
  assert.ok(Math.hypot(x, z) < 1, `the made road closes: ${x.toFixed(1)}, ${z.toFixed(1)}`); return { road, line: { x: p.map((q) => q[0]), y, z: p.map((q) => q[1]), left: half, right: half } };
}
const PI = Math.PI, oval = (straight, r) => [[straight, 0], [PI * r, r], [straight, 0], [PI * r, r]];

test('round a wide oval every one of them comes home, the strongest first', () => {
  const { road, line } = made(oval(300, 200)), laps = [-1, 0, 1].map((skill) => lapOf(road, line, { skill, hold: 16 })); for (const l of laps) assert.ok(l.round, JSON.stringify(l)); assert.ok(laps[2].time < laps[1].time && laps[1].time < laps[0].time);
});
test('they take a bend at the speed its radius gives, and no faster', () => { const { road, line } = made([[2 * PI * 200, 200]]), l = lapOf(road, line, { skill: 0, hold: 16 }); assert.ok(l.round); assert.ok(Math.abs(l.top - Math.sqrt(65 * 200)) < 3, `${l.top} m/s`); });
test('a bend counts along the banked road: leaned 45 degrees they take it faster, and stay near the middle', () => {
  const R = 200, { road, line } = made([[2 * PI * R, R]]), n = road.p.length, up = road.p.map((_, i) => { const a = 2 * PI * i / n, h = Math.SQRT1_2; return [-Math.sin(a) * h, h, Math.cos(a) * h]; }), far = [];
  const l = lapOf({ ...road, tar: (_, v) => -v }, { ...line, up }, { hold: 16, watch: (m, right) => { if (m > 900) far.push(Math.abs(right)); } }); assert.ok(l.round, JSON.stringify(l)); assert.ok(Math.abs(l.top - Math.sqrt(65 * R / Math.SQRT1_2)) < 4, `${l.top} m/s`); assert.ok(Math.max(...far) < 5, `${Math.max(...far)} m`);
});
test('at the end of a very long straight they see a hairpin too late and leave the road there', () => { const { road, line } = made(oval(1600, 22)), l = lapOf(road, line, { skill: 1, hold: 16 }); assert.ok(!l.round); assert.ok(l.off.some((q) => q.at > 1580 && q.at < 1700), JSON.stringify(l.off)); });
test('over a crest they do not slow down: they fly, unless they are pressed down hard', () => {
  const { road, line } = made(oval(800, 200), { high: (m) => 6 * Math.exp(-(((m - 500) / 40) ** 2)) }), free = lapOf(road, line, { hold: 0 }), held = lapOf(road, line, { hold: 200 });
  assert.ok(!free.round && free.flights.some((f) => f.high > 2 && f.at > 430 && f.at < 600), JSON.stringify(free.flights)); assert.equal(held.flights.length, 0);
});
test('they aim between the two side distances, not at the line', () => {
  const { road, line } = made([[2 * PI * 300, 300]]), wide = []; lapOf(road, { ...line, left: line.left.map(() => 3), right: line.right.map(() => 11) }, { hold: 16, watch: (m, right) => { if (m > 900) wide.push(right); } }); const mid = wide.reduce((a, b) => a + b, 0) / wide.length; assert.ok(mid > 1.5 && mid < 6, `${mid} m to the right`);
});
test('our world always says that its roads are for driving and opponents race on tracks made for it, in one line and for good', (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'worldnote-')); t.after(() => fs.rmSync(out, { recursive: true, force: true })); layNote(out); layNote(out);
  const said = fs.readFileSync(path.join(out, 'ai/no_line.txt'), 'utf8'); assert.match(said, /^[^\n]{1,299}\n$/); assert.match(said, /for driving/); assert.match(said, /tracks made for/); assert.doesNotMatch(said, /\byet\b/i); assert.deepEqual(fs.readdirSync(path.join(out, 'ai')), ['no_line.txt']);
});
