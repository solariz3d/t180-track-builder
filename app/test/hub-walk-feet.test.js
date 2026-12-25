// hub-walk-feet.test.js: node --test app/test/hub-walk-feet.test.js. What a body stands on in the hub (app/home/world/walk/feet.js): a floor wherever the hub is
// drawn, at the height it is drawn, and nothing solid where a foot must go. The hub is built by its own builders, with a renderer that draws nothing.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { openSolids } = require('./world-solids.test.js');
const ALL = Array.from({ length: 40 }, (_, i) => i + 1), SOME = [1, 2, 7, 9, 14, 18, 27, 40], TAU = 2 * Math.PI, BODY = { r: 0.35, h: 1.8, step: 0.4 };
let Z, F, D, L, P, made;
test.before(async () => { Z = await import('../home/world/hub/sizes.js'); F = await import('../home/world/walk/feet.js'); D = await import('../home/world/hub/roads_shape.js'); L = await import('../home/world/ringlayout.js'); P = await import('../home/world/hub/roof_plan.js'); made = new Map(); });
const hub = (n) => { if (!made.has(n)) { const S = Z.hubSizes(n), road = D.roadShape(S); made.set(n, { S, road, solids: F.hubSolids(S, { road }) }); } return made.get(n); };
const val = (y, t) => (typeof y === 'function' ? y(t) : y), wrap = (a) => ((a % TAU) + TAU) % TAU, on = (r, a) => [r * Math.cos(a), r * Math.sin(a)];

// how far (x, z) is from a solid seen from above (0 inside it), and t, where along a ring's sweep its nearest point lies
function off(q, x, z) {
  if (q.kind === 'disc') return [Math.max(0, Math.hypot(x - q.x, z - q.z) - q.r), 0];
  if (q.kind === 'box') { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.a), s = Math.sin(q.a); return [Math.hypot(Math.max(0, Math.abs(dx * c + dz * s) - q.hx), Math.max(0, Math.abs(-dx * s + dz * c) - q.hz)), 0]; }
  const r = Math.hypot(x, z), t = q.a0 === undefined ? 0 : wrap(Math.atan2(z, x) - q.a0); if (q.a0 === undefined || t <= q.sweep) return [Math.max(0, q.r0 - r, r - q.r1), t];
  if (t > TAU - 1e-7) return [Math.max(0, q.r0 - r, r - q.r1), 0];
  let best = [Infinity, 0]; for (const e of [0, q.sweep]) { const [c, s] = on(1, q.a0 + e), u = Math.min(q.r1, Math.max(q.r0, x * c + z * s)), d = Math.hypot(x - u * c, z - u * s); if (d < best[0]) best = [d, e]; } return best;
}
// the solids that reach into the 4 m square (x, z) stands in, or to within a metre of it
const squares = new WeakMap(), near = (solids, x, z) => { let m = squares.get(solids); if (!m) squares.set(solids, (m = new Map())); const i = Math.floor(x / 4), j = Math.floor(z / 4), k = i * 1009 + j; if (!m.has(k)) m.set(k, solids.filter((q) => off(q, 4 * i + 2, 4 * j + 2)[0] < 3.9)); return m.get(k); };
// the highest floor under (x, z) at y or lower; null: none
function floorUnder(solids, x, z, y) { let best = null; for (const q of near(solids, x, z)) { if (q.stand === false) continue; const [d, t] = off(q, x, z); if (d > 1e-5) continue; const top = val(q.y1, t); if (top <= y + 1e-6 && (!best || top > best.y)) best = { y: top, q }; } return best; }
// the solid a body with its feet at (x, y, z) is inside of, or null. step: a top no higher than this over the feet is walked up
function bodyIn(solids, x, y, z, { r, h, step } = { ...BODY, step: 1e-3 }) { for (const q of near(solids, x, z)) { const [d, t] = off(q, x, z); if (d < r - 1e-6 && val(q.y1, t) > y + step && val(q.y0, t) < y + h) return q; } return null; }
const place = (q) => `${q.name} at ${q.x === undefined ? `r ${q.r0.toFixed(2)}` : `${q.x.toFixed(2)}, ${q.z.toFixed(2)}`}`;
// a seeded lot
const lot = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test('every solid is whole: finite, its top over its underside, no ring longer than a turn, a name', () => { for (const n of ALL) for (const q of hub(n).solids) { const what = `${n}: ${JSON.stringify(q)}`; assert.ok(q.name && ['disc', 'ring', 'box'].includes(q.kind), what);
  for (const [k, v] of Object.entries(q)) assert.ok(typeof v !== 'number' || Number.isFinite(v), `${k}, ${what}`); if (q.kind === 'ring') assert.ok(q.r1 > q.r0 && q.r0 >= 0 && (q.a0 === undefined || (q.sweep > 0 && q.sweep <= TAU)), what); else assert.ok(q.kind === 'disc' ? q.r > 0 : q.hx > 0 && q.hz > 0, what);
  for (let i = 0; i <= 20; i++) { const t = i / 20 * (q.sweep || 0), y0 = val(q.y0, t), y1 = val(q.y1, t); assert.ok(Number.isFinite(y0) && Number.isFinite(y1) && y1 > y0, `${what} at ${t}`); } } });

