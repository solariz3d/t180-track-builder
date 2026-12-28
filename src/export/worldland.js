// worldland.js: the hub's land as meshes a kn5 can hold, near, far and what a car hits, and where each of their points finds its colour.
//
//   THE SHEETS   the land is 15.36 km square. One square picture serves 7,680 m by 3,840 m of it, so 8 serve it all, and near and far wear the same one. A dot is
//                the same number of metres everywhere on it: SPAN metres from edge to edge, both ways.
//                The upper half (v 0.5 to 1) is the ground from above. The lower half is the steep faces, seen from the side, each cliff on dots of its own (worldwalls.js).
//   WHY WALLS    the game's layered ground shader lays its scans down from above by the place in the world, so on a wall they smear. Faces steeper than WALL_NY
//                are meshes of their own, for a shader that goes by the mesh's own coordinates.
//
//   sheetsOf(land)                    -> { sheets: [{ name, x0, z0 }] }
//   tileMeshes(land, tile, S, opt)    -> { steps: [[mesh]], near, far, hit: mesh }, steps from the finest copy to the coarsest, near the first of them and far the last; a mesh is scene.js's, without its material:
//                                        `skin` says 'floor' | 'wall' | 'far' | 'hit', `sheet` which, `far` how much its points are held to the full sun (stepsOf), `join` the square of so many metres joinFar joins it in, 0: none
//                                        opt.open(x, y, z): is a place in a mouth in the rock? A face whose middle lies in one is left out, near, far and hit
//                                        One that lies partly in it is halved each way, FINE times over, so that the edge follows the mouth's own and no gap shows beside it
//                                        opt.lower: lowered's answer for this tile: what is hit lies so much lower there
//                                        Near a road all of it, seen and hit, lies SUNK lower (underRoads)
//   lowered(land, points)             -> a Map, tile to m a point: how far the land that is hit has to go down so that none of it stands over [x, y, z, x, y, z, ...], the points of the roads; SUNK is in it
//   thinned(land, t, off, road)       -> the triangles of a tile that lie at no point of it more than `off` metres from the land, square to its face, and under a road nowhere more than `road`: as few as there can be (worldcut.js), and its skirts
//   underRoads(land, roads)           says of every tile which of its points lie under a road, for thinned
//   underYards(points)                [x, z, x, z, ...] of the places' yards, told before underRoads: a yard is lifted by nothing where its place stands on it, so the land under it is thinned by no more than LEVEL at any distance
//   joinFar(list)                     -> the copies of [{ t, m }] (m: what tileMeshes gave) that say `join`, lie in one such square and come in at one distance, joined: [{ mesh, from: [the meshes in it] }]
//   sealed(fine, coarse)              the fine meshes stay until every coarse one is there: the game measures to a mesh's middle, and theirs are not in one place
//   drawn(N, g, q)                    -> the way a point N of the triangle q of g.p looks, by the hub's rule: where the face is much steeper than its corners say, the face is believed. The painter asks it, and look/facing.js
//   painter(land, tiles, S, sheet, n) -> at(u, v): the point of the land that dot shows, { x, y, z, n, cover }, or null where no face uses it (n: dots along the sheet)
// `land` is what outside/land.js parseLand gives, with that module's indexFor and TILE_N handed in as land.indexFor, land.TILE_N (it is an ES module; this one is not).
const { KEY } = require('./desertground.js'), { wallsOf, halves } = require('./worldwalls.js'), { freeCut } = require('./worldcut.js');
const SPAN = 7680, DEEP = 3840, HALF = 7680, WALL_NY = Math.cos(50 * Math.PI / 180), HIT_EVERY = 2, FAR_END = 20000;

function sheetsOf() {
  const sheets = [];
  for (let z0 = -HALF; z0 < HALF; z0 += DEEP) for (let x0 = -HALF; x0 < HALF; x0 += SPAN) sheets.push({ name: `land_${sheets.length}`, x0, z0 });
  return { sheets };
}
const inside = (v, n) => Math.min(n - 1, Math.max(0, Math.floor(v)));
const sheetAt = (x, z) => inside((z + HALF) / DEEP, 4) * 2 + inside((x + HALF) / SPAN, 2);

