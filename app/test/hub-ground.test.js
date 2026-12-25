// hub-ground.test.js: node --test app/test/hub-ground.test.js
// THE NETWORK ON THE BAKED LAND: every line of app/home/world/outside/network.js against the finished ground (land_1.bin to land_3.bin), read as the triangles that are drawn. The
// lines themselves are judged in hub-network.test.js. Each rule returns what is wrong, so a fault can be planted and seen named.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../home/world/outside/network.js'), P = require('../home/world/areas/plan.js'), K = require('../home/world/areas/links.js'), D = require('../home/world/areas/dam/shape.js');
const { fallAt } = require('../home/world/outside/roadline.js');
const land = require('./landfile.js').openedLand();
const mix = (a, b, t) => a + (b - a) * t, SINK = 0.15, MOST = 0.3;   // a road without heights of its own is drawn SINK over the ground at its middle

/** a line every `step` metres: [{ x, z, y, s, nx, nz }], n the way across it */
function walk(p, y, step = 2) {
  const s = N.runs(p), out = []; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = s[i] - s[i - 1], n = Math.max(1, Math.ceil(l / step)); for (let k = 0; k < n; k++) { const t = k / n; out.push({ x: mix(ax, bx, t), z: mix(az, bz, t), y: y ? mix(y[i - 1], y[i], t) : null, s: s[i - 1] + l * t, nx: -(bz - az) / l, nz: (bx - ax) / l }); } }
  return out;
}
const onBridge = (r, s, m = 0) => N.BRIDGES.some((b) => b.road === r.name && s > b.from - m && s < b.to + m);
/** where the ground stands over a road or falls away under its edge */
function offRoad(ground) {
  const bad = []; for (const r of N.ROADS) { let worst = 0, at = ''; const long = N.runs(r.p).at(-1); for (const q of walk(r.p, r.y)) { if (onBridge(r, q.s, 1)) continue; const mid = q.y ?? ground(q.x, q.z) + SINK, lean = r.lean ? r.lean[Math.round(q.s / long * (r.lean.length - 1))] : 0;   // a road laid by roadline.js leans in its bends and has a crown between them
    for (const o of [-1, -0.5, 0, 0.5, 1]) { const x = q.x + q.nx * o * r.w / 2, z = q.z + q.nz * o * r.w / 2, y = mid + (r.lean ? fallAt(lean, o * r.w / 2) : 0), gap = y - ground(x, z), over = Math.max(-gap, gap - MOST); if (over > worst) { worst = over; at = `${gap < 0 ? 'ground over it' : 'ground too low'} by ${over.toFixed(2)} m, ${q.s.toFixed(0)} m along at ${x.toFixed(0)}, ${z.toFixed(0)}`; } } }
  if (worst > 0.02) bad.push(`${r.name}: ${at}`); }
  return bad;
}
test('no road has ground over it, or more than 0.3 m under its edge, and one bump of half a metre is found', () => {
  assert.deepEqual(offRoad(land.at), []);
  const r = N.ROADS.find((q) => q.name === 'the mountain road'), [x, z] = r.p[Math.floor(r.p.length / 2)];
  const bad = offRoad((a, b) => land.at(a, b) + 0.5 * Math.max(0, 1 - Math.hypot(a - x, b - z) / 3)); assert.equal(bad.length, 1); assert.match(bad[0], /mountain road: ground over it/);
});

test('no road without heights of its own is steeper than 9 % on the finished ground', () => {
  for (const r of N.ROADS) { if (r.y) continue; const q = walk(r.p, null, 4).filter((v) => !onBridge(r, v.s, 1)); for (let i = 0, j = 0; j < q.length; j++) { while (q[j].s - q[i].s > 24) i++; const run = q[j].s - q[i].s; if (run < 20 || onBridge(r, (q[i].s + q[j].s) / 2, 1)) continue; const g = Math.abs(land.at(q[j].x, q[j].z) - land.at(q[i].x, q[i].z)) / run; assert.ok(g < 0.095, `${r.name}: ${(100 * g).toFixed(1)} % at ${q[j].x.toFixed(0)}, ${q[j].z.toFixed(0)}`); } }
});

