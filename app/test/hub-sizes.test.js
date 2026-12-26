// hub-sizes.test.js: node --test app/test/hub-sizes.test.js. The hub's shared sizes (app/home/world/hub/sizes.js) for every ring of 1 to 40 cars: nothing stands
// in a lane, a bay or a blade, the lanes join, and the spiral climbs one floor. The blades and the camera are read from the bay's own layout (ringlayout.js
// buildSlot, frameAt), not from the sizes, so a figure copied wrongly there shows here.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const NS = Array.from({ length: 40 }, (_, i) => i + 1), TAU = 2 * Math.PI;
let Z, L, R, THREE;
test.before(async () => { Z = await import('../home/world/hub/sizes.js'); R = await import('../home/world/hub/roof_plan.js'); L = await import('../home/world/ringlayout.js'); THREE = await import('../vendor/three/build/three.webgpu.js'); });

const each = (f) => { for (const n of NS) f(Z.hubSizes(n), n); };
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not ${b}`);
const angle = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// every bay's solid things in the world: its blades' feet (the four corners' reach) and its floor
let feet = null;
function bayThings(S) {
  if (!feet) { const m = new THREE.MeshBasicMaterial(), g = L.buildSlot(THREE, { housing: m, dark: m }).group; g.updateMatrixWorld(true); feet = [];
    g.traverse((o) => { if (!o.isMesh) return; const b = new THREE.Box3().setFromObject(o); if (b.min.y > 0.05 || b.max.y > 0.1 || o.geometry.type !== 'BoxGeometry') return;
      const q = o.geometry.parameters; feet.push({ p: [o.position.x, 0, o.position.z], r: Math.hypot(q.width, q.depth) / 2 }); });
    assert.equal(feet.length, 2, 'the bay has two blade feet'); }
  return S.bays.map((phi) => { const f = L.frameAt(phi, S.N, S.rr); return { x: f.x, z: f.z, cam: L.toWorld(f, L.CAM_LOCAL), feet: feet.map((q) => { const w = L.toWorld(f, q.p); return { x: w[0], z: w[2], r: q.r }; }) }; });
}
const lanes = (S) => { const kerb = S.spiral.wallT;
  return [{ name: 'the way in', half: S.wayIn.half + kerb, pts: Z.laneAt(S.wayIn.path) }, { name: 'the gate, in', half: S.gate.pathHalf + kerb, pts: Z.laneAt(S.gate.path) },
    { name: 'the gate, out', half: S.gate.pathHalf + kerb, pts: Z.laneAt(S.gate.wayOut) }]; };
const clearOf = (lane, x, z) => Math.min(...lane.pts.map((p) => Math.hypot(p[0] - x, p[1] - z))) - lane.half;

test('no column stands in a lane', () => each((S, n) => {
  for (const c of S.columns) {
    const what = `${n} cars, ${c.ring} column at ${(c.a * 180 / Math.PI).toFixed(1)} deg`;
    assert.ok(c.r - S.colR > S.loop.r1 || c.r + S.colR < S.loop.r0, `${what} stands in the loop`);
    assert.ok(c.r - S.colR > S.spiral.wallR, `${what} stands in the spiral`);
    assert.ok(c.r - S.colR > S.openR, `${what} stands under the opening`);
    for (const l of lanes(S)) assert.ok(clearOf(l, c.x, c.z) > S.colR, `${what} stands in ${l.name}: ${clearOf(l, c.x, c.z).toFixed(3)} m`);
  }
}));

test('no column stands in a bay, a blade or the line from a bay\'s camera to its car', () => each((S, n) => {
  for (const c of S.columns) for (const [i, b] of bayThings(S).entries()) {
    const what = `${n} cars, ${c.ring} column at ${(c.a * 180 / Math.PI).toFixed(1)} deg, bay ${i}`;
    assert.ok(Math.hypot(c.x - b.x, c.z - b.z) - S.colR > Z.BAY.floorR, `${what}: in its floor`);
    for (const f of b.feet) assert.ok(Math.hypot(c.x - f.x, c.z - f.z) - S.colR - f.r > 0.1, `${what}: in a blade`);
    const dx = b.cam[0] - b.x, dz = b.cam[2] - b.z, t = Math.max(0, Math.min(1, ((c.x - b.x) * dx + (c.z - b.z) * dz) / (dx * dx + dz * dz)));
    assert.ok(Math.hypot(c.x - b.x - t * dx, c.z - b.z - t * dz) - S.colR > 1, `${what}: before its camera`);
  }
}));

test('no two columns stand in each other', () => each((S, n) => {
  S.columns.forEach((c, i) => S.columns.slice(i + 1).forEach((d) => assert.ok(Math.hypot(c.x - d.x, c.z - d.z) > 2 * S.colR + 1.5, `${n} cars: ${c.ring} and ${d.ring} at ${c.a.toFixed(3)}, ${d.a.toFixed(3)}`)));
}));

test('no blade or bay floor stands in a lane, and no bay in its neighbour', () => each((S, n) => {
  const B = bayThings(S);
  for (const [i, b] of B.entries()) {
    assert.ok(S.rr + Z.BAY.floorR < S.loop.r0, `${n} cars: a bay's floor reaches the loop`);
    for (const l of lanes(S)) {
      assert.ok(clearOf(l, b.x, b.z) > Z.BAY.floorR, `${n} cars, bay ${i}: its floor is in ${l.name}: ${clearOf(l, b.x, b.z).toFixed(3)}`);
      for (const f of b.feet) assert.ok(clearOf(l, f.x, f.z) > f.r, `${n} cars, bay ${i}: a blade is in ${l.name}: ${(clearOf(l, f.x, f.z) - f.r).toFixed(3)}`);
    }
    for (const f of b.feet) { assert.ok(Math.hypot(f.x, f.z) - f.r > S.spiral.wallR, `${n} cars: a blade is in the spiral`);
      for (const [j, o] of B.entries()) if (j !== i) for (const g of o.feet) assert.ok(Math.hypot(f.x - g.x, f.z - g.z) > f.r + g.r, `${n} cars: the blades of bays ${i} and ${j} touch`); }
  }
}));