// where a steep face lies on its sheet. Its u runs against the world's own way where it looks back, so that seen from outside it always runs to the right: a kn5 does not say which way round a picture lies, so on a
// mirrored one the relief would be inside out
const wallAt = (land, sh, si, n, a, b, c) => wallsOf(land, { x0: sh.x0, z0: sh.z0, wide: SPAN, deep: DEEP }, si, WALL_NY).place(n, a, b, c);

// how a triangle lies to a mouth: 0 outside it, 1 in it, else partly. Asked along its sides too: a mouth can reach in there and touch neither a corner nor the middle
const FINE = 4, middleOf = (a, b, c) => [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3);
function within(open, a, b, c) { let n = open(...middleOf(a, b, c)) ? 1 : 0, all = 1; for (const [p, q] of [[a, b], [b, c], [c, a]]) for (let k = 0; k < 6; k++) { all++; if (open(p[0] + (q[0] - p[0]) * k / 6, p[1] + (q[1] - p[1]) * k / 6, p[2] + (q[2] - p[2]) * k / 6)) n++; } return n === 0 ? 0 : n === all ? 1 : 0.5; }
// every k-th point's triangles, sorted by sheet and by how they are laid. S.bare: all of them on the ground's dots, for what is never seen. to(sheet, wall) names the mesh a triangle goes to; null leaves it out
function cut(land, t, k, S, to, skirts = true, open = null, lower = null) {   // k: or the triangles themselves
  const m = land.meshOf(t), index = typeof k === 'number' ? land.indexFor(k) : k, top = (land.TILE_N + 1) ** 2, P = m.position, N = m.normal, out = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]], skirt = tri.some((q) => q >= top); if (skirt && !skirts) continue;
    const [a, b, c] = tri.map((q) => [P[3 * q] + t.x0, P[3 * q + 1] - (lower && q < top ? lower[q] : 0), P[3 * q + 2] + t.z0]);
    const how = open ? within(open, a, b, c) : 0; if (how === 1) continue; if (how) { cutUp(tri, [a, b, c], FINE); continue; }
    lay(tri, [a, b, c], skirt, null);
  }
  // a point on a triangle that is cut up: its shares of the three corners
  function cutUp(tri, V, deep) {
    const go = (w, k) => { const p = w.map((s) => [0, 1, 2].map((c) => s[0] * V[0][c] + s[1] * V[1][c] + s[2] * V[2][c])), how = within(open, ...p); if (how === 1) return; if (how === 0) { lay(tri, p, false, w); return; } if (!k) { if (!open(...middleOf(...p))) lay(tri, p, false, w); return; }
      const h = (i, j) => w[i].map((v, c) => (v + w[j][c]) / 2), x = h(0, 1), y = h(1, 2), z = h(2, 0); for (const q of [[w[0], x, z], [x, w[1], y], [z, y, w[2]], [x, y, z]]) go(q, k - 1); };
    go([[1, 0, 0], [0, 1, 0], [0, 0, 1]], deep); }
  function lay(tri, [a, b, c], skirt, shares) {
    // a skirt can hang exactly on the line between two sheets: it goes with its own tile, not with the next one
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n);
    if (!(l > 0)) return;
    const in_ = skirt ? 1e-3 : 0, mx = (a[0] + b[0] + c[0]) / 3 * (1 - in_) + (t.x0 + t.size / 2) * in_, mz = (a[2] + b[2] + c[2]) / 3 * (1 - in_) + (t.z0 + t.size / 2) * in_, si = sheetAt(mx, mz), sh = S.sheets[si], steep = !skirt && !S.bare && n[1] / l < WALL_NY; if (to(si, steep) === null) return;
    const st = steep ? wallAt(land, sh, si, n, a, b, c) : null, wall = !!st, key = to(si, wall), side = wall ? `${si}/${st.id}` : `${si}/floor`;
    if (!out.has(key)) out.set(key, { sheet: si, seen: new Map(), p: [], n: [], uv: [], i: [], c: [] });
    const g = out.get(key);
    const of = (A, k, j) => (shares ? shares[j][0] * A[4 * tri[0] + k] + shares[j][1] * A[4 * tri[1] + k] + shares[j][2] * A[4 * tri[2] + k] : A[4 * tri[j] + k]);
    [a, b, c].forEach((w, j) => { const q = tri[j], id = shares ? `${w.map((v) => v.toFixed(3))}|${side}` : `${q}|${side}`; let v = g.seen.get(id);
      if (v === undefined) { v = g.p.length / 3; g.seen.set(id, v); g.p.push(...w);
        const nn = [of(N, 0, j), of(N, 1, j), of(N, 2, j)], nl = Math.hypot(...nn) || 1; g.n.push(nn[0] / nl, nn[1] / nl, nn[2] / nl); g.c.push(of(m.cover, 0, j) / 255, of(m.cover, 1, j) / 255);
        if (wall) { const m = st.alongZ ? w[2] : w[0]; g.uv.push(((st.back ? -m : m) + st.du) / SPAN, (w[1] + st.dv) / SPAN); } else g.uv.push((w[0] - sh.x0) / SPAN, 0.5 + (w[2] - sh.z0) / SPAN); }
      g.i.push(v); });
  }
  return out;
}
const mesh = (name, g, skin, more) => ({ type: 'mesh', name, skin, sheet: g.sheet, positions: new Float32Array(g.p), normals: new Float32Array(g.n), uvs: new Float32Array(g.uv), indices: new Uint16Array(g.i),
  castShadows: false, visible: true, transparent: false, renderable: true, ...more });