test('the river lies in a valley: its bed under the water, and the ground beside it over the water and climbing away', () => {
  const R = N.RIVER, dry = [], low = [], flat = [];
  R.p.forEach(([x, y, z], i) => { if (!i || i === R.p.length - 1 || Math.hypot(x, z) > 6000) return; const a = R.p[i - 1], b = R.p[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l, clear = (d) => !N.BRIDGES.some((q) => Math.hypot(q.at[0] - x, q.at[1] - z) < d);
    if (land.at(x, z) > y - 0.3) dry.push(`${x.toFixed(0)}, ${z.toFixed(0)}: ${(land.at(x, z) - y).toFixed(2)}`);
    for (const s of [-1, 1]) { const at = (d) => land.at(x + nx * s * d, z + nz * s * d), h = R.half[i], v = Math.min(R.valley[i], 40);
      // the inside of a bend, a pool, or a ditch's own mouth may reach the water; the shore may not lie under it for long
      if (at(h + 0.3 * v) < y - 0.1) low.push(`${x.toFixed(0)}, ${z.toFixed(0)} side ${s}: ${(at(h + 0.3 * v) - y).toFixed(2)}`); const mouth = N.DITCHES.some((d) => d.p.some((q) => Math.hypot(q[0] - x - nx * s * (h + v), q[2] - z - nz * s * (h + v)) < 16)); if (i > 12 && clear(60) && !mouth && at(h + v) < y + 0.05) flat.push(`${x.toFixed(0)}, ${z.toFixed(0)} side ${s}`); } });
  assert.deepEqual(dry, [], 'the bed stands over the water'); assert.deepEqual(low, [], 'the shore lies under the water'); assert.deepEqual(flat, [], 'no valley side');
});

test('nothing is filled in under a bridge', () => {
  for (const b of N.BRIDGES) { const r = N.ROADS.find((q) => q.name === b.road), mid = (b.from + b.to) / 2; for (const q of walk(r.p, r.y, 3)) { if (q.s < b.from || q.s > b.to) continue; const y = land.at(q.x, q.z); assert.ok(y < b.deck + 0.05, `${b.road}: ground at ${y.toFixed(2)}, deck ${b.deck.toFixed(2)}`); if (Math.abs(q.s - mid) < 4) assert.ok(y < b.deck - 1.5, `${b.road}: ${(b.deck - y).toFixed(2)} m of room under its middle`); } }
});

test('every ditch is a ditch: the ground lies at its line, and higher beside it', () => {
  for (const d of N.DITCHES) { let deep = 0, n = 0; for (let i = 1; i < d.p.length - 2; i++) { const [x, y, z] = d.p[i], b = d.p[i + 1], l = Math.hypot(b[0] - x, b[2] - z), nx = -(b[2] - z) / l, nz = (b[0] - x) / l, g = land.at(x, z); assert.ok(g < y + 0.3, `${d.road}: ${(g - y).toFixed(2)} m over its line at ${x.toFixed(0)}, ${z.toFixed(0)}`); n++; if (Math.min(land.at(x + 5 * nx, z + 5 * nz), land.at(x - 5 * nx, z - 5 * nz)) > g + 0.15) deep++; }
    assert.ok(deep > 0.8 * n, `${d.road}: a ditch at ${deep} of ${n} points`); }
});

test('the flat ground is flat, at its own height and slope', () => {
  for (const f of N.FLATS) for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const lx = i / 8 * (f.w / 2 - 6), lz = j / 8 * (f.d / 2 - 6), [x, z] = P.toWorld(f, lx, lz), s = f.slope || [0, 0], want = f.y + s[0] * lx + s[1] * lz; assert.ok(Math.abs(land.at(x, z) - want) < 0.35, `${f.name}: ${land.at(x, z).toFixed(2)} m, ${want.toFixed(2)} asked, own ${lx.toFixed(0)}, ${lz.toFixed(0)}`); }
});

