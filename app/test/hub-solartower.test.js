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

test('with the sun down every mirror lies face up', () => { for (const el of [-40, -1, 1]) assert.deepEqual(L.normalOf(300, -200, sunAt(el, 30)), [0, 1, 0]); });

test('the power block\'s pieces stand inside its loop and off the paved way', () => { for (const [name, b] of Object.entries(L.BLOCK)) { const r = b.r; assert.ok(Math.hypot(b.x, b.z) + r < L.R_BLOCK - 14 + 0.01, name); assert.ok(!(b.z > 0) || Math.abs(b.x) - r > 4, name); }
  const all = Object.entries(L.BLOCK); for (const [n, a] of all) for (const [m, b] of all) if (n < m && !(n === 'cooling' && m === 'hall') && !(n === 'hall' && m === 'steam')) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r - 2, `${n} and ${m}`); });
