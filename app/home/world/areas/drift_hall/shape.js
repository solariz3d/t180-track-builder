// app/home/world/areas/drift_hall/shape.js: THE SHAPE OF THE HALL AND OF THE SPIRE, at the drift track. The Hall is the big sweep's own room, cut in the foot of the cliff: 24 m wide, 31 m to the crown, open to the
// bowl by arches. The Spire is a free needle of rock in the skid circle. Sums only, no three.js: shape_worker.js works them out beside the page, node reads them.
//
// THE HALL IS ONE SOLID, not walls and a roof put together: how deep in the rock a point lies is one number (solid), and the skin is laid where that number is nought. So every edge is worn round as rock is, and
// nothing has a seam. It is reckoned in the sweep's own measures, so the arches follow the bend and the floor's climb:
//   a   degrees round the sweep's middle (outside/drift_line.js HALL)     v   metres out from the road's middle: the cliff is at +, the bowl at -     h   metres over the road's middle there
//
//   hallOf({ cell, ground })     { position, normal, room, index }: metres from the sweep's middle (HALL.x, 0, HALL.z). room, three to a point: how much open sky it sees; how much of the lit ground outside it sees through the
//                        arches and mouths; and the light of the Hall's own lamps on it
//   spireOf({ lite })    the same, for the Spire
//   lampsOf()            [{ at: [x, y, z], yaw }] the lamps at the foot of the back wall, in the same metres
//   at(a, v, h)          -> [x, y, z] in the same metres      BAYS, PITCH, WIDE, CROWN: how many arches, from one to the next, half the room's width, the crown's height
// ground: groundFor(heightAt), the land there; what lies under it is left out. Without it all of the rock is worked out, its back in the cliff too.
import { WAYS, HALL, LEVEL, topOf } from '../../outside/drift_line.js';

export const WIDE = HALL.out, CROWN = 31, PIER = 4.2, SPRING = 15.5, FACE = -HALL.in;   // m: half the room, its height, a pillar, where an arch begins to turn, the front of the pillars
const K = Math.PI / 180, RUN = HALL.r * K, SPAN = HALL.to - HALL.from;   // RUN: metres to a degree along the road
export const BAYS = Math.round(SPAN * K * (HALL.r - WIDE) / 17), PITCH = SPAN * RUN / BAYS;
const PAST = 12, OPEN = PITCH / 2 - PIER / 2 * HALL.r / (HALL.r - 14);   // m: how far the rock goes on past the last pillar at each mouth; half an arch, measured at the road's middle

const soft = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => soft(Math.min(1, Math.max(0, (v - a) / (b - a))));
const hash = (i, j, k) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440662683); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
const rock = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = soft(x - i), v = soft(y - j), w = soft(z - k), l = (b, c) => mix(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u); return 2 * mix(mix(l(0, 0), l(1, 0), v), mix(l(0, 1), l(1, 1), v), w) - 1; }, none = () => 0;   // smooth, -1 to 1

// the road's height along the sweep, a degree apart
const FIRST = HALL.from - 14, LAST = HALL.to + 14, Y = []; for (let a = FIRST; a <= LAST; a++) Y.push(topOf(WAYS[0], HALL.x - HALL.r * Math.cos(a * K), HALL.z - HALL.r * Math.sin(a * K)));
export const baseOf = (a) => { const t = Math.min(Y.length - 1.001, Math.max(0, a - FIRST)), i = t | 0; return mix(Y[i], Y[i + 1], t - i); };
export const at = (a, v, h) => [-(HALL.r + v) * Math.cos(a * K), baseOf(a) + h, -(HALL.r + v) * Math.sin(a * K)];

