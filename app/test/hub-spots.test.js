// app/test/hub-spots.test.js: THE TABLE OF PLACES (home/world/spots.js) against the land and what stands on it: every spot is level, clear, out of the road and has a way out; no place is there twice; the new
// stores have level ground by a road and none is seen from another. What stands is built as in world-solids.test.js, so a wall that is moved on to a spot turns this red.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { open } = require('./spot-check.js'), CARS = 14;
let W, P, N, T, SIZES, places, PADS, faults, tar;
test.before(async () => { ({ W, P, N, T, places, PADS, faults, tar } = await open()); SIZES = await import('../home/world/hub/sizes.js'); });
const dir = (h) => [Math.cos(h * Math.PI / 180), Math.sin(h * Math.PI / 180)], apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const IDS = ['hub', 'circuit', 'drift', 'longhaul', 'lastgas', 'halo', 'visitors', 'workshop', 'store_north', 'store_south', 'store_east', 'store_west'];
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
    // level where the store stands; along its front, from the pumps out, the road's own verge is laid over it (z over 6) and the courts run down to that at a slant
    for (let x = -f.w / 2; x <= f.w / 2; x += 2.5) for (let z = -f.d / 2; z <= f.d / 2; z += 2.5) { const [X, Z] = P.toWorld(f, x, z), h = W.land.at(X, Z); if (z > 6) assert.ok(Math.abs(h - f.y) < 0.35, `${id}: at ${x}, ${z} the land lies ${(h - f.y).toFixed(2)} m off its ground`); else { lo = Math.min(lo, h); hi = Math.max(hi, h); } road = Math.min(road, tar(X, Z).d); }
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
