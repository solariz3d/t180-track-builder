// hub-grandstand-far.test.js: node --test app/test/hub-grandstand-far.test.js. The grandstand's far version (app/home/world/areas/grandstand/far.js, floor.js fewer()):
// its counts, and what cannot be seen by looking. How it looks is seen in stills.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { openSolids } = require('./world-solids.test.js');

let site = null; const open = () => (site = site || (async () => { const W = await openSolids(), O = W.THREE.Object3D.prototype, off = O.removeFromParent, stood = new Map(); O.removeFromParent = function () { stood.set(this, this.parent); return off.call(this); };   // the bench takes the far version out: where did it stand?
  const a = await W.area('grandstand'); O.removeFromParent = off; const F = await import('../home/world/areas/grandstand/far.js'), FL = await import('../home/world/areas/grandstand/floor.js'), L = await import('../home/world/areas/grandstand/layout.js'); return { W, F, FL, L, stood, built: a.built, T3: W.THREE }; })());
const trisOf = (o) => (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1), meshes = (root) => { const out = []; root.traverse((o) => { if (o.isMesh) out.push(o); }); return out; };
const named = (root, re) => meshes(root).filter((o) => re.test(o.name));

test('from afar the stand and its marks are a score of meshes and under fourteen thousand triangles', async () => {
  const { built } = await open(), all = meshes(built.far), tris = all.reduce((s, o) => s + trisOf(o), 0);
  assert.ok(all.length <= 22, `${all.length} meshes: ${all.map((o) => o.name).join(' ')}`); assert.ok(tris > 6000 && tris < 14000, `${tris} triangles`);
});

const seated = async () => { const { W, F, L } = await open(), { readShapes } = await import('../home/world/kit/index.js'), { bay_far } = await readShapes(new Uint8Array(require('node:fs').readFileSync(require('node:path').join(__dirname, '../home/world/assets/grandstand/stand.glb'))).buffer, 'grandstand/stand.glb'); return { F, L, end: L.END - (F.HALF - F.AISLE), bay: bay_far, ...F.seats(W.THREE, bay_far, L.END - (F.HALF - F.AISLE)) }; };
test('each tier of seats is one leaning sheet from end to end of the stand, from its lowest row\'s front edge up to its walk', async () => {
  const { sheets, rest, end, L, F } = await seated(); assert.equal(sheets.prims.length, 3);
  sheets.prims.forEach(({ geometry: { attributes: { position: p, normal: n } } }, i) => { const { y, z } = L.ROWS[i], rows = [36, 40, 36][i]; for (let k = 0; k < 4; k++) assert.ok(Math.abs(Math.abs(p.getX(k)) - end) < 0.01);
    assert.ok(Math.hypot(p.getY(0) - y, p.getZ(0) - z) < 0.05, `tier ${i} begins at ${p.getY(0)}, ${p.getZ(0)}`); assert.ok(Math.hypot(p.getY(2) - y - (rows - 1) * 0.46, p.getZ(2) - z + rows * 0.9) < 0.05, `tier ${i} ends at ${p.getY(2)}, ${p.getZ(2)}`); assert.ok(n.getY(0) > 0.8 && n.getZ(0) > 0.4, 'it faces up and out'); });
  for (const { geometry: g } of rest.prims) { const p = g.attributes.position; for (let t = 0; t < g.index.count; t += 3) assert.ok(![0, 1, 2].every((k) => Math.abs(Math.abs(p.getX(g.index.getX(t + k))) - F.AISLE) < 0.005), 'a step is left in the bay'); }
});

test('no thin level strip of the far stand has a light edge and a dark one: past its edge that would run on to white and to black', async () => {
  const { sheets, rest, end, F, L } = await seated(), { W } = await open(), run = F.evened(W.THREE, F.along(W.THREE, rest, { [F.HALF]: L.END }).run); let seen = 0;
  for (const { geometry: g } of [...sheets.prims, ...run.prims]) { const { normal: n, color: c } = g.attributes; for (let t = 0; t < g.index.count; t += 3) { const ix = [0, 1, 2].map((k) => g.index.getX(t + k)); if (Math.abs(n.getY(ix[0])) < 0.8) continue; seen++; const open = ix.map((i) => c.getX(i)); assert.ok(Math.max(...open) - Math.min(...open) < 1e-6, `${open}`); assert.ok(open[0] > 0 && open[0] <= 1); } }
  assert.ok(seen >= 10, `${seen} of them`);
});

