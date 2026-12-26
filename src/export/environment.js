// environment.js: A SCENE SOMEBODY BROUGHT IN, WRITTEN FOR THE GAME, in files of its own beside the track's. Pure: triangles and materials in, bytes out; the track's own model is not touched.
//
//   sceneMeshes(parts, breathe) -> Promise of { meshes, count: { triangles, points, ground, wall } }
//     parts   [{ positions, normals | null, uvs, indices | null, material, at, both, see, file }]     positions, normals: where they stand in the world, metres; material: a name; at: [u, v] every point goes to, or null;
//             both: its back is drawn too; see: 'solid' | 'cut' | 'glass'; file: parts of one file are looked at together, since Blender hands a thing over in one part for each material
//     meshes  [{ name, material, positions, normals, uvs, indices, glass }], none past what one mesh of the game holds
//   writeScene(meshes, materials, textures, name, breathe) -> Promise of [{ name, bytes }]     name: the files' first word; one file, or more when it is large
//   layInto(files, { kn5s, models, surfaces }) -> files     the track folder's files with the scene laid in: its models named, its ground's grip, the marker's list. files: [{ path, bytes }]
//   discOf(height, reach) -> { positions, normals, uvs, indices }     the plain ground of an environment begun on nothing
//
// WHAT IS GROUND: A FACE THAT LEANS LESS THAN 60 DEGREES IS DRIVEN ON, ANY STEEPER ONE STOPS THE CAR, AND WHAT ONE CAN SEE THROUGH (glass, leaves cut out of a picture) DOES NEITHER. RULE says it to the person.
// The ground is a surface of its own, 1SCENE_: the road's grip in every way, but a lap is not driven on it. Not 1ROAD_: the soft road is the road's alone, and the map is drawn from it.
// BACKS: Blender draws both sides of a face unless told otherwise, and the game one. A thing that is shut all round needs no backs; one that is open gets them, as faces of their own.
'use strict';
const { writeKn5 } = require('./kn5write.js'), { modelsIni } = require('./trackfiles.js'), { MAX_VERTICES } = require('./scene.js');
const LEAN = 60, UP = Math.cos(LEAN * Math.PI / 180), WIDE = 600, FEW = 4000, FILE_POINTS = 4e6, KEY = 'SCENE';
const RULE = `The car drives on what leans less than ${LEAN}°; steeper faces stop it, and it passes through glass and cut-out leaves.`;
const text = (b) => new TextDecoder().decode(b), bytes = (s) => new TextEncoder().encode(s);

