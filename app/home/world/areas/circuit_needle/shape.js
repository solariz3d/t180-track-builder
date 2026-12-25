// app/home/world/areas/circuit_needle/shape.js: WHERE THE RACE CIRCUIT GOES ROUND THE NEEDLE, AND THE STONE ARCH THERE. The lap runs out over a natural arch to a tower of rock that stands free before the
// cliff, winds down it on a ledge, and comes back in under the arch it went out on. Sums only, no imports: tools/land/needle.cjs shapes the ground by the same places, so arch and ground cannot part.
//
//   TOWER, ledgeR(f)          the tower's middle in the world and its top; how far the road's middle runs from it, by the angle f gone round (0 where the way out meets it)
//   needleOf(lap)             { from, up, round, low, to, x, z, over, under } or null where the lap does not go there. lap: { p, y, s } as circuit_line.js lays it. from, to: the points of the lap between which all
//                             of it is this place's; up, low: the points on the arch and under it; round: where the way out meets the ledge; x, z: the crossing; over, under: the tar's height on it and below
//   archOf(lap, { lite })     { position, normal, sky, index, middle }: the arch as one closed skin, in metres from the crossing on the LOWER tar (x west, y up, z north). sky: how much of it each point sees, 0 to 1.
//                             Its two ends lie in the rock: the ground must stand over them (needle.cjs, and the one look at it in the proof)
//   WALL, BARE                the arch's own parapet stands WALL m from the road's middle, where the circuit's walls stand at their nearest, and runs BARE m along the upper road to each side of the crossing: there
//                             whatever takes its height from the ground must stop, for the ground is 34 m down
//   OPEN, REACH, HALF         m: half the way through at the ground, how far the arch runs into the rock to each side of the crossing, half its width under the road
export const TOWER = { x: -1480, z: -6480, top: 181 }, OPEN = 15.5, REACH = 35, HALF = 12.6, RISE = 20.5, WALL = 9.7, BARE = 34;
const TURN = 4.712, BED = 7;   // BED: the rock's beds, m, the same as the ground's here
export const ledgeR = (f) => 60 - 14 * Math.min(1, Math.max(0, f) / 4.4);

export function needleOf({ p, y, s }) {
  const n = p.length, off = (i) => Math.hypot(p[i][0] - TOWER.x, p[i][1] - TOWER.z), near = []; for (let i = 0; i < n; i++) if (off(i) < 130) near.push(i); if (near.length < 30) return null;
  let up = -1, low = -1, d = 1e9; for (const i of near) for (const j of near) { if (s[j] - s[i] < 150 || y[i] - y[j] < 20) continue; const e = Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]); if (e < d) { d = e; up = i; low = j; } } if (d > 4) return null;
  const metre = (m, by) => { let i = by; while (i > 0 && i < n - 1 && (m < s[by] ? s[i] > m : s[i] < m)) i += m < s[by] ? -1 : 1; return i; };
  let round = up; while (round < low && p[round][1] < TOWER.z) round++;
  return { from: metre(s[up] - 492, up), up, round, low, to: metre(s[low] + 900, low), x: p[up][0], z: p[low][1], over: y[up], under: y[low] };
}

// smooth noise in three directions, -1 to 1
const hash = (i, j, k) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440662683); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }, soft = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => soft(Math.min(1, Math.max(0, (v - a) / (b - a))));
const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = soft(x - i), v = soft(y - j), w = soft(z - k), h = (a, b, c) => hash(i + a, j + b, k + c), l = (b, c) => mix(h(0, b, c), h(1, b, c), u); return 2 * mix(mix(l(0, 0), l(1, 0), v), mix(l(0, 1), l(1, 1), v), w) - 1; };

