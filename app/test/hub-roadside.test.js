// hub-roadside.test.js: node --test app/test/hub-roadside.test.js
// THE FRAME BESIDE A ROAD (app/home/world/roadside/lay.js) and where each piece goes (place.js), on a made-up slope first and then on every road of the finished
// land. Each rule returns what is wrong, so a fault can be planted and seen named. Heights are read from the triangles that are drawn, not from the sums under test.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const W = path.join(__dirname, '../home/world');
const N = require('../home/world/outside/network.js'), D = require('../home/world/outside/landdraw.js');
const Lay = require('../home/world/roadside/lay.js'), Place = require('../home/world/roadside/place.js'), Wall = require('../home/world/roadside/wall.js'), { JOINS } = require('../home/world/hub/roads_joins.js');
const { layLine, strip, copies } = Lay, { places, OUT, WALL, LAMP } = Place;
const mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- the made-up slope: a ring road over a river, a road with heights of its own that leaves it and climbs a hillside round a hairpin, and a dirt track ----
const slope = (() => {
  const ring = Array.from({ length: 241 }, (_, i) => { const a = (i % 240) / 240 * 2 * Math.PI; return [150 * Math.cos(a), 150 * Math.sin(a)]; });
  const base = (x, z) => 2 + 0.005 * x + 0.1 * Math.sin(x / 23) * Math.cos(z / 31) - 8 * Math.max(0, 1 - Math.abs(x - 60) / 20);
  const up = []; for (let x = -150; x > -400; x -= 4) up.push([x, 0]); for (let i = 0; i <= 13; i++) { const a = Math.PI * i / 13; up.push([-400 - 16.5 * Math.sin(a), 16.5 - 16.5 * Math.cos(a)]); } for (let x = -396; x <= -200; x += 4) up.push([x, 33]);
  const S = N.runs(up), y = S.map((s) => base(-150, 0) + 0.15 + 0.08 * Math.max(0, s - 30));
  const raw = (x, z) => mix(base(x, z), 12 + 0.55 * z, ss(-185, -240, x));
  const at = (x, z) => { let best = 1e9, h = 0; if (x < -140) for (let i = 1; i < up.length; i++) { const [a, b] = up[i - 1], [c, d] = up[i], u = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))), off = Math.hypot(x - mix(a, c, u), z - mix(b, d, u)); if (off < best) { best = off; h = mix(y[i - 1], y[i], u) - 0.15; } } return best > 12 ? raw(x, z) : mix(h, raw(x, z), ss(6.9, 12, best)); };
  const roads = [{ name: 'ring', kind: 'paved', w: 9, closed: true, p: ring }, { name: 'climb', kind: 'paved', w: 8.6, wall: true, p: up, y }, { name: 'track', kind: 'dirt', w: 5, p: Array.from({ length: 40 }, (_, i) => [0, -150 - 5 * i]) }];
  const RS = N.runs(ring), river = { p: [[60, -3, -300], [60, -4, 300]], half: [6, 6] }, bridges = N.crossings(ring, [[60, -300], [60, 300]]).map((c) => ({ road: 'ring', over: 'river', at: c.at, from: c.s - 24, to: c.s + 24, deck: 2.6 })); assert.equal(bridges.length, 2); assert.ok(RS[240] > 900);
  return { name: 'the slope', land: { at, normalAt: (x, z, e = 3) => { const gx = (at(x + e, z) - at(x - e, z)) / 2 / e, gz = (at(x, z + e) - at(x, z - e)) / 2 / e, l = Math.hypot(gx, 1, gz); return [-gx / l, 1 / l, -gz / l]; } }, roads, bridges, river };
})();
const real = { name: 'the finished land', land: require('./landfile.js').openedLand(), roads: [...N.ROADS, ...JOINS], bridges: N.BRIDGES, river: N.RIVER };

