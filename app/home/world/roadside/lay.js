// app/home/world/roadside/lay.js: THE FRAME EVERYTHING BESIDE A ROAD IS LAID IN. One line for a road as it is drawn, and two makers that work along it: strip sweeps
// a cross-section (rails, walls, kerbs), copies gives places (posts, lamps, signs). Pure: plain arrays, so node can check them and an export can use them.
//
//   metres, y up. s: along road.p, as in BRIDGES. v: across, + to the driver's right going along p, which is (-tz, tx). side: 1 right, -1 left, 0 the middle.
//   out: metres outward from the tar's edge (with side 0 it is v). A closed line wraps: s may run past its length
//
//   layLine(road, { land, bridges, roads, river }) -> { road, half, length, closed, stations, bridges, meets, at(s), bend(s), height(s, v), ground(s, v), point(s, side, out, up, from) }
//     at       the station at any place along, worked out between the two drawn rows it lies in. bend: its bend alone, the same figure, at a fraction of the work
//     height   the road as drawn (landdraw.js roadBed), without the lift toward the eye: every material takes roadLift(). ground: the land there
//     point    [x, y, z], up from: 'road' the tar's edge (inside the tar, the road there), 'land' the land there, 'level' y = 0
//     bridges  [{ from, to, deck, over, own, water: { from, to, level } or null }]   water: where along the road the river lies. own: its body is built elsewhere (network.js BRIDGES),
//              and from and to are that body's ends, so rails run up to it
//     meets    [{ s, side, road, from, to }]   where another road's tar touches this edge; a road that crosses gives two, one a side
//     roads    all the roads there are, this one too: the default is every road of the map
//   a station (one for each drawn row, 2 to 3 m apart; a closed line's last is its first again). Pairs are [right, left]
//     s, x, y, z, half     its middle, as drawn; half the tar's width
//     t, n                 along, and to +: [x, z]
//     edge                 y of the tar's two edges
//     grade                rise a metre along
//     bend                 1 / radius, + turns right (the outer side is -sign), the mean over 12 m each way
//     reach                the furthest out before the inside of a turn folds
//     clear                metres straight out from the tar's edge to other tar, this road's own other legs too; FAR where there is none nearer
//     drop, rise           how far the land falls under the edge, stands over it, at most, within 8, 12 and 20 m: [[a, b, c], [a, b, c]]
//     bridge, open         its bridge or null; false where other tar is within 2.2 m straight out, or another road's within half a metre of that ground on any side, and along
//                          the rounded corners where a road opens out into another (hub/roads_joins.js MOUTHS)
//
//   strip(line, from, to, section, { side, every, close, smooth }) -> [{ position, normal, uv, sv, index }]
//     section  [[out, up, from], ...], or (station, side) -> the same number of points each time. With out rising the face looks up, on either side
//     every    thins the rows for afar. close: the last point joins the first. smooth: one normal a point, not one a face
//     uv       metres along, metres round. sv: s, v. Cut in pieces before 65,536 points
//   copies(line, from, to, every, out, { side, phase, skip }) -> [{ s, v, side, x, z, foot, edge, yaw, station }]
//     every    metres, or (station) -> metres to the next. foot: the land; edge: the road's edge. A post is edge - foot + its height; models go 0.3 under the foot
//     yaw      rotation.y: the model's +x points away from the road and its +z at the drivers who have it on their right. Side 0 is as side 1
//   whole(steps)    laying, stripping, copying: the same three as steps, their value the last one's, so the page can hand a frame back between any two. Every maker here has
//                   such a twin (make and making), and whole() runs one through at once. A step is under a millisecond or so and says what was at work
//   both read of a line only length, closed, stations, at and point (and of a station s, half, reach), so a road that is no road of the map can hand them its own
import { ROADS, BRIDGES, RIVER, runs } from '../outside/network.js';
import { roadBed } from '../outside/landdraw.js';
import { JOINS, mouthsIn } from '../hub/roads_joins.js';

