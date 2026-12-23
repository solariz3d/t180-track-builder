// hub-roads.test.js: node --test app/test/hub-roads.test.js. The hub's drive read back from its own vertices, as the graphics card gets them (float32), for several
// rings of cars: no gap, no step, the grade and its change within a wheelbase, the lane's width, and that nothing of the building stands in it.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const NS = [7, 14, 18], WHEELBASE = 3.43;   // m: the longest of the cars
let Z, R, lay;
test.before(async () => { Z = await import('../home/world/hub/sizes.js'); R = await import('../home/world/hub/roads_shape.js'); lay = require('../../tools/hub-roads-probe.cjs').lay; });
const made = new Map(), hub = (n) => { if (!made.has(n)) { const S = Z.hubSizes(n); made.set(n, { S, shape: R.roadShape(S) }); } return made.get(n); };
const copy = (m) => ({ pos: Float32Array.from(m.pos), idx: m.idx.slice() });

/** Every edge that only one triangle has, joined into rings: [[x, y, z], ...] each. Two points are one point only when all three numbers are the same. */
function rims(m) {
  const id = new Map(), at = [], of = Array.from({ length: m.pos.length / 3 }, (_, i) => { const p = [m.pos[3 * i], m.pos[3 * i + 1], m.pos[3 * i + 2]], k = p.join(); if (!id.has(k)) { id.set(k, at.length); at.push(p); } return id.get(k); });
  const seen = new Set(); for (let i = 0; i < m.idx.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) seen.add(of[m.idx[i + a]] + '>' + of[m.idx[i + b]]);
  const next = new Map(); for (const e of seen) { const [a, b] = e.split('>'); if (!seen.has(b + '>' + a)) { assert.ok(!next.has(a), 'an edge point where two rims meet: ' + at[a]); next.set(a, b); } }
  const out = []; while (next.size) { const s = next.keys().next().value, ring = []; let p = s; while (next.has(p)) { const q = next.get(p); next.delete(p); ring.push(at[p]); p = q; } assert.equal(p, s, 'a rim that does not close'); out.push(ring); }
  return out.sort((a, b) => b.length - a.length);
}
/** The surface under a point near height y0: its height, or null. */
function reader(m) {
  const cell = 1, grid = new Map(), P = (i) => [m.pos[3 * i], m.pos[3 * i + 1], m.pos[3 * i + 2]];
  for (let t = 0; t < m.idx.length; t += 3) { const T = [P(m.idx[t]), P(m.idx[t + 1]), P(m.idx[t + 2])], lo = (k) => Math.floor(Math.min(T[0][k], T[1][k], T[2][k]) / cell), hi = (k) => Math.floor(Math.max(T[0][k], T[1][k], T[2][k]) / cell);
    for (let i = lo(0); i <= hi(0); i++) for (let j = lo(2); j <= hi(2); j++) { const k = i + ',' + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(T); } }
  return (x, z, y0) => { let best = null;
    for (const [a, b, c] of grid.get(Math.floor(x / cell) + ',' + Math.floor(z / cell)) || []) { const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-12) continue;
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u < -1e-7 || v < -1e-7 || u + v > 1 + 1e-7) continue;
      const y = u * a[1] + v * b[1] + (1 - u - v) * c[1]; if (best === null || Math.abs(y - y0) < Math.abs(best - y0)) best = y; }
    return best; };
}
/** The whole way from the desert to the roof, every 0.1 m of it: [x, z, heading, height it should have]. */
function theWay(S) {
  const a0 = S.gate.loopA, a1 = S.wayIn.loopA, arc = (r, p, q) => ({ kind: 'arc', x: 0, z: 0, r, a0: p, a1: q }), P = S.spiral, l = P.landing.path[0];
  const legs = [[S.gate.path, (x, z) => (Math.hypot(x, z) > S.gate.r1 + R.FALL.from ? null : 0)], [[arc(S.loop.rc, a0, a0 + Z.wrap(a1 - a0))], () => 0], [S.wayIn.path, () => 0],
    [[arc(P.rc, S.wayIn.footA, P.landing.a)], null], [[l], () => S.deckY]], out = [];
  for (const [path, y] of legs) for (const [x, z, h] of Z.laneAt(path, 0.1)) out.push([x, z, h, y ? y(x, z) : P.y]);
  // the spiral's height goes by the distance along it, not by the place (its start and its end stand one over the other)
  let s = (S.wayIn.footA - P.a0) * P.rc, prev = null; for (const q of out) if (typeof q[3] === 'function') { if (prev) s += Math.hypot(q[0] - prev[0], q[1] - prev[1]); prev = q; q[3] = P.y(s); }
  return out;
}
/** What is wrong with a surface, driven over: a list of words, each with its place. */
function faults(S, m) {
  const out = new Map(), say = (k, v) => { if (!out.has(k)) out.set(k, v); };
  const rings = rims(m); if (rings.length !== 2) say('gap', `${rings.length} rims, not 2`);
  const H = reader(m), way = theWay(S), half = S.spiral.width / 2, st = [], ys = [];
  let run = 0, y0 = S.sand;
  for (const off of [0, -half + 0.01, half - 0.01]) { run = 0; let py = null, px = null; y0 = S.sand;
    way.forEach(([x, z, h, want], i) => { const X = x - Math.sin(h) * off, Z1 = z + Math.cos(h) * off; if (y0 > 7 && Math.hypot(X, Z1) > S.openR - 0.005) return;   // past the opening's edge it is the roof
      const y = H(X, Z1, want === null ? y0 : want); const where = `${i} (${X.toFixed(2)}, ${Z1.toFixed(2)})`;
      if (y === null) { say('gap', 'nothing under ' + where); py = null; return; }
      const d = px ? Math.hypot(X - px[0], Z1 - px[1]) : 0; run += d; if (py !== null && Math.abs(y - py) > 0.004 + 0.13 * d) say('step', `${(1000 * (y - py)).toFixed(1)} mm in ${d.toFixed(2)} m at ${where}`);
      if (want !== null && Math.abs(y - want) > 0.003 + (off ? 0.002 : 0)) say('height', `${(1000 * (y - want)).toFixed(1)} mm off at ${where}`);
      if (!off) { st.push(run); ys.push(y); } py = y; px = [X, Z1]; y0 = y; }); }
  // the grade on the centre line over 1 m, and how much it changes within a wheelbase
  const g = []; let j = 0; for (let i = 0; i < st.length; i++) { while (j < st.length && st[j] - st[i] < 1) j++; if (j >= st.length) break; g.push([st[i], (ys[j] - ys[i]) / (st[j] - st[i])]); }
  const top = Math.max(...g.map((q) => Math.abs(q[1]))); let change = 0; for (let i = 0; i < g.length; i++) for (let k = i; k < g.length && g[k][0] - g[i][0] <= WHEELBASE; k++) change = Math.max(change, Math.abs(g[k][1] - g[i][1]));
  if (top > 0.0801) say('grade', `${(100 * top).toFixed(2)} %`); if (change > 0.04) say('change', `${(100 * change).toFixed(2)} % in ${WHEELBASE} m`);
  return { out: Object.fromEntries(out), top, change };
}

