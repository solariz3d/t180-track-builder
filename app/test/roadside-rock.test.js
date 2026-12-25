// roadside-rock.test.js: node --test app/test/roadside-rock.test.js
// THE STONE WALLS AND THE NETTING (app/home/world/roadside/wall.js, net.js), on a made-up slope and then on every road of the finished land. Each rule returns what is
// wrong, so a fault can be planted and seen named. All of it is read from the arrays that are handed on, never from the sums that made them.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../home/world/outside/network.js'), D = require('../home/world/outside/landdraw.js'), { JOINS } = require('../home/world/hub/roads_joins.js');
const { layLine } = require('../home/world/roadside/lay.js'), { places, wallTop } = require('../home/world/roadside/place.js'), Wall = require('../home/world/roadside/wall.js'), Net = require('../home/world/roadside/net.js');
const mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- the made-up slope: a road cut across a hillside that steepens as it goes, and a dirt track over the same hill, which gets nothing ----
const slope = (() => {
  const p = Array.from({ length: 101 }, (_, i) => [4 * i, 6 * Math.sin(i / 16)]), y = p.map((_, i) => 40 + 0.05 * 4 * i), steep = (x) => 0.5 + 2.2 * ss(60, 300, x);
  const at = (x, z) => { const i = Math.min(99, Math.max(0, Math.floor(x / 4))), u = Math.min(1, Math.max(0, x / 4 - i)), off = z - mix(p[i][1], p[i + 1][1], u), out = Math.abs(off) - 6.9, bed = mix(y[i], y[i + 1], u) - 0.15; return out <= 0 ? bed : bed + Math.sign(off) * steep(x) * out * ss(0, 2, out) * (1 + 0.1 * Math.sin(x / 9)); };
  const roads = [{ name: 'climb', kind: 'paved', w: 8.6, wall: true, p, y }, { name: 'track', kind: 'dirt', w: 5, p: Array.from({ length: 40 }, (_, i) => [5 * i, 60]) }];
  return { name: 'the slope', land: { at, normalAt: () => [0, 1, 0] }, roads, bridges: [], river: null };
})();
const real = { name: 'the finished land', land: require('./landfile.js').openedLand(), roads: [...N.ROADS, ...JOINS], bridges: N.BRIDGES, river: N.RIVER };