export const FAR = 40, BESIDE = 2.2, ROOM = 0.5;   // m: how far `clear` looks; other tar nearer than this breaks rails, kerbs and walls; and so does another road's this near to where they would stand
const WINDOW = 12, WITHIN = [8, 12, 20], MOST = 200, CELL = 50, CUT = 65535;
const lerp = (a, b, u) => a + (b - a) * u;
export const whole = (steps) => { let s; do s = steps.next(); while (!s.done); return s.value; };
// a little over a square: what is further than the nearest yet by its square is passed over without the root being taken. Those as good as equally far still have it, so the
// nearest is the very one the roots alone would pick
export const JUST = 1 + 1e-9;
// a maker is handed strip and copies as plain functions, or none and takes these
export const inSteps = (plain, steps) => (plain ? function* (...a) { return plain(...a); } : steps);

// ---- the way a line heads, by the metres along it: between two pieces it turns evenly from the middle of one to the middle of the next, so a line of short straight
// pieces has the bend of the curve it stands for ----
function heading(p, closed) {
  const S = runs(p), L = S[S.length - 1], at = [], H = [];
  for (let i = 1; i < p.length; i++) { if (S[i] - S[i - 1] < 1e-9) continue; let a = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]); if (H.length) a -= Math.round((a - H[H.length - 1]) / (2 * Math.PI)) * 2 * Math.PI; at.push((S[i] + S[i - 1]) / 2); H.push(a); }
  let turn = 0; if (closed) { const n = H.length, b = H[0] - Math.round((H[0] - H[n - 1]) / (2 * Math.PI)) * 2 * Math.PI; turn = b - H[0]; const [s0, h0, s1, h1] = [at[0], H[0], at[n - 1], H[n - 1]]; at.push(s0 + L); H.push(h0 + turn); at.unshift(s1 - L); H.unshift(h1 - turn); }
  return (s) => { let k = 0; if (closed) { k = Math.floor(s / L); s -= k * L; } if (s <= at[0]) return H[0] + k * turn; if (s >= at[at.length - 1]) return H[H.length - 1] + k * turn;
    let a = 0, b = at.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (at[m] <= s) a = m; else b = m - 1; } return lerp(H[a], H[a + 1], (s - at[a]) / (at[a + 1] - at[a])) + k * turn; };
}

// ---- all the tar there is, as straight pieces in squares of CELL ----
export function tarOf(roads) {
  const map = new Map(), key = (i, j) => i * 4096 + j;
  for (const road of roads) { const S = runs(road.p), h = road.w / 2, end = road.p.length - 1; for (let i = 1; i <= end; i++) { const [ax, az] = road.p[i - 1], [bx, bz] = road.p[i], l = S[i] - S[i - 1]; if (l < 1e-9) continue;
    const q = { road, h, ax, az, ux: (bx - ax) / l, uz: (bz - az) / l, l, s: S[i - 1], first: i === 1 && !road.closed, last: i === end && !road.closed };
    for (let a = Math.floor((Math.min(ax, bx) - h) / CELL); a <= Math.floor((Math.max(ax, bx) + h) / CELL); a++) for (let b = Math.floor((Math.min(az, bz) - h) / CELL); b <= Math.floor((Math.max(az, bz) + h) / CELL); b++) { const k = key(a, b); if (!map.has(k)) map.set(k, []); map.get(k).push(q); } } }
  return (x, z) => { const out = new Set(), a = Math.floor(x / CELL), b = Math.floor(z / CELL); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const q of map.get(key(i, j)) || []) out.add(q); return [...out]; };
}
// how far a place is from one piece's tar, 0 on it. A road's open end is cut square, so one that goes on where another stops does not touch its edge
function offTar(q, x, z) {
  const d = (x - q.ax) * q.ux + (z - q.az) * q.uz, v = Math.abs((z - q.az) * q.ux - (x - q.ax) * q.uz);
  if (d < 0.05 && q.first) return Math.hypot(0.05 - d, Math.max(0, v - q.h)); if (d > q.l - 0.05 && q.last) return Math.hypot(d - q.l + 0.05, Math.max(0, v - q.h));
  return Math.max(0, Math.hypot(d < 0 ? d : d > q.l ? d - q.l : 0, v) - q.h);
}

