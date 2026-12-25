// hub-circuit-edge.test.js: node --test app/test/hub-circuit-edge.test.js
// WHAT STANDS BESIDE THE RACE CIRCUIT'S TAR (app/home/world/areas/circuit/edge.js), on the land as it is baked: nothing of it on the tar, in the pits' own place or on the bridge; every sheet
// face up; every board turned to the car that comes; and a lap that lacks what the sums need is refused.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { layRoad } = require('../home/world/outside/roadline.js'), C = require('../home/world/outside/circuit_line.js'), { edgeOf } = require('../home/world/areas/circuit/edge.js'), land = require('./landfile.js').openedLand();
const Q = C.layCircuit(layRoad), n = Q.p.length - 1, made = edgeOf(Q, land.at);
const copies = (E) => [...E.blocks, ...E.rails, ...E.tyres, ...E.boards, ...E.posts];
// the point of the lap nearest to a place, among those on its own level: the lap passes under itself
const nearest = (p, level = 8) => { let d = Infinity, k = 0; for (let i = 0; i < n; i++) { if (Math.abs(Q.y[i] - p.y) > level) continue; const e = Math.hypot(Q.p[i][0] - p.x, Q.p[i][1] - p.z); if (e < d) { d = e; k = i; } } return { d, k }; };
// how many of a sheet's triangles look at the ground
const faceDown = (sheets) => { let bad = 0; for (const s of sheets) for (let r = 0; r + 1 < s.rows; r++) for (let c = 0; c + 1 < s.cols; c++) { const P = (rr, cc) => [0, 1, 2].map((q) => s.pos[(rr * s.cols + cc) * 3 + q]), up = (p, q, t) => (q[2] - p[2]) * (t[0] - p[0]) - (q[0] - p[0]) * (t[2] - p[2]) > 0; if (!up(P(r, c), P(r, c + 1), P(r + 1, c))) bad++; if (!up(P(r, c + 1), P(r + 1, c + 1), P(r + 1, c))) bad++; } return bad; };

test('there is a wall, gravel, tyres, boards, posts and a service road at all', async () => { const E = await made; for (const k of ['rails', 'tyres', 'boards', 'posts', 'beds', 'service']) assert.ok(E[k].length > 0, `no ${k}`); });
test('every place is a finite one', async () => { const E = await made; copies(E).forEach((p, i) => assert.ok([p.x, p.y, p.z, p.yaw].every(Number.isFinite), `copy ${i}: ${JSON.stringify(p)}`)); });
test('nothing stands on the tar of any leg of the lap', async () => { const E = await made; for (const p of copies(E)) { const { d, k } = nearest(p, 6); assert.ok(d >= Q.w[k] / 2 + 0.3, `at (${p.x.toFixed(0)}, ${p.z.toFixed(0)}), ${d.toFixed(2)} m from the middle of a ${Q.w[k].toFixed(0)} m road`); } });
test('the pits\' own place and the bridge are left to their own walls', async () => { const E = await made, all = Q.s[n]; for (const p of copies(E)) { const s = Q.s[nearest(p).k]; assert.ok(!(Q.pits.some(([a, b]) => s > a + 8 && s < b - 8) || (s > Q.deck.from && s < Q.deck.to)), `at metre ${s.toFixed(0)} of ${all.toFixed(0)}`); } });
test('every sheet of gravel lies face up, every triangle of it', async () => { assert.equal(faceDown((await made).beds), 0); });
test('the service road lies face up, every triangle of it', async () => { assert.equal(faceDown((await made).service), 0); });
test('a braking board faces the car that comes toward it', async () => { const E = await made; for (const b of E.boards) { const { k } = nearest(b), a = Q.p[(k - 1 + n) % n], c = Q.p[(k + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]); assert.ok((-Math.sin(b.yaw) * (c[0] - a[0]) - Math.cos(b.yaw) * (c[1] - a[1])) / l < -0.9, `the ${b.n} at (${b.x.toFixed(0)}, ${b.z.toFixed(0)})`); } });
test('every hard stop has its 100 and its 50', async () => { const E = await made, count = (m) => E.boards.filter((b) => b.n === m).length; assert.ok(count(50) > 0); assert.equal(count(100), count(50)); });
test('a lap that does not carry its lean is refused, loudly', async () => { await assert.rejects(edgeOf({ p: Q.p, y: Q.y, s: Q.s, w: Q.w, pits: Q.pits, deck: Q.deck }, land.at), /needs the lap/); });
