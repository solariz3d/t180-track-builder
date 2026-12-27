// worldpoints.js: THE WORLD'S SHAPES WRITTEN WITH NO POINT AND NO TRIANGLE TWICE, for all that a file holds lies on the player's graphics card at once, near or far, drawn or not. Nothing moves and nothing is
// thinned: what is drawn is the same triangles, wound the same way, with the same normals and pictures.
//
//   alike(mesh, { relief })   the mesh with points that are the same but once. relief: its material has a normal map, so a point's tangent counts too, and two points whose tangents differ stay two.
//                             What is only hit (renderable: false) goes by place alone: nothing asks its normals. The same mesh object if there is nothing to spare
//   joined(steps, { same })   steps: the meshes of one thing, fine to coarse (worldwrite.js stepped), each with material, lodIn, lodOut, square and cell. A triangle that stands in a copy and in the next is taken out of both
//                             and written once, in a mesh that stays for both. same(x, z): whether the soft dark of a point there is one near and far (look/light.js dark); where it is not, both copies stay
'use strict';
const { tangents } = require('./kn5write.js'), { pinned } = require('./worldland.js');
const SLOTS = (n) => 1 << Math.ceil(Math.log2(Math.max(2, n) * 1.6)), mix = (h, w) => { h = Math.imul(h ^ w, 0x9e3779b1); return h ^ (h >>> 15); };
const TOLD = 4096;   // a tangent is a direction worked out anew from each point's own triangles: two that differ by less than this share of 1 are one

function alike(m, { relief = false } = {}) {
  const n = m.positions.length / 3, hit = m.renderable === false, words = hit ? 3 : relief ? 11 : 8, key = new Int32Array(words * n), P = new Int32Array(m.positions.buffer, m.positions.byteOffset, 3 * n);
  const N = new Int32Array(m.normals.buffer, m.normals.byteOffset, 3 * n), U = new Int32Array(m.uvs.buffer, m.uvs.byteOffset, 2 * n), T = !hit && relief ? tangents(m.positions, m.normals, m.uvs, m.indices) : null;
  for (let i = 0; i < n; i++) { const o = words * i; for (let k = 0; k < 3; k++) key[o + k] = P[3 * i + k]; if (hit) continue; for (let k = 0; k < 3; k++) key[o + 3 + k] = N[3 * i + k]; key[o + 6] = U[2 * i]; key[o + 7] = U[2 * i + 1]; if (T) for (let k = 0; k < 3; k++) key[o + 8 + k] = Math.round(T[3 * i + k] * TOLD); }
  const size = SLOTS(n), head = new Int32Array(size).fill(-1), next = new Int32Array(n), to = new Uint16Array(n), kept = [];
  for (let i = 0; i < n; i++) { const o = words * i; let h = 0; for (let k = 0; k < words; k++) h = mix(h, key[o + k]); h &= size - 1; let q = head[h]; for (; q >= 0; q = next[q]) { const a = words * q; let k = 0; while (k < words && key[a + k] === key[o + k]) k++; if (k === words) break; }
    if (q >= 0) to[i] = to[q]; else { next[i] = head[h]; head[h] = i; to[i] = kept.length; kept.push(i); } }
  if (kept.length === n) return m;
  const pick = (a, w) => { const out = new Float32Array(w * kept.length); kept.forEach((q, j) => { for (let k = 0; k < w; k++) out[w * j + k] = a[w * q + k]; }); return out; };
  return { ...m, positions: pick(m.positions, 3), normals: pick(m.normals, 3), uvs: pick(m.uvs, 2), indices: m.indices.map((q) => to[q]) };
}

const LEAST = 4000, LIMIT = 32766;   // points: a mesh more to draw is worth it from 176 kB on (of the world's joined meshes a fifth held less, 7 MB in all); what one may hold, two short for its box (worldland.js pinned)
const boxOf = ({ positions: P }) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; } return [...lo, ...hi]; };
const corners = (m, t) => [m.indices[t], m.indices[t + 1], m.indices[t + 2]], faceless = ([a, b, c]) => a === b || b === c || a === c;
// a mesh of these triangles, each [mesh, where in its indices]
function meshOf(list, more) {
  const ids = new Map(), at = [], indices = new Uint16Array(3 * list.length); let o = 0; for (const [m, t] of list) { let own = ids.get(m); if (!own) ids.set(m, own = new Map()); for (const q of corners(m, t)) { let i = own.get(q); if (i === undefined) { own.set(q, i = at.length); at.push([m, q]); } indices[o++] = i; } }
  const pick = (k, w) => { const out = new Float32Array(w * at.length); at.forEach(([m, q], j) => { for (let c = 0; c < w; c++) out[w * j + c] = m[k][w * q + c]; }); return out; }; return { ...more, positions: pick('positions', 3), normals: pick('normals', 3), uvs: pick('uvs', 2), indices };
}
// cut where a mesh is full
function* full(list) { let part = [], points = new Set(), ids = new Map(); for (const e of list) { let id = ids.get(e[0]); if (id === undefined) ids.set(e[0], id = ids.size); const own = corners(e[0], e[1]).map((q) => id * 65536 + q); if (points.size + 3 > LIMIT) { yield part; part = []; points = new Set(); } part.push(e); for (const q of own) points.add(q); } if (part.length) yield part; }