// metres into the rock, less than nought in the open. rough: with the rock's own unevenness, else the plain shape (for what light gets where)
const beds = (y, some) => { const f = y / 6.5 - Math.floor(y / 6.5), n = rock(Math.floor(y / 6.5) * 3.7, 1.5, some); return (0.9 + 0.6 * n) * (ss(0, 0.14, f) - ss(0.45, 0.96, f)); };   // each bed stands out at its top and is worn back under it
function solid(a, v, h, rough) {
  const u = a * RUN, past = Math.max(HALL.from - a, a - HALL.to) * RUN, noise = rough ? rock : none; if (past < -4 && Math.abs(v) < WIDE - 2 && h < CROWN - 9) return -2;   // the middle of the room
  const end = ss(-26, 4, past), high = ss(CROWN + 1, CROWN + 9, h), y = h + baseOf(a);
  // the mass: its face goes straight up from the arches and on as cliff, in broad flutes; then it falls back on to the wall behind it
  const flute = 5.5 * noise(u / 27, 4.2, h / 160) + 2.2 * noise(u / 9.5, 8.1, h / 90), face = FACE + high * (2.2 + 0.09 * (h - CROWN) - flute), crest = mix(62 + 24 * noise(u / 37, 2.5, 0) + 7 * noise(u / 12, 6.5, 0), 44, end) + Math.min(30, 1.05 * (v - FACE - 4)) + 4.5 * noise(u / 13, v / 13, 5);
  // at the mouths the rock comes down to the ground in a rough shoulder, broader at its foot
  const foot = ss(16, -2, h), edge = PAST - past - 0.13 * Math.max(0, h - 20) + 3.2 * noise(v / 14 + 3, h / 17, Math.sign(a) * 7) + 3.5 * foot * ss(-6, FACE, v), shoulder = 3.4 * end * foot + 2 * end * noise(u / 8, h / 10, 11);
  let mass = Math.min(v - face + shoulder, crest - h, edge), way = 0;
  if (rough && Math.abs(mass) < 7) way = beds(y + 1.3 * noise(u / 33, 3, v / 33), u / 40) * mix(0.35, 1, Math.max(high, end)) + (0.9 * noise(u / 8, y / 10, v / 8) + 0.4 * noise(u / 3.1, y / 3.1, v / 3.1)) * mix(0.35, 1, Math.max(high, end)); mass += way;
  // the room: straight walls and a flat round roof, wider and broken at the mouths
  const flare = ss(-4, 13, past), wide = WIDE + 2.4 * flare * (1 + noise(h / 9, 2, a > 0 ? 3 : 9)), e = Math.min(1, Math.abs(v) / wide), roof = CROWN - 6 + 6 * Math.sqrt(1 - e * e) + 3.2 * flare * (0.6 + noise(v / 7, 6, a > 0 ? 3 : 9));
  let room = Math.min(wide - Math.abs(v), (roof - h) * 0.9); if (rough && Math.abs(room) < 4) room += 0.45 * beds(y + 1.2 * noise(u / 28, 3, v / 28), u / 40) + 0.4 * noise(u / 7, y / 6, v / 7) + 0.16 * noise(u / 2.7, y / 2.2, v / 2.7);
  // the arches
  let arch = -9; const t = (a - HALL.from) * RUN / PITCH; if (v < -WIDE + 3 && t > 0 && t < BAYS) { const m = Math.abs(t - Math.floor(t) - 0.5) * PITCH, up = SPRING + 1.35 * Math.sqrt(Math.max(0, OPEN * OPEN - m * m)); arch = Math.min(OPEN - m, m < OPEN ? (up - h) * 0.75 : OPEN - m, -WIDE + 3 - v); if (rough && Math.abs(arch) < 3) arch += 0.3 * noise(u / 4.5, y / 5, v / 4.5) + 0.12 * noise(u / 1.9, y / 2, v / 1.9); }
  return Math.min(mass, -room, -arch);
}

