// hub-network.test.js: node --test app/test/hub-network.test.js
// THE NETWORK (app/home/world/outside/network.js): the roads, river, ditches, flat ground and bridges the land is cut to. The lines alone are judged here,
// never the baked land. Every rule is a function that returns what is wrong, so each test also plants one fault and sees it named.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path'), url = require('url');
const from = (f) => import(url.pathToFileURL(path.join(__dirname, '../home/world', f)));
let N, K, YARDS; test.before(async () => { ({ YARDS } = await from('hub/roads_yards.js')); N = await from('outside/network.js'); K = await from('areas/plan.js'); });
const copy = (o) => JSON.parse(JSON.stringify(o)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), road = (list, name) => list.find((r) => r.name === name);

// ---- the rules ----
const FORM = { ROADS: ['name', 'kind', 'w', 'p'], FLATS: ['name', 'x', 'z', 'heading', 'w', 'd', 'y', 'blend'], BRIDGES: ['road', 'over', 'at', 'from', 'to', 'deck'], DITCHES: ['road', 'p', 'w'] };
function form(net) {
  const bad = [], sound = (v) => (Array.isArray(v) ? v.every(sound) : typeof v !== 'number' || Number.isFinite(v));
  for (const [k, keys] of Object.entries(FORM)) for (const o of net[k]) { for (const q of keys) if (o[q] === undefined || o[q] === null) bad.push(`${k} ${o.name || o.road}: no ${q}`); for (const v of Object.values(o)) if (!sound(v)) bad.push(`${k} ${o.name || o.road}: not a number`); }
  for (const r of net.ROADS) { if (!['paved', 'dirt'].includes(r.kind)) bad.push(`${r.name}: kind ${r.kind}`); if (r.y && r.y.length !== r.p.length) bad.push(`${r.name}: ${r.y.length} heights for ${r.p.length} points`);
    for (let i = 1; i < r.p.length; i++) { const d = dist(r.p[i], r.p[i - 1]); if (!(d > 0.01 && d <= 20)) { bad.push(`${r.name}: points ${d.toFixed(1)} m apart at ${i}`); break; } } }
  for (const k of ['half', 'bed', 'valley']) if (net.RIVER[k].length !== net.RIVER.p.length || !net.RIVER[k].every((v) => v > 0)) bad.push(`river: ${k}`);
  return bad;
}
const steep = (roads) => roads.filter((r) => r.y).flatMap((r) => { let worst = 0; for (let i = 1; i < r.p.length; i++) worst = Math.max(worst, Math.abs(r.y[i] - r.y[i - 1]) / dist(r.p[i], r.p[i - 1])); return worst > 0.09 ? [`${r.name}: ${(worst * 100).toFixed(1)} %`] : []; });
// the radius a car turns, over some 12 m of the road each way, so a point a hair out of line is not a corner
function tight(roads) {
  return roads.flatMap((r) => { const s = N.runs(r.p), n = r.p.length, find = (i, go) => { let j = i; while (j > 0 && j < n - 1 && Math.abs(s[j] - s[i]) < 8) j += go; return j; }; let least = Infinity, where = 0;
    for (let i = 1; i < n - 1; i++) { const a = r.p[find(i, -1)], b = r.p[i], c = r.p[find(i, 1)], A = dist(b, c), B = dist(a, c), C = dist(a, b), area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2, R = area < 1e-6 ? Infinity : A * B * C / (4 * area); if (R < least) { least = R; where = i; } }
    return least < 15 ? [`${r.name}: ${least.toFixed(1)} m at ${r.p[where].map(Math.round)}`] : []; });
}
const falls = (p, h, name) => { for (let i = 1; i < p.length; i++) if (!(p[i][h] < p[i - 1][h])) return [`${name}: does not fall at point ${i}`]; return []; };
const flat2 = (river) => river.p.map((q) => [q[0], q[2]]);
function unbridged(net) { return net.ROADS.flatMap((r) => N.crossings(r.p, flat2(net.RIVER)).filter((c) => !net.BRIDGES.some((b) => b.road === r.name && b.from < c.s && c.s < b.to && dist(b.at, c.at) < 2)).map((c) => `${r.name}: no bridge at ${c.at.map(Math.round)}`)); }
function wetMiddle(net) {   // down the middle of the drive every metre, from the round place to the gate: road under it, and no water but under the bridge
  const bad = [], d = road(net.ROADS, 'the drive'), s = N.runs(d.p), w = flat2(net.RIVER), b = net.BRIDGES.find((q) => q.road === 'the drive'), a = 105 * Math.PI / 180;
  for (let m = N.DRIVE.from; m <= N.DRIVE.from + s[s.length - 1]; m++) { const q = [m * Math.cos(a), m * Math.sin(a)], off = Math.min(...d.p.map((p) => dist(p, q))); if (off > 2) { bad.push(`no road ${m} m out`); break; }
    const near = w.reduce((k, v, i) => (dist(v, q) < dist(w[k], q) ? i : k), 0); if (dist(w[near], q) < net.RIVER.half[near] && !(b && m - N.DRIVE.from > b.from && m - N.DRIVE.from < b.to)) { bad.push(`water ${m} m out`); break; } }
  if (net.DRIVE.fountain.half < net.DRIVE.w / 2 + 0.9) bad.push(`the fountain's pool begins ${net.DRIVE.fountain.half} m from the middle of a road ${net.DRIVE.w} m wide`);   // its wall stands in the 0.9
  return bad;
}
// a box on the ground as points 6 m apart: enough to find any road, river or place it reaches
const inBox = (f, x, z, m = 0) => { const h = f.heading * Math.PI / 180, dx = x - f.x, dz = z - f.z, along = dx * Math.cos(h) + dz * Math.sin(h), across = dx * Math.sin(h) - dz * Math.cos(h); return Math.abs(across) < f.w / 2 + m && Math.abs(along) < f.d / 2 + m; };
const SERVES = { town: ['the town\'s main street', 'down the river'], lookout: ['the mountain road'] };   // the roads that are meant to run into a flat
function overlaps(net) {
  const bad = [], w = flat2(net.RIVER);
  for (const f of net.FLATS) {
    for (const r of net.ROADS) if (!(SERVES[f.name] || []).includes(r.name) && !r.name.startsWith(f.name + ', ') && r.p.some((q) => inBox(f, ...q, r.w / 2))) bad.push(`${f.name} lies on ${r.name}`);
    if (w.some((q, i) => inBox(f, ...q, net.RIVER.half[i]))) bad.push(`${f.name} lies in the river`);
    for (const g of net.FLATS) if (g !== f && f.name < g.name) for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) { const h = f.heading * Math.PI / 180, a = i / 20 * f.d, c = j / 20 * f.w; if (inBox(g, f.x + a * Math.cos(h) + c * Math.sin(h), f.z + a * Math.sin(h) - c * Math.cos(h))) { bad.push(`${f.name} lies on ${g.name}`); i = j = 99; } }
    for (const [name, p] of Object.entries(K.AREAS)) { const F = p.footprint; let hit = false; for (let i = -12; i <= 12 && !hit; i++) for (let j = -12; j <= 12 && !hit; j++) { const h = f.heading * Math.PI / 180, a = i / 24 * f.d, c = j / 24 * f.w, [lx, lz] = K.toLocal(p, f.x + a * Math.cos(h) + c * Math.sin(h), f.z + a * Math.sin(h) - c * Math.cos(h)); hit = F.r ? Math.hypot(lx, lz) < F.r : Math.abs(lx - (F.cx || 0)) < F.w / 2 && Math.abs(lz - (F.cz || 0)) < F.d / 2; } if (hit) bad.push(`${f.name} lies on the ${name}`); }
  }
  return bad;
}
// two stretches of one road side by side must leave the ground room to climb from one to the other: at most 3 up to 1 across, outside a bed 13.5 m wide
function crowded(r) {
  const s = N.runs(r.p); let worst = 0, where = 0;
  for (let i = 0; i < r.p.length; i += 2) for (let j = i + 1; j < r.p.length; j += 2) { if (s[j] - s[i] < 75) continue; const d = dist(r.p[i], r.p[j]); if (d > 75) continue; const over = Math.abs(r.y[j] - r.y[i]) - 3 * (d - 13.5); if (over > worst) { worst = over; where = i; } }
  return worst > 0 ? [`${r.name}: ${worst.toFixed(0)} m too steep between two legs at ${r.p[where].map(Math.round)}`] : [];
}
// (a place whose yard is one with its road has its mouths there: hub-yards.test.js)
// a flat nobody can drive on to and off again: fewer than two roads end on it (one may pass far below the lookout), or it is to lie beside a road and that one does not pass within 20 m; and a road that begins on no other road
function shut(net) {
  const bad = []; for (const f of net.FLATS) { const on = net.ROADS.filter((r) => (f.name === 'town' ? r.p : [r.p[0], r.p[r.p.length - 1]]).some((q) => inBox(f, ...q))), next = f.beside && net.ROADS.some((r) => r.name === f.beside && r.p.some((q) => inBox(f, ...q, r.w / 2 + 20))), need = next || YARDS[f.name] ? 0 : 2; if (on.length < need) bad.push(`${f.name}: ${on.length} ways in`); }
  for (const r of net.ROADS.filter((q) => / way in$/.test(q.name))) if (!net.ROADS.some((o) => o !== r && o.p.some((q) => dist(q, r.p[0]) < o.w / 2 + 6))) bad.push(`${r.name}: begins on no road`);
  return bad;
}
const net = () => ({ ROADS: copy(N.ROADS), RIVER: copy(N.RIVER), DITCHES: copy(N.DITCHES), FLATS: copy(N.FLATS), BRIDGES: copy(N.BRIDGES), DRIVE: copy(N.DRIVE) });

