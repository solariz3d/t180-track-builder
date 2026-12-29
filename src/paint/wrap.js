// wrap.js: LAYS A FLAT SHEET ON A CAR AS VINYL IS LAID: the body's own triangles are unrolled from the point it is put on, not looked at from the side.
//
//   surface(car) -> S                     the car's shown triangles, joined where their corners meet. Made once a car (0.1 s and more), then asked many times
//   S.hit(eye, dir) -> { t, at, n, far } | null      the first triangle a look meets; n: the body's direction there, smooth over its edges
//   S.on(at, n) -> the same               the triangle a point of the body is on
//   S.lay(on, { up, w, h, turn, edge }) -> L         the patch round it, unrolled: for each corner of its triangles a place on the sheet, in metres, x right and y up from `on`.
//                                         w, h, turn: the sheet it is for, so no more is unrolled than it covers. edge 'over': on round every edge and across a gap between two panels;
//                                         'stop': it ends where the panel does (another piece of the car, or an edge sharper than SHARP)
//   S.seen(on, { up, w, h, turn, eye }) -> L         the old way: as thrown on the car from an eye straight before it
//   S.cut(L, pieces, lift) -> { positions, normals, places, indices }   flat convex pieces ([x, y, x, y, ...] in the sheet's metres) cut out of it; places: x, y on the sheet
//   S.spot(L, x, y) -> [x, y, z] | null   where on the car a place of the sheet is
//   S.room(at, most)                      how near anything of the car is to a point, up to `most` · looking(S.sight) -> { hit, on, room }: these alone, on another thread
//   S.pulled(L, inside) -> { off, worst } how far the sheet is stretched or squeezed there, mean and worst (0.04: four in a hundred)
//
// UNROLLED IN TWO STEPS: triangle after triangle over their shared edges, nearest first, which is exact where a body bends one way only; then evened out so that each triangle keeps
// its shape as well as the body lets it (as-rigid-as-possible, Liu and others 2008: turn each triangle to fit, then move all corners at once, and again).
// Flat arrays throughout: it is asked for every frame of a hand that holds a graphic over the car.
'use strict';
const { PaintError } = require('./errors.js');
const { treeOf, along, within } = require('./tree.js');

const WELD = 2000, GAP = 0.014, ACROSS = 0.6, TOUCH = 0.0015, SHARP = Math.cos(38 * Math.PI / 180), BACK = -0.2;   // corners nearer than half a mm are one; panels this near (m) and this alike in direction are one to a sheet, and those that touch wherever the body turns away there
const TORN = [3, 1, 0.5], ROUNDS = 14, INNER = 12, STILL = 5e-5;   // evening out: rounds, steps of the solver in each, and when a round moved nothing (m; more on a large sheet, a ten-thousandth of it)
const shown = (m) => m.visible !== false;

/** What asks only where the car is: hit, on, room, box. From flat arrays (S.sight), which a worker can hand to the page: the page then asks without making the whole of S. */
function looking({ X, N, F, tree }) {
  function hit(eye, dir) {
    const l = Math.hypot(dir[0], dir[1], dir[2]) || 1, dx = dir[0] / l, dy = dir[1] / l, dz = dir[2] / l; let best = -1, far = Infinity, bs = 0, br = 0;
    along(tree, eye, [dx, dy, dz], (t) => {
      const into = F[3 * t] * dx + F[3 * t + 1] * dy + F[3 * t + 2] * dz; if (into > -1e-6) return far;   // a side that is turned away is not drawn
      const o = 9 * t, ox = eye[0] - X[o], oy = eye[1] - X[o + 1], oz = eye[2] - X[o + 2], s = -(F[3 * t] * ox + F[3 * t + 1] * oy + F[3 * t + 2] * oz) / into; if (!(s > 1e-4) || s >= far) return far;
      const w = weigh(t, eye[0] + dx * s, eye[1] + dy * s, eye[2] + dz * s); if (w[0] < -1e-5 || w[1] < -1e-5 || w[2] < -1e-5) return far;
      far = s; best = t; bs = w[1]; br = w[2]; return far;
    });
    return best < 0 ? null : spotOn(best, [eye[0] + dx * far, eye[1] + dy * far, eye[2] + dz * far], [1 - bs - br, bs, br], far);
  }
  const W3 = [0, 0, 0];
  /** How much of each corner a point of a triangle's plane is. */
  function weigh(t, x, y, z) {
    const o = 9 * t, ex = X[o + 3] - X[o], ey = X[o + 4] - X[o + 1], ez = X[o + 5] - X[o + 2], gx = X[o + 6] - X[o], gy = X[o + 7] - X[o + 1], gz = X[o + 8] - X[o + 2], px = x - X[o], py = y - X[o + 1], pz = z - X[o + 2];
    const ee = ex * ex + ey * ey + ez * ez, eg = ex * gx + ey * gy + ez * gz, gg = gx * gx + gy * gy + gz * gz, pe = px * ex + py * ey + pz * ez, pg = px * gx + py * gy + pz * gz, d = ee * gg - eg * eg;
    W3[1] = (gg * pe - eg * pg) / d; W3[2] = (ee * pg - eg * pe) / d; W3[0] = 1 - W3[1] - W3[2]; return W3;
  }
  function spotOn(t, p, w, far = 0) { const n = [0, 0, 0], o = 9 * t; for (let k = 0; k < 3; k++) for (let s = 0; s < 3; s++) n[s] += N[o + 3 * k + s] * w[k]; let l = Math.hypot(...n); if (!(l > 0.1) || n[0] * F[3 * t] + n[1] * F[3 * t + 1] + n[2] * F[3 * t + 2] < 0.2 * l) { n[0] = F[3 * t]; n[1] = F[3 * t + 1]; n[2] = F[3 * t + 2]; l = 1; } return { t, at: p, n: n.map((v) => v / l), w: [w[0], w[1], w[2]], far }; }
  function on(p, n) {
    const h = hit([p[0] + n[0] * 0.02, p[1] + n[1] * 0.02, p[2] + n[2] * 0.02], [-n[0], -n[1], -n[2]]); if (h && Math.abs(h.far - 0.02) < 0.004) return h;
    let best = null, d = Infinity;   // the nearest there is, facing that way
    for (const r of [0.03, 0.15, 0.6]) { box(p[0] - r, p[1] - r, p[2] - r, p[0] + r, p[1] + r, p[2] + r, (t) => { if (F[3 * t] * n[0] + F[3 * t + 1] * n[1] + F[3 * t + 2] * n[2] < 0.2) return; const q = nearestOn(t, p), e = Math.hypot(q.p[0] - p[0], q.p[1] - p[1], q.p[2] - p[2]); if (e < d) { d = e; best = { t, ...q }; } }); if (best) return spotOn(best.t, best.p, best.w); }
    throw new PaintError('NO_HIT', 'there is no car at that spot');
  }
  const box = (x0, y0, z0, x1, y1, z1, each) => within(tree, [1, 0, 0, -x0, -1, 0, 0, x1, 0, 1, 0, -y0, 0, -1, 0, y1, 0, 0, 1, -z0, 0, 0, -1, z1], each);
  function nearestOn(t, p) {
    const w = weigh(t, p[0], p[1], p[2]).slice(), o = 9 * t, put = (w) => ({ w, p: [0, 1, 2].map((s) => w[0] * X[o + s] + w[1] * X[o + 3 + s] + w[2] * X[o + 6 + s]) }); if (w[0] >= 0 && w[1] >= 0 && w[2] >= 0) return put(w);
    let best = null, d = Infinity; for (let k = 0; k < 3; k++) { const a = o + 3 * k, b = o + 3 * ((k + 1) % 3); let l = 0, m = 0; for (let s = 0; s < 3; s++) { const e = X[b + s] - X[a + s]; l += e * e; m += e * (p[s] - X[a + s]); } const u = Math.max(0, Math.min(1, m / l)), v = [0, 0, 0]; v[k] = 1 - u; v[(k + 1) % 3] = u; const q = put(v), e = Math.hypot(q.p[0] - p[0], q.p[1] - p[1], q.p[2] - p[2]); if (e < d) { d = e; best = q; } } return best;
  }
  /** How near anything of the car is to a point, up to `most`. */
  function room(p, most) { let d = most; box(p[0] - most, p[1] - most, p[2] - most, p[0] + most, p[1] + most, p[2] + most, (t) => { const q = nearestOn(t, p).p; d = Math.min(d, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])); }); return d; }
  return { hit, on, room, box, nearestOn };
}

