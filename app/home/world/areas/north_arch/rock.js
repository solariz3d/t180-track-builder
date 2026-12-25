// app/home/world/areas/north_arch/rock.js: THE STONE ARCH ACROSS THE GAP, the blocks that fell from it, and the bank of sand that holds the pool at the road's end (its own place, north_pool). Sums only, no imports.
// The north-east road runs through the opening along own x = 0: the legs stand 16 m and more to each side of its middle, the rock 17 m over it.
// The land has one height at a place, so an arch cannot be ground; this one's two ends run on into the walls of the gap, wherever those stand: every height is asked of the land.
//
//   archOf(ground, { lite })          { position, normal, sky, index }: one closed skin across x (the gap), y up, z through it. sky: how much of it each point sees, 0 to 1
//   blocksOf(ground, list)            the same, for fallen blocks [{ x, z, r, seed }]
//   POOL, levelOf(ground)             the pool's middle, in the frame of its own place, and its two half widths; the height its water stands at
//   shoreAt(a), bankOf(ground)        how far the water's edge lies at the angle a, as a share of those half widths; the bank round it, a skin as above, with wet: how damp each point is
//   waterOf(ground)                   { position, normal, index }: the sheet of water, its edge inside the bank
export const REACH = [-35, 37], FOOT = [-17.5, 17], RISE = 18.5;   // m: where its two ends lie in the rock; the opening at the ground; how high that is
export const POOL = { x: 0, z: 0, a: 15, b: 12 };
const mix = (a, b, t) => a + (b - a) * t, clamp = (t) => Math.min(1, Math.max(0, t)), soft = (t) => t * t * (3 - 2 * t), ss = (a, b, v) => soft(clamp((v - a) / (b - a)));
const hash = (i, j, k) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440662683); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = soft(x - i), v = soft(y - j), w = soft(z - k), h = (a, b, c) => hash(i + a, j + b, k + c), l = (b, c) => mix(h(0, b, c), h(1, b, c), u); return 2 * mix(mix(l(0, 0), l(1, 0), v), mix(l(0, 1), l(1, 1), v), w) - 1; };

function skinned(position, sky, index) {
  const normal = new Float32Array(position.length); for (let q = 0; q < index.length; q += 3) { const [a, b, c] = [index[q], index[q + 1], index[q + 2]].map((i) => 3 * i), P = position, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], m = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const o of [a, b, c]) for (let j = 0; j < 3; j++) normal[o + j] += m[j]; }
  for (let i = 0; i < normal.length; i += 3) { const l = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1; for (let j = 0; j < 3; j++) normal[i + j] /= l; }
  return { position: Float32Array.from(position), normal, sky: Float32Array.from(sky), index: Uint32Array.from(index) };
}

