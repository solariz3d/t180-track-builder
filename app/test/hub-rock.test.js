// app/test/hub-rock.test.js: the two places in the rock, the cave and the dwellings: the ways kept clear for a road are clear, the homes stand under the roof,
// and the rock itself is whole. What they look like is for the eye; the files they ship are checked by hub-assets.test.js.
const { test, before } = require('node:test'), assert = require('node:assert/strict');
let P, DIG, ROCK, CL, LD, THREE;
before(async () => { P = await import('../home/world/areas/plan.js'); DIG = await import('../home/world/areas/cave/dig.js'); ROCK = await import('../home/world/areas/cave/rock.js'); CL = await import('../home/world/areas/cliffs/index.js'); LD = await import('../home/world/outside/landdraw.js'); THREE = await import('../vendor/three/build/three.webgpu.js'); });
const mouth = (name) => LD.mouthsOf().find((m) => m.place.name === name);

test('nothing in the cave stands on the way kept clear round it', () => {
  // how far each piece reaches from its own middle, for the ones big enough to matter; the gantry is judged by its two legs
  const reach = { trench: 6.5, heap: 7, heap_small: 2.4, cabin: 3.2, tent: 3.2, shade: 4, generator: 1.7, duct_fan: 1.2, table: 1.2, conveyor: 3 }, bad = [];
  for (const [n, x, z, , s = 1] of DIG.SET) { if (n === 'cone') continue; const pts = n === 'gantry' ? [[x - 13, z], [x + 13, z]] : [[x, z]]; for (const [a, b] of pts) if (DIG.onWay(a, b, (n === 'gantry' ? 1.5 : (reach[n] ?? 0.6) * s) * 0.8)) bad.push(`${n} at ${a}, ${b}`); }
  assert.deepEqual(bad, []);
});
test('the way through the cave is inside its walls, all the way round', () => {
  for (let i = 0; i < 72; i++) { const a = i / 72 * 2 * Math.PI, k = 1 + DIG.WAY.half / DIG.WAY.a, x = DIG.WAY.x + DIG.WAY.a * k * Math.cos(a), z = DIG.WAY.z + (DIG.WAY.b + DIG.WAY.half) * Math.sin(a); if (z > -2) continue; const half = ROCK.sizeAt(P.AREAS.cave, -z / DIG.DEPTH)[0] / 2; assert.ok(Math.abs(x) < half - 6, `at ${x.toFixed(0)}, ${z.toFixed(0)} the wall is ${(half - Math.abs(x)).toFixed(1)} m away`); }
});
test('the craft, with all that hangs from it, stands at least 5.5 m over the way under it', () => {
  // the shape itself, turned and tilted as the cave turns it: Rx(-tilt), then Ry(yaw)
  const { json, bin } = require('../../tools/hub-assets.cjs').readGlb(require('fs').readFileSync(require('path').join(__dirname, '../home/world/assets/cave/craft.glb'))), node = json.nodes.find((n) => n.name === 'craft'), t = -DIG.CRAFT.tilt * Math.PI / 180, w = DIG.CRAFT.yaw, [X, Y, Z] = DIG.CRAFT.at; let low = Infinity, at = null, seen = 0;
  assert.ok(!node.rotation && !node.scale && !node.translation && !node.matrix, 'the file turns its own node');
  for (const p of json.meshes[node.mesh].primitives) { const acc = json.accessors[p.attributes.POSITION], v = json.bufferViews[acc.bufferView], step = v.byteStride || 12, o = (v.byteOffset || 0) + (acc.byteOffset || 0);
    for (let i = 0; i < acc.count; i++) { const x = bin.readFloatLE(o + i * step), y = bin.readFloatLE(o + i * step + 4), z = bin.readFloatLE(o + i * step + 8), y1 = y * Math.cos(t) - z * Math.sin(t), z1 = y * Math.sin(t) + z * Math.cos(t), wx = X + x * Math.cos(w) + z1 * Math.sin(w), wz = Z - x * Math.sin(w) + z1 * Math.cos(w); if (!DIG.onWay(wx, wz)) continue; seen++; if (Y + y1 < low) { low = Y + y1; at = [wx, wz]; } } }
  assert.ok(seen > 1000, 'the craft does not reach over the way at all'); assert.ok(low >= 5.5, `${low.toFixed(2)} m at ${at.map((q) => q.toFixed(1))}`);
});
test('the homes stand under the roof of the alcove and leave 12 m behind them, 9 m high', () => {
  const A = P.AREAS.cliffs, all = CL.homes(); let n = 0;
  for (const k of ['home_a', 'home_b', 'home_c', 'wall']) for (const q of all[k]) { n++; const w = k === 'home_b' ? 5.6 : k === 'wall' ? 0.8 : 4.2, d = k === 'wall' ? 4.9 : 3.6, top = q.y + (k === 'wall' ? 9.4 : 4.5);
    assert.ok(q.z - d > -26 || q.y > 9, `${k} at ${q.x}, ${q.z} stands in the way behind`);
    for (const x of [q.x - w, q.x + w]) { const t = Math.max(0, -(q.z - d)) / 45, [W, H] = ROCK.sizeAt(A, t), o = { ...A.opening, w: W, h: H, arch: A.opening.arch + (1 - A.opening.arch) * t }, roof = P.archAt(o, x); assert.ok(roof > top, `${k} at ${q.x.toFixed(0)}, ${q.y.toFixed(1)}, ${q.z.toFixed(0)}: its top ${top.toFixed(1)}, the roof ${roof.toFixed(1)}`); } }
  assert.ok(n > 30);
});
test('the rock of both rooms is whole: every point and normal finite, no triangle of nothing', () => {
  for (const [name, depth] of [['cave', DIG.DEPTH], ['cliffs', 45]]) { const m = mouth(name), parts = [ROCK.makeShell(THREE, { mouth: m, depth, na: 60, nd: 40, seed: 3 }).geometry, ROCK.makeBack(THREE, { mouth: m, depth, seed: 3, cell: 3 }), ROCK.makeFloor(THREE, { mouth: m, depth, cell: 4 }).geometry];
    for (const g of parts) for (const k of ['position', 'normal', 'uv', 'color']) assert.ok(g.attributes[k].array.every(Number.isFinite), `${name}: a ${k} is not a number`); }
});
test('the lip of a mouth works out the edge of the hole with the same sums as the land that cuts it', async () => {
  const LIP = await import('../home/world/areas/cave/lip.js'), read = (f) => require('fs').readFileSync(require('path').join(__dirname, '../home/world', f), 'utf8'), numbers = (s) => s.match(/\d*\.\d+/g).map(Number).sort();
  const land = read('outside/landdraw.js').match(/const torn = [^\n]*?\.min\(0\.995\)/)[0], lip = read('areas/cave/lip.js').match(/const ragged = [^\n]*;/)[0];
  assert.deepEqual([...new Set(numbers(lip))], [...new Set(numbers(land))], 'landdraw.js cuts the mouths with other numbers than lip.js covers them with');
  for (const name of ['cave', 'cliffs']) { const p = P.AREAS[name], o = p.opening; assert.equal(LIP.edgeAt(p, 0, 2, 0), true, 'the middle of the mouth is open'); assert.equal(LIP.edgeAt(p, 0, o.h + 1, 0), false); assert.equal(LIP.edgeAt(p, o.w / 2 + 1, 2, 0), false);
    const g = LIP.makeLip(THREE, { place: p, faceAt: (x, z) => (z > 0 ? 0 : -z * 12), cell: 4 }); for (const k of ['position', 'normal', 'color']) assert.ok(g.attributes[k].array.every(Number.isFinite), `${name}: a ${k} of the lip is not a number`); }
});

