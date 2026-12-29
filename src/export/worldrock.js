// worldrock.js: THE BROKEN ROCK AND THE STONES BESIDE A ROAD, WITH NOTHING IN THEM THAT NOBODY SEES. The hub lays them out with three points to a face, since rock breaks along planes and no two faces of it share a
// normal (roadside/broken.js). So they are the heaviest thing there is for each face of it. That look stays: an edge one can see stays an edge.
//
//   laidLight(pieces, { at, deep, lean }) -> pieces     pieces (worldroads.js sidePieces) with flat faces; a piece that loses nothing comes back as it was. The buried faces go, and then what shared does
//   shared(pieces, lean) -> pieces                      only that
//     at(x, z)   the height of the land there
//     deep       m: a face goes that lies so far under the land, or farther, all of it: every stone has its foot in the ground, and the rock runs on under it
//     lean       degrees: faces that meet in a point, wear one spot of their picture there and all look the same way to within so much of their middle share that point, with the normal of that middle. Two halves of one flat break do; two sides of an edge do not
// A DRESSED PIECE IS SHARED AFTER IT IS DRESSED (worldwrite.js stepped): the look gives each face its side of the picture and its own tint (worldlook.js rocky), so points shared before come apart there again, and faces that
// could have shared had been kept from each other by a third one of another tint.
//
// Where the land lies between a face's points is asked every REACH metres along it, so that no hollow is missed.
'use strict';
const REACH = 0.5, HAIR = 1e4;   // m; points nearer to each other than a tenth of a millimetre are one

function buried(P, a, b, c, at, deep) {
  const under = (x, y, z) => at(x, z) - y >= deep, ax = P[a], ay = P[a + 1], az = P[a + 2], bx = P[b] - ax, by = P[b + 1] - ay, bz = P[b + 2] - az, cx = P[c] - ax, cy = P[c + 1] - ay, cz = P[c + 2] - az;
  if (!under(ax, ay, az) || !under(P[b], P[b + 1], P[b + 2]) || !under(P[c], P[c + 1], P[c + 2])) return false;
  const n = Math.max(2, Math.ceil(Math.max(Math.hypot(bx, bz), Math.hypot(cx, cz), Math.hypot(bx - cx, bz - cz)) / REACH)); for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) if (!under(ax + (bx * i + cx * j) / n, ay + (by * i + cy * j) / n, az + (bz * i + cz * j) / n)) return false;
  return true;
}

function laidLight(pieces, { at, deep, lean }) {
  if (!(deep >= 0)) throw new Error(`worldrock: ${deep} m deep`); return light(pieces, lean, (P, a, b, c) => buried(P, a, b, c, at, deep));
}
const shared = (pieces, lean) => light(pieces, lean, () => false);
function light(pieces, lean, unseen) {
  if (!(lean >= 0 && lean < 45)) throw new Error(`worldrock: a lean of ${lean} degrees`); const near = Math.cos(lean * Math.PI / 180);
  return pieces.map((p) => {
    const { positions: P, normals: N, uvs: U, indices: I } = p, kept = [], points = new Map();
    for (let t = 0; t < I.length; t += 3) { const a = 3 * I[t], b = 3 * I[t + 1], c = 3 * I[t + 2]; if (!unseen(P, a, b, c)) kept.push(I[t], I[t + 1], I[t + 2]); }
    // every place has its groups of faces: what each has in it (the corners, by where they stand in `kept`) and the sum of their normals
    kept.forEach((v, i) => { const key = `${Math.round(P[3 * v] * HAIR)},${Math.round(P[3 * v + 1] * HAIR)},${Math.round(P[3 * v + 2] * HAIR)},${U[2 * v]},${U[2 * v + 1]}`, n = [N[3 * v], N[3 * v + 1], N[3 * v + 2]]; let groups = points.get(key); if (!groups) points.set(key, groups = []);
      const fits = (g) => { const s = g.sum.map((q, k) => q + n[k]), l = Math.hypot(...s); return l > 0 && [...g.normals, n].every((q) => (q[0] * s[0] + q[1] * s[1] + q[2] * s[2]) / l >= near); }, g = groups.find(fits); if (!g) groups.push({ v, sum: n.slice(), normals: [n], corners: [i] }); else { g.sum = g.sum.map((q, k) => q + n[k]); g.normals.push(n); g.corners.push(i); } });
    const all = [...points.values()].flat(); if (kept.length === I.length && all.length >= P.length / 3) return p; if (!kept.length) return null;
    const positions = new Float32Array(3 * all.length), normals = new Float32Array(3 * all.length), uvs = new Float32Array(2 * all.length), indices = new Uint32Array(kept.length);
    all.forEach((g, k) => { const l = Math.hypot(...g.sum); for (let c = 0; c < 3; c++) { positions[3 * k + c] = P[3 * g.v + c]; normals[3 * k + c] = g.sum[c] / l; } uvs[2 * k] = U[2 * g.v]; uvs[2 * k + 1] = U[2 * g.v + 1]; for (const i of g.corners) indices[i] = k; });
    return { ...p, positions, normals, uvs, indices };
  }).filter(Boolean);
}
module.exports = { laidLight, shared };