test('there is a floor under every point of the driven way, from the sand to the roof, at the height the hub lays it', () => { for (const n of SOME) { const { S, road, solids } = hub(n), p = road.drive.pos; let worst = 0, where = '';
  for (let i = 0; i < road.drive.idx.length; i += 3) { const [x, y, z] = [0, 1, 2].map((k) => road.drive.idx.slice(i, i + 3).reduce((s, v) => s + p[3 * v + k], 0) / 3), f = floorUnder(solids, x, z, y + 0.3); assert.ok(f, `${n} cars: no floor at ${x}, ${y}, ${z}`); const e = Math.abs(f.y - y); if (e > worst) { worst = e; where = `${f.q.name} at ${x}, ${y}, ${z}`; } }
  assert.ok(worst <= 0.02, `${n} cars: ${worst.toFixed(3)} m off: ${where}`); } });

test('the spiral carries a foot at its middle and at both edges, at spiral.y, and the landing and the roof at the deck\'s height', () => { for (const n of ALL) { const { S, solids } = hub(n), W = S.spiral, from = (S.wayIn.footA - W.a0) * W.rc, to = (W.landing.a - W.a0) * W.rc, r = lot(n);
  for (let s = from; s <= to; s += 0.25) for (const R of [W.r0 + 0.01, W.rc, W.r1 - 0.01]) { const [x, z] = on(R, W.a0 + s / W.rc), y = W.y(s), f = floorUnder(solids, x, z, y + 0.05); assert.ok(f && Math.abs(f.y - y) < 1e-3, `${n} cars, ${s.toFixed(1)} m up the spiral at r ${R}: ${f && f.y}, not ${y}`); }
  for (const [x, , z] of Z.laneAt(W.landing.path).map((q) => [q[0], 0, q[1]])) assert.ok(Math.abs(floorUnder(solids, x, z, S.deckY + 0.05).y - S.deckY) < 1e-6, `${n}: the landing`);
  for (let i = 0; i < 200; i++) { const [x, z] = on(S.openR + (S.edgeR - S.openR) * r(), TAU * r()), f = floorUnder(solids, x, z, S.deckY + 0.05); assert.ok(f && f.y === S.deckY, `${n}: the roof at ${x}, ${z}`); } } });

// a walk along a line of points, the feet on the floor all the way: no step over 0.4, no wall, no ceiling
function walk(solids, line, y, what) { let was = null;
  for (const [X, Z1] of line) { const n = was ? Math.max(1, Math.ceil(Math.hypot(X - was[0], Z1 - was[1]) / 0.15)) : 1; for (let i = 1; i <= n; i++) { const t = i / n, x = was ? was[0] + (X - was[0]) * t : X, z = was ? was[1] + (Z1 - was[1]) * t : Z1;
    const f = floorUnder(solids, x, z, y + BODY.step), where = `${what} at ${x.toFixed(2)}, ${z.toFixed(2)}, ${y.toFixed(2)} up`; assert.ok(f && f.y > y - BODY.step, `${where}: a hole`); y = f.y; const q = bodyIn(solids, x, y, z, BODY); assert.ok(!q, `${where}: ${q && place(q)}`); } was = [X, Z1]; }
  return y; }