/** For each part of one file: 0, its faces as they are; 1, shut all round but inside out, turned; 2, open, so both sides. */
function backsOf(parts) {
  let n = 0, t = 0; for (const p of parts) { n += p.positions.length / 3; t += p.tris; }
  // points in the same place are one point
  let size = 1; while (size < n * 2) size *= 2; const slots = new Int32Array(size).fill(-1), same = new Uint32Array(n), X = new Float32Array(n * 3), bits = new Uint32Array(X.buffer); let k = 0;
  for (const p of parts) { for (let i = 0; i < p.positions.length; i++) X[k * 3 + i] = p.positions[i] + 0; const c = p.positions.length / 3; for (let i = 0; i < c; i++, k++) { let h = (Math.imul(bits[3 * k], 73856093) ^ Math.imul(bits[3 * k + 1], 19349663) ^ Math.imul(bits[3 * k + 2], 83492791)); h = (h ^ h >>> 15) & size - 1;
    for (;; h = h + 1 & size - 1) { const q = slots[h]; if (q < 0) { slots[h] = k; same[k] = k; break; } if (X[3 * q] === X[3 * k] && X[3 * q + 1] === X[3 * k + 1] && X[3 * q + 2] === X[3 * k + 2]) { same[k] = q; break; } } } }
  const head = same.slice(), root = (a) => { while (head[a] !== a) a = head[a] = head[head[a]]; return a; }, edges = new Float64Array(t * 3), own = new Uint32Array(t); let e = 0, base = 0, w = 0;
  for (const p of parts) { for (let q = 0; q < p.tris; q++) { const v = [0, 1, 2].map((j) => same[base + (p.indices ? p.indices[3 * q + j] : 3 * q + j)]); own[w++] = v[0]; for (let j = 0; j < 3; j++) { const a = v[j], b = v[(j + 1) % 3]; edges[e++] = (Math.min(a, b) * n + Math.max(a, b)) * 2 + (a < b ? 0 : 1); const ra = root(a), rb = root(b); if (ra !== rb) head[ra] = rb; } } base += p.positions.length / 3; }
  // shut: each edge is met by one face from either side
  edges.sort(); const open = new Uint8Array(n); for (let i = 0; i < e;) { const id = Math.floor(edges[i] / 2); let j = i; while (j < e && Math.floor(edges[j] / 2) === id) j++; if (j - i !== 2 || edges[i] === edges[i + 1]) open[root(Math.floor(id / n))] = 1; i = j; }
  const volume = new Float64Array(n); base = w = 0;
  for (const p of parts) { for (let q = 0; q < p.tris; q++) { const [a, b, c] = [0, 1, 2].map((j) => 3 * (base + (p.indices ? p.indices[3 * q + j] : 3 * q + j))), r = root(own[w++]), o = 3 * r, d = (i, j) => X[i + j] - X[o + j]; volume[r] += d(a, 0) * (d(b, 1) * d(c, 2) - d(b, 2) * d(c, 1)) + d(a, 1) * (d(b, 2) * d(c, 0) - d(b, 0) * d(c, 2)) + d(a, 2) * (d(b, 0) * d(c, 1) - d(b, 1) * d(c, 0)); } base += p.positions.length / 3; }
  w = 0; return parts.map((p) => { const out = new Uint8Array(p.tris); for (let q = 0; q < p.tris; q++) { const r = root(own[w++]); out[q] = !p.both ? 0 : open[r] ? 2 : volume[r] < 0 ? 1 : 0; } return out; });
}

