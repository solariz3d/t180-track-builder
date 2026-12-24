// hub-solarfarm.test.js: node --test app/test/hub-solarfarm.test.js. The solar farm's layout and its trackers' turn (app/home/world/areas/solarfarm/layout.js).
// How it looks is seen in stills.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const L = require('../home/world/areas/solarfarm/layout.js'), P = require('../home/world/areas/plan.js');
const place = P.AREAS.solarfarm, D = Math.PI / 180;

// a solid's corner points, and more along its long sides, in own metres (yaw turns it as a group's rotation.y does)
const points = (s, step = 3) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), out = [], nu = Math.max(1, Math.ceil(s.w / step)), nv = Math.max(1, Math.ceil(s.d / step));
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const a = (i / nu - 0.5) * s.w, b = (j / nv - 0.5) * s.d; out.push([s.x + a * c + b * n, s.z - a * n + b * c]); } return out; };
const across = (w, x, z) => { const [[ax, az], [bx, bz]] = w.p, l = Math.hypot(bx - ax, bz - az), t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l; return [t, Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l, l]; };
const inside = (s, x, z) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), a = (x - s.x) * c - (z - s.z) * n, b = (x - s.x) * n + (z - s.z) * c; return Math.hypot(Math.max(0, Math.abs(a) - s.w / 2), Math.max(0, Math.abs(b) - s.d / 2)); };

test('the rows run north and south in the world, and the tables stand on them', () => {
  const p = P.toWorld(place, 0, 0), q = P.toWorld(place, ...L.A), v = P.toWorld(place, ...L.B);
  assert.ok(Math.abs(q[0] - p[0]) < 1e-9 && q[1] - p[1] < -0.999999, 'along a row is south'); assert.ok(v[0] - p[0] > 0.999999 && Math.abs(v[1] - p[1]) < 1e-9, 'across them is west');
  assert.ok(Math.abs(Math.cos(L.YAW) - L.A[0]) < 1e-9 && Math.abs(-Math.sin(L.YAW) - L.A[1]) < 1e-9, 'and yaw lays a thing along them');
  for (const t of L.TABLES) assert.ok(Math.abs(L.rowOf(t.x, t.z)[1] - t.k * L.TABLE.pitch) < 1e-6);
  assert.ok(L.TABLES.length * L.TABLE.n > 40000, `${L.TABLES.length * L.TABLE.n} modules`);
});

test('no two tables touch', () => {
  const seen = new Set(); for (const t of L.TABLES) { const k = `${t.k},${t.col}`; assert.ok(!seen.has(k)); seen.add(k); }
  assert.ok(L.TABLE.pitch - L.TABLE.chord > 2.2, 'room to walk between the rows');
});

test('everything stands inside the footprint and on the level ground', () => {
  for (const s of L.SOLIDS) for (const [x, z] of points(s, 1e9)) { assert.ok(P.outside(place.footprint, x, z) < 0, `${s.name} at ${x.toFixed(0)}, ${z.toFixed(0)}`); assert.ok(P.outside(place.pads[0], x, z) < 0, `${s.name} is off the pad`); }
});

test('nothing solid stands in a way that is left open', () => {
  assert.ok(L.WAYS.some((w) => w.name === 'main way' && w.w >= 12)); assert.ok(L.WAYS.length > 20);
  for (const w of L.WAYS) { assert.ok(w.w >= 7.9, w.name);
    for (const s of L.SOLIDS) for (const [x, z] of points(s)) { const [t, off, l] = across(w, x, z); assert.ok(t < 0.5 || t > l - 0.5 || off >= w.w / 2 - 1e-6, `${s.name} at ${x.toFixed(1)}, ${z.toFixed(1)} stands ${off.toFixed(1)} m from the middle of ${w.name}`); } }
});

test('under the canopy there is room for a road, and its glass clears it at any turn', () => {
  const c = L.CANOPY, w = L.WAYS.find((q) => q.h); assert.ok(w.w >= 12 && w.h >= 6);
  assert.ok(L.CANOPY.all.length); for (const p of L.PIERS) assert.ok(Math.abs(p.x) - 0.85 >= w.w / 2); assert.ok(c.axis - c.chord / 2 * Math.sin(L.MOST) - 0.15 >= w.h);
});

test('the cameras stand clear, and so does the pylon where the line leaves', () => {
  for (const [x, z] of [...L.CAMERAS, [120, 600]]) for (const s of L.SOLIDS) assert.ok(inside(s, x, z) > 4, `${s.name} is ${inside(s, x, z).toFixed(1)} m from ${x}, ${z}`);
});

