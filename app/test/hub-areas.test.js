// hub-areas.test.js: node --test app/test/hub-areas.test.js. The plan of the map (app/home/world/areas/plan.js, links.js), the ground cut to it (the baked land) and the
// loader that brings the areas in (areas/index.js). How any of it looks is seen in stills.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../home/world/areas/plan.js'), K = require('../home/world/areas/links.js'), I = require('../home/world/areas/index.js'), N = require('../home/world/outside/network.js'), { ringAt } = require('../home/world/outside/ring_line.js');

const land = require('./landfile.js').openedLand();
const A = P.AREAS, all = P.NAMES.map((n) => A[n]);
// metres between two footprints: negative where one reaches into the other
const between = (a, b) => { let m = Infinity; for (const [p, q] of [[a, b], [b, a]]) for (const pt of P.outline(p, 80)) m = Math.min(m, P.outside(q.footprint, ...P.toLocal(q, ...pt))); return m; };
const inPad = (q, n = 6) => { const out = [], m = q.cut ? 9 : 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = i / n * 2 - 1, v = j / n * 2 - 1; if (q.r) { if (Math.hypot(u, v) <= 1) out.push([q.x + u * (q.r - m), q.z + v * (q.r - m)]); } else out.push([q.x + u * (q.w / 2 - m), q.z + v * (q.d / 2 - m)]); } return out; };

test('the plan holds the nine areas, each with a place, a heading, a reason and known neighbours', () => {
  assert.deepEqual([...P.NAMES].sort(), ['base', 'cave', 'cliffs', 'dam', 'farms', 'grandstand', 'nuclear', 'solarfarm', 'solartower']); assert.deepEqual(Object.keys(A).sort(), [...P.NAMES].sort());
  for (const a of all) { for (const k of ['x', 'z', 'y', 'heading', 'swap']) assert.ok(Number.isFinite(a[k]), `${a.name}.${k}`); assert.ok(a.why.length > 40, `${a.name} says why`); assert.ok(a.neighbours.length && a.neighbours.every((n) => A[n]), `${a.name}'s neighbours`); }
});

test('no two footprints overlap, and there is air between them', () => {
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const d = between(all[i], all[j]); assert.ok(d > 120, `${all[i].name} and ${all[j].name}: ${d.toFixed(0)} m`); }
});

test('no area reaches into the ground kept clear round the hub, or off the land', () => {
  for (const a of all) for (const q of P.outline(a)) { const r = Math.hypot(...q); assert.ok(r > P.CLEAR_R + 40 && r < P.MAP_R, `${a.name} at ${r.toFixed(0)} m`); }
});

// the clear ground holds the drive, the roads along the river, the town, the flats by the rim road and that road's own inner bends, each let through by name in the network file; a road to a place begins on the rim road and never runs inside it
test('only the roads the network lets, one power line and the aqueduct cross the clear ground', () => {
  const within = (p) => p.some((q) => Math.hypot(q[0], q[q.length - 1]) < P.CLEAR_R), cross = [...K.ROADS, ...K.LINES].filter((r) => within(r.p)), names = cross.map((r) => r.name);
  for (const n of ['the drive', 'gate track', 'up the river', 'down the river', 'the town\'s main street', 'substation to hub']) assert.ok(names.includes(n), n); for (const r of K.ROADS.filter((v) => /^(to the|the narrow way|behind the stands|the mountain road)/.test(v.name))) for (const [x, z] of r.p) assert.ok(Math.hypot(x, z) > Math.hypot(...ringAt(Math.atan2(z, x) * 180 / Math.PI)) - 1, `${r.name} inside the ring at ${x.toFixed(0)}, ${z.toFixed(0)}`); assert.ok(cross.every((r) => r.crosses)); assert.ok(within(K.AQUEDUCT.p) && K.AQUEDUCT.crosses); assert.ok(!within(K.PIPE.p));
});

