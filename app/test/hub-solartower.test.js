// hub-solartower.test.js: node --test app/test/hub-solartower.test.js. The solar tower's field (app/home/world/areas/solartower/layout.js): every mirror has room to
// turn, stands clear of the ways, and throws the sun at the receiver.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
let L, P, M; const D = Math.PI / 180;
test.before(async () => { L = await import('../home/world/areas/solartower/layout.js'); P = await import('../home/world/areas/plan.js'); M = L.mirrors(); });
const sunAt = (el, az) => ({ x: Math.cos(el * D) * Math.cos(az * D), y: Math.sin(el * D), z: Math.cos(el * D) * Math.sin(az * D) });

test('no two mirrors can touch, however they turn', () => { const cell = 18, g = new Map(), key = (i, j) => `${i},${j}`; for (const m of M) { const k = key(Math.floor(m[0] / cell), Math.floor(m[1] / cell)); if (!g.has(k)) g.set(k, []); g.get(k).push(m); }
  let least = Infinity; for (const m of M) { const i = Math.floor(m[0] / cell), j = Math.floor(m[1] / cell); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of g.get(key(i + a, j + b)) || []) if (q !== m) least = Math.min(least, Math.hypot(m[0] - q[0], m[1] - q[1])); }
  assert.ok(least > 2 * L.MIRROR.reach, `${least}`); });

test('no mirror sweeps over a way or a spot kept open', () => { for (const [x, z] of M) assert.ok(L.toWay(x, z) >= L.MIRROR.reach, `${x}, ${z}`); });

test('the field is a real one: about ten thousand mirrors, all between the power block and the fence, all inside the plan\'s footprint', () => {
  assert.ok(M.length > 9000 && M.length < 11500, `${M.length}`); const R = P.AREAS.solartower.footprint.r; for (const [x, z] of M) { const r = Math.hypot(x, z); assert.ok(r > L.R_BLOCK + L.MIRROR.reach && r < L.FENCE - L.MIRROR.reach && r < R, `${r}`); } });

test('a mirror throws the sun at the receiver, at any hour and from anywhere in the field', () => { for (const [el, az] of [[22, -90], [10, -47], [60, 180], [5, 0], [89, 20]]) { const s = sunAt(el, az); for (let i = 0; i < M.length; i += 97) { const [x, z] = M[i], n = L.normalOf(x, z, s), k = 2 * (n[0] * s.x + n[1] * s.y + n[2] * s.z), out = [k * n[0] - s.x, k * n[1] - s.y, k * n[2] - s.z];
  const t = -(x * out[0] + z * out[2]) / (out[0] ** 2 + out[2] ** 2), y = L.MIRROR.pivot + t * out[1], off = Math.hypot(x + t * out[0], z + t * out[2]);   // where the ray passes the tower's middle line
  assert.ok(t > 0 && off < 0.5 && y > L.TOWER.bottom && y < L.TOWER.top, `sun ${el}, ${az}, mirror ${x}, ${z}: passes ${off} m off at ${y} m`); } } });

test('the way in is open: no bay of the fence stands within 8 m of the road\'s middle, and none on the spot kept clear outside', () => { const f = L.fence(); assert.ok(f.length > 100); for (const b of f) { assert.ok(Math.abs(b.x) - 1.6 > 8, `${b.x}`); for (const c of L.CLEAR) assert.ok(Math.hypot(b.x - c.x, b.z - c.z) > c.r); } });

test('with the sun down every mirror lies face up', () => { for (const el of [-40, -1, 1]) assert.deepEqual(L.normalOf(300, -200, sunAt(el, 30)), [0, 1, 0]); });

// a piece's four corners; two pieces overlap unless some side of one has the whole of the other beyond it. The tanks are round: their corners are cut
const corners = (b) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), out = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * Math.PI + Math.PI / 16, q = b.w === b.d ? 1 : Math.SQRT2, x = Math.max(-1, Math.min(1, Math.cos(a) * q)) * b.w / 2, z = Math.max(-1, Math.min(1, Math.sin(a) * q)) * b.d / 2; out.push([b.x + x * c + z * s, b.z - x * s + z * c]); } return out; };
const gap = (a, b) => { const A = corners(a), B = corners(b); let most = -Infinity; for (let i = 0; i < 90; i++) { const c = Math.cos(i * D * 4), s = Math.sin(i * D * 4), f = (p) => p[0] * c + p[1] * s; most = Math.max(most, Math.min(...B.map(f)) - Math.max(...A.map(f))); } return most; };
test('the power block\'s pieces stand inside its loop, off the paved way, and a truck\'s width apart', () => { const all = Object.entries(L.BLOCK);
  for (const [name, b] of all) for (const [x, z] of corners(b)) { assert.ok(Math.hypot(x, z) < L.R_BLOCK - 14, `${name}: ${Math.hypot(x, z)}`); assert.ok(z < 0 || Math.abs(x) > 5, name); assert.ok(Math.hypot(x, z) > 15.8, `${name} at the tower's fins`); }
  for (const [n, a] of all) for (const [m, b] of all) if (n < m && !(n === 'hall' && m === 'rails')) assert.ok(gap(a, b) >= 3.5, `${n} and ${m}: ${gap(a, b).toFixed(1)} m`); });

