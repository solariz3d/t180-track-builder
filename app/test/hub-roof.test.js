'use strict';
// The open roof (home/world/hub/roof_plan.js, roof_parts.js) held to its rules for any number of cars: nothing stands in the lane, on the way off the spiral or
// in a bay; the ring is even all the way round; the shapes stand where the plan says.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url');
const { T180 } = require('../../src/markers/layout.js');
const at = (f) => import(pathToFileURL(path.join(__dirname, '../home/world/hub', f)).href);
const COUNTS = [1, 2, 3, 7, 8, 9, 13, 14, 18, 24, 40];
const each = async (f) => { const { hubSizes } = await at('sizes.js'), P = await at('roof_plan.js'); for (const n of COUNTS) f(P.roofPlan(hubSizes(n)), hubSizes(n), n, P); };
// how far the point (r, a) stands to the side of the way off the spiral, and how far along it
const offWay = (S, r, a) => { const d = a - S.spiral.landing.a; return [r * Math.cos(d) - S.spiral.rc, r * Math.sin(d)]; };

test('the lane round the roof is wide enough for two cars to pass at every count', () => each((p, S, n) => {
  assert.ok(p.lane[1] - p.lane[0] >= 7, `${n} cars: ${p.lane[1] - p.lane[0]} m`); }));

test('a pillar, post or bed never stands in the lane', () => each((p, S, n) => {
  assert.ok(p.ring.pillarR - 0.92 > p.lane[1], `${n}: a pillar's foot`); assert.ok(p.rows[0].r1 > p.lane[1], `${n}: a post`); assert.ok(p.terrace.b0 - 0.56 > p.ring.pillarR + 1, `${n}: a bench`); }));

test('no bay and no wall lies on the way off the spiral', () => each((p, S, n) => {
  const half = S.spiral.width / 2;
  for (const w of p.rows) for (const a of w.open) for (const r of [w.r0, (w.r0 + w.r1) / 2, w.r1]) for (const s of [-0.5, 0, 0.5]) { if (r > p.lane[0] + 0.01) continue;
    const [side, along] = offWay(S, r, a + s * w.da); assert.ok(along < 0 || Math.abs(side) >= half, `${n}: a bay at ${a.toFixed(3)} is ${Math.abs(side).toFixed(2)} m from the line`); }
  const [a0, a1] = p.landing;
  for (let i = 0; i <= 200; i++) { const a = a1 + (a0 + 2 * Math.PI - a1) * i / 200; for (const r of [p.openR, p.wallR]) { const [side, along] = offWay(S, r, a); assert.ok(along < 0 || Math.abs(side) >= half, `${n}: the wall`); } } }));

test('the ring\'s pillars are even all the way round, and none is left out', () => each((p, S, n) => {
  assert.equal(p.pillars.length, S.ring.n); p.pillars.forEach((a, i) => assert.ok(Math.abs(a - p.pillars[0] - i * 2 * Math.PI / S.ring.n) < 1e-9, `${n}: pillar ${i}`)); }));

test('every pillar stands on a line between two bays', () => each((p, S, n) => {
  const w = p.rows[0]; for (const a of p.pillars) { const u = (a - w.a0) / w.da; assert.ok(Math.abs(u - Math.round(u)) < 1e-6, `${n}`); } }));

test('a bay holds the longest T-180, and two side by side stand 1.5 m apart', () => each((p, S, n) => {
  for (const w of p.rows) { const wide = 2 * w.r0 * Math.sin(w.da / 2); assert.ok(wide - T180.widthM >= 1.5, `${n}: ${(wide - T180.widthM).toFixed(2)} m between two cars`); assert.ok(w.r1 - w.r0 >= T180.lengthM, `${n}: ${w.r1 - w.r0} m long`); } }));