test('beside every car there is room to stand, and an open way to the spiral, up it to the roof, and out through the gate', () => { for (const n of ALL) { const { S, solids } = hub(n);
  const cars = S.bays.map((a) => { const f = L.frameAt(a, S.N, S.rr); return F.carSolid(f.x, f.z, f.rotY, 5.7, 2.1); }), all = [...solids, ...cars], loop = (a0, a1) => { const out = []; for (let a = a0; a < a0 + wrap(a1 - a0); a += 0.01) out.push(on(S.loop.rc, a)); return out; };
  S.bays.forEach((a, i) => { const p = F.standAt(S, i), f = floorUnder(all, p.x, p.z, p.y + 0.01), q = bodyIn(all, p.x, p.y, p.z); assert.ok(!q, `${n} cars, beside car ${i}: ${q && place(q)}`); assert.ok(Math.abs(f.y - p.y) < 1e-9, `${n}, ${i}: he stands at ${p.y}, the floor is at ${f.y}`);
    const c = [S.rr * Math.cos(a) - p.x, S.rr * Math.sin(a) - p.z], l = Math.hypot(...c); assert.ok(c[0] / l * Math.cos(p.face) + c[1] / l * Math.sin(p.face) > 0.9999, `${n}, ${i}: he looks at his car`);
    walk(all, [[p.x, p.z], on(S.loop.rc, a)], p.y, `${n} cars, from car ${i} to the loop`); });
  // the loop, all the way round, then off it
  walk(all, [...loop(0, TAU - 1e-9), on(S.loop.rc, 0)], 0, `${n} cars, round the loop`); assert.ok(Math.abs(walk(all, Z.laneAt(S.wayIn.path), 0, `${n} cars, to the spiral`)) < 0.02); walk(all, Z.laneAt(S.gate.wayOut).filter((q) => Math.hypot(q[0], q[1]) <= F.BOUND), 0, `${n} cars, out through the gate`);
  const W = S.spiral; for (const R of [W.r0 + 0.4, W.rc, W.r1 - 0.4]) { const line = []; for (let a = S.wayIn.footA; a < W.landing.a; a += 0.01) line.push(on(R, a)); for (let i = 0; i <= 300; i++) line.push(W.landing.point(Math.PI * i / 300, R - W.rc));
    const y = walk(all, line, 0, `${n} cars, up the spiral at r ${R}`); assert.equal(y, S.deckY, `${n}: ${y}`); assert.ok(Math.abs(walk(all, line.reverse(), y, `${n} cars, down the spiral at r ${R}`)) < 0.13, `${n}: down again`); }
  const p = P.roofPlan(S), E = p.terrace; for (const [R, what] of [[p.mid, 'the roof\'s lane'], [(E.r0 + E.b0 - 0.56) / 2, 'the terrace inside its beds'], [(E.b1 + S.edgeR) / 2, 'the terrace outside its beds']]) { const line = []; for (let a = 0; a <= TAU; a += 0.01) line.push(on(R, a)); assert.equal(walk(all, line, S.deckY, `${n} cars, ${what}`), S.deckY); } } });

// the body itself, leaning into one wall of the lane for as long as it stands beside him, all the way from the spiral's last quarter to the roof's lane, or back
test('he walks off the spiral on to the roof and back along either wall, and nothing stops him or drops him', async () => { const { createWalker } = await import('../home/world/walk/walker.js');
  for (const n of [1, 14, 27]) for (const lean of [-0.5, 0, 0.5]) for (const way of [1, -1]) { const { S, solids } = hub(n), W = S.spiral, G = W.landing, quarter = Math.PI / 2 * W.rc, end = G.length * 0.98, what = `${n} cars, ${way > 0 ? 'up' : 'down'}, leaning ${lean}`;
    // where the lane's middle is s metres on from the spiral's end (below 0 still on it): its point, and the way it goes
    const at = (s) => (s < 0 ? [on(W.rc, G.a + s / W.rc), G.a + s / W.rc + Math.PI / 2] : [G.point(s / G.r, 0), G.a + s / G.r + Math.PI / 2]), along = (x, z) => { const a = Math.atan2(Math.sin(Math.atan2(z, x) - G.a), Math.cos(Math.atan2(z, x) - G.a)); return a < 0 && Math.hypot(x, z) < W.wallR ? a * W.rc : G.from(x, z)[1]; };
    const wallEnd = G.turnAt(Math.sign(lean) * (W.width / 2 + W.wallT), S.openR + P.WALL) * G.r - 1; let s = way > 0 ? -quarter : end; const [x, z] = at(s)[0], y = way > 0 ? W.y((G.a - W.a0) * W.rc - quarter) : S.deckY, b = createWalker(solids, { bound: F.BOUND }); b.spawn({ x, y: y + 0.01, z });
    let slow = 0; for (let t = 0; t < 240 * 45 && (way > 0 ? s < end : s > -quarter); t++) { const h = at(s)[1], q = b.state(), c = Math.cos(h) * way, d = Math.sin(h) * way, k = s < wallEnd ? lean : 0, l = Math.hypot(1, k), out = [Math.sin(h) * k, -Math.cos(h) * k]; b.tick({ wx: (c + out[0]) / l, wz: (d + out[1]) / l, forward: true });
      const p = b.state(); s = along(p.x, p.z); slow = t > 240 && Math.hypot(p.vx, p.vz) < 1.5 ? slow + 1 : 0; assert.ok(slow < 60, `${what}: held at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`); assert.ok(Math.abs(p.y - q.y) < 0.05 && p.y > W.y((G.a - W.a0) * W.rc - quarter) - 0.1, `${what}: drops from ${q.y.toFixed(2)} to ${p.y.toFixed(2)}`); }
    assert.ok(way > 0 ? s >= end : s <= -quarter, `${what}: he got to ${s.toFixed(1)}`); if (way > 0) assert.equal(b.state().y, S.deckY, what); } });

