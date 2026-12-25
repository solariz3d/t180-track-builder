// roadside-bridge.test.js: node --test app/test/roadside-bridge.test.js
// THE BRIDGES (app/home/world/roadside/bridge.js) and the shape of a tunnel (tunnel.js), on a made-up valley first and then at every crossing of the finished land. Each
// rule returns what is wrong, so a fault can be planted and seen named.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../home/world/outside/network.js'), { layLine, strip } = require('../home/world/roadside/lay.js'), { JOINS } = require('../home/world/hub/roads_joins.js');
const B = require('../home/world/roadside/bridge.js'), T = require('../home/world/roadside/tunnel.js');
const mix = (a, b, t) => a + (b - a) * t;

// ---- the made-up valley: a river 12 m wide that a round road crosses twice at a slant, and a road with a hump of its own over the middle of it ----
const valley = (() => {
  const at = (x, z) => 2 + 0.005 * x + 0.1 * Math.sin(x / 23) * Math.cos(z / 31) - 8 * Math.max(0, 1 - Math.abs(x - 60) / 20), ring = Array.from({ length: 241 }, (_, i) => { const a = (i % 240) / 240 * 2 * Math.PI; return [150 * Math.cos(a), 150 * Math.sin(a)]; });
  const over = Array.from({ length: 71 }, (_, i) => [-10 + 2 * i, 0]), hump = over.map(([x]) => 2.45 + 1.05 * (1 + Math.cos(Math.PI * Math.min(1, Math.abs(x - 60) / 44)))), river = { p: [[60, -3, -300], [60, -4, 300]], half: [6, 6] };
  const roads = [{ name: 'ring', kind: 'paved', w: 9, closed: true, p: ring }, { name: 'hump', kind: 'paved', w: 14, p: over, y: hump }];
  const bridges = [...N.crossings(ring, [[60, -300], [60, 300]]).map((c) => ({ road: 'ring', over: 'river', at: c.at, from: c.s - 24, to: c.s + 24, deck: 2.6 })), { road: 'hump', over: 'river', at: [60, 0], from: 26, to: 114, deck: 4.55 }];
  return { name: 'the made-up valley', land: { at, normalAt: () => [0, 1, 0] }, roads, bridges, river };
})();
const real = { name: 'the finished land', land: require('./landfile.js').openedLand(), roads: [...N.ROADS, ...JOINS], bridges: N.BRIDGES.filter((b) => !b.own), river: N.RIVER };
// every road with a bridge, once: its line, its bridges' plans and all they are made of
const open = (w) => w.of || (w.of = w.roads.filter((r) => w.bridges.some((b) => b.road === r.name)).map((road) => { const line = layLine(road, w); return { road, line, plans: line.bridges.map((b) => B.planOf(line, b, w.river)), strips: B.make(line, null, { river: w.river }).strips }; }));
const points = (m) => Array.from({ length: m.position.length / 3 }, (_, i) => ({ x: m.position[3 * i], y: m.position[3 * i + 1], z: m.position[3 * i + 2], s: m.sv[2 * i], v: m.sv[2 * i + 1] }));
const say = (o, m, p, what) => `${o.road.name}, bridge ${m.bridge}, ${m.level} ${m.part} at ${p.s.toFixed(1)} m: ${what}`;
const each = (w, parts, f) => open(w).flatMap((o) => o.strips.filter((m) => parts.includes(m.part)).flatMap((m) => f(o, m)));

