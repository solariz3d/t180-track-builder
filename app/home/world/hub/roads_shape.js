// app/home/world/hub/roads_shape.js: THE DRIVE'S SHAPE, for any hubSizes(N). No three.js and no DOM: app/test/hub-roads.test.js reads it back in node.
//
//   roadShape(S) -> { drive, over, concrete, rail, light, fins, corners, outline }
//     drive      THE DRIVEN SURFACE, one mesh whose neighbours share their vertices from the sand to the roof: the path, the gate's mouth, the loop, the way
//                in's mouth, the S-bend, the spiral, the landing. { pos, nor, lane, idx } (y up, every triangle faces up). lane, four numbers a point, for the paint: metres to the
//                nearest edge, metres off the lane's middle, metres along it, and 1 where it is one lane and 0 where two meet
//     over       the lane from the opening's edge to where it joins the lane round the roof, lying on the roof's own surface. As drive
//     joins      the metres along the lane (lane's third number) at which that is
//     concrete   what holds it: the kerbs and walls, the spiral's soffit, its foot down to the floor, the fins under it. { pos, nor, uv, idx }; uv in metres
//     rail       the handrail on the spiral's walls and its posts; light: the lit line at the walls' foot, on the lane's side. { pos, nor, idx }
//     fins       [{ a, r, hr, ht, y1 }]: the uprights under the spiral, as sizes.js's footprint boxes have them
//     corners    the mouths' four rounded corners, exactly: [{ x, z, R, rim: [x, z], lane: [x, z] }], the circle's middle and radius, and the unit vectors from it to
//                where the corner leaves the loop's rim and where it meets the lane's edge
//     outline    the drive's two edges as lines of points [x, y, z]: `outer` (the path's two sides and the loop's rim between them) and `inner` (the rest).
//                Each is closed by the drive's end: the path's in the sand, the landing's on the opening's edge
//
// HOW IT IS LAID: the track builder's way. Rows of points across the lane at stations along the true curve, several to a row, each row joined to the next, the
// normals the surface's own. Every row sits on the exact line sizes.js gives (arcs, straights, spiral.y), so there is nothing to add up and nothing drifts;
// the test lays the same drive through src/geom's own path and mesh code and holds the two together. Where two lanes meet, the mouth's first row IS the
// loop's own rim points, so the join has no edge of its own.
import { TAU, wrap } from './sizes.js';
import { WALL } from './roof_plan.js';

