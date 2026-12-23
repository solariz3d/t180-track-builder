// hub-power.test.js: node --test app/test/hub-power.test.js. The nuclear plant's layout and the power lines (app/home/world/areas/nuclear, areas/lines): what a
// still would not show. How it looks is seen in stills.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const P = require('../home/world/areas/plan.js'), K = require('../home/world/areas/links.js'), N = require('../home/world/areas/nuclear/layout.js'), G = require('../home/world/areas/nuclear/green.js'), W = require('../home/world/areas/lines/wires.js'), T = require('../home/world/areas/lines/route.js'), LAND = require('../home/world/outside/land.js');
const file = fs.readFileSync(path.join(__dirname, '../home/world/outside/land.bin')), land = LAND.parseLand(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), A = P.AREAS.nuclear;

// what stands on the pad as circles or boxes: [name, x, z, half w, half d]
const solids = [...N.UNITS.map((x) => ['dome', x, N.DOME.z, N.AUX.w / 2, N.AUX.d / 2]), ...N.UNITS.map((x) => ['hall', x, N.HALL.z, N.HALL.w / 2, N.HALL.d / 2]), ...N.FANS.map((f) => ['fans', f.x, f.z, N.FAN.r, N.FAN.r]), ...N.SPRAY.map((p) => ['spray', p.x, p.z, p.w / 2, p.d / 2]), ...N.CLARIFIERS.map((c) => ['tank', c.x, c.z, 15, 15]), ...Object.entries(N.SITE_SIZE).flatMap(([n, [w, d]]) => N.SITE[n].filter((p) => p.y < 1).map((p) => { const c = Math.abs(Math.cos(p.yaw)), s = Math.abs(Math.sin(p.yaw)); return [n, p.x, p.z, w * c + d * s, w * s + d * c]; }))];

