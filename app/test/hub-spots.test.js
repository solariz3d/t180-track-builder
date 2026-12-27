// app/test/hub-spots.test.js: THE TABLE OF PLACES (home/world/spots.js) against the land and what stands on it: every spot is level, clear, out of the road and has a way out; no place is there twice; the new
// stores have level ground by a road and none is seen from another. What stands is built as in world-solids.test.js, so a wall that is moved on to a spot turns this red.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { openSolids } = require('./world-solids.test.js');
const CARS = 14, HALF = [1.1, 2.7], C = 0.25, REACH = 125, LOW = 0.35, HIGH = 1.6;   // half a car, across and along; the squares; how far round a spot is looked at; m over the ground at which a thing is in the way
const FROM = { circuit: ['circuit_pits'], drift: ['drift_paddock'], longhaul: ['gaswest'], lastgas: ['gastown'], halo: ['gaseast'], visitors: ['visitors'], workshop: ['hidden'], store_north: ['store_north'], store_south: ['store_south'], store_east: ['store_east'], store_west: ['store_west'] };   // the places that build what stands there
let W, P, N, T, SIZES, LAYOUT, places, PADS;
test.before(async () => {
  W = await openSolids(); P = await import('../home/world/areas/plan.js'); N = await import('../home/world/outside/network.js'); T = await import('../home/world/spots.js'); SIZES = await import('../home/world/hub/sizes.js'); LAYOUT = await import('../home/world/areas/circuit_pits/layout.js');
  const S = await import('../home/world/areas/stops/index.js'), { MODULES } = await import('../home/world/areas/index.js'); for (const k of S.ORDER) { P.BESIDE[k] = { name: k, ...S.STOPS[k] }; MODULES[k] = S.MODULES[k]; }   // the stops come in as a second list
  places = T.placesOf(CARS); PADS = T.PADS;
});
const dir = (h) => [Math.cos(h * Math.PI / 180), Math.sin(h * Math.PI / 180)], apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// metres from a place to the nearest tar of a road, less than 0 on it
function tar(x, z, skip = () => false) { let d = Infinity, road = null; for (const r of N.ROADS) { if (skip(r.name)) continue; for (let i = 1; i < r.p.length; i++) { const [a, b] = [r.p[i - 1], r.p[i]], l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = Math.min(1, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l)), q = Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - z) - r.w / 2; if (q < d) { d = q; road = r.name; } } } return { d, road }; }

