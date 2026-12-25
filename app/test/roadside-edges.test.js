// roadside-edges.test.js: node --test app/test/roadside-edges.test.js
// THE RAIL, THE KERB AND THE GUTTER (app/home/world/roadside/), on a made-up slope and then on every road of the finished land. Each rule returns what is wrong, so a
// fault can be planted and seen named. All of it is read from the arrays that are handed on, never from the sums that made them.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../home/world/outside/network.js'), D = require('../home/world/outside/landdraw.js'), { JOINS } = require('../home/world/hub/roads_joins.js');
const { layLine } = require('../home/world/roadside/lay.js'), { places } = require('../home/world/roadside/place.js'), Rail = require('../home/world/roadside/rail.js'), Kerb = require('../home/world/roadside/kerb.js'), Gutter = require('../home/world/roadside/gutter.js'), Wall = require('../home/world/roadside/wall.js'), Broken = require('../home/world/roadside/broken.js'), Skins = require('../home/world/roadside/skins.js');
const mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- the made-up slope: a kerbed ring road over a river, a road that leaves it and climbs a hillside round a hairpin, and a dirt track ----
const slope = (() => {
  const ring = Array.from({ length: 241 }, (_, i) => { const a = (i % 240) / 240 * 2 * Math.PI; return [150 * Math.cos(a), 150 * Math.sin(a)]; }), base = (x, z) => 2 + 0.005 * x + 0.1 * Math.sin(x / 23) * Math.cos(z / 31) - 8 * Math.max(0, 1 - Math.abs(x - 60) / 20);
  const up = []; for (let x = -150; x > -400; x -= 4) up.push([x, 0]); for (let i = 0; i <= 13; i++) { const a = Math.PI * i / 13; up.push([-400 - 16.5 * Math.sin(a), 16.5 - 16.5 * Math.cos(a)]); } for (let x = -396; x <= -200; x += 4) up.push([x, 33]);
  const y = N.runs(up).map((s) => base(-150, 0) + 0.15 + 0.08 * Math.max(0, s - 30)), raw = (x, z) => mix(base(x, z), 12 + 0.55 * z, ss(-185, -240, x));
  const at = (x, z) => { let best = 1e9, h = 0; if (x < -140) for (let i = 1; i < up.length; i++) { const [a, b] = up[i - 1], [c, d] = up[i], u = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))), off = Math.hypot(x - mix(a, c, u), z - mix(b, d, u)); if (off < best) { best = off; h = mix(y[i - 1], y[i], u) - 0.15; } } return best > 12 ? raw(x, z) : mix(h, raw(x, z), ss(6.9, 12, best)); };
  const roads = [{ name: 'ring', kind: 'paved', w: 9, kerb: true, closed: true, p: ring }, { name: 'climb', kind: 'paved', w: 8.6, wall: true, p: up, y }, { name: 'track', kind: 'dirt', w: 5, p: Array.from({ length: 40 }, (_, i) => [0, -150 - 5 * i]) }];
  const river = { p: [[60, -3, -300], [60, -4, 300]], half: [6, 6] }, bridges = N.crossings(ring, [[60, -300], [60, 300]]).map((c) => ({ road: 'ring', over: 'river', at: c.at, from: c.s - 24, to: c.s + 24, deck: 2.6 }));
  return { name: 'the slope', kerbs: ['ring'], land: { at, normalAt: (x, z, e = 3) => { const gx = (at(x + e, z) - at(x - e, z)) / 2 / e, gz = (at(x, z + e) - at(x, z - e)) / 2 / e, l = Math.hypot(gx, 1, gz); return [-gx / l, 1 / l, -gz / l]; } }, roads, bridges, river };
})();
const real = { name: 'the finished land', kerbs: Kerb.KERBED, land: require('./landfile.js').openedLand(), roads: [...N.ROADS, ...JOINS], bridges: N.BRIDGES, river: N.RIVER };