// what a place is made of, once: each road's line, where its pieces go, and the triangles drawn for it
function open(w) {
  if (w.of) return w.of; const drawn = D.drawRoads({ land: w.land, roads: w.roads, mat: null, bridges: w.bridges, all: w.roads });
  // where two roads meet as one piece (hub/roads_meets.js) both leave their rows out, and the road under a place there is the meeting's, as it is drawn: the last triangle over it
  w.met = drawn.children.filter((m) => m.userData.mouth && m.userData.mouth.meet).map((m) => ({ roads: [m.userData.road, m.userData.mouth.on], tris: trianglesOf([m]).all }));
  return (w.of = w.roads.map((road, n) => { const line = layLine(road, w); return { road, line, spots: places(line), tris: trianglesOf(drawn.children.filter((m) => m.name === `desert-road-${n}`)) }; }));
}
function trianglesOf(meshes) {
  const by = new Map(), all = []; for (const m of meshes) { const p = m.geometry.attributes.position, r = m.geometry.attributes.aRoad, ix = m.geometry.index; for (let t = 0; t < ix.count; t += 3) { const q = [0, 1, 2].map((k) => { const i = ix.getX(t + k); return { x: p.getX(i), y: p.getY(i), z: p.getZ(i), v: r.getX(i), s: r.getY(i) }; }); all.push(q); for (let b = Math.floor((Math.min(...q.map((c) => c.s)) - 1) / 10); b <= Math.floor((Math.max(...q.map((c) => c.s)) + 1) / 10); b++) { if (!by.has(b)) by.set(b, []); by.get(b).push(q); } } }
  // the drawn height over a place near s metres along, or null where nothing is drawn
  const at = (s, x, z) => { for (const [a, b, c] of by.get(Math.floor(s / 10)) || []) { const k = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z); if (Math.abs(k) < 1e-9) continue; const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / k, v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / k; if (u > -0.002 && v > -0.002 && u + v < 1.002) return a.y + (b.y - a.y) * u + (c.y - a.y) * v; } return null; };
  return { all, at };
}
// in a meeting the tar goes over from one road's slope to the other's round the corners, so near a road's edge it may leave that road's own height by so much
const BLEND = 0.1;   // m
const metAt = (w, name, x, z) => { let y = null; for (const m of w.met) if (m.roads.includes(name)) for (const [a, b, c] of m.tris) { const k = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z), u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / k, v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / k; if (u > -0.002 && v > -0.002 && u + v < 1.002) y = a.y + (b.y - a.y) * u + (c.y - a.y) * v; } return y; };
const offTar = (roads, x, z) => { let best = Infinity, who = ''; for (const r of roads) for (let i = 1; i < r.p.length; i++) { const [a, b] = r.p[i - 1], [c, d] = r.p[i]; if (Math.min(a, c) - x > 30 || x - Math.max(a, c) > 30 || Math.min(b, d) - z > 30 || z - Math.max(b, d) > 30) continue; const k = ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1), u = Math.min(1, Math.max(0, k)); if (!r.closed && ((i === 1 && k < 0) || (i === r.p.length - 1 && k > 1))) continue;   // an open end is cut square
    const o = Math.hypot(x - mix(a, c, u), z - mix(b, d, u)) - r.w / 2; if (o < best) { best = o; who = r.name; } } return [best, who]; };
const inRun = (list, side, s, L) => list.some((r) => r.side === side && ((s >= r.from - 1e-6 && s <= r.to + 1e-6) || (s + L >= r.from - 1e-6 && s + L <= r.to + 1e-6)));
const one = (line, s, side, out) => { const from = line.closed || s < line.length ? s : s - 1e-3; return copies(line, from, from + 1e-3, 1, out, { side })[0]; };
const say = (road, s, what) => `${road.name}, ${s.toFixed(1)} m along: ${what}`;