const open = (w) => w.of || (w.of = w.roads.map((road) => { const line = layLine(road, w), spots = places(line), wall = Wall.make(line, spots), net = Net.make(line, spots); return { road, line, strips: [...wall.strips, ...net.strips], copies: [...wall.copies, ...net.copies] }; }));
const climb = (w) => open(w).find((o) => o.road.wall), say = (road, s, what) => `${road.name}, ${s.toFixed(1)} m along: ${what}`, none = (bad, what) => assert.deepEqual(bad.slice(0, 6), [], `${bad.length} ${what}`);
// every point handed on: the place, metres along, metres across, and which point of the cross-section it is
const points = (e) => e.parts.flatMap((m) => { const s0 = m.sv[0]; let nc = 0; while (nc < m.sv.length / 2 && m.sv[2 * nc] === s0) nc++; return Array.from({ length: m.sv.length / 2 }, (_, i) => ({ x: m.position[3 * i], y: m.position[3 * i + 1], z: m.position[3 * i + 2], s: m.sv[2 * i], v: m.sv[2 * i + 1], q: i % nc, nc })); });
const cut = (o) => ({ ...o, strips: o.strips.map((e) => ({ ...e, parts: e.parts.map((m) => ({ ...m, position: m.position.slice() })) })), copies: o.copies.map((c) => ({ ...c, at: c.at.map((p) => ({ ...p })) })) });
const only = (w, change) => { const o = cut(climb(w)); change(o); return [o]; }, longest = (o, name) => o.strips.filter((e) => e.name === name).sort((a, b) => points(b).length - points(a).length)[0];
const move = (e, by, when = () => true) => { for (const m of e.parts) for (let i = 0; i < m.sv.length / 2; i++) if (when(m.sv[2 * i])) for (let k = 0; k < 3; k++) m.position[3 * i + k] += by[k]; };
// the triangles of a strip, looked up from above: its height at a place, or null beside it
function over(e) {
  const T = [], map = new Map(), key = (i, j) => i * 65536 + j; for (const { position: p, index } of e.parts) for (let t = 0; t < index.length; t += 3) { const q = [0, 1, 2].map((k) => [0, 1, 2].map((c) => p[3 * index[t + k] + c])); const xs = q.map((a) => Math.floor(a[0] / 4)), zs = q.map((a) => Math.floor(a[2] / 4)); for (let i = Math.min(...xs); i <= Math.max(...xs); i++) for (let j = Math.min(...zs); j <= Math.max(...zs); j++) { const k = key(i, j); if (!map.has(k)) map.set(k, []); map.get(k).push(T.length); } T.push(q); }
  return (x, z) => { let best = null; for (const n of map.get(key(Math.floor(x / 4), Math.floor(z / 4))) || []) { const [a, b, c] = T[n], d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (Math.abs(d) < 1e-9) continue; const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d, v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue; const y = a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]); if (best === null || y > best) best = y; } return best; };
}
// a strip's rows, one after another, each its points in the order of the cross-section
const rows = (e) => { const out = []; for (const p of points(e)) { let r = out[out.length - 1]; if (!r || p.q === 0) out.push(r = []); r.push(p); } return out; };
const between = (R, f) => { for (let i = 1; i < R.length; i++) { const a = R[i - 1], b = R[i]; if (b[0].s - a[0].s < 0.2) continue; for (const u of [0, 0.25, 0.5, 0.75]) f((q) => ({ x: mix(a[q].x, b[q].x, u), y: mix(a[q].y, b[q].y, u), z: mix(a[q].z, b[q].z, u), s: mix(a[q].s, b[q].s, u) }), a.length); } };