// ---- the network as it is, and one fault for each rule ----
test('every entry has the form the land tool reads, and an odd kind or a missing height is named', () => {
  assert.deepEqual(form(net()), []);
  const a = net(); a.ROADS[3].kind = 'gravel'; road(a.ROADS, 'the mountain road').y.pop(); assert.equal(form(a).length, 2);
});
test('no road with heights of its own is steeper than 9 %, and a 10 % stretch is found', () => {
  assert.deepEqual(steep(N.ROADS), []);
  const a = net(), r = road(a.ROADS, 'the mountain road'); for (let i = 201; i < r.y.length; i++) r.y[i] += 0.1 * dist(r.p[200], r.p[201]); assert.match(steep(a.ROADS).join(), /mountain road: 1\d/);
});
test('no road turns tighter than 15 m, and a turn of 13 m is found', () => {
  assert.deepEqual(tight(N.ROADS), []);
  const a = net(); a.ROADS.push({ name: 'planted', kind: 'dirt', w: 6, p: Array.from({ length: 21 }, (_, i) => [13 * Math.cos(i / 20 * Math.PI), 13 * Math.sin(i / 20 * Math.PI)]) }); assert.match(tight(a.ROADS).join(), /planted: 13/);
});
test('the legs of the mountain road leave room for rock between them, and one leg moved toward its neighbour is found', () => {
  const r = road(net().ROADS, 'the mountain road'); assert.deepEqual(crowded(r), []);
  const s = N.runs(r.p), top = N.MESA.fall; r.p = r.p.map((q, i) => { if (Math.abs(s[i] - 1855) > 75) return q; const k = 1 - 30 / dist(q, top); return top.map((c, j) => c + (q[j] - c) * k); }); assert.match(crowded(r).join(), /too steep/);   // the third leg on the fall of rock, 30 m further up it
});
test('the river falls at every point, and one flat metre is found', () => {
  assert.deepEqual(falls(N.RIVER.p, 1, 'river'), []);
  const a = net(); a.RIVER.p[90][1] = a.RIVER.p[89][1]; assert.deepEqual(falls(a.RIVER.p, 1, 'river'), ['river: does not fall at point 90']);
});
test('every ditch falls all the way and ends at the water, above its level, and one flat metre is found', () => {
  assert.ok(N.DITCHES.length > 4); const w = flat2(N.RIVER);
  for (const d of N.DITCHES) { assert.deepEqual(falls(d.p, 1, d.road), []); const e = d.p[d.p.length - 1], i = w.reduce((k, v, j) => (dist(v, [e[0], e[2]]) < dist(w[k], [e[0], e[2]]) ? j : k), 0); assert.ok(dist(w[i], [e[0], e[2]]) < N.RIVER.half[i] + 3, `${d.road}: ends ${dist(w[i], [e[0], e[2]]).toFixed(0)} m from the water`); assert.ok(e[1] >= N.RIVER.p[i][1] && e[1] < N.RIVER.p[i][1] + 0.6); }
  const a = net(); a.DITCHES[0].p[5][1] = a.DITCHES[0].p[4][1]; assert.equal(falls(a.DITCHES[0].p, 1, 'x').length, 1);
});
test('every place a road meets the river has a bridge, and one taken away is missed', () => {
  assert.deepEqual(unbridged(net()), []); assert.ok(N.BRIDGES.length >= 4);
  const a = net(); a.BRIDGES.splice(1, 1); assert.equal(unbridged(a).length, 1);
});
test('the solar tower\'s paved way runs level with its plain out to the main road, with the river on the far side of that', () => {
  const T = K.AREAS.solartower, r = road(N.ROADS, 'the tower way'), ends = [r.p[0], r.p[r.p.length - 1]].map((q) => dist(q, [T.x, T.z])); assert.ok(ends[0] < 140 && ends[1] > 1424, `${ends}`);
  assert.deepEqual(N.BRIDGES.filter((q) => q.road === 'the tower way'), []); r.p.forEach((q, i) => { if (dist(q, r.p[r.p.length - 1]) > 50) assert.ok(Math.abs(r.y[i] - T.y - 0.15) < 1e-9, `${r.y[i]} at ${q}`); });
});
test('the middle of the drive is road from the round place to the gate, never water, and a river or a pool laid in it is found', () => {
  assert.deepEqual(wetMiddle(net()), []);
  const a = net(), q = a.RIVER.p[60]; q[0] = 200 * Math.cos(105 * Math.PI / 180); q[2] = 200 * Math.sin(105 * Math.PI / 180); assert.match(wetMiddle(a).join(), /water/);
  const b = net(); b.DRIVE.fountain.half = 5.9; assert.match(wetMiddle(b).join(), /pool begins 5.9 m/);
});
test('round the fountain the circle and the drive stand at one height where they meet', () => {
  const c = road(N.ROADS, 'round the fountain'), d = road(N.ROADS, 'the drive'); let met = 0;
  c.p.forEach((q, i) => d.p.forEach((v, j) => { if (dist(q, v) < N.DRIVE.w / 2) { met++; assert.ok(Math.abs(c.y[i] - d.y[j]) < 0.03, `${(c.y[i] - d.y[j]).toFixed(2)} m`); } })); assert.ok(met > 4);
});
test('no flat ground lies on a road, the river, another flat or one of the nine places, and a motel in the road is found', () => {
  assert.deepEqual(overlaps(net()), []);
  const a = net(), m = a.FLATS.find((f) => f.name === 'motel'), r = road(a.ROADS, 'rim road').p[40]; m.x = r[0]; m.z = r[1]; assert.match(overlaps(a).join(), /motel lies on rim road/);
});
test('every flat can be driven on to, and one with a way in taken away is found', () => {
  assert.deepEqual(shut(net()), []);
  const a = net(); a.FLATS.push({ name: 'planted', x: 5000, z: 5000, heading: 0, w: 40, d: 40, y: 0, blend: 10 }); assert.deepEqual(shut(a), ['planted: 0 ways in']);
  const b = net(); road(b.ROADS, 'the mountain road').p.splice(-20); assert.deepEqual(shut(b), ['lookout: 1 ways in']);
});
test('every car park holds two rows of bays for the widest cars with the lane between, and one cut for road cars is found', () => {
  const need = 2 * N.BAY[1] + N.ROW, small = (list) => list.filter((f) => f.d < need || f.w < 6 * N.BAY[0]).map((f) => f.name);
  assert.ok(N.BAY[0] >= 4.2 && N.BAY[1] >= 6.9 && N.ROW >= 7); assert.deepEqual(small(N.FLATS), []);
  assert.deepEqual(small([{ name: 'planted', w: 60, d: 16 }]), ['planted']);
});
test('the old track begins at the round place, so no two roads lie on the same ground', () => {
  const t = road(N.ROADS, 'gate track').p, near = dist(t[0], N.DRIVE.round.at); assert.ok(near > 10 && near < 32, `${near.toFixed(0)} m from its middle`);
  assert.ok(Math.min(...t.slice(3).map((q) => dist(q, N.DRIVE.round.at))) > N.DRIVE.round.r);
});