export const lampsOf = () => Array.from({ length: BAYS }, (_, i) => { const a = HALL.from + (i + 0.5) * SPAN / BAYS; return { a, at: at(a, WIDE - 1.5, 0.5), yaw: Math.atan2(-Math.cos(a * K), -Math.sin(a * K)) }; });
// the land's own height over the road's, on a grid of a and v: hallOf's ground, for whoever holds the land
export const GROUND = { a: HALL.from - 12, da: 0.8, na: 164, v: -30, dv: 1.6, nv: 56 };
export const groundFor = (heightAt) => { const G = GROUND, g = new Float32Array(G.na * G.nv); for (let i = 0; i < G.na; i++) for (let j = 0; j < G.nv; j++) { const a = G.a + i * G.da, [x, y, z] = at(a, G.v + j * G.dv, 0); g[i * G.nv + j] = heightAt(HALL.x + x, HALL.z + z) - y; } return g; };
const RAYS = Array.from({ length: 18 }, (_, i) => { const z = Math.sqrt(1 - (i + 0.5) / 18), r = Math.sqrt(1 - z * z), f = i * 2.39996; return [r * Math.cos(f), r * Math.sin(f), z]; });   // the half ball over a point, thick in the middle

export function hallOf({ cell = 1.25, ground = null } = {}) {
  const A0 = HALL.from - (PAST + 12) / RUN, A1 = HALL.to + (PAST + 12) / RUN, V0 = FACE - 11, V1 = 56, H0 = -13, H1 = 114, nu = Math.ceil((A1 - A0) * RUN / cell), nv = Math.ceil((V1 - V0) / cell), nh = Math.ceil((H1 - H0) / cell), da = (A1 - A0) / nu, dv = (V1 - V0) / nv, dh = (H1 - H0) / nh;
  const deep = (a, v) => { if (!ground) return -1e9; const p = (a - GROUND.a) / GROUND.da, q = (v - GROUND.v) / GROUND.dv, i = Math.min(GROUND.na - 2, Math.max(0, p | 0)), j = Math.min(GROUND.nv - 2, Math.max(0, q | 0)), o = i * GROUND.nv + j; let y = 1e9; for (let p = Math.max(0, i - 1); p < Math.min(GROUND.na, i + 3); p++) for (let q = Math.max(0, j - 1); q < Math.min(GROUND.nv, j + 3); q++) y = Math.min(y, ground[p * GROUND.nv + q]); return y - 1.5 - cell; };
  const row = nv + 1, sheet = row * (nh + 1), F = new Float32Array(sheet * (nu + 1)), id = (i, j, k) => i * sheet + k * row + j;
  for (let i = 0; i <= nu; i++) for (let k = 0; k <= nh; k++) for (let j = 0; j <= nv; j++) F[id(i, j, k)] = H0 + k * dh < deep(A0 + i * da, V0 + j * dv) ? NaN : i && k && k < nh && i < nu && j < nv ? solid(A0 + i * da, V0 + j * dv, H0 + k * dh, true) : -1;   // closed all round; NaN: under the ground, where nobody sees it
  // one point to each cell the skin goes through, in the middle of where it crosses the cell's edges; one square to each edge it crosses
  const own = new Int32Array(F.length).fill(-1), P = [], E = []; for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) E.push([a, b]);
  const c = new Float64Array(8); for (let i = 0; i < nu; i++) for (let k = 0; k < nh; k++) for (let j = 0; j < nv; j++) {
    let some = 0; for (let q = 0; q < 8; q++) { c[q] = F[id(i + (q >> 2), j + (q & 1), k + (q >> 1 & 1))]; if (c[q] > 0) some++; } if (!some || some === 8 || c.some(Number.isNaN)) continue;
    let n = 0, x = 0, y = 0, z = 0; for (const [a, b] of E) { if (c[a] > 0 === c[b] > 0) continue; const t = c[a] / (c[a] - c[b]); n++; x += mix(a >> 2, b >> 2, t); y += mix(a & 1, b & 1, t); z += mix(a >> 1 & 1, b >> 1 & 1, t); }
    own[id(i, j, k)] = P.length / 3; P.push(A0 + (i + x / n) * da, V0 + (j + y / n) * dv, H0 + (k + z / n) * dh); }
  const index = [], quad = (p, q, r, s, turn) => { if (p < 0 || q < 0 || r < 0 || s < 0) return; if (turn) index.push(p, q, r, p, r, s); else index.push(p, r, q, p, s, r); };
  for (let i = 1; i < nu; i++) for (let k = 1; k < nh; k++) for (let j = 1; j < nv; j++) { const f = F[id(i, j, k)] > 0;
    if (f !== F[id(i + 1, j, k)] > 0) quad(own[id(i, j - 1, k - 1)], own[id(i, j, k - 1)], own[id(i, j, k)], own[id(i, j - 1, k)], f);
    if (f !== F[id(i, j + 1, k)] > 0) quad(own[id(i - 1, j, k - 1)], own[id(i, j, k - 1)], own[id(i, j, k)], own[id(i - 1, j, k)], !f);
    if (f !== F[id(i, j, k + 1)] > 0) quad(own[id(i - 1, j - 1, k)], own[id(i, j - 1, k)], own[id(i, j, k)], own[id(i - 1, j, k)], f); }
  const n = P.length / 3, position = new Float32Array(3 * n), normal = new Float32Array(3 * n), room = new Float32Array(3 * n), lamps = lampsOf(), e = Math.max(0.35, cell * 0.4);
  for (let i = 0; i < n; i++) { const a = P[3 * i], v = P[3 * i + 1], h = P[3 * i + 2], ea = e / RUN, C = Math.cos(a * K), S = Math.sin(a * K), f = (x, y, z, r) => solid(a + x / RUN, v + y, h + z, r);
    let gu = f(-e, 0, 0, true) - f(e, 0, 0, true), gv = f(0, -e, 0, true) - f(0, e, 0, true), gh = f(0, 0, -e, true) - f(0, 0, e, true), l = Math.hypot(gu, gv, gh) || 1; gu /= l; gv /= l; gh /= l;
    // along the sweep (a growing), outward, up: turned into the world's x, y, z
    const world = (p, q, r) => [p * S - q * C, r, -p * C - q * S], N = world(gu, gv, gh), X = at(a, v, h); position.set(X, 3 * i); normal.set(N, 3 * i);
    // what it sees: rays over the half ball its face looks into
    const T = Math.abs(gh) < 0.9 ? [gv, -gu, 0] : [0, gh, -gv], tl = Math.hypot(...T), t = T.map((q) => q / tl), b = [gv * t[2] - gh * t[1], gh * t[0] - gu * t[2], gu * t[1] - gv * t[0]]; let sky = 0, out = 0;
    for (const [p, q, w] of RAYS) { const du = t[0] * p + b[0] * q + gu * w, dw = t[1] * p + b[1] * q + gv * w, dz = t[2] * p + b[2] * q + gh * w; let free = 1, inside = true;
      for (let s = 1.6; s < 60; s *= 1.32) { const r = HALL.r + v + gv * 0.8 + dw * s, ta = du * s, zz = h + gh * 0.8 + dz * s, vv = Math.hypot(r, ta) - HALL.r, aa = a + Math.atan2(ta, r) / K; if (zz < -0.3) { inside = Math.abs(vv) < WIDE + 2 && aa > HALL.from - 2 && aa < HALL.to + 2; free = 0; if (!inside) out++; break; } if (vv > 16 && zz < 90 || solid(aa, vv, zz, false) > 0.7) { free = 0; break; } }
      if (free) { if (dz > 0) sky++; else out++; } }
    // the lamps: up the wall and into the vault, never through rock
    let lit = 0; for (const q of lamps) { if (Math.abs(q.a - a) > 17) continue; const [x, y, z] = [q.at[0] - X[0], q.at[1] - X[1], q.at[2] - X[2]], d = Math.hypot(x, y, z); if (d < 0.3) continue; const wrap = Math.max(0, 0.75 * (x * N[0] + y * N[1] + z * N[2]) / d + 0.25), to = Math.max(0, -y / d * 0.75 + 0.35); if (!wrap || !to) continue;
      let clear = 1; for (let s = Math.min(0.5, 1.6 / d); s < 0.93; s += Math.max(0.05, 1.5 / d)) clear = Math.min(clear, 1 - ss(0.5, 3.5, solid(mix(a, q.a, s), mix(v, WIDE - 1.5, s), mix(h, 0.8, s), false))); lit += clear * wrap * to * 210 / (d * d + 70); }
    room.set([sky / RAYS.length, out / RAYS.length, Math.min(1.7, lit)], 3 * i); }
  return { position, normal, room, index: Uint32Array.from(index) };
}