const GUARDS = /^(rock at the drop|rubble at the drop|stones|the lookout's wall)$/;   // what stands at the drop where a road is rough: true
const open = (w) => w.of || (w.of = w.roads.map((road) => { const line = layLine(road, w), spots = places(line), rail = Rail.make(line, spots), kerb = Kerb.make(line, spots), gutter = Gutter.make(line, spots); return { road, line, spots, walls: Wall.make(line, spots).strips.filter((e) => e.name === 'wall'), rock: Broken.make(line, spots).strips.filter((e) => GUARDS.test(e.name)), strips: [...rail.strips, ...kerb.strips, ...gutter.strips], copies: rail.copies }; }));
const climb = (w) => open(w).find((o) => o.road.wall), say = (road, s, what) => `${road.name}, ${s.toFixed(1)} m along: ${what}`, none = (bad, what) => assert.deepEqual(bad.slice(0, 6), [], `${bad.length} ${what}`);
// every point handed on: the place, metres along, metres across, and which point of the cross-section it is
const points = (e) => e.parts.flatMap((m) => { const s0 = m.sv[0]; let nc = 0; while (nc < m.sv.length / 2 && m.sv[2 * nc] === s0) nc++; return Array.from({ length: m.sv.length / 2 }, (_, i) => ({ x: m.position[3 * i], y: m.position[3 * i + 1], z: m.position[3 * i + 2], s: m.sv[2 * i], v: m.sv[2 * i + 1], q: i % nc, nc })); });
const cut = (o, change) => ({ ...o, strips: o.strips.map((e) => ({ ...e, parts: e.parts.map((m) => ({ ...m, position: m.position.slice() })) })), ...change });
const near = (line, s) => { const d = line.closed ? ((s % line.length) + line.length) % line.length : s; return line.stations.reduce((b, q) => (Math.abs(q.s - d) < Math.abs(b.s - d) ? q : b)); };

// ---- the rules ----
const feet = (w, list = open(w)) => [
  ...list.flatMap((o) => o.copies.filter((c) => c.name === 'rail post').flatMap((c) => c.at.filter((p) => Math.abs(p.y + 0.3 - w.land.at(p.x, p.z)) > 0.05).map((p) => `${o.road.name}: a post ${(p.y + 0.3 - w.land.at(p.x, p.z)).toFixed(3)} m off the ground at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`))),
  // the back of a kerb and of a gutter goes into the ground
  ...list.flatMap((o) => o.strips.filter((e) => e.name === 'kerb' || e.name === 'gutter').flatMap((e) => points(e).filter((p) => p.q === p.nc - 1 && p.y > w.land.at(p.x, p.z) - 0.1).map((p) => say(o.road, p.s, `the back of the ${e.name} ends ${(p.y - w.land.at(p.x, p.z)).toFixed(3)} m over the ground`))))];
function onRoad(w, list = open(w)) {
  const bad = []; for (const { road, line, strips } of list) { const bed = D.roadBed(road, { land: w.land, bridges: w.bridges, roads: w.roads }); for (const e of strips) { if (e.name !== 'kerb' && e.name !== 'rail') continue; const foot = e.name === 'kerb' ? 0 : 0.45;
    for (const p of points(e)) { if (p.q !== 0) continue; const edge = bed.height(p.s > bed.length ? (line.closed ? p.s - bed.length : bed.length) : p.s, e.side * line.half), sunk = e.name === 'rail' && p.y - edge < foot - 0.01 && nearEnd(e, p.s, line); if (!sunk && Math.abs(p.y - edge - foot) > 0.01) bad.push(say(road, p.s, `the ${e.name} ${(p.y - edge - foot).toFixed(3)} m from where the road puts it`)); } } }
  return bad;
}
const nearEnd = (e, s, line) => { const a = e.parts[0].sv[0], m = e.parts[e.parts.length - 1].sv, b = m[m.length - 2], off = (p) => { const d = Math.abs(p - s); return line.closed ? Math.min(d, line.length - d) : d; }; return Math.min(off(a), off(b)) < 6.01; };
function seams(list) {
  const bad = []; for (const { road, line, strips } of list) for (const e of strips) { if (/grate/.test(e.name)) continue; for (let i = 1; i < e.parts.length; i++) { const a = e.parts[i - 1], b = e.parts[i]; if (b.sv[0] === b.sv[b.sv.length - 2] || a.sv[0] === a.sv[a.sv.length - 2]) continue; const nc = points({ parts: [b] })[0].nc; let d = 0; for (let q = 0; q < nc; q++) d = Math.max(d, Math.hypot(...[0, 1, 2].map((k) => a.position[a.position.length - 3 * nc + 3 * q + k] - b.position[3 * q + k]))); if (d > 0.005) bad.push(say(road, b.sv[0], `two pieces of ${e.name} ${d.toFixed(3)} m apart`)); }
    // where a rail comes to a bridge it comes all the way
    if (e.name === 'rail') { const a = e.parts[0].sv[0], m = e.parts[e.parts.length - 1].sv, b = m[m.length - 2]; for (const br of line.bridges) for (const [end, at] of [[b, br.from], [a, br.to]]) { const d = Math.abs(end - at); if (d > 0.005 && d < 4) bad.push(say(road, at, `the rail ends ${d.toFixed(2)} m short of the bridge`)); } } }
  return bad;
}
function inLane(w, list = open(w)) {
  const lines = new Map(open(w).map((o) => [o.road, { ...o.road, p: o.line.stations.map((q) => [q.x, q.z]) }]));   // the tar as it is drawn, round in a bend
  const off = (r, x, z) => { let best = Infinity; for (let i = 1; i < r.p.length; i++) { const [a, b] = r.p[i - 1], [c, d] = r.p[i]; if (Math.min(a, c) - x > 20 || x - Math.max(a, c) > 20 || Math.min(b, d) - z > 20 || z - Math.max(b, d) > 20) continue; const k = ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1), u = Math.min(1, Math.max(0, k)); if (!r.closed && ((i === 1 && k < 0) || (i === r.p.length - 1 && k > 1))) continue; best = Math.min(best, Math.hypot(x - mix(a, c, u), z - mix(b, d, u))); } return best - r.w / 2; };
  const bad = []; for (const { road, line, strips, copies } of list) { /* it runs straight from row to row, up to 4 cm inside its curve */ const by = new Set([...line.meets.map((m) => m.road), road]), look = (p, what, room) => { for (const r of by) { const d = off(lines.get(r) || r, p.x, p.z); if (d < room - (r === road ? 0.04 : 0)) bad.push(`${road.name}: ${what} ${(-d).toFixed(2)} m on to the tar of ${r.name} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`); } };
    for (const e of strips) if (!/far/.test(e.name)) for (const p of points(e)) if (/grate|gutter|kerb/.test(e.name) || p.q === 1) look(p, e.name, e.name === 'rail' ? 0.3 : -0.03); for (const c of copies) for (const p of c.at) look(p, c.name, 0.3); }
  return bad;
}
// what guards a fall: a rail at its full height, or a wall above the road, which stands between it and the fall. On a road cut through rock (rough: true) rails take turns with rock
// left standing and rows of blocks, and a low wall at the place to stop: those count from KNEE up, no further off than the ground beside the tar goes, and as near along it as a rail
const KNEE = 0.35, BESIDE = 6, STOP = 20;   // m
function falls(w, list = open(w)) {
  const bad = []; for (const { road, line, spots, strips, walls, rock } of list) for (const side of [1, -1]) { const stop = spots.stop && spots.stop.side === side ? spots.stop : null, wide = (s) => (stop && s > stop.from - 5 && s < stop.to + 5 ? STOP : BESIDE), stones = rock.flatMap((e) => points(e).filter((p) => p.v * side > line.half && p.v * side < line.half + wide(p.s))), beams = [...strips.filter((e) => e.name === 'rail' && e.side === side).map((e) => points(e).filter((p) => p.q === 5)), ...walls.filter((e) => e.side === side).map((e) => points(e).filter((p) => p.q === 5))]; for (const q of line.stations) { const k = side < 0 ? 1 : 0; if (q.bridge || !q.open[k] || q.drop[k][1] <= 2.001) continue; const top = Math.max(-1, ...beams.flat().filter((p) => Math.abs(p.s - q.s) < 3).map((p) => p.y - q.edge[k])); if (top < 0.6 && !stones.some((p) => Math.abs(p.s - q.s) < 3 && p.y - q.edge[k] >= KNEE)) bad.push(say(road, q.s, `a fall of ${q.drop[k][1].toFixed(1)} m and ${top < 0 ? 'no rail' : 'a rail ' + top.toFixed(2) + ' m high'}`)); } }
  return bad;
}
// the water in a gutter: each metre of it lower than the last, the way the road falls
function runsDown(list) {
  const bad = []; for (const { road, line, strips } of list) for (const e of strips) { if (e.name !== 'gutter') continue; const P = points(e).filter((p) => p.q === 3 || p.q === 4).sort((a, b) => a.s - b.s), way = Math.sign(near(line, P[P.length >> 1].s).grade), at = (s) => { let i = 0; while (i < P.length - 2 && P[i + 1].s < s) i++; return mix(P[i].y, P[i + 1].y, Math.min(1, Math.max(0, (s - P[i].s) / (P[i + 1].s - P[i].s || 1)))); };
    for (let s = P[0].s + 1.5; s + 1 < P[P.length - 1].s - 1.5; s++) if ((at(s + 1) - at(s)) * way < 0.002) bad.push(say(road, s, 'a metre of the gutter does not run')); }
  return bad;
}
// triangles, near and far, against the plan's table: a rail 18 a row and 2 every 6 m, posts 28 each 4 m, a gutter 10 a row, a kerb 8 a row and 4; and in any square of 640 m.
// A row is one of the road's own there: they stand closer in a bend than on the straight, so a mean over the whole road is too few for a rail round a hairpin
function ceiling(list) {
  const bad = [], tiles = new Map(), put = (x, z, far, n, mat) => { const k = `${Math.floor(x / 640)},${Math.floor(z / 640)}${far ? ' far' : ''}`; if (!tiles.has(k)) tiles.set(k, { n: 0, mats: new Set() }); const t = tiles.get(k); t.n += n; t.mats.add(mat); };
  for (const { road, line, strips, copies } of list) { const a_row = { rail: 18, gutter: 10, kerb: 8, 'kerb, far': 4 }, rowsIn = (q) => { const a = q.sv[0], b = q.sv[q.sv.length - 2]; let n = 1; for (const t of line.closed ? [0, line.length] : [0]) for (const st of line.stations) if (st.s + t > a + 1e-6 && st.s + t < b - 1e-6) n++; return n; }; let rail = 0;
    for (const e of strips) { const tri = e.parts.reduce((a, m) => a + m.index.length / 3, 0), m = e.parts.reduce((a, q) => a + Math.abs(q.sv[q.sv.length - 2] - q.sv[0]), 0); if (e.name === 'rail') rail += m; const most = e.name === 'rail, far' ? 2 / 6 * m : a_row[e.name] ? a_row[e.name] * e.parts.reduce((a, q) => a + rowsIn(q), 0) : 0; if (most && tri > most * 1.1 + 60) bad.push(`${road.name}: ${tri} triangles in ${m.toFixed(0)} m of ${e.name}`); for (const q of e.parts) for (let t = 0; t < q.index.length; t += 3) { const v = 3 * q.index[t]; put(q.position[v], q.position[v + 2], e.seen[1] === Infinity, 1, e.mat); } }
    for (const c of copies) { const tri = c.model.index.length / 3; if (c.name === 'rail post' && c.at.length * tri > 28 / 4 * rail * 1.1 + 60) bad.push(`${road.name}: ${c.at.length * tri} triangles of posts on ${rail.toFixed(0)} m of rail`); for (const p of c.at) put(p.x, p.z, false, tri, c.mat); } }
  for (const [k, t] of tiles) if (t.n > (/far/.test(k) ? 6000 : 50000) || t.mats.size > 3) bad.push(`square ${k}: ${t.n} triangles, ${t.mats.size} materials`);
  bad.tiles = tiles; return bad;
}