test('nobody walks off the roof into the opening: a wall stands all the way round it, but for the lane', () => { for (const n of ALL) { const { S, solids } = hub(n), W = S.spiral, wayIn = (x, z) => { const [d, s] = W.landing.from(x, z); return s < W.landing.length && Math.abs(d) < W.width / 2; };
  for (let a = 0; a < TAU; a += 0.01) { let r = 24, held = false; for (; r > S.openR - 0.4 && !held; r -= 0.05) { const [x, z] = on(r, a); if (wayIn(x, z)) break; held = !!bodyIn(solids, x, S.deckY, z, BODY); } const [x, z] = on(r, a); assert.ok(held || wayIn(x, z), `${n} cars: nothing between the roof and the drop at ${a.toFixed(2)}`); } } });

// The alley between the well's wall and the spiral's: uprights close it at both ends, and the one way out on foot is round the end of the solid foot, before the first
// upright. By sums, along its whole length; then by filling: how wide a body still gets out
test('a body gets out of the narrow alley by the well on foot', () => { for (const n of ALL) { const { S, road, solids } = hub(n), W = S.spiral, one = (name) => solids.filter((q) => q.name === name), well = one('well wall')[0], walls = one('spiral wall').filter((q) => q.r0 < W.rc), foot = walls.find((q) => q.y0 === -5), f = road.fins[0], last = road.fins.at(-1);
  assert.ok(Math.abs(foot.r0 - well.r1 - 1) < 1e-9, `${n}: the alley is ${foot.r0 - well.r1} m wide`);
  const end = foot.a0 + foot.sweep, d = f.a - end, clear = foot.r0 * Math.sin(d) - f.ht; assert.ok(clear > 0.77 && clear < 0.78, `${n}: the way out is ${clear.toFixed(3)} m wide`);
  assert.ok(f.r - f.hr - well.r1 < 0.7 && foot.r0 - f.r - f.hr < 0.7 && wrap(last.a - W.a0) * W.rc < 2, `${n}: an upright closes each end`);
  if (n !== 14) continue;
  const cell = 0.02, a1 = W.a0 + 22 / W.rc, a2 = end + 3.4 / W.rc, r0 = 11.5, r1 = 18, nA = Math.ceil((a2 - a1) * 14 / cell), nR = Math.ceil((r1 - r0) / cell);
  const free = new Float64Array(nA * nR); for (let i = 0; i < nA; i++) for (let j = 0; j < nR; j++) { const [x, z] = on(r0 + j * cell, a1 + (a2 - a1) * i / nA); let best = 9; for (const q of near(solids, x, z)) { const [e, t] = off(q, x, z); if (e < best && val(q.y1, t) > BODY.step && val(q.y0, t) < BODY.h) best = e; } free[i * nR + j] = best; }
  const out = (r) => { const seen = new Uint8Array(nA * nR), go = [Math.round(0.5 / cell)]; if (free[go[0]] < r) return false; seen[go[0]] = 1; while (go.length) { const k = go.pop(), i = Math.floor(k / nR), j = k % nR; if (r0 + j * cell > 17) return true; for (const [u, v] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { const m = u * nR + v; if (u >= 0 && v >= 0 && u < nA && v < nR && !seen[m] && free[m] >= r) { seen[m] = 1; go.push(m); } } } return false; };
  assert.ok(out(0.37), 'a body with 2 cm of air round it does not get out'); assert.ok(!out(0.40), 'the way out is wider than the sums say'); } });

test('the planters stand where the garden grows them, and the repeated numbers are the hub\'s own', async () => { const A = await import('../home/world/hub/garden.js'), G = await import('../home/world/hub/shell_geo.js'), K = F.SAME;
  for (const n of [1, 2, 7, 14, 27]) { const S = Z.hubSizes(n), g = A.greenRound({ N: n }, S), mine = F.planterRows(S); assert.equal(mine.length, g.planters.length, `${n} cars`); mine.forEach((q, i) => { for (const k of ['a', 'R', 'hl']) assert.ok(Math.abs(q[k] - g.planters[i][k]) < 1e-9, `${n} cars, planter ${i}: ${k}`); });
    const t = G.troughs(S); assert.equal(t[1].y, K.bed.soil); assert.ok(Math.abs(t[0].y - (S.lower.y0 + S.lower.h - K.rim.soilDown)) < 1e-9);
    for (const q of g.solids) if (q.kind === 'box') { assert.equal(q.hr, K.planter.half); assert.equal(q.y1, K.planter.h); } }
  for (const [k, v] of Object.entries(K.well)) assert.deepEqual(A.WELL[k], v, k); for (const [k, v] of Object.entries(K.rib)) assert.equal(G.RIB[k], v, k); assert.equal(G.RIB.colHalf, K.column);
  const S = Z.hubSizes(14); for (const [name, R, a, inX, outX, y, h] of [['lower', S.lower.pillarR, S.lower.pillars[0], -2.55, S.lower.r1 - 0.75 - S.lower.pillarR, 0, S.lower.y0], ['upper', S.ring.pillarR, S.ring.a0, S.ring.r0 + 0.5 - S.ring.pillarR, S.ring.r1 - 1.6 - S.ring.pillarR, S.deckY, S.ring.y0 - S.deckY]]) {
    const o = G.pillarOutline(inX, outX), [x, z] = on(R, a), q = hub(14).solids.find((s) => s.name === 'pillar' && Math.hypot(s.x - x, s.z - z) < 0.5); assert.ok(q, name);
    for (let i = 0; i <= 18; i++) { const [p, e, w] = o(i / 10 / h), m = Math.hypot(q.x, q.z) - R; assert.ok(m - q.hx <= p + 1e-6 && m + q.hx >= e - 0.02 && q.hz >= w - 0.01 && q.hz < w + 0.03, `${name}, ${i / 10} m up`); } } });

test('a car is a box along its own length, three.js\'s way round, and nobody stands on it', () => { const q = F.carSolid(10, 20, 0.5, 5, 2), [x, z] = [10 + 2.4 * Math.sin(0.5), 20 + 2.4 * Math.cos(0.5)]; assert.equal(off(q, x, z)[0], 0); assert.ok(off(q, 10 + 2.4 * Math.cos(0.5), 20 - 2.4 * Math.sin(0.5))[0] > 1); assert.equal(q.stand, false); assert.throws(() => F.carSolid(0, 0, NaN, 5, 2)); assert.throws(() => F.standAt(Z.hubSizes(3), 3)); });

test('the landing is drawn inside its own walls, above and below: nothing of it hangs out over the opening', () => { for (const n of SOME) { const { S, road } = hub(n), W = S.spiral, G = W.landing, y0 = S.deckY - D.SLAB, C = road.concrete; let asked = 0;
  for (let i = 0; i < C.idx.length; i += 3) { const [x, y, z] = [0, 1, 2].map((k) => C.idx.slice(i, i + 3).reduce((s, v) => s + C.pos[3 * v + k], 0) / 3), [d, s] = G.from(x, z), r = Math.hypot(x, z); if (Math.abs(y - y0) > 1e-6 || r > S.openR || s > G.length) continue; asked++;
    assert.ok(d > -W.width / 2 - W.wallT - 0.02 && d < W.width / 2 + W.wallT + 0.02, `${n} cars: its underside is ${d.toFixed(2)} m off the lane's middle, ${s.toFixed(1)} m along`); } assert.ok(asked > 50, `${n}: ${asked}`); } });

// ---- against the drawn hub ----
const GREEN = /hub-green|hub-garden-wood|drifted sand|light lines|hub-roads-light/;
// the drawn hub with its floor and its bays, which the check's own hub leaves out: every triangle that is not upright, in the world
async function drawn(n) { const W = await openSolids(), { THREE } = W, S = Z.hubSizes(n), TSL = await import('../vendor/three/build/three.tsl.js'), { vec3, float, uniform } = TSL, tris = [], A = new THREE.Vector3();
  const take = (g, m, what) => { const p = g.attributes.position, idx = g.index, w = new Float64Array(p.count * 3); for (let i = 0; i < p.count; i++) A.fromBufferAttribute(p, i).applyMatrix4(m).toArray(w, 3 * i);
    for (let t = 0; t + 2 < (idx ? idx.count : p.count); t += 3) { const [a, b, c] = [0, 1, 2].map((k) => 3 * (idx ? idx.getX(t + k) : t + k)), u = [0, 1, 2].map((k) => w[b + k] - w[a + k]), v = [0, 1, 2].map((k) => w[c + k] - w[a + k]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N); if (l > 1e-10 && Math.abs(N[1]) / l > 0.2) tris.push({ p: [a, b, c].map((k) => [w[k], w[k + 1], w[k + 2]]), what, flat: Math.abs(N[1]) / l, area: l / 2 }); } };
  for (const q of await W.hub(n)) if (!GREEN.test(q.what)) take(q.g, q.m, q.what);
  const scene = new THREE.Scene(), some = () => vec3(1, 1, 1), num = () => float(1), sun = { lightOf: some, haze: (c) => vec3(c), air: some, aoMap: num, ringLit: some, uAmb: uniform(1) }, room = new THREE.Group(), mats = { sun, concrete: some, steelMat: () => new THREE.MeshBasicNodeMaterial(), basic: () => new THREE.MeshBasicNodeMaterial() };
  const og = new THREE.Mesh(new THREE.CircleGeometry(1, 8), new THREE.MeshStandardNodeMaterial()); og.material.alphaMap = new THREE.Texture(); og.material.emissiveNode = vec3(0); scene.add(og); (await import('../home/world/hub/floor.js')).layFloor({ scene }, S, mats, []);
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshPhysicalMaterial({ metalness: 0.6, roughness: 0.45 })), new THREE.RectAreaLight());
  const slots = S.bays.map((a, i) => { const f = L.frameAt(a, n, S.rr), sg = new THREE.Group(), m = () => new THREE.MeshStandardMaterial(), ms = { bar: m(), blade: m(), ring: m(), rim: m() }; sg.position.set(f.x, 0, f.z); sg.rotation.y = f.rotY; const own = new THREE.Group(); own.add(new THREE.Mesh(new THREE.BoxGeometry(), ms.bar)); own.name = 'own'; sg.add(own);
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(L.R, L.R, L.H, 64), new THREE.MeshStandardNodeMaterial()); deck.position.y = L.H / 2; sg.add(deck); scene.add(sg); return { i, sg, mats: ms, deck, reach: [] }; });
  (await import('../home/world/hub/bays.js')).dressBays({ scene, slots, meshReach() {} }, S, mats, room, { lit: () => 0 }); room.name = 'bays'; scene.add(room); scene.updateMatrixWorld(true);
  scene.traverse((o) => { if (!o.isMesh || !o.visible || (o.parent && o.parent.name === 'own')) return; take(o.geometry, o.matrixWorld, o === og ? 'floor' : o.name === 'night-ring' ? 'night ring' : 'a bay'); });
  return { S, W, tris }; }
