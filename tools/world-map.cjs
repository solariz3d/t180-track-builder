// world-map.cjs: THE MAP FROM ABOVE for the menu of places, out of the hub's own land and roads.
//
//   node tools/world-map.cjs        writes src/export/script/map.lua (roads and river, metres) and src/export/script/pictures/map.dds (the ground alone)
//
// Run it again after a change of the land or the roads. The picture is north up and west left, the square the land's tiles cover; light and shade in the hub's ink. The roads are lines, drawn by the script, so they stay thin
// at any size and can grow. BC7, a byte a dot, 3.1 MB on the card with its smaller copies.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url'), { encodeDds } = require('../src/texture/dds.js'), { packDds } = require('../src/export/worldpictures.js');
const APP = path.join(__dirname, '../app'), OUT = path.join(__dirname, '../src/export/script'), SIDE = 1536, MOST = 7;   // SIDE: dots along a side. MOST: metres a road's line may stray from the road
const from = (f) => import(pathToFileURL(path.join(APP, 'home/world', f)).href), mix = (a, b, t) => a + (b - a) * t, unit = (v) => Math.max(0, Math.min(1, v));
const ROAD_OF = { hub: 'down the river', drift: 'the drift circuit' };   // a place lies on the road nearest to it; these two on another

// a line with only the points it needs: no dropped point lies further than `most` from it
function thin(p, most) {
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const todo = [[0, p.length - 1]];
  while (todo.length) { const [a, b] = todo.pop(), [x, z] = p[a], dx = p[b][0] - x, dz = p[b][1] - z, l = Math.hypot(dx, dz); let far = most, at = -1;
    for (let i = a + 1; i < b; i++) { const u = l ? unit(((p[i][0] - x) * dx + (p[i][1] - z) * dz) / l / l) : 0, d = Math.hypot(p[i][0] - x - u * dx, p[i][1] - z - u * dz); if (d > far) { far = d; at = i; } }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); } }
  return p.filter((_, i) => keep[i]).map((q) => [Math.round(q[0]), Math.round(q[1])]);
}

// light from the north-west, as maps have it, and the height itself: low ground is the hub's ink, high ground its raised blue
function ground(land, HALF) {
  const N = SIDE, m = 2 * HALF / N, H = new Float32Array(N * N), rgba = new Uint8Array(4 * N * N), INK = [15, 18, 34], HIGH = [40, 48, 88], L = [-0.55, 0.62, -0.56];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = land.at(HALF - (i + 0.5) * m, HALF - (j + 0.5) * m);
  const get = (i, j) => H[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const sx = (get(i + 1, j) - get(i - 1, j)) / (2 * m), sz = (get(i, j + 1) - get(i, j - 1)) / (2 * m), light = Math.max(0, (-sx * L[0] + L[1] - sz * L[2]) / Math.hypot(sx, 1, sz)) / L[1];
    const up = Math.pow(unit((get(i, j) + 6) / 420), 0.6), k = mix(0.45, 1, up) * mix(0.35, 1, Math.min(1.7, light)), edge = Math.min(1, Math.min(i, j, N - 1 - i, N - 1 - j) * m / 900), soft = edge * edge * (3 - 2 * edge);   // its own edge goes over into the screen's ink
    for (let c = 0; c < 3; c++) rgba[(j * N + i) * 4 + c] = Math.max(0, Math.min(255, Math.round(mix(INK[c], INK[c] * 0.6 + mix(INK[c] * 0.9, HIGH[c], up) * k, soft)))); rgba[(j * N + i) * 4 + 3] = 255;
  }
  return { width: N, height: N, rgba };
}

(async () => {
  const { HALF } = await from('outside/land.js'), NET = await from('outside/network.js'), { layCircuit } = await from('outside/circuit_line.js'), { layRoad } = await from('outside/roadline.js'), { WAYS } = await from('outside/drift_line.js');
  const rows = NET.ROADS.filter((R) => !/, the round$|, its round$/.test(R.name)).map((R) => ({ name: R.name, kind: R.kind === 'dirt' ? 'dirt' : R.w >= 9.5 ? 'main' : 'road', p: thin(R.p, MOST) })), Q = layCircuit(layRoad);
  rows.push({ name: 'the racing circuit', kind: 'track', p: thin([...Q.p, Q.p[0]].map((q) => [q[0], q[1]]), 4) }); for (const W of WAYS) if (W.name === 'the lap') rows.push({ name: 'the drift circuit', kind: 'track', p: thin([...W.p, W.p[0]], 4) });
  const river = thin(NET.RIVER.p.map((q) => [q[0], q[2] ?? q[1]]), MOST), flat = (p) => p.flat().join(','), roadOf = Object.entries(ROAD_OF).map(([id, name]) => { const i = rows.findIndex((r) => r.name === name); if (i < 0) throw new Error(`world-map: no road is called "${name}"`); return `${id} = ${i + 1}`; });
  const packed = packDds(encodeDds(ground(require(path.join(APP, 'test/landfile.js')).openedLand([]), HALF)));
  fs.mkdirSync(path.join(OUT, 'pictures'), { recursive: true }); fs.writeFileSync(path.join(OUT, 'pictures/map.dds'), packed.bytes);
  fs.writeFileSync(path.join(OUT, 'map.lua'), `-- map.lua: written by tools/world-map.cjs from the hub's land and roads, not by hand. Metres, x and z in turn, west +x, north +z. of: the road a place lies on where that is not the nearest one\nlocal MAP = { half = ${HALF}, of = { ${roadOf.join(', ')} }, river = {${flat(river)}}, roads = {\n${rows.map((r) => `  { kind = '${r.kind}', ${flat(r.p)} },   -- ${r.name}`).join('\n')}\n} }\n`);
  console.log(`${rows.length} roads, ${rows.reduce((s, r) => s + r.p.length, 0)} points; picture ${SIDE} x ${SIDE}, ${packed.bytes.length} bytes, off by ${packed.rms.toFixed(2)} of 255, ${packed.worst} at worst`);
})().catch((e) => { console.error(e); process.exit(1); });