// where one road leaves another along its side, their tars lie on one another for some way: there they have one height, or one of them hangs in the air over the other. A joint on a slope is let off
// (the nearest point of a climbing road is a little further on), and so is a bridge
const HANGS = 0.8;   // m
function hanging(rows) {
  const S = 40, at = (v) => Math.floor(v / S), by = new Map(), bad = [], high = rows.filter((r) => r.y); for (const r of high) r.p.forEach(([x, z], i) => { const k = `${at(x)},${at(z)}`; if (!by.has(k)) by.set(k, []); by.get(k).push([r, i]); });
  for (const r of high) { const s = N.runs(r.p), told = new Set(); r.p.forEach(([x, z], i) => { if (N.BRIDGES.some((b) => b.road === r.name && s[i] > b.from - 4 && s[i] < b.to + 4)) return; const best = new Map(); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [q, j] of by.get(`${at(x) + a},${at(z) + b}`) || []) { if (q === r) continue; const d = Math.hypot(q.p[j][0] - x, q.p[j][1] - z); if (!best.has(q) || d < best.get(q)[0]) best.set(q, [d, q.y[j]]); }
    for (const [q, [d, y]] of best) if (d < (r.w + q.w) / 2 && r.y[i] - y > HANGS && !told.has(q)) { told.add(q); bad.push(`${r.name}, ${s[i].toFixed(0)} m along: ${(r.y[i] - y).toFixed(1)} m over ${q.name}`); } }); }
  return bad;
}
test('where two roads lie on one another they have one height, and one that hangs over the other is found', () => {
  assert.deepEqual(hanging(N.ROADS), []);
  const up = N.ROADS.map((r) => (r.name === 'the shelf road' ? { ...r, y: r.y.map((y, i) => y + Math.min(3, i * 0.2)) } : r)); assert.match(hanging(up)[0], /^the shelf road, \d+ m along: .* over behind the solar farm, east arm$/);
});