// the heights of the drawn faces over (x, z)
const faces = (tris, x, z) => { const out = []; for (const { p: [a, b, c], what } of tris) { if ((a[0] > x && b[0] > x && c[0] > x) || (a[0] < x && b[0] < x && c[0] < x) || (a[2] > z && b[2] > z && c[2] > z) || (a[2] < z && b[2] < z && c[2] < z)) continue;
  const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]), u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9) out.push([u * a[1] + v * b[1] + (1 - u - v) * c[1], what]); } return out; };

for (const n of [1, 14, 27]) test(`${n} cars: 200 places on the solids have a drawn face within 5 cm underfoot, and every drawn floor carries a foot`, async () => { const { S, W, tris } = await drawn(n), hollow = /^(upright|bracket)$/;   // the hub draws no top on an upright where it stands clear of the slab: looked into from above it is open
  const { solids } = hub(n), r = lot(772 + n), names = [...new Set(solids.filter((q) => q.stand !== false && q.name !== 'pool').map((q) => q.name))], bad = []; let asked = 0;
  for (let k = 0; asked < 200 && k < 20000; k++) { const name = names[k % names.length], list = solids.filter((q) => q.name === name), q = list[Math.floor(r() * list.length)]; let x, z, t = 0;
    if (q.kind === 'box') { const u = (2 * r() - 1) * q.hx * 0.98, v = (2 * r() - 1) * q.hz * 0.98, c = Math.cos(q.a), s = Math.sin(q.a); x = q.x + u * c - v * s; z = q.z + u * s + v * c; }
    else if (q.kind === 'disc') { const [a, b] = on(q.r * Math.sqrt(r()) * 0.995, TAU * r()); x = q.x + a; z = q.z + b; } else { t = (q.sweep || TAU) * (0.002 + 0.996 * r()); [x, z] = on(q.r0 + (q.r1 - q.r0) * (0.02 + 0.96 * r()), (q.a0 || 0) + t); }
    const y = val(q.y1, t); if (solids.some((o) => { const [d, e] = off(o, x, z); return d < 1e-6 && val(o.y0, e) < y + 0.01 && val(o.y1, e) > y + 1e-6; })) continue;   // its top lies inside another
    asked++; const hit = [[0, 0], [0.04, 0], [-0.04, 0], [0, 0.04], [0, -0.04]].some(([u, v]) => faces(tris, x + u, z + v).some(([h]) => Math.abs(h - y) <= 0.05)) || (Math.hypot(x, z) > S.edge && Math.abs(W.land.at(x, z) - y) <= 0.05); if (!hit && !hollow.test(name)) bad.push(`${name}: nothing drawn at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`); }
  const pool = floorUnder(solids, 4.7, 0, 1); assert.ok(faces(tris, 4.7, 0).some(([h]) => h > pool.y && h - pool.y < BODY.step), 'the pool has a floor under its water');
  assert.equal(asked, 200); assert.deepEqual(bad, [], bad.join('\n'));
  // the other way: a place on every kind of drawn level face, as far up as a body can come, lies on a solid or in one
  const by = new Map(); for (const t of tris) if (t.flat > 0.7 && Math.max(...t.p.map((q) => q[1])) < S.deckY + 3.5) { if (!by.has(t.what)) by.set(t.what, []); by.get(t.what).push(t); } const miss = new Map();
  for (const [what, list] of by) { let sum = 0; const run = list.map((t) => (sum += t.area)); for (let k = 0; k < 400; k++) { const g = r() * sum, t = list[run.findIndex((v) => v >= g)]; let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const [x, y, z] = [0, 1, 2].map((i) => t.p[0][i] + (t.p[1][i] - t.p[0][i]) * u + (t.p[2][i] - t.p[0][i]) * v);
    if (!solids.some((q) => { const [d, e] = off(q, x, z); return d < 0.03 && val(q.y0, e) <= y + 0.05 && val(q.y1, e) >= y - 0.05; })) miss.set(what, [...(miss.get(what) || []), [x, y, z].map((q) => +q.toFixed(2)).concat(+Math.hypot(x, z).toFixed(2))]); } }
  for (const [w, l] of miss) assert.ok(KNOWN.some(([k, f]) => w.includes(k) && l.every((q) => f(q, S))), `${w}: no solid at ${JSON.stringify(l.sort((a, b) => a[1] - b[1]).slice(0, 8))}`); });
// drawn, and left out on purpose (feet.js's head)
const KNOWN = [['ribs and columns', (q) => q[1] > 3.7], ['pillars', (q) => q[1] > 6], ['hub-roof', (q, S) => q[1] > S.deckY + 3],   // coves and heads that open out, overhead
  ['hub-roads-concrete', (q) => q[1] > 4 && q[3] > 12.3 && q[3] < 15.7],                                                         // the uprights' brackets, high up
  ['hub-pool', (q) => q[1] === 0.42], ['a bay', (q) => q[1] > 3.4], ['night ring', (q) => q[1] > 3.8]];                         // water: its floor is under it; the lights over the cars
