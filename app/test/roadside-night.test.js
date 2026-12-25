// roadside-night.test.js: node --test app/test/roadside-night.test.js
// THE LAMPS, THEIR LIGHT AND THE SIGNS (app/home/world/roadside/lamps.js, glow.js, signs.js), on a made-up slope first and then on the finished land. Each rule returns
// what is wrong, so a fault can be planted and seen named.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../home/world/outside/network.js'), { layLine } = require('../home/world/roadside/lay.js'), { JOINS } = require('../home/world/hub/roads_joins.js');
const { places, dressOf, pool, headAt, OUT, LAMP } = require('../home/world/roadside/place.js'), Lamps = require('../home/world/roadside/lamps.js'), Glow = require('../home/world/roadside/glow.js'), Signs = require('../home/world/roadside/signs.js');
const mix = (a, b, t) => a + (b - a) * t;

// ---- the made-up slope: a hillside, a road that climbs it round two hairpins, a ring road at its foot and a dirt track that joins the ring ----
const slope = (() => {
  const up = [], R = 16.5; for (let x = 0; x <= 240; x += 4) up.push([x, 0]); for (let i = 1; i <= 13; i++) { const a = Math.PI * i / 13; up.push([240 + R * Math.sin(a), R - R * Math.cos(a)]); } for (let x = 236; x >= 40; x -= 4) up.push([x, 2 * R]); for (let i = 1; i <= 13; i++) { const a = Math.PI * i / 13; up.push([40 - R * Math.sin(a), 3 * R - R * Math.cos(a)]); } for (let x = 44; x <= 240; x += 4) up.push([x, 4 * R]);
  const at = (x, z) => 5 + 0.09 * z + 0.02 * x + 0.12 * Math.sin(x / 19) * Math.cos(z / 27), ring = Array.from({ length: 241 }, (_, i) => { const a = (i % 240) / 240 * 2 * Math.PI; return [-150 + 150 * Math.cos(a), 150 * Math.sin(a)]; });
  const tiles = [-320, 0].flatMap((x0) => [-352, -32].map((z0) => ({ x0, z0, step: 2.5, h: Float32Array.from({ length: 129 * 129 }, (_, k) => at(x0 + 2.5 * (k % 129), z0 + 2.5 * Math.floor(k / 129))) })));
  return { name: 'the made-up slope', land: { at, tiles, normalAt: () => [0, 1, 0] }, bridges: [], river: null, roads: [{ name: 'the mountain road', kind: 'paved', w: 8.6, p: up }, { name: 'rim road', kind: 'paved', w: 9, closed: true, p: ring }, { name: 'gate track', kind: 'dirt', w: 5, p: Array.from({ length: 40 }, (_, i) => [-150, -150 - 5 * i]) }] };
})();
const real = { name: 'the finished land', land: require('./landfile.js').openedLand(), roads: [...N.ROADS, ...JOINS], bridges: N.BRIDGES, river: N.RIVER };
const open = (w) => w.of || (w.of = w.roads.map((road) => { const line = layLine(road, w), spots = places(line); return { road, line, spots, lamps: Lamps.make(line, spots), glow: Glow.make(line, spots, w), signs: Signs.make(line, spots) }; }));
const SHAPES = Lamps.shapes().lamp, points = (m) => Array.from({ length: m.position.length / 3 }, (_, i) => [m.position[3 * i], m.position[3 * i + 1], m.position[3 * i + 2]]);
// a lamp's points where it stands: turned, stretched and put down, as whoever draws it does
const stood = (c, m) => points(m).map(([x, y, z]) => [c.x + x * Math.cos(c.yaw) + z * Math.sin(c.yaw), c.y + y * c.tall, c.z - x * Math.sin(c.yaw) + z * Math.cos(c.yaw)]);
const say = (o, s, what) => `${o.road.name}, ${s.toFixed(1)} m along: ${what}`;