const K = 13, KR = 9;                            // points across a lane; across the loop
const DS = 0.3, DS_RIM = 0.6, DS_PATH = 2.5, FIRST = 0.6;     // m between rows: on a bend or the spiral, along the loop's rim, along the path in the desert
const R_OUT = 4.2, R_IN = 4.55;                  // m: the mouths' corners: at the gate they end on the piers' line just before the piers begin; at the way in a turn of 8 m on the centre line leaves them
export const FALL = { from: 2, over: 20 };       // m: the path comes down from the hub's floor to the sand from this far outside the gate, over this length; then it lies on the sand
export const LIE = 0.02;                         // m: how far over the sand it lies. The land's heights are stored in steps of 7.5 mm, so a path at the sand's own height came out under it and was lost from sight close to
export const SLAB = 0.32;                        // m: the spiral's thickness
export const PIER_FOOT = 1.53;                   // m inside the gate's head that the piers' feet end: there the hub's kerb ends and the drive's own begins (roadside/ring/kept.js POSTS)
export const KERB_H = 0.12, FLUSH = 0.015;       // m: a kerb; the flush band along the bays' side of the loop, which cars roll over
export const WALL_H = 0.9, RAIL_UP = 0.22;       // m: the spiral's walls; the rail above them
const FOOT = 1.9;                                // m: under a soffit lower than this the spiral stands on a solid foot
const FIN = { r0: 11.72, r1: 12.38, t: 0.3, splay: 1.7, to: 15.6, every: 3.6 };   // the uprights: a blade inside the inner wall, widening under the slab

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export function roadShape(S) {
  const { spiral: P, loop, wayIn, gate, deckY, openR } = S, rc = P.rc, kerb = P.wallT;
  const at = (a, along, across) => [along * Math.cos(a) - across * Math.sin(a), along * Math.sin(a) + across * Math.cos(a)];

  // ---- the driven surface ----
  const pos = [], nor = [], lane = [], idx = [];
  const put = (x, y, z, n = [0, 1, 0], paint = [0, 0, 0, 0]) => { pos.push(x, y, z); nor.push(...n); lane.push(...paint); return pos.length / 3 - 1; };
  const tri = (a, b, c) => { const X = (i) => pos[3 * i], Z = (i) => pos[3 * i + 2];   // wound to face up
    const up = (Z(b) - Z(a)) * (X(c) - X(a)) - (X(b) - X(a)) * (Z(c) - Z(a)); if (up > 0) idx.push(a, b, c); else idx.push(a, c, b); };
  // two rows joined; each half splits its squares the other way, so a lane's two sides (and a mouth's two corners, all but tangent to the rim) are mirrors
  const join = (p, q) => { for (let k = 0; k + 1 < p.length; k++) { if (2 * k < p.length - 1) { tri(p[k], p[k + 1], q[k]); tri(p[k + 1], q[k + 1], q[k]); } else { tri(p[k + 1], p[k], q[k + 1]); tri(p[k], q[k], q[k + 1]); } } };
  const us = Array.from({ length: K }, (_, k) => -1 + 2 * k / (K - 1));

  // a mouth on the loop's rim r, out along the line at angle a (out: 1) or in along it (-1), into a lane h to each side, its corners of radius R
  const mouth = (a, r, h, R, out) => {
    const c = r + out * R, across = h + R, along = Math.sqrt(c * c - across * across), beta = Math.asin(across / c), swing = Math.PI / 2 - out * beta;
    // a corner leaves the rim along the rim's own line, so its first row is a longer step: one at DS would lie almost on the rim, all slivers
    const len = R * swing, n = 1 + Math.ceil((len - FIRST) / DS), B = r * (1 - Math.cos(beta)), rows = [];
    for (let i = 1; i <= n; i++) { const t = (FIRST + (len - FIRST) * (i - 1) / (n - 1)) / len, f = swing * (1 - t);             // f: the corner's angle still to turn; at 0 its edge runs along the lane
      const eA = along - out * R * Math.sin(f), eC = across - R * Math.cos(f);
      const mid = r + (along - r) * t;                                             // the row's middle goes straight from the rim to the lane, its ends round the corners
      rows.push(us.map((u) => { const w = (r * Math.cos(u * beta) - (r - B)) / B, sag = (r * Math.sin(u * beta) - u * r * Math.sin(beta)); return at(a, eA + w * (mid - eA), u * eC + (1 - t) * sag); })); }
    return { rim: us.map((u) => a + u * beta), rows, along, beta };
  };
  const gm = mouth(gate.a, loop.r1, gate.mouthHalf, R_OUT, 1), wm = mouth(wayIn.a, loop.r0, wayIn.half, R_IN, -1);

  const rounds = [[gm, gate.a, loop.r1, gate.mouthHalf, R_OUT, 1], [wm, wayIn.a, loop.r0, wayIn.half, R_IN, -1]].flatMap(([m, a, r, half, R, out]) => [-1, 1].map((s) => { const [x, z] = at(a, m.along, s * (half + R)), l = Math.hypot(x, z);
    return { x, z, R, rim: [-out * x / l, -out * z / l], lane: at(a, 0, -s) }; }));

  // the loop: rows at every angle a mouth has a point on, and between them no more than DS_RIM apart
  // (inside a mouth the rim has the mouth's points and no others: one more would lie on the mouth's edge with nothing to join it)
  const marks = [...gm.rim, ...wm.rim].map((a) => wrap(a - gate.a)).sort((p, q) => p - q), angles = [], inMouth = (d) => [gm, wm].some((m, i) => { const o = wrap(gate.a + d - (i ? wayIn.a : gate.a) + Math.PI) - Math.PI; return Math.abs(o) < m.beta; });
  marks.forEach((a, i) => { const b = i + 1 < marks.length ? marks[i + 1] : marks[0] + TAU, n = inMouth((a + b) / 2) ? 1 : Math.max(1, Math.ceil((b - a) * loop.r1 / DS_RIM)); for (let j = 0; j < n; j++) angles.push(a + (b - a) * j / n); });
  // the metres from a point to the nearest corner of either mouth (its lane's two edges and the rim on both sides of it)
  const corners = [[gm, gate.a, 1], [wm, wayIn.a, -1]].map(([m, a, out]) => { const e = [m.rows.map((q) => q[0]), m.rows.map((q) => q[K - 1])]; for (const [i, s] of [[0, -1], [1, 1]]) { const r = out > 0 ? loop.r1 : loop.r0;
    for (let j = 0; j <= 12; j++) { const w = a + s * (m.beta + j * 0.5 / r); e[i].push([r * Math.cos(w), r * Math.sin(w)]); }
    for (let j = 1; j <= 12; j++) e[i].push(at(a, m.along + out * j * 0.5, s * (out > 0 ? gate.mouthHalf : wayIn.half))); } return [[...e[0].slice(m.rows.length, -12).reverse(), ...e[0].slice(0, m.rows.length), ...e[0].slice(-12)], [...e[1].slice(m.rows.length, -12).reverse(), ...e[1].slice(0, m.rows.length), ...e[1].slice(-12)]]; });
  const toCorner = (i, x, z) => { let best = Infinity; for (const e of corners[i]) for (let j = 0; j + 1 < e.length; j++) { const [p, q] = [e[j], e[j + 1]], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(p[0] + t * dx - x, p[1] + t * dz - z)); } return best; };
  const mouthOf = (d) => [gm, wm].findIndex((m, i) => Math.abs(wrap(gate.a + d - (i ? wayIn.a : gate.a) + Math.PI) - Math.PI) < m.beta + 1e-9);
  const ring = angles.map((d) => { const a = gate.a + d, c = Math.cos(a), s = Math.sin(a); return Array.from({ length: KR }, (_, k) => { const r = loop.r0 + loop.width * k / (KR - 1), m = mouthOf(d), far = m === 0 ? r - loop.r0 : m === 1 ? loop.r1 - r : Math.min(r - loop.r0, loop.r1 - r);
    return put(r * c, 0, r * s, undefined, [m < 0 ? far : Math.min(far, toCorner(m, r * c, r * s)), r - loop.rc, wrap(d) * loop.rc, m < 0 ? 1 : 0]); }); });
  ring.forEach((row, i) => join(row, ring[(i + 1) % ring.length]));
  const rimIds = (list, k) => list.map((a) => { const d = wrap(a - gate.a), i = angles.findIndex((x) => Math.abs(x - d) < 1e-12 || Math.abs(x - d) > TAU - 1e-12); if (i < 0) throw new Error('roads: a mouth point is not on the rim'); return ring[i][k]; });

  // from the gate's mouth out along the path, down to the sand just outside the gate
  const pathY = (d) => (S.sand + LIE) * smooth((d - gate.r1 - FALL.from) / FALL.over), pathN = (d) => { const g = (pathY(d + 0.01) - pathY(d - 0.01)) / 0.02, l = Math.hypot(1, g); return [-g * Math.cos(gate.a) / l, 1 / l, -g * Math.sin(gate.a) / l]; };
  const gateRows = [rimIds(gm.rim, KR - 1), ...gm.rows.map((row, i) => row.map(([x, z], k) => put(x, 0, z, undefined, [toCorner(0, x, z), us[k] * gate.mouthHalf, gm.along, (i + 1) / gm.rows.length])))];
  { const len = S.flatR - gm.along, n = Math.ceil(len / DS_PATH); for (let i = 1; i <= n; i++) { const d = gm.along + len * i / n; gateRows.push(us.map((u) => put(...((q) => [q[0], pathY(d), q[1]])(at(gate.a, d, u * gate.mouthHalf)), pathN(d), [(1 - Math.abs(u)) * gate.mouthHalf, u * gate.mouthHalf, d, 1]))); } }
  for (let i = 0; i + 1 < gateRows.length; i++) join(gateRows[i], gateRows[i + 1]);

  // from the way in's mouth: the straight, the bend on to the spiral's circle, the spiral, the landing. Each row: its points, and s along the spiral
  const drive = [rimIds(wm.rim, 0), ...wm.rows.map((row, i) => row.map(([x, z], k) => put(x, 0, z, undefined, [toCorner(1, x, z), us[k] * wayIn.half, 0, (i + 1) / wm.rows.length])))], rowS = drive.map(() => null), h = wayIn.half;
  let gone = 0; const paint = (u) => [(1 - Math.abs(u)) * h, u * h, gone, 1];         // gone: metres driven from the mouth
  const add = (row, s = null) => { drive.push(row); rowS.push(s); };
  { const bend = wayIn.path[2], to = wayIn.straight[1], len = wm.along - to, n = Math.ceil(len / 0.8);
    if (!(len > 0)) throw new Error('roads: the way in has no straight left between its two bends');
    for (let i = 1; i <= n; i++) { const d = wm.along - len * i / n; gone += len / n; add(us.map((u) => { const [x, z] = at(wayIn.a, d, u * h); return put(x, 0, z, undefined, paint(u)); })); }
    const turn = bend.a1 - bend.a0, m = Math.ceil(Math.abs(turn) * (bend.r + h) / DS);
    for (let i = 1; i <= m; i++) { const a = bend.a0 + turn * i / m; gone += Math.abs(turn) * bend.r / m; add(us.map((u) => put(bend.x + (bend.r - u * h) * Math.cos(a), 0, bend.z + (bend.r - u * h) * Math.sin(a), undefined, paint(u)))); } }
  const slope = (s) => (P.y(s + 1e-4) - P.y(s - 1e-4)) / 2e-4;
  { const from = wayIn.footA, len = P.landing.a - from, n = Math.ceil(len * rc / DS);
    for (let i = 1; i <= n; i++) { const a = from + len * i / n, s = (a - P.a0) * rc, y = i === n ? deckY : P.y(s), g = slope(s), c = Math.cos(a), q = Math.sin(a); gone += len * rc / n;
      add(us.map((u) => { const r = rc + u * h, k = g * rc / r, l = Math.hypot(1, k); return put(r * c, y, r * q, [k * q / l, 1 / l, -k * c / l], paint(u)); }), s); } }
  const turned = drive.length;                                                      // the rows from here on are the landing's
  // each of its lines across the lane runs on to the opening's own edge, so the rows fan: the outer side is there long before the inner
  const L = P.landing, ends = us.map((u) => L.turnAt(u * h, openR)), offRun = gone, offRow = (t) => us.map((u, k) => { const w = t(ends[k]), [x, z] = L.point(w, u * h); return [x, z, w, u]; });
  { const n = Math.ceil(ends[0] * L.r / 0.6), s1 = rowS[turned - 1];
    for (let i = 1; i <= n; i++) add(offRow((e) => e * i / n).map(([x, z, w, u]) => put(x, deckY, z, undefined, [(1 - Math.abs(u)) * h, u * h, offRun + w * L.r, 1])), s1 + 1e-6 * i); }
  for (let i = 0; i + 1 < drive.length; i++) join(drive[i], drive[i + 1]);
  // on over the roof, to where it lies along the lane there
  const over = { pos: [], nor: [], lane: [], idx: [] };
  { const n = Math.ceil((Math.PI - ends[K - 1]) * L.r), rows = Array.from({ length: n + 1 }, (_, i) => offRow((e) => e + (Math.PI - e) * i / n).map(([x, z, w, u]) => {
      over.pos.push(x, deckY, z); over.nor.push(0, 1, 0); over.lane.push((1 - Math.abs(u)) * h, u * h, offRun + w * L.r, 1); return over.pos.length / 3 - 1; }));
    for (let i = 0; i < n; i++) for (let k = 0; k + 1 < K; k++) { const [a, b, c, d] = [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]]; over.idx.push(a, d, b, b, d, c); } }

  // ---- its two edges, as rings ----
  const P3 = (i) => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], last = K - 1;
  const rimRun = (from, to, k) => { const a0 = wrap(from - gate.a), a1 = a0 + wrap(to - from); const out = []; for (const turnOn of [0, TAU]) angles.forEach((d, i) => { const x = d + turnOn; if (x > a0 + 1e-9 && x < a1 - 1e-9) out.push(ring[i][k]); }); return out; };
  // walked so that the drive always lies on the same side: outer, with the loop's angle growing; inner, down one side of the way in and back up the other
  const pathL = gateRows.map((r) => r[last]), pathR = gateRows.map((r) => r[0]), inL = drive.map((r) => r[last]), inR = drive.map((r) => r[0]);
  const rimOut = rimRun(gate.a + gm.beta, gate.a - gm.beta, KR - 1), rimIn = rimRun(wayIn.a + wm.beta, wayIn.a - wm.beta, 0);
  const outline = { outer: [...pathL.slice().reverse(), ...rimOut, ...pathR].map(P3), inner: [...inL.slice().reverse(), ...rimIn, ...inR].map(P3) };

  // ---- the concrete ----
  const C = { pos: [], nor: [], uv: [], idx: [] }, R = { pos: [], nor: [], idx: [] }, G = { pos: [], nor: [], idx: [] };
  const vert = (M, p, n, uv) => { M.pos.push(...p); M.nor.push(...n); if (M.uv) M.uv.push(...uv); return M.pos.length / 3 - 1; };
  const face = (M, a, b, c) => { const v = (i) => M.pos.slice(3 * i, 3 * i + 3), p = v(a), q = v(b), r = v(c), n = M.nor.slice(3 * a, 3 * a + 3);
    const e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], f = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const w = (e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2]; if (w >= 0) M.idx.push(a, b, c); else M.idx.push(a, c, b); };
  // a strip between two lines of points, each { p, n, uv }; both lines the same length
  const strip = (M, A, B) => { const a = A.map((q) => vert(M, q.p, q.n, q.uv)), b = B.map((q) => vert(M, q.p, q.n, q.uv)); for (let i = 0; i + 1 < a.length; i++) { face(M, a[i], a[i + 1], b[i]); face(M, b[i], a[i + 1], b[i + 1]); } };
  // the outward side of an edge (away from the drive) at each of its points, level
  const sides = (pts, away) => pts.map((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)], dx = r[0] - q[0], dz = r[2] - q[2], l = Math.hypot(dx, dz) || 1; return [away * dz / l, 0, -away * dx / l]; });
  /** A kerb or wall along an edge: rises H[i] over it, `kerb` wide, its top's inner corner eased, its outer face down to low[i]. */
  const along = (pts, away, H, low) => {
    const N = sides(pts, away), run = [0]; for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
    const line = (out, up, n, v) => pts.map((p, i) => { const e = Math.max(0.002, Math.min(0.03, H[i] / 2)), o = out === 'e' ? e : out, y = p[1] + (up === 'top' ? H[i] : up === 'ease' ? H[i] - e : up); const m = N[i];
      return { p: [p[0] + m[0] * o, up === 'low' ? low[i] : y, p[2] + m[2] * o], n: n(m), uv: [run[i], v === undefined ? (up === 'low' ? low[i] : y) : v] }; });
    const inn = (m) => [-m[0], 0, -m[2]], up = () => [0, 1, 0], ease = (m) => [-m[0] * Math.SQRT1_2, Math.SQRT1_2, -m[2] * Math.SQRT1_2], out = (m) => m;
    strip(C, line(0, -0.02, inn), line(0, 'ease', inn)); strip(C, line(0, 'ease', ease), line('e', 'top', ease));
    strip(C, line('e', 'top', up, 0), line(kerb, 'top', up, kerb)); strip(C, line(kerb, 'top', out), line(kerb, 'low', out));
    for (const i of [0, pts.length - 1]) { const p = pts[i], m = N[i], q = pts[i ? i - 1 : 1], d = [p[0] - q[0], 0, p[2] - q[2]], l = Math.hypot(d[0], d[2]), n = [d[0] / l, 0, d[2] / l], y = [low[i], p[1] + H[i]];   // its two ends closed
      const v = [[0, y[0]], [kerb, y[0]], [0, y[1]], [kerb, y[1]]].map(([o, t]) => vert(C, [p[0] + m[0] * o, t, p[2] + m[2] * o], n, [o, t])); face(C, v[0], v[1], v[2]); face(C, v[2], v[1], v[3]); }
    return { N, run };
  };
  const under = S.sand - 0.02, flat = (pts) => pts.map(() => under);

  // the outer edge: one kerb round the loop, round the gate's two corners and on along the piers' feet, to where the drive's own takes it up
  { const end = gate.r1 - PIER_FOOT, c = Math.cos(gate.a), s = Math.sin(gate.a), out = (p) => p[0] * c + p[2] * s, keep = outline.outer.filter((p) => out(p) < end - 0.05), last = (p) => { const d = end - out(p); return [p[0] + d * c, 0, p[2] + d * s]; };
    const pts = [last(keep[0]), ...keep, last(keep.at(-1))]; along(pts, 1, pts.map(() => KERB_H), flat(pts)); }
  // the bays' side of the loop: a flush band; it rises to a kerb round the way in's corners, and on to the spiral's walls
  const wallH = (s) => KERB_H + (WALL_H - KERB_H) * smooth((s + 1) / 7);              // from a kerb at the spiral's foot to a wall where the lane is half a metre up
  const nearIn = (p) => Math.hypot(p[0], p[2]) < loop.r0 - 0.6;
  { const band = rimIn.map(P3), first = P3(inL[0]), end = P3(inR[0]); const pts = [first, ...band, end]; along(pts, -1, pts.map(() => FLUSH), flat(pts)); }
  const bottom = (p, s) => (s === null || p[1] - SLAB < FOOT ? under : p[1] - SLAB);
  // past the opening's edge each wall runs on along the lane until it stands clear of the planter round the opening, whose end lies against its back. There
  // it is a hair higher than the planter, so the two tops never lie at one height
  const wall = (ids, away) => { const w0 = L.turnAt(away * h, openR), w1 = L.turnAt(away * (h + kerb), openR + WALL), m = Math.ceil((w1 - w0) * L.r / 0.5);
    const pts = [...ids.map(P3), ...Array.from({ length: m }, (_, i) => { const [x, z] = L.point(w0 + (w1 - w0) * (i + 1) / m, away * h); return [x, deckY, z]; })];
    const H = pts.map((p, i) => (i >= ids.length ? WALL_H + 0.006 : rowS[i] === null ? FLUSH + (KERB_H - FLUSH) * (nearIn(p) ? smooth((loop.r0 - 0.6 - Math.hypot(p[0], p[2])) / 1.5) : 0) : wallH(rowS[i])));
    // where the foot ends the outer face steps up to the soffit: the edge is laid in two runs that share that point
    const cut = rowS.findIndex((s, i) => s !== null && pts[i][1] - SLAB >= FOOT), low = pts.map((p, i) => bottom(p, i < ids.length ? rowS[i] : rowS[ids.length - 1]));
    const a = along(pts.slice(0, cut + 1), away, H.slice(0, cut + 1), low.slice(0, cut).concat(under)); along(pts.slice(cut), away, H.slice(cut), low.slice(cut)); return { pts, H, cut, N: sides(pts, away), a }; };
  const wIn = wall(inR, -1), wOut = wall(inL, 1), cut = wIn.cut;

  // the soffit from the foot on, wall to wall, and the foot's own end
  { const cols = 5, rows = drive.map((row, i) => { const p = P3(row[0]), q = P3(row[last]), m = wIn.N[i], n = wOut.N[i], a = [p[0] + m[0] * kerb, p[2] + m[2] * kerb], b = [q[0] + n[0] * kerb, q[2] + n[2] * kerb];
      // under the landing a row's two ends lie far apart along the curve: each point between them follows its own line, or the sheet would cut across the bend and out past the inner wall
      if (i >= turned) return Array.from({ length: cols }, (_, k) => { const u = 2 * k / (cols - 1) - 1, [x, z] = L.point(L.turnAt(u * h, openR) * (i + 1 - turned) / (drive.length - turned), u * (h + kerb)); return [x, p[1] - SLAB, z]; });
      return Array.from({ length: cols }, (_, k) => { const t = k / (cols - 1); return [a[0] + (b[0] - a[0]) * t, p[1] - SLAB, a[1] + (b[1] - a[1]) * t]; }); });
    const down = (i, k) => { const s = rowS[i]; if (i >= turned) return [0, -1, 0]; const r = Math.hypot(rows[i][k][0], rows[i][k][2]), a = Math.atan2(rows[i][k][2], rows[i][k][0]), g = slope(s) * rc / r, l = Math.hypot(1, g); return [-g * Math.sin(a) / l, -1 / l, g * Math.cos(a) / l]; };
    for (let k = 0; k + 1 < cols; k++) { const line = (c) => rows.slice(cut).map((row, j) => ({ p: row[c], n: down(cut + j, c), uv: [(rowS[cut + j] || 0) + (cut + j < turned ? 0 : L.from(row[c][0], row[c][2])[1]), (P.width + 2 * kerb) * c / (cols - 1)] })); strip(C, line(k), line(k + 1)); }
    const A = rows[cut][0], B = rows[cut][cols - 1], a = Math.atan2(A[2], A[0]), n = [-Math.sin(a), 0, Math.cos(a)], w = P.width + 2 * kerb;
    const v = [[A, under, 0], [B, under, w], [A, A[1], 0], [B, B[1], w]].map(([p, y, u]) => vert(C, [p[0], y, p[2]], n, [u, y])); face(C, v[0], v[1], v[2]); face(C, v[2], v[1], v[3]);
    // the landing's lip: down behind the roof's own edge, so no light shows between the two
    const lip = drive.at(-1).map(P3), m = lip.map((p) => [p[0] / openR, 0, p[2] / openR]);
    strip(C, lip.map((p, i) => ({ p: [p[0] + m[i][0] * 0.06, p[1] - 0.02, p[2] + m[i][2] * 0.06], n: m[i], uv: [i * 0.55, p[1]] })), lip.map((p, i) => ({ p: [p[0] + m[i][0] * 0.06, p[1] - SLAB, p[2] + m[i][2] * 0.06], n: m[i], uv: [i * 0.55, p[1] - SLAB] }))); }

  // ---- the fins: uprights inside the inner wall, every few metres from where there is head room, each widening out under the slab to carry it ----
  const fins = [], half = FIN.t / 2;
  { const s0 = rowS[cut] + 1.2, s1 = P.turn + 1.5, n = Math.round((s1 - s0) / (FIN.every * rc / FIN.r1));
    for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, a = P.a0 + s / rc, top = P.y(s) - SLAB + 0.06, neck = Math.max(top - FIN.splay, 0.9);
      const e = [Math.cos(a), Math.sin(a)], t = [-e[1], e[0]], curve = Array.from({ length: 9 }, (_, q) => { const w = q / 8 * Math.PI / 2; return [FIN.r1 + (FIN.to - FIN.r1) * (1 - Math.cos(w)), neck + (top - neck) * Math.sin(w)]; });
      const right = [[FIN.r1, under], ...curve], left = right.map(([, y]) => [FIN.r0, y]), P2 = (r, y, side) => [e[0] * r + t[0] * side, y, e[1] * r + t[1] * side];
      for (const side of [-half, half]) { const m = [t[0] * Math.sign(side), 0, t[1] * Math.sign(side)], line = (q) => q.map(([r, y]) => ({ p: P2(r, y, side), n: m, uv: [r, y] })); strip(C, line(left), line(right)); }
      const ends = (q, sign) => { const N = q.map((_, j) => { const u = q[Math.max(0, j - 1)], v = q[Math.min(q.length - 1, j + 1)], dr = v[0] - u[0], dy = v[1] - u[1], l = Math.hypot(dr, dy); return [sign * dy / l * e[0], -sign * dr / l, sign * dy / l * e[1]]; });
        strip(C, q.map(([r, y], j) => ({ p: P2(r, y, -half), n: N[j], uv: [0, y] })), q.map(([r, y], j) => ({ p: P2(r, y, half), n: N[j], uv: [FIN.t, y] }))); };
      ends(right, 1); ends(left, -1); fins.push({ a, r: (FIN.r0 + FIN.r1) / 2, hr: (FIN.r1 - FIN.r0) / 2, ht: half, y1: top }); } }

  // ---- the rail and its posts on both walls, and the lit line at the walls' foot ----
  const tube = (M, line, r, sidesN = 8) => { const T = line.map((p, i) => { const q = line[Math.max(0, i - 1)], w = line[Math.min(line.length - 1, i + 1)], d = [w[0] - q[0], w[1] - q[1], w[2] - q[2]], l = Math.hypot(...d); return d.map((x) => x / l); });
    const rings = line.map((p, i) => { const d = T[i], hl = Math.hypot(d[0], d[2]) || 1, L = Math.hypot(d[0], d[2]) < 1e-6 ? [1, 0, 0] : [d[2] / hl, 0, -d[0] / hl], U = [d[1] * L[2] - d[2] * L[1], d[2] * L[0] - d[0] * L[2], d[0] * L[1] - d[1] * L[0]];
      return Array.from({ length: sidesN + 1 }, (_, k) => { const w = TAU * k / sidesN, c = Math.cos(w), s = Math.sin(w), n = [0, 1, 2].map((j) => L[j] * c + U[j] * s); return vert(M, p.map((x, j) => x + n[j] * r), n); }); });
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sidesN; k++) { face(M, rings[i][k], rings[i][k + 1], rings[i + 1][k]); face(M, rings[i + 1][k], rings[i][k + 1], rings[i + 1][k + 1]); } };
  for (const w of [wIn, wOut]) {
    const from = rowS.findIndex((s) => s !== null && wallH(s) >= WALL_H - 1e-9), mid = (i, up) => { const p = w.pts[i], m = w.N[i]; return [p[0] + m[0] * kerb / 2, p[1] + w.H[i] + up, p[2] + m[2] * kerb / 2]; };
    const line = [mid(from, -0.02)]; for (let i = from; i < w.pts.length; i++) line.push(mid(i, RAIL_UP)); line.push(mid(w.pts.length - 1, -0.02)); tube(R, line, 0.028);
    let gone = 0; for (let i = from + 1; i < w.pts.length - 1; i++) { gone += Math.hypot(w.pts[i][0] - w.pts[i - 1][0], w.pts[i][2] - w.pts[i - 1][2]); if (gone > 1.5) { gone = 0; tube(R, [mid(i, -0.02), mid(i, RAIL_UP)], 0.016, 6); } }
    const foot = rowS.findIndex((s) => s !== null && wallH(s) > 0.3), lit = (up) => w.pts.slice(foot).map((p, i) => { const m = w.N[foot + i]; return { p: [p[0] - m[0] * 0.006, p[1] + up, p[2] - m[2] * 0.006], n: [-m[0], 0, -m[2]] }; });
    strip(G, lit(0.10), lit(0.135));
  }
  return { drive: { pos, nor, lane, idx }, over, joins: offRun + L.length, concrete: C, rail: R, light: G, fins, corners: rounds, outline };
}