// ---- the rules ----
// walls go into the ground all along, also between two rows; anchors stand on it; a net lies close to the rock and is not swallowed by it. How close is measured square to the
// rock's face, as a net is hung: on a face seven times as steep as it is deep 15 cm off it is a metre straight up
const steep = (w, x, z, e = 0.3) => Math.hypot(1, (w.land.at(x + e, z) - w.land.at(x - e, z)) / (2 * e), (w.land.at(x, z + e) - w.land.at(x, z - e)) / (2 * e));
function feet(w, list = open(w)) {
  const bad = []; for (const { road, strips, copies } of list) {
    for (const e of strips) if (/^wall/.test(e.name)) between(rows(e), (P, n) => { const p = P(/below/.test(e.name) ? n - 1 : 0), d = p.y - w.land.at(p.x, p.z); if (d > -0.05) bad.push(say(road, p.s, `the foot of the ${e.name} ${d.toFixed(2)} m over the ground`)); });
    for (const c of copies) if (c.name === 'net anchor') for (const p of c.at) { const d = p.y - w.land.at(p.x, p.z); if (Math.abs(d) > 0.05) bad.push(`${road.name}: an anchor ${d.toFixed(3)} m off the ground at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`); }
    for (const e of strips) if (e.name === 'net') for (const p of points(e)) { const d = (p.y - w.land.at(p.x, p.z)) / steep(w, p.x, p.z); if (d < 0 || d > 0.3) bad.push(say(road, p.s, `the net ${d.toFixed(2)} m off the rock`)); } }
  return bad;
}
// each point is where its metres along and across put it on the road as drawn, and a wall above stands between knee and 4.4 m high over it. Where the rock goes on up a net takes over
// at that height; where it does not there is no net, and the wall is as high as the land it holds: that much, asked for within the metres its top is evened over, and never over 6 m
const asked = (line, s, side) => { let t = 0; for (let d = -11; d <= 11; d += 0.5) { const q = s + d; if (q >= 0 && q <= line.length) t = Math.max(t, wallTop(line, q, side)); } return t; };
function onRoad(w, list = open(w)) {
  const bad = []; for (const { road, line, strips } of list) { const bed = D.roadBed(road, { land: w.land, bridges: w.bridges, roads: w.roads }); for (const e of strips) for (const p of points(e)) { const q = line.at(Math.min(p.s, line.length)), off = Math.hypot(p.x - q.x - q.n[0] * p.v, p.z - q.z - q.n[1] * p.v); if (off > 0.01) bad.push(say(road, p.s, `the ${e.name} ${off.toFixed(2)} m from where the road puts it`));
    if (e.name === 'wall' && p.q === 5) { const up = p.y - bed.height(Math.min(p.s, line.length), e.side * line.half), end = nearEnd(e, p.s); if (!end && (up < 0.45 || (up > 4.8 && (up > 6 || up > asked(line, p.s, e.side) + 0.1)))) bad.push(say(road, p.s, `a wall ${up.toFixed(2)} m high`)); } } }
  return bad;
}
const ends = (e) => { const m = e.parts[e.parts.length - 1].sv; return [e.parts[0].sv[0], m[m.length - 2]]; }, nearEnd = (e, s) => ends(e).some((d) => Math.abs(d - s) < 0.1);
function seams(list) {
  const bad = []; for (const { road, strips } of list) for (const e of strips) for (let i = 1; i < e.parts.length; i++) { const a = e.parts[i - 1], b = e.parts[i], nc = points({ parts: [b] })[0].nc; let d = 0; for (let q = 0; q < nc; q++) d = Math.max(d, Math.hypot(...[0, 1, 2].map((k) => a.position[a.position.length - 3 * nc + 3 * q + k] - b.position[3 * q + k]))); if (d > 0.005) bad.push(say(road, b.sv[0], `two pieces of ${e.name} ${d.toFixed(3)} m apart`)); }
  return bad;
}
function inLane(w, list = open(w)) {
  const off = (r, x, z) => { let best = Infinity; for (let i = 1; i < r.p.length; i++) { const [a, b] = r.p[i - 1], [c, d] = r.p[i]; if (Math.min(a, c) - x > 20 || x - Math.max(a, c) > 20 || Math.min(b, d) - z > 20 || z - Math.max(b, d) > 20) continue; const u = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1))); best = Math.min(best, Math.hypot(x - mix(a, c, u), z - mix(b, d, u))); } return best - r.w / 2; };
  const bad = []; for (const { road, strips, copies } of list) { const look = (p, what) => { for (const r of w.roads) { const d = off(r, p.x, p.z); if (d < 1.2) bad.push(`${road.name}: ${what} ${d.toFixed(2)} m from the tar of ${r.name} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`); } }; for (const e of strips) for (const p of points(e)) look(p, e.name); for (const c of copies) for (const p of c.at) look(p, c.name); }
  return bad;
}
// the land stays under a wall's top for 3 m behind it, to 2 cm, which nobody on the road looks over; or under the net where the rock goes on; the ground laid behind a wall covers it; nothing hides a wall's face
function shows(w, list = open(w)) {
  const bad = []; for (const { road, line, strips } of list) { const nets = strips.filter((e) => e.name === 'net').map((e) => ({ side: e.side, ends: ends(e) }));
    for (const e of strips) { if (e.name !== 'wall') continue; const under = (s) => nets.some((n) => n.side === e.side && s > n.ends[0] - 6 && s < n.ends[1] + 6), fill = over(strips.find((g) => g.name === 'ground over a wall' && g.side === e.side && Math.abs(g.parts[0].sv[0] - e.parts[0].sv[0]) < 0.01));
      between(rows(e), (P) => { const f = P(0), t = P(5), q = line.at(f.s), out = [q.n[0] * e.side, q.n[1] * e.side]; if (nearEnd(e, f.s)) return; for (let o = 0; o <= 3; o += 0.25) { const x = f.x + out[0] * o, z = f.z + out[1] * o, h = w.land.at(x, z), g = fill(x, z), tall = t.y - f.y || 1, face = f.y + tall * Math.min(1, o / Math.max(0.01, Math.hypot(t.x - f.x, t.z - f.z))); if (!under(f.s) && h > t.y + 0.02) bad.push(say(road, f.s, `land ${(h - t.y).toFixed(2)} m over the wall, ${o} m behind it`)); if (o < Math.hypot(t.x - f.x, t.z - f.z) && o > 0 && h > face + 0.4 && h > t.y - 0.2) bad.push(say(road, f.s, 'land over the face')); if (g !== null && h > g + 0.1 && o < 1.5 && ends(e).every((d) => Math.abs(d - f.s) > 1.5)) bad.push(say(road, f.s, `land ${(h - g).toFixed(2)} m through the ground behind the wall`)); } }); }
    for (const e of strips) if (e.name === 'ground behind a wall') { const wall = strips.find((g) => g.name === 'wall below' && g.side === e.side && Math.abs(g.parts[0].sv[0] - e.parts[0].sv[0]) < 0.01); between(rows(wall), (P) => { const t = P(0), h = w.land.at(t.x, t.z); if (!nearEnd(wall, t.s) && h > t.y) bad.push(say(road, t.s, `land ${(h - t.y).toFixed(2)} m over the wall below`)); }); } }
  return bad;
}
// triangles, near and far, against the plan's table: a wall 10 a row with the ground behind it, its far face 2 every 6 m, a net 16 a row; and in any square of 640 m.
// The rows are counted where the piece stands: in a tight bend they lie closer than the road's mean, and a wall in a hairpin was held to half the rows it has
function ceiling(list) {
  const bad = [], tiles = new Map(), put = (x, z, far, n, mat) => { const k = `${Math.floor(x / 640)},${Math.floor(z / 640)}${far ? ' far' : ''}`; if (!tiles.has(k)) tiles.set(k, { n: 0, mats: new Set() }); const t = tiles.get(k); t.n += n; t.mats.add(mat); };
  for (const { road, line, strips, copies } of list) { const row = line.length / (line.stations.length - 1), wall = 8 / row, far = 2 / 6, most = { wall, 'wall below': wall, 'ground over a wall': 2 / row, 'ground behind a wall': 2 / row, 'wall, far': far, 'wall below, far': far, net: 16 / row, 'net, far': 8 / 4, 'net rope': 2 / row }; let long = 0;
    for (const e of strips) { const tri = e.parts.reduce((a, m) => a + m.index.length / 3, 0), [a, b] = ends(e); if (/^wall( below)?$/.test(e.name)) long += b - a; const long1 = /, far$/.test(e.name) ? b - a : Math.max(b - a, (line.stations.filter((q) => q.s > a && q.s < b).length + 1) * row); if (tri > most[e.name] * long1 * 1.1 + 60) bad.push(`${road.name}: ${tri} triangles in ${(b - a).toFixed(0)} m of ${e.name}`); for (const q of e.parts) for (let t = 0; t < q.index.length; t += 3) { const v = 3 * q.index[t]; put(q.position[v], q.position[v + 2], e.seen[1] === Infinity, 1, e.mat); } }
    for (const c of copies) { const tri = c.model.index.length / 3; if (c.name === 'drain hole' && c.at.length > long / 3 + 1) bad.push(`${road.name}: ${c.at.length} drain holes in ${long.toFixed(0)} m of wall`); for (const p of c.at) put(p.x, p.z, false, tri, c.mat); } }
  for (const [k, t] of tiles) if (t.n > (/far/.test(k) ? 6000 : 50000) || t.mats.size > 4) bad.push(`square ${k}: ${t.n} triangles, ${t.mats.size} materials`);
  bad.tiles = tiles; return bad;
}