export const layLine = (road, on) => whole(laying(road, on));
// bed, near: the road's own roadBed and all roads' tarOf, where they are at hand
export function* laying(road, { land, bridges = BRIDGES, roads = [...ROADS, ...JOINS], river = RIVER, bed = null, near = null }) {
  if (!bed) { bed = roadBed(road, { land, bridges, roads }); yield 'a road\'s bed'; } if (!near) near = tarOf(roads);
  const { rows, length } = bed, half = road.w / 2, closed = !!road.closed, end = rows.length - 1, H = heading(road.p, closed);
  const wrap = (s) => { if (closed) { if (!Number.isFinite(s)) throw new Error(`road ${road.name}: nothing at ${s} m along`); return s >= 0 && s <= length ? s : ((s % length) + length) % length; } if (!(s >= -1e-6 && s <= length + 1e-6)) throw new Error(`road ${road.name}: nothing at ${s} m along, it is ${length.toFixed(1)} m long`); return Math.min(length, Math.max(0, s)); };
  const find = (s) => { let a = 0, b = end - 1; while (a < b) { const m = (a + b + 1) >> 1; if (rows[m].s <= s) a = m; else b = m - 1; } return [a, Math.min(1, (s - rows[a].s) / (rows[a + 1].s - rows[a].s))]; };
  // on the drawn rows and straight between them, so a thing at the tar's edge is on the edge that is drawn
  const xz = (s, v) => { const [i, u] = find(s), a = rows[i], b = rows[i + 1]; return [lerp(a.x - a.tz * v, b.x - b.tz * v, u), lerp(a.z + a.tx * v, b.z + b.tx * v, u)]; };
  const height = (s, v) => bed.height(wrap(s), v), ground = (s, v) => land.at(...xz(wrap(s), v));
  const point = (s, side, out, up = 0, from = 'road') => { const d = wrap(s), v = side ? side * (half + out) : out, [x, z] = xz(d, v);
    if (from === 'road') return [x, bed.height(d, Math.max(-half, Math.min(half, v))) + up, z]; if (from === 'land') return [x, land.at(x, z) + up, z]; if (from === 'level') return [x, up, z]; throw new Error(`road ${road.name}: up from '${from}'?`); };
  const bend = (s) => { const a = closed ? s - WINDOW : Math.max(0, s - WINDOW), b = closed ? s + WINDOW : Math.min(length, s + WINDOW); return (H(b) - H(a)) / (b - a); };

  const decks = []; for (const b of bridges) if (b.road === road.name) decks.push({ ...(b.own ? { from: (b.from + b.to) / 2 - b.own, to: (b.from + b.to) / 2 + b.own, own: b.own } : { from: b.from, to: b.to }), deck: b.deck, over: b.over, water: b.over === 'river' && river ? yield* waterUnder(b) : null });
  function* waterUnder(b) { let w = null, n = 0; for (let s = b.from; s <= b.to; s = s < b.to ? Math.min(b.to, s + 0.5) : Infinity) { if (++n % 4 === 0) yield 'the water under a bridge'; const [x, z] = xz(s, 0); let best = null;
    for (let i = 1; i < river.p.length; i++) { const [ax, ay, az] = river.p[i - 1], [bx, by, bz] = river.p[i], l2 = (bx - ax) ** 2 + (bz - az) ** 2, u = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)), off = Math.hypot(x - lerp(ax, bx, u), z - lerp(az, bz, u)); if (!best || off < best.off) best = { off, half: lerp(river.half[i - 1], river.half[i], u), level: lerp(ay, by, u) }; }
    if (best.off < best.half) { if (!w) w = { from: s, to: s, level: best.level, off: best.off }; w.to = s; if (best.off < w.off) { w.off = best.off; w.level = best.level; } } }
    if (!w) return null; const { from, to, level } = w; return { from, to, level }; }
  const bridgeAt = (s) => decks.find((b) => s >= b.from && s <= b.to) || null;

  // straight out from the edge to the first tar that is not this stretch of road itself: a piece of its own counts once it is further along than a turn could bring it
  const lookOut = (s, side) => { const [x0, z0] = xz(s, side * half), [x1, z1] = xz(s, side * (half + 1)), dx = x1 - x0, dz = z1 - z0, list = near(x0, z0); let out = 0, hit = null;
    for (let k = 0; k < 400 && out < FAR; k++) { let d = Infinity, who = null; for (const q of list) { if (q.road.name === road.name) { let along = Math.max(q.s - s, s - q.s - q.l, 0); if (closed) along = Math.min(along, Math.max(0, length - Math.abs(q.s + q.l / 2 - s) - q.l / 2)); if (along <= 1.4 * (out + half)) continue; } const o = offTar(q, x0 + dx * out, z0 + dz * out); if (o < d) { d = o; who = q.road; } }
      if (d < 0.01) { hit = who; break; } out = Math.min(FAR, out + d); }
    const beside = [0, BESIDE / 3, BESIDE * 2 / 3, BESIDE].map((o) => list.find((q) => q.road.name !== road.name && offTar(q, x0 + dx * o, z0 + dz * o) < ROOM)).find(Boolean);
    return { out, touch: out <= BESIDE ? hit : beside ? beside.road : null }; };
  const beside = (s, side, edge) => { let lo = edge, hi = edge, o = 0; const drop = [], rise = []; for (const w of WITHIN) { for (; o <= w; o++) { const y = ground(s, side * (half + o)); if (y < lo) lo = y; if (y > hi) hi = y; } drop.push(edge - lo); rise.push(hi - edge); } return { drop, rise }; };
  // where two neighbouring rows would cross on the inside of a turn, less a tenth
  const fold = (i, side) => { let v = MOST; for (const k of [i - 1, i]) { const j = k < 0 ? (closed ? end - 1 : -1) : k >= end ? (closed ? 0 : -1) : k; if (j < 0) continue; const a = rows[j], b = rows[j + 1], l = b.s - a.s, ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, c = side * ((a.tz - b.tz) * ux + (b.tx - a.tx) * uz); if (c < 0) v = Math.min(v, -l / c * 0.9); } return v - half; };

  const mouth = mouthsIn(roads), opens = (s, side) => [0, BESIDE].some((o) => mouth(...xz(s, side * (half + o))));
  const seen = [], stations = []; for (let i = 0; i <= end; i++) { if (i % 4 === 3) yield 'a road\'s stations'; const r = rows[i], s = r.s, edge = [height(s, half), height(s, -half)], R = beside(s, 1, edge[0]), L = beside(s, -1, edge[1]), out = [lookOut(s, 1), lookOut(s, -1)], a = i ? i - 1 : closed ? end - 1 : 0, b = i < end ? i + 1 : closed ? 1 : end; seen.push(out);
    stations.push({ s, x: r.x, y: r.y, z: r.z, half, t: [r.tx, r.tz], n: [-r.tz, r.tx], edge, grade: (rows[b].y - rows[a].y) / (rows[b].s - rows[a].s + (b > a ? 0 : length)), bend: bend(s), reach: [fold(i, 1), fold(i, -1)], clear: out.map((o) => o.out), drop: [R.drop, L.drop], rise: [R.rise, L.rise], bridge: bridgeAt(s), open: out.map((o, k) => !o.touch && !opens(s, k ? -1 : 1)) }); }
  const at = (s) => { const d = wrap(s), [i, u] = find(d), a = stations[i], b = stations[i + 1]; if (u < 1e-9) return a; if (u > 1 - 1e-9) return b;
    const mid = (k) => lerp(a[k], b[k], u), both = (k, f) => [0, 1].map((q) => f(a[k][q], b[k][q])), worst = (k) => both(k, (p, q) => p.map((v, j) => Math.max(v, q[j])));
    return { s: d, x: mid('x'), y: mid('y'), z: mid('z'), half, t: both('t', (p, q) => lerp(p, q, u)), n: both('n', (p, q) => lerp(p, q, u)), edge: [height(d, half), height(d, -half)], grade: mid('grade'), bend: bend(d), reach: both('reach', Math.min), clear: both('clear', Math.min), drop: worst('drop'), rise: worst('rise'), bridge: bridgeAt(d), open: both('open', (p, q) => p && q) }; };

  // the bend alone, the very figure at(s).bend is, for whoever reads it at many places: no station is made for it
  const bendAt = (s) => { const d = wrap(s), [i, u] = find(d); return u < 1e-9 ? stations[i].bend : u > 1 - 1e-9 ? stations[i + 1].bend : bend(d); };

  // the runs of stations where one other road's tar is at the edge
  const meets = []; [1, -1].forEach((side, k) => { const who = seen.map((o) => (o[k].touch && o[k].touch.name !== road.name ? o[k].touch : null)), list = [];
    for (let i = 0; i <= end; i++) { if (!who[i]) continue; const l = list[list.length - 1]; if (l && l.i === i - 1 && l.road === who[i]) { l.i = i; l.to = rows[i].s; } else list.push({ i, first: i, side, road: who[i], from: rows[i].s, to: rows[i].s }); }
    if (closed && list.length > 1) { const a = list[0], b = list[list.length - 1]; if (a.first === 0 && b.i === end && a.road === b.road) { b.to = a.to + length; list.shift(); } }
    for (const l of list) meets.push({ s: (l.from + l.to) / 2, side, road: l.road, from: l.from, to: l.to }); });
  return { road, half, length, closed, stations, bridges: decks, meets, at, bend: bendAt, height, ground, point };
}