test('the bays go once round, at least 14 m apart, the first on the gate\'s line', () => each((S, n) => {
  assert.equal(S.bays.length, n); near(angle(S.bays[0], S.gate.a), 0, 1e-9, 'the first bay');
  const gaps = S.bays.map((a, i) => (i + 1 < n ? S.bays[i + 1] : S.bays[0] + TAU) - a);
  near(gaps.reduce((a, b) => a + b, 0), TAU, 1e-9, 'the gaps\' sum');
  for (const g of gaps) assert.ok(g * S.rr > 14 - 1e-6, `${n} cars: ${g * S.rr} m`);
  near(Math.max(...gaps), S.gap, 1e-9, 'the way in is the widest gap');
  const i = S.bays.findIndex((a, k) => S.wayIn.a > a && S.wayIn.a < a + gaps[k]);
  near(S.wayIn.a, S.bays[i] + gaps[i] / 2, 1e-9, 'the way in runs midway');
}));

test('the ring keeps 30 m up to 12 cars and grows from there', () => {
  assert.equal(Z.hubSizes(12).rr, 30); assert.ok(Z.hubSizes(14).rr > 32 && Z.hubSizes(14).rr < 33.5, `${Z.hubSizes(14).rr}`);
  let last = 0; for (let n = 1; n <= 40; n++) { const r = Z.hubSizes(n).rr; assert.ok(r >= last, `${n} cars`); last = r; }
});

test('the lanes join end to end with no corner: gate, loop, way in, spiral, landing', () => each((S, n) => {
  const joined = (p, q, what) => { near(Math.hypot(p[0] - q[0], p[1] - q[1]), 0, 1e-6, `${n} cars, ${what}, place`); near(angle(p[2], q[2]), 0, 1e-6, `${n} cars, ${what}, heading`); };
  const on = (r, a) => [r * Math.cos(a), r * Math.sin(a), a + Math.PI / 2];
  for (const [name, path] of [['way in', S.wayIn.path], ['gate in', S.gate.path], ['gate out', S.gate.wayOut]])
    for (let i = 1; i < path.length; i++) joined(Z.laneAt([path[i - 1]]).at(-1), Z.laneAt([path[i]])[0], `${name} piece ${i}`);
  joined(Z.laneAt(S.gate.path).at(-1), on(S.loop.rc, S.gate.loopA), 'gate to loop');
  joined(Z.laneAt(S.wayIn.path)[0], on(S.loop.rc, S.wayIn.loopA), 'loop to way in');
  joined(Z.laneAt(S.wayIn.path).at(-1), on(S.spiral.rc, S.wayIn.footA), 'way in to spiral');
  joined(Z.laneAt(S.spiral.landing.path)[0], on(S.spiral.rc, S.spiral.landing.a), 'spiral to landing');
}));