// A COPY MAY NOT BE SEEN TO CHANGE. A coarser one leaves out only points without which no place of the land moves more than PIXELS on the screen, seen from where the copy comes in: flat sand
// goes down to a few triangles, a cliff's edge keeps its own. Taken by every second and fourth point instead, a wall's edge jumps by ten dots of the screen. Which points stay: worldcut.js. AT: from how far off a copy is drawn, m from the
// tile's nearest edge, by the metres between two points of the tile; the game measures from the mesh's middle, so half a diagonal is added. FINEST: m that the first copy may be off, less than a road lies over it
//   SHADE   the game lays the sun's shadows as far as REACH and past it asks a byte each point carries (look/light.js dark). So a copy that is drawn inside the REACH casts, and one that can be seen past it
//           is held to the full sun there (far 1), or a wall would go dark at that line; one that never is keeps the sky's own dark (0), and the one between half of either
//   t.keep  'all' (a mouth in the rock) keeps all its points at any distance
const REACH = 1500, PIXELS = 2, DOT = 1 / 1354, FINEST = 0.03, UNDER_ROAD = [[0, 0.03], [800, 0.22], [2200, 0.9]];   // DOT: how wide a dot is at 1 m, on a screen 1440 high that shows 56 degrees. UNDER_ROAD: from so many m every piece of a road is lifted so far, less a little (worldwrite.js ROAD: a square of it goes by its own middle, so its last point keeps the lower lift out to 800 and to 2,150 m)
const AT = { 1.25: [0, 375, 900, 1500, 3000, 6000], 2.5: [0, 750, 1500, 3000, 6000], more: [0, 1500, 3000, 6000] }, JOINED = { 1.25: { from: 375, cell: 320 }, 2.5: { from: 1500, cell: 640 } };   // JOINED: from which copy on it lies in one mesh with its neighbours' in a square of `cell`. The game measures to a mesh's middle, so the finer copies of all the tiles in such a square are given the square's box as well (joinFar): all of it changes at one spot, and no two copies are ever there together
const SHADOWS = 900;   // m past the REACH from which a wall still throws its shadow in: 300 m high, the sun 18 degrees up
// -> [{ from, to, off, road, skin, far, casts, half, join }]: half: from its middle to a corner, m; join: the square it lies in with its neighbours, 0 alone
function stepsOf(t, reach = 1) {
  if (!(reach > 0)) throw new Error(`worldland: a reach of ${reach}`); const by = (t.keep === 'all' ? [0, REACH] : AT[t.step] || AT.more).filter((d) => d >= REACH || d * reach < REACH), J = t.keep === 'all' ? null : JOINED[t.step], lift = (d) => UNDER_ROAD.reduce((v, [from, up]) => (d >= from ? up : v), 0);
  const seen = (d) => (d <= REACH ? d * (d < REACH ? reach : 1) : REACH + (d - REACH) * reach), alone = t.size * Math.SQRT1_2, row = (d, half, join) => ({ d, half, join, from: d ? Math.round(seen(d) + half) : 0 });
  const rows = by.map((d) => row(d, J ? J.cell * Math.SQRT1_2 : alone, J && d >= J.from ? J.cell : 0));
  return rows.map(({ d, half, join, from }, i) => { const to = i + 1 < rows.length ? rows[i + 1].from : FAR_END; return { from, to, off: t.keep === 'all' ? 0 : d ? PIXELS * seen(d) * DOT : FINEST, road: lift(d), skin: i === 0 || t.keep === 'all' ? 'near' : 'far', far: to + half > REACH ? 1 : i ? 0.5 : 0, casts: from < REACH + half + SHADOWS, half, join }; });
}