test('the shell made a row at a time is the same rock as the shell made in one go, and it stops between the rows', async () => {
  for (const [name, depth] of [['cave', DIG.DEPTH], ['cliffs', 45]]) { const o = { mouth: mouth(name), depth, na: 60, nd: 40, seed: 3, dark: (x, y, z, n) => n(x, y, z) }; let stops = 0;
    const a = ROCK.makeShell(THREE, o), b = await ROCK.makeShellInSteps(THREE, o, async () => { stops++; }); assert.ok(stops > 2 * 40, `${name}: ${stops} stops`);
    for (const k of ['position', 'uv', 'color', 'normal']) assert.deepEqual(b.geometry.attributes[k].array, a.geometry.attributes[k].array, `${name}: ${k}`);
    assert.deepEqual(b.geometry.index.array, a.geometry.index.array); assert.equal(b.roofAt(3, -20), a.roofAt(3, -20)); assert.equal(b.halfAt(-10), a.halfAt(-10)); }
});

test('the lip made a piece at a time is the same lip as the lip made in one go, and it stops along the way', async () => {
  const LIP = await import('../home/world/areas/cave/lip.js');
  for (const name of ['cave', 'cliffs']) { const o = { place: mouth(name).place, faceAt: (x, z) => (z > 0 ? 0 : -z * 12), cell: 4, seed: 5, dark: (x, y, z, n) => n(x, y, z) }; let stops = 0;
    const a = LIP.makeLip(THREE, o), b = await LIP.makeLipInSteps(THREE, o, async () => { stops++; }); assert.ok(stops > 50, `${name}: ${stops} stops`);
    for (const k of ['position', 'uv', 'color', 'normal']) assert.deepEqual(b.attributes[k].array, a.attributes[k].array, `${name}: ${k}`);
    assert.deepEqual(b.index.array, a.index.array); }
});
test('no skirt of the land over a room hangs down into it, in the hub or in the game, and the land itself stays', () => {
  const { openIn } = require('../../src/export/worldwhole.js'), { openedLand } = require('./landfile.js'), land = openedLand(), open = openIn(LD.mouthsOf(), P);
  for (const name of ['cave', 'cliffs']) { const p = P.AREAS[name], o = p.opening, f = mouth(name).flaps || { x: o.w / 2, from: -14 };
    for (let z = f.from - 1; z > -o.depth; z -= 4) for (let x = -f.x + 1; x < f.x; x += 4) { const [X, Z] = P.toWorld(p, x, z), top = land.at(X, Z); assert.ok(open(X, p.y + 6, Z), `${name}: something hangs at ${x}, ${z}`);
      if (!p.shaft || Math.hypot(x - p.shaft.x, z - p.shaft.z) > p.shaft.r + 4) assert.ok(!open(X, top, Z), `${name}: the land over the room is gone at ${x}, ${z}`); } }
});