function surface(car, takes = shown) {
  // ---- the triangles, flat ----
  let most = 0; for (const m of car.meshes) if (takes(m)) most += m.indices.length / 3;
  const X = new Float32Array(9 * most), N = new Float32Array(9 * most), F = new Float32Array(3 * most), V = new Int32Array(3 * most), PIECE = new Int32Array(most), A = new Float32Array(most), D2 = new Float32Array(3 * most), names = [];
  const at = new Map(); let T = 0, nv = 0;
  const id = (x, y, z) => { const a = Math.round(x * WELD), b = Math.round(y * WELD), c = Math.round(z * WELD), k = (a + 32768 * 2) + (b + 32768 * 2) * 131072 + (c + 32768 * 2) * 17179869184; let i = at.get(k); if (i === undefined) at.set(k, (i = nv++)); return i; };
  car.meshes.forEach((m) => {
    if (!takes(m)) return; const p = m.positions, n = m.normals, piece = names.push(m.name) - 1;
    for (let k = 0; k + 2 < m.indices.length; k += 3) {
      const a = 3 * m.indices[k], b = 3 * m.indices[k + 1], c = 3 * m.indices[k + 2], o = 9 * T;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2];
      const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx, l = Math.hypot(fx, fy, fz), e = Math.hypot(ux, uy, uz); if (!(l > 1e-10) || !(e > 1e-7)) continue;
      const i = id(p[a], p[a + 1], p[a + 2]), j = id(p[b], p[b + 1], p[b + 2]), q = id(p[c], p[c + 1], p[c + 2]); if (i === j || j === q || i === q) continue;
      for (let s = 0; s < 3; s++) { X[o + s] = p[a + s]; X[o + 3 + s] = p[b + s]; X[o + 6 + s] = p[c + s]; N[o + s] = n[a + s]; N[o + 3 + s] = n[b + s]; N[o + 6 + s] = n[c + s]; }
      F[3 * T] = fx / l; F[3 * T + 1] = fy / l; F[3 * T + 2] = fz / l; V[3 * T] = i; V[3 * T + 1] = j; V[3 * T + 2] = q; PIECE[T] = piece; A[T] = l / 2;
      D2[3 * T] = e; D2[3 * T + 1] = (ux * wx + uy * wy + uz * wz) / e; D2[3 * T + 2] = l / e; T++;   // its corners laid flat: (0, 0), (D2, 0), (D2', D2'')
    }
  });
  if (!T) throw new PaintError('NO_CAR', 'a car with nothing to lay a sheet on');
  // ---- who shares an edge: each corner pair once, its triangles in a row ----
  const edges = new Map(), E = new Int32Array(3 * T); let ne = 0;
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) { const a = V[3 * t + k], b = V[3 * t + (k + 1) % 3], key = a < b ? a * 4194304 + b : b * 4194304 + a; let e = edges.get(key); if (e === undefined) edges.set(key, (e = ne++)); E[3 * t + k] = e; }
  edges.clear(); at.clear(); const EA = new Int32Array(ne + 1), EL = new Int32Array(3 * T);
  for (let i = 0; i < 3 * T; i++) EA[E[i] + 1]++; for (let e = 0; e < ne; e++) EA[e + 1] += EA[e]; { const w = EA.slice(); for (let i = 0; i < 3 * T; i++) EL[w[E[i]]++] = i; }   // EL: 3 t + k
  // the way a corner is lifted off the body: the mean direction of all that meet there, or hair-thin gaps show between panels
  const UP = new Float32Array(3 * nv); for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) { const v = 3 * V[3 * t + k], o = 9 * t + 3 * k; for (let s = 0; s < 3; s++) UP[v + s] += N[o + s] * A[t]; }
  for (let v = 0; v < nv; v++) { const l = Math.hypot(UP[3 * v], UP[3 * v + 1], UP[3 * v + 2]) || 1; for (let s = 0; s < 3; s++) UP[3 * v + s] /= l; }
  const idx = new Uint32Array(3 * T); for (let i = 0; i < idx.length; i++) idx[i] = i; const tree = treeOf(X.subarray(0, 9 * T), idx);

  const sight = { X: X.slice(0, 9 * T), N: N.slice(0, 9 * T), F: F.slice(0, 3 * T), tree }, { hit, on, room, box, nearestOn } = looking(sight);
  // ---- unrolled ----
  const slot = new Int32Array(T).fill(-1), local = new Int32Array(nv).fill(-1);   // a triangle's and a corner's place in the patch being made
  const axes = (n, up) => { let u = [0, 1, 2].map((k) => up[k] - n[k] * (up[0] * n[0] + up[1] * n[1] + up[2] * n[2])), l = Math.hypot(...u); if (l < 0.05) { u = [0, 1, 2].map((k) => (k === 2 ? 1 : 0) - n[k] * n[2]); l = Math.hypot(...u); if (l < 0.05) { u = [1 - n[0] * n[0], -n[0] * n[1], -n[0] * n[2]]; l = Math.hypot(...u); } } u = u.map((v) => v / l); return { u, r: [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]] }; };
  const facing = (j, i) => F[3 * j] * F[3 * i] + F[3 * j + 1] * F[3 * i + 1] + F[3 * j + 2] * F[3 * i + 2];
  function lay(h, { up = [0, 1, 0], w = 0.5, h: tall = 0.5, turn = 0, edge = 'over' } = {}) {
    const ct = Math.cos(turn), st = Math.sin(turn), HW = w * 0.52 + 0.02 + tall * 0.03, HH = tall * 0.53 + 0.02 + w * 0.03, f = [F[3 * h.t], F[3 * h.t + 1], F[3 * h.t + 2]], first = axes(f, up);
    const tris = [], Q = [];   // Q: six numbers a triangle, its corners on the sheet
    const stop = edge === 'stop', R = Math.hypot(HW, HH) * 1.6, SIDE = 72, cell = 2 * R / SIDE, cells = new Map(), cellOf = (v) => Math.max(0, Math.min(SIDE - 1, Math.floor((v + R) / cell)));
    const span = (q, each) => { const x0 = cellOf(Math.min(q[0], q[2], q[4])), x1 = cellOf(Math.max(q[0], q[2], q[4])), y0 = cellOf(Math.min(q[1], q[3], q[5])), y1 = cellOf(Math.max(q[1], q[3], q[5])); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (each(y * SIDE + x)) return true; return false; };
    const met = [], thick = []; let round = 0;   // thick: how far across each is, as a circle in it
    const across2 = (q) => { const e = Math.hypot(q[2] - q[0], q[3] - q[1]), g = Math.hypot(q[4] - q[2], q[5] - q[3]), k = Math.hypot(q[0] - q[4], q[1] - q[5]); return Math.abs((q[2] - q[0]) * (q[5] - q[1]) - (q[3] - q[1]) * (q[4] - q[0])) / (e + g + k); };
    /** Would it lie on what lies there already? Two lie on one another if no edge of either has them apart, but for a sliver: before it is evened out nothing fits to a hair. */
    const parted = (p, o, q, n, least) => { for (let k = 0; k < 3; k++) { const ax = p[o + 2 * k], ay = p[o + 2 * k + 1], m = (k + 1) % 3, ex = p[o + 2 * m] - ax, ey = p[o + 2 * m + 1] - ay, far = least * Math.sqrt(ex * ex + ey * ey); if (ex * (q[n + 1] - ay) - ey * (q[n] - ax) <= far && ex * (q[n + 3] - ay) - ey * (q[n + 2] - ax) <= far && ex * (q[n + 5] - ay) - ey * (q[n + 4] - ax) <= far) return true; } return false; };
    const double = (q) => { const r = across2(q); round++; return span(q, (c) => { const l = cells.get(c); if (l) for (const i of l) { if (met[i] === round) continue; met[i] = round; const least = 0.0003 + 0.5 * Math.min(r, thick[i]); if (!parted(q, 0, Q, 6 * i, least) && !parted(Q, 6 * i, q, 0, least)) return true; } return false; }); };
    /** Would it draw a corner that has its place already to another one far off? So it is where the body closes on itself, round a nose or a pipe: the sheet has an end there, and is not pulled across. */
    const placed = new Map(), astray = (t, q) => { for (let k = 0; k < 3; k++) { const p = placed.get(V[3 * t + k]); if (p !== undefined && Math.hypot(Q[p] - q[2 * k], Q[p + 1] - q[2 * k + 1]) > 0.008 + 0.12 * Math.hypot(q[2 * k], q[2 * k + 1])) return true; } return false; };
    // what waits, nearest first
    const heap = [], less = (a, b) => a[0] < b[0], push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
    const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let m = i; const l = 2 * i + 1; if (l < heap.length && less(heap[l], heap[m])) m = l; if (l + 1 < heap.length && less(heap[l + 1], heap[m])) m = l + 1; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
    /** Does an edge of the patch come into the sheet, and how far from the middle? */
    const reach = (ax, ay, bx, by) => { const x0 = ax * ct + ay * st, y0 = ay * ct - ax * st, x1 = bx * ct + by * st, y1 = by * ct - bx * st; if (Math.min(x0, x1) > HW || Math.max(x0, x1) < -HW || Math.min(y0, y1) > HH || Math.max(y0, y1) < -HH) return -1;
      const ex = bx - ax, ey = by - ay, l = ex * ex + ey * ey || 1e-12, s = Math.max(0, Math.min(1, -(ax * ex + ay * ey) / l)); return Math.hypot(ax + s * ex, ay + s * ey); };
    const open = [];   // the patch's edges with nothing beyond them: 6 numbers and the triangle
    const add = (t, q) => { const i = tris.length; slot[t] = i; tris.push(t); for (let k = 0; k < 3; k++) { const v = V[3 * t + k]; if (!placed.has(v)) placed.set(v, 6 * i + 2 * k); } for (let k = 0; k < 6; k++) Q.push(q[k]); thick[i] = across2(q); span(q, (c) => { const l = cells.get(c); if (l) l.push(i); else cells.set(c, [i]); return false; });
      for (let k = 0; k < 3; k++) { const m = (k + 1) % 3, d = reach(q[2 * k], q[2 * k + 1], q[2 * m], q[2 * m + 1]); if (d < 0) continue; const e = E[3 * t + k]; let any = false;
        for (let z = EA[e]; z < EA[e + 1]; z++) { const j = (EL[z] / 3) | 0; if (j === t) continue; const dot = facing(j, t); if (dot < BACK) continue; any = true; if (slot[j] >= 0 || (stop && (PIECE[j] !== PIECE[t] || dot < SHARP))) continue; push([d, j, EL[z] - 3 * j, q[2 * k], q[2 * k + 1], q[2 * m], q[2 * m + 1]]); }
        if (!any) open.push([d, t, k, i]); } };
    // the first one, in its own plane
    { const q = new Array(6), o = 9 * h.t; for (let k = 0; k < 3; k++) { let x = 0, y = 0; for (let s = 0; s < 3; s++) { const d = X[o + 3 * k + s] - h.at[s]; x += d * first.r[s]; y += d * first.u[s]; } q[2 * k] = x; q[2 * k + 1] = y; } add(h.t, q); }
    const drain = () => { while (heap.length) { const [, j, k, ax, ay, bx, by] = pop(); if (slot[j] >= 0) continue; const q = beside(j, k, ax, ay, bx, by); if (!q || astray(j, q) || double(q)) continue; add(j, q); } };
    drain();
    if (!stop) for (let turns = 0; turns < 3 && open.length; turns++) { const todo = open.splice(0).sort((a, b) => a[0] - b[0]); let some = false; for (const [, t, k, i] of todo) some = across(t, k, i) || some; if (!some) break; }
    /** Over a gap to the next panel: nothing shares this edge, but a panel begins a few mm on. The sheet goes on there as it lay here. */
    function across(t, k, i) {
      const o = 9 * t, a = o + 3 * k, b = o + 3 * ((k + 1) % 3), p = [0, 1, 2].map((s) => (X[a + s] + X[b + s]) / 2), l = Math.hypot(X[b] - X[a], X[b + 1] - X[a + 1], X[b + 2] - X[a + 2]), tries = Math.min(12, Math.max(1, Math.ceil(l / 0.05))); let some = false;
      // out of this triangle, square to the edge
      const e = [0, 1, 2].map((s) => (X[b + s] - X[a + s]) / l), f = [F[3 * t], F[3 * t + 1], F[3 * t + 2]], out = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      for (let z = 0; z < tries; z++) {
        const u = (z + 0.5) / tries; for (let s = 0; s < 3; s++) p[s] = X[a + s] + (X[b + s] - X[a + s]) * u; let best = -1, d = GAP;
        box(p[0] - GAP, p[1] - GAP, p[2] - GAP, p[0] + GAP, p[1] + GAP, p[2] + GAP, (j) => { if (slot[j] >= 0) return; const like = facing(j, t); if (like < BACK) return; let ahead = 0, below = 0; for (let s = 0; s < 3; s++) { const m = (X[9 * j + s] + X[9 * j + 3 + s] + X[9 * j + 6 + s]) / 3 - p[s]; ahead += m * out[s]; below -= m * f[s]; } if (like >= ACROSS ? ahead < 0 : below < 0 || ahead < -below) return; const q = nearestOn(j, p).p, r = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (r < d && (like >= ACROSS || r < TOUCH)) { d = r; best = j; } });
        if (best < 0 || slot[best] >= 0) continue;
        // its corners in this triangle's plane, as far from the edge as the body goes: folded down about the edge
        const q = new Array(6), g = [F[3 * best], F[3 * best + 1], F[3 * best + 2]], side = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], sl = Math.hypot(...side); if (sl < 0.3) continue;
        const A0 = 6 * i + 2 * k, B0 = 6 * i + 2 * ((k + 1) % 3), ex = (Q[B0] - Q[A0]) / l, ey = (Q[B0 + 1] - Q[A0 + 1]) / l, w3 = [0, 0, 0], ox = ey, oy = -ex;
        for (let c = 0; c < 3; c++) { let x = 0, y = 0; for (let s = 0; s < 3; s++) { w3[s] = X[9 * best + 3 * c + s] - X[a + s]; x += w3[s] * e[s]; y += w3[s] * side[s] / sl; } q[2 * c] = Q[A0] + ex * x + ox * y; q[2 * c + 1] = Q[A0 + 1] + ey * x + oy * y; }
        if (!((q[2] - q[0]) * (q[5] - q[1]) - (q[3] - q[1]) * (q[4] - q[0]) > 1e-12) || astray(best, q) || double(q)) continue; add(best, q); some = true; drain();
      }
      return some;
    }
    const L = flattened(tris, Q, Math.max(STILL, 1e-4 * Math.max(w, tall))); aligned(L, h, up, Math.min(w, tall)); return L;
  }
  /** Triangle j beside the edge (bx, by) .. (ax, ay): its own edge k runs the other way. */
  function beside(j, k, ax, ay, bx, by) {
    const lx = [0, D2[3 * j], D2[3 * j + 1]], ly = [0, 0, D2[3 * j + 2]], m = (k + 1) % 3, ux = lx[m] - lx[k], uy = ly[m] - ly[k], vx = ax - bx, vy = ay - by, d = Math.hypot(ux, uy) * Math.hypot(vx, vy); if (!(d > 1e-14)) return null;
    const c = (ux * vx + uy * vy) / d, s = (ux * vy - uy * vx) / d, q = new Array(6); for (let i = 0; i < 3; i++) { const x = lx[i] - lx[k], y = ly[i] - ly[k]; q[2 * i] = bx + c * x - s * y; q[2 * i + 1] = by + s * x + c * y; } return q;
  }
  /** One place for each corner, and those evened out. L: { n, tris, C: the corners' numbers here, three a triangle, x, y: their places } */
  function flattened(tris, Q, still) {
    const n = tris.length, C = new Int32Array(3 * n), own = [];
    for (let i = 0; i < n; i++) { slot[tris[i]] = -1; for (let k = 0; k < 3; k++) { const v = V[3 * tris[i] + k]; if (local[v] < 0) { local[v] = own.length; own.push(v); } C[3 * i + k] = local[v]; } }
    const m = own.length, x = new Float64Array(m), y = new Float64Array(m), sum = new Float64Array(m);
    for (let i = 0; i < n; i++) { const o = 6 * i, d = 0.02 + Math.hypot((Q[o] + Q[o + 2] + Q[o + 4]) / 3, (Q[o + 1] + Q[o + 3] + Q[o + 5]) / 3), w = 1 / (d * d); for (let k = 0; k < 3; k++) { const c = C[3 * i + k]; x[c] += Q[o + 2 * k] * w; y[c] += Q[o + 2 * k + 1] * w; sum[c] += w; } }
    for (let c = 0; c < m; c++) { x[c] /= sum[c]; y[c] /= sum[c]; }
    const L = { n, tris: Int32Array.from(tris), C, own: Int32Array.from(own), x, y }; if (n > 1) { even(L, still); for (const most of TORN) if (torn(L, most)) even(L, still); filled(L); }
    for (const v of own) local[v] = -1; return L;
  }
  /** A sheet that would have to stretch by more than half, or fold over, ends there: those triangles are taken out of the patch, and the rest evened out without them. The first stays, and the worst go first: the rest may lie well without them. */
  function torn(L, most) {
    let k = 0; const first = L.tris[0]; for (let i = 0; i < L.n; i++) { const t = L.tris[i], z = D2[3 * t] < 0.0005 || D2[3 * t + 2] < 0.0005 ? 0 : stretch(L, i); if (t === first || (z >= 0 && z < most)) { L.tris[k] = t; for (let s = 0; s < 3; s++) L.C[3 * k + s] = L.C[3 * i + s]; k++; } }
    if (k === L.n) return false; L.n = k; L.tris = L.tris.slice(0, k); L.C = L.C.slice(0, 3 * k); return true;
  }
  /** What was left out while nothing fitted to a hair yet, and has all its corners in the patch: it lies there now, unless it would be torn. */
  function filled(L) {
    const more = [], C = [], had = L.tris; for (let i = 0; i < L.n; i++) slot[had[i]] = 1;
    for (let i = 0; i < L.n; i++) for (let k = 0; k < 3; k++) { const e = E[3 * had[i] + k]; for (let z = EA[e]; z < EA[e + 1]; z++) { const j = (EL[z] / 3) | 0; if (slot[j] >= 0 || facing(j, had[i]) < BACK) continue; const a = local[V[3 * j]], b = local[V[3 * j + 1]], c = local[V[3 * j + 2]]; if (a < 0 || b < 0 || c < 0) continue;
      const s = stretch({ tris: [j], C: [a, b, c], x: L.x, y: L.y }, 0); if (s < 0 || (s > TORN[2] && D2[3 * j] > 0.0005 && D2[3 * j + 2] > 0.0005)) continue; slot[j] = 1; more.push(j); C.push(a, b, c); } }
    for (let i = 0; i < L.n; i++) slot[had[i]] = -1; for (const j of more) slot[j] = -1; if (more.length) { L.n += more.length; L.tris = Int32Array.from([...L.tris, ...more]); L.C = Int32Array.from([...L.C, ...C]); }
  }
  /** How far a triangle of the patch is pulled or squeezed (0.04: four in a hundred); below nought: it lies on its back. */
  function stretch(L, i) {
    const t = L.tris[i], a = L.C[3 * i], b = L.C[3 * i + 1], c = L.C[3 * i + 2], e = D2[3 * t], g = D2[3 * t + 1], k = D2[3 * t + 2], j0 = (L.x[b] - L.x[a]) / e, j2 = (L.y[b] - L.y[a]) / e, j1 = (L.x[c] - L.x[a] - j0 * g) / k, j3 = (L.y[c] - L.y[a] - j2 * g) / k, d = j0 * j3 - j1 * j2; if (!(d > 0)) return -1;
    const s = j0 * j0 + j1 * j1 + j2 * j2 + j3 * j3, hi = Math.sqrt((s + Math.sqrt(Math.max(0, s * s - 4 * d * d))) / 2); return Math.max(hi, hi / d) - 1;
  }
  function even({ n, tris, C, x, y }, still) {
    const m = x.length, W = new Float64Array(3 * n), ex = new Float64Array(3 * n), ey = new Float64Array(3 * n), diag = new Float64Array(m);
    for (let i = 0; i < n; i++) { const t = 3 * tris[i], px = [0, D2[t], D2[t + 1]], py = [0, 0, D2[t + 2]]; for (let k = 0; k < 3; k++) { const a = k, b = (k + 1) % 3, c = (k + 2) % 3, ux = px[a] - px[c], uy = py[a] - py[c], vx = px[b] - px[c], vy = py[b] - py[c], w = Math.max(0.02, Math.min(20, (ux * vx + uy * vy) / Math.abs(ux * vy - uy * vx))); W[3 * i + k] = w; ex[3 * i + k] = px[b] - px[a]; ey[3 * i + k] = py[b] - py[a]; diag[C[3 * i + a]] += w; diag[C[3 * i + b]] += w; } }
    const bx = new Float64Array(m), by = new Float64Array(m), step = (p, q) => { q.fill(0); for (let i = 0; i < 3 * n; i++) { const a = C[i], b = C[i % 3 === 2 ? i - 2 : i + 1], d = W[i] * (p[a] - p[b]); q[a] += d; q[b] -= d; } };
    const r = new Float64Array(m), p = new Float64Array(m), q = new Float64Array(m);
    const solve = (v, b) => { step(v, q); let rz = 0, moved = 0; for (let i = 0; i < m; i++) { r[i] = b[i] - q[i]; p[i] = r[i] / diag[i]; rz += r[i] * p[i]; } for (let z = 0; z < INNER && rz > 1e-20; z++) { step(p, q); let pq = 0; for (let i = 0; i < m; i++) pq += p[i] * q[i]; if (!(pq > 0)) break; const a = rz / pq; let next = 0; for (let i = 0; i < m; i++) { const d = a * p[i]; v[i] += d; if (d > moved) moved = d; else if (-d > moved) moved = -d; r[i] -= a * q[i]; next += r[i] * r[i] / diag[i]; } const g = next / rz; rz = next; for (let i = 0; i < m; i++) p[i] = r[i] / diag[i] + g * p[i]; } return moved; };
    for (let z = 0; z < ROUNDS; z++) {
      bx.fill(0); by.fill(0);
      for (let i = 0; i < 3 * n; i += 3) { let c = 0, s = 0; for (let k = 0; k < 3; k++) { const a = C[i + k], b = C[i + (k + 1) % 3], dx = x[b] - x[a], dy = y[b] - y[a]; c += W[i + k] * (ex[i + k] * dx + ey[i + k] * dy); s += W[i + k] * (ex[i + k] * dy - ey[i + k] * dx); } const l = Math.sqrt(c * c + s * s) || 1; c /= l; s /= l;
        for (let k = 0; k < 3; k++) { const a = C[i + k], b = C[i + (k + 1) % 3], w = W[i + k], gx = w * (c * ex[i + k] - s * ey[i + k]), gy = w * (s * ex[i + k] + c * ey[i + k]); bx[a] -= gx; by[a] -= gy; bx[b] += gx; by[b] += gy; } }
      if (Math.max(solve(x, bx), solve(y, by)) < still) break;
    }
  }
  /** The point it is put on in the middle, and `up` up: by the body round that point, not by the one triangle, so a sheet does not twitch as it goes over an edge. */
  function aligned(L, h, up, least) {
    const { r, u } = axes(h.n, up), k0 = L.tris.indexOf(h.t), [a, b, c] = [L.C[3 * k0], L.C[3 * k0 + 1], L.C[3 * k0 + 2]], ox = L.x[a] * h.w[0] + L.x[b] * h.w[1] + L.x[c] * h.w[2], oy = L.y[a] * h.w[0] + L.y[b] * h.w[1] + L.y[c] * h.w[2], s2 = Math.max(0.03, Math.min(0.15, least * 0.3)) ** 2; let cs = 0, sn = 0;
    for (let i = 0; i < L.n; i++) { const o = 9 * L.tris[i]; for (let k = 0; k < 4; k++) { let qx = 0, qy = 0, fx = 0, fy = 0; for (let j = 0; j < 3; j++) { const w = k === 3 ? 1 / 3 : j === k ? 2 / 3 : 1 / 6, v = L.C[3 * i + j]; qx += (L.x[v] - ox) * w; qy += (L.y[v] - oy) * w; for (let s = 0; s < 3; s++) { const d = (X[o + 3 * j + s] - h.at[s]) * w; fx += d * r[s]; fy += d * u[s]; } }
      const w = A[L.tris[i]] * Math.exp(-(qx * qx + qy * qy) / s2); cs += w * (qx * fx + qy * fy); sn += w * (qx * fy - qy * fx); } }
    let l = Math.hypot(cs, sn); if (!(l > 1e-14)) { cs = 1; sn = 0; l = 1; } cs /= l; sn /= l; for (let i = 0; i < L.x.length; i++) { const x = L.x[i] - ox, y = L.y[i] - oy; L.x[i] = cs * x - sn * y; L.y[i] = sn * x + cs * y; }
  }
  /** As thrown on it from an eye: what is seen from there, each corner where the eye has it on a pane that stands at the point. */
  function seen(h, { up = [0, 1, 0], w = 0.5, h: tall = 0.5, turn = 0, eye } = {}) {
    if (!eye) eye = [0, 1, 2].map((k) => h.at[k] + h.n[k] * 5); const d = [0, 1, 2].map((k) => h.at[k] - eye[k]), D = Math.hypot(...d), to = d.map((v) => v / D), { r, u } = axes(to.map((v) => -v), up), R = Math.hypot(w, tall) / 2 + 0.05, deep = 0.25 + R, ct = Math.cos(turn), st = Math.sin(turn), tris = [], Q = [];
    box(h.at[0] - R - deep, h.at[1] - R - deep, h.at[2] - R - deep, h.at[0] + R + deep, h.at[1] + R + deep, h.at[2] + R + deep, (t) => {
      const o = 9 * t, q = new Array(6), m = [0, 0, 0]; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let k = 0; k < 3; k++) { let x = 0, y = 0, z = 0; for (let s = 0; s < 3; s++) { const e = X[o + 3 * k + s] - eye[s]; x += e * r[s]; y += e * u[s]; z += e * to[s]; m[s] += X[o + 3 * k + s] / 3; } if (z < 0.01) return; x *= D / z; y *= D / z; q[2 * k] = x; q[2 * k + 1] = y; const a = x * ct + y * st, b = y * ct - x * st; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
      if (x0 > w / 2 || x1 < -w / 2 || y0 > tall / 2 || y1 < -tall / 2) return; const e = [m[0] - eye[0], m[1] - eye[1], m[2] - eye[2]], l = Math.hypot(...e); if ((F[3 * t] * e[0] + F[3 * t + 1] * e[1] + F[3 * t + 2] * e[2]) / l > -0.12) return;
      const free = (p) => { const g = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], z = hit(eye, g); return !z || z.t === t || z.far > Math.hypot(...g) - 0.006; };
      if (!free(m) && ![0, 1, 2].some((k) => free([0, 1, 2].map((s) => (X[o + 3 * k + s] * 3 + m[s]) / 4)))) return; tris.push(t); for (const v of q) Q.push(v);
    });
    const n = tris.length, C = new Int32Array(3 * n), x = new Float64Array(3 * n), y = new Float64Array(3 * n), own = new Int32Array(3 * n); for (let i = 0; i < 3 * n; i++) { C[i] = i; x[i] = Q[2 * i]; y[i] = Q[2 * i + 1]; own[i] = V[3 * tris[(i / 3) | 0] + i % 3]; } return { n, tris: Int32Array.from(tris), C, own, x, y };
  }

  // ---- cut out ----
  const poly = [new Float64Array(2048), new Float64Array(2048)];
  function cut(L, pieces, lift = 0.002) {
    let P = new Float32Array(24576), M = new Float32Array(24576), U = new Float32Array(16384), I = new Uint32Array(24576), n = 0, ni = 0; const grow = (a, k) => { const b = new a.constructor(k); b.set(a); return b; };
    const boxes = new Float64Array(4 * pieces.length), way = new Float64Array(pieces.length); pieces.forEach((p, z) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, s = 0; for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); y0 = Math.min(y0, p[k + 1]); y1 = Math.max(y1, p[k + 1]); s += p[k] * p[j + 1] - p[j] * p[k + 1]; } boxes.set([x0, y0, x1, y1], 4 * z); way[z] = Math.sign(s); });
    // which pieces are where: a car's triangle asks those of its own few squares, not all
    let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity; for (let z = 0; z < pieces.length; z++) { X0 = Math.min(X0, boxes[4 * z]); Y0 = Math.min(Y0, boxes[4 * z + 1]); X1 = Math.max(X1, boxes[4 * z + 2]); Y1 = Math.max(Y1, boxes[4 * z + 3]); }
    const gx = Math.min(96, Math.max(1, Math.round(Math.sqrt(4 * pieces.length * (X1 - X0) / Math.max(Y1 - Y0, 1e-6))))), gy = Math.min(96, Math.max(1, Math.round(4 * pieces.length / gx))), kx = gx / Math.max(X1 - X0, 1e-9), ky = gy / Math.max(Y1 - Y0, 1e-9), col = (x) => Math.max(0, Math.min(gx - 1, Math.floor((x - X0) * kx))), row = (y) => Math.max(0, Math.min(gy - 1, Math.floor((y - Y0) * ky))), bins = Array.from({ length: gx * gy }, () => []), asked = new Int32Array(pieces.length).fill(-1), few = [];
    for (let z = 0; z < pieces.length; z++) for (let r = row(boxes[4 * z + 1]); r <= row(boxes[4 * z + 3]); r++) for (let q = col(boxes[4 * z]); q <= col(boxes[4 * z + 2]); q++) bins[r * gx + q].push(z);
    for (let i = 0; i < L.n; i++) {
      const a = L.C[3 * i], b = L.C[3 * i + 1], c = L.C[3 * i + 2], ax = L.x[a], ay = L.y[a], bx = L.x[b], by = L.y[b], cx = L.x[c], cy = L.y[c], D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (!(D > 1e-12)) continue;
      const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy), o = 9 * L.tris[i], va = 3 * V[3 * L.tris[i]], vb = 3 * V[3 * L.tris[i] + 1], vc = 3 * V[3 * L.tris[i] + 2];
      if (x0 > X1 || x1 < X0 || y0 > Y1 || y1 < Y0) continue; few.length = 0; for (let r = row(y0); r <= row(y1); r++) for (let q = col(x0); q <= col(x1); q++) for (const z of bins[r * gx + q]) if (asked[z] !== i) { asked[z] = i; few.push(z); }
      for (const z of few) {
        if (boxes[4 * z] > x1 || boxes[4 * z + 2] < x0 || boxes[4 * z + 1] > y1 || boxes[4 * z + 3] < y0) continue; const p = pieces[z], w = way[z]; let from = poly[0], to = poly[1], m = 3; from[0] = ax; from[1] = ay; from[2] = bx; from[3] = by; from[4] = cx; from[5] = cy;
        for (let k = 0; k < p.length && m > 2; k += 2) {
          const px = p[k], py = p[k + 1], j = (k + 2) % p.length, ex = (p[j] - px) * w, ey = (p[j + 1] - py) * w; let all = true, none = true;
          for (let v = 0; v < m; v++) if (ex * (from[2 * v + 1] - py) - ey * (from[2 * v] - px) >= 0) none = false; else all = false; if (all) continue; if (none) { m = 0; break; }
          let g = 0, lx = from[2 * m - 2], ly = from[2 * m - 1], ls = ex * (ly - py) - ey * (lx - px);
          for (let v = 0; v < m; v++) { const qx = from[2 * v], qy = from[2 * v + 1], s = ex * (qy - py) - ey * (qx - px); if ((s >= 0) !== (ls >= 0)) { const h = ls / (ls - s); to[2 * g] = lx + (qx - lx) * h; to[2 * g + 1] = ly + (qy - ly) * h; g++; } if (s >= 0) { to[2 * g] = qx; to[2 * g + 1] = qy; g++; } lx = qx; ly = qy; ls = s; }
          m = g; const h = from; from = to; to = h;
        }
        if (m < 3) continue; if (3 * (n + m) > P.length) { const k = Math.max(2 * P.length / 3, n + m); P = grow(P, 3 * k); M = grow(M, 3 * k); U = grow(U, 2 * k); } if (ni + 3 * m > I.length) I = grow(I, 2 * I.length + 3 * m);
        for (let v = 1; v + 1 < m; v++) { I[ni++] = n; I[ni++] = n + v; I[ni++] = n + v + 1; }
        for (let q = 0; q < m; q++) {
          const x = from[2 * q], y = from[2 * q + 1], s = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / D, r = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / D, k = 1 - s - r; let ux = UP[va] * k + UP[vb] * s + UP[vc] * r, uy = UP[va + 1] * k + UP[vb + 1] * s + UP[vc + 1] * r, uz = UP[va + 2] * k + UP[vb + 2] * s + UP[vc + 2] * r; const l = lift / (Math.hypot(ux, uy, uz) || 1);
          const nx = N[o] * k + N[o + 3] * s + N[o + 6] * r, ny = N[o + 1] * k + N[o + 4] * s + N[o + 7] * r, nz = N[o + 2] * k + N[o + 5] * s + N[o + 8] * r, nl = Math.hypot(nx, ny, nz) || 1;
          P[3 * n] = X[o] * k + X[o + 3] * s + X[o + 6] * r + ux * l; P[3 * n + 1] = X[o + 1] * k + X[o + 4] * s + X[o + 7] * r + uy * l; P[3 * n + 2] = X[o + 2] * k + X[o + 5] * s + X[o + 8] * r + uz * l; M[3 * n] = nx / nl; M[3 * n + 1] = ny / nl; M[3 * n + 2] = nz / nl; U[2 * n] = x; U[2 * n + 1] = y; n++;
        }
      }
    }
    return { positions: P.slice(0, 3 * n), normals: M.slice(0, 3 * n), places: U.slice(0, 2 * n), indices: I.slice(0, ni) };
  }
  /** Which triangles of the patch a place of the sheet is on. */
  function under(L, x, y) { const out = []; for (let i = 0; i < L.n; i++) { const a = L.C[3 * i], b = L.C[3 * i + 1], c = L.C[3 * i + 2], D = (L.x[b] - L.x[a]) * (L.y[c] - L.y[a]) - (L.x[c] - L.x[a]) * (L.y[b] - L.y[a]); if (!(D > 1e-12)) continue; const s = ((x - L.x[a]) * (L.y[c] - L.y[a]) - (L.x[c] - L.x[a]) * (y - L.y[a])) / D, r = ((L.x[b] - L.x[a]) * (y - L.y[a]) - (x - L.x[a]) * (L.y[b] - L.y[a])) / D; if (s >= -1e-9 && r >= -1e-9 && s + r <= 1 + 1e-9) out.push([i, 1 - s - r, s, r]); } return out; }
  function spot(L, x, y) { const [q] = under(L, x, y); if (!q) return null; const o = 9 * L.tris[q[0]]; return [0, 1, 2].map((s) => X[o + s] * q[1] + X[o + 3 + s] * q[2] + X[o + 6 + s] * q[3]); }
  function pulled(L, inside = () => true) {
    let off = 0, worst = 0, sum = 0;
    for (let i = 0; i < L.n; i++) { const t = L.tris[i], a = L.C[3 * i], b = L.C[3 * i + 1], c = L.C[3 * i + 2]; if (!inside((L.x[a] + L.x[b] + L.x[c]) / 3, (L.y[a] + L.y[b] + L.y[c]) / 3) || D2[3 * t + 2] < 0.0005 || D2[3 * t] < 0.0005) continue;   // (a sliver has no shape to keep)
      const z = Math.abs(stretch(L, i)); off += z * A[t]; sum += A[t]; if (z > worst) worst = z; }
    return { off: sum ? off / sum : 0, worst };
  }
  return { triangles: T, sight, PIECE, names, hit, on, room, lay, seen, cut, under, spot, pulled };
}
module.exports = { surface, looking };