// what the cut (worldcut.js) asks of a tile, once a tile: its heights, the way the land looks at each point (over a tile's edge as well, or two that meet would not keep the same points there), how much sky it sees, what lies on it.
// SKY: the soft dark is given to the points alone, so it too says where one is wanted
const LEVEL = 0.01, SKY = 0.02, grounds = new WeakMap(), roadsUnder = new WeakMap(), sunkUnder = new WeakMap(), yardsUnder = new WeakMap(); let yardPoints = [];
// THE LAND GOES DOWN UNDER A ROAD, so that the tar can lie where a wheel stands and still have as much room under it as keeps the land from showing through: SUNK all across the road and BESIDE it, and back to nothing over EASE metres.
// What is hit goes down with it, or a wheel beside the road would stand over the sand it is seen on
const SUNK = 0.04, EASE = 12, ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));   // m
const sunkOf = (t) => sunkUnder.get(t) || null;
const underYards = (points) => { yardPoints = points; };
function groundOf(land, t) {
  if (grounds.has(t)) return grounds.get(t); const T = land.TILE_N, V = T + 1, sunk = sunkOf(t), h = sunk ? Float32Array.from(t.h, (v, k) => v - sunk[k]) : t.h, s = t.step, nx = new Float32Array(V * V), nz = new Float32Array(V * V), sky = new Float32Array(V * V), n = Math.round(Math.sqrt(land.sky.length)), cell = 2 * HALF / (n - 1);
  for (let j = 0, k = 0; j < V; j++) for (let i = 0; i < V; i++, k++) { const x = t.x0 + i * s, z = t.z0 + j * s, a = i > 0 && i < T ? h[k + 1] - h[k - 1] : land.at(x + s, z) - land.at(x - s, z), b = j > 0 && j < T ? h[k + V] - h[k - V] : land.at(x, z + s) - land.at(x, z - s), l = Math.hypot(a, 2 * s, b); nx[k] = -a / l; nz[k] = -b / l;
    const u = Math.min(n - 1.001, Math.max(0, (x + HALF) / cell)), w = Math.min(n - 1.001, Math.max(0, (z + HALF) / cell)), p = Math.floor(u), q = Math.floor(w), S = land.sky, o = q * n + p; sky[k] = ((S[o] * (1 - u + p) + S[o + 1] * (u - p)) * (1 - w + q) + (S[o + n] * (1 - u + p) + S[o + n + 1] * (u - p)) * (w - q)) / 255; }
  const g = { T, step: s, h, nx, nz, sky, road: roadsUnder.get(t) || null, yard: yardsUnder.get(t) || null }; grounds.set(t, g); return g;
}
const boundOf = (off, road = off) => ({ off, road, level: LEVEL, sky: SKY });
// A TILE ACROSS THE LINE BETWEEN TWO SHEETS is cut in quarters, and those again, till each ends at the line: a triangle goes to one sheet, and one that reached over the line took its colour there from outside that
// sheet's ground, from a cliff's as well. Two quarters keep the same points where they meet, as two tiles do
const between = (from, size, every) => { const k = (from + HALF) / every; return Math.floor(k) + 1 < k + size / every; };
function cutBetween(g, bound, x0, z0) {
  const { T, step } = g, V = T + 1, size = T * step; if (!between(x0, size, SPAN) && !between(z0, size, DEEP)) return freeCut(g, bound);
  if (T % 2) throw new Error(`worldland: a line between two sheets lies inside a square of the tile at ${x0}, ${z0}`); const H = T / 2, W = H + 1, index = [], edges = [0, 1, 2, 3].map(() => new Set());
  for (const j of [0, H]) for (const i of [0, H]) { const at = (p) => (j + Math.floor(p / W)) * V + i + p % W, part = (A) => A && A.constructor.from({ length: W * W }, (_, p) => A[at(p)]), own = { ...g, T: H }; for (const k of ['h', 'nx', 'nz', 'sky', 'road', 'yard']) own[k] = part(g[k]);
    const c = cutBetween(own, bound, x0 + i * step, z0 + j * step); for (const p of c.index) index.push(at(p)); c.edges.forEach((l, n) => { if ([!j, j, !i, i][n]) for (const p of l) edges[n].add(at(p)); }); }
  return { index: Uint16Array.from(index), edges: edges.map((l) => [...l].sort((a, b) => a - b)) };
}
function thinned(land, t, off, road = off) {
  const { index, edges } = cutBetween(groundOf(land, t), boundOf(off, road), t.x0, t.z0), T = land.TILE_N, V = T + 1, out = [], of = [(p) => p, (p) => p - T * V, (p) => p / V, (p) => (p - T) / V];   // a skirt hangs from every point an edge keeps, from its own twin further down (land.js meshOf)
  edges.forEach((l, n) => { const s = V * V + n * V; for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], c = s + of[n](a), d = s + of[n](b); if (n === 0 || n === 3) out.push(a, b, c, b, d, c); else out.push(a, c, b, b, c, d); } });
  const all = new Uint16Array(index.length + out.length); all.set(index); all.set(out, index.length); return all;
}
const BESIDE = 2;   // m past a road's tar that count as under it
function underRoads(land, roads) {
  for (const t of land.tiles) { roadsUnder.delete(t); sunkUnder.delete(t); }
  const V = land.TILE_N + 1, CELL = 160, where = new Map(); for (const t of land.tiles) for (let j = Math.floor(t.z0 / CELL); j * CELL < t.z0 + t.size; j++) for (let i = Math.floor(t.x0 / CELL); i * CELL < t.x0 + t.size; i++) where.set(`${i},${j}`, t);
  for (const r of roads) { const w = r.w / 2 + BESIDE, far = w + EASE; for (let k = 1; k < r.p.length; k++) { const [a, b] = [r.p[k - 1], r.p[k]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), seen = new Set(); for (let s = 0; s <= l; s += 20) for (const p of [-far, far]) for (const q of [-far, far]) { const t = where.get(`${Math.floor((a[0] + (b[0] - a[0]) * s / (l || 1) + p) / CELL)},${Math.floor((a[1] + (b[1] - a[1]) * s / (l || 1) + q) / CELL)}`); if (t) seen.add(t); }
    for (const t of seen) { let m = roadsUnder.get(t); if (!m) roadsUnder.set(t, m = new Uint8Array(V * V)); let low = sunkUnder.get(t); if (!low) sunkUnder.set(t, low = new Float32Array(V * V)); const lim = (v, o) => Math.min(V - 1, Math.max(0, Math.round((v - o) / t.step))), wide = w + t.step, out = wide + EASE; for (let j = lim(Math.min(a[1], b[1]) - out, t.z0); j <= lim(Math.max(a[1], b[1]) + out, t.z0); j++) for (let i = lim(Math.min(a[0], b[0]) - out, t.x0); i <= lim(Math.max(a[0], b[0]) + out, t.x0); i++) { const x = t.x0 + i * t.step - a[0], z = t.z0 + j * t.step - a[1], u = Math.min(1, Math.max(0, (x * (b[0] - a[0]) + z * (b[1] - a[1])) / (l * l || 1))); const d = Math.hypot(x - u * (b[0] - a[0]), z - u * (b[1] - a[1])), o = j * V + i; if (d <= wide) m[o] = 1; low[o] = Math.max(low[o], SUNK * ease((out - d) / EASE)); } } } }
  for (const t of land.tiles) { grounds.delete(t); yardsUnder.delete(t); }
  for (let o = 0; o < yardPoints.length; o += 2) { const x = yardPoints[o], z = yardPoints[o + 1], t = where.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`); if (!t) continue; let m = yardsUnder.get(t); if (!m) yardsUnder.set(t, m = new Uint8Array(V * V)); const i = Math.floor((x - t.x0) / t.step), j = Math.floor((z - t.z0) / t.step); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (i + a >= 0 && i + a < V && j + b >= 0 && j + b < V) m[(j + b) * V + i + a] = 1; }
}

function tileMeshes(land, t, S, { name = `x${t.x0}_z${t.z0}`, reach = 1, open = null, lower = null, hitOnly = false } = {}) {
  const box = [t.x0, t.lo - 1.5 - t.step * 1.6, t.z0, t.x0 + t.size, t.hi, t.z0 + t.size];
  const sunk = sunkOf(t);
  const steps = (hitOnly ? [] : stepsOf(t, reach)).map((p, i) => { const more = { castShadows: p.casts, lodIn: p.from, lodOut: p.to, far: p.far, join: p.join }, near = p.skin === 'near';
    return [...cut(land, t, p.off ? thinned(land, t, p.off, p.road) : 1, S, near ? (s, wall) => `${wall ? 'wall' : 'floor'}_${s}` : (s) => `far_${s}`, true, open, sunk)].map(([key, g]) => pinned(mesh(`LAND_${name}_${key}${i ? `_${i}` : ''}`, g, key.split('_')[0], more), box)); });
  const g = cut(land, t, HIT_EVERY, { ...S, bare: true }, () => 'hit', false, open, lower || sunk).get('hit');
  return { steps, near: steps[0], far: steps[steps.length - 1], hit: mesh(`1${KEY}_LAND_${name}`, g, 'hit', { visible: false, renderable: false }) };
}
// Two copies of one place change over at one spot only if they have one middle, and what is thinned has another: so each gets two points more, the corners of the box they share, on a triangle with no face
// a mesh whose box is this one, by two points of no face: the game measures to the middle of a mesh's box
function pinned(m, [x0, y0, z0, x1, y1, z1]) { const v = m.positions.length / 3, add = (A, l, T) => { const o = new T(A.length + l.length); o.set(A); o.set(l, A.length); return o; };
  return { ...m, positions: add(m.positions, [x0, y0, z0, x1, y1, z1], Float32Array), normals: add(m.normals, [0, 1, 0, 0, 1, 0], Float32Array), uvs: add(m.uvs, [m.uvs[0], m.uvs[1], m.uvs[0], m.uvs[1]], Float32Array), indices: add(m.indices, [v, v + 1, v], Uint16Array) }; }

// What is hit has every HIT_EVERY-th point of the land, and between two of those the real land can lie lower, with a road in it: there the coarse ground would stand up through the tar
const UNDER = 0.02;   // m: how far under a road it is brought
function lowered(land, points) {
  const n = land.TILE_N + 1, k = HIT_EVERY, m = land.TILE_N / k, out = new Map(), heights = new Map(), CELL = 160, where = new Map();
  for (const t of land.tiles) for (let i = Math.floor(t.x0 / CELL); i * CELL < t.x0 + t.size; i++) for (let j = Math.floor(t.z0 / CELL); j * CELL < t.z0 + t.size; j++) { const key = `${i},${j}`; if (!where.has(key)) where.set(key, []); where.get(key).push(t); }
  for (let o = 0; o < points.length; o += 3) { const x = points[o], y = points[o + 1], z = points[o + 2];
    for (const t of where.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) || []) { if (x < t.x0 || x > t.x0 + t.size || z < t.z0 || z > t.z0 + t.size) continue;
      if (!heights.has(t)) { const p = land.meshOf(t).position; heights.set(t, Float32Array.from({ length: n * n }, (_, i) => p[3 * i + 1])); } const h = heights.get(t), low = out.get(t), s = t.step * k, i = Math.min(m - 1, Math.floor((x - t.x0) / s)), j = Math.min(m - 1, Math.floor((z - t.z0) / s)), u = (x - t.x0) / s - i, v = (z - t.z0) / s - j;
      const at = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => (j + b) * k * n + (i + a) * k), [a, b, c, d] = at.map((q) => h[q]);   // (whichever way its square is cut in two: the higher of the two)
      const over = Math.max(u + v < 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d), u > v ? a + u * (b - a) + v * (d - b) : a + v * (c - a) + u * (d - c)) - y + UNDER; if (!(over > 0)) continue;
      const l = low || new Float32Array(n * n); if (!low) out.set(t, l); for (const q of at) l[q] = Math.max(l[q], over); } }
  // the same point on two tiles' common edge goes down on both, or a gap opens between them
  const edge = new Map(), each = (f) => { for (const t of out.keys()) for (const [q, x, z] of rim(t)) f(t, q, `${x},${z}`); }, rim = (t) => { const r = []; for (let i = 0; i < n; i += k) for (const [a, b] of [[i, 0], [i, n - 1], [0, i], [n - 1, i]]) r.push([b * n + a, t.x0 + a * t.step, t.z0 + b * t.step]); return r; };
  each((t, q, key) => { const l = out.get(t)[q]; if (l > 0) edge.set(key, Math.max(edge.get(key) || 0, l)); }); for (const t of land.tiles) for (const [q, x, z] of rim(t)) { const l = edge.get(`${x},${z}`); if (!l) continue; if (!out.has(t)) out.set(t, new Float32Array(n * n)); out.get(t)[q] = Math.max(out.get(t)[q], l); }
  // and by what all of it goes down there (SUNK), for whoever draws or hits the land by this answer alone
  for (const t of land.tiles) { const sunk = sunkOf(t); if (!sunk) continue; if (!out.has(t)) out.set(t, new Float32Array(n * n)); const l = out.get(t); for (let j = 0; j < n; j += k) for (let i = 0; i < n; i += k) l[j * n + i] += sunk[j * n + i]; }
  return out;
}

const middle = (m) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], P = m.positions; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; } return lo.map((v, k) => (v + hi[k]) / 2); };
function sealed(fine, coarse) { const at = coarse.map((c) => ({ c, p: middle(c) })); for (const f of fine) { const p = middle(f); f.lodOut = Math.min(FAR_END, Math.ceil(Math.max(...at.map(({ c, p: q }) => c.lodIn + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))))); } }
const MOST = 32768;   // points in one mesh
function joinFar(list) {
  const open = new Map(), boxes = new Map(), out = [], placeOf = (t) => { const { cell } = JOINED[t.step] || {}; return cell && [Math.floor((t.x0 + t.size / 2) / cell), Math.floor((t.z0 + t.size / 2) / cell), t.size, t.keep || ''].join('_'); };
  for (const { t, m } of list) for (const q of m.steps.flat()) { if (!q.join) continue; const place = placeOf(t), key = [place, q.lodIn, q.sheet].join('_'), n = q.positions.length / 3; let b = open.get(key);
    const own = [t.x0, t.lo - 1.5 - t.step * 1.6, t.z0, t.x0 + t.size, t.hi, t.z0 + t.size], box = boxes.get(place); boxes.set(place, box ? box.map((v, k) => (k < 3 ? Math.min(v, own[k]) : Math.max(v, own[k]))) : own);
    if (!b || b.points + n + 2 > MOST) { b = { key, place, points: 0, parts: [] }; open.set(key, b); out.push(b); } b.points += n; b.parts.push(q); }
  // the copies of those tiles that are not joined, the finest too, change where the joined ones do: their last two points are the corners of a box (pinned)
  for (const { t, m } of list) for (const q of m.steps.flat()) if (!q.join) { const box = boxes.get(placeOf(t)); if (box) q.positions.set(box, q.positions.length - 6); }
  return out.map(({ key, place, points, parts }, i) => { const p = new Float32Array(3 * points), n = new Float32Array(3 * points), u = new Float32Array(2 * points), ix = new Uint16Array(parts.reduce((s, q) => s + q.indices.length, 0)); let v = 0, o = 0;
    for (const q of parts) { p.set(q.positions, 3 * v); n.set(q.normals, 3 * v); u.set(q.uvs, 2 * v); for (const k of q.indices) ix[o++] = k + v; v += q.positions.length / 3; }
    return { mesh: pinned({ ...parts[0], name: `LAND_FAR_${key}_${i}`, positions: p, normals: n, uvs: u, indices: ix }, boxes.get(place)), from: parts }; });
}

function painter(land, tiles, S, sheet, n) {
  const own = new Int32Array(n * n).fill(-1), beside = new Int32Array(n * n).fill(-1), gap = new Float32Array(n * n).fill(EDGE), tris = [];   // which triangle each dot shows; and of the steep ones, which it lies beside: one thinner than a dot has no dot's middle in it, and its dots would be filled from another cliff's
  for (const t of tiles) for (const g of [...cut(land, t, 1, S, (s, wall) => (!wall && s === sheet ? 'floor' : null)).values(), ...cut(land, t, halves(land.TILE_N), S, (s, wall) => (wall && s === sheet ? 'walls' : null), false).values()]) for (let i = 0; i < g.i.length; i += 3) {
    const q = [g.i[i], g.i[i + 1], g.i[i + 2]], T = tris.length, U = q.map((v) => g.uv[2 * v] * n - 0.5), W = q.map((v) => g.uv[2 * v + 1] * n - 0.5), d = (U[1] - U[0]) * (W[2] - W[0]) - (U[2] - U[0]) * (W[1] - W[0]);
    if (Math.abs(d) < 1e-9) continue;
    tris.push({ g, q, U, W, d });
    for (let y = Math.max(0, Math.ceil(Math.min(...W))); y <= Math.min(n - 1, Math.max(...W)); y++) for (let x = Math.max(0, Math.ceil(Math.min(...U))); x <= Math.min(n - 1, Math.max(...U)); x++) if (weights(tris[T], x, y).every((w) => w >= -1e-6)) own[y * n + x] = T;
    if (Math.max(...W) < n / 2 - 0.25) for (let y = Math.max(0, Math.ceil(Math.min(...W) - EDGE)); y <= Math.min(n / 2 - 1, Math.max(...W) + EDGE); y++) for (let x = Math.max(0, Math.ceil(Math.min(...U) - EDGE)); x <= Math.min(n - 1, Math.max(...U) + EDGE); x++) { const k = y * n + x; if (own[k] >= 0) continue; const { off } = nearest(tris[T], x, y); if (off < gap[k]) { gap[k] = off; beside[k] = T; } }
  }
  return (u, v) => { const x = inside(u * n, n), y = inside(v * n, n), mine = own[y * n + x], T = mine < 0 ? beside[y * n + x] : mine; if (T < 0) return null;
    const { g, q } = tris[T], w = mine < 0 ? nearest(tris[T], x, y).w : weights(tris[T], x, y), of = (a, size, k) => w[0] * a[size * q[0] + k] + w[1] * a[size * q[1] + k] + w[2] * a[size * q[2] + k];
    return { x: of(g.p, 3, 0), y: of(g.p, 3, 1), z: of(g.p, 3, 2), n: drawn([0, 1, 2].map((k) => of(g.n, 3, k)), g, q), cover: [of(g.c, 2, 0), of(g.c, 2, 1)] }; };
}
const EDGE = 1.5;   // dots
// the place on a triangle's rim that is nearest a dot outside it: its shares of the three corners, and how many dots off
function nearest({ U, W }, x, y) { let off = Infinity, w = null; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, a = U[j] - U[i], b = W[j] - W[i], s = Math.min(1, Math.max(0, ((x - U[i]) * a + (y - W[i]) * b) / (a * a + b * b || 1))), o = Math.hypot(U[i] + s * a - x, W[i] + s * b - y); if (o < off) { off = o; w = [0, 0, 0]; w[i] = 1 - s; w[j] = s; } } return { off, w }; }
function weights({ U, W, d }, x, y) { const b = ((x - U[0]) * (W[2] - W[0]) - (U[2] - U[0]) * (y - W[0])) / d, c = ((U[1] - U[0]) * (y - W[0]) - (x - U[0]) * (W[1] - W[0])) / d; return [1 - b - c, b, c]; }

// the hub's rule (outside/landskin.js drawnNormal): a face much steeper than its corners say is believed over them, or sand would hang down a cliff from its edge
function drawn(N, g, q) {
  const l = Math.hypot(...N) || 1, n = N.map((v) => v / l), p = q.map((v) => [g.p[3 * v], g.p[3 * v + 1], g.p[3 * v + 2]]), e = p[1].map((v, k) => v - p[0][k]), f = p[2].map((v, k) => v - p[0][k]);
  const c = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], cl = Math.hypot(...c) || 1, T = c.map((v) => v / cl); if (T[1] < 0) for (let k = 0; k < 3; k++) T[k] = -T[k];
  const s = Math.min(1, Math.max(0, (n[1] - T[1] - 0.20) / 0.25)), k = s * s * (3 - 2 * s); if (!k) return n;
  const sx = n[0] * 6 + T[0], sz = n[2] * 6 + T[2], sl = Math.max(Math.hypot(sx, sz), 1e-4), h = Math.sqrt(Math.max(0, 1 - T[1] * T[1])), r = [n[0] + (sx / sl * h - n[0]) * k, n[1] + (T[1] - n[1]) * k, n[2] + (sz / sl * h - n[2]) * k], rl = Math.hypot(...r);
  return r.map((v) => v / rl);
}

module.exports = { SUNK, groundOf, boundOf, pinned, cut, SPAN, WALL_NY, REACH, sheetsOf, stepsOf, tileMeshes, thinned, underRoads, underYards, lowered, joinFar, sealed, painter, drawn };