// ---- the rules ----
const posts = ({ line, spots }) => [...spots.rails.flatMap((r) => copies(line, r.from, r.to, 4, OUT.post, { side: r.side })), ...[['lamps', OUT.lamp], ['boards', OUT.board], ['markers', OUT.marker], ['signs', OUT.sign]].flatMap(([k, out]) => spots[k].map((q) => one(line, q.s, q.side, out)))];
const feet = (w, list = open(w).flatMap((o) => posts(o).map((c) => ({ ...c, road: o.road })))) => list.filter((c) => Math.abs(c.foot - w.land.at(c.x, c.z)) > 0.05).map((c) => say(c.road, c.s, `a foot ${(c.foot - w.land.at(c.x, c.z)).toFixed(3)} m off the ground`));
const LINE = [[-0.37, 0.02], [-0.23, 0.02]];
function onRoad(w, shift = 0) {
  const bad = []; for (const { road, line, tris } of open(w)) for (const side of [1, -1]) for (const m of strip(line, 0, line.length, LINE, { side })) { const p = m.position; for (let i = 0; i < p.length / 3; i++) { const s = m.sv[2 * i], j = Math.min(p.length / 3 - 1, i + shift * 2), own = tris.at(s, p[3 * i], p[3 * i + 2]), y = own ?? metAt(w, road.name, p[3 * i], p[3 * i + 2]); if (y === null) bad.push(say(road, s, 'off the road')); else if (Math.abs(p[3 * j + 1] - 0.02 - y) > (own === null ? BLEND : 0.01)) bad.push(say(road, s, `${(p[3 * j + 1] - 0.02 - y).toFixed(3)} m from the road under it`)); } }
  return bad;
}
const KERB = [[0, 0], [0, 0.14], [0.4, 0.14], [0.4, -0.3, 'land']];
function seams(w, move = 0) {
  const bad = [], first = (m) => m.position.slice(0, 18), end = (m) => m.position.slice(-18), apart = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 3) d = Math.max(d, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2])); return d; };
  for (const { road, line, tris } of open(w)) { const cuts = [0, line.length / 3 + 0.7, ...line.bridges.flatMap((b) => [b.from, b.to]), line.length].filter((s, i, a) => a.indexOf(s) === i).sort((a, b) => a - b), parts = []; for (let i = 1; i < cuts.length; i++) if (cuts[i] - cuts[i - 1] > 0.01) parts.push([cuts[i], strip(line, cuts[i - 1], cuts[i], KERB)]);
    if (move) { const p = parts[0][1]; p[p.length - 1].position[p[p.length - 1].position.length - 2] += move; }
    for (let i = 0; i < parts.length; i++) { if (i === parts.length - 1 && !line.closed) break; const d = apart(end(parts[i][1][parts[i][1].length - 1]), first(parts[(i + 1) % parts.length][1][0])); if (d > 0.005) bad.push(say(road, parts[i][0], `two strips ${d.toFixed(3)} m apart`)); }
    if (line.closed) { const a = tris.all.flat().filter((c) => c.s < 1e-6), b = tris.all.flat().filter((c) => c.s > line.length - 1e-3); for (const c of a) { const d = Math.min(...b.filter((e) => Math.abs(e.v - c.v) < 1e-3).map((e) => Math.hypot(e.x - c.x, e.y - c.y, e.z - c.z))); if (d > 0.005) bad.push(say(road, 0, `the drawn road ${d.toFixed(3)} m from its own beginning`)); } }
    // where a road ends on another and one of the two has heights of its own, they are one surface
    if (!line.closed) for (const s0 of [0, line.length]) for (const o of open(w)) { if (o.road === road || !(road.y || o.road.y)) continue; for (let k = 0; k < 12; k++) for (const v of [-1, -0.5, 0, 0.5, 1]) { const s = Math.abs(s0 - k), [x, , z] = line.point(s, 0, v * line.half), n = nearestOn(o.line, x, z); if (!n || n.off > o.line.half - 0.05) continue; const own = o.tris.at(n.s, x, z), there = own ?? metAt(w, o.road.name, x, z); if (there === null && !o.line.closed && (n.s < 1e-6 || n.s > o.line.length - 1e-6)) continue;   // past the other's end, which is cut square
      const d = there === null ? NaN : line.height(s, v * line.half) - there; if (!(Math.abs(d) <= (own === null ? BLEND : 0.005))) bad.push(say(road, s, `${d.toFixed(3)} m from ${o.road.name}`)); } } }
  return bad;
}
const nearestOn = (line, x, z) => { let best = null; const S = line.stations; for (let i = 1; i < S.length; i++) { const a = S[i - 1], b = S[i], l = b.s - a.s, u = Math.min(1, Math.max(0, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / l / l)), off = Math.hypot(x - mix(a.x, b.x, u), z - mix(a.z, b.z, u)); if (!best || off < best.off) best = { off, s: a.s + l * u }; } return best; };
// a deck is as high as the road's middle on it. To its edges the road falls away by its crown, 9 cm at the most, and nowhere stands over its middle
const CROWN = 0.09;
const decks = (w, raise = 0) => open(w).flatMap(({ road, line }) => line.bridges.filter((b) => !b.own).flatMap((b) => Array.from({ length: 41 }, (_, i) => mix(b.from, b.to, i / 40)).flatMap((s) => [-1, 0, 1].map((v) => { const own = road.y && N.runs(road.p), i = own && Math.max(1, own.findIndex((q) => q >= s)), deck = (own ? mix(road.y[i - 1], road.y[i], (s - own[i - 1]) / (own[i] - own[i - 1])) : b.deck) + raise; const d = line.height(s, v * line.half) - deck; return [s, v && d < 0 ? Math.min(0, d + CROWN) : d]; }).filter(([, d]) => Math.abs(d) > 0.05).map(([q, d]) => say(road, q, `the road ${d.toFixed(3)} m from its deck`)))));
// how far a place is from the nearest tar as it is drawn, round in a bend: the tar is that and not the straight between two points of the line. What stands past a road's end is not beside it
const offDrawn = (w, x, z) => open(w).reduce((best, o) => { if (offTar([o.road], x, z)[0] > 1) return best; const n = nearestOn(o.line, x, z); return !n || (!o.line.closed && (n.s < 1e-6 || n.s > o.line.length - 1e-6)) || n.off - o.line.half >= best[0] ? best : [n.off - o.line.half, o.road.name]; }, [Infinity, '']);
// 20 cm: things are set 30 cm clear of the line from point to point, and round a bend another road's tar comes up to 10 cm nearer
const inLane = (w, extra = []) => [...open(w).flatMap((o) => [...posts(o), ...o.spots.rails.flatMap((r) => copies(o.line, r.from, r.to, 2, OUT.rail, { side: r.side })), ...o.spots.walls.flatMap((r) => copies(o.line, r.from, r.to, 2, OUT.wall, { side: r.side }))].map((c) => ({ ...c, road: o.road }))), ...extra].flatMap((c) => { const [d, who] = offDrawn(w, c.x, c.z); return d < 0.2 ? [say(c.road, c.s, `something ${d.toFixed(2)} m from the tar of ${who}`)] : []; });
// on a road cut through rock (rough: true) rails take turns with rock left standing and rows of blocks, and the place to stop has a wall; how high those are, roadside-edges reads
function falls(w, cut = null) {
  const bad = []; for (const { road, line, spots } of open(w)) { const rails = [...(cut && road.name === cut ? spots.rails.slice(1) : spots.rails), ...(spots.lips || []), ...(spots.rows || []), ...(spots.stop ? [spots.stop] : [])]; for (const q of line.stations) for (const side of [1, -1]) { if (q.bridge || inRun(rails, side, q.s, line.length)) continue; const [ex, ey, ez] = line.point(q.s, side, 0), [fx, , fz] = line.point(q.s, side, 1); let low = ey; for (let o = 0; o <= 12; o++) low = Math.min(low, w.land.at(ex + (fx - ex) * o, ez + (fz - ez) * o)); if (ey - low <= 2.001) continue;
    if (offTar(w.roads.filter((r) => r !== road), ex, ez)[0] < 2.3 || line.meets.some((m) => m.side === side && Math.min(Math.abs(m.s - q.s), line.length - Math.abs(m.s - q.s)) < 12)) continue; bad.push(say(road, q.s, `a fall of ${(ey - low).toFixed(1)} m on side ${side} and no rail`)); } }
  return bad;
}
// the wall as it is built: cut off at its tallest only where a net takes over, and coming down to that over the six metres before it. At its very ends it draws together into the ground
function overWall(w, bump = () => 0) {
  const bad = [], by = (nets) => nets.map((n) => ({ ...n, from: n.from - 6, to: n.to + 6 })); for (const { road, line, spots } of open(w)) for (const r of Wall.above(line, spots)) for (const c of copies(line, r.from, r.to, 2, OUT.wall, { side: r.side })) { if (c.s - r.from < 0.1 || r.to - c.s < 0.1) continue; const top = r.top(c.s); for (let o = 0; o <= 3; o += 0.4) { const [x, y, z] = line.point(c.s, r.side, OUT.wall + o, 0, 'land'), over = y + bump(road, x, z) - c.edge - top; if (over > 0 && !inRun(by(spots.nets), r.side, c.station.s, line.length)) { bad.push(say(road, c.s, `the land ${over.toFixed(2)} m over the wall`)); break; } } }
  return bad;
}
// the light on the road as the shader will have it, from the numbers carried by the drawn rows, against the sum over the lamps themselves: within a hundredth of the
// brightest. In the dark halfway between two lamps the rows cut the longest distance short, by up to a row; there it is held to a fortieth
function lights(w, move = 0) {
  const bad = []; for (const { road, line, spots } of open(w)) { if (!spots.lamps.length || road.kind !== 'paved') continue; const dress = Place.dressOf(line, { lamps: spots.lamps.map((l) => ({ ...l, s: l.s + move })) }), S = line.stations; for (let i = 0; i + 1 < S.length; i++) for (const u of [0.2, 0.5, 0.8]) { const s = mix(S[i].s, S[i + 1].s, u), ds = mix(dress[4 * i + 1], dress[4 * i + 5], u); let near = 1e9; for (const l of spots.lamps) { const d = Math.abs(l.s - s); near = Math.min(near, d, line.closed ? line.length - d : d); } const got = Place.pool(ds, 0), want = Place.pool(near, 0); if (Math.abs(got - want) > (near < 12 ? 0.01 : 0.025)) bad.push(say(road, s, `light ${got.toFixed(3)}, ${want.toFixed(3)} by the lamps`)); } }
  return bad;
}