test('every pad is level, at the height the plan gives it', () => {
  for (const a of all) for (const q of a.pads) for (const [x, z] of inPad(q)) {
    // the river runs down the side of the solar tower's plain, inside its edge, and begins at the end of the dam's yard; what stands in that strip is moved
    if (['solartower', 'dam'].includes(a.name) && N.RIVER.p.some((r, i) => Math.hypot(r[0] - P.toWorld(a, x, z)[0], r[2] - P.toWorld(a, x, z)[1]) < N.RIVER.half[i] + (a.name === 'dam' ? 8 : 1.4 * N.RIVER.valley[i]))) continue;
    if ((a.basins || []).some((b) => P.outside(b, x, z) < 6) || (a.butte && P.outside({ x: 0, z: -70, w: a.butte.w + 140, d: a.butte.d + 140 }, x, z) < 0) || (a.shelf && z < 2)) continue;
    const [wx, wz] = P.toWorld(a, x, z), y = land.at(wx, wz); assert.ok(Math.abs(y - q.y) < 0.35, `${a.name}: ${y.toFixed(2)} m at own ${x.toFixed(0)}, ${z.toFixed(0)}, ${q.y} asked`); }
});

test('the areas stand at heights of their own', () => { const y = all.map((a) => a.y); assert.equal(new Set(y).size, y.length, y.join(' ')); });

test('the farms climb in steps on both sides, and the road between them does not', () => {
  const f = A.farms, T = f.terraces, h = (x, z) => land.at(...P.toWorld(f, x, z)); for (const side of [-1, 1]) { const rise = h(side * (T.to - 6), 0) - h(side * 40, 0); assert.ok(rise > 0.8 * T.steps * T.rise && rise < 1.2 * T.steps * T.rise, `${rise.toFixed(1)} m`); }
  assert.ok(Math.abs(h(16, 100) - h(16, -100)) < 8);
});

test('there is rock over each mouth and open ground before it', () => {
  for (const a of [A.cave, A.cliffs]) { for (const u of [-0.4, 0, 0.4]) { const over = land.at(...P.toWorld(a, u * a.opening.w, -16)), front = land.at(...P.toWorld(a, u * a.opening.w, 8)); assert.ok(over - a.y > a.opening.h + 8, `${a.name}: ${over.toFixed(0)} m over it`); assert.ok(Math.abs(front - a.y) < 1, `${a.name}: ${front.toFixed(1)} m before it`); } }
});

test('the lake lies in rock on every side but the dam\'s', () => {
  const d = A.dam; for (const arm of P.LAKE.arms) arm.p.forEach(([x, z]) => assert.ok(land.at(x, z) < P.LAKE.level - 5, `no water at ${x.toFixed(0)}, ${z.toFixed(0)}`));
  // flood from the lake's middle over everything lower than the water: it must stop before the map does, once the dam's line is closed
  const cell = 20, seen = new Set(), key = (i, j) => i * 10000 + j, q = [P.LAKE.arms[0].p[1].map((v) => Math.round(v / cell))]; seen.add(key(...q[0]));
  while (q.length) { const [i, j] = q.pop(); assert.ok(seen.size < 12000, 'the lake runs out'); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = (i + a) * cell, z = (j + b) * cell, k = key(i + a, j + b); if (seen.has(k) || land.at(x, z) > P.LAKE.level || P.toLocal(d, x, z)[1] > -10) continue; seen.add(k); q.push([i + a, j + b]); } }
});

test('the aqueduct falls all the way and leaves room to drive under it on the open ground', () => {
  const p = K.AQUEDUCT.p; for (let i = 1; i < p.length; i++) assert.ok(p[i][1] < p[i - 1][1]);
  for (const [x, y, z] of p.slice(1)) assert.ok(y - land.at(x, z) > 8, `${(y - land.at(x, z)).toFixed(1)} m at ${Math.hypot(x, z).toFixed(0)} m out`);
});