// what stands round a spot, in squares: `floor` the height one stands on in each, `wall` whether a car would run into something there
const near = new Map();
async function round(p) {
  if (near.has(p.id)) return near.get(p.id); const pad = !!PADS[p.id], roof = p.id === 'hub', pieces = roof ? await W.hub(CARS) : [...(await W.wild()), ...(await Promise.all((FROM[p.id] || W.beside([[p.x, p.y, p.z]])).map((n) => W.area(n)))).flat()];
  const n = Math.ceil(2 * REACH / C), x0 = p.x - REACH, z0 = p.z - REACH, floor = new Float32Array(n * n).fill(-1e6), wall = new Uint8Array(n * n), [A, B, D] = [0, 1, 2].map(() => new W.THREE.Vector3()), U = new W.THREE.Vector3(), V = new W.THREE.Vector3(), own = new Map(), tris = [];
  const land = (x, z) => (roof ? -1e6 : W.land.at(x, z)), ground = (i, j) => { const k = j * n + i; let y = own.get(k); if (y === undefined) own.set(k, y = land(x0 + (i + 0.5) * C, z0 + (j + 0.5) * C)); return y; };
  // a floor or a wall can be one triangle a kilometre long: it is halved until each part is small, and the parts out of sight are dropped
  const long = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), cut = (up, a, b, d) => { for (const [k, o] of [[0, x0], [2, z0]]) if (Math.min(a[k], b[k], d[k]) > o + 2 * REACH || Math.max(a[k], b[k], d[k]) < o) return; const [l, e, f, g] = [[long(a, b), a, b, d], [long(b, d), b, d, a], [long(d, a), d, a, b]].sort((p, q) => q[0] - p[0])[0]; if (l < 30) { tris.push(up, ...a, ...b, ...d); return; } const m = e.map((v, k) => (v + f[k]) / 2); cut(up, e, m, g); cut(up, m, f, g); };
  for (const q of pieces) { if (Math.abs(q.x - p.x) - q.r > REACH || Math.abs(q.z - p.z) - q.r > REACH) continue; if (pad && /^the desert/.test(q.what)) continue;   // (a store's own ground is cleared when it is built)
    const a = q.g.attributes.position, ix = q.g.index, m = ix ? ix.count : a.count; for (let t = 0; t + 2 < m; t += 3) { [A, B, D].forEach((v, k) => v.fromBufferAttribute(a, ix ? ix.getX(t + k) : t + k).applyMatrix4(q.m)); if (Math.min(A.y, B.y, D.y) > p.y + 4 || Math.max(A.y, B.y, D.y) < p.y - 4) continue;
      const up = Math.abs(U.subVectors(B, A).cross(V.subVectors(D, A)).normalize().y) > 0.95; cut(up, [A.x, A.y, A.z], [B.x, B.y, B.z], [D.x, D.y, D.z]); } }
  const each = (k, f) => { const [, ax, ay, az, bx, by, bz, dx, dy, dz] = tris.slice(k, k + 10), s = Math.max(1, Math.ceil(Math.max(Math.hypot(bx - ax, bz - az), Math.hypot(dx - ax, dz - az), Math.hypot(dx - bx, dz - bz), Math.max(ay, by, dy) - Math.min(ay, by, dy)) / (0.8 * C))); for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) { const u = i / s, v = j / s, w = 1 - u - v, X = Math.floor((ax * w + bx * u + dx * v - x0) / C), Z = Math.floor((az * w + bz * u + dz * v - z0) / C); if (X >= 0 && Z >= 0 && X < n && Z < n) f(X, Z, ay * w + by * u + dy * v); } };
  // first the floors, no more than a kerb over the ground or the spot's own level; then what stands over them
  for (let k = 0; k < tris.length; k += 10) if (tris[k]) each(k, (i, j, y) => { if (y < (roof ? p.y : Math.max(ground(i, j), Math.min(p.y, ground(i, j) + 2.5))) + LOW && y > floor[j * n + i]) floor[j * n + i] = y; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const g = ground(i, j); if (g > floor[j * n + i]) floor[j * n + i] = g; if (floor[j * n + i] < -1e5) wall[j * n + i] = 1; }   // no floor at all: the roof's edge and its opening
  for (let k = 0; k < tris.length; k += 10) each(k, (i, j, y) => { const o = y - floor[j * n + i]; if (o > LOW && o < HIGH) wall[j * n + i] = 1; });
  // how far each square is from the nearest thing, by two sweeps
  const far = Float32Array.from(wall, (v) => (v ? 0 : 1e6)), g = (i, j) => (i < 0 || j < 0 || i >= n || j >= n ? 1e6 : far[j * n + i]); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) far[j * n + i] = Math.min(far[j * n + i], g(i - 1, j) + 1, g(i, j - 1) + 1, g(i - 1, j - 1) + 1.414, g(i + 1, j - 1) + 1.414); for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) far[j * n + i] = Math.min(far[j * n + i], g(i + 1, j) + 1, g(i, j + 1) + 1, g(i + 1, j + 1) + 1.414, g(i - 1, j + 1) + 1.414);
  const at = (x, z) => { const i = Math.floor((x - x0) / C), j = Math.floor((z - z0) / C); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; }, r = { n, x0, z0, at, floorAt: (x, z) => floor[at(x, z)], clearAt: (x, z) => far[at(x, z)] * C }; near.set(p.id, r); return r;
}
// a point the way out must come to: a road's tar, and in the two that have none by them the lane off the roof and the pit lane's exit
function goals(p) { if (p.id === 'hub') { const l = SIZES.hubSizes(CARS).spiral.landing; return [l.point(Math.PI * 0.75, 0)]; } if (p.id === 'circuit') return [P.toWorld(P.BESIDE.circuit_pits, LAYOUT.LANE.exit, 20)];
  return N.ROADS.flatMap((r) => r.p.flatMap((b, i) => { if (!i) return [b]; const a = r.p[i - 1], k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2); return Array.from({ length: k }, (_, j) => [a[0] + (b[0] - a[0]) * (j + 1) / k, a[1] + (b[1] - a[1]) * (j + 1) / k]); })).filter((q) => Math.hypot(q[0] - p.x, q[1] - p.z) < REACH - 3); }