test('no two buildings stand in each other', () => {
  const b = L.SOLIDS.filter((s) => !/fence|robot|lamp|sign/.test(s.name)); for (const s of b) if (s.name !== 'table') for (const o of b) if (o !== s) for (const [x, z] of points(s, 1)) assert.ok(inside(o, x, z) > 0.2, `${s.name} in ${o.name} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
});

test('the rows by the road leave both ways, the fence, the line and the camera clear, and lie on ground that is nearly level along them', async () => {
  const fs = require('fs'), path = require('path'), { parseLand } = await import('../home/world/outside/land.js'), b = fs.readFileSync(path.join(__dirname, '../home/world/outside/land.bin')), land = parseLand(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  assert.ok(L.ROADSIDE.length > 40); assert.ok(L.ENTRY.length === 2 && L.ENTRY[0].half * 2 >= 8.8 && L.ENTRY[1].half * 2 >= 7);
  const box = (t) => ({ x: t.x, z: t.z, w: t.length, d: L.TABLE.chord, yaw: L.YAW });
  for (const t of L.ROADSIDE) { let lo = Infinity, hi = -Infinity;
    for (const [x, z] of points(box(t), 1.5)) { for (const w of L.ENTRY) assert.ok(L.offLine(w.p, x, z) > w.half + 2.9, `${w.name} at ${x.toFixed(0)}, ${z.toFixed(0)}`); assert.ok(z > L.FENCE.z + 8);
      const y = land.at(...P.toWorld(place, x, z)); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    assert.ok(hi - lo < 1.1, `${(hi - lo).toFixed(2)} m of fall along the row at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`); for (const [x, z] of [...L.CAMERAS, ...L.PYLONS]) assert.ok(inside(box(t), x, z) > 4);
    for (const o of L.ROADSIDE) if (o !== t) for (const [x, z] of points(box(o), 3)) assert.ok(inside(box(t), x, z) > 0.2, 'two rows touch'); }
});

// a sun at a height and a bearing (plan.js: south -90, west 0)
const sun = (el, az) => ({ x: Math.cos(el * D) * Math.cos(az * D), y: Math.sin(el * D), z: Math.cos(el * D) * Math.sin(az * D) }), tilt = (el, az) => L.tiltOf(sun(el, az), el) / D;
test('the trackers follow the sun from east to west, flat at noon, and lie down at night', () => {
  assert.ok(Math.abs(tilt(21.6, -90)) < 1e-6); let last = -99; for (const [el, az] of [[40, 180], [45, 200], [50, 230], [60, 270], [50, 310], [45, 340], [40, 360]]) { const t = tilt(el, az); assert.ok(t > last, `${t} after ${last}`); last = t; }
  assert.ok(tilt(10, -133) < -5 && tilt(10, -47) > 5); for (let el = -40; el < 90; el += 3) for (let az = 0; az < 360; az += 15) assert.ok(Math.abs(tilt(el, az)) <= 60 + 1e-9);
  for (const el of [-1, -8, -40]) assert.ok(Math.abs(tilt(el, 0)) <= 5, 'stowed');
});
test('nearly every table is in step; the few that are not are never a robot\'s', () => {
  const out = L.TABLES.filter((t) => t.state); assert.ok(out.length > 2 && out.length < L.TABLES.length * 0.02, `${out.length} out of step`); for (const c of [-1, -2]) assert.equal(L.TABLES.filter((t) => t.col === c).sort((a, b) => b.k - a.k)[0].state, 1, 'the front ones are held for washing');
  for (const r of L.ROBOTS) assert.equal(L.TABLES[r.table].state, 0); for (const s of [0, 1, 2, 3]) assert.ok(Math.abs(L.turnOf(s, 0.1)) <= L.MOST);
});
test('no row shades the next, however low the sun', () => {
  const w = L.TABLE.chord / 2; for (let el = 1; el < 80; el += 2) for (let az = -180; az < 180; az += 10) { const s = sun(el, az), t = L.tiltOf(s, el), half = Math.abs(w * (Math.cos(t) + Math.sin(t) * s.x / s.y)); assert.ok(half <= L.TABLE.pitch / 2 + 1e-6, `el ${el}, az ${az}: ${half}`); }
});

// ---- from afar (far.js): what cannot be told by looking ----
const { openSolids } = require('./world-solids.test.js');
let farm = null; const open = () => (farm = farm || (async () => { const W = await openSolids(), a = await W.area('solarfarm'), F = await import('../home/world/areas/solarfarm/far.js'), T3 = W.THREE; a.built.group.add(a.built.far);   // as the loader stands it
  // the farm as an eye at own (x, y, z) sees it, looking at its middle
  const see = (x, y, z, fov = 45.7) => { const c = new T3.PerspectiveCamera(fov, 16 / 9, 0.1, 20000), [wx, wz] = P.toWorld(place, x, z); c.position.set(wx, place.y + y, wz); c.lookAt(...a.mid); c.updateMatrixWorld(true); for (let i = 0; i < 9; i++) a.built.tick(0.016, { camera: c });
    const shown = []; const walk = (o) => { if (!o.visible) return; if (o.isMesh) shown.push(o); o.children.forEach(walk); }; walk(a.built.group); return shown; };
  const trisOf = (o) => { const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3; return n * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); };
  return { W, a, F, see, trisOf }; })());

test('it changes to its far version by the distance to its nearest edge, not to its middle', async () => {
  const { F } = await open(), X = L.FENCE.x, at = (x, y, z) => ({ x, y, z });
  assert.equal(F.sideOf(at(X + 100, 20, 0), 45.7, 'far'), 'near', 'a hundred metres off its side is near, though its middle is nine hundred away');
  assert.equal(F.sideOf(at(X + F.SWITCH + 200, 20, 0), 45.7, 'near'), 'far'); assert.equal(F.sideOf(at(0, 40, 0), 45.7, 'far'), 'near', 'and so is a point over it');
  assert.equal(F.sideOf(at(0, 1500, 0), 45.7, 'near'), 'far', 'high over it is far');
});
test('a long lens brings it near, a wide one does not push it away, and an eye on the line does not flicker', async () => {
  const { F } = await open(), X = L.FENCE.x, off = (d) => ({ x: X + d + 5, y: 13, z: 0 });
  assert.equal(F.sideOf(off(2000), 5, 'far'), 'near'); assert.equal(F.sideOf(off(600), 100, 'near'), 'near');
  const d = [...Array(200).keys()].map((i) => F.SWITCH - 50 + i).find((m) => F.sideOf(off(m), 45.7, 'far') === 'far'); assert.equal(F.sideOf(off(d + 5), 45.7, 'near'), 'near'); assert.equal(F.sideOf(off(d + 5), 45.7, 'far'), 'far');
});
test('one version stands at a time, and every table is drawn once in it, near and far', async () => {
  const { a, see } = await open(), g = a.built.group, near = g.getObjectByName('solarfarm-near'), far = g.getObjectByName('solarfarm-far');
  // the rows leave out what lies behind the eye close by, so near is looked at from where all of it is in front
  for (const [eye, isFar] of [[[0, 420, 1100], false], [[0, 700, 1900], true]]) { const shown = see(...eye); assert.equal(far.visible, isFar); assert.equal(near.visible, !isFar); assert.equal(a.built.stats.side, isFar ? 'far' : 'near', 'and it says so');
    const by = new Map(); for (const o of shown) if (/^tracker-(whole|plain|piles|slab|sheet|far)$/.test(o.name)) by.set(o.name, o.geometry.instanceCount);
    assert.equal([...by.values()].reduce((s, n) => s + n, 0), L.TABLES.length, JSON.stringify([...by])); assert.deepEqual([...by.keys()].filter((n) => !/sheet/.test(n)).every((n) => (n === 'tracker-far') === isFar), true, [...by.keys()].join()); }
});
test('from afar it is a handful of meshes and some sixty thousand triangles, its shades apart', async () => {
  const { see, trisOf } = await open(), shown = see(0, 30, 2000).filter((o) => !/shade|on-land|pools/.test(o.name)), tris = shown.reduce((s, o) => s + trisOf(o), 0);
  assert.ok(shown.length <= 30, `${shown.length} meshes`); assert.ok(tris > 40000 && tris < 66000, `${tris} triangles`);
});
test('the far trackers turn with the sun by the same number as the near ones', async () => {
  const { see } = await open(), of = (l, re) => new Set(l.filter((o) => re.test(o.name)).map((o) => o.material)), near = of(see(0, 5, 0), /^tracker-(whole|plain|piles|slab)$/), far = of(see(0, 30, 2000), /^tracker-far$|^roadside-far$/);
  assert.equal(far.size, 2); for (const m of far) assert.ok(near.has(m), `${m.name} is a material of its own, so the clock would not move it`);
});
test('from afar the rows\' lists go to the graphics card when they have changed, and not while the eye stands still', async () => {
  const { a, see } = await open(), lists = () => ['tracker-far', 'tracker-sheet'].map((n) => { const at = a.built.group.getObjectByName(n).geometry.attributes.aTab; return { at, version: at.version }; });
  see(0, 30, 2000); const low = lists(); see(0, 30, 2000); for (const { at, version } of low) assert.equal(at.version, version, 'sent though nothing moved');
  see(0, 1500, 1500); for (const { at, version } of low) assert.ok(at.version > version || a.built.group.getObjectByName('tracker-far').visible === false, 'changed and not sent'); assert.ok(low[1].at.version > low[1].version);
});
test('the far pier shows its outside all round', async () => {
  const { W, F } = await open(), g = F.pierShape(W.THREE);
  const p = g.attributes.position, n = g.attributes.normal; let vol = 0; const [a, b, c] = [0, 1, 2].map(() => new W.THREE.Vector3()); for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); assert.ok(new W.THREE.Vector3().fromBufferAttribute(n, i).length() > 0.9); vol += a.dot(b.clone().cross(c)) / 6; }
  assert.ok(vol > 5, `its faces look inward: ${vol.toFixed(1)}`);
});