export function archOf(lap, { lite = false } = {}) {
  const at = needleOf(lap); if (!at) throw new Error('the stone arch: the lap does not cross itself at the Needle'); const { p, y } = lap;
  // the tar over the arch, z metres north of the crossing: its height and how far its middle lies beside x 0
  const road = (z) => { let i = at.up; while (i > 1 && p[i][1] > at.z + z) i--; while (i < p.length - 2 && p[i + 1][1] < at.z + z) i++; const t = (at.z + z - p[i][1]) / ((p[i + 1][1] - p[i][1]) || 1); return [mix(p[i][0], p[i + 1][0], t) - at.x, mix(y[i], y[i + 1], t) - at.under]; };
  // THE OPENING: not a compass's half round. It leans a little to the north, its south shoulder is broken square where a slab fell, and both feet run on down under the ground
  const N = lite ? 34 : 128, rows = lite ? 5 : 30, across = lite ? 6 : 16, inner = (u) => { const a = Math.min(1, Math.max(0, (u - 0.1) / 0.8)), g = Math.PI * (1 - a), c = Math.cos(g), foot = u < 0.1 ? 1 - u / 0.1 : u > 0.9 ? (u - 0.9) / 0.1 : 0;
    return [OPEN * Math.sign(c) * Math.abs(c) ** 0.86 + 1.4 * Math.sin(g) ** 2, RISE * Math.sin(g) ** 0.84 + 1.1 * Math.exp(-(((a - 0.3) / 0.09) ** 2)) - 7 * foot]; };
  const outer = (u) => { const z = mix(-REACH, REACH, u), [x, h] = road(z); return [z, h - 0.36 - 3.4 * ss(21, REACH, Math.abs(z)), x]; };
  const beds = (h, x, z) => { const v = (h + at.under + 1.2 * noise(x / 30, 3, z / 30)) / BED, f = v - Math.floor(v), some = noise(Math.floor(v) * 3.7, 1.5, z / 40); return (1.5 + 0.7 * some) * (ss(0, 0.12, f) - ss(0.42, 0.95, f)) - 0.6; };   // each bed stands out at its top and is worn back under it
  const position = [], sky = [], ring = 2 * across + 2 * rows;
  for (let i = 0; i <= N; i++) { const u = i / N, A = inner(u), B = outer(u), away = Math.abs(2 * u - 1), leg = ss(0.62, 0.86, away) * ss(1, 0.88, away), shut = ss(0.84, 1, away);   // leg: broader where it stands; shut: drawn in at its two ends, inside the rock
    for (let k = 0; k < ring; k++) { let e, t; if (k < across) { e = -1 + 2 * k / across; t = 0; } else if (k < across + rows) { e = 1; t = (k - across) / rows; } else if (k < 2 * across + rows) { e = 1 - 2 * (k - across - rows) / across; t = 1; } else { e = -1; t = 1 - (k - 2 * across - rows) / rows; }
      const z = mix(A[0], B[0], t), h = mix(A[1], B[1], t), g = Math.sign(e), wx = at.x + g * 12, wz = at.z + z, edge = ss(1, 0.86, t);   // edge: nothing hangs over the road's own room at the top
      const waist = -2.1 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - 0.6 * leg), wide = HALF + 1.2 * edge + waist + 3.2 * leg * edge + (beds(h, wx, wz) + 1.5 * noise(wx / 9, h / 11, wz / 9) + 0.35 * noise(wx / 3.6, h / 3.6, wz / 3.6)) * edge - 3.8 * shut;
      const flat = Math.abs(e) ** 0.9 * g, round = t === 0 ? 1 - 0.1 * Math.abs(e) ** 6 : 1, x = flat * wide * round + B[2] * t;
      // the underside: slabs have come away from it in steps, always upward, never into the room under it; its edges are broken round
      const slab = t === 0 ? 0.9 * Math.max(0, Math.round(1.6 * noise(x / 8 + 7, 2, z / 6))) + 0.5 * Math.max(0, noise(x / 2.6, 5, z / 2.6)) + 0.9 * Math.abs(e) ** 5 : 0, up = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.1) / 0.8)));
      position.push(x, h + slab * up, z); sky.push(t === 0 ? 0.42 + 0.3 * Math.abs(e) ** 3 : mix(0.72, 1, t)); } }
  const index = []; for (let i = 0; i < N; i++) for (let k = 0; k < ring; k++) { const a = i * ring + k, b = i * ring + (k + 1) % ring, c = a + ring, d = b + ring; index.push(a, b, c, b, d, c); }
  const normal = new Float32Array(position.length); for (let q = 0; q < index.length; q += 3) { const [a, b, c] = [index[q], index[q + 1], index[q + 2]].map((i) => 3 * i), P = position, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], m = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const o of [a, b, c]) for (let j = 0; j < 3; j++) normal[o + j] += m[j]; }
  for (let i = 0; i < normal.length; i += 3) { const l = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1; for (let j = 0; j < 3; j++) normal[i + j] /= l; }
  return { position: Float32Array.from(position), normal, sky: Float32Array.from(sky), index: Uint32Array.from(index), ring, middle: [0, at.over - at.under - 20, 0] };
}