test('the spiral rises exactly one floor in one turn, at 8 % or less, its ends smooth', () => each((S) => {
  const P = S.spiral, k = P.before; near(P.a1 - P.a0, TAU, 1e-12, 'one turn'); near(P.turn, TAU * 16.2, 1e-9, 'its length');
  assert.equal(P.y(-k), 0); near(P.y(P.turn + k), S.deckY, 1e-12, 'its top'); near(S.deckY, 7.85, 1e-12, 'a floor');
  let worst = 0, jump = 0, was = 0; const ds = 0.01;
  for (let s = -k; s < P.turn + k; s += ds) { const g = (P.y(s + ds) - P.y(s)) / ds; worst = Math.max(worst, g); jump = Math.max(jump, Math.abs(g - was)); was = g; assert.ok(g > -1e-9, `falls at ${s}`); }
  assert.ok(worst <= 0.08, `grade ${worst}`); assert.ok(jump < 0.0005, `the grade jumps by ${jump}`);
  assert.ok((P.a0 - S.wayIn.footA) * P.rc >= k, 'the climb begins on the circle'); assert.ok((P.landing.a - P.a1) * P.rc >= k, 'the landing begins past the climb');
}));

test('the lanes are as wide as stated, with head room under the gate and over the way in', () => each((S) => {
  assert.ok(S.spiral.width >= 6.9 && 2 * S.wayIn.half >= 6.9); near(S.loop.width, 7.8, 1e-9, 'the loop');
  for (const p of [...S.wayIn.path, ...S.gate.path, ...S.gate.wayOut]) if (p.kind === 'arc') assert.ok(p.r >= 8, `a turn of ${p.r} m`);
  assert.ok(S.gate.lintelY0 > Z.HEAD && S.lower.y0 > Z.HEAD && S.ring.y0 - S.deckY > Z.HEAD);
  const s = (S.wayIn.a - S.spiral.a0 + TAU) * S.spiral.rc;   // the spiral's last part crosses over the way in
  assert.ok(S.spiral.y(s) - 0.6 > Z.HEAD, `${S.spiral.y(s)} m over the way in`);
}));

test('the gate is 14 m clear, and the pillars keep one rhythm past it, but for the way out at the back', () => each((S, n) => {
  const G = S.gate, P = S.lower;
  for (const a of P.pillars) assert.ok(Math.cos(a - G.a) < 0 || Math.abs(P.pillarR * Math.sin(a - G.a)) > G.pierAt + G.pierW / 2 + 1, `${n} cars: a pillar in the gate`);
  for (const c of S.columns) if (Math.cos(c.a - G.a) > 0 && c.r > S.loop.r1) assert.ok(Math.abs(c.r * Math.sin(c.a - G.a)) > G.clear / 2 + S.colR, `${n} cars: a column in the gate`);
  assert.ok(G.pierAt - G.pierW / 2 >= 7 && G.r0 > S.loop.r1 + 2);
  const own = P.pillars.filter((a) => Math.abs(Math.abs(a - S.back.a) * P.pillarR - S.back.pillarAt) > 1e-6); assert.equal(own.length, P.pillars.length - 2, `${n} cars: a pillar on each side of the way out`);
  for (let i = 1; i < own.length; i++) if (own[i - 1] > S.back.a || own[i] < S.back.a) near(own[i] - own[i - 1], P.step, 1e-9, 'the pillars\' step');
  near(P.pillars[0] - G.a, G.a + TAU - P.pillars.at(-1), 1e-9, 'the gate\'s two sides');
  near(1.5 * P.step * P.pillarR, G.pierAt, 0.2, `${n} cars: a pier stands where a pillar would`);
  const outer = P.foot[0]; for (const c of S.columns) assert.ok(c.r + S.colR < outer - 1, 'a column in the pillars');
  assert.ok(P.r1 + 5 < S.flatR, 'the building stands on the flat ground');
}));