test('nothing in the plant stands in anything else', () => {
  const roofed = (a, b) => a === 'carport' && b === 'pickup';   // cars stand under it
  for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) { const [a, ax, az, aw, ad] = solids[i], [b, bx, bz, bw, bd] = solids[j]; if (roofed(a, b) || roofed(b, a)) continue;
    const gap = a === 'fans' && b === 'fans' ? Math.hypot(ax - bx, az - bz) - aw - bw : Math.max(Math.abs(ax - bx) - aw - bw, Math.abs(az - bz) - ad - bd); assert.ok(gap >= (a in N.SITE_SIZE || b in N.SITE_SIZE ? 0.3 : 2), `${a} at ${ax}, ${az} and ${b} at ${bx}, ${bz}: ${gap.toFixed(1)} m`); }
});
test('a road wide enough for speed goes between the fan towers of each group', () => {
  for (let u = 0; u < 3; u++) { const f = N.FANS.slice(u * 3, u * 3 + 3); for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(Math.hypot(f[i].x - f[j].x, f[i].z - f[j].z) - 2 * N.FAN.r > 20); }
});
test('everything stands on the level pad, inside its edge', () => { for (const [n, x, z, w, d] of solids) assert.ok(Math.abs(x) + w <= A.pads[0].w / 2 && Math.abs(z) + d <= A.pads[0].d / 2, `${n} at ${x}, ${z}`); });
test('the domes stand behind water, so the water can double them', () => { for (const x of [N.UNITS[0], N.UNITS[2]]) assert.ok(N.BASINS.some((b) => Math.abs(x - b.x) < b.w / 2 - 20 && b.z > N.DOME.z)); });
test('the water is held on every side: the bank stands over its level', () => {
  for (const b of N.BASINS) for (let t = -1; t <= 1; t += 0.05) for (const [x, z] of [[b.x + t * b.w / 2, b.z - b.d / 2 - 3], [b.x + t * b.w / 2, b.z + b.d / 2 + 3], [b.x - b.w / 2 - 3, b.z + t * b.d / 2], [b.x + b.w / 2 + 3, b.z + t * b.d / 2]]) assert.ok(land.at(...P.toWorld(A, x, z)) - A.y > N.WATER_Y + 0.3, `${x.toFixed(0)}, ${z.toFixed(0)}`);
});
test('the yard\'s line ends where the plan\'s line begins', () => { const a = P.toWorld(A, ...N.YARD_LINE[N.YARD_LINE.length - 1]), b = K.LINES.find((l) => l.name === 'nuclear plant to substation').p[0]; assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1); });
test('the pylons in the plant\'s yard are worked out without the plant, and lead to where the plan\'s line begins', async () => {
  const { yardPylons } = await import('../home/world/areas/lines/index.js'), y = yardPylons(land), first = T.route(K.LINES.find((l) => l.name === 'nuclear plant to substation'), land).spots[0]; assert.equal(y.length, N.YARD_LINE.length - 1);
  y.forEach((p, i) => { const [x, z] = P.toWorld(A, ...N.YARD_LINE[i]); assert.ok(Math.hypot(p.x - x, p.z - z) < 0.01 && Number.isFinite(p.yaw)); assert.equal(p.y, land.at(p.x, p.z)); });
  const last = y[y.length - 1]; assert.ok(Math.hypot(last.x - first.x, last.z - first.z) < 260); assert.ok(Math.abs(Math.atan2(first.x - y[y.length - 2].x, first.z - y[y.length - 2].z) - last.yaw) < 1e-6, 'its arms stand across the way to the plan\'s first pylon');
});
test('a fence\'s mesh is drawn wherever any of it is nearer than its fade, and not at all past it', async () => {
  const THREE = await import('../vendor/three/build/three.webgpu.js'), { makeMany, partOf } = await import('../home/world/kit/place.js'), { special, FADE } = await import('../home/world/areas/lines/index.js');
  const mesh = Object.assign(new THREE.MeshBasicMaterial(), { userData: { gone: FADE[1] } }), part = (n) => partOf(n, ['steel', 'mesh'].map((surface) => ({ geometry: new THREE.BoxGeometry(12, 3, 0.1).translate(0, 1.5, 0), surface })));
  const o = special({ THREE, kit: { glow: () => new THREE.MeshBasicMaterial() } }, makeMany(part('fence'), part('fence_far'), Array.from({ length: 10 }, (_, i) => ({ x: 6 + i * 12, z: 5, yaw: 0 })), { dress: () => new THREE.MeshBasicMaterial(), at: 130, tile: 200 }), { mesh });
  const lod = o.children[0], cam = new THREE.PerspectiveCamera(), sheets = []; assert.equal(o.children.length, 1); o.traverse((m) => { if (m.material === mesh) sheets.push(m); }); assert.equal(sheets.length, 2); o.updateMatrixWorld(true);
  const drawnAt = (x) => { cam.position.set(x, 1.5, 5); cam.updateMatrixWorld(true); lod.update(cam); return { mesh: sheets.some((m) => m.visible && m.parent.visible), steel: o.children[0].levels.some((l) => l.object.visible && l.object.children.some((c) => /steel/.test(c.name) && c.visible)) }; };
  assert.ok(drawnAt(5000).mesh, 'the first looks show it, so its shader is built'); for (let i = 0; i < 6; i++) drawnAt(5000);
  // the row ends at x 120: its nearest point is x - 120 away
  for (const near of [5, 400, 890, 899]) assert.ok(drawnAt(120 + near).mesh, near + ' m off'); const far = drawnAt(120 + 1030); assert.ok(!far.mesh); assert.ok(far.steel, 'its posts stay'); assert.ok(drawnAt(120 + 100).mesh, 'and it comes back');
});
test('the fence is open at the gate and nowhere else', () => {
  const f = N.fencePlaces(); assert.ok(f.every((p) => Math.abs(p.z - N.GATE.z) > 1 || Math.abs(p.x - N.GATE.x) > N.GATE.half)); const per = 2 * (N.FENCE.x1 - N.FENCE.x0 + N.FENCE.z1 - N.FENCE.z0); assert.ok(Math.abs(f.length * 12 + 2 * N.GATE.half - per) < 40, `${f.length} lengths`);
});
test('nothing grows in the road, in the open water or outside the fence', () => {
  const g = G.greenPlaces(); assert.ok(g.palm.length > 60 && g.reed.length > 100); const inWater = (p) => N.BASINS.some((b) => Math.abs(p.x - b.x) < b.w / 2 - 6 && Math.abs(p.z - b.z) < b.d / 2 - 6);
  for (const n of ['palm', 'reed', 'bush']) for (const p of g[n]) { assert.ok(!(Math.abs(p.x + 30) < 7 && p.z > 145), `${n} in the road at ${p.z.toFixed(0)}`); assert.ok(!inWater(p), `${n} in the water`); assert.ok(p.x > N.FENCE.x0 && p.x < N.FENCE.x1 && p.z < N.FENCE.z1); }
});
test('a wire hangs below its ends, and leaves a car and a lorry room under it', () => {
  const h = W.hang([0, 26.5, 0], [0, 26.5, 200]); assert.deepEqual(h[0], [0, 26.5, 0]); assert.deepEqual(h[h.length - 1], [0, 26.5, 200]); assert.ok(Math.min(...h.map((p) => p[1])) < 26.5 - 4);
  for (const l of K.LINES) { const { spots: s, sags } = T.route(l, land); for (let i = 1; i < s.length; i++) { const a = W.hooks(s[i - 1], W.LIVE), b = W.hooks(s[i], W.LIVE); a.forEach((q, k) => { for (const p of W.hang(q, b[k], sags[i - 1])) { const room = p[1] - land.at(p[0], p[2]); assert.ok(room > 9, `${l.name}, span ${i}: ${room.toFixed(1)} m`); } }); } }
});
test('wires keep to their own side from pylon to pylon', () => {
  for (const l of K.LINES) { const s = T.route(l, land).spots; for (let i = 1; i < s.length; i++) { const a = W.hooks(s[i - 1], W.LIVE), b = W.hooks(s[i], W.LIVE), cross = (p, q, r) => (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]); assert.equal(Math.sign(cross(a[1], b[1], a[0])), Math.sign(cross(a[1], b[1], b[0])), `${l.name}, span ${i}`); } }
});
test('a line keeps its two ends, and only the one that may crosses the clear ground', () => {
  for (const l of K.LINES) { const s = T.route(l, land).spots, e = l.p[l.p.length - 1]; assert.ok(Math.hypot(s[0].x - l.p[0][0], s[0].z - l.p[0][1]) < 1 && Math.hypot(s[s.length - 1].x - e[0], s[s.length - 1].z - e[1]) < 1, l.name); if (!l.crosses) assert.ok(s.every((q) => Math.hypot(q.x, q.z) > P.CLEAR_R), l.name); }
});
// the lines painted under one car roof, from the model: each line's x, and how far it runs from the wheel stop to its open end
const painted = () => { const { json, bin } = require('../../tools/hub-assets.cjs').readGlb(fs.readFileSync(path.join(__dirname, '../home/world/assets/nuclear/site.glb'))), mesh = json.meshes[json.nodes.find((n) => n.name === 'carport').mesh], pts = (name) => { const a = json.accessors[mesh.primitives.find((p) => json.materials[p.material].name === name).attributes.POSITION], v = json.bufferViews[a.bufferView], at = (v.byteOffset || 0) + (a.byteOffset || 0); return Array.from({ length: a.count }, (_, i) => [0, 4, 8].map((o) => bin.readFloatLE(at + i * (v.byteStride || 12) + o))); };
  const low = pts('white').filter((p) => p[1] < 0.05), xs = [...new Set(low.map((p) => Math.round(p[0] * 10) / 10))].sort((p, q) => p - q), lines = []; for (const x of xs) if (!lines.length || x - lines[lines.length - 1] > 0.3) lines.push(x + 0.05); else lines[lines.length - 1] = (lines[lines.length - 1] - 0.05 + x) / 2;
  const stop = Math.max(...pts('concrete').filter((p) => p[1] > 0.1 && p[1] < 0.13).map((p) => p[2])); return { lines, long: Math.max(...low.map((p) => p[2])) - stop }; };