class Row { constructor(Kind, n = 1024) { this.a = new Kind(n); this.n = 0; } room(k) { if (this.n + k > this.a.length) { const b = new this.a.constructor(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } } }
class Pile { constructor() { this.p = new Row(Float32Array); this.q = new Row(Float32Array); this.u = new Row(Float32Array); this.i = new Row(Uint32Array); }
  point(P, N, U) { const { p, q, u } = this, id = p.n / 3; p.room(3); q.room(3); u.room(2); for (let k = 0; k < 3; k++) { p.a[p.n++] = P[k]; q.a[q.n++] = N[k]; } u.a[u.n++] = U[0]; u.a[u.n++] = U[1]; return id; } }

async function sceneMeshes(given, breathe = async () => {}) {
  const piles = new Map(), files = new Map(), count = { triangles: 0, points: 0, ground: 0, wall: 0 }; let since = 0;
  for (const g of given) { const p = { ...g, tris: Math.floor((g.indices ? g.indices.length : g.positions.length / 3) / 3) }; if (!files.has(p.file)) files.set(p.file, []); files.get(p.file).push(p); }
  for (const parts of files.values()) {
    const backs = parts.some((p) => p.both) ? backsOf(parts) : parts.map((p) => new Uint8Array(p.tris)); await breathe();
    for (const [k, p] of parts.entries()) {
      const { positions: P, normals: N, uvs: U, indices: I, at } = p, nv = P.length / 3, homes = new Map(), pileOf = (what) => { const id = `${what} ${p.material}`; if (!piles.has(id)) piles.set(id, Object.assign(new Pile(), { what, material: p.material, glass: p.see === 'glass' })); return piles.get(id); };
      for (let t = 0; t < p.tris; t++) {
        if (++since > 2e5) { since = 0; await breathe(); }
        const v = [0, 1, 2].map((j) => (I ? I[3 * t + j] : 3 * t + j)), A = v.map((i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]]), a = A[1].map((x, j) => x - A[0][j]), b = A[2].map((x, j) => x - A[0][j]), f = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...f);
        if (!(l > 1e-10)) continue;   // no wider than a line: nothing to see, and the game's own reader stumbles over some
        for (const back of [[false], [true], [false, true]][backs[k][t]]) {
          const up = (back ? -f[1] : f[1]) / l, open = backs[k][t] === 2, what = p.see !== 'solid' ? 'seen' : up >= UP ? 'ground' : open && up <= -UP ? 'seen' : 'wall';   // the under side of an open sheet of ground is only looked at: the car's wheels would find two grounds in one place
          const pile = pileOf(what), key = `${what}${back}`; let home = homes.get(key); if (N && !home) homes.set(key, home = new Int32Array(nv).fill(-1));
          const ids = v.map((i, j) => { if (home && home[i] >= 0) return home[i]; let n; if (N) { n = [N[3 * i], N[3 * i + 1], N[3 * i + 2]]; const m = Math.hypot(...n); n = m > 1e-6 ? n.map((x) => x / m) : f.map((x) => x / l); } else n = f.map((x) => x / l); if (back) n = n.map((x) => -x); const id = pile.point(A[j], n, at || (U ? [U[2 * i], 1 - U[2 * i + 1]] : [0, 0])); if (home) home[i] = id; return id; });   // Blender counts a picture's rows from its top, scene.js from its foot
          pile.i.room(3); for (const j of back ? [0, 2, 1] : [0, 1, 2]) pile.i.a[pile.i.n++] = ids[j]; count.triangles++; if (what !== 'seen') count[what]++;
        }
      }
    }
  }
  const meshes = []; let n = 0;
  for (const pile of piles.values()) { const all = pile.i.a, stamp = new Int32Array(pile.p.n / 3).fill(-1), home = new Int32Array(stamp.length), todo = [Uint32Array.from({ length: pile.i.n / 3 }, (_, t) => t)]; let turn = 0;
    while (todo.length) { const T = todo.pop(), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; let points = 0; turn++;
      for (const t of T) for (let j = 0; j < 3; j++) { const i = all[3 * t + j]; if (stamp[i] === turn) continue; stamp[i] = turn; points++; for (let c = 0; c < 3; c++) { const x = pile.p.a[3 * i + c]; if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; } }
      const wide = hi.map((x, c) => x - lo[c]), ax = wide.indexOf(Math.max(...wide));
      if (T.length > 1 && (points > MAX_VERTICES || (T.length > FEW && wide[ax] > WIDE))) { const mid = (lo[ax] + hi[ax]) / 2 * 3, side = (t) => pile.p.a[3 * all[3 * t] + ax] + pile.p.a[3 * all[3 * t + 1] + ax] + pile.p.a[3 * all[3 * t + 2] + ax] < mid; let a = T.filter(side), b = T.filter((t) => !side(t)); if (!a.length || !b.length) { a = T.slice(0, T.length >> 1); b = T.slice(T.length >> 1); } todo.push(b, a); continue; }
      const P = new Float32Array(points * 3), N = new Float32Array(points * 3), U = new Float32Array(points * 2), I = new Uint16Array(T.length * 3); let w = 0, k = 0; turn++;
      for (const t of T) for (let j = 0; j < 3; j++) { const i = all[3 * t + j]; if (stamp[i] !== turn) { stamp[i] = turn; home[i] = w; for (let c = 0; c < 3; c++) { P[3 * w + c] = pile.p.a[3 * i + c]; N[3 * w + c] = pile.q.a[3 * i + c]; } U[2 * w] = pile.u.a[2 * i]; U[2 * w + 1] = pile.u.a[2 * i + 1]; w++; } I[k++] = home[i]; }
      count.points += points; meshes.push({ name: `${{ ground: `1${KEY}_`, wall: '1WALL_SCENE_', seen: 'scene_' }[pile.what]}${n++}`, material: pile.material, positions: P, normals: N, uvs: U, indices: I, glass: pile.glass }); await breathe(); }
  }
  return { meshes, count };
}