test('the lane off the spiral never runs straight and never turns back, and ends along the lane round the roof', () => each((S, n) => {
  const pts = Z.laneAt(S.spiral.landing.path, 0.5), [lane0, lane1] = R.roofPlan(S).lane;   // between the bays the roof really has
  let was = 1 / S.spiral.rc; for (let i = 1; i < pts.length; i++) { const k = angle(pts[i][2], pts[i - 1][2]) / Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); assert.ok(k > 1 / 40 && k < was + 1e-3, `${n} cars: it turns ${k.toFixed(4)} a metre at ${i}`); was = k; }
  const [x, z, h] = pts.at(-1), r = Math.hypot(x, z); near(angle(h, Math.atan2(z, x) + Math.PI / 2), 0, 1e-9, 'its end lies along the circle');
  assert.ok(r - S.spiral.width / 2 >= lane0 && r + S.spiral.width / 2 <= lane1, `${n} cars: its end is not in the lane, ${r}`);
}));

test('a car can drive out at the back: no pillar and no column stands in the bridge\'s lane, nor within a metre of its parapets', () => each((S, n) => {
  const B = S.back, off = (r, a) => (Math.cos(a - B.a) > 0 ? Math.abs(r * Math.sin(a - B.a)) : Infinity), wide = B.half + 0.6;
  for (const a of S.lower.pillars) assert.ok(off(S.lower.pillarR, a) > wide + 1, `${n} cars: a pillar ${off(S.lower.pillarR, a).toFixed(2)} m off the bridge's line`);
  for (const c of S.columns) if (c.r > S.rr) assert.ok(off(c.r, c.a) > wide + 1, `${n} cars: a column ${off(c.r, c.a).toFixed(2)} m off the bridge's line`);
}));

test('the lane off the spiral is clear of the opening\'s wall and the upper ring\'s pillars', () => each((S, n) => {
  const P = S.spiral, out = P.landing.outline, arcOf = (r) => S.landingArc(r, r);
  for (const [x, z] of out) assert.ok(Math.hypot(x, z) <= S.openR + 1e-9, 'the landing stays in the opening');
  assert.ok(out.filter(([x, z]) => Math.abs(Math.hypot(x, z) - S.openR) < 1e-9).length > 10, 'the landing meets the opening\'s edge');
  // both kerbs of the lane, walked out across a wall 1.6 m wide: always inside the angles left clear
  for (const d of [-P.width / 2 - 0.25, P.width / 2 + 0.25]) for (const [cx, cz, h] of Z.laneAt(P.landing.path, 0.1)) { const x = cx + d * Math.sin(h), z = cz - d * Math.cos(h), r = Math.hypot(x, z), a = P.landing.a + Z.wrap(Math.atan2(z, x) - P.landing.a);
    if (r >= S.openR && r <= S.openR + 1.6) assert.ok(a >= S.landing[0] && a <= S.landing[1], `${n} cars: a kerb at ${r.toFixed(2)} m is in the wall`);
    if (r > S.openR) { const [p, q] = arcOf(r); assert.ok(a > p - 1e-7 && a < q + 1e-7); } }
  assert.ok(S.ring.pillarR - 2 - (S.openR + 1.6) > 7, 'a lane between the wall and the upper ring\'s pillars');
  assert.ok(S.ring.r1 < S.edgeR && S.ring.n * 2 === S.lower.n);
}));

test('every rib has its columns under it, all the way round', () => each((S, n) => {
  for (const q of S.ribs) for (const r of q.on) assert.ok(S.columns.some((c) => Math.abs(c.r - r) < 1e-9 && angle(c.a, q.a) < 1e-9), `${n} cars: a rib with no column`);
  const a = S.ribs.map((q) => q.a); for (let i = 1; i < a.length; i++) assert.ok(a[i] > a[i - 1], `${n} cars: ribs out of order`);
  const held = S.ribs.filter((q) => q.on.length).map((q) => q.a); held.forEach((v, i) => { const w = (i + 1 < held.length ? held[i + 1] : held[0] + TAU) - v; assert.ok(w * (S.rr - 6.8) < 21, `${n} cars: ${(w * (S.rr - 6.8)).toFixed(1)} m of ceiling with no column`); });
  assert.ok(Math.min(...S.columns.filter((c) => c.ring !== 'mouth').map((c) => c.r)) - S.openR < 9.5, `${n} cars: the opening's edge hangs too far from a column`);
}));

test('a count that is not a whole number of cars is refused by name', () => { for (const bad of [0, -1, 2.5, NaN, undefined, '7']) assert.throws(() => Z.hubSizes(bad), /number of cars/); });

test('each of the parts exports build', async () => { for (const p of ['shell', 'roof', 'roads', 'speakers']) assert.equal(typeof (await import(`../home/world/hub/${p}.js`)).build, 'function', p); });