export function archOf(ground, { lite = false } = {}) {
  const N = lite ? 30 : 120, rows = lite ? 5 : 26, across = lite ? 4 : 12, ring = 2 * (across + rows), position = [], sky = [], index = [];
  // the opening: higher toward one side, one shoulder broken square where a slab fell, both feet running on down into the ground
  const inner = (u) => { const a = clamp((u - 0.12) / 0.76), g = Math.PI * (1 - a), c = Math.cos(g), s = Math.sin(g), foot = u < 0.12 ? 1 - u / 0.12 : u > 0.88 ? (u - 0.88) / 0.12 : 0, half = (FOOT[1] - FOOT[0]) / 2;
    return [(FOOT[0] + FOOT[1]) / 2 + half * Math.sign(c) * Math.abs(c) ** 0.8 - 1.8 * s * s + (u < 0.12 ? -3 : 3) * foot, RISE * s ** 0.72 + 1.5 * Math.exp(-(((a - 0.66) / 0.1) ** 2)) - 1.1 * Math.exp(-(((a - 0.36) / 0.07) ** 2)) - 6 * foot]; };
  // its back: a broken, falling line from the high wall to the low one, and at both ends under the rock it goes into
  const back = (x) => { const t = clamp((x - REACH[0]) / (REACH[1] - REACH[0])), free = mix(33, 26.5, t) - 3.6 * Math.sin(Math.PI * t) + 1.7 * noise(x / 9, 4, 1) + 0.8 * noise(x / 3.4, 9, 1), end = Math.max(ss(-25, REACH[0], x), ss(27, REACH[1], x)); return mix(free, Math.min(free, ground(x, 0) - 5), end); };
  for (let i = 0; i <= N; i++) { const u = i / N, [ax, ay] = inner(u), bx = mix(REACH[0], REACH[1], u), by = back(bx), leg = ss(0.5, 0.95, Math.abs(2 * u - 1)), shut = Math.max(ss(0.07, 0, u), ss(0.93, 1, u));
    for (let k = 0; k < ring; k++) { let e, t; if (k < across) { e = -1 + 2 * k / across; t = 0; } else if (k < across + rows) { e = 1; t = (k - across) / rows; } else if (k < 2 * across + rows) { e = 1 - 2 * (k - across - rows) / across; t = 1; } else { e = -1; t = 1 - (k - 2 * across - rows) / rows; }
      const x = mix(ax, bx, t), h = mix(ay, by, t), g = Math.sign(e), v = (h + 1.4 * noise(x / 26, 3, g * 5)) / 4.6, f = v - Math.floor(v), some = noise(Math.floor(v) * 3.7, 1.5, x / 30 + g);   // the beds: each stands out at its top and is worn back under it
      const beds = (0.9 + 0.55 * some) * (ss(0, 0.14, f) - ss(0.4, 0.95, f)), worn = lite ? 0 : 0.3 * noise(x / 1.9, h / 1.6, g * 9), waist = -1.3 * Math.sin(Math.PI * Math.min(1, t * 1.2)) * (1 - leg), top = ss(1, 0.8, t);
      const wide = 4.6 + 4.6 * leg + waist + (beds + 1.5 * noise(x / 8, h / 9, g * 13) + worn) * (0.35 + 0.65 * top) - 1.1 * (1 - top) - 3.2 * shut, z = Math.sign(e) * Math.abs(e) ** 0.9 * wide * (t === 0 ? 1 - 0.14 * Math.abs(e) ** 5 : 1) + 1.5 * noise(x / 21, 7, 2);
      const over = Math.sin(Math.PI * clamp((u - 0.12) / 0.76)), slab = t === 0 && !lite ? 0.55 * Math.max(0, Math.round(1.7 * noise(x / 5 + 7, 2, z / 4))) + 0.35 * noise(x / 1.7, 5, z / 1.7) + 0.8 * Math.abs(e) ** 4 : 0, hump = t === 1 ? 0.9 * (1 - e * e) + (lite ? 0 : 0.5 * noise(x / 2.4, 8, z / 2.4)) : 0;
      position.push(x, h + slab * over + hump, z); sky.push(t === 0 ? 0.42 + 0.3 * Math.abs(e) ** 3 : mix(0.7, 1, t)); } }
  for (let i = 0; i < N; i++) for (let k = 0; k < ring; k++) { const a = i * ring + k, b = i * ring + (k + 1) % ring, c = a + ring, d = b + ring; index.push(a, c, b, b, c, d); }
  return skinned(position, sky, index);
}