// ---- the rules ----
// the lowest point over each spot of a thing that stands on the ground is in the ground
function feet(w, raise = 0) {
  return each(w, ['pier', 'abutment', 'end'], (o, m) => { const low = new Map(); for (const p of points(m)) { const k = `${p.x.toFixed(2)},${p.z.toFixed(2)}`; if (!low.has(k) || low.get(k).y > p.y) low.set(k, p); }
    const all = [...low.values()], least = Math.min(...all.map((p) => p.y)); return all.filter((p) => (m.part !== 'pier' || p.y < least + 0.01) && p.y + (m.part === 'pier' ? raise : 0) > w.land.at(p.x, p.z) - 0.05).map((p) => say(o, m, p, `${(p.y + raise - w.land.at(p.x, p.z)).toFixed(2)} m over the ground`)); });
}
// where an arched bridge comes down, between its arches and in its banks, its walls are in the ground too
const walls = (w) => each(w, ['side'], (o, m) => { const plan = o.plans[m.bridge]; if (!plan.arched) return []; const low = new Map(); for (const p of points(m)) { const k = `${p.s.toFixed(3)}`; if (!low.has(k) || low.get(k).y > p.y) low.set(k, p); } return [...low.values()].filter((p) => !plan.arches.some((a) => Math.abs(a.s - p.s) < B.ARCH.open - 0.01) && p.y > w.land.at(p.x, p.z) - 0.05).map((p) => say(o, m, p, 'its wall ends over the ground')); });
// the deck lies just under the tar from end to end, and its edge is on the parapet's face
const decks = (w, raise = 0) => each(w, ['deck'], (o, m) => points(m).filter((p) => Math.abs(p.y + raise + B.UNDER - o.line.height(p.s, Math.max(-o.line.half, Math.min(o.line.half, p.v)))) > 0.05).map((p) => say(o, m, p, 'off its road')));
const reaches = (w) => open(w).flatMap((o) => ['near', 'far'].flatMap((level) => o.plans.flatMap((q, n) => { const s = o.strips.filter((m) => m.part === 'deck' && m.level === level && m.bridge === n).flatMap(points).map((p) => p.s); return Math.abs(Math.min(...s) - q.from) > 0.005 || Math.abs(Math.max(...s) - q.to) > 0.005 ? [`${o.road.name}, bridge ${n}: the deck stops short`] : []; })));
function seams(w, move = 0) {
  return open(w).flatMap((o) => o.strips.filter((m) => m.part === 'deck').flatMap((m) => { const face = o.strips.filter((q) => q.part === 'parapet' && q.level === m.level && q.bridge === m.bridge).flatMap(points); return points(m).map((p, i) => (i ? p : { ...p, x: p.x + move, z: p.z + move })).filter((p) => !face.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.005)).map((p) => say(o, m, p, 'apart from its parapet')); }));
}
// how far a place is from a road's tar, and where along it
const off = (r, x, z) => { let best = { d: Infinity, s: 0 }, s = 0; for (let i = 1; i < r.p.length; i++) { const [a, b] = r.p[i - 1], [c, d] = r.p[i], l = Math.hypot(c - a, d - b), u = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / l / l)), e = Math.hypot(x - mix(a, c, u), z - mix(b, d, u)) - r.w / 2; if (e < best.d) best = { d: e, s: s + u * l }; s += l; } return best; };
function inLane(w, extra = []) {
  const near = new Map(); return [...each(w, ['parapet', 'post', 'side', 'pier', 'cap', 'arch', 'abutment', 'end'], (o, m) => points(m).map((p) => ({ o, m, p }))), ...extra].filter(({ o, p }) => { const y = o.line.height(Math.min(o.line.length, Math.max(0, p.s)), 0); return p.y > y - 0.02 && p.y < y + 4.5; })
    .flatMap(({ o, m, p }) => w.roads.flatMap((r) => { if (!near.has(r)) near.set(r, [Math.min(...r.p.map((q) => q[0])) - 20, Math.max(...r.p.map((q) => q[0])) + 20, Math.min(...r.p.map((q) => q[1])) - 20, Math.max(...r.p.map((q) => q[1])) + 20]); const b = near.get(r); if (p.x < b[0] || p.x > b[1] || p.z < b[2] || p.z > b[3]) return []; const d = off(r, p.x, p.z).d; return d < 0.2 ? [say(o, m, p, `${d.toFixed(2)} m from the tar of ${r.name}`)] : []; }));
}
const share = (river, x, z) => { let best = Infinity, out = Infinity; for (let i = 1; i < river.p.length; i++) { const [a, , b] = river.p[i - 1], [c, , d] = river.p[i]; for (let k = 0; k <= 40; k++) { const e = Math.hypot(x - mix(a, c, k / 40), z - mix(b, d, k / 40)); if (e < best) { best = e; out = e / mix(river.half[i - 1], river.half[i], k / 40); } } } return out; };
const inWater = (w, extra = []) => { const R = w === real ? { p: w.river.p, half: w.river.half } : { p: Array.from({ length: 61 }, (_, i) => [60, -3, -300 + 10 * i]), half: Array(61).fill(6) }; return open(w).flatMap((o) => o.strips.filter((m) => m.part === 'pier' && m.level === 'near').flatMap((m) => [...points(m), ...extra].filter((p) => share(R, p.x, p.z) < 1 / 3).map((p) => say(o, m, p, 'in the middle of the water')))); };
const count = (o, n, level) => o.strips.filter((m) => m.bridge === n && m.level === level).reduce((s, m) => s + m.index.length / 3, 0);
const MOST = { near: 4500, far: 700 };
const dear = (w, times = 1) => open(w).flatMap((o) => o.plans.flatMap((_, n) => ['near', 'far'].filter((l) => count(o, n, l) * times > MOST[l]).map((l) => `${o.road.name}, bridge ${n}: ${count(o, n, l) * times} triangles ${l}`)));
// every face looks the way its normals say
const inside = (list) => { let bad = 0; for (const m of list) { const P = (i) => [m.position[3 * i], m.position[3 * i + 1], m.position[3 * i + 2]]; for (let t = 0; t < m.index.length; t += 3) { const [i, j, k] = m.index.slice(t, t + 3), a = P(i), u = P(j).map((c, q) => c - a[q]), v = P(k).map((c, q) => c - a[q]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-6) continue; if ((n[0] * m.normal[3 * i] + n[1] * m.normal[3 * i + 1] + n[2] * m.normal[3 * i + 2]) / l < 0.2) bad++; } } return bad; };