test('the long strips keep the scale of what is drawn on them: uv runs in metres along the stand', async () => {
  const { T3, F } = await open(), g = new T3.PlaneGeometry(14, 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getY(i)); g.setAttribute('color', new T3.Float32BufferAttribute(new Float32Array(p.count * 4).fill(1), 4));
  const { partOf } = await import('../home/world/kit/index.js'), box = new T3.BoxGeometry(1, 1, 1), { run, rest } = F.along(T3, partOf('bay', [{ geometry: g, surface: 'concrete' }, { geometry: box, surface: 'painted' }]), { 7: 168 }), q = run.prims[0].geometry.attributes;
  assert.equal(run.prims.length, 1); assert.equal(rest.prims.length, 1); assert.equal(rest.tris, 12, 'what does not reach across stays bay by bay');
  for (let i = 0; i < q.position.count; i++) { assert.equal(Math.abs(q.position.getX(i)), 168); assert.equal(q.uv.getX(i), q.position.getX(i)); } assert.equal(p.getX(0), -7, 'the shape it was given is left alone');
});

test('it is drawn into its shadow where it stands, and its lamps throw none', async () => {
  const { built, stood } = await open(), all = meshes(built.far); assert.ok(stood.get(built.far) === built.group, 'it stands in its place when it is handed over: its shadow is drawn before the loader touches it');
  const none = all.filter((o) => o.userData.noShadow).map((o) => o.name); assert.ok(none.length && none.every((n) => /glow|marks/.test(n)), none.join(' '));
});

test('the wheel marks from afar lie on the whole ones: no point of either border is off by more than is allowed', async () => {
  const { FL } = await open(), pos = [], t = [], m = [], rows = 60; for (let i = 0; i < rows; i++) for (const e of [-1, 1]) { const a = i / 20, r = 40 + e; pos.push(r * Math.cos(a), 0.045, r * Math.sin(a)); t.push(i * 2, e); m.push(0, 5, Math.min(1, i / 4, (rows - 1 - i) / 6), 0); }
  const few = { pos: [], t: [], m: [], ix: [] }; FL.fewer({ base: 0, rows, cols: 1 }, { pos, t, m }, few); const kept = few.pos.length / 6; assert.ok(kept < rows / 3, `${kept} of ${rows} lines kept`);
  for (const k of [0, 1]) for (let i = 0; i < rows; i++) { const x = pos[6 * i + 3 * k], z = pos[6 * i + 3 * k + 2]; let best = Infinity; for (let j = 0; j + 1 < kept; j++) { const [ax, az, bx, bz] = [few.pos[6 * j + 3 * k], few.pos[6 * j + 3 * k + 2], few.pos[6 * j + 6 + 3 * k], few.pos[6 * j + 8 + 3 * k]], dx = bx - ax, dz = bz - az, f = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); best = Math.min(best, Math.hypot(ax + f * dx - x, az + f * dz - z)); } assert.ok(best <= FL.OFF + 1e-6, `line ${i}: ${best.toFixed(2)} m`); }
  assert.equal(few.ix.length, (kept - 1) * 6); assert.ok(Math.max(...few.ix) < few.pos.length / 3);
});

test('a mark of two lines, and a ring that ends where it began, come through whole', async () => {
  const { FL } = await open(), make = (list) => { const pos = [], t = [], m = [], out = { pos: [], t: [], m: [], ix: [] }; list.forEach(([x, z], i) => { for (const e of [-1, 1]) { pos.push(x * (1 + e * 0.05), 0, z * (1 + e * 0.05)); t.push(i, e); m.push(0, 1, 1, 1); } }); FL.fewer({ base: 0, rows: list.length, cols: 1 }, { pos, t, m }, out); return out; };
  assert.equal(make([[5, 0], [9, 0]]).ix.length, 6); const ring = make(Array.from({ length: 41 }, (_, i) => [9 * Math.cos(i * Math.PI / 20), 9 * Math.sin(i * Math.PI / 20)]));
  assert.ok(ring.pos.some((v, i) => i % 3 === 0 && v < -8), 'its far side is still there'); assert.ok(ring.ix.length / 6 >= 8, `${ring.ix.length / 6} pieces`);
});

test('near by the marks are the whole ones and from afar the light ones, never both', async () => {
  const { built } = await open(), n = await built.near(), whole = named(n, /^stand-marks$/), light = named(built.far, /^stand-marks$/), always = meshes(built.group).filter((o) => o.name === 'stand-marks' && !whole.includes(o) && !light.includes(o));
  assert.equal(whole.length, 1); assert.equal(light.length, 1); assert.equal(always.length, 0); assert.equal(whole[0].material, light[0].material, 'and no shader is added for them'); assert.ok(trisOf(light[0]) < trisOf(whole[0]) / 4, `${trisOf(light[0])} of ${trisOf(whole[0])}`);
});