test('the roof has room for a dozen cars and more at every count', () => each((p, S, n) => {
  const all = p.rows.reduce((s, w) => s + w.open.length, 0); assert.ok(all >= 12, `${n}: ${all}`); assert.ok(p.posts.length > 0, `${n}: no charging post`); }));

test('the terrace keeps a walk on both sides of its beds and stays inside the rim', () => each((p, S, n) => {
  assert.ok(p.terrace.b0 - 0.56 - p.terrace.r0 >= 2, `${n}: inside`); assert.ok(S.edgeR - p.terrace.b1 >= 1.5, `${n}: outside`); assert.ok(2 * p.terrace.half < p.ring.step, `${n}: two beds meet`); }));

test('a size that is missing or not a number is refused by name', async () => {
  const { hubSizes } = await at('sizes.js'), { roofPlan } = await at('roof_plan.js'), S = hubSizes(14);
  assert.throws(() => roofPlan({ ...S, openR: undefined }), /openR/); assert.throws(() => roofPlan({ ...S, ring: { ...S.ring, h: NaN } }), /ring\.h/); assert.throws(() => roofPlan({ ...S, ring: null }), /ring/); });

test('a pillar reaches from the deck to the ring, slim at the foot and as wide as the ring\'s underside at the head', async () => {
  const { hubSizes } = await at('sizes.js'), { pillarGeo, pillarOutline } = await at('shell_geo.js'), R = hubSizes(14).ring, h = 5.45, inX = R.r0 + 0.5 - R.pillarR, outX = R.r1 - 1.6 - R.pillarR;
  const p = pillarGeo(h, pillarOutline(inX, outX), -0.02).attributes.position, span = (y0, y1) => { let a = Infinity, b = -Infinity; for (let i = 0; i < p.count; i++) if (p.getY(i) >= y0 && p.getY(i) <= y1) { a = Math.min(a, p.getX(i)); b = Math.max(b, p.getX(i)); } return [a, b]; };
  const foot = span(-0.1, 0.1), head = span(h - 0.1, h - 0.06), all = span(-1, 9);
  assert.ok(foot[1] - foot[0] < 1.4 && foot[1] - foot[0] > 1.2, `foot ${foot}`); assert.ok(head[0] < inX + 0.3 && head[1] > outX - 0.3, `head ${head}, asked ${inX} ${outX}`); assert.ok(all[0] >= inX - 0.01 && all[1] <= outX + 0.01, `${all}`);
  let top = -Infinity; for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i)); assert.ok(top >= h, `top ${top}`); });

test('a bay\'s number reads the right way round for a driver in the lane', async () => {
  const { Marks, number } = await at('roof_parts.js');
  // the stroke of a 7 that hangs from its bar is on the reader's right: + the angle for the outer bays (read looking out), - for the inner ones (looking in)
  for (const flip of [false, true]) { const m = new Marks(0); number(m, 7, 30, 0, 0, 0.7, flip); const p = m.geometry().attributes.position; let sum = 0, n = 0;
    for (let i = 0; i < p.count; i++) if (flip ? p.getX(i) > 30 - 0.35 : p.getX(i) < 30 + 0.35) { sum += p.getZ(i); n++; } assert.ok(n > 0 && Math.sign(sum) === (flip ? -1 : 1), `flip ${flip}: ${sum}`); } });