/** where the ground beside a road, up to 13 m past its edge, stands up in teeth: a bank to the river or a ditch cut off sheer, or rock by the mountain road that goes up and down along it */
function teeth(ground) {
  const bad = [], wet = [...N.DITCHES.map((d) => d.p), N.RIVER.p]; for (const r of N.ROADS) { const line = walk(r.p, null, 1), at = (q, v) => ground(q.x + q.nx * v, q.z + q.nz * v); let sheer = 0, where = '';
    for (const e of [-1, 1]) for (let o = 2; o <= 13; o++) { const v = e * (r.w / 2 + o), h = line.map((q) => at(q, v)), rough = [];
      if (r.wall) { for (let i = 9; i < h.length - 9; i++) rough.push(Math.max(...[3, 5, 7, 9].map((p) => Math.abs(h[i] - (h[i - p] + h[i + p]) / 2)))); rough.sort((a, b) => a - b); const most = rough[Math.floor(0.98 * rough.length)]; if (most > ROUGH) bad.push(`${r.name}: teeth of ${most.toFixed(1)} m, ${v.toFixed(1)} m out`); continue; }
      line.forEach((q, i) => { const s = Math.abs(h[i] - at(q, v - e)); if (s > 1.2 && s > sheer && wet.some((p) => p.some((w) => Math.hypot(w[0] - q.x, w[2] - q.z) < 45))) { sheer = s; where = `${q.s.toFixed(0)} m along, ${v.toFixed(1)} m out`; } }); }
    if (sheer) bad.push(`${r.name}: a bank ${sheer.toFixed(1)} up to 1, ${where}`); }
  return bad;
}
const ROUGH = 5;   // m: what one place in fifty along the mountain road may stand out from the ground a few metres before and after it
test('no road has a saw of teeth beside it: its banks slope to the water, the rock runs on along it, and one ditch cut off sheer is found', () => {
  assert.deepEqual(teeth(land.at), []);
  const r = N.ROADS.find((q) => q.name === 'to the dam'), q = walk(r.p, null, 1).find((v) => v.s > 450);
  const bad = teeth((x, z) => land.at(x, z) - (Math.hypot(x - q.x - 9 * q.nx, z - q.z - 9 * q.nz) < 3 ? 4 : 0)); assert.equal(bad.length, 1); assert.match(bad[0], /to the dam: a bank/);
});

test('the bigger dam meets the rock at both ends and stands on ground at its foot, at every height', () => {
  const g = D.gaps((x, z) => { const [a, b] = P.toWorld(P.AREAS.dam, x, z); return land.at(a, b) - D.FOOT; });
  assert.deepEqual(g.slice(0, 4), [], `${g.length} places`);
});

test('there is one copy of every road, and the land costs at most what was allowed for it', () => {
  assert.equal(K.ROADS, N.ROADS); assert.equal(K.curve, N.curve); assert.ok(land.tiles.length <= 1600,`${land.tiles.length} tiles`);   // 270 while the square was 12.8 km across; it is 15.4 now, with the south's rock and its floor on finer tiles, and the ground dug for the valley's and the hidden canyon's roads; 531 with the south loop, the main road and the gooseneck's dug in, and the race circuit's hills; 591 with the two climbs cut in the rock, which is drawn at a metre beside them, and the road to the west one; 645 with the east climb, the road to it and the three into the race circuit, whose ground stays as fine as every other road's; 699 with the race circuit's hills and banks, and the free tower, its ledge, the arch's feet and the slot, whose faces are lost on anything coarser than 1.25 m: 1.24 MB more to download and 1.9 MB more in memory; 816 with the drift track in its bowl and the four roads up into the high rock, three in the north-east and the one over the river, each drawn at 1.25 m beside its bed as every climb is: 18.74 MB pressed, which is 2.85 MB more to download, and 5.0 MB more in memory; 1185 with the whole network in, 56 km more of road, half of it high in the rock and at 1.25 m beside its bed: 27.79 MB pressed, 9.0 MB more to download, in three files, and 17 MB more in memory
});
