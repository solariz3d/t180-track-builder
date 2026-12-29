'use strict';
// src/paint sticker.js, wrap.js, shapes.js: a graphic lies on the car as a sheet of vinyl does. The car here is a box, 3 m wide (x), 1.2 m high, 4 m long (z), its sides cut into squares so that
// a sheet has corners to bend at; real cars are looked at in the hub. node --test test/paint_sticker.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const P = require('../src/paint'), { readFont } = require('../src/layers/letters.js');
const font = readFont(fs.readFileSync(path.join(__dirname, '../src/export/script/pictures/BarlowCondensed-Bold.ttf')), 'bold');

/** A flat side from a corner, `a` along it and `b` up it, seen from where a x b points; in squares of some 10 cm. */
function side(name, o, a, b) {
  const la = Math.hypot(...a), lb = Math.hypot(...b), na = Math.round(la * 10), nb = Math.round(lb * 10), c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]].map((v) => v / la / lb), positions = [], normals = [], indices = [];
  for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { for (let k = 0; k < 3; k++) positions.push(o[k] + a[k] * i / na + b[k] * j / nb); normals.push(...c); }
  for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const p = j * (na + 1) + i; indices.push(p, p + 1, p + na + 2, p, p + na + 2, p + na + 1); }
  return { name, visible: true, positions: Float32Array.from(positions), normals: Float32Array.from(normals), uvs: new Float32Array(positions.length / 3 * 2), indices: Uint16Array.from(indices) };
}
const LEFT = side('left', [1.5, 0, 2], [0, 0, -4], [0, 1.2, 0]), RIGHT = side('right', [-1.5, 0, -2], [0, 0, 4], [0, 1.2, 0]), TOP = side('top', [-1.5, 1.2, 2], [3, 0, 0], [0, 0, -4]);
const BOX = P.surface({ meshes: [LEFT, RIGHT, TOP] }), block = { kind: 'shape', design: 'block', colour: '#ff0000', w: 0.8, h: 0.5 }, FILL = 0.98 * 0.98;
const on = (y, z = 0) => ({ at: [1.5, y, z], n: [1, 0, 0], up: [0, 1, 0], turn: 0, sx: 1, sy: 1, mirror: false, edge: 'over', way: 'laid' });
const points = (part) => Array.from({ length: part.positions.length / 3 }, (_, i) => [...part.positions.subarray(3 * i, 3 * i + 3)]);
function area(part, keep = () => true) { let s = 0; const p = points(part); for (let i = 0; i < part.indices.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => p[part.indices[i + k]]), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]); if (keep([0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3))) s += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; } return s; }
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b}`);

test('on a flat side a graphic lies in its own size, a hair over the body', () => {
  const l = P.layOn(BOX, block, on(0.6)), [part] = l.parts; assert.equal(l.parts.length, 1); near(area(part), 0.4 * FILL, 1e-4, 'its size'); near(l.off, 0, 1e-4, 'how far it is pulled'); assert.equal(l.twice, 0);
  for (const p of points(part)) near(p[0], 1.5 + P.BASE, 1e-5, 'its height over the body'); near(l.covered, 1, 0, 'how much of it is on the car');
});
test('its upper left is up, and left as one looks at it from outside', () => {
  const [part] = P.layOn(BOX, block, on(0.6)).parts, p = points(part), at = (u, v) => { let best = 0, d = 9; for (let i = 0; i < p.length; i++) { const e = Math.hypot(part.uvs[2 * i] - u, part.uvs[2 * i + 1] - v); if (e < d) { d = e; best = i; } } return p[best]; };
  const corner = at(0, 0); near(corner[1], 0.85, 0.01, 'up'); near(corner[2], 0.4, 0.01, 'left, which is the front on this side');
});
test('turned against the clock as it is seen from outside', () => {
  const l = P.layOn(BOX, block, { ...on(0.6), turn: Math.PI / 2 }), [ul] = l.frame; near(ul[1], 0.2, 0.01, 'its upper left is now below'); near(ul[2], 0.25, 0.01, 'and still at the left');
});
test('over an edge it goes on round it and keeps its size', () => {
  const l = P.layOn(BOX, block, on(1.1)), [part] = l.parts; near(area(part), 0.4 * FILL, 0.006, 'its size'); near(area(part, (c) => c[1] > 1.2 + P.BASE / 2), 0.8 * 0.15 * FILL, 0.01, 'what lies on the top'); assert.ok(l.off < 0.01, `pulled by ${l.off}`); assert.equal(l.twice, 0);
});
test("told to stop, it ends where the panel ends", () => {
  const [part] = P.layOn(BOX, block, { ...on(1.1), edge: 'stop' }).parts; for (const p of points(part)) assert.ok(p[1] <= 1.2 + 2 * P.BASE, `it is ${p[1]} m up`); near(area(part), 0.8 * 0.35, 0.02, 'what is left of it');
});
test('it goes on over a gap of half a centimetre to the next panel', () => {
  const S = P.surface({ meshes: [side('front half', [1.5, 0, 2], [0, 0, -2], [0, 1.2, 0]), side('rear half', [1.5, 0, -0.005], [0, 0, -2], [0, 1.2, 0])] }), l = P.layOn(S, block, on(0.6, 0.1)); near(area(l.parts[0]), 0.4 * FILL, 0.006, 'its size'); assert.ok(area(l.parts[0], (c) => c[2] < -0.005) > 0.1, 'it lies on the panel behind too'); near(l.off, 0, 0.002, 'how far it is pulled');
});
test('off the end of the car there is nothing of it, and it is said how much is on', () => { const l = P.layOn(BOX, block, on(0.6, 1.9)); near(l.covered, 0.625, 0.03, 'covered'); near(area(l.parts[0]), 0.5 * 0.5, 0.02, 'what lies there'); });
test('on the other side too: a shape is turned over there and a word is not', () => {
  const arrow = P.layOn(BOX, { ...block, design: 'wedge', w: 0.8, h: 0.2 }, { ...on(0.6), mirror: true }); assert.equal(arrow.sides, 2); const tip = (sign) => { const q = points(arrow.parts[0]).filter((p) => p[0] * sign > 0), z = (keep) => Math.min(...q.map((p) => p[2])) * (keep ? 1 : 1); return z(true); }; near(tip(1), tip(-1), 1e-3, 'both point the same way along the car');
  const word = P.layOn(BOX, { kind: 'text', design: 'plain', text: 'L', colour: '#ffffff', w: 0.3, h: 0.5 }, { ...on(0.6), mirror: true }, { font }), foot = (sign) => { const q = points(word.parts[0]).filter((p) => p[0] * sign > 0), low = q.filter((p) => p[1] < 0.45), high = q.filter((p) => p[1] > 0.7), mid = (r) => (Math.min(...r.map((p) => p[2])) + Math.max(...r.map((p) => p[2]))) / 2; return Math.sign(mid(low) - mid(high)); }; assert.equal(foot(1), -foot(-1), "an L's foot runs to the right as one looks at it, on either side");
});
test('across the middle of the car it is there once, whatever was asked', () => { const l = P.layOn(BOX, block, { at: [0.1, 1.2, 0], n: [0, 1, 0], up: [0, 0, 1], mirror: true, edge: 'over', way: 'laid' }); assert.equal(l.sides, 1); near(area(l.parts[0]), 0.4 * FILL, 1e-3, 'its size'); });
test('thrown straight on it from an eye it is as the eye has it', () => { const l = P.layOn(BOX, block, { ...on(0.6), way: 'straight', eye: [6, 0.6, 0] }); near(area(l.parts[0]), 0.4 * FILL, 1e-3, 'its size'); for (const p of points(l.parts[0])) assert.ok(p[0] > 0, 'nothing on the far side'); });
test('letters keep the holes in them open', () => {
  for (const [text, holes] of [['8', 2], ['A', 1], ['B', 2], ['1', 0]]) { const d = { kind: 'number', design: 'plain', text, colour: '#ffffff' }, inks = P.outlinesOf(d, font), [{ contours }] = inks, [{ pieces }] = P.piecesOf(inks), size = (c) => { let s = 0; for (let i = 0; i < c.length; i += 2) { const j = (i + 2) % c.length; s += c[i] * c[j + 1] - c[j] * c[i + 1]; } return s / 2; };
    assert.equal(contours.length, holes + 1, `the outlines of ${text}`); const all = contours.map((c) => Math.abs(size(c))).sort((a, b) => b - a); near(pieces.reduce((s, p) => s + Math.abs(size(p)), 0), all[0] - all.slice(1).reduce((s, v) => s + v, 0), 1e-6, `the pieces of ${text}`); }
});
test('every shape, letter and number there is to choose from can be cut out', () => {
  for (const s of P.SHAPES) { const d = { kind: 'shape', design: s.id, colour: '#00ff00', w: 0.6, h: 0.6 / s.wide }; assert.ok(area(P.layOn(BOX, d, on(0.6)).parts[0]) > 0.01, s.id); }
  for (const [kind, list, text] of [['text', P.LETTERS, 'ÉCLAIR 90'], ['number', P.NUMBERS, '27']]) for (const [design] of list) { const d = { kind, design, text, colour: '#00ff00', h: 0.3 }; d.w = d.h * P.wideOf(d, font); const l = P.layOn(BOX, d, on(0.6), { font }); assert.equal(l.levels, ['roundel', 'box'].includes(design) ? 2 : 1, `${kind} ${design}`); assert.ok(l.parts.every((p) => area(p) > 0.001)); }
});
test('a group lies as its layers do, each in its own finish, the later over the earlier', () => {
  const l = P.layOn(BOX, { kind: 'group', finish: 'matte', layers: [{ x: -0.2, y: 0, design: { ...block, w: 0.3, h: 0.3 } }, { x: 0.2, y: 0.1, turn: 0, sx: 2, design: { ...block, colour: '#00ff00', finish: 'chrome', w: 0.1, h: 0.1 } }] }, on(0.6));
  assert.deepEqual(l.parts.map((p) => [p.finish, p.colour, p.level]), [['matte', '#ff0000', 0], ['chrome', '#00ff00', 1]]); near(area(l.parts[1]), 0.02 * FILL, 1e-4, 'stretched to twice its width'); const mid = points(l.parts[1]).reduce((s, p) => [s[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]).map((v) => v / points(l.parts[1]).length); near(mid[1], 0.7, 0.01, 'up'); near(mid[2], -0.2, 0.01, 'to the right'); near(points(l.parts[1])[0][0], 1.5 + P.BASE + P.STEP, 1e-5, 'over the first');
});
test('a picture carries its own dots and lies whole', () => { const q = { width: 2, height: 1, rgba: new Uint8Array(8) }, l = P.layOn(BOX, { kind: 'picture', src: 'a', w: 0.4, h: 0.2 }, on(0.6), { pictures: new Map([['a', q]]) }); assert.equal(l.pictures[l.parts[0].picture], q); assert.equal(l.parts[0].colour, null); near(area(l.parts[0]), 0.08, 1e-5, 'its size'); });
test('of two that lie over one another the later is higher; of two apart neither is', () => { const box = (y) => P.boxOf(P.layOn(BOX, { ...block, w: 0.2, h: 0.2 }, on(y))), h = P.stacked([{ id: 'a', levels: 2, box: box(0.5) }, { id: 'b', levels: 1, box: box(0.6) }, { id: 'c', levels: 1, box: box(0.95) }]); assert.deepEqual([...h], [['a', 0], ['b', 2], ['c', 0]]); });
test('what cannot be laid is said', () => {
  assert.throws(() => P.layOn(BOX, { ...block, w: 0 }, on(0.6)), { code: 'BAD_SIZE' }); assert.throws(() => P.layOn(BOX, { ...block, finish: 'gold' }, on(0.6)), { code: 'BAD_DESIGN' }); assert.throws(() => P.layOn(BOX, { ...block, design: 'none' }, on(0.6)), { code: 'BAD_DESIGN' });
  assert.throws(() => P.layOn(BOX, { ...block, colour: 'red' }, on(0.6)), { code: 'BAD_DESIGN' }); assert.throws(() => P.layOn(BOX, { kind: 'picture', src: 'x', w: 1, h: 1 }, on(0.6)), { code: 'NO_PICTURE' }); assert.throws(() => P.layOn(BOX, block, { ...on(0.6), at: [9, 9, 9] }), { code: 'NO_HIT' }); assert.throws(() => P.layOn(BOX, block, { ...on(0.6), at: [1, NaN, 0] }), { code: 'BAD_LIE' }); assert.throws(() => P.surface({ meshes: [] }), { code: 'NO_CAR' });
});