for (const w of [slope, real]) {
  const only = (change) => [change(cut(climb(w), { copies: climb(w).copies.map((c) => ({ ...c, at: c.at.map((p) => ({ ...p })) })) }))];
  test(`every post stands on the ground and no kerb or gutter hangs over it, and one post 6 cm up is found, on ${w.name}`, () => { none(feet(w), 'feet'); assert.equal(feet(w, only((o) => { o.copies[0].at[3].y += 0.06; return o; })).length, 1); });
  test(`the rail and the kerb stand at one height over the drawn road, and a rail shifted a row is found, on ${w.name}`, () => {
    none(onRoad(w), 'points'); assert.ok(onRoad(w, only((o) => { const steep = (e) => Math.abs(near(o.line, e.parts[0].sv[0] + 15).grade), [m] = o.strips.filter((e) => e.name === 'rail').sort((a, b) => steep(b) - steep(a))[0].parts, nc = points({ parts: [m] })[0].nc; m.position.copyWithin(0, 3 * nc); return o; })).length > 3);
  });
  test(`pieces meet each other and the bridges with no gap, and 1 cm is found, on ${w.name}`, () => { none(seams(open(w)), 'gaps'); assert.equal(seams(only((o) => { const [m] = o.strips.find((e) => e.name === 'gutter').parts; m.position[m.position.length - 2] += 0.01; return o; })).length, 1); });
  test(`nothing stands on any road's tar, and a gutter 30 cm in is found, on ${w.name}`, () => { none(inLane(w), 'points'); assert.ok(inLane(w, only((o) => { const e = o.strips.find((q) => q.name === 'gutter'), n = o.line.at(e.parts[0].sv[0]).n; for (const m of e.parts) for (let i = 0; i < m.position.length; i += 3) { m.position[i] -= 0.3 * e.side * n[0]; m.position[i + 2] -= 0.3 * e.side * n[1]; } return o; })).length > 3); });
  test(`every fall over 2 m has a rail at its full height, and one cut out is found, on ${w.name}`, () => { none(falls(w), 'falls'); assert.ok(falls(w, only((o) => { const long = o.strips.filter((e) => e.name === 'rail').sort((a, b) => b.parts[0].index.length - a.parts[0].index.length)[0]; o.strips.splice(o.strips.indexOf(long), 1); return o; })).length > 3); });
  test(`every gutter runs down all the way, and one flat metre is found, on ${w.name}`, () => { assert.ok(climb(w).strips.some((e) => e.name === 'gutter')); none(runsDown(open(w)), 'metres'); assert.ok(runsDown(only((o) => { const m = o.strips.find((e) => e.name === 'gutter').parts[1], nc = points({ parts: [m] })[0].nc, s0 = m.sv[2 * 2 * nc]; for (let i = 3; i < m.sv.length / 2 / nc && m.sv[2 * i * nc] < s0 + 2.5; i++) for (let q = 0; q < nc; q++) m.position[3 * (i * nc + q) + 1] = m.position[3 * (2 * nc + q) + 1]; return o; })).length > 0); });
  test(`triangles and draws stay under the table, and posts doubled are found, on ${w.name}`, (t) => { const got = ceiling(open(w)), top = (far) => [...got.tiles].filter(([k]) => /far/.test(k) === far).sort((a, b) => b[1].n - a[1].n)[0]; t.diagnostic(`the fullest square: ${top(false)[1].n} triangles in ${top(false)[1].mats.size} materials near, ${top(true)[1].n} in ${top(true)[1].mats.size} far`); none([...got], 'over'); assert.ok(ceiling(only((o) => { o.copies[0].at.push(...o.copies[0].at); return o; })).length > 0); });
  test(`a kerb stands along the drive and its circles and no other road, closed at both ends, on ${w.name}`, () => { assert.deepEqual(open(w).filter((o) => o.strips.some((e) => e.name === 'kerb')).map((o) => o.road.name).sort(), [...w.kerbs].sort()); for (const o of open(w)) for (const e of o.strips.filter((q) => q.name === 'kerb')) { const P = points(e), a = Math.min(...P.map((p) => p.s)), b = Math.max(...P.map((p) => p.s)); assert.ok(b > a); } });
}

