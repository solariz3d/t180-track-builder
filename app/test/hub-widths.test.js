'use strict';
// how wide the desert's roads are (home/world/outside/widths.js), and that two that go on into one another do so without a step in their edge
const test = require('node:test'), assert = require('node:assert/strict');
const N = require('../home/world/outside/network.js'), way = require('../home/world/areas/rim_bridges/way.js');
const wide = (name) => { const r = N.ROADS.find((q) => q.name === name); assert.ok(r, name); return +r.w.toFixed(3); };

test('a road of the open country is 0.76 m wider than it was drawn at first, whatever its rank', () => {
  for (const [name, w] of [['the west rim', 9.36], ['the mountain road', 9.36], ['rim road', 9.76], ['up the river', 9.76], ['the west valley', 8.76], ['to the nuclear plant', 8.76], ['the shelf road', 8.76], ['over the river', 8.76], ['the south gap, first arm', 7.76], ['the narrow way', 7.76], ['the hidden canyon', 7.76], ['the gooseneck', 7.26]]) assert.equal(wide(name), w, name);
});
test('streets, broad roads, dirt and the ways that are part of a place keep their width', () => {
  for (const [name, w] of [['town, side street 1', 7], ['town, in from the ring', 7], ['town, front street', 5.5], ['the south loop', 12], ['the tower way', 11], ['to the solar farm', 7], ['canyon, the fork', 6], ['race circuit, main gate', 8], ['race circuit, back gate', 7], ['drift track, way in', 8]]) assert.equal(wide(name), w, name);
});
test('a bridge that is a place of its own carries its road\'s whole width', () => {
  assert.equal(+way.NOTCH.w.toFixed(3), wide('the rim loop, south')); assert.equal(+way.GAP.w.toFixed(3), wide('the rim loop, south to the gap'));
  assert.equal(+N.BASE_ROAD.w.toFixed(3), wide('the narrow way'));
});
test('a road that goes on into a narrower track is as wide as that where it ends, and gets there over some way', () => {
  const { wideOf } = require('../home/world/roadside/ring/ranks.js'), r = N.ROADS.find((q) => q.name === 'the road north'), track = N.ROADS.find((q) => q.name === 'gate track, past the ring'), long = N.runs(r.p).at(-1), half = wideOf(r, 0, [null, null], long);
  assert.equal(half(long).half, track.w / 2); assert.equal(half(0).half, r.w / 2); assert.equal(half(long - 60).half, r.w / 2);
  let most = 0; for (let s = long - 60; s < long; s += 1) most = Math.max(most, Math.abs(half(s + 1).half - half(s).half)); assert.ok(most < 0.05, `${most} m of edge in a metre`);
});
test('the bed of a high road that begins or ends on a climbing one lies in that one\'s slope, or it would stand in its tar on the low side', () => {
  // m the bed of a road's end stands over the other road's tar at its own edge; a bed lies 0.15 under its road. Of roads cut before the one they lie on nothing is left there
  const over = (name, end) => { const R = N.ROADS.find((r) => r.name === name), n = R.p.length - 1, i = end ? n : 0, [x, z] = R.p[i], [a, b] = end ? [R.p[n - 1], R.p[n]] : [R.p[0], R.p[1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; let most = -1;
    const on = (px, pz) => { let best = null; for (const H of N.ROADS) { if (H === R || !H.y || H.w < 7) continue; for (let k = 1; k < H.p.length; k++) { const [c, d] = [H.p[k - 1], H.p[k]], dx = d[0] - c[0], dz = d[1] - c[1], t = ((px - c[0]) * dx + (pz - c[1]) * dz) / (dx * dx + dz * dz || 1); if (t < 0 || t > 1) continue; const off = Math.hypot(px - c[0] - dx * t, pz - c[1] - dz * t); if (off < H.w / 2 && (!best || off < best.off)) best = { off, y: H.y[k - 1] + (H.y[k] - H.y[k - 1]) * t }; } } return best && best.y; };
    for (let v = -R.w / 2; v <= R.w / 2; v += R.w / 8) { const y = on(x + nx * v, z + nz * v); if (y !== null) most = Math.max(most, R.y[i] + (R.tilt ? R.tilt[i] * v : 0) - 0.15 - y); } return most; };
  for (const [name, end] of [['the rim loop, north', 0], ['the slot', 0], ['the rim loop, south', 0], ['the loop at the edge', 0], ['the rim loop, south past the gap', 1]]) { const m = over(name, end); assert.ok(m > -0.5 && m < -0.05, `${name}: ${m.toFixed(2)} m`); }
});
test('no kerb of the two rim bridges\' models stands on their tar, and it stands close beside it', () => {
  const fs = require('node:fs'), path = require('node:path'), { readGlb } = require('../../tools/hub-assets.cjs');
  for (const [file, B] of [['notch', way.NOTCH], ['gap', way.GAP]]) { const { json, bin } = readGlb(fs.readFileSync(path.join(__dirname, `../home/world/assets/rim_bridges/${file}.glb`)));
    for (const m of json.meshes) { let near = Infinity; for (const p of m.primitives) { const a = json.accessors[p.attributes.POSITION], v = json.bufferViews[a.bufferView], step = (v.byteStride || 12), o = (v.byteOffset || 0) + (a.byteOffset || 0); assert.equal(a.componentType, 5126);
      // the file's axes: along the bridge, up from the tar (the gap's falls along it, by 5 m in 224.27), across
      for (let i = 0; i < a.count; i++) { const [x, y, z] = [0, 4, 8].map((k) => bin.readFloatLE(o + i * step + k)), up = y + (file === 'gap' ? x * 5 / 224.27 : 0); if (up > 0.1 && up < 0.3) near = Math.min(near, Math.abs(z)); } }
      assert.ok(near >= B.w / 2 && near < B.w / 2 + 0.15, `${m.name}: a kerb ${near.toFixed(2)} m from the middle, the tar ends at ${(B.w / 2).toFixed(2)}`); } }
});
test('where the ground falls away close beside a road with heights of its own, its tar stays level and the strip beside it still lies over the ground', () => {
  const { roadBed } = require('../home/world/outside/landdraw.js'), p = Array.from({ length: 41 }, (_, i) => [2.5 * i, 0]), road = { name: 'on a shelf', kind: 'paved', w: 9.36, p, y: p.map(() => 50) };
  for (const shelf of [0.6, 1.2, 1.9]) { const at = (x, z) => 49.85 - Math.max(0, Math.min(6, 4 * (Math.abs(z) - 4.68 - shelf))), land = { at, normalAt: () => [0, 1, 0] }, bed = roadBed(road, { land, bridges: [], roads: [road] });
    for (const s of [30, 50.6, 71]) { for (const v of [-4.68, -4, 0, 4, 4.68]) assert.ok(Math.abs(bed.height(s, v) - 50) < 0.02, `${shelf} m of shelf: ${(bed.height(s, v) - 50).toFixed(2)} m at ${v}`);
      for (let o = 0; o <= 2.1; o += 0.3) for (const e of [-1, 1]) assert.ok(bed.height(s, e * (4.68 + o)) - at(s, 4.68 + o) > -0.12, `${shelf} m of shelf: under the ground ${o.toFixed(1)} m out`); } }
});
test('an end that lies in the slope of the road it meets has its tar in the bed cut for it, not level over it', () => {
  const { roadBed } = require('../home/world/outside/landdraw.js'), p = Array.from({ length: 41 }, (_, i) => [2.5 * i, 0]), at = (x, z) => 49.85 - 0.06 * z;
  const bed = roadBed({ name: 'an end', kind: 'paved', w: 9.36, p, y: p.map(() => 50), tilt: p.map(() => -0.06) }, { land: { at, normalAt: () => [0, 1, 0] }, bridges: [], roads: [] });
  for (const s of [0, 40.3, 99]) for (const v of [-4.68, -2, 0, 2, 4.68]) assert.ok(Math.abs(bed.height(s, v) - at(0, v) - 0.15) < 0.01, `${(bed.height(s, v) - at(0, v)).toFixed(2)} m over its bed at ${v}`);
});