test('no road is too steep for its kind', () => {
  // a road with heights of its own is held to them in hub-network.test.js; under a bridge the ground is a river's, not a road's
  for (const r of K.ROADS) { if (r.y || N.BRIDGES.some((b) => b.road === r.name)) continue; const lim = r.w < 5 ? 0.2 : 0.13; let run = 0, a = r.p[0], ya = land.at(...a); for (let i = 1; i < r.p.length; i++) { run += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]); if (run < 40) continue; const y = land.at(...r.p[i]); assert.ok(Math.abs(y - ya) / run < lim, `${r.name}: ${(100 * Math.abs(y - ya) / run).toFixed(0)} % near ${r.p[i].map((v) => v.toFixed(0))}`); run = 0; ya = y; } }
});

// what the plan says is seen from the hub is: the share of points across a thing, `up` m over its ground, that a line from the gate's height reaches over the land
const seen = (pts) => pts.filter(([x, y, z]) => { const d = Math.hypot(x, z), n = Math.ceil(d / 12); for (let i = Math.ceil(120 / 12); i < n - 5; i++) { const t = i / n; if (land.at(x * t, z * t) > 6 + (y - 6) * t) return false; } return true; }).length / pts.length;
const across = (a, w, up, z = 0) => Array.from({ length: 21 }, (_, i) => { const [x, q] = P.toWorld(a, (i / 20 - 0.5) * w, z); return [x, a.y + up, q]; });
test('from the hub the dam, the stands, the dwellings, the tower, both other plants and the far city are in view, and the base and the cave are not', () => {
  const s = { dam: seen(across(A.dam, 180, 90)), grandstand: seen(across(A.grandstand, 340, 60, 40)), cliffs: seen(across(A.cliffs, 180, 25, 6)), solartower: seen(across(A.solartower, 14, 180)), farms: seen([...across(A.farms, 740, 45)]), nuclear: seen(across(A.nuclear, 900, 55)), solarfarm: seen(across(A.solarfarm, 1500, 5, 560)), city: seen(across({ ...P.FAR_CITY, heading: P.FAR_CITY.bearing - 180 }, 300, 330)) };
  for (const [n, least] of Object.entries({ dam: 0.8, grandstand: 0.7, cliffs: 0.9, solartower: 1, farms: 0.5, nuclear: 0.3, solarfarm: 0.15, city: 0.5 })) assert.ok(s[n] >= least, `${n}: ${(100 * s[n]).toFixed(0)} % in view`);
  assert.equal(seen(across(A.base, 2600, 30)), 0); assert.equal(seen(across(A.cave, 100, 20, 4)), 0);
});

test('own metres and world metres turn into each other, and +z is the way the area faces', () => {
  for (const a of all) { const [x, z] = P.toLocal(a, ...P.toWorld(a, 37, -81)); assert.ok(Math.abs(x - 37) < 1e-6 && Math.abs(z + 81) < 1e-6); const [u, v] = P.toWorld(a, 0, 1); assert.ok(Math.abs(Math.atan2(v - a.z, u - a.x) - Math.atan2(Math.sin(a.heading * Math.PI / 180), Math.cos(a.heading * Math.PI / 180))) < 1e-6); }
});

// ---- the loader, with stand-ins for three's objects ----
class Obj { constructor() { this.isObject3D = true; this.children = []; this.visible = true; this.position = { set: (...p) => { this.p = p; } }; this.rotation = { set: () => {} }; this.matrixWorld = this; } add(o) { this.children.push(o); o.parent = this; } removeFromParent() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); } updateMatrixWorld() {} }
class V3 { set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } applyMatrix4(o) { this.x = o.p[0]; return this; } setFromMatrixPosition(m) { this.x = m.eye; return this; } distanceTo(o) { return Math.abs(this.x - o.x); } }
const place = { x: 0, y: 0, z: 0, heading: 90, swap: 100, footprint: { r: 10 } };
const start = (mods, extra = {}) => { const parent = new Obj(), compiled = []; const h = I.loadAreas({ ctx: { THREE: { Vector3: V3 }, sun: () => ({}), breathe: async () => {}, others: {} }, parent, compile: async (o) => { compiled.push(o); }, order: Object.keys(mods), plan: Object.fromEntries(Object.keys(mods).map((n) => [n, place])), modules: Object.fromEntries(Object.entries(mods).map(([n, b]) => [n, async () => ({ build: b })])), ...extra }); return { h, parent, compiled, cam: (x) => ({ matrixWorld: { eye: x } }) }; };