const none = (bad, what) => assert.deepEqual(bad.slice(0, 6), [], `${bad.length} ${what}`);
const climbing = (w) => open(w).find((o) => o.road.name === (w === slope ? 'climb' : 'the mountain road'));
for (const w of [slope, real]) {
  test(`every foot stands on the ground, and one lamp 6 cm up is found, on ${w.name}`, () => {
    none(feet(w), 'feet'); const o = climbing(w), l = one(o.line, o.spots.lamps[0].s, o.spots.lamps[0].side, OUT.lamp); assert.equal(feet(w, [{ ...l, road: o.road, foot: l.foot + 0.06 }]).length, 1);
  });
  test(`a strip on the road follows the road as it is drawn, and one shifted a row is found, on ${w.name}`, () => { none(onRoad(w), 'points'); assert.ok(onRoad(w, 1).length > 20); });
  test(`strips, bridges, a road's own ends and the road it joins meet with no step, and 1 cm is found, on ${w.name}`, () => { none(seams(w), 'seams'); assert.ok(seams(w, 0.01).length >= 1); });
  test(`a bridge's deck and its road are one from end to end, and a deck 10 cm up is found, on ${w.name}`, () => { assert.ok(open(w).some((o) => o.line.bridges.length)); none(decks(w), 'places'); assert.ok(decks(w, 0.1).length >= 6); });
  test(`nothing stands on any road's tar, and a sign in the lane is found, on ${w.name}`, () => {
    none(inLane(w), 'things'); const o = climbing(w); assert.equal(inLane(w, [{ ...one(o.line, 100, 1, -0.3), road: o.road }]).length, 1);
  });
  test(`every fall over 2 m has a rail or a bridge, and a rail cut out is found, on ${w.name}`, () => { none(falls(w), 'falls'); assert.ok(falls(w, climbing(w).road.name).length > 0); });
  test(`the land never shows over a wall that has no net above it, and a bump of half a metre is found, on ${w.name}`, () => {
    none(overWall(w), 'places'); const o = climbing(w); assert.ok(o.spots.walls.length); assert.ok(overWall(w, (road) => (road === o.road ? 0.5 : 0)).length > 0);
  });
  test(`the light the road carries is the light of its lamps, and lamps moved 3 m are found, on ${w.name}`, () => { none(lights(w), 'places'); assert.ok(lights(w, 3).length > 20); });
  test(`the line and the drawn road give one height at 1,000 places, on ${w.name}`, () => {
    let seed = 7, n = 0; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, L = open(w); let worst = 0, at = '';
    while (n < 1000) { const o = L[Math.floor(rnd() * L.length)], t = o.tris.all[Math.floor(rnd() * o.tris.all.length)]; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const q = (k) => t[0][k] * (1 - u - v) + t[1][k] * u + t[2][k] * v; if (Math.abs(q('v')) > o.line.half) continue; n++; const d = Math.abs(o.line.height(Math.min(q('s'), o.line.length), q('v')) - q('y')); if (d > worst) { worst = d; at = say(o.road, q('s'), `${q('v').toFixed(2)} m across`); } }
    assert.ok(worst < 0.01, `${worst.toFixed(4)} m, ${at}`);
  });
}