function joined(steps, { same = () => true } = {}) {
  const out = []; let fine = steps[0] || [], n = 0;
  for (let s = 1; s < steps.length; s++) {
    const coarse = steps[s], groups = new Map(), inside = (f, c) => c.cell === Infinity || (f.cell === Infinity ? false : f.square.every((v, k) => Math.floor(v * f.cell / c.cell) === c.square[k])), put = (m, k) => { const id = `${m.material}|${k}`; let g = groups.get(id); if (!g) groups.set(id, g = { near: [], far: [] }); return g; };
    // near and far meshes that can hold the same triangles: one material, and the near one's square inside the far one's
    for (const c of coarse) put(c, c.square.join()).far.push(c); for (const f of fine) { const wide = coarse.length ? coarse[0].cell : Infinity; if (wide !== Infinity && f.cell === Infinity) continue; put(f, wide === Infinity ? '0,0' : f.square.map((v) => Math.floor(v * f.cell / wide)).join()).near.push(f); }
    const carried = [], taken = new Map(), take = (m, t) => { let l = taken.get(m); if (!l) taken.set(m, l = new Uint8Array(m.indices.length / 3)); l[t / 3] = 1; };
    for (const { near, far } of groups.values()) { if (!near.length || !far.length) continue; const c0 = far[0], usable = near.filter((f) => f.lodIn === 0 && inside(f, c0) && f.lodOut >= c0.lodIn && f.lodOut < c0.lodOut); if (!usable.length) continue;
      const total = usable.reduce((k, f) => k + f.indices.length / 3, 0), size = SLOTS(total), head = new Int32Array(size).fill(-1), next = new Int32Array(total), of = [], bits = new Map(), bitsOf = (m) => { let b = bits.get(m); if (!b) bits.set(m, b = [m.positions, m.normals, m.uvs].map((a) => new Int32Array(a.buffer, a.byteOffset, a.length))); return b; };
      const hashOf = (m, q) => { const [P, N, U] = bitsOf(m); let h = 0; for (let k = 0; k < 3; k++) h = mix(mix(h, P[3 * q + k]), N[3 * q + k]); return mix(mix(h, U[2 * q]), U[2 * q + 1]); }, one = (a, i, b, j) => { const A = bitsOf(a), B = bitsOf(b); for (let k = 0; k < 3; k++) if (A[0][3 * i + k] !== B[0][3 * j + k] || A[1][3 * i + k] !== B[1][3 * j + k]) return false; return A[2][2 * i] === B[2][2 * j] && A[2][2 * i + 1] === B[2][2 * j + 1]; };
      const slot = (m, v) => (hashOf(m, v[0]) + hashOf(m, v[1]) + hashOf(m, v[2])) & (size - 1), twin = (a, v, b, w) => [0, 1, 2].some((r) => v.every((q, k) => one(a, q, b, w[(k + r) % 3])));   // (the same way round, whichever point comes first)
      for (const f of usable) for (let t = 0; t < f.indices.length; t += 3) { const v = corners(f, t), i = of.length; of.push([f, t]); if (faceless(v)) { next[i] = -2; continue; } const h = slot(f, v); next[i] = head[h]; head[h] = i; }
      const crosses = Math.max(...far.map((c) => c.lodIn)) >= FAR_FROM, both = [];
      for (const c of far) for (let t = 0; t < c.indices.length; t += 3) { const w = corners(c, t); if (faceless(w) || (crosses && !w.every((q) => same(c.positions[3 * q], c.positions[3 * q + 2])))) continue; const h = slot(c, w); let was = -1, i = head[h]; for (; i >= 0; was = i, i = next[i]) if (twin(of[i][0], corners(...of[i]), c, w)) break; if (i < 0) continue; if (was < 0) head[h] = next[i]; else next[was] = next[i]; both.push([of[i], [c, t]]); }
      if (new Set(both.flatMap(([[f, t]]) => corners(f, t).map((q) => `${usable.indexOf(f)},${q}`))).size < LEAST) continue;
      for (const [a, b] of both) { take(...a); take(...b); }
      for (const part of full(both.map(([a]) => a))) { const f = part[0][0]; carried.push(pinned(meshOf(part, { ...f, name: `${f.name}_kept${n++}`, lodIn: 0, lodOut: c0.lodOut, square: c0.square, cell: c0.cell, castShadows: usable.some((q) => q.castShadows) || far.some((c) => c.castShadows) }), boxOf(c0))); } }
    // what is left of each; its box stays what it was, for its distances are measured to the middle of it
    const left = (m) => { const gone = taken.get(m); if (!gone) return [m]; const list = []; for (let t = 0; t < m.indices.length; t += 3) if (!gone[t / 3] && !faceless(corners(m, t))) list.push([m, t]); return list.length ? [pinned(meshOf(list, { ...m }), boxOf(m))] : []; };
    out.push(...fine.flatMap(left)); fine = [...carried, ...coarse.flatMap(left)];
  }
  return [...out, ...fine];
}
const FAR_FROM = 900;   // m: worldlook.js FAR_FROM; a mesh that comes in here or later is shaded as a far one (a test holds the two to each other)
module.exports = { alike, joined, FAR_FROM, LEAST };