test('the power lines come in by themselves beside the nine, and either stands without the plant or the plant without them', async (t) => {
  t.mock.method(console, 'error', () => {}); assert.deepEqual([...I.ORDER].sort(), [...P.NAMES, ...Object.keys(P.BESIDE)].sort()); assert.ok(!P.NAMES.includes('lines') && !A.lines); const b = P.BESIDE.lines; assert.deepEqual([b.x, b.y, b.z, P.yawOf(b)], [0, 0, 0, 0], 'it stands in the world\'s own metres');
  const good = async () => ({ group: new Obj() }), bad = async () => { throw new Error('no'); }, only = (l, n) => ({ order: I.ORDER.filter((x) => x === 'lines' || x === 'nuclear'), plan: undefined, modules: { lines: async () => ({ build: l }), nuclear: async () => ({ build: n }) } });
  for (const [l, n, want] of [[good, bad, 'lines'], [bad, good, 'nuclear']]) { const { h } = start({}, only(l, n)); await h.done; assert.deepEqual(Object.keys(h.areas), [want]); }
});

test('an area that throws is left out with an error that names it, and the next one still comes in', async (t) => {
  const err = t.mock.method(console, 'error', () => {}), { h, parent } = start({ bad: async () => { throw new Error('no such rock'); }, empty: async () => ({}), good: async () => ({ group: new Obj() }) }); await h.done;
  assert.equal(parent.children.length, 1); assert.deepEqual(Object.keys(h.info().failed), ['bad', 'empty']); assert.match(String(err.mock.calls[0].arguments[0]), /"bad".*no such rock/s);
});

test('the next place is made while the one before it waits for its shaders, no more than one ahead, and they are shown in their order', async () => {
  const log = [], waits = [], make = (n) => async () => { log.push(`make ${n}`); const group = new Obj(); group.n = n; return { group }; }, turn = () => new Promise((r) => setTimeout(r, 5));
  const { h, parent } = start({ a: make('a'), b: make('b'), c: make('c') }, { compile: (o) => new Promise((r) => { log.push(`shaders ${o.n}`); waits.push(r); }) });
  await turn(); assert.deepEqual(log, ['make a', 'shaders a', 'make b']); assert.equal(parent.children.length, 0);
  waits.shift()(); await turn(); assert.deepEqual(log.slice(3), ['shaders b', 'make c']); assert.deepEqual(parent.children.map((o) => o.n), ['a']);
  waits.shift()(); await turn(); waits.shift()(); await h.done; assert.deepEqual(parent.children.map((o) => o.n), ['a', 'b', 'c']);
});

test('what stood in for a place is told to go in the moment the place is shown, and never if it fails', async (t) => {
  t.mock.method(console, 'error', () => {}); const log = [], waits = [], turn = () => new Promise((r) => setTimeout(r, 5)), one = (n) => async () => { const group = new Obj(); group.n = n; return { group, shown: () => log.push([n, parent.children.map((o) => o.n)]) }; };
  const { h, parent } = start({ good: one('good'), bad: one('bad') }, { compile: (o) => new Promise((r, no) => { waits.push(o.n === 'bad' ? () => no(new Error('no such look')) : r); }) });
  await turn(); assert.deepEqual(log, [], 'not while its shaders are built'); waits.shift()(); await turn(); waits.shift()(); await h.done; assert.deepEqual(log, [['good', ['good']]]);
});

test('so many places as the page allows wait for their shaders side by side, and not one more is made to wait', async () => {
  const log = [], waits = {}, make = (n) => async () => { log.push(`make ${n}`); const group = new Obj(); group.n = n; return { group }; }, turn = () => new Promise((r) => setTimeout(r, 5)), ctx = { THREE: { Vector3: V3 }, sun: () => ({}), breathe: async () => {}, others: {}, side: () => 2 };
  const { h, parent } = start({ a: make('a'), b: make('b'), c: make('c'), d: make('d') }, { ctx, compile: (o) => new Promise((r) => { log.push(`shaders ${o.n}`); waits[o.n] = r; }) });
  await turn(); assert.deepEqual(log, ['make a', 'shaders a', 'make b', 'shaders b', 'make c']);
  waits.b(); await turn(); assert.deepEqual(log.slice(5), ['shaders c', 'make d']); assert.deepEqual(parent.children.map((o) => o.n), ['b'], 'the one that is ready is shown, whoever still waits');
  waits.a(); await turn(); waits.c(); waits.d(); await h.done; assert.deepEqual(parent.children.map((o) => o.n).sort(), ['a', 'b', 'c', 'd']);
});

