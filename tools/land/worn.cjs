'use strict';
// tools/land/worn.cjs: THE ROCK'S THIN BLADES TAKEN OFF. Where two cuts in a wall nearly meet, a blade of rock one or two points wide is left between them, and on the drawn land it is a
// tooth, or a row of them. No rock stands like that for long: what is thinner than BODY falls, down to where it has a body, and what then stands free ends flat and blunt.
//
//   wear(H, N, { cell, may })   -> { H, taken, most }   H: N x N heights, `cell` m apart, not changed; the new ones are given back. may(i, j) from 0 to 1: how much of it may be done at
//                               a point (a road's ground, a place's, a wall built to be thin: 0). taken: how many points came down by over 1 m; most: the most, m
//
// It only takes away. The lowest of all round a point, then the highest of those (an opening): it leaves every shape a disc of the least body fits into exactly as it was. So a mesa keeps its edge, a wide
// buttress its line and a crack its depth. Rock that stood less than FROM over that keeps its roughness: that is grain, and no blade.
// (Filling the gaps between blades first, to make one tower of a cluster, was tried: it brought no tower back and closed the cracks in the walls beside them, which then looked melted. So did rounding the new tops: from the road they were domes.)
const REACH = 2, FROM = 1.5, ALL = 4;   // points: the disc is 2 x REACH + 1 of them across, 20 to 25 m at 5 m a point; m over the opened shape: from here a thing is taken, and from here on all of it
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

function wear(H, N, { cell = 5, may = () => 1 } = {}) {
  if (!(N > 0) || H.length !== N * N) throw new Error(`worn: ${H.length} heights are not ${N} x ${N}`);
  if (!(cell > 0)) throw new Error(`worn: points must stand some way apart (${cell})`);
  const R = Math.max(1, Math.round(REACH * 5 / cell)), rows = []; for (let b = -R; b <= R; b++) rows.push([b, Math.floor(Math.sqrt(R * R + 1 - b * b))]);
  // over the disc, row by row; at the edge of the land the nearest point there is stands for what lies past it
  const over = (from, pick) => { const to = new Float32Array(N * N), wide = new Map(); for (const [, a] of rows) if (!wide.has(a)) wide.set(a, new Float32Array(N * N));
    for (const [a, line] of wide) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let v = from[j * N + i]; for (let d = 1; d <= a; d++) v = pick(v, pick(from[j * N + Math.max(0, i - d)], from[j * N + Math.min(N - 1, i + d)])); line[j * N + i] = v; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let v = wide.get(rows[R][1])[j * N + i]; for (const [b, a] of rows) v = pick(v, wide.get(a)[Math.min(N - 1, Math.max(0, j + b)) * N + i]); to[j * N + i] = v; }
    return to; };
  const low = (a, b) => (a < b ? a : b), high = (a, b) => (a > b ? a : b), open = over(over(H, low), high), out = Float32Array.from(H);
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { const off = H[k] - open[k]; if (off <= FROM) continue; const w = ss(FROM, ALL, off) * may(i, j); out[k] = H[k] - w * off; }
  let taken = 0, most = 0;
  for (let k = 0; k < N * N; k++) { const d = H[k] - out[k]; if (d > 1) taken++; if (d > most) most = d; }
  return { H: out, taken, most };
}
module.exports = { wear, FROM, ALL };