// ---- from afar (far.js): what cannot be told by looking ----
const { openSolids } = require('./world-solids.test.js');
let tower = null; const open = () => (tower = tower || (async () => { const W = await openSolids(), a = await W.area('solartower'), F = await import('../home/world/areas/solartower/far.js'), T3 = W.THREE, place = P.AREAS.solartower, g = a.built.group, far = a.built.far;
  // the place as an eye at own (x, y, z) has it
  const see = (x, y, z, fov = 45.7) => { const c = new T3.PerspectiveCamera(fov, 16 / 9, 0.1, 20000), [wx, wz] = P.toWorld(place, x, z); c.position.set(wx, place.y + y, wz); c.lookAt(...a.mid); c.updateMatrixWorld(true); a.built.tick(0.016, { camera: c }); const on = (n) => g.getObjectByName(n).visible; return { block: on('power-block-near'), blockFar: far.getObjectByName('solartower-block-far').visible, gate: on('solartower-gate-near'), gateFar: far.getObjectByName('solartower-gate-far').parent.visible }; };
  const trisOf = (root) => { let n = 0; root.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); return n; };
  return { W, F, g, far, see, trisOf }; })());
const NEAR = { block: true, blockFar: false, gate: true, gateFar: false }, FAR = { block: false, blockFar: true, gate: false, gateFar: true };

test('the power block and the gate change to their far versions and back again, one of the two at a time', async () => { const { see } = await open();
  assert.deepEqual(see(0, 5, 300), NEAR); assert.deepEqual(see(-1200, 200, -900), FAR); assert.deepEqual(see(0, 5, 300), NEAR); });
test('the gate is shown near to who stands at it, while the buildings behind are far', async () => { const { see } = await open(); assert.deepEqual(see(30, 5, 1600), { block: false, blockFar: true, gate: true, gateFar: false }); });
test('who stands among the buildings has the gate near too', async () => { const { see } = await open(); assert.deepEqual(see(0, 5, -60), NEAR); });
test('a long lens brings the buildings near, a wide one does not push them away', async () => { const { F } = await open(), at = F.SWITCH.block; assert.equal(F.farther(2 * at, 5, true, at), false); assert.equal(F.farther(0.9 * at, 100, false, at), false); assert.equal(F.farther(2 * at, 45.7, false, at), true); });
test('an eye on the line does not flicker', async () => { const { F } = await open(), at = F.SWITCH.block, on = at * 1.03; assert.equal(F.farther(on, 45.7, true, at), true); assert.equal(F.farther(on, 45.7, false, at), false); });
test('from afar the block and the gate are a handful of meshes and under twenty thousand triangles', async () => { const { far, trisOf } = await open(), all = ['solartower-block-far', 'solartower-gate-far'].map((n) => far.getObjectByName(n)); let meshes = 0; for (const o of all) o.traverse((q) => { if (q.isMesh) meshes++; });
  const tris = all.reduce((s, o) => s + trisOf(o), 0); assert.ok(meshes <= 10, `${meshes} meshes`); assert.ok(tris > 8000 && tris < 20000, `${tris} triangles`); });
test('every building stands on the same ground from afar as near to', async () => { const { W, g, far } = await open(); g.add(far); far.updateMatrixWorld(true); const V = new W.THREE.Vector3(), M = new W.THREE.Matrix4();
  const box = (o, n) => { const b = new W.THREE.Box3(); o.getObjectByName(n).traverse((m) => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < (m.isInstancedMesh ? m.count : 1); i++) { if (m.isInstancedMesh) m.getMatrixAt(i, M); else M.identity(); M.premultiply(m.matrixWorld); for (let k = 0; k < p.count; k++) b.expandByPoint(V.fromBufferAttribute(p, k).applyMatrix4(M)); } }); return b; }, a = box(g, 'power-block-near'), b = box(far, 'solartower-block-far'); far.removeFromParent();
  for (const k of ['x', 'z']) for (const e of ['min', 'max']) assert.ok(Math.abs(a[e][k] - b[e][k]) < 4, `${e} ${k}: ${a[e][k].toFixed(1)} near, ${b[e][k].toFixed(1)} far`); });
test('a plant with fewer leaves covers what the whole one did', async () => { const { W, F } = await open(), T3 = W.THREE, g = new T3.BufferGeometry(), p = []; for (let i = 0; i < 40; i++) p.push(i, 0, 0, i + 0.5, 0, 0, i, 0.5, 0); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3));
  const area = (q) => { const a = q.attributes.position.array; let s = 0; for (let t = 0; t < a.length; t += 9) s += Math.abs((a[t + 3] - a[t]) * (a[t + 7] - a[t + 1]) - (a[t + 6] - a[t]) * (a[t + 4] - a[t + 1])) / 2; return s; }; const few = F.fewer(T3, g, 8); assert.equal(few.attributes.position.count, 15); assert.ok(Math.abs(area(few) - area(g)) < 1e-3, `${area(few)} for ${area(g)}`); });
test('the long steps of the ways cover the same ground as the short ones', async () => { const { W, g } = await open(), T3 = W.THREE, ways = []; g.traverse((o) => { if (o.isMesh && o.material.name === 'solartower-way') ways.push(o.geometry); }); assert.equal(ways.length, 2); const [A, B, C] = [0, 1, 2].map(() => new T3.Vector3());
  const area = (q) => { let s = 0; for (let i = 0; i < q.index.count; i += 3) { A.fromBufferAttribute(q.attributes.position, q.index.getX(i)); B.fromBufferAttribute(q.attributes.position, q.index.getX(i + 1)); C.fromBufferAttribute(q.attributes.position, q.index.getX(i + 2)); const y = B.sub(A).cross(C.sub(A)).y; assert.ok(y > 0, 'a face looks down'); s += y / 2; } return s; };
  const [a, b] = ways.map(area); assert.ok(Math.abs(a / b - 1) < 0.002, `${a} and ${b} square metres`); assert.ok(ways[1].index.count < ways[0].index.count / 2); });