// everything that is wrong with a spot, in words
async function faults(p) {
  const R = await round(p), out = [], [c, s] = dir(p.heading), pt = (along, across) => [p.x + c * along - s * across, p.z + s * along + c * across], under = []; let least = Infinity;
  for (let a = -HALF[1]; a <= HALF[1] + 1e-9; a += HALF[1] / 6) for (let b = -HALF[0]; b <= HALF[0] + 1e-9; b += HALF[0] / 3) { const q = pt(a, b); under.push(R.floorAt(...q)); least = Math.min(least, R.clearAt(...q)); }
  const lo = Math.min(...under), hi = Math.max(...under); if (hi - lo > 0.2) out.push(`not level: ${(hi - lo).toFixed(2)} m under one car`); if (Math.abs((hi + lo) / 2 - p.y) > 0.2) out.push(`not on the floor: y ${p.y.toFixed(2)}, the floor lies at ${((hi + lo) / 2).toFixed(2)}`);
  if (least < 0.5) out.push(`not clear: something stands ${least.toFixed(2)} m from the car`);
  const road = tar(p.x, p.z); if (p.id !== 'hub' && road.d < HALF[1] + 0.5) out.push(`in the road: ${road.road} is ${road.d.toFixed(1)} m off`);
  for (let a = HALF[1]; a <= 12; a += 0.5) if (R.clearAt(...pt(a, 0)) < HALF[0] + 0.1) { out.push(`its nose looks at something ${a.toFixed(1)} m ahead`); break; }
  // the way out: over ground that does not rise by more than a kerb from square to square, with half a car's width and a hand's breadth to spare on both sides
  const seen = new Uint8Array(R.n * R.n), aim = new Set(goals(p).map((q) => R.at(...q))), q = [R.at(p.x, p.z)]; seen[q[0]] = 1; let got = false; for (let h = 0; h < q.length && !got; h++) { const i = q[h] % R.n, j = (q[h] - i) / R.n, x = R.x0 + (i + 0.5) * C, z = R.z0 + (j + 0.5) * C; if (aim.has(q[h])) { got = true; break; } for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = R.at(x + u * C, z + v * C); if (k < 0 || seen[k] || R.clearAt(x + u * C, z + v * C) < HALF[0] + 0.15 || Math.abs(R.floorAt(x + u * C, z + v * C) - R.floorAt(x, z)) > 0.3) continue; seen[k] = 1; q.push(k); } }
  if (!got) out.push('no way out to a road'); return out;
}