const none = (bad, what) => assert.deepEqual(bad.slice(0, 6), [], `${bad.length} ${what}`);
for (const w of [valley, real]) {
  test(`every bridge of the map has its shape, near and far, on ${w.name}`, () => { assert.equal(open(w).reduce((n, o) => n + o.plans.length, 0), w.bridges.length); assert.ok(open(w).some((o) => o.plans.some((p) => p.arched)) && open(w).some((o) => o.plans.some((p) => !p.arched))); });
  test(`piers and abutments stand in the ground, and a pier raised off it is found, on ${w.name}`, () => { none(feet(w), 'feet'); none(walls(w), 'walls'); assert.ok(feet(w, 6).length > 0); });
  test(`the deck and its parapet meet, and 1 cm between them is found, on ${w.name}`, () => { none(seams(w), 'seams'); assert.ok(seams(w, 0.01).length > 0); });
  test(`a bridge meets its road from end to end, and a deck 10 cm up is found, on ${w.name}`, () => { none(decks(w), 'places'); none(reaches(w), 'ends'); assert.ok(decks(w, 0.1).length > 20); });
  test(`both ends of a bridge are in the bank, not on it, on ${w.name}`, () => { none(open(w).flatMap((o) => o.plans.flatMap((q, n) => [q.from, q.to].filter((s) => w.land.at(...[0, 2].map((k) => o.line.point(s, 0, 0)[k])) < o.line.height(s, 0) - B.SLAB.deep + 0.3).map((s) => `${o.road.name}, bridge ${n}: open at ${s.toFixed(0)}`))), 'ends'); });
  test(`nothing of a bridge stands on any road's tar, and a post in the lane is found, on ${w.name}`, () => {
    none(inLane(w), 'things'); const o = open(w)[0], m = o.strips.find((q) => q.part === 'post'), q = o.plans[0], [x, y, z] = o.line.point(q.from + 5, 1, -0.3, 1); assert.equal(inLane(w, [{ o, m, p: { x, y, z, s: q.from + 5, v: 0 } }]).length, 1);
  });
  test(`no pier stands in the middle third of the water, and one moved there is found, on ${w.name}`, () => { none(inWater(w), 'piers'); const [x, z] = w.bridges[0].at; assert.ok(inWater(w, [{ x, y: 0, z, s: 0, v: 0 }]).length > 0); });
  test(`a bridge costs no more than it may, and one drawn twice is found, on ${w.name}`, () => { none(dear(w), 'bridges'); assert.ok(dear(w, 2).length > 0); });
  test(`every face looks outward, and one turned round is found, on ${w.name}`, () => { const all = open(w).flatMap((o) => o.strips); assert.equal(inside(all), 0); const m = all.find((q) => q.part === 'pier'), t = [m.index[0], m.index[2], m.index[1]]; assert.equal(inside([{ ...m, index: [...t, ...m.index.slice(3)] }]), 1); });
}