// ---- the rules ----
// what stands on the ground: the lamp's own foot is on it, and every post goes into it
const lampFeet = (w, raise = 0) => open(w).flatMap((o) => o.lamps.copies.filter((c) => Math.abs(c.y + raise - w.land.at(c.x, c.z)) > 0.05 || Math.min(...stood({ ...c, y: c.y + raise }, SHAPES.near.steel).map((p) => p[1])) > w.land.at(c.x, c.z) - 0.3).map((c) => say(o, c.s, 'a lamp off the ground')));
const postFeet = (w, raise = 0) => open(w).flatMap((o) => o.signs.strips.filter((m) => m.level === 'near' && !m.rail).flatMap((m) => { const all = points(m), low = Math.min(...all.map((p) => p[1])), feet = all.filter((p) => p[1] < low + 0.6 && p[1] < o.line.height(m.sv[0], 0) + 0.5); return feet.length < 4 || feet.some(([x, y, z]) => y + raise > w.land.at(x, z) - 0.05) ? [say(o, m.sv[0], `a ${m.part} off the ground`)] : []; }));
// every head hangs as high over the road's edge as the sum for its light says
const heads = (w) => open(w).flatMap((o) => o.lamps.copies.filter((c) => Math.abs(c.head[1] - o.line.point(c.s, c.side, 0)[1] - LAMP.height) > 0.02 || Math.hypot(c.head[0] - o.line.point(c.s, 0, headAt(o.line.half, c.side), 0, 'level')[0], c.head[2] - o.line.point(c.s, 0, headAt(o.line.half, c.side), 0, 'level')[2]) > 0.1).map((c) => say(o, c.s, 'its head is not where its light comes from')));
const boxes = new Map(), boxOf = (r) => { if (!boxes.has(r)) { const X = r.p.map((q) => q[0]), Z = r.p.map((q) => q[1]); boxes.set(r, [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)]); } return boxes.get(r); };
const offTar = (roads, x, z) => { let best = Infinity; for (const r of roads.filter((q) => { const b = boxOf(q); return x > b[0] - 20 && x < b[1] + 20 && z > b[2] - 20 && z < b[3] + 20; })) for (let i = 1; i < r.p.length; i++) { const [a, b] = r.p[i - 1], [c, d] = r.p[i]; if (Math.min(a, c) - x > 20 || x - Math.max(a, c) > 20 || Math.min(b, d) - z > 20 || z - Math.max(b, d) > 20) continue; const k = ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1), u = Math.min(1, Math.max(0, k)); if (!r.closed && ((i === 1 && k < 0) || (i === r.p.length - 1 && k > 1))) continue; best = Math.min(best, Math.hypot(x - mix(a, c, u), z - mix(b, d, u)) - r.w / 2); } return best; };
// 10 cm: a thing is set 30 cm clear of the tar as it is drawn, round in a bend, and this measures from the straight between two points of the line, up to 17 cm inside it
function inLane(w, extra = []) {
  const all = open(w).flatMap((o) => [...o.lamps.copies.flatMap((c) => stood(c, SHAPES.near.steel).filter((p) => p[1] < c.head[1] - LAMP.height + 4.5).map((p) => ({ o, s: c.s, p }))), ...o.signs.strips.flatMap((m) => points(m).map((p) => ({ o, s: m.sv[0], p })))]);
  return [...all, ...extra].filter(({ p }) => offTar(w.roads, p[0], p[2]) < 0.1).map(({ o, s }) => say(o, s, 'in the lane'));
}
// ---- the light, worked out by the very lines the shader is made of, on plain numbers ----
class Num { constructor(v) { this.v = v; } }
for (const [k, f] of Object.entries({ mul: (a, b) => a * b, add: (a, b) => a + b, sub: (a, b) => a - b, div: (a, b) => a / b, pow: (a, b) => a ** b, sign: Math.sign, abs: Math.abs, clamp: (a, l, h) => Math.min(h, Math.max(l, a)), max: Math.max, negate: (a) => -a })) Num.prototype[k] = function (...q) { return new Num(f(this.v, ...q.map((x) => (x instanceof Num ? x.v : x)))); };
const num = (v) => new Num(v), light = (ds, v, half, tone) => Glow.lampLight(num(ds), num(v), num(half), num(tone)).v;
// by the lamps themselves: how far the nearest is along the road and across to its head, times its power
const byLamps = (o, s, v) => { let best = null; for (const c of o.lamps.copies) { let d = Math.abs(c.s - s); if (o.line.closed) d = Math.min(d, o.line.length - d); if (!best || d < best.d) best = { d, c }; } return pool(best.d, v - headAt(o.line.half, best.c.side)) * best.c.power; };
// 50 places on each paved road: what its rows carry to the shader against the lamps. Halfway between two lamps the rows cut the longest distance short, by up to a row
function sums(w, move = 0) {
  const bad = []; for (const o of open(w)) { if (o.road.kind !== 'paved' || o.lamps.copies.length < 2) continue; const lamps = o.lamps.copies.map((c) => ({ ...c, s: c.s + move })), S = o.line.stations, T = Glow.toned(o.line, lamps, dressOf(o.line, { lamps }));
    for (let n = 0; n < 50; n++) { const s = o.line.length * (n + 0.37) / 50, v = (((n * 7) % 11) / 5 - 1) * o.line.half; let i = 0; while (i < S.length - 2 && S[i + 1].s <= s) i++; const u = (s - S[i].s) / (S[i + 1].s - S[i].s), got = light(mix(T[4 * i + 1], T[4 * i + 5], u), v, o.line.half, mix(T[4 * i + 3], T[4 * i + 7], u)), want = byLamps(o, s, v), ds = Math.min(...o.lamps.copies.map((c) => Math.abs(c.s - s))); if (!(Math.abs(got - want) <= (ds < 12 ? 0.01 : 0.03))) bad.push(say(o, s, `light ${got.toFixed(3)}, ${want.toFixed(3)} by the lamps`)); } }
  return bad;
}
// the sheet on the ground lies in the land's own triangles, corners and middles, and each face is lit by one lamp of its road
function spills(w, move = 0) {
  const bad = []; for (const o of open(w)) for (const m of o.glow.strips) { const P = points(m), at = (x, z) => w.land.at(x + move, z), heads = o.lamps.copies.map((c) => c.head);
    for (let t = 0; t < m.index.length; t += 3) { const q = [...m.index.slice(t, t + 3)], [a, b, c] = q.map((i) => P[i]); for (const [i, j, k] of [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]]) { const n = i + j + k, p = [0, 1, 2].map((e) => (a[e] * i + b[e] * j + c[e] * k) / n); if (Math.abs(at(p[0], p[2]) - p[1]) > (w === real ? 0.02 : 0.03)) { bad.push(say(o, 0, `the light is ${(p[1] - at(p[0], p[2])).toFixed(2)} m off the ground at ${p[0].toFixed(0)}, ${p[2].toFixed(0)}`)); break; } }
      const h = [...m.head.slice(4 * q[0], 4 * q[0] + 3)]; if (!heads.some((e) => Math.hypot(e[0] - h[0], e[1] - h[1], e[2] - h[2]) < 0.01)) bad.push(say(o, 0, 'lit by no lamp of its road')); if (q.some((i) => m.head[4 * i] !== h[0])) bad.push(say(o, 0, 'a face lit by two lamps')); } }
  return bad;
}
// ---- what it costs ----
const tris = (m) => m.index.length / 3, MOST = { lamp: { near: 140, far: 12 }, sign: { near: 40, far: 6 }, board: { near: 40, far: 4 }, marker: { near: 28, far: 0 } };
const dear = (w, times = 1) => [...['near', 'far'].filter((l) => Object.values(SHAPES[l]).reduce((n, m) => n + tris(m), 0) * times > MOST.lamp[l]).map((l) => `a lamp, ${l}`), ...open(w).flatMap((o) => o.signs.strips.filter((m) => tris(m) * times > MOST[m.part][m.level]).map((m) => say(o, m.sv[0], `${tris(m) * times} triangles for a ${m.part}, ${m.level}`)))];
const inside = (list) => { let bad = 0; for (const m of list) { const P = points(m); for (let t = 0; t < m.index.length; t += 3) { const [i, j, k] = m.index.slice(t, t + 3), a = P[i], u = P[j].map((c, q) => c - a[q]), v = P[k].map((c, q) => c - a[q]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-9) { bad++; continue; } if ((n[0] * m.normal[3 * i] + n[1] * m.normal[3 * i + 1] + n[2] * m.normal[3 * i + 2]) / l < 0.2) bad++; } } return bad; };