const IDS = ['hub', ...Object.keys(FROM), 'store_north', 'store_south', 'store_east', 'store_west'];
for (const id of IDS) test(`${id}: its spot is level, on its floor, clear, out of the road, and has a way out before its nose`, async () => { assert.deepEqual(await faults(places.find((p) => p.id === id)), []); });
test('the check sees a car in a wall, on a road, on a slope, over the floor, facing a wall and shut in', async () => {
  const by = (id) => places.find((p) => p.id === id), moved = (id, x, z, more = {}) => { const p = by(id), of = id === 'circuit' ? P.BESIDE.circuit_pits : { ...P.BESIDE.gaswest }, [X, Z] = P.toWorld(of, x, z); return { ...p, x: X, z: Z, ...more }; }, says = async (p, re) => { const f = await faults(p); assert.ok(f.some((t) => re.test(t)), `${re} among: ${f.join('; ') || 'nothing'}`); };
  await says(moved('circuit', 10, 11), /not clear/); await says(moved('longhaul', 0, 57.7), /in the road/); await says({ ...by('halo'), y: by('halo').y + 1 }, /not on the floor/); await says(moved('circuit', 10, 20, { heading: P.BESIDE.circuit_pits.heading }), /nose looks/); await says(moved('circuit', 10, 40), /no way out|not clear/);
  let slope = null; for (let a = 0; a < 360 && !slope; a += 5) for (let r = 60; r < 110; r += 5) { const p = by('workshop'), x = p.x + r * Math.cos(a), z = p.z + r * Math.sin(a), [c, s] = dir(p.heading); if (Math.abs(W.land.at(x + 2.7 * c, z + 2.7 * s) - W.land.at(x - 2.7 * c, z - 2.7 * s)) > 1) { slope = { ...p, x, z, y: W.land.at(x, z) }; break; } } await says(slope, /not level/);
});
test('no place is in the table twice, and one is the main one, open from the start and first', () => {
  assert.deepEqual(places.map((p) => p.id).sort(), [...IDS].sort(), 'a place that no test above looks at');
  assert.equal(new Set(places.map((p) => p.id)).size, places.length); assert.equal(new Set(places.map((p) => p.name)).size, places.length); assert.deepEqual(places.filter((p) => p.main), [places[0]]); assert.equal(places[0].id, T.MAIN); assert.ok(places[0].open);
  for (const p of places) { assert.ok(['start', 'station', 'garage'].includes(p.kind), p.id); assert.equal(p.open, p.kind === 'start', `${p.id}: only a start is open from the beginning`); assert.equal(!!p.fuel, p.kind !== 'start', `${p.id}: fuel at every station and in the garage`); }
  for (const p of places) for (const q of places) if (p.id < q.id) { assert.ok(apart(p, q) > 300, `${p.id} and ${q.id} are one place`); assert.ok(apart(p.ring, q.ring) > p.ring.r + q.ring.r, `one can be in the rings of ${p.id} and ${q.id} at once`); }
});
test('a spot lies in its own ring, and no ring touches a road that only goes by', () => {
  const OWN = { hub: () => true, drift: (n) => n === 'drift track, way in', workshop: (n) => n === 'canyon, west arm' };
  for (const p of places) { assert.ok(apart(p, p.ring) < p.ring.r, `${p.id}: its car stands outside its ring`); const t = tar(p.ring.x, p.ring.z, OWN[p.id]); assert.ok(t.d > p.ring.r, `${p.id}: ${t.road} runs through its ring (${t.d.toFixed(1)} of ${p.ring.r} m)`); }
});
test('each new store has level ground cut for it beside its road, clear of every other road, place and water', () => {
  assert.ok(Object.keys(PADS).length >= 3 && Object.keys(PADS).length <= 4); const river = N.RIVER.p.map((q) => [q[0], q[2]]);
  for (const [id, f] of Object.entries(PADS)) { let lo = Infinity, hi = -Infinity, road = Infinity; const R = Math.hypot(f.w, f.d) / 2;
    // level where the store stands; along its front the road's own verge comes down to it (z over 12)
    for (let x = -f.w / 2; x <= f.w / 2; x += 2.5) for (let z = -f.d / 2; z <= f.d / 2; z += 2.5) { const [X, Z] = P.toWorld(f, x, z), h = W.land.at(X, Z); if (z > 12) assert.ok(Math.abs(h - f.y) < 0.35, `${id}: at ${x}, ${z} the land lies ${(h - f.y).toFixed(2)} m off its ground`); else { lo = Math.min(lo, h); hi = Math.max(hi, h); } road = Math.min(road, tar(X, Z).d); }
    assert.ok(hi - f.y < 0.06 && f.y - lo < 0.06, `${id}: its ground at ${f.y}, the land there from ${lo.toFixed(2)} to ${hi.toFixed(2)}`); assert.ok(road > 2, `${id}: ${road.toFixed(1)} m from a road's tar`);
    const row = N.ROADS.map((r) => r.p.map((q, i) => [Math.hypot(q[0] - f.x, q[1] - f.z), r.y ? r.y[i] : W.land.at(...q)])).flat().sort((a, b) => a[0] - b[0])[0]; assert.ok(Math.abs(row[1] - f.y) < 0.6, `${id}: its floor at ${f.y}, the road at ${row[1].toFixed(2)}`);
    for (const p of [...Object.values(P.AREAS), ...Object.values(P.BESIDE), ...N.FLATS.map((q) => ({ ...q, footprint: { w: q.w, d: q.d } }))]) if (p.name !== id && p.name !== id.replace('_', ' ') && p.footprint && (p.footprint.r || 0) < 3000) assert.ok(P.outside(p.footprint, ...P.toLocal(p, f.x, f.z)) > R, `${id} stands in ${p.name}`);
    assert.ok(river.every((q) => Math.hypot(q[0] - f.x, q[1] - f.z) > R + 30), `${id} stands in the river`); }
});
test('no store is seen from another: rock stands between them', () => {
  const l = Object.entries(PADS); for (const [i, a] of l) for (const [j, b] of l) if (i < j) { const D = apart(a, b), ya = a.y + 10, yb = b.y + 10; let over = -Infinity; for (let d = 20; d < D - 20; d += 5) over = Math.max(over, W.land.at(a.x + (b.x - a.x) * d / D, a.z + (b.z - a.z) * d / D) - ya - (yb - ya) * d / D); assert.ok(over > 0, `${i} is seen from ${j}`); }
});
test('the list for a server has every place once, by its own name and numbers', () => {
  const text = T.toTeleports(places), rows = text.split('\r\n'); assert.equal(rows[0], '[TELEPORT_DESTINATIONS]');
  places.forEach((p, i) => { assert.ok(rows.includes(`POINT_${i} = ${p.name}`)); const at = rows.find((r) => r.startsWith(`POINT_${i}_POS = `)).split(' = ')[1].split(', ').map(Number); assert.ok(Math.hypot(at[0] - p.x, at[1] - p.y, at[2] - p.z) < 0.02, p.id); });
  assert.equal(rows.filter((r) => /^POINT_\d+ = /.test(r)).length, places.length); assert.throws(() => T.toTeleports([]), /no places/);
});
test('the hub\'s spot goes with its roof, whatever number of cars it is built for, and no number is refused in words', () => {
  for (const n of [1, 6, 14, 30]) { const p = T.placesOf(n)[0], S = SIZES.hubSizes(n), r = Math.hypot(p.x, p.z); assert.ok(r > S.openR && r < S.edgeR, `${n} cars`); assert.equal(p.y, S.deckY); } assert.throws(() => T.placesOf(), /how many cars/); assert.throws(() => T.placesOf(0), /how many cars/);
});