for (const n of NS) test(`${n} cars: the path lies on the sand and never in it, so no part of it goes out of sight as the camera comes near`, () => {
  const L = require('../home/world/outside/land.js'), b = require('fs').readFileSync(require('path').join(__dirname, '../home/world/outside/land.bin')), land = L.parseLand(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const { S, shape } = hub(n), p = Float32Array.from(shape.drive.pos), over = []; for (let i = 0; i < p.length; i += 3) if (Math.hypot(p[i], p[i + 2]) > S.gate.r1 + R.FALL.from + R.FALL.over) over.push(p[i + 1] - land.at(p[i], p[i + 2]));
  assert.ok(over.length > 100, `${over.length} points`); const lo = Math.min(...over), hi = Math.max(...over);
  assert.ok(lo >= 0.01 && hi <= 0.04, `from ${(1000 * lo).toFixed(1)} to ${(1000 * hi).toFixed(1)} mm over the sand`);
});

for (const n of NS) test(`${n} cars: one surface from the desert to the roof, with no gap and no step, at 8 % or less`, () => {
  const { S, shape } = hub(n), f = faults(S, copy(shape.drive));
  assert.deepEqual(f.out, {}); assert.ok(f.top > 0.0795, `the walk went up the spiral: ${f.top}`);
});
test('a 5 mm crack across the spiral is found', () => {
  const { S, shape } = hub(7), m = copy(shape.drive), on = (i) => m.pos[3 * i + 1] > 4; const moved = new Map(), pos = [...m.pos];
  m.idx.forEach((i, k) => { if (!on(i)) return; if (!moved.has(i)) { moved.set(i, pos.length / 3); const x = m.pos[3 * i], z = m.pos[3 * i + 2], r = Math.hypot(x, z); pos.push(x - 0.005 * z / r, m.pos[3 * i + 1], z + 0.005 * x / r); } });
  for (let t = 0; t < m.idx.length; t += 3) if ([0, 1, 2].every((k) => on(m.idx[t + k]))) for (let k = 0; k < 3; k++) m.idx[t + k] = moved.get(m.idx[t + k]);
  let r; try { r = faults(S, { pos: Float32Array.from(pos), idx: m.idx }).out; } catch (e) { r = { gap: e.message }; } assert.ok(r.gap, JSON.stringify(r));
});
test('a 2 cm step across the loop is found', () => {
  const { S, shape } = hub(7), m = copy(shape.drive), a = Z.wrap(S.gate.loopA + 0.6); for (let i = 0; i < m.pos.length / 3; i++) { const x = m.pos[3 * i], z = m.pos[3 * i + 2], r = Math.hypot(x, z);
    if (r > S.loop.r0 - 0.01 && r < S.loop.r1 + 0.01 && Z.wrap(Math.atan2(z, x) - a) < 0.05) m.pos[3 * i + 1] += 0.02; }
  const r = faults(S, m).out; assert.ok(r.step || r.height, JSON.stringify(r));
});
test('a missing triangle and a too steep spiral are found', () => {
  const { S, shape } = hub(7), hole = copy(shape.drive); hole.idx.splice(3 * Math.floor(hole.idx.length / 6), 3); let r; try { r = faults(S, hole).out; } catch (e) { r = { gap: e.message }; } assert.ok(r.gap, JSON.stringify(r));
  const steep = copy(shape.drive); for (let i = 0; i < steep.pos.length / 3; i++) steep.pos[3 * i + 1] *= 1.05; assert.ok(faults(S, steep).out.grade);
});

test('every ring of 1 to 40 cars lays, its rims are the outline it gives, and it turns no triangle over', () => {
  for (let n = 1; n <= 40; n++) { const S = Z.hubSizes(n), { drive: d, outline } = R.roadShape(S), got = rims(copy(d)), f = (p) => p.map(Math.fround).join();
    assert.equal(got.length, 2, `${n} cars: ${got.length} rims`);
    const have = new Set(got.flat().map((p) => p.join())); for (const p of [...outline.inner, ...outline.outer]) assert.ok(have.has(f(p)), `${n} cars: ${p} is not on a rim`);
    // the area of the triangles is the area inside the rims: a row laid back over the last one would count twice
    const flat = (r) => { let s = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; s += p[0] * q[2] - q[0] * p[2]; }); return s / 2; };
    let sum = 0; for (let t = 0; t < d.idx.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => d.pos.slice(3 * d.idx[t + k], 3 * d.idx[t + k] + 3)); const A = ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])) / 2; assert.ok(A > 1e-6, `${n} cars: a triangle on edge or upside down`); sum += A; }
    const rim = Math.abs(got.reduce((s, r) => s + flat(r), 0)); assert.ok(Math.abs(sum - rim) < 0.01, `${n} cars: ${sum} m2 of triangles in ${rim} m2`); }
});
test('the builder\'s own path and mesh code lays the same drive to a millimetre, with no fold', () => {
  for (const n of NS) { const { S, shape } = hub(n), b = lay(S), H = reader(copy(shape.drive)); assert.equal(b.folds.length, 0); assert.ok(b.margin > 0.5, String(b.margin));
    b.at.forEach(([x, y, z], i) => { if (Math.hypot(x, z) > S.openR - 0.01 && y > 7) return; /* the opening's edge itself */ const got = H(x, z, y); assert.ok(got !== null && Math.abs(got - y) < 0.001, `${n} cars, station ${i}: the builder is at ${y}, the hub's road at ${got}`); }); }
});
test('the lane is its full width all the way up, 6.9 m between the walls', () => {
  for (const n of NS) { const { S, shape } = hub(n), up = shape.outline.inner.filter((p) => p[1] > 0.01 && p[1] < S.deckY - 0.01).map((p) => Math.hypot(p[0], p[2])), mid = up.filter((r) => r < S.spiral.rc), out = up.filter((r) => r > S.spiral.rc);
    assert.ok(mid.length > 100 && out.length > 100); assert.ok(Math.min(...out) - Math.max(...mid) > 6.8999, `${Math.min(...out) - Math.max(...mid)}`); }
});
test('kerbs, walls and fins: none in a lane or a bay, and head room under all of it', () => {
  for (let n = 1; n <= 40; n++) { const S = Z.hubSizes(n), { concrete: c, fins } = R.roadShape(S), half = S.wayIn.half, way = Z.laneAt(S.wayIn.path, 0.2), inWay = (x, z) => Math.min(...way.map((p) => Math.hypot(p[0] - x, p[1] - z)));
    for (let i = 0; i < c.pos.length / 3; i++) { const x = c.pos[3 * i], y = c.pos[3 * i + 1], z = c.pos[3 * i + 2], r = Math.hypot(x, z); if (y < 0.001 || y > 4.5) continue;
      assert.ok(!(r > S.loop.r0 + 0.001 && r < S.loop.r1 - 0.001), `${n} cars: concrete in the loop at ${[x, y, z]}`);
      if (r < S.loop.r0 - 5 && inWay(x, z) < half - 0.002) assert.fail(`${n} cars: concrete in the way in at ${[x, y, z]}`);
      for (const b of S.bays) assert.ok(Math.hypot(x - S.rr * Math.cos(b), z - S.rr * Math.sin(b)) > Z.BAY.floorR, `${n} cars: concrete on a bay's floor at ${[x, y, z]}`); }
    assert.ok(fins.length > 8, `${n} cars: ${fins.length} fins`); }
});
test('the part builds to its contract: a group, footprints the sun\'s maps can read, and a dispose', async () => {
  const T = await import('../vendor/three/build/three.tsl.js'), THREE = await import('../vendor/three/build/three.webgpu.js'), { build } = await import('../home/world/hub/roads.js'), v = T.vec3(1, 1, 1), one = T.float(1);
  const mats = { toSun: v, sunCol: v, uAmb: one, uDay: one, haze: (c) => c, concrete: () => v, basic: () => new THREE.MeshBasicNodeMaterial(), sun: { lightOf: (a) => a, air: () => v, facing: () => v } };   // the light is the room's; here only its shape
  const S = Z.hubSizes(7), b = build({}, S, mats), num = (o, ks) => ks.every((k) => Number.isFinite(o[k])); assert.ok(b.group.isGroup && b.group.children.length >= 4);
  assert.ok(b.footprints.length > 20); for (const f of b.footprints) { assert.ok(num(f, ['y0', 'y1']) && f.y1 > f.y0, JSON.stringify(f)); assert.ok(f.kind === 'ring' ? num(f, ['r0', 'r1', 'a0', 'a1']) : f.kind === 'box' && num(f, ['x', 'z', 'hr', 'ht', 'a']), JSON.stringify(f)); }
  for (const o of b.group.children) for (const [k, a] of Object.entries(o.geometry.attributes)) assert.ok(a.array.every(Number.isFinite), `${o.name}: a ${k} that is not a number`);
  let freed = 0; for (const o of b.group.children) o.geometry.addEventListener('dispose', () => freed++); b.dispose(); assert.equal(freed, b.group.children.length);
});