test('while he moves no place is made ahead', async () => {
  const log = [], waits = [], make = (n) => async () => { log.push(`make ${n}`); return { group: new Obj() }; }, turn = () => new Promise((r) => setTimeout(r, 5)), ctx = { THREE: { Vector3: V3 }, sun: () => ({}), breathe: async () => {}, others: {}, ahead: () => false };
  const { h } = start({ a: make('a'), b: make('b') }, { ctx, compile: () => new Promise((r) => { waits.push(r); }) });
  await turn(); assert.deepEqual(log, ['make a']); waits.shift()(); await turn(); assert.deepEqual(log, ['make a', 'make b']); waits.shift()(); await h.done;
});

test('a place whose shaders fail is freed and left out, and the one made meanwhile still comes in', async (t) => {
  t.mock.method(console, 'error', () => {}); let freed = 0; const bad = new Obj(), { h, parent } = start({ bad: async () => ({ group: bad, dispose: () => { freed++; } }), good: async () => ({ group: new Obj() }) }, { compile: async (o) => { if (o === bad) throw new Error('no such look'); } });
  await h.done; assert.equal(freed, 1); assert.equal(parent.children.length, 1); assert.deepEqual(Object.keys(h.info().failed), ['bad']);
});

test('the full version is asked for only as the eye comes near, and shown only once it is ready', async () => {
  let asked = 0; const far = new Obj(), near = new Obj(), { h, cam } = start({ a: async () => ({ group: new Obj(), far, near: async () => { asked++; return near; } }) }); await h.done;
  h.tick(0.01, cam(500)); assert.equal(asked, 0); assert.ok(far.visible); h.tick(0.01, cam(90)); assert.equal(asked, 1); assert.ok(far.visible, 'the far one stays meanwhile');
  await h.settled(); h.tick(0.01, cam(90)); assert.ok(near.visible && !far.visible); h.tick(0.01, cam(105)); assert.ok(near.visible, 'a little past the line it stays'); h.tick(0.01, cam(120)); assert.ok(far.visible && !near.visible);
});

test('the full version can be asked for from afar, once, and the loader says when it is in', async () => {
  let asked = 0; const far = new Obj(), near = new Obj(), { h, cam } = start({ a: async () => ({ group: new Obj(), far, near: async () => { asked++; return near; } }), plain: async () => ({ group: new Obj() }) }); await h.done;
  h.tick(0.01, cam(500)); assert.equal(h.near('nowhere'), null); assert.equal(h.near('plain'), true); assert.equal(h.near('a'), false); assert.equal(asked, 0, 'to ask how it stands asks for nothing');
  assert.equal(h.near('a', true), false); assert.equal(h.near('a', true), false); assert.equal(asked, 1);
  await h.settled(); assert.equal(h.near('a'), true); h.tick(0.01, cam(500)); assert.ok(far.visible && !near.visible, 'from afar the far one is still what is shown'); h.tick(0.01, cam(90)); assert.ok(near.visible && !far.visible);
});

test('a hub closed while an area is being built frees it and adds nothing', async () => {
  let freed = 0, go; const gate = new Promise((r) => { go = r; }), { h, parent } = start({ slow: async () => { await gate; return { group: new Obj(), dispose: () => { freed++; } }; }, next: async () => { throw new Error('must not be asked'); } });
  await new Promise((r) => setTimeout(r, 5)); h.dispose(); go(); await h.done; assert.equal(freed, 1); assert.equal(parent.children.length, 0); assert.deepEqual(h.info().failed, {});
});