for (const w of [slope, real]) {
  test(`a wall's courses are measured from its top edge, so its slabs follow the road, on ${w.name}`, () => { for (const o of open(w)) for (const e of o.strips.filter((q) => /^wall/.test(q.name))) { const top = { wall: 5, 'wall below': 1, 'wall, far': 1, 'wall below, far': 0 }[e.name], end = ends(e); for (const m of e.parts) points({ parts: [m] }).forEach((p, i) => { const v = m.uv[2 * i + 1]; if (p.q === top) assert.equal(Math.abs(v), 0, say(o.road, p.s, e.name)); if (p.s > end[0] + 0.1 && p.s < end[1] - 0.1 && p.q === (/below/.test(e.name) ? p.nc - 1 : 0)) assert.ok(v < -0.4, say(o.road, p.s, `${e.name}: ${v}`)); }); } });
  test(`walls go into the ground and anchors stand on it, and one anchor 6 cm up is found, on ${w.name}`, () => { none(feet(w), 'feet'); assert.equal(feet(w, only(w, (o) => { o.copies.find((c) => c.name === 'net anchor').at[1].y += 0.06; })).length, 1); });
  test(`walls and nets keep to the road as drawn, and a wall shifted a row is found, on ${w.name}`, () => { none(onRoad(w), 'points'); assert.ok(onRoad(w, only(w, (o) => { const m = longest(o, 'wall').parts[1]; m.position.copyWithin(0, 3 * points({ parts: [m] })[0].nc); })).length > 3); });
  test(`pieces meet each other with no gap, and 1 cm is found, on ${w.name}`, () => { none(seams(open(w)), 'gaps'); assert.equal(seams(only(w, (o) => { const m = longest(o, 'wall').parts[0]; m.position[m.position.length - 2] += 0.01; })).length, 1); });
  test(`no wall or net comes near any road's tar, and a wall moved 1 m in is found, on ${w.name}`, () => { none(inLane(w), 'points'); assert.ok(inLane(w, only(w, (o) => { const e = longest(o, 'wall'), n = o.line.at(ends(e)[0] + 5).n; move(e, [-e.side * n[0], 0, -e.side * n[1]]); })).length > 0); });
  test(`the land never shows over a wall, and a wall 0.5 m too low is found, on ${w.name}`, () => { none(shows(w), 'places'); assert.ok(shows(w, only(w, (o) => { const e = longest(o, 'wall'), [a] = ends(e); move(e, [0, -0.5, 0], (s) => s > a + 5 && s < a + 40); })).length > 0); });
  test(`triangles and materials stay under the table, and drain holes doubled are found, on ${w.name}`, (t) => { const got = ceiling(open(w)), top = (far) => [...got.tiles].filter(([k]) => /far/.test(k) === far).sort((a, b) => b[1].n - a[1].n)[0]; t.diagnostic(`the fullest square: ${top(false)[1].n} triangles in ${top(false)[1].mats.size} materials near, ${top(true)[1].n} in ${top(true)[1].mats.size} far`); none([...got], 'over'); assert.ok(ceiling(only(w, (o) => { const c = o.copies.find((q) => q.name === 'drain hole'); c.at.push(...c.at, ...c.at); })).length > 0); });
  test(`no wall is shorter than 12 m and a dirt track has none, on ${w.name}`, () => { assert.ok(climb(w).strips.some((e) => e.name === 'wall below') && climb(w).strips.some((e) => e.name === 'net')); for (const o of open(w)) { if (o.road.kind !== 'paved') assert.equal(o.strips.length, 0, o.road.name); for (const e of o.strips.filter((q) => /^wall( below)?$/.test(q.name))) { const [a, b] = ends(e); assert.ok(b - a >= 11.99, `${o.road.name}: ${(b - a).toFixed(1)} m of ${e.name}`); } } });
}
