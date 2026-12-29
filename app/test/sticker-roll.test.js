// sticker-roll.test.js: node --test app/test/sticker-roll.test.js. The sums of a graphic that is laid on or torn off (app/home/world/stickerroll.js), on a body that is bent like a car's roof edge.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sheetOf, bent, laying, tearing, together, LAY } = require('../home/world/stickerroll.js');

// a body that stands upright below y = 1 and rolls away over the top: s metres up along it, x across
const R = 0.25, on = (x, s) => { const a = Math.max(0, Math.min(Math.PI / 2, (s - 1) / R)), past = Math.max(0, s - 1 - R * Math.PI / 2); return s < 1 ? { p: [x, s, 0], n: [0, 0, 1] } : { p: [x, 1 + R * Math.sin(a), -R * (1 - Math.cos(a)) - past], n: [0, Math.sin(a), Math.cos(a)] }; };
const hit = (eye, dir) => { let best = null; for (let s = 0; s < 2; s += 0.002) { const { p, n } = on(eye[0], s), d = p.map((v, k) => v - eye[k]), far = d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2], off = Math.hypot(...d.map((v, k) => v - dir[k] * far)); if (far > 0 && (!best || off < best.off)) best = { at: p, n, far, off }; } return best && best.off < 0.004 ? best : null; };
function graphic(s0 = 0.8, s1 = 1.3, rows = 6, cols = 3, wide = 0.4) { const positions = [], normals = [], uvs = [], indices = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const { p, n } = on(-wide / 2 + wide * i / cols, s0 + (s1 - s0) * j / rows); positions.push(...p.map((v, k) => v + 0.002 * n[k])); normals.push(...n); uvs.push(i / cols, 1 - j / rows); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; indices.push(a, b, d, a, d, c); } return { positions: new Float32Array(positions), normals: new Float32Array(normals), uvs: new Float32Array(uvs), indices: new Uint16Array(indices) }; }
const room = (q) => ({ positions: new Float32Array(q.positions.length), normals: new Float32Array(q.normals.length) }), apart = (a, b) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);
const areaOf = ({ indices: I }, P) => { let A = 0; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => 3 * I[t + k]), u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]); A += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return A; };

test('a sheet that comes on ends where the graphic was laid, with no step at the last moment', () => {
  const S = sheetOf([graphic()], { up: [0, 1, 0], hit }), q = S.parts[0], to = room(q); bent(S, laying(S, LAY * 0.9999), 0, to); assert.ok(apart(to.positions, q.positions) < 1e-3, `${apart(to.positions, q.positions)} m`); assert.equal(laying(S, LAY), null);
});
test('the bending does not pull the sheet out of shape', () => {
  const S = sheetOf([graphic()], { up: [0, 1, 0], hit }), q = S.parts[0], to = room(q), A = areaOf(q, q.positions); for (const [how, times] of [[laying, [0, 0.2, 0.4, 0.5, 0.6]], [(s, t) => tearing(s, t, -9), [0.1, 0.2, 0.3, 0.38]]]) for (const t of times) { bent(S, how(S, t), 0, to); const k = areaOf(q, to.positions) / A; assert.ok(k > 0.93 && k < 1.07, `${t} s: ${k}`); }
});
test('it is laid from its top, and torn off from its top', () => {
  const S = sheetOf([graphic()], { up: [0, 1, 0], hit }), q = S.parts[0], to = room(q), lies = (i) => apart(to.positions.slice(3 * i, 3 * i + 3), q.positions.slice(3 * i, 3 * i + 3)) < 1e-3, high = q.uvs.length / 2, by = (v) => Array.from({ length: high }, (_, i) => i).find((i) => Math.abs(q.uvs[2 * i + 1] - v) < 1e-6);
  bent(S, laying(S, 0.55), 0, to); assert.ok(lies(by(0)) && !lies(by(1))); bent(S, tearing(S, 0.25, -9), 0, to); assert.ok(!lies(by(0)) && lies(by(1)));
});
test('a sheet of one large triangle bends too, and nothing opens in it', () => {
  const one = { positions: new Float32Array([-0.2, 0.3, 0, 0.2, 0.3, 0, 0, 0.8, 0]), normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), uvs: new Float32Array([0, 1, 1, 1, 0.5, 0]), indices: new Uint16Array([0, 1, 2]) }, S = sheetOf([one], { up: [0, 1, 0], hit }), q = S.parts[0]; assert.ok(q.indices.length > 300); assert.ok(Math.abs(areaOf(q, q.positions) / 0.1 - 1) < 1e-4);
  const edges = new Map(); for (let t = 0; t < q.indices.length; t += 3) for (let k = 0; k < 3; k++) { const e = [q.indices[t + k], q.indices[t + (k + 1) % 3]].sort((a, b) => a - b).join(); edges.set(e, (edges.get(e) || 0) + 1); } const rim = [...edges].filter(([, n]) => n === 1).flatMap(([e]) => e.split(',').map(Number)); for (const i of rim) { const [x, y] = [q.positions[3 * i], q.positions[3 * i + 1]]; assert.ok(Math.abs(y - 0.3) < 1e-5 || Math.abs(Math.abs(x) - 0.2 * (0.8 - y) / 0.5) < 1e-5, `an open edge at ${x}, ${y}`); }
});
test('what lies on another part of it stays over that part while it is in the air', () => {
  const S = sheetOf([{ ...graphic(), of: 1 }, { ...graphic(), of: 1 }], { up: [0, 1, 0], hit, eye: [0, 1.2, 5] }); for (const move of [laying(S, 0), laying(S, 0.3), tearing(S, 0.45, -9)]) {
    const [low, high] = S.parts.map((q, k) => { const to = room(q); bent(S, move, k, to); return to; }); for (let i = 0; i < low.positions.length; i += 3) { const over = [0, 1, 2].reduce((d, k) => d + (high.positions[i + k] - low.positions[i + k]) * low.normals[i + k], 0); assert.ok(over > 4e-4 && over < 8e-4, `${over} m over it`); } }
});
test('nothing at all is no sheet, and neither is what is too much to bend', () => { assert.equal(sheetOf([], { up: [0, 1, 0], hit }), null); assert.equal(sheetOf([{ positions: new Float32Array(3 * 70000), normals: new Float32Array(3 * 70000), uvs: new Float32Array(2 * 70000), indices: new Uint32Array(3) }], { up: [0, 1, 0], hit }), null); });
test('what lies together moves as one, and what is elsewhere or faces away by itself', () => { const q = (x, n = [0, 0, 1]) => ({ box: { lo: [x, 0, 0], hi: [x + 0.4, 0.4, 0.01] }, n }); assert.deepEqual(together([q(0), q(3), q(0.42), q(0.1, [0, 0, -1])]), [[0, 2], [1], [3]]); });