// ---- the two makers ----
const span = (line, from, to, what) => { if (!(Number.isFinite(from) && Number.isFinite(to) && from >= -1e-6 && to > from && to - from <= line.length + 1e-6 && (line.closed ? from <= line.length + 1e-6 : to <= line.length + 1e-6))) throw new Error(`${what}: from ${from} to ${to} does not lie on a line of ${line.length.toFixed(1)} m`); };
const across = (st, side, out) => (side ? side * (st.half + out) : out);
const inReach = (st, v, what, s) => { const most = st.reach ? st.reach[v < 0 ? 1 : 0] : Infinity; if (!Number.isFinite(v)) throw new Error(`${what}: ${v} m across at ${s.toFixed(1)} m along`); if (Math.abs(v) - st.half > most + 1e-6) throw new Error(`${what}: ${(Math.abs(v) - st.half).toFixed(2)} m out at ${s.toFixed(1)} m along, where the turn folds at ${most.toFixed(2)}`); };

export const strip = (...a) => whole(stripping(...a));
export function* stripping(line, from, to, section, { side = 1, every = 0, close = false, smooth = false } = {}) {
  span(line, from, to, 'strip'); const S = [from], turns = line.closed ? [0, line.length] : [0];
  for (const k of turns) for (const st of line.stations) { const s = st.s + k; if (s > S[S.length - 1] + Math.max(every, 1e-6) - 1e-9 && s < to - 1e-6) S.push(s); } S.push(to);
  let count = 0; const rows = []; for (const s of S) { if (rows.length % 16 === 15) yield 'a strip\'s rows'; const st = line.at(s), sec = typeof section === 'function' ? section(st, side) : section; if (!count) count = sec.length; if (count < 2 || sec.length !== count) throw new Error(`strip: ${sec.length} points across at ${s.toFixed(1)} m along, ${count} before it`);
    const v = [], p = sec.map(([out, up, kind = 'road']) => { const w = across(st, side, out); inReach(st, w, 'strip', s); v.push(w); return line.point(s, side, out, up, kind); }), round = [0]; for (let q = 1; q <= count; q++) round.push(round[q - 1] + Math.hypot(...p[q % count].map((c, a) => c - p[q - 1][a]))); rows.push({ s, v, p, round }); }
  const faces = count - 1 + (close ? 1 : 0), cols = smooth ? Array.from({ length: faces + 1 }, (_, q) => q) : Array.from({ length: 2 * faces }, (_, q) => (q + 1) >> 1), left = (f) => (smooth ? f : 2 * f), nc = cols.length, flip = side < 0;
  const N = rows.map(() => new Float64Array(nc * 3)), add = (a, b, c, to) => { const u = b.map((e, k) => e - a[k]), w = c.map((e, k) => e - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const [i, q] of to) for (let k = 0; k < 3; k++) N[i][3 * q + k] += flip ? -n[k] : n[k]; };
  for (let i = 0; i + 1 < rows.length; i++) { if (i % 32 === 31) yield 'a strip\'s normals'; for (let f = 0; f < faces; f++) { const l = left(f), P = (r, q) => rows[r].p[cols[q] % count], a = P(i, l), b = P(i, l + 1), c = P(i + 1, l), d = P(i + 1, l + 1); add(a, b, c, [[i, l], [i, l + 1], [i + 1, l]]); add(b, d, c, [[i, l + 1], [i + 1, l + 1], [i + 1, l]]); } }
  const same = (A, a, B, b) => { for (let k = 0; k < 3; k++) A[a + k] = B[b + k] = A[a + k] + B[b + k]; };
  if (smooth && close) for (const n of N) same(n, 0, n, 3 * faces); if (line.closed && to - from > line.length - 1e-6) for (let q = 0; q < nc; q++) same(N[0], 3 * q, N[N.length - 1], 3 * q);
  const out = [], most = Math.floor(CUT / nc); if (most < 2) throw new Error(`strip: ${count} points across are too many`);
  for (let i0 = 0; i0 + 1 < rows.length; i0 += most - 1) { const n = Math.min(most, rows.length - i0), position = new Float32Array(n * nc * 3), normal = new Float32Array(n * nc * 3), uv = new Float32Array(n * nc * 2), sv = new Float32Array(n * nc * 2), index = new Uint16Array((n - 1) * faces * 6); let o = 0;
    for (let i = 0; i < n; i++) { if (i % 64 === 63) yield 'a strip\'s points'; const r = rows[i0 + i], m = N[i0 + i]; for (let q = 0; q < nc; q++) { const k = i * nc + q, c = cols[q] % count, l = Math.hypot(m[3 * q], m[3 * q + 1], m[3 * q + 2]); position.set(r.p[c], 3 * k); normal.set(l > 0 ? [m[3 * q] / l, m[3 * q + 1] / l, m[3 * q + 2] / l] : [0, 1, 0], 3 * k); uv.set([r.s, r.round[cols[q]]], 2 * k); sv.set([r.s, r.v[c]], 2 * k); }
      if (i + 1 < n) for (let f = 0; f < faces; f++) { const a = i * nc + left(f), b = a + 1, c = a + nc, d = c + 1; index.set(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c], o); o += 6; } }
    out.push({ position, normal, uv, sv, index }); }
  return out;
}

export const copies = (...a) => whole(copying(...a));
export function* copying(line, from, to, every, out, { side = 1, phase = 0, skip = null } = {}) {
  span(line, from, to, 'copies'); const list = [], whole = line.closed && to - from > line.length - 1e-6;
  for (let s = from + phase; s <= to + 1e-9 && !(whole && s > from + phase + line.length - 1e-6);) { if (list.length % 32 === 31) yield 'places along a road'; const station = line.at(Math.min(s, to)), v = across(station, side, out), step = typeof every === 'function' ? every(station) : every; if (!(step > 0)) throw new Error(`copies: ${step} m to the next at ${s.toFixed(1)} m along`);
    if (!skip || !skip(station)) { inReach(station, v, 'copies', s); const d = Math.min(s, to), [x, foot, z] = line.point(d, side, out, 0, 'land'), [x1, , z1] = line.point(d, side, out + 1, 0, 'level'), edge = line.point(d, side, side ? 0 : out, 0, 'road')[1]; list.push({ s: d, v, side, x, z, foot, edge, yaw: Math.atan2(z - z1, x1 - x), station }); }
    s += step; }
  return list;
}
