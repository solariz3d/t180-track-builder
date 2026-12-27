// facing.js: WHICH WAY A STEEP FACE OF THE LAND LOOKS, for the light. A point on a ledge says "up", and a triangle that hangs from it down the cliff carries that to its foot: in the game it catches the sun like flat sand, a pale stripe
// down the rock. The hub's shader puts that right dot by dot (outside/landskin.js drawnNormal), and so does the painter of the land's pictures (worldland.js drawn). The game takes a mesh's points at their word, so here the points are told.
//
//   faced(mesh, drawn, steepNy) -> the mesh with its steep faces' points looking the way their faces do, by `drawn`, the mean over the steep faces that meet there. The same faces in the same order, at the same places.
//                                 A point that a gentle face shares with a steep one is laid twice, or the ledge would turn dark with the wall. steepNy: a face whose normal rises less than this is steep
//   A face that stands exactly upright is a strip that hides the joint between two squares: its points say already what the land beside it says, and they are left.
'use strict';
const UPRIGHT = 1e-3, MOST = 65535;   // MOST: points a mesh of the game can have
function faced(mesh, drawn, steepNy) {
  const { positions: P, normals: N, indices: I } = mesh, n = P.length / 3, sum = new Float64Array(3 * n), steepAt = new Uint8Array(n), gentleAt = new Uint8Array(n), steep = new Uint8Array(I.length / 3), g = { p: P };
  for (let t = 0; t < steep.length; t++) {
    const q = [I[3 * t], I[3 * t + 1], I[3 * t + 2]], e = [0, 1, 2].map((k) => P[3 * q[1] + k] - P[3 * q[0] + k]), f = [0, 1, 2].map((k) => P[3 * q[2] + k] - P[3 * q[0] + k]), c = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], area = Math.hypot(...c), up = Math.abs(c[1]) / area;
    if (!(area > 0) || up < UPRIGHT || up >= steepNy) { for (const v of q) gentleAt[v] = 1; continue; }
    steep[t] = 1; for (const v of q) { steepAt[v] = 1; const w = drawn([N[3 * v], N[3 * v + 1], N[3 * v + 2]], g, q); for (let k = 0; k < 3; k++) sum[3 * v + k] += w[k] * area; }
  }
  const twice = []; for (let v = 0; v < n; v++) if (steepAt[v] && gentleAt[v]) twice.push(v);
  if (n + twice.length > MOST) throw new Error(`look: ${mesh.name} would have ${n + twice.length} points, more than the game takes`);
  const more = (a, w) => { const o = new Float32Array(a.length + w * twice.length); o.set(a); twice.forEach((v, i) => { for (let k = 0; k < w; k++) o[a.length + w * i + k] = a[w * v + k]; }); return o; };
  const at = new Map(twice.map((v, i) => [v, n + i])), out = { ...mesh, positions: more(P, 3), normals: more(N, 3), uvs: more(mesh.uvs, 2), indices: Uint16Array.from(I, (v, i) => (steep[Math.floor(i / 3)] && at.has(v) ? at.get(v) : v)) };
  for (let v = 0; v < n; v++) { if (!steepAt[v]) continue; const l = Math.hypot(sum[3 * v], sum[3 * v + 1], sum[3 * v + 2]); if (!(l > 0)) continue; const to = at.has(v) ? at.get(v) : v; for (let k = 0; k < 3; k++) out.normals[3 * to + k] = sum[3 * v + k] / l; }
  return out;
}
module.exports = { faced };