async function writeScene(meshes, materials, textures, name, breathe = async () => {}) {
  const groups = [[]]; let points = 0; for (const m of meshes) { const n = m.positions.length / 3; if (groups[groups.length - 1].length && points + n > FILE_POINTS) { groups.push([]); points = 0; } groups[groups.length - 1].push(m); points += n; }
  const out = []; for (const [g, list] of groups.entries()) {
    const mats = materials.filter((m) => list.some((q) => q.material === m.name)), pics = new Set(mats.flatMap((m) => m.samplers.map((s) => s.texture))), at = new Map(mats.map((m, i) => [m.name, i]));
    const kn5 = writeKn5({ textures: textures.filter((t) => pics.has(t.name)), materials: mats, root: { type: 'dummy', name: `${name}_scene`, matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], children: list.map(({ glass, material, ...m }) => ({ type: 'mesh', ...m, material: at.has(material) ? at.get(material) : -1, castShadows: !glass, visible: true, transparent: glass, renderable: true })) } });
    out.push({ name: `${name}_scene${g ? `_${g + 1}` : ''}.kn5`, bytes: kn5 }); await breathe(); }
  return out;
}

const surface = (n) => [`[SURFACE_${n}]`, '; the ground of the scene round the track: the grip of the road, and no part of the lap', `KEY=${KEY}`, 'FRICTION=1', 'DAMPING=0', 'WAV=', 'WAV_PITCH=0', 'FF_EFFECT=NULL', 'DIRT_ADDITIVE=0', 'BLACK_FLAG_TIME=0', 'IS_VALID_TRACK=0', 'SIN_HEIGHT=0', 'SIN_LENGTH=0', 'IS_PITLANE=0', 'VIBRATION_GAIN=0', 'VIBRATION_LENGTH=0', ''].join('\n');
function layInto(files, { kn5s, models = 'models.ini', surfaces = 'data/surfaces.ini' }) {
  const MARKER = '.t180b-builder.json', need = (p) => { const f = files.find((q) => q.path === p); if (!f) throw new Error(`environment: the track's folder has no ${p}`); return text(f.bytes); };
  const own = [...need(models).matchAll(/^FILE=(.+)$/gm)].map((m) => m[1].trim()), grips = need(surfaces), first = [...grips.matchAll(/^\[SURFACE_(\d+)\]/gm)].reduce((a, m) => Math.max(a, Number(m[1]) + 1), 0), marker = JSON.parse(need(MARKER)); if (!own.length) throw new Error(`environment: ${models} names no model`);
  const fresh = kn5s.filter((k) => !files.some((f) => f.path === k.name)); marker.files = [...marker.files, ...fresh.map((k) => k.name)];
  const said = { [models]: modelsIni([...own, ...kn5s.map((k) => k.name)]), [surfaces]: `${grips}\n${surface(first)}`, [MARKER]: `${JSON.stringify(marker, null, 2)}\n` };
  return [...files.map((f) => (said[f.path] === undefined ? f : { path: f.path, bytes: bytes(said[f.path]) })), ...fresh.map((k) => ({ path: k.name, bytes: k.bytes }))];
}

/** Flat, in squares of 500 m, so that haze and shadow have points to stand on. */
function discOf(height, reach = 9000) {
  const S = 500, k = Math.ceil(reach / S), P = [], N = [], U = [], I = []; for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { P.push(i * S, height, j * S); N.push(0, 1, 0); U.push(0, 0); }
  const W = 2 * k + 1; for (let j = 0; j < 2 * k; j++) for (let i = 0; i < 2 * k; i++) if (Math.hypot(i + 0.5 - k, j + 0.5 - k) * S < reach) { const a = j * W + i; I.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  return { positions: new Float32Array(P), normals: new Float32Array(N), uvs: new Float32Array(U), indices: new Uint32Array(I) };
}
module.exports = { sceneMeshes, writeScene, layInto, discOf, RULE, LEAN, KEY };