// a rail with a wall right behind it guards nothing. The two may pass each other by a few metres at a wall's ends
function doubled(list) {
  const bad = []; for (const { road, strips, walls } of list) for (const e of strips) { if (!/^rail/.test(e.name)) continue; const own = walls.filter((g) => g.side === e.side).map((g) => { const s = points(g).map((p) => p.s); return [Math.min(...s), Math.max(...s)]; }); for (const p of points(e)) if (p.q === 0 && own.some(([a, b]) => p.s > a + 3.1 && p.s < b - 3.1)) bad.push(say(road, p.s, `a ${e.name} in front of a wall`)); }
  return bad;
}
test('rock and blocks guard a drop on a road cut through rock, and the same road without them is found, on the finished land', () => {
  const rough = open(real).filter((o) => o.road.rough); assert.ok(rough.length > 0); assert.ok(falls(real, rough.map((o) => ({ ...o, rock: [] }))).length > 100);
});
test('no rail stands in front of a wall, and the rail as it would be laid without walls is found, on the finished land', (t) => {
  const o = climb(real), all = Rail.make(o.line, { ...o.spots, walls: [], nets: [] }), long = (r) => r.strips.filter((e) => e.name === 'rail').reduce((a, e) => { const s = points(e).map((p) => p.s); return a + Math.max(...s) - Math.min(...s); }, 0); t.diagnostic(`${long(o).toFixed(0)} m of rail on ${o.road.name}, ${long(all).toFixed(0)} without this rule`);
  none(doubled(open(real)), 'points'); none(doubled(open(slope)), 'points'); assert.ok(doubled([{ ...o, strips: all.strips }]).length > 10);   // over 100 on the road's old line, which ran further between a wall and a drop on one side
});