// a block: a ball pushed out toward a box and then worn, sunk a third in the sand
export function blocksOf(ground, list, { lite = false } = {}) {
  const position = [], sky = [], index = [], n = lite ? 5 : 11, m = lite ? 3 : 7;
  for (const { x, z, r, seed = x * 3.1 + z } of list) { const base = position.length / 3, y = ground(x, z) + r * 0.32, turn = seed * 1.7, tilt = 0.35 * Math.sin(seed * 2.3), sx = 1 + 0.35 * Math.sin(seed), sz = 1 + 0.3 * Math.cos(seed * 1.3), sy = 0.75 + 0.2 * Math.sin(seed * 0.7);
    for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const p = Math.PI * j / m, q = 2 * Math.PI * i / n, d = [Math.sin(p) * Math.cos(q), Math.cos(p), Math.sin(p) * Math.sin(q)], k = Math.max(...d.map(Math.abs)) ** -0.62, s = r * k * (1 + 0.16 * noise(d[0] * 2 + seed, d[1] * 2, d[2] * 2) + 0.05 * noise(d[0] * 7, d[1] * 7 + seed, d[2] * 7)), a = d[0] * s * sx, b = d[1] * s * sy, c = d[2] * s * sz, a1 = a * Math.cos(tilt) - b * Math.sin(tilt), b1 = a * Math.sin(tilt) + b * Math.cos(tilt);
      position.push(x + a1 * Math.cos(turn) + c * Math.sin(turn), y + b1, z - a1 * Math.sin(turn) + c * Math.cos(turn)); sky.push(mix(0.55, 1, clamp(0.5 + d[1]))); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = base + j * n + i, b = base + j * n + (i + 1) % n; index.push(a, b, a + n, b, b + n, a + n); } }
  return skinned(position, sky, index);
}

// ---- the pool ----
export const shoreAt = (a) => 1 + 0.13 * Math.sin(2 * a + 0.6) + 0.09 * Math.sin(3 * a + 2) + 0.05 * Math.sin(5 * a);
const onShore = (a, k) => [POOL.x + Math.cos(a) * POOL.a * shoreAt(a) * k, POOL.z + Math.sin(a) * POOL.b * shoreAt(a) * k];
// over all the ground under the water, or the sand would come up through it
export function levelOf(ground) { let top = -Infinity; for (let i = 0; i < 48; i++) for (const k of [0, 0.25, 0.5, 0.75, 1]) top = Math.max(top, ground(...onShore(i / 48 * 2 * Math.PI, k))); return top + 0.12; }
export function bankOf(ground) { const level = levelOf(ground), N = 96, position = [], sky = [], wet = [], index = [], K = [[0.9, -0.12], [0.985, -0.03], [1.03, 0.07], [1.1, 0.24], [1.2, 0.3], [1.34, 0], [1.5, 0], [1.66, 0]];
  for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI, crest = 1 + 0.5 * noise(Math.cos(a) * 2.2, 3, Math.sin(a) * 2.2); K.forEach(([k, up], j) => { const [x, z] = onShore(a, k), g = ground(x, z), t = [0, 0, 0, 0, 0, 0.45, 0.85, 1][j], over = level + (j < 5 ? up * (up > 0 ? crest : 1) : 0.3 * crest); position.push(x, j < 5 ? Math.max(over, j > 2 ? g + 0.04 : -Infinity) : mix(Math.max(over, g), g, t) - (j === 7 ? 0.25 : 0), z); sky.push(1); wet.push([1, 1, 0.9, 0.35, 0.06, 0, 0, 0][j]); }); }
  for (let i = 0; i < N; i++) for (let j = 0; j + 1 < K.length; j++) { const a = i * K.length + j, b = ((i + 1) % N) * K.length + j; index.push(a, b, a + 1, b, b + 1, a + 1); } return { ...skinned(position, sky, index), wet: Float32Array.from(wet) }; }
export function waterOf(ground) { const y = levelOf(ground), N = 64, position = [POOL.x, y, POOL.z], normal = [0, 1, 0], index = []; for (let i = 0; i < N; i++) { const [x, z] = onShore(i / N * 2 * Math.PI, 1.02); position.push(x, y, z); normal.push(0, 1, 0); index.push(0, 1 + (i + 1) % N, 1 + i); } return { position: Float32Array.from(position), normal: Float32Array.from(normal), index: Uint32Array.from(index) }; }
