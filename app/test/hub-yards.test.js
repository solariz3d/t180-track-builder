'use strict';
// hub/roads_yards.js: a place's yard is one piece of tar with the road it lies at
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path'), url = require('url');
const from = (f) => import(url.pathToFileURL(path.join(__dirname, '../home/world', f)).href);
let Y, N, P; test.before(async () => { [Y, N, P] = await Promise.all(['hub/roads_yards.js', 'outside/network.js', 'areas/plan.js'].map(from)); });
const CAR = 3;   // m of tar on each side of a wide car's middle
const flatOf = (name) => N.FLATS.find((f) => f.name === name);
// the stretches of the road's edge, on the place's side, where tar goes on into the yard: their lengths, m
function mouths(name) {
  const f = flatOf(name), r = N.ROADS.find((q) => q.name === Y.YARDS[name].on), at = Y.yardAt(N.FLATS), out = []; let open = 0;
  for (let i = 1; i < r.p.length; i++) { const [a, b] = [r.p[i - 1], r.p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Math.hypot(a[0] - f.x, a[1] - f.z) > 160) continue;
    const n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], side = Math.sign((f.x - a[0]) * n[0] + (f.z - a[1]) * n[1]) * (r.w / 2 + 1);
    for (let s = 0; s < l; s += 0.5) { const x = a[0] + (b[0] - a[0]) * s / l + n[0] * side, z = a[1] + (b[1] - a[1]) * s / l + n[1] * side; if (at(x, z) > 0) open += 0.5; else if (open) { out.push(open); open = 0; } } }
  if (open) out.push(open); return out;
}
// can a car get from one place to the other with CAR m of tar round its middle? in the place's own metres
function drives(name, a, b, blocked = () => false) {
  const f = flatOf(name), at = Y.yardAt(N.FLATS), ok = (x, z) => !blocked(x, z) && at(...P.toWorld(f, x, z)) >= CAR, seen = new Set(), todo = [a]; if (!ok(...a) || !ok(...b)) return false;
  while (todo.length) { const [x, z] = todo.pop(), k = `${x},${z}`; if (seen.has(k) || Math.abs(x) > 120 || Math.abs(z) > 120 || !ok(x, z)) continue; if (Math.hypot(x - b[0], z - b[1]) < 1) return true; seen.add(k); todo.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]); }
  return false;
}
test('HALO has two mouths on the rim road, each wide enough to turn in to', () => { const m = mouths('station east'); assert.equal(m.length, 2, `${m}`); assert.ok(Math.min(...m) >= 15, `${m}`); });
test('a car drives from either mouth of HALO to the pumps on tar', () => { for (const x of [43, -43]) assert.ok(drives('station east', [x, 50], [13, 1]), `from the mouth at ${x}`); });
test('a wall across a mouth of HALO is found', () => assert.equal(drives('station east', [43, 50], [13, 1], (x, z) => z > 39 && z < 41), false));
test('between the mouths of HALO lies sand, with its sign in it', () => { const f = flatOf('station east'), at = Y.yardAt(N.FLATS); for (const q of [[0, 40], [15, 30], [-15, 30], [25, 22.6]]) assert.ok(at(...P.toWorld(f, ...q)) < 0, `tar at ${q}`); });
// each place: from where on its mouths, to what a car comes for, in the place's own metres
const WAYS = { motel: [[[50, 66], [-45, 64]], [0, 0]], 'station west': [[[-10, 54]], [30, 0]], 'station town': [[[-29, 72]], [20, 0]], visitors: [[[31, 36], [-31, 36]], [0, 20]], 'drive-in': [[[10, -110]], [0, 0]], 'store north': [[[28, 25], [-28, 25]], [0, 18]], 'store south': [[[28, 25], [-27, 25]], [-20, 0]], 'store east': [[[29, 25], [-30, 25]], [0, 18]], 'store west': [[[24, 25], [-30, 25]], [-5, 18]] };
for (const [name, [starts, to]] of Object.entries(WAYS)) test(`a car drives from the road to the middle of the ${name} without crossing sand`, () => { assert.ok(mouths(name).some((l) => l >= 9), `${mouths(name)}`); for (const q of starts) assert.ok(drives(name, q, to), `from ${q}`); });
test('one drives in to the drive-in by either arm of its way, and with both shut by none', () => { const shut = (right, left) => (x, z) => z > -80 && z < -70 && ((x > 0 && right) || (x < 0 && left)); assert.ok(drives('drive-in', [10, -110], [0, 0], shut(true, false))); assert.ok(drives('drive-in', [10, -110], [0, 0], shut(false, true))); assert.equal(drives('drive-in', [10, -110], [0, 0], shut(true, true)), false); });
test('far from every yard there is none', () => assert.equal(Y.yardAt(N.FLATS)(5000, 5000), -Infinity));
test('the mesh of HALO\'s yard has only whole numbers of the size it should, lies on the land and stays off the road\'s middle', () => {
  const f = flatOf('station east'), r = N.ROADS.find((q) => q.name === 'rim road'), m = Y.yardOf({ yard: Y.YARDS['station east'], place: f, road: r, land: { at: () => f.y, normalAt: () => [0, 1, 0] } }), n = m.position.length / 3;
  assert.ok(m.index.length > 3000 && m.index.every((i) => i < n)); for (const [a, k] of [['position', 3], ['normal', 3], ['road', 4], ['wear', 2], ['lift', 1]]) { assert.equal(m[a].length, n * k, a); assert.ok(m[a].every(Number.isFinite), a); }
  for (let i = 0; i < n; i++) { assert.ok(m.position[3 * i + 1] < 0.1); const [x, z] = P.toWorld(f, m.position[3 * i], m.position[3 * i + 2]); for (const q of r.p) assert.ok(Math.hypot(q[0] - x, q[1] - z) > 1.5, `over the road's middle at ${[x, z]}`); }
  for (let i = 0; i < m.index.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => m.index[i + k] * 3), p = m.position; assert.ok((p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2]) > -1e-6, 'a triangle faces down'); }
});
test('the highway is swept before HALO, untouched far along it, and so is every other road', () => { const s = Y.sweptBy(N.FLATS), f = flatOf('station east'); assert.ok(s('rim road', f.x, f.z) < 0.3); assert.equal(s('rim road', f.x + 300, f.z), 1); assert.equal(s('to the dam', f.x, f.z), 1); });
// trodden earth, where the wheels' ruts lie: m off the nearest rut's middle, for the points of the yard near [x, z]
const rutsNear = (name, x, z, r) => { const f = flatOf(name), m = Y.yardOf({ yard: Y.YARDS[name], place: f, road: N.ROADS.find((q) => q.name === Y.YARDS[name].on), land: { at: () => f.y, normalAt: () => [0, 1, 0] } }), out = []; for (let i = 0; i < m.position.length / 3; i++) if (Math.hypot(m.position[3 * i] - x, m.position[3 * i + 2] - z) < r) out.push(Math.abs(m.road[4 * i])); assert.ok(out.length > 5, `${out.length} points there`); return Math.min(...out); };
test('no rut runs along the highway between the two tracks of station town', () => { for (const x of [-44, -36, -28]) assert.ok(rutsNear('station town', x, 83, 2.5) > 1.5, `a rut at ${x}`); });
test('the tracks of station town run out to the highway', () => { for (const [x, z] of [[-20.5, 83], [-49.5, 83]]) assert.ok(rutsNear('station town', x, z, 3) < 1, `none at ${x}`); });
test('wheels have worn both arms of the way in to the drive-in', () => { for (const [x, z] of [[38, -94], [-28, -88.4]]) assert.ok(rutsNear('drive-in', x, z, 2.5) < 1, `none at ${x}`); });
test('wheels have worn a lane behind each row of the drive-in', () => { for (const [x, z] of [[0, -5.5], [0, -21.6], [0, -24.4], [0, -40.5]]) assert.ok(rutsNear('drive-in', x, z, 2.5) < 1, `none at ${z}`); });
test('the earth of the drive-in has no step in it: from one point to the next its look goes over softly', () => { const f = flatOf('drive-in'), m = Y.yardOf({ yard: Y.YARDS['drive-in'], place: f, road: N.ROADS.find((q) => q.name === 'rim road'), land: { at: () => f.y, normalAt: () => [0, 1, 0] } }); let most = 0; for (let i = 0; i < m.index.length; i++) { const a = m.index[i], b = m.index[i - i % 3 + (i + 1) % 3], jump = Math.abs(Math.abs(m.road[4 * a]) - Math.abs(m.road[4 * b])), far = Math.hypot(m.position[3 * a] - m.position[3 * b], m.position[3 * a + 2] - m.position[3 * b + 2]); most = Math.max(most, jump / Math.max(far, 1)); } assert.ok(most < 4.6, `${most.toFixed(1)} m in one`); });
test('every yard in the table is laid by the place it belongs to', () => { const fs = require('fs'), dir = path.join(__dirname, '../home/world/areas'), all = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n'); for (const name of Object.keys(Y.YARDS)) assert.ok(all.includes(`yard: '${name}'`) || all.includes(`YARDS['${name}']`), `nobody lays the yard of ${name}`); });
test('a yard is a yard to the far end of its mouths, so nothing is stood in one', () => { for (const [name, { out, islands }] of Object.entries(Y.YARDS)) { const f = flatOf(name); if (!f) continue; const at = Y.yardAt(N.FLATS); for (const q of out) assert.ok(at(...P.toWorld(f, ...q)) > -3, `${name}: no yard at its own edge ${q}`); } assert.ok(Y.yardAt(N.FLATS)(...P.toWorld(flatOf('drive-in'), 6, -132)) > 0, 'none in the middle of the drive-in\'s mouth'); });