// THE SPIRE: 57 m, a broken shaft on a broad foot. Its foot stays 5 m off the tar of the skid circle
export const SPIRE = { x: LEVEL.spire.x, z: LEVEL.spire.z, y: LEVEL.spire.y, high: 57, foot: 24 };
export function spireOf({ lite = false } = {}) {
  const noise = rock, N = lite ? 26 : 92, M = lite ? 22 : 96, position = [], room = [], index = [];
  for (let k = 0; k <= M; k++) { const t = k / M, y = -2 + t * (SPIRE.high + 2), h = Math.max(0, y) / SPIRE.high;
    for (let i = 0; i < N; i++) { const f = 2 * Math.PI * i / N, c = Math.cos(f), s = Math.sin(f), body = 13.5 * (1 - h) ** 3.6 + 8.8 * (1 - h ** 6) * (1 - 0.36 * h);
      const r = Math.min(SPIRE.foot, body * (1 + 0.22 * noise(c * 1.4 + 4, s * 1.4, y / 38) + 0.2 * noise(c * 2.9, s * 2.9 + 7, y / 52) + 0.07 * noise(c * 6.5, s * 6.5, y / 30)) + ss(0, 0.1, h) * (0.5 * beds(y + 1.6 * noise(c * 1.5, 2, s * 1.5), f) + 0.7 * noise(c * 6, y / 2.6, s * 6))) * (1 - ss(0.955, 1, t) * 0.8);
      position.push(SPIRE.x - HALL.x + r * c + 2.4 * h * h * noise(1, y / 14, 3) + 3 * h, SPIRE.y + y, SPIRE.z - HALL.z + r * s + 2.4 * h * h * noise(5, y / 14, 8)); room.push(mix(0.62, 0.95, ss(0, 0.4, h)), 0.25, 0); } }
  for (let k = 0; k < M; k++) for (let i = 0; i < N; i++) { const a = k * N + i, b = k * N + (i + 1) % N, c = a + N, d = b + N; index.push(a, c, b, b, c, d); }
  const top = position.length / 3, o = 3 * M * N; let q = [0, 0, 0]; for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) q[j] += position[o + 3 * i + j] / N; position.push(q[0], q[1] + 0.5, q[2]); room.push(1, 0.2, 0); for (let i = 0; i < N; i++) index.push(M * N + i, top, M * N + (i + 1) % N);
  const normal = new Float32Array(position.length); for (let q = 0; q < index.length; q += 3) { const [a, b, c] = [index[q], index[q + 1], index[q + 2]].map((i) => 3 * i), P = position, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], m = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const o of [a, b, c]) for (let j = 0; j < 3; j++) normal[o + j] += m[j]; }
  for (let i = 0; i < normal.length; i += 3) { const l = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1; for (let j = 0; j < 3; j++) normal[i + j] /= l; }
  return { position: Float32Array.from(position), normal, room: Float32Array.from(room), index: Uint32Array.from(index) };
}