test('the roof builds to the parts\' contract: footprints with heights and known kinds, beds of soil inside their walls, the lane\'s gap left out of the planting', async () => {
  const { hubSizes } = await at('sizes.js'), roof = await at('roof.js'), THREE = await import('../vendor/three/build/three.webgpu.js'), { uniform, vec3, float } = await import('../vendor/three/build/three.tsl.js');
  const mats = { basic: () => new THREE.MeshBasicNodeMaterial(), concrete: () => vec3(0.4), haze: (c) => c, toSun: uniform(new THREE.Vector3(0, 1, 0)), sunCol: uniform(new THREE.Vector3(1, 1, 1)), uAmb: uniform(0.1), uDay: uniform(1), uSunUp: float(1) };
  for (const n of [1, 14, 24]) { const S = Object.freeze(hubSizes(n)), b = roof.build({}, S, mats);
    assert.ok(b.group.isGroup); assert.ok(b.footprints.length > S.ring.n);
    for (const f of b.footprints) { assert.ok(['disc', 'ring', 'box', 'panel'].includes(f.kind), f.kind); assert.ok(f.y1 > f.y0 && f.y0 >= S.deckY - 1e-9, `${n}: ${f.kind} ${f.y0}..${f.y1}`); }
    for (const t of b.troughs) { assert.ok(t.r1 > t.r0 && t.y > S.deckY, t.name); if (t.arcs) for (const [a0, a1] of t.arcs) assert.ok(a1 > a0 && a1 - a0 < 2 * Math.PI, t.name); }
    // nothing drawn reaches out of the building or under the roof's own top
    b.group.updateMatrixWorld(true); b.group.traverse((o) => { if (!o.isMesh) return; const box = new THREE.Box3().setFromObject(o); assert.ok(box.min.y > S.deckY - 0.05, `${n}: something at ${box.min.y}`); assert.ok(Math.max(box.max.x, box.max.z, -box.min.x, -box.min.z) <= S.edgeR + 0.01, `${n}: something at ${box.max.x}`); });
    b.dispose(); } });

test('the wall round the opening starts where the spiral\'s inner wall ends, with no hole between them, and stays out of the lane', async () => {
  const { hubSizes } = await at('sizes.js'), roof = await at('roof.js'), THREE = await import('../vendor/three/build/three.webgpu.js'), { uniform, vec3, float } = await import('../vendor/three/build/three.tsl.js');
  const mats = { basic: () => new THREE.MeshBasicNodeMaterial(), concrete: () => vec3(0.4), haze: (c) => c, toSun: uniform(new THREE.Vector3(0, 1, 0)), sunCol: uniform(new THREE.Vector3(1, 1, 1)), uAmb: uniform(0.1), uDay: uniform(1), uSunUp: float(1) };
  for (const n of [1, 14, 24]) { const S = Object.freeze(hubSizes(n)), P = S.spiral, half = P.width / 2, b = roof.build({}, S, mats), wallR = S.openR + 1.6; b.group.updateMatrixWorld(true);
    const near = [], box = new THREE.Box3(); b.group.traverse((o) => { if (!o.isMesh || o.isInstancedMesh) return; box.setFromObject(o); if (box.min.y < S.deckY + 0.5 && box.max.y > S.deckY + 0.5 && box.max.x < wallR + 0.1) near.push(o); });
    // looked at from the opening's middle, half a metre over the deck: the wall stands at every step along the edge, from where the spiral's own walls end
    const ray = new THREE.Raycaster(), held = (a) => { ray.set(new THREE.Vector3(0, S.deckY + 0.5, 0), new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); return ray.intersectObjects(near, false).some((h) => h.distance > S.openR - 0.01 && h.distance < wallR + 0.01); };
    const edge = (d) => P.landing.a + Math.acos(d / S.openR), step = 0.02 / S.openR;
    let open = 0; for (let i = 1; i <= 150; i++) if (!held(edge(P.rc - half) + i * step)) open += 0.02;
    assert.ok(open < 0.05, `${n} cars: ${open.toFixed(2)} m of the opening's edge has no wall`);
    // and no part of it stands in the lane
    for (const o of near) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z); if (y < S.deckY + 0.05 || r < S.openR - 0.01 || r > wallR + 0.01) continue;
      const [off, along] = offWay(S, r, Math.atan2(z, x)); assert.ok(along < 0 || Math.abs(off) > half - 1e-4, `${n} cars: the wall stands ${(half - Math.abs(off)).toFixed(2)} m into the lane`); } }
    b.dispose(); } });
