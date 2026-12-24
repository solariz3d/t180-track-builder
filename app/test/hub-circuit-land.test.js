// hub-circuit-land.test.js: node --test app/test/hub-circuit-land.test.js
// THE RACE CIRCUIT'S UPPER HALF: the ground carries the road's line (tools/land/circuit_land.cjs), its side valleys drain, and the bridge it crosses itself on (app/home/world/areas/circuit_bridge)
// stands where the two roads cross, with room under it and its feet in rock.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const P = require('../home/world/areas/plan.js'), { sizesOf, archAt, TRUSS } = require('../home/world/areas/circuit_bridge/shape.js'), land = require('./landfile.js').openedLand();
const mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const { LAP, HOLLOWS, ARCH } = require('../../tools/land/circuit_land.cjs')({ noise: () => 0, ss, mix }), place = P.BESIDE.circuit_bridge, size = sizesOf(place);

// where the lap crosses itself at the bridge (it does so once more, at the Needle): the point, the height of both roads there, and the way the upper one runs
const crossing = (() => {
  for (let i = 0; i + 1 < LAP.length; i++) for (let j = i + 4; j + 1 < LAP.length; j++) {
    const [a, b, c, d] = [LAP[i], LAP[i + 1], LAP[j], LAP[j + 1]], r = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]], k = r[0] * q[1] - r[1] * q[0];
    const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k;
    if (t >= 0 && t < 1 && u >= 0 && u < 1 && Math.hypot(a[0] - place.x, a[1] - place.z) < 100) return { x: a[0] + r[0] * t, z: a[1] + r[1] * t, over: mix(a[2], b[2], t), under: mix(c[2], d[2], u), way: Math.atan2(r[1], r[0]) * 180 / Math.PI };
  } return null; })();

// the lorries' tunnel under the track: the land is dug 13 m to each side of its middle (circuit_land.cjs RAMP), and the sides of the digging take 2 m more
const pits = P.BESIDE.circuit_pits, TUNNEL = require('../home/world/areas/circuit_pits/layout.js').TUNNEL, DUG = 13 + 2, inDigging = (x, z) => { const [a, b] = P.toLocal(pits, x, z); return Math.abs(a - TUNNEL.x) < DUG && Math.abs(b) < 7.5; };

// the Needle: the upper road goes over a stone arch there. The lower one, 34 m under it, is not left out: its ground is open to the sky of the arch
const onArch = (x, z, y) => y > 45 && Math.hypot(x - ARCH.x, z - ARCH.z) < ARCH.arch;

test('the ground lies just under the circuit\'s line all the way, but for the gaps the bridge and the stone arch span and the tunnel under the straight', () => {
  for (const [x, z, y] of LAP) { if (inDigging(x, z) || onArch(x, z, y)) continue; if (Math.abs(y - place.y) < 1 && Math.hypot(x - place.x, z - place.z) < size.end) continue; const e = y - land.at(x, z); assert.ok(e > 0.1 && e < 2, `${e.toFixed(2)} m under the road at ${x}, ${z}`); } });

test('over the tunnel the track\'s tar has no hole, from edge to edge, and a piece left out is found', async () => {
  const R = require('../home/world/areas/circuit/ribbon.js'), Q = require('../home/world/outside/circuit_line.js').layCircuit(require('../home/world/outside/roadline.js').layRoad), pieces = R.lengths(Q, await R.wearOf(Q));
  const over = ({ pos: V, index: I }, x, z) => { for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map((i) => [V[3 * i], V[3 * i + 2], V[3 * i + 1]]), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (!d) continue;
    const l = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (z - c[1])) / d, m = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (z - c[1])) / d; if (l > -1e-6 && m > -1e-6 && l + m < 1 + 1e-6 && Math.abs(l * a[2] + m * b[2] + (1 - l - m) * c[2] - pits.y) < 0.02) return true; } return false; };
  const bare = (list) => { let n = 0; for (let x = TUNNEL.x - DUG; x <= TUNNEL.x + DUG; x++) for (let z = -7.4; z < 7.5; z += 0.74) { const w = P.toWorld(pits, x, z); if (!list.some((q) => over(q, w[0], w[1]))) n++; } return n; };
  const mid = P.toWorld(pits, TUNNEL.x, 0); assert.equal(bare(pieces), 0); assert.ok(bare(pieces.filter((q) => !over(q, mid[0], mid[1]))) > 100); });

// the lowest height water must reach to get from a place down to the floor (under 8 m), going the best way there is, on a grid of 8 m
function toFloor(x0, z0) { const S = 8, seen = new Set(), heap = [[land.at(x0, z0), 0, 0]], put = (e) => { let i = heap.push(e) - 1; while (i && heap[(i - 1) >> 1][0] > e[0]) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1; } heap[i] = e; };
  const take = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= e[0]) break; heap[i] = heap[k]; i = k; } heap[i] = e; } return top; };
  while (heap.length) { const [need, i, j] = take(), key = i + ',' + j; if (seen.has(key)) continue; seen.add(key); if (land.at(x0 + i * S, z0 + j * S) < 8) return need; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (Math.abs(i + a) < 90 && Math.abs(j + b) < 90) put([Math.max(need, land.at(x0 + (i + a) * S, z0 + (j + b) * S)), i + a, j + b]); } return Infinity; }
// a road that leans lies across a valley's bed like a sill, as high as its tar rises from edge to edge (a pipe takes the water under it); no earth beside it may add to that
const Q = require('../home/world/outside/circuit_line.js').layCircuit(require('../home/world/outside/roadline.js').layRoad), sill = (x, z) => { let d = 40, y = 0; Q.p.forEach((q, i) => { const e = Math.hypot(q[0] - x, q[1] - z); if (e < d) { d = e; y = Math.abs(Q.lean[i]) * Q.w[i]; } }); return y; };
test('water that falls in a side valley runs out to the floor: nowhere along its bed must it climb more than two metres first, and the lean of a road across it', () => {
  for (const p of HOLLOWS) for (let i = 0; i + 1 < p.length; i++) for (let t = 0; t < 1; t += 0.25) { const x = mix(p[i][0], p[i + 1][0], t), z = mix(p[i][1], p[i + 1][1], t), y = land.at(x, z), need = toFloor(x, z); assert.ok(need < y + 2 + sill(x, z), `it stands ${(need - y).toFixed(1)} m deep at ${x.toFixed(0)}, ${z.toFixed(0)}`); } });

test('the bridge stands on the crossing, at the upper road\'s height and along it', () => {
  assert.ok(crossing); assert.ok(Math.hypot(place.x - crossing.x, place.z - crossing.z) < 1, `${crossing.x.toFixed(1)}, ${crossing.z.toFixed(1)}`);
  assert.ok(Math.abs(place.y - crossing.over) < 0.1, `${crossing.over}`); assert.ok(Math.abs(place.heading - crossing.way) < 1, `${crossing.way}`); });

test('there is room under it for the road below, over its whole width', () => { for (const z of [-8, 0, 8]) assert.ok(place.y + archAt(size, z) - 0.5 - crossing.under > 18, `${z}`); });

test('its feet stand in rock, and both its ends on the ground', () => { for (const e of [-1, 1]) for (const s of [-1, 1]) {
  const foot = land.at(...P.toWorld(place, s * TRUSS.x, e * (size.half + 3))); assert.ok(foot > place.y - size.drop - 5.5, `the block hangs free: ground ${foot.toFixed(1)}`);
  const at = land.at(...P.toWorld(place, s * 6, e * (size.end + 1))); assert.ok(Math.abs(at - place.y) < 1.6, `ground ${at.toFixed(1)} at the deck's end`); } });
