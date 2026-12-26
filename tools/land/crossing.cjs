'use strict';
// tools/land/crossing.cjs: THE ROCK A BRIDGE STANDS IN, for tools/hub-land.cjs. Told in the bridge's own metres: s along it, v to its left (areas/rim_bridges/way.js straight).
//
//   crossing({ noise, ss, mix }, { at, dir, stands, takes, seats }) -> { shape(x, z, h) -> the new height, box: [x0, x1, z0, z1] past which it changes nothing }
//     at, dir   its first end [x, z], and the way it runs (unit)
//     stands    [{ s: [a, b], v: [c, d], y, down? }]   rock built out: inside, nothing stands lower than y; outside it falls `down` m a metre (left out: 3.4), by cliffs with ledges between, till the land's own ground is higher
//     takes     [{ s, v, y, up? }]                     rock taken away: inside, nothing stands higher than y; outside it may rise `up` m a metre (left out: 4), broken
//     seats     [{ s, v, y }]                          level, last of all: what the bridge's feet are set on. way.js has them
// First what stands, then what is taken, then the seats. A place both fill and cut must say so by its sides: a wall over a foot is a stand with a large `down`.
module.exports = function crossing({ noise, ss }, { at, dir, stands = [], takes = [], seats = [], reach = 90 }) {
  const nx = dir[1], nz = -dir[0], of = (x, z) => { const dx = x - at[0], dz = z - at[1]; return [dx * dir[0] + dz * dir[1], dx * nx + dz * nz]; };
  const out = ({ s: [a, b], v: [c, d] }, s, v) => { const p = Math.max(a - s, s - b), q = Math.max(c - v, v - d); return p <= 0 && q <= 0 ? Math.max(p, q) : Math.hypot(Math.max(p, 0), Math.max(q, 0)); };   // m outside the oblong, less than 0 inside
  const all = [...stands, ...takes, ...seats], S0 = Math.min(...all.map((q) => q.s[0])) - reach, S1 = Math.max(...all.map((q) => q.s[1])) + reach, V0 = Math.min(...all.map((q) => q.v[0])) - reach, V1 = Math.max(...all.map((q) => q.v[1])) + reach;
  const corners = [[S0, V0], [S0, V1], [S1, V0], [S1, V1]].map(([s, v]) => [at[0] + dir[0] * s + nx * v, at[1] + dir[1] * s + nz * v]), X = corners.map((p) => p[0]), Z = corners.map((p) => p[1]), box = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)];
  const shape = (x, z, h) => { if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) return h; const [s, v] = of(x, z); if (s < S0 || s > S1 || v < V0 || v > V1) return h;
    const rag = 5 * noise(x / 23, z / 23) + 2.2 * noise(x / 8, z / 8);   // m the face goes in and out: buttresses, and what has broken off them
    for (const q of stands) { const d = out(q, s, v); if (d > reach) continue; const e = Math.max(0, d + (d > 1.5 ? rag * ss(1.5, 9, d) : 0)), k = q.down || 3.4, fall = e * k, ledge = q.down ? 0 : 0.55 * k * (4 + 3 * noise(x / 31 + 9, z / 31)) * (ss(5, 8, e) + ss(16, 20, e)); h = Math.max(h, q.y + (d < 0 ? 0.5 * rag * ss(0, -6, d) : 0) - Math.max(0, fall - ledge)); }
    for (const q of takes) { const d = out(q, s, v); if (d > reach) continue; const e = Math.max(0, d + (d > 1 ? 0.6 * rag * ss(1, 8, d) : 0)); h = Math.min(h, q.y + e * (q.up || 4)); }
    let near = null, off = 1e9; for (const q of seats) { const d = out(q, s, v); if (d < off) { off = d; near = q; } }   // the nearest alone: a foot and the seat over it lie a metre apart, and the edge of one would run up over the other
    const k = near ? ss(3.5, 1.2, off) : 0; if (k > 0) h += (near.y - h) * k;
    return h; };
  return { shape, box };
};
