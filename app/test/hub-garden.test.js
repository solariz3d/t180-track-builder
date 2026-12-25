// hub-garden.test.js: node --test app/test/hub-garden.test.js. The green of the round hub (app/home/world/hub/garden.js), leaf by leaf: none reaches into a
// lane or stands between a bay's camera and its car, none floats, and the solid beds keep out of the lanes and the bays too.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const NS = [1, 7, 13, 14, 18], TAU = 2 * Math.PI, made = new Map();
let Z, A, L;
test.before(async () => { globalThis.self = globalThis; Z = await import('../home/world/hub/sizes.js'); A = await import('../home/world/hub/garden.js'); L = await import('../home/world/ringlayout.js'); });
const each = (f) => { for (const n of NS) { if (!made.has(n)) { const S = Z.hubSizes(n); made.set(n, [A.greenRound({ N: n }, S), S]); } f(...made.get(n), n); } };
const leaves = function* (g) { for (const [name, rows] of g.groups) for (const l of rows) { const t = Math.hypot(l[6], l[7], l[8]) || 1; yield [name, l[0], l[1], l[2]]; yield [name, l[0] + l[6] / t * l[10] * 0.8, l[1] + l[7] / t * l[10] * 0.8, l[2] + l[8] / t * l[10] * 0.8]; } };   // a leaf's foot and most of the way to its tip

// how deep the point is inside a lane a car drives (0: outside every one). A mirror's width in from the lane's edge counts as the lane
function inLane(S) {
  const P = S.spiral, lanes = [S.wayIn.path, S.gate.path, S.gate.wayOut].map((p, i) => ({ half: i ? S.gate.pathHalf : S.wayIn.half, pts: Z.laneAt(p, 0.5) })), top = 4.5;
  return (x, y, z) => { const r = Math.hypot(x, z);
    if (y > 0.05 && y < top) { if (r > S.loop.r0 && r < S.loop.r1) return 'the loop'; if (r < 135) for (const l of lanes) for (const p of l.pts) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < l.half ** 2 - 0.08) return 'the way in or the gate'; }
    if (Math.abs(r - P.rc) < P.width / 2 - 0.12) { const a = Z.wrap(Math.atan2(z, x) - P.a0), h = P.y(a * P.rc); if (y > h + 0.05 && y < h + top && !(h < 0.05 && y > S.ceil - 1)) return 'the spiral'; }
    if (y > S.deckY + 0.05 && y < S.deckY + top) { const l = P.landing.path[0], side = Math.hypot(x - l.x, z - l.z) - l.r, turn = Z.wrap(Math.atan2(z - l.z, x - l.x) - l.a0); if (turn < l.a1 - l.a0 && Math.abs(side) < P.width / 2 - 0.12) return 'the landing'; }
    return null; };
}

test('no leaf reaches into a lane', () => each((g, S, n) => { const at = inLane(S), bad = new Map(); for (const [name, x, y, z] of leaves(g)) { const w = at(x, y, z); if (w) { const k = `${name} in ${w}`; bad.set(k, (bad.get(k) || 0) + 1); } }
  assert.equal(bad.size, 0, `${n} cars: ${JSON.stringify([...bad])}`); }));

test('no leaf stands between a bay\'s camera and its car', () => each((g, S, n) => {
  const lines = S.bays.map((a) => { const f = L.frameAt(a, n, S.rr); return [L.toWorld(f, L.CAM_LOCAL), L.toWorld(f, L.TARGET_LOCAL)]; });
  let bad = 0; for (const [, x, y, z] of leaves(g)) { if (y > 3) continue; for (const [c, t] of lines) { const d = [t[0] - c[0], t[1] - c[1], t[2] - c[2]], l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, u = Math.max(0, Math.min(1, ((x - c[0]) * d[0] + (y - c[1]) * d[1] + (z - c[2]) * d[2]) / l2));
    if (Math.hypot(x - c[0] - u * d[0], y - c[1] - u * d[1], z - c[2] - u * d[2]) < 0.6 + 1.8 * u) bad++; } }
  assert.equal(bad, 0, `${n} cars: ${bad} leaves`); }));