test('no slab is longer than its span but over the middle of the water', () => {
  for (const o of open(real)) for (const q of o.plans) { if (q.arched) continue; const at = [q.seats[0], ...q.piers.map((p) => p.s), q.seats[1]]; for (let i = 1; i < at.length; i++) { if (at[i] - at[i - 1] <= (q.piers.length ? B.SLAB.span : B.SLAB.alone) + 0.01) continue; let least = 1; for (let s = at[i - 1]; s < at[i]; s += 1) least = Math.min(least, share(real.river, ...[0, 2].map((k) => o.line.point(s, 0, 0)[k]))); assert.ok(least < 1 / 3, `${o.road.name}: ${(at[i] - at[i - 1]).toFixed(1)} m`); } }
});
test('a slab is as deep as its longest span asks', () => { for (const o of open(real)) for (const q of o.plans) { if (q.arched) continue; const at = [q.seats[0], ...q.piers.map((p) => p.s), q.seats[1]], long = Math.max(...at.slice(1).map((s, i) => s - at[i])), low = Math.max(...o.strips.filter((m) => m.part === 'side' && m.level === 'near').flatMap(points).filter((p) => p.s >= q.from && p.s <= q.to).map((p) => o.line.height(p.s, 0) - p.y)); assert.ok(low >= long / 22 - 0.01 && low < 2, `${o.road.name}: ${low.toFixed(2)} m deep for ${long.toFixed(1)}`); } });
test('a bridge with no water under it, or on land that never falls away, is refused', () => {
  const o = open(valley)[0], b = o.line.bridges[0]; assert.throws(() => B.planOf(o.line, { ...b, water: null }, valley.river), /no water/); const dry = { ...o.line, ground: () => 2.5 }; assert.throws(() => B.planOf(dry, b, valley.river), /never falls away/);
});
test('a tunnel is a lining with room for a truck and a mouth at each end, and a road without one gets nothing', () => {
  const line = layLine({ name: 'a', kind: 'paved', w: 8, p: Array.from({ length: 31 }, (_, i) => [10 * i, 0]) }, { land: valley.land, bridges: [], roads: [], river: null }), { strips } = T.make(line, null, { tunnel: [100, 180] });
  assert.deepEqual(T.make(line, null, {}), { strips: [], copies: [] }); assert.throws(() => T.make(line, null, { tunnel: [100, 101] }), /from 100 to 101/); assert.deepEqual([...new Set(strips.map((m) => m.level + ' ' + m.part))].sort(), ['far lining', 'far mouth', 'near lining', 'near mouth']); assert.equal(inside(strips), 0);
  for (const m of strips) for (const p of points(m)) if (Math.abs(p.v) < line.half + 0.5) assert.ok(p.y - line.height(p.s, Math.max(-line.half, Math.min(line.half, p.v))) >= T.TUNNEL.clear - 0.01 || Math.abs(p.v) > line.half, `${m.part}: ${p.v.toFixed(2)} across`);
  const l = strips.filter((m) => m.part === 'lining').flatMap(points).map((p) => p.s); assert.equal(Math.min(...l), 100); assert.equal(Math.max(...l), 180);
});
