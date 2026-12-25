// app/home/world/farcars_cut.js: A CAR AS IT IS SEEN FROM FAR OFF, in one shape. No page and no GPU: plain arrays in, plain arrays out, so a worker runs it
// (farcars_worker.js) and a test can.
//
// A car is some fifteen meshes, each with its material. From so far that one of its panels is a pixel or two, a shape with a colour of its own at every point gives the
// same picture in one draw. Every point in one small block of space becomes one point, in their middle. What it wears is kept apart by the way it faces, so the two sides
// of a thin panel do not mix, and is the mean of the triangles round it by their size, as a picture's own small versions are the mean of it.
//
//   farShape({ groups, pictures }, { cell, most }) -> { position, normal, color, surface, index, cell, was }
//     groups    [{ positions, normals, uvs, indices, picture, color, roughness, metalness, clearcoat, blend, cut }]   a material's mesh each. picture: its place in
//               `pictures`, or -1; color: [r, g, b], linear, times the picture. blend: seen through; cut: the cover under which a point of it is not drawn, or 0
//     pictures  [{ side, data }]   side x side points of four bytes, first row at v 0: the square root of the linear colour, and the cover
//     cell      m, the block's side; it grows until the shape has at most `most` triangles
//     color     linear, 3 a point. surface: roughness, metalness, clearcoat, the coat's roughness, 4 a point. was: the triangles it came with
// Where faces that look different ways become one point, that point is rougher than they were: as smooth as they, it would be one small mirror of the sky where there were
// many that each showed something else. How far their directions fell apart is told by how short their mean is.
// Glass that shows more than half of what is behind it is left out: what is behind it is in the shape.
const SEE_THROUGH = 0.5, COAT = 0.04;   // COAT: a clear coat's own roughness, as the whole car's materials have it (world.js pbrFor)
const rougher = (r, len) => Math.min(1, (r ** 4 + 2 * (1 - Math.min(1, len))) ** 0.25);   // a surface's spread is the fourth power of its roughness; the mean's shortfall is added to it

export function farShape({ groups, pictures = [] } = {}, { cell = 0.06, most = 14000 } = {}) {
  if (!Array.isArray(groups) || !groups.length) throw new TypeError('farcars: a car is { groups, pictures }');
  if (!(cell > 0) || !(most > 0)) throw new RangeError('farcars: the block and the count are above nothing');
  const all = groups.reduce((n, g) => n + g.indices.length / 3, 0);
  for (let c = cell; ; c *= 1.15) { const s = gather(groups, pictures, c); if (!s.index.length) throw new Error('farcars: nothing of this car is left to show'); if (s.index.length / 3 <= most) return { ...s, cell: c, was: all }; }
}

const SIDES = 6;
function gather(groups, pictures, cell) {
  const blocks = new Map(), at = [], points = new Map(), sum = [], had = new Set(), index = [];   // at: a block's points, summed, and their weight; sum: what a point wears, summed
  const blockOf = (x, y, z) => { const k = (Math.floor(x / cell) + 512) * 1048576 + (Math.floor(y / cell) + 512) * 1024 + Math.floor(z / cell) + 512; let b = blocks.get(k); if (b === undefined) { b = at.length / 4; blocks.set(k, b); at.push(0, 0, 0, 0); } return b; };
  const px = [0, 0, 0, 1];
  const look = (g, u, v) => {   // the picture at (u, v), repeated as the card repeats it, into px
    const p = g.picture >= 0 ? pictures[g.picture] : null; if (!p) { px[0] = px[1] = px[2] = px[3] = 1; return; }
    const n = p.side, i = Math.min(n - 1, Math.floor((u - Math.floor(u)) * n)), j = Math.min(n - 1, Math.floor((v - Math.floor(v)) * n)), o = 4 * (j * n + i);
    for (let k = 0; k < 3; k++) px[k] = (p.data[o + k] / 255) ** 2; px[3] = p.data[o + 3] / 255; };
  for (const g of groups) {
    const P = g.positions, N = g.normals, U = g.uvs, T = g.indices, least = g.blend ? SEE_THROUGH : g.cut || 0, seen = new Float32Array(9), rgb = g.color || [1, 1, 1];
    for (let t = 0; t < T.length; t += 3) {
      const v = [T[t], T[t + 1], T[t + 2]], [a, b, c] = v.map((i) => 3 * i);
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
      const area = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2; if (!(area > 0)) continue;
      // the picture a little in from each corner: a corner itself often lies on the edge of its part of the picture
      const mu = (U[2 * v[0]] + U[2 * v[1]] + U[2 * v[2]]) / 3, mv = (U[2 * v[0] + 1] + U[2 * v[1] + 1] + U[2 * v[2] + 1]) / 3; let cover = 0;
      for (let k = 0; k < 3; k++) { look(g, U[2 * v[k]] * 0.6 + mu * 0.4, U[2 * v[k] + 1] * 0.6 + mv * 0.4); cover += px[3] / 3; for (let m = 0; m < 3; m++) seen[3 * k + m] = px[m] * rgb[m]; }
      if (cover < least) continue;
      const to = v.map((i, k) => {
        const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2], block = blockOf(x, y, z), nx = N[3 * i], ny = N[3 * i + 1], nz = N[3 * i + 2], ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
        at[4 * block] += x * area; at[4 * block + 1] += y * area; at[4 * block + 2] += z * area; at[4 * block + 3] += area;
        const side = ax >= ay && ax >= az ? (nx < 0 ? 1 : 0) : ay >= az ? (ny < 0 ? 3 : 2) : (nz < 0 ? 5 : 4), key = block * SIDES + side;
        let q = points.get(key); if (q === undefined) { q = sum.length; points.set(key, q); sum.push({ block, w: 0, n: [0, 0, 0], c: [0, 0, 0], s: [0, 0, 0] }); }
        const s = sum[q]; s.w += area; s.n[0] += nx * area; s.n[1] += ny * area; s.n[2] += nz * area; for (let m = 0; m < 3; m++) s.c[m] += seen[3 * k + m] * area;
        s.s[0] += g.roughness * area; s.s[1] += g.metalness * area; s.s[2] += (g.clearcoat || 0) * area; return q; });
      const [i, j, l] = to, bi = sum[i].block, bj = sum[j].block, bl = sum[l].block; if (bi === bj || bj === bl || bi === bl) continue;   // it lies within one block, or along two
      const m = Math.min(i, j, l), key = m === i ? `${i},${j},${l}` : m === j ? `${j},${l},${i}` : `${l},${i},${j}`; if (had.has(key)) continue; had.add(key); index.push(i, j, l);
    }
  }
  const use = new Int32Array(sum.length).fill(-1); let n = 0; for (const i of index) if (use[i] < 0) use[i] = n++;
  const o = { position: new Float32Array(3 * n), normal: new Float32Array(3 * n), color: new Float32Array(3 * n), surface: new Float32Array(4 * n), index: Uint32Array.from(index, (i) => use[i]) };
  sum.forEach((s, i) => { const w = 3 * use[i]; if (w < 0) return; const b = 4 * s.block, l = Math.hypot(...s.n); for (let m = 0; m < 3; m++) { o.position[w + m] = at[b + m] / at[b + 3]; o.normal[w + m] = l ? s.n[m] / l : +(m === 1); o.color[w + m] = s.c[m] / s.w; }
    const q = 4 * use[i], len = l / s.w; o.surface[q] = rougher(s.s[0] / s.w, len); o.surface[q + 1] = s.s[1] / s.w; o.surface[q + 2] = s.s[2] / s.w; o.surface[q + 3] = rougher(COAT, len); });
  return o;
}