test('a planter keeps out of the lanes, off the bays and off every column', () => each((g, S, n) => { const at = inLane(S);
  for (const q of g.planters) for (let i = -10; i <= 10; i++) for (const o of [-0.55, 0, 0.55]) { const a = q.a + i / 10 * q.hl / q.R, r = q.R + o, x = r * Math.cos(a), z = r * Math.sin(a);
    assert.equal(at(x, 0.4, z), null, `${n}: a planter`); for (const b of S.bays) assert.ok(Math.hypot(x - S.rr * Math.cos(b), z - S.rr * Math.sin(b)) > 4.85, `${n}: a planter on a bay's floor`);
    for (const c of S.columns) assert.ok(Math.hypot(x - c.x, z - c.z) > 0.5, `${n}: a planter in a column`); } }));

test('the well\'s bed stands clear of the spiral above it', () => each((g, S, n) => assert.ok(A.WELL.out < S.spiral.r0 - S.spiral.wallT - 0.5, `${n}`)));

test('both rings are green all the way round: no stretch of 9 m without a leaf', () => each((g, S, n) => { for (const [zone, R] of [['rim', S.lower.r1], ['ring', S.ring.r1]]) { const m = Math.floor(TAU * R / 9), seen = new Set();
  for (const [name, rows] of g.groups) if (name.startsWith(zone + '-')) for (const l of rows) seen.add(Math.floor(Z.wrap(Math.atan2(l[2], l[0])) / TAU * m)); assert.equal(seen.size, m, `${n}: ${zone} ${seen.size} of ${m}`); } }));

test('the same count of cars grows the same garden', () => { const a = A.greenRound({ N: 7 }, Z.hubSizes(7)), b = A.greenRound({ N: 7 }, Z.hubSizes(7)); assert.equal(a.count, b.count); assert.deepEqual([...a.groups.values()][3][10], [...b.groups.values()][3][10]); });

test('a bed the parts do not give is named', () => assert.throws(() => A.greenRound({ N: 7 }, Z.hubSizes(7), []), /ground/));

// ---- far off: the leaves are drawn by the one rule of kit/thin.js ----
const seenFrom = async (d) => { const { leafMeshes } = await import('../home/world/hub/garden_leaf.js'), THREE = await import('../vendor/three/build/three.webgpu.js'), S = Z.hubSizes(7), g = A.greenRound({ N: 7 }, S), out = leafMeshes(g.groups, new THREE.MeshBasicNodeMaterial(), Math.random), eye = new THREE.PerspectiveCamera();
  eye.position.set(S.lower.r1 + d, 10, 0); eye.updateMatrixWorld(); const whole = out.reduce((n, o) => n + o.count, 0); for (const o of out) { o.updateMatrixWorld(true); o.onBeforeRender(null, null, eye); } return { out, g, whole, drawn: out.reduce((n, o) => n + o.count, 0) }; };

test('every leaf of the hub is drawn from 45 m outside its wall, where no leaf within sight is 160 m off', async () => { const { out, g, whole, drawn } = await seenFrom(45); assert.equal(whole, g.count); assert.ok(out.every((o) => o.name.startsWith('hub-green-'))); assert.equal(drawn, g.count); });

test('far off fewer are drawn, and a group\'s seats name each leaf\'s own middle and its place in the order', async () => { const { out, whole, drawn } = await seenFrom(400); assert.ok(drawn < whole / 5, `${drawn} of ${whole}`);
  const o = out[0], s = o.geometry.attributes.aSeat, n = s.count, M = o.instanceMatrix.array; for (const i of [0, 7, n - 1]) { assert.ok(Math.abs(s.getW(i) - (i + 0.5) / n) < 1e-6); for (let k = 0; k < 3; k++) assert.ok(Math.abs(s.getComponent(i, k) - (M[i * 16 + 12 + k] + M[i * 16 + 4 + k] / 2)) < 1e-4); } });

test('the sun\'s picture keeps every leaf while the eye is far off', async () => { const { makeSunShadow } = await import('../home/world/hub/sun_shadow.js'), { out } = await seenFrom(0), THREE = await import('../vendor/three/build/three.webgpu.js'), n = out[0].count, sun = makeSunShadow({ radius: 70, top: 30, size: 64 }), eye = new THREE.PerspectiveCamera(); sun.add(out[0]);
  let taken = null; sun.draw({ getRenderTarget() {}, getMRT() {}, setRenderTarget() {}, setMRT() {}, render: (scene) => { eye.position.set(900, 10, 0); eye.updateMatrixWorld(); out[0].onBeforeRender(null, null, eye); taken = scene.children[0].count; } }, new THREE.Vector3(0, 1, 0)); assert.ok(out[0].count < n / 5); assert.equal(taken, n); });