// a road laid on the ground may leave it where it ends on a road with heights of its own, as far as it is beside that road, and nowhere else. Which those are the roads say
const EASE = 20, STRIP = 8;   // m from the other's tar over which it comes on to it; half a drawn strip at the most
test('a road without heights of its own lies where it lay, but on a bridge, the 20 m before it and where it comes on to a road that has', () => {
  let n = 0; const eased = new Set(); for (const road of real.roads) { if (road.y) continue; const onto = real.roads.filter((r) => r !== road && r.y && [road.p[0], road.p[road.p.length - 1]].some(([x, z]) => offTar([r], x, z)[0] < 0)), now = D.roadBed(road, real), was = D.roadBed(road, { ...real, bridges: [], roads: [] }), br = real.bridges.filter((b) => b.road === road.name), nc = now.cols.length;
    now.rows.forEach((r, i) => { if (br.some((b) => r.s > b.from - 23 && r.s < b.to + 23)) return; if (onto.length && offTar(onto, r.x, r.z)[0] < EASE + STRIP) { for (let q = 0; q < nc; q++) if (Math.abs(now.pos[3 * (i * nc + q) + 1] - was.pos[3 * (i * nc + q) + 1]) > 0.1) eased.add(road.name); return; } for (let q = 0; q < nc; q++) { const o = 3 * (i * nc + q) + 1, g = real.land.at(was.pos[o - 1], was.pos[o + 1]); n++; assert.ok(Math.abs(now.pos[o] - was.pos[o]) < 0.01 && now.pos[o] > g - 0.001 && now.pos[o] < g + 0.35, say(road, r.s, `${(now.pos[o] - was.pos[o]).toFixed(3)} m, ${(now.pos[o] - g).toFixed(3)} over its land`)); } }); }
  assert.ok(n > 10000); for (const name of ['gate track', 'up the river', 'to the dam', 'canyon, first loop']) assert.ok(eased.has(name), name);
});