// the lamps' light on what stands by the road, as the arrays carry it: a flat face at the road's height has the road's own light, a face that looks away hardly any
test('a lamp lights a flat face as it lights the road, a face toward it more, and one that looks away hardly at all', () => {
  const lamps = [{ head: [0, 7.6, 0], power: 1 }], one = (at, n) => Skins.markOf({ name: 'rail post' }, { position: new Float32Array(at), normal: new Float32Array(n), uv: new Float32Array(2) }, lamps)[1];
  for (const x of [0, 5, 18]) assert.ok(Math.abs(one([x, 0, 0], [0, 1, 0]) - 1) < 0.01, `flat at ${x} m: ${one([x, 0, 0], [0, 1, 0])}`);
  assert.ok(one([2.5, 5, 0], [-1, 0, 0]) > 1.5); assert.ok(one([2.5, 0, 0], [1, 0, 0]) <= 0.101); assert.ok(one([0, 9, 0], [0, 1, 0]) <= 0.101); assert.equal(Skins.markOf({ name: 'kerb' }, { position: new Float32Array(3), normal: new Float32Array([0, 1, 0]), uv: new Float32Array(2) })[1], 1);
});

test('a road with a kerb has no rail before its bridge where the land hardly falls, a road without one has', () => {
  const w = { land: { at: () => 0, normalAt: () => [0, 1, 0] }, bridges: [{ road: 'a', over: 'x', from: 80, to: 120, deck: 0.1 }], roads: [], river: null }, rails = (road) => { const line = layLine({ name: 'a', kind: 'paved', w: 8, p: Array.from({ length: 41 }, (_, i) => [5 * i, 0]), ...road }, w); return Rail.make(line, places(line)).strips.filter((e) => e.name === 'rail').length; };
  assert.equal(rails({ kerb: true }), 0); assert.equal(rails({}), 4);
});

