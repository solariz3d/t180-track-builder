// app/home/world/areas/cave/lip.js: THE LIP OF A MOUTH IN THE ROCK: thick, rounded, broken in blocks. The land's face is only a sheet with a hole cut in it
// (outside/landdraw.js mouthsOf: hole), so without this the edge of an alcove is as thin as paper. The lip starts sunk in the face outside, swells out over the
// hole's ragged edge wherever that edge is, rolls under, and runs back into the room's own walls and roof.
//
//   noiseOf(x, y, z)           the shaders' own noise (three's mx_noise_float), here so that this file knows where the hole's edge lies
//   edgeAt(place, x, y, z)     true where the land's face is left out
//   makeLip(THREE, { place, faceAt(x, z) -> metres over the sill, dark, seed, reach, swell })   -> geometry, in the area's own frame
//   makeLipInSteps(THREE, the same, rest)   the same lip, awaiting rest() between its pieces
import { noise3, crag, whole, inSteps } from './rock.js';
import { archAt, toWorld } from '../plan.js';
const rot = (x, k) => (x << k) | (x >>> (32 - k));
const hashOf = (x, y, z) => { let a = (0xdeadbeef + 12 + 13 + x) | 0, b = (0xdeadbeef + 25 + y) | 0, c = (0xdeadbeef + 25 + z) | 0; c ^= b; c = (c - rot(b, 14)) | 0; a ^= c; a = (a - rot(c, 11)) | 0; b ^= a; b = (b - rot(a, 25)) | 0; c ^= b; c = (c - rot(b, 16)) | 0; a ^= c; a = (a - rot(c, 4)) | 0; b ^= a; b = (b - rot(a, 14)) | 0; c ^= b; c = (c - rot(b, 24)) | 0; return c >>> 0; };
const slope = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
export function noiseOf(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = x - X, g = y - Y, h = z - Z, e = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = e(f), v = e(g), w = e(h), l = (a, b, t) => a + (b - a) * t, c = (i, j, k) => slope(hashOf(X + i, Y + j, Z + k), f - i, g - j, h - k);
  return 0.982 * l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const ragged = (x, y, z) => Math.min(0.995, noiseOf(x * 0.075, y * 0.075, z * 0.075) * 0.13 + noiseOf(x * 0.31, y * 0.31, z * 0.31) * 0.035 + 0.89);
export function edgeAt(place, x, y, z) { const [X, Z] = toWorld(place, x, z), Y = y + place.y; return y > 0.25 && y < archAt(place.opening, x / (ragged(Z, X, Y) * 0.5 + 0.5)) * ragged(X, Y, Z); }

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (t) => t * t * (3 - 2 * t), step = (a, b, x) => ease(clamp((x - a) / (b - a)));
// The lip asks the land for its height some hundred thousand times, so it too is written to be made a piece at a time (rock.js: whole, inSteps): makeLip in one
// go, makeLipInSteps awaiting rest() at every `yield`. The lip is the same either way
export function makeLip(THREE, o) { return whole(lipSteps(THREE, o)); }
export const makeLipInSteps = (THREE, o, rest) => inSteps(lipSteps(THREE, o), rest);
function* lipSteps(THREE, { place, faceAt, dark = null, seed = 1, cell = 0.9, reach = 6, swell = 1.7, fold = 9 }) {
  const o = place.opening, q = [], n0 = 1200; for (let i = 0; i <= n0; i++) { const x = o.w / 2 * Math.cos(i / n0 * Math.PI); q.push([x, i === 0 || i === n0 ? 0 : archAt(o, x)]); }
  const s = [0]; for (let i = 1; i <= n0; i++) s.push(s[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const na = Math.ceil(s[n0] / cell), A = []; let k = 0; for (let i = 0; i <= na; i++) { const at = s[n0] * i / na; while (k < n0 - 1 && s[k + 1] < at) k++; const f = clamp((at - s[k]) / Math.max(1e-6, s[k + 1] - s[k])); A.push({ x: q[k][0] + (q[k + 1][0] - q[k][0]) * f, y: q[k][1] + (q[k + 1][1] - q[k][1]) * f, u: at }); }
  A.forEach((p, i) => { const a = A[Math.max(0, i - 3)], b = A[Math.min(na, i + 3)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; p.nx = (b.y - a.y) / l; p.ny = -(b.x - a.x) / l; });
  // the face's own depth at a height: the first place, coming from in front, where the land stands that high
  const face = (x, y) => { if (y < 0.6) y = 0.6; let z = 9; while (z > -34 && faceAt(x, z) < y) z -= 0.5; for (let d = 0.25; d > 0.05; d /= 2) z += faceAt(x, z + d) >= y ? d : 0; return z; };
  // how far inside the arch the hole's edge lies here (0 or less): from inside outward, the first place the face is there again
  let inset = []; for (const p of A) { yield; let v = 0; for (let r = -16; r < 0; r += 0.25) { const x = p.x + p.nx * r, y = Math.max(0.4, p.y + p.ny * r); if (!edgeAt(place, x, y, face(x, y))) { v = r; break; } } inset.push(v); }
  for (let t = 0; t < 2; t++) inset = inset.map((v, i) => Math.min(v, ((inset[i - 1] ?? v) + (inset[i + 1] ?? v)) / 2));
  // across: [share of the way out past the arch, metres in from the hole's edge, metres out from the face, metres on into the room]
  const rows = [], M = 26; for (let j = 0; j <= M; j++) rows.push(j / M);
  const W = M + 1, pos = new Float32Array((na + 1) * W * 3), col = new Float32Array((na + 1) * W * 4), uv = new Float32Array((na + 1) * W * 2), dents = new Float32Array((na + 1) * W), ix = [], zs = [];
  for (let i = 0; i <= na; i++) { const p = A[i], b = inset[i] - 0.7, R = reach * (0.75 + 0.5 * noise3(p.u * 0.06, seed, 2)) , puff = swell * (0.8 + 0.5 * noise3(p.u * 0.09, 5, seed)); 
    for (let j = 0; j <= M; j++) { const t = rows[j]; let r, z, x, y;
      if (t < 0.55) { const g = t / 0.55; r = R + (b - R) * g; z = -1.1 + (puff + 1.1) * Math.pow(Math.sin(Math.min(1, g * 1.25) * Math.PI / 2), 0.8) - 6 * Math.max(0, 1 - g * 5) ** 2; }   // its root goes deep: the face folds back in places
      else if (t < 0.72) { const g = (t - 0.55) / 0.17 * Math.PI / 2; r = b - 0.9 * Math.sin(g) ; z = puff * Math.cos(g) * 1.0 - 1.2 * Math.sin(g); }
      else { const g = (t - 0.72) / 0.28; r = (b - 0.9) + (1.4 - (b - 0.9)) * g * g; z = -1.2 - (fold - 1.2) * g; }
      x = p.x + p.nx * r; y = p.y + p.ny * r; pos.set([x, y, z], 3 * (i * W + j)); } }
  // the face's depth under each point, evened along the lip so that one leaning triangle of the land does not dent it
  for (let j = 0; j <= M; j++) { let line = []; for (let i = 0; i <= na; i++) { if (!(i & 15)) yield; line.push(face(pos[3 * (i * W + j)], pos[3 * (i * W + j) + 1])); } line = line.map((v, i) => Math.max(v, line[i - 1] ?? v, line[i + 1] ?? v, line[i - 2] ?? v, line[i + 2] ?? v)); for (let t = 0; t < 3; t++) line = line.map((v, i) => Math.max(v - 0.3, ((line[i - 1] ?? v) + v + (line[i + 1] ?? v)) / 3)); zs.push(line); }
  for (let i = 0; i <= na; i++) for (let j = 0; j <= M; j++) { if (j === 0) yield; const c = i * W + j, t = rows[j], p = A[i], d = crag(p.u, pos[3 * c + 1] + t * 9, seed) - 0.7, soft = step(0, 0.16, t) * (1 - step(0.88, 1, t)), k3 = 3 * c; dents[c] = -d;
    const out3 = t < 0.6 ? 1 : 1 - step(0.6, 0.72, t), ri = 1 - out3; pos[k3] -= p.nx * d * ri * soft * 0.8; pos[k3 + 1] -= p.ny * d * ri * soft * 0.8; pos[k3 + 2] += zs[j][i] + d * out3 * soft * 1.25; if (p.y < 3) pos[k3 + 1] -= (1 - p.y / 3) * 1.6; }
  for (let i = 0; i <= na; i++) for (let j = 0; j <= M; j++) { if (j === 0) yield; const c = i * W + j, k3 = 3 * c; let m = 0, n = 0; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const r = i + a, e = j + b; if (r < 0 || r > na || e < 0 || e > M) continue; m += dents[r * W + e]; n++; }
    col.set([clamp(0.92 - (dents[c] - m / n) * 0.55, 0.2, 1) * (1 - 0.25 * step(0.55, 0.8, rows[j])), 0.25 + 0.5 * step(0.4, 0.7, rows[j]) * clamp(0.5 + noise3(A[i].u * 0.1, 1, seed)), dark ? clamp(dark(pos[k3], pos[k3 + 1], pos[k3 + 2], noise3)) : 0, 1], 4 * c); uv.set([A[i].u, rows[j] * 20], 2 * c); }
  for (let i = 0; i < na; i++) for (let j = 0; j < M; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; ix.push(a, c, b, b, c, d); }
  yield;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setIndex(ix); g.computeVertexNormals();
  // the triangles look out of the rock: at the middle of the brow, out of the mouth
  const mid = (na >> 1) * W + 12; if (g.attributes.normal.getZ(mid) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  return g;
}