test('a low bank gets a wall only on a road that asks for one, a bank over 1.5 m on any paved road, and a dirt track none', () => {
  const walls = (road, high) => places(layLine({ name: 'a', kind: 'paved', w: 8, p: Array.from({ length: 21 }, (_, i) => [10 * i, 0]), ...road }, { land: { at: (x, z) => high * ss(5, 7, z), normalAt: () => [0, 1, 0] }, bridges: [], roads: [], river: null })).walls.map((r) => r.side);
  assert.deepEqual(walls({}, 1.4), []); assert.deepEqual(walls({}, 1.7), [1]); assert.deepEqual(walls({ wall: true }, 1.4), [1]); assert.deepEqual(walls({ kind: 'dirt' }, 6), []);
});

test('the bend of a line of short straight pieces is the bend of its curve, with its sign and round a seam', () => {
  const flat = { at: () => 0, normalAt: () => [0, 1, 0] }, arc = (R, step, turn, sign) => Array.from({ length: Math.round(R * turn / step) + 1 }, (_, i) => { const a = i * step / R; return [R * Math.sin(a), sign * R * (1 - Math.cos(a))]; });
  for (const [R, sign] of [[110, 1], [110, -1], [60, 1]]) { const line = layLine({ name: 'a', kind: 'paved', w: 8, p: arc(R, 6, 1.5, sign) }, { land: flat, bridges: [], roads: [], river: null }); for (const q of line.stations) if (q.s > 15 && q.s < line.length - 15) assert.ok(Math.abs(q.bend * R * sign - 1) < 0.02, `${(1 / q.bend).toFixed(1)} for ${sign * R} at ${q.s.toFixed(0)}`); }
  const ring = open(slope)[0].line; for (const q of ring.stations) assert.ok(Math.abs(q.bend * 150 - 1) < 0.01); assert.equal(ring.at(ring.length + 5).s.toFixed(6), '5.000000');
});