// the sheet of light lies on rock with sharp folds, where a point's own direction is the mean of faces far apart: there every face has to look up, and no more
const under = (list) => list.reduce((bad, m) => { const p = m.position; for (let t = 0; t < m.index.length; t += 3) { const [i, j, k] = m.index.slice(t, t + 3).map((q) => 3 * q); if (!((p[j + 2] - p[i + 2]) * (p[k] - p[i]) - (p[j] - p[i]) * (p[k + 2] - p[i + 2]) > 0)) bad++; } return bad; }, 0);

const none = (bad, what) => assert.deepEqual(bad.slice(0, 6), [], `${bad.length} ${what}`);
for (const w of [slope, real]) {
  test(`every lamp and post stands in the ground, and one raised is found, on ${w.name}`, () => { none(lampFeet(w), 'lamps'); none(postFeet(w), 'posts'); assert.ok(lampFeet(w, 0.06).length > 0); assert.ok(postFeet(w, 0.6).length > 0); });
  test(`every lamp's head hangs where its light is said to come from, on ${w.name}`, () => none(heads(w), 'heads'));
  test(`nothing stands in any lane, and a sign put in one is found, on ${w.name}`, () => { none(inLane(w), 'points'); const o = open(w).find((q) => q.road.name === 'the mountain road'); assert.equal(inLane(w, [{ o, s: 100, p: o.line.point(100, 1, -0.3, 2) }]).length, 1); });
  test(`the shader's light and the lamps' own differ by no more than a hundredth, and lamps moved 3 m are found, on ${w.name}`, () => { none(sums(w), 'places'); assert.ok(sums(w, 3).length > 10); });
  test(`the light on the ground beside lies on the ground and comes from a lamp of its road, and one laid 4 m aside is found, on ${w.name}`, () => { assert.ok(open(w).some((o) => o.glow.strips.length)); none(spills(w), 'places'); assert.ok(spills(w, 4).length > 100); });
  test(`no piece costs more than it may, and one drawn twice is found, on ${w.name}`, () => { none(dear(w), 'pieces'); assert.ok(dear(w, 2).length > 0); });
  test(`every face looks outward, and one turned round is found, on ${w.name}`, () => { assert.equal(inside(open(w).flatMap((o) => o.signs.strips)), 0); assert.equal(under(open(w).flatMap((o) => o.glow.strips)), 0); const m = open(w).flatMap((o) => o.signs.strips)[0]; assert.equal(inside([{ ...m, index: [m.index[0], m.index[2], m.index[1], ...m.index.slice(3)] }]), 1); });
  test(`a lamp for every place, each with one glow in the one mesh, on ${w.name}`, () => { const n = open(w).reduce((k, o) => k + o.spots.lamps.length, 0), all = Glow.halos(open(w).flatMap((o) => o.glow.copies)); assert.ok(n > 10); assert.equal(all.position.length, 12 * n); assert.equal(all.index.length, 6 * n); });
}
test('a lamp\'s faces look outward, near and far', () => assert.equal(inside([...Object.values(SHAPES.near), ...Object.values(SHAPES.far)]), 0));
test('the lamps do not all burn alike, and a lamp burns the same every time', () => { const p = open(real).flatMap((o) => o.lamps.copies.map((c) => c.power)); assert.ok(Math.max(...p) > 1.1 && Math.min(...p) === Lamps.LEAST); const o = open(real)[4]; assert.deepEqual(Lamps.make(o.line, o.spots).copies, o.lamps.copies); });
test('every road a sign may name has a plate of its own words, and none says another road\'s', () => { const { cells, w, h } = Signs.sheet(); for (const r of real.roads) { const t = Signs.wordsOf(r.name); if (t !== null) assert.ok(cells[`text ${t}`], `${r.name}: ${t}`); } for (const q of Object.values(cells)) assert.ok(q.x >= 0 && q.y >= 0 && q.x + q.w <= w && q.y + q.h <= h); assert.equal(Signs.wordsOf('town, west lane'), null); });
test('no turn board stands close before a sign and hides its name', () => { const bad = [slope, real].flatMap((w) => open(w).flatMap((o) => o.signs.strips.filter((q) => q.part === 'sign' && q.level === 'near' && o.signs.strips.some((b) => b.part === 'board' && b.sv[1] * q.sv[1] > 0 && Math.abs(b.sv[0] - q.sv[0]) < 8)).map((q) => say(o, q.sv[0], q.text)))); assert.deepEqual(bad, []); });
test('where a road begins on another and leaves it to one side, its sign has one arrow', () => { const o = open(real).find((q) => q.road.name === 'behind the solar farm, east arm'), face = o.signs.strips.find((m) => m.part === 'sign' && m.level === 'far' && m.text === 'Papa\'s Road'); assert.equal(face.position.length / 12, 2, 'the plate of its name and one arrow'); });
test('no two cells of the sheet share a spot', () => { const c = Object.entries(Signs.sheet().cells); for (const [a, p] of c) for (const [b, q] of c) if (a < b) assert.ok(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, `${a} and ${b}`); });
test('a sign for a road that has no plate is refused', () => { const o = open(slope)[1]; assert.throws(() => Signs.make(o.line, { boards: [], markers: [], signs: [{ s: 50, side: 1, text: 'to the moon' }], rails: [] }), /no plate for "Moon"/); });
// on flat ground the sheet gives the very light the road beside it has; and none at its rim, under a ledge, over the lamp or on a face that looks away
const spill = (p, n, out) => { const v = ([x, y, z, w]) => ({ x: num(x), y: num(y), z: num(z), w: num(w) }); return Glow.spillLight(v(p), v(n), v([0, LAMP.height, 0, 1]), num(out)).v; };
test('the light on the ground is the road\'s own light where the two meet', () => { for (let n = 0; n < 50; n++) { const ds = 20 * (n % 10) / 9, dv = 1 + Math.floor(n / 10) * 1.2; assert.ok(Math.abs(spill([ds, 0, dv], [0, 1, 0], 1) - pool(ds, dv)) < 0.01, `${ds}, ${dv}`); } });
test('no light at the sheet\'s rim, under a ledge, over the lamp or on rock that looks away', () => { const up = [0, 1, 0]; assert.equal(spill([0, 0, 5], up, Glow.SPILL.wide), 0); assert.equal(spill([0, -3.5, 5], up, 3), 0); assert.equal(spill([0, 8, 5], up, 3), 0); assert.equal(spill([0, 0, 5], [0, 0, 1], 3), 0); assert.ok(spill([0, 0, 5], [0, 0, -1], 3) > 0.4); });
test('the light on the ground asks for the land', () => { const { line, spots } = open(slope)[0]; assert.throws(() => Glow.make(line, spots), /needs the land/); });
// where a lamp's glow is drawn, in the camera's own frame (ahead is -z), by the shader's own lines on plain numbers: its middle, the matrices left out
const drawnAt = (x, y, z) => { const V = (...q) => { const [a, b, c] = q.map((v) => (v instanceof Num ? v.v : v)), o = { x: num(a), y: num(b), z: num(c), mul: (k) => V(a * k.v, b * k.v, c * k.v) }; o.xyz = o; return o; }, zero = Object.assign(num(0), { x: num(0), y: num(0) });
  const { vertex } = Glow.haloNodes({ attribute: () => zero, vec4: (a, ...r) => (r.length > 1 ? V(a, ...r) : a), positionLocal: V(x, y, z), modelViewMatrix: { mul: (v) => v }, cameraProjectionMatrix: { mul: (v) => v, element: () => ({ element: () => num(1.5) }) }, screenSize: { y: num(900) }, length: (v) => v, exp: (v) => num(Math.exp(v.v)), max: (a, b) => a.max(b) }); return [vertex.x.v, vertex.y.v, vertex.z.v]; };
test('the glow of a lamp behind the eye never comes out in front, and one beside the eye does not turn over', () => {
  for (const z of [0, 0.05, 0.3, 5, 50, 900]) assert.ok(drawnAt(3, -10, z)[2] >= 0, `${z} m behind: drawn ${-drawnAt(3, -10, z)[2]} m ahead`);
  for (const z of [0.05, 0.1, 0.39]) { const [x, y, d] = drawnAt(3, -10, -z); assert.ok(x >= 0 && y <= 0 && d <= 0 && d >= -z, `${z} m ahead: drawn at ${[x, y, d]}`); }
  assert.ok(Math.abs(drawnAt(3, -10, -50)[2] + 49.6) < 1e-9, 'one well ahead stands 0.4 m nearer');
});
test('a road with no lamps gets no light, and one with nothing gets nothing', () => { const { line } = open(slope)[2], bare = { lamps: [], boards: [], markers: [], signs: [], rails: [] }; for (const M of [Lamps, Glow, Signs]) assert.deepEqual(M.make(line, bare, slope), { strips: [], copies: [] }); });