test('a bay in the plant\'s car park holds the longest T-180, and two side by side stand 1.5 m apart', () => {
  const { T180 } = require('../../src/markers/layout.js'), { lines, long } = painted(); assert.ok(lines.length >= 4, `${lines.length} lines`); assert.ok(long >= T180.lengthM, `${long.toFixed(2)} m long`);
  for (let i = 1; i < lines.length; i++) assert.ok(lines[i] - lines[i - 1] - T180.widthM >= 1.5, `${(lines[i] - lines[i - 1]).toFixed(2)} m wide`);
});
test('a truck parked under a car roof stands inside one bay', () => {
  const { lines } = painted(), half = N.SITE_SIZE.pickup[1]; let n = 0;
  for (const c of N.SITE.carport) for (const p of N.SITE.pickup) { if (Math.abs(p.x - c.x) > N.SITE_SIZE.carport[0] || Math.abs(p.z - c.z) > N.SITE_SIZE.carport[1]) continue; n++; const x = (p.x - c.x) * Math.cos(c.yaw); assert.ok(lines.some((l, i) => i && x - half > lines[i - 1] && x + half < l), `the truck at ${p.x}, ${p.z}`); }
  assert.ok(n >= 5, `${n} trucks under the roofs`);
});
test('every part of every shape has a surface, and every shape has its far version', () => {
  const { readGlb } = require('../../tools/hub-assets.cjs'), { WEAR } = require('../home/world/areas/lines/index.js'), KIT = fs.readFileSync(path.join(__dirname, '../home/world/kit/surface.js'), 'utf8').match(/export const NAMES = \[([^\]]*)\]/)[1];
  for (const file of ['nuclear/unit.glb', 'nuclear/cooling.glb', 'nuclear/site.glb', 'lines/pylons.glb', 'lines/yard.glb']) { const { json } = readGlb(fs.readFileSync(path.join(__dirname, '../home/world/assets', file))), names = json.nodes.map((n) => n.name);
    for (const m of json.materials) { const w = WEAR[m.name]; assert.ok(KIT.includes(`'${m.name}'`) || (w && w.as), `${file}: "${m.name}" has no surface`); }
    for (const n of names) if (!n.endsWith('_far')) assert.ok(names.includes(n + '_far'), `${file}: ${n} has no far version`); }
});
test('what grows is no bigger than it is in life', () => {
  const g = G.greenPlaces(), most = { palm: 10.6, tree: 8.4, reed: 2.8, bush: 1.2 }; for (const n of Object.keys(most)) for (const p of g[n]) assert.ok(p.scale * G.SIZE[n] <= most[n], `${n}: ${(p.scale * G.SIZE[n]).toFixed(1)} m`);
});
test('from the hub no pylon stands before the plant\'s middle dome', () => {
  for (const l of K.LINES) for (const q of T.route(l, land).spots) assert.ok(T.offView(q.x, q.z) > 1, `${l.name}: ${T.offView(q.x, q.z).toFixed(2)} deg off`);
});