test('a rail whose danger is over goes into the ground, and one that must stop where the land still falls ends in a plate', () => {
  const land = { at: (x, z) => (z > 6 && x > 60 && x < 140 ? -5 : 0), normalAt: () => [0, 1, 0] }, w = { land, bridges: [], roads: [], river: null }, line = layLine({ name: 'a', kind: 'paved', w: 8, p: Array.from({ length: 41 }, (_, i) => [5 * i, 0]) }, w), { strips, copies } = Rail.make(line, places(line)), P = points(strips[0]);
  assert.equal(copies.some((c) => c.name === 'rail end'), false); for (const s of [Math.min(...P.map((p) => p.s)), Math.max(...P.map((p) => p.s))]) assert.ok(P.filter((p) => p.s === s).every((p) => p.y < land.at(p.x, p.z)), `the end at ${s}`);
  const all = { ...w, land: { at: (x, z) => (z > 6 ? -5 : 0), normalAt: () => [0, 1, 0] } }, l2 = layLine(line.road, all), r2 = Rail.make(l2, places(l2)); assert.equal(r2.copies.find((c) => c.name === 'rail end').at.length, 2);
});

test('the rock beside a road comes in steps: none of them asks the line more than a thousand things, and it is the rock made at once', (t) => {
  // 900 m across a hillside, the land over one edge all along and falling from the other: rock by the tar, rock and rubble at the drop, stones in the bays
  const w = { land: { at: (x, z) => 0.6 * z, normalAt: () => [0, 1, 0] }, bridges: [], roads: [], river: null }, line = layLine({ name: 'a', kind: 'paved', w: 8, wall: true, rough: true, p: Array.from({ length: 181 }, (_, i) => [5 * i, 30 * Math.sin(i / 12)]) }, w), spots = places(line);
  let asked = 0, most = 0, s; const counted = (f) => f && ((...a) => { asked++; return f(...a); }), through = (g) => { let q; do q = g.next(); while (!q.done); return q.value; }, tools = { land: w.land, rock: through(Wall.rock(line, spots)) }, steps = Broken.making({ ...line, at: counted(line.at), bend: counted(line.bend), point: counted(line.point), ground: counted(line.ground) }, spots, tools);   // the tools as the hub hands them, the rock over the walls worked out before
  do { asked = 0; s = steps.next(); most = Math.max(most, asked); } while (!s.done);
  t.diagnostic(`the most the line is asked in one step: ${most}`); assert.ok(s.value.strips.length >= 4, `${s.value.strips.map((e) => e.name)}`); assert.ok(most <= 1000, `${most} in one step`);
  assert.deepEqual(s.value, Broken.make(line, spots, tools));
});