test('a station knows how far the next leg is, where the inside of a turn folds, and which roads meet it', () => {
  const c = climbing(slope).line, leg = c.at(150), turn = c.stations.find((q) => Math.abs(q.bend) > 1 / 20), inner = turn.bend > 0 ? 0 : 1; assert.ok(Math.abs(leg.clear[inner] - 24.4) < 0.3, `${leg.clear}`); assert.equal(leg.clear[1 - inner], Lay.FAR);
  assert.ok(turn.reach[inner] > 5 && turn.reach[inner] < 12.2, `${turn.reach}`); assert.ok(turn.reach[1 - inner] > 100); assert.throws(() => copies(c, turn.s, turn.s + 5, 2, 14, { side: turn.bend > 0 ? 1 : -1 }), /folds/);
  const ring = open(slope)[0].line, who = ring.meets.map((m) => m.road.name).sort(); assert.deepEqual(who, ['climb', 'track']); for (const m of ring.meets) { assert.ok(m.to - m.from > m.road.w - 4.1 && m.to - m.from < m.road.w + 8, `${m.road.name}: ${m.to - m.from}`); assert.equal(ring.at(m.s).open[m.side > 0 ? 0 : 1], false); }
  for (const b of ring.bridges) assert.ok(b.water && b.water.to - b.water.from > 11 && b.water.to - b.water.from < 15 && Math.abs(b.water.level + 3.5) < 0.6, JSON.stringify(b));
});

test('a strip looks up on either side, is cut before 65,536 points, and refuses what it cannot lay', () => {
  const { line } = open(slope)[0]; for (const side of [1, -1]) for (const smooth of [true, false]) { const [m] = strip(line, 10, 60, [[0.1, 0.1], [0.5, 0.1]], { side, smooth }); for (let i = 0; i < m.normal.length; i += 3) assert.ok(m.normal[i + 1] > 0.99); const [a, b, c] = [0, 1, 2].map((k) => [...m.position.slice(3 * m.index[k], 3 * m.index[k] + 3)]), up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); assert.ok(up > 0, 'wound the wrong way'); }
  const many = Array.from({ length: 200 }, (_, i) => [0.1 + i * 0.002, 0.1]), cut = strip(line, 0, line.length, many, { smooth: false }); assert.ok(cut.length > 1); for (const m of cut) assert.ok(m.position.length / 3 < 65536 && Math.max(...m.index.slice(-6)) < m.position.length / 3);
  assert.equal(strip(line, line.length - 10, line.length + 10, KERB)[0].position.length > 0, true, 'round the seam');
  assert.throws(() => strip(line, 5, 5, KERB), /does not lie/); assert.throws(() => strip(climbing(slope).line, -4, 5, KERB), /does not lie/); assert.throws(() => strip(line, 0, 50, (st) => (st.s > 20 ? KERB : KERB.slice(1))), /points across/); assert.throws(() => copies(line, 0, 50, 0, 1), /to the next/); assert.throws(() => copies(line, 0, 50, 5, NaN), /across/);
});

test('a copy turns its back to the road and its face to the drivers on its side', () => {
  const { line } = climbing(slope); for (const side of [1, -1, 0]) { const c = one(line, 80, side, side ? 1 : 0), [ax, , az] = line.point(80, side || 1, 0), [bx, , bz] = line.point(80, side || 1, 1), t = line.at(80).t, go = side < 0 ? -1 : 1; assert.ok(Math.abs(Math.cos(c.yaw) - (bx - ax)) < 1e-6 && Math.abs(-Math.sin(c.yaw) - (bz - az)) < 1e-6); assert.ok(Math.sin(c.yaw) * t[0] * go + Math.cos(c.yaw) * t[1] * go < -0.999); }
});

test('the drawn road carries its dress on every point of a row', () => {
  const o = open(slope)[1], d = Place.dressOf(o.line, o.spots), g = D.drawRoads({ land: slope.land, roads: [o.road], mat: null, bridges: slope.bridges, all: slope.roads, dress: () => d }).children[0].geometry, a = g.attributes.aDress, nc = a.count / Math.min(181, o.line.stations.length); for (let i = 0; i < a.count; i++) for (let k = 0; k < 4; k++) assert.equal(a.array[4 * i + k], d[4 * Math.floor(i / nc) + k]);
  assert.throws(() => D.drawRoads({ land: slope.land, roads: [o.road], mat: null, bridges: slope.bridges, all: slope.roads, dress: () => new Float32Array(4) }), /numbers of dress/);
});

test('no line of the map is written down beside the roads: every coordinate comes from the network', () => {
  const pairs = (src) => src.replace(/\/\/.*$/gm, '').match(/\[\s*-?\d{2,}(\.\d+)?\s*,\s*-?\d{2,}(\.\d+)?\s*[\],]/g) || [], dir = path.join(W, 'roadside');
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.js')) assert.deepEqual(pairs(fs.readFileSync(path.join(dir, f), 'utf8')).filter((p) => !/12, 20|26, 62/.test(p)), [], f); assert.equal(pairs('const a = [[1213, 2065]];').length, 1);
});

test('where the rock guards a road, its places come in steps: no step reads the line more than a hundred times, and they are the places made at once', () => {
  // 900 m across a hillside: the land stands over one edge all along and falls from the other, so the rock has walls and rails to share out from end to end
  const w = { land: { at: (x, z) => 0.6 * z, normalAt: () => [0, 1, 0] }, bridges: [], roads: [], river: null }, line = layLine({ name: 'a', kind: 'paved', w: 8, wall: true, rough: true, p: Array.from({ length: 181 }, (_, i) => [5 * i, 30 * Math.sin(i / 12)]) }, w);
  let reads = 0, most = 0, s; const counted = (f) => (q) => { reads++; return f(q); }, steps = Place.placing({ ...line, at: counted(line.at), bend: line.bend && counted(line.bend) }); do { reads = 0; s = steps.next(); most = Math.max(most, reads); } while (!s.done);
  assert.ok(s.value.banks.length > 0 && s.value.walls.length > 0 && s.value.rails.length + s.value.lips.length + s.value.rows.length > 2, 'the made-up road has walls and rails for the rock to share');
  assert.ok(most <= 100, `${most} readings of the line in one step`); assert.deepEqual(s.value, places(line));
});
