// app/home/world/areas/circuit/edge.js: WHAT STANDS BESIDE THE RACE CIRCUIT'S TAR, AND WHERE. A wall that never stops but in the pits, on the bridge and against rock; in front of it as much room as a car
// that goes straight on needs, or as much as the land gives; gravel in the deep rooms; tyres where a car would meet the wall at more than a glancing angle; braking boards, marshal posts, a service road.
// Sums only, no three: beside.js draws what comes out and node reads it for the checks. The line is outside/circuit_line.js's. The ground is asked for and never changed.
//
//   await edgeOf(Q, at, rest) -> { blocks, rails, tyres, boards, posts, beds, service, gates, aprons, footprints, room, why, speed }
//     Q        the lap as layCircuit(layRoad) lays it        at(x, z)  the land's height        rest()  awaited inside every loop: it hands the frame back
//     blocks, rails    [{ x, y, z, yaw, rise }]   4 m of concrete wall, 4 m of three-rail guardrail: places as kit.many takes them
//     tyres            the same: a 2 m pack of stacks standing just before the wall
//     boards           [{ x, y, z, yaw, n }]      a braking board n metres before the bend begins: 300, 200, 100, 50
//     posts            [{ x, y, z, yaw }]         a marshal post behind the wall
//     beds, service    [{ cols, rows, pos }]      gravel beds and the service road as sheets on the land: point (r, c) at pos[(r * cols + c) * 3], columns from the track side outward.
//                                                 The triangle (r, c), (r, c + 1), (r + 1, c) faces up in every sheet: on the lap's left the rows run against the lap
//     gates            [{ x, y, z, yaw }]         the two leaves of the gate in the guardrail where a road comes in (outside/gates_line.js GATE), each at its end of the wall, standing open
//     aprons           as beds                    the paving from the tar to where that road ends
//     footprints       [{ x, z, r }]              the beds, for the desert to keep its bushes off
//     room             [left, right]: metres from the tar's edge to the wall at every point of the lap, NaN where no wall stands
//     why              [left, right]: what ended the room there. 0 it is as deep as wanted, 1 the ground falls away, 2 rock, 3 the top of a bank of earth
//     speed            m/s of a quick car at every point
//   A COPY'S FRAME: its origin on the ground at the middle of its foot, +x along the wall, -z the face seen from the track (a board's: toward the car that comes). yaw is a turn about y, rise metres up
//   for a metre along its own x.
//
// THE ROOM. From every other point of the lap a car goes straight on at the speed it has there. Where it leaves the tar at more than a glance it needs ground until it is slow enough to meet a wall; the
// deepest of those ways is the room wanted, no deeper than the bend's kind allows. The land then has its say: the room ends where the ground falls away, at rock, or on top of a bank.
import { tarAt } from '../../outside/circuit_line.js';
import { GATE } from '../../outside/gates_line.js';
import { needleOf, TOWER, WALL as PARAPET, BARE as ARCH } from '../circuit_needle/shape.js';

export const SIZES = { piece: 4, pack: 2, verge: 6, tight: 3.2, drop: 5, ledge: 2.4, bed: { from: 4, back: 3, room: 13 }, post: 240, road: { off: 5, half: 2, each: 6, least: 120 } };   // m
const LAT = 17, BRAKE = 13, PUSH = 6, TOP = 82;   // as ribbon.js drives it: m/s2 in a bend, braking, pulling away; m/s at most
const SLOW = 6.9, COAST = 4, HIT = 60 / 3.6, HARD = 80 / 3.6;   // m/s2 lost off the tar (0.7 g), and on it by a car going straight on; a wall may be met at 60 km/h, and from 80 it wants tyres
const FAR = 460, BARE = 12, FLARE = 0.4, LOSE = 12, COS6 = Math.cos(6 * Math.PI / 180), COS20 = Math.cos(20 * Math.PI / 180), fin = Number.isFinite;

// the runs of a closed loop of n points where ok(i) holds: [[a, b]], and b may run past n
const runs = (n, ok) => { let from = 0; while (from < n && ok(from)) from++; if (from === n) return [[0, n - 1]]; const out = []; for (let q = from + 1; q < from + n; q++) { if (!ok(q % n)) continue; const a = q; while (q + 1 < from + n && ok((q + 1) % n)) q++; out.push([a, q]); } return out; };
// a line of [x, z, y] walked in pieces of about `len` metres: the two ends of each. What does not divide is spread over all of them
const walked = (pts, len) => { const d = [0]; for (let k = 1; k < pts.length; k++) d.push(d[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); const total = d[d.length - 1], m = Math.round(total / len), out = []; if (m < 1) return out; let k = 0;
  const on = (s) => { while (k < pts.length - 2 && d[k + 1] < s) k++; const t = Math.min(1, Math.max(0, (s - d[k]) / Math.max(1e-9, d[k + 1] - d[k]))); return [0, 1, 2].map((c) => pts[k][c] + (pts[k + 1][c] - pts[k][c]) * t); };
  let a = on(0); for (let q = 1; q <= m; q++) { const b = on(total * q / m); out.push([a, b]); a = b; } return out; };
// where a copy stands on the chord from a to b. g: the side of the lap it is on, 1 right, -1 left
const stand = ([a, b], g) => { const cx = b[0] - a[0], cz = b[1] - a[1], l = Math.hypot(cx, cz) || 1, ux = cx / l, uz = cz / l, up = (b[2] - a[2]) / l; return { x: (a[0] + b[0]) / 2, y: (a[2] + b[2]) / 2, z: (a[1] + b[1]) / 2, yaw: g > 0 ? Math.atan2(-uz, ux) : Math.atan2(uz, -ux), rise: g > 0 ? up : -up }; };

export async function edgeOf(Q, at, rest = async () => {}) {
  if (!Q || !Q.p || !Q.lean || !Q.bend || !Q.crown || !Q.pits || !Q.deck) throw new Error('the circuit\'s edge needs the lap as layCircuit lays it: p, y, s, w, lean, bend, crown, pits, deck');
  const n = Q.p.length - 1, all = Q.s[n], I = (i) => ((i % n) + n) % n, P = Q.p, half = (i) => Q.w[i] / 2, step = (i) => Q.s[I(i) + 1] - Q.s[I(i)], S = SIZES;
  const T = Array.from({ length: n }, (_, i) => { const a = P[I(i - 1)], b = P[I(i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  const out = (i, v) => [P[i][0] - T[i][1] * v, P[i][1] + T[i][0] * v], gone = (i, k) => { const d = Q.s[k] - Q.s[i]; return d < 0 ? d + all : d; };   // out: v metres to the right of the middle. gone: metres of the lap from i on to k
  const bare = (i) => { const s = Q.s[i]; return Q.pits.some(([a, b]) => s >= a && s <= b) || (s > Q.deck.from - BARE && s < Q.deck.to + BARE); };   // the pits' own place, and the bridge: nothing of this stands there
  // the stone arch: the ground is a road's height and more below it, and it carries a parapet of its own. Its walls go on where the parapet ends, so the room there is the parapet's
  const needle = needleOf(Q), arch = (i) => !!needle && Math.abs(Q.s[i] - Q.s[needle.up]) < ARCH;
  const pointAt = (m) => I(Math.round(m / all * n)), yawOf = (i, g) => (g > 0 ? Math.atan2(-T[i][1], T[i][0]) : Math.atan2(T[i][1], -T[i][0]));

  // how fast a quick car is: what the bend allows, no faster than it can still brake for what comes, no faster than it can have got
  const v = Array.from({ length: n }, (_, i) => Math.min(TOP, Math.sqrt(LAT / Math.max(Math.abs(Q.bend[i]), 1e-5))));
  for (let t = 0; t < 2; t++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[I(i + 1)] ** 2 + 2 * BRAKE * step(i)));
  for (let t = 0; t < 2; t++) for (let i = 0; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[I(i - 1)] ** 2 + 2 * PUSH * step(i - 1)));
  await rest();

  // a car that goes straight on from point j, seen at each cross-section ahead: see(k, metres right of the middle there, metres gone, cosine of the angle to the road there) -> false to stop
  const ahead = (j, see) => { const o = P[j], d = T[j]; for (let q = 1; q < n; q++) { const k = I(j + q); if (gone(j, k) > FAR) return; const cos = d[0] * T[k][0] + d[1] * T[k][1]; if (cos < 0.17) return;
    const t = ((P[k][0] - o[0]) * T[k][0] + (P[k][1] - o[1]) * T[k][1]) / cos, lat = (o[0] + t * d[0] - P[k][0]) * -T[k][1] + (o[1] + t * d[1] - P[k][1]) * T[k][0]; if (see(k, lat, t, cos) === false) return; } };

  // THE ROOM WANTED. After a hard stop from speed up to 90 m, at a fast bend about 45, at a slow one about 30
  const want = [new Float64Array(n).fill(S.verge), new Float64Array(n).fill(S.verge)];
  for (let j = 0; j < n; j += 2) { if (j % 128 === 0) await rest(); let off = null;
    ahead(j, (k, lat, t, cos) => { const h = half(k);
      if (!off) { if (Math.abs(lat) <= h) return true; if (cos > COS6) return false; const v2 = Math.max(HIT * HIT, v[j] * v[j] - 2 * COAST * t), ve = Math.sqrt(v2); off = { g: Math.sign(lat), t, v2, most: Math.min(28 + 62 * Math.min(1, Math.max(0, (ve - v[k]) / 45)), 1.2 * ve) }; }
      if (Math.sign(lat) !== off.g || Math.abs(lat) < h || off.v2 - 2 * SLOW * (t - off.t) <= HIT * HIT) return false;   // back on the tar, or slow enough for a wall
      const side = off.g > 0 ? 1 : 0, d = Math.min(off.most, Math.abs(lat) - h + 2); if (d > want[side][k]) want[side][k] = d; return true; }); }

  // ANOTHER LEG of the lap beside this one, on the same level: the ground between the two is shared
  const lim = [new Float64Array(n).fill(1e9), new Float64Array(n).fill(1e9)], CELL = 200, cells = new Map(), cell = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  for (let i = 0; i < n; i++) { const k = cell(P[i][0], P[i][1]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
  const near = (x, z, see) => { const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const list = cells.get(`${cx + a},${cz + b}`); if (list) for (const k of list) see(k); } };
  for (let i = 0; i < n; i++) { if (i % 64 === 0) await rest(); near(P[i][0], P[i][1], (k) => { if (Math.min(gone(i, k), gone(k, i)) < 90 || Math.abs(Q.y[k] - Q.y[i]) > 9) return; const dx = P[k][0] - P[i][0], dz = P[k][1] - P[i][1]; if (Math.abs(dx * T[i][0] + dz * T[i][1]) > 2.1) return;
    const lat = dx * -T[i][1] + dz * T[i][0], side = lat > 0 ? 1 : 0, room = (Math.abs(lat) - half(i) - half(k)) / 2 - 0.4; if (room < lim[side][i]) lim[side][i] = room; }); }

  // WHAT THE LAND GIVES: from the kerb outward in steps of 3 m, as long as the ground is a place to drive on
  const reach = [new Float64Array(n), new Float64Array(n)], why = [new Uint8Array(n), new Uint8Array(n)];
  for (let i = 0; i < n; i++) { if (i % 96 === 0) await rest(); if (bare(i) || arch(i)) continue;
    for (const side of [0, 1]) { const g = side ? 1 : -1, h = half(i), e = tarAt(Q, i, g * h);
      // outside a banked bend the earth goes up to a crest and down behind it: the wall stands on the crest, however steep the way up
      if (Q.crest && Q.crest[i] > 0.6 && Math.sign(Q.lean[i]) === g) { let top = -1e9, topAt = 0, behind = 1e9; for (let d = 6; d <= 33; d += 1.5) { const y = at(...out(i, g * (h + d))); if (y > top) { top = y; topAt = d; behind = 1e9; } else behind = Math.min(behind, y); }
        if (top > e + 0.5 && top < e + Q.crest[i] + 1.5 && behind < top - 0.25) { reach[side][i] = topAt; why[side][i] = 3; continue; } }
      const low = Math.sign(Q.lean[i]) === -g ? Math.min(0.5, 2 * Math.abs(Q.lean[i])) : 0;   // on the low side of a bank the ground lies a step under the tar: that is no lip
      const far = Math.min(want[side][i], Math.max(0, lim[side][i])) + 3; let good = 0, was = e, last = 0, top = -1e9, topAt = 0, cause = 0;
      for (let d = 1.5; ; d = d < 3 ? 3 : d + 3) { const [x, z] = out(i, g * (h + d)), y = at(x, z);
        if (y < e - 0.45 - low - 0.06 * d) { cause = 1; break; }                                   // it falls away: a fill's side, a lip
        if ((y - was) / (d - last) > 0.45 && y > e + 0.6) { cause = 2; break; }              // rock, or a cutting's side
        if (y > top) { top = y; topAt = d; } else if (top > e + 0.5 && y < top - 0.25) { cause = 3; good = topAt; break; }   // over the top of a bank: the wall stands on it
        good = d; was = y; last = d; if (d >= far) break; }
      reach[side][i] = good; why[side][i] = cause; } }

  // THE ROOM: the least of what is wanted, what another leg leaves and what the land gives; then no narrower than its neighbours' and opening no faster than FLARE
  // On the inside of a bend the room ends well short of the bend's own middle: past it a wall's line and a bed's rows would cross themselves
  const room = [0, 1].map((side) => Float64Array.from({ length: n }, (_, i) => { if (bare(i)) return NaN; if (arch(i)) return PARAPET - half(i); const r = reach[side][i], c = why[side][i], turn = Q.bend[i] * (side ? 1 : -1), inner = turn > 1e-4 ? Math.max(1.6, 0.8 / turn - half(i)) : 1e9; if (c === 2 && r < 2.2) return NaN; if (c === 3) return Math.min(r, inner, Math.max(0, lim[side][i]));
    // on the ledge round the tower the inside wall stands before the lamps at the rock's foot (areas/circuit_needle/lamps.js)
    const foot = needle && i >= needle.round - 6 && i <= needle.low - 8 && ((TOWER.x - P[i][0]) * -T[i][1] + (TOWER.z - P[i][1]) * T[i][0]) * (side ? 1 : -1) > 0 ? S.ledge : 1e9;
    const d = Math.min(want[side][i], lim[side][i], inner, foot, c ? r - 0.6 : r); return d < 1.6 ? (c === 1 && lim[side][i] > 1.6 ? 1.6 : NaN) : d; }));
  for (const D of room) { const low = D.map((d, i) => (fin(d) ? Math.min(d, ...[-2, -1, 1, 2].map((q) => D[I(i + q)]).filter(fin)) : d));
    for (let t = 0; t < 2; t++) { for (let i = 0; i < n; i++) { const a = low[I(i - 1)]; if (fin(low[i]) && fin(a)) low[i] = Math.min(low[i], a + FLARE * step(i - 1)); } for (let i = n - 1; i >= 0; i--) { const b = low[I(i + 1)]; if (fin(low[i]) && fin(b)) low[i] = Math.min(low[i], b + FLARE * step(i)); } }
    D.set(low.map((d, i) => (arch(i) ? NaN : d))); }
  // THE GATE: no wall at the one point of the lap where the back road comes in, so the wall ends a piece short of it on each side, and with it the tyres and the gravel
  const gateAt = (() => { let k = 0, d = 1e9; for (let i = 0; i < n; i++) { const e = Math.hypot(P[i][0] - GATE.at[0], P[i][1] - GATE.at[1]); if (e < d) { d = e; k = i; } } return d < 4 ? k : -1; })(), gateSide = GATE.side > 0 ? 1 : 0, gates = [], aprons = [];
  if (gateAt >= 0) { const D = room[gateSide], g = GATE.side, i = gateAt, h = half(i); D[i] = NaN;
    for (const q of [-1, 1]) { const k = I(i + q); if (fin(D[k])) { const [x, z] = out(k, g * (half(k) + D[k])); gates.push({ x, y: at(x, z), z, yaw: yawOf(i, g) }); } }
    // the paving: as wide as the road at the wall, and wider toward the tar, so a car turns on to it without leaving it; from the tar's own height to the road's
    const cols = 8, rows = 9, pos = new Float32Array(cols * rows * 3), up = (Q.y[I(i + 1)] - Q.y[I(i - 1)]) / (step(i) + step(i - 1)), [ex, ez] = out(i, g * (h + GATE.out)), far = at(ex, ez) + 0.15;
    for (let c = 0; c < cols; c++) { const d = GATE.out * c / (cols - 1), wide = GATE.half + 5.5 * Math.max(0, 1 - d / 11) ** 2, t = d / GATE.out, k = t * t * (3 - 2 * t);
      for (let r = 0; r < rows; r++) { const u = g * wide * (2 * r / (rows - 1) - 1), [x, z] = out(i, g * (h + d)), px = x + T[i][0] * u, pz = z + T[i][1] * u; pos.set([px, (tarAt(Q, i, g * h) + up * u) * (1 - k) + far * k - 0.03, pz], (r * cols + c) * 3); } }
    aprons.push({ cols, rows, pos }); }
  await rest();

  // THE WALL, in pieces of 4 m: guardrail, and concrete where it stands right at the tar for some way, and round the Needle where the ground falls away behind it, as on the arch
  const atNeedle = (i) => !!needle && i >= needle.from && i <= needle.to;
  const blocks = [], rails = [];
  for (const side of [0, 1]) { const g = side ? 1 : -1, D = room[side]; for (const [a, b] of runs(n, (i) => fin(D[i]))) { const pts = []; for (let q = a; q <= b; q++) { const i = I(q), [x, z] = out(i, g * (half(i) + D[i])); pts.push([x, z, at(x, z)]); }
    // up to the very end of the arch's parapet, which lies between two points of the lap
    const meet = (i, q) => { const k = I(i + q); if (!arch(k)) return null; const t = (Math.abs(Q.s[i] - Q.s[needle.up]) - ARCH) / Math.abs(Q.s[k] - Q.s[i]), [x0, z0] = out(i, g * PARAPET), [x1, z1] = out(k, g * PARAPET), x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; return [x, z, at(x, z)]; };
    const first = meet(I(a), -1), end = meet(I(b), 1); if (first) pts.unshift(first); if (end) pts.push(end);
    const pieces = walked(pts, S.piece), m = pieces.length; if (m < 3) continue;
    const tight = pieces.map((_, q) => { const i = I(a + Math.round((q + 0.5) / m * (b - a))); return D[i] <= S.tight || (atNeedle(i) && [0, 4, 10].some((d) => { const [x, z] = out(i, g * (half(i) + D[i])), [fx, fz] = out(i, g * (half(i) + D[i] + d)); return at(fx, fz) < at(x, z) - S.drop; })); });
    for (let q = 1; q < m; q++) if (!tight[q] && tight[q - 1]) { let e = q; while (e < m && !tight[e]) e++; if (e < m && e - q < 8) for (let k = q; k < e; k++) tight[k] = true; }
    for (let q = 0; q < m; q++) { if (!tight[q]) continue; let e = q; while (e + 1 < m && tight[e + 1]) e++; if (e - q < 5) for (let k = q; k <= e; k++) tight[k] = false; q = e; }
    pieces.forEach((piece, q) => (tight[q] ? blocks : rails).push(stand(piece, g))); await rest(); } }

  // TYRES: where a car that went straight on meets the wall at more than 20 degrees and at HARD or faster: where the room is a good deal less than it should be
  const hits = [new Uint8Array(n), new Uint8Array(n)], tyres = [];
  for (let j = 0; j < n; j += 2) { if (j % 128 === 0) await rest(); let off = null;
    ahead(j, (k, lat, t, cos) => { const h = half(k); if (!off) { if (Math.abs(lat) <= h) return true; off = { g: Math.sign(lat), t, v2: Math.max(0, v[j] * v[j] - 2 * COAST * t) }; }
      if (Math.sign(lat) !== off.g || Math.abs(lat) < h) return false; const side = off.g > 0 ? 1 : 0, D = room[side][k]; if (!fin(D) || Math.abs(lat) - h < D) return true;
      if (cos < COS20 && off.v2 - 2 * SLOW * (t - off.t) > HARD * HARD) hits[side][k] = 1; return false; }); }
  for (const side of [0, 1]) { const g = side ? 1 : -1, D = room[side], hit = (i) => fin(D[i]) && [-3, -2, -1, 0, 1, 2, 3].some((q) => hits[side][I(i + q)] && fin(D[I(i + q)]));
    if (!hits[side].some(Boolean)) continue; for (const [a, b] of runs(n, hit)) { if (b - a < 2) continue; const pts = []; for (let q = a; q <= b; q++) { const i = I(q), [x, z] = out(i, g * (half(i) + D[i] - 0.95)); pts.push([x, z, at(x, z)]); } for (const piece of walked(pts, S.pack)) tyres.push(stand(piece, g)); } }
  await rest();

  // GRAVEL in the deep rooms, from a verge's width off the kerb to a walking strip before the wall; none on a bank
  const beds = [], footprints = [];
  for (const side of [0, 1]) { const g = side ? 1 : -1, D = room[side], B = S.bed, deep = (i) => fin(D[i]) && D[i] >= B.room && why[side][i] !== 3 && !(side === gateSide && gateAt >= 0 && Math.abs(i - gateAt) < 2);
    if (!D.some((_, i) => deep(i))) continue; for (const [a, b] of runs(n, deep)) { if (b - a < 4) continue; const ix = []; for (let q = a; q <= b; q += 2) ix.push(I(q)); if (ix[ix.length - 1] !== I(b)) ix.push(I(b)); if (g < 0) ix.reverse();
      const wide = Math.max(...ix.map((i) => D[i])) - B.from - B.back, cols = Math.min(15, Math.max(3, Math.ceil(wide / 6) + 1)), pos = new Float32Array(ix.length * cols * 3); let put = null;
      ix.forEach((i, r) => { const w = D[i] - B.from - B.back; for (let c = 0; c < cols; c++) { const [x, z] = out(i, g * (half(i) + B.from + w * c / (cols - 1))); pos.set([x, at(x, z), z], (r * cols + c) * 3); }
        const [x, z] = out(i, g * (half(i) + B.from + w / 2)), rad = w / 2 + 1; if (!put || Math.hypot(x - put[0], z - put[1]) > 1.2 * Math.min(rad, put[2])) { footprints.push({ x, z, r: rad }); put = [x, z, rad]; } });
      beds.push({ cols, rows: ix.length, pos }); await rest(); } }

  // BRAKING BOARDS before every bend a car must lose LOSE m/s for, on the outside of it, counted back from where the bend begins
  const boards = [];
  for (let i = 0; i < n; i++) { if (!(v[I(i - 1)] > v[i] && v[I(i + 1)] >= v[i])) continue; let a = i; while (gone(a, i) < 700 && v[I(a - 1)] > v[a]) a = I(a - 1); if (v[a] - v[i] < LOSE) continue;
    let c = i; while (c !== a && Math.abs(Q.bend[c]) > 1 / 500) c = I(c - 1); const g = -Math.sign(Q.bend[i]) || 1, side = g > 0 ? 1 : 0, zone = gone(a, c);
    for (const m of [300, 200, 100, 50]) { if (m > 100 && m > 1.5 * zone + 60) continue; const k = pointAt(Q.s[c] - m); if (bare(k)) continue; const D = arch(k) ? PARAPET - half(k) : room[side][k], d = fin(D) ? Math.min(2.4, Math.max(0.9, D - 0.9)) : 2.4, [x, z] = out(k, g * (half(k) + d)); boards.push({ x, y: arch(k) ? tarAt(Q, k, g * half(k)) - 0.3 : at(x, z), z, yaw: Math.atan2(T[k][0], T[k][1]), n: m }); } }

  // MARSHAL POSTS, one every S.post metres or a little off it: behind the wall on the inside of a bend, where no car goes off, else on the lap's right
  const posts = [];
  for (let m = S.post / 2; m < all; m += S.post) { let found = null;
    for (const shift of [0, 20, -20, 40, -40, 60, -60]) { const i = pointAt(m + shift); if (bare(i)) continue; let turn = 0; for (let q = -15; q <= 15; q++) { const b = Q.bend[I(i + q)]; if (Math.abs(b) > Math.abs(turn)) turn = b; }
      const first = Math.abs(turn) > 1 / 400 ? Math.sign(turn) : 1;
      for (const g of [first, -first]) { const side = g > 0 ? 1 : 0, D = room[side][i]; if (!fin(D) || why[side][i] === 3 || lim[side][i] < D + 4.4) continue; const [wx, wz] = out(i, g * (half(i) + D)), [x, z] = out(i, g * (half(i) + D + 2.2)), y = at(x, z); if (Math.abs(y - at(wx, wz)) > 0.5) continue; const yaw = yawOf(i, g), c = Math.cos(yaw), s = Math.sin(yaw); if ([[-1.5, -1], [1.5, -1], [1.5, 1], [-1.5, 1]].some(([u, v]) => at(x + u * c + v * s, z - u * s + v * c) < y - 0.55)) continue; found = { x, y, z, yaw }; break; }   // no corner of its deck over a drop
      if (found) break; }
    if (found) posts.push(found); }
  await rest();

  // THE SERVICE ROAD behind the wall on the lap's right, wherever the ground carries it and no leg of the lap, its own or another, is nearer than it should be. Inside a tight bend it cuts across
  const service = [], R = S.road, ok = [];
  for (let i = 0; i < n; i++) { if (i % 64 === 0) await rest(); const D = room[1][i]; ok.push(null); if (!fin(D) || why[1][i] === 3) continue; const off = half(i) + D + R.off, [x, z] = out(i, off), y = at(x, z), [wx, wz] = out(i, half(i) + D); if (Math.abs(y - at(wx, wz)) > 0.9) continue;
    let free = true; near(x, z, (k) => { if (!free) return; const d = Math.hypot(P[k][0] - x, P[k][1] - z), own = Math.min(gone(i, k), gone(k, i)) < 90 || Math.abs(Q.y[k] - Q.y[i]) > 9; if (d < (own ? Math.min(off - 1, half(k) + 3) : half(k) + Math.max(fin(room[0][k]) ? room[0][k] : 0, fin(room[1][k]) ? room[1][k] : 0) + R.half + 2)) free = false; });
    if (free) ok[i] = [x, z, y]; }
  for (const [a, b] of runs(n, (i) => !!ok[i] || (() => { let p = i, q = i; while (!ok[I(p)] && i - p < 40) p--; while (!ok[I(q)] && q - i < 40) q++; const A = ok[I(p)], B = ok[I(q)]; return !!A && !!B && Math.hypot(A[0] - B[0], A[1] - B[1]) < 25; })())) {
    let pts = []; for (let q = a; q <= b; q++) if (ok[I(q)]) pts.push(ok[I(q)].slice()); if (pts.length < 8) continue;
    for (let t = 0; t < 4; t++) pts = pts.map((p, k) => (k === 0 || k === pts.length - 1 ? p : [(pts[k - 1][0] + 2 * p[0] + pts[k + 1][0]) / 4, (pts[k - 1][1] + 2 * p[1] + pts[k + 1][1]) / 4, p[2]]));
    // where the line itself turns back by more than 60 degrees in one step (a join inside a tight bend), the road ends and begins again: a sheet's two edges would cross there
    const pieces = walked(pts, R.each), cuts = [0]; for (let q = 1; q < pieces.length; q++) { const [a, b] = pieces[q - 1], [c, d] = pieces[q], ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1]; if (ux * vx + uz * vz < 0.5 * Math.hypot(ux, uz) * Math.hypot(vx, vz)) cuts.push(q); } cuts.push(pieces.length);
    for (let k = 0; k + 1 < cuts.length; k++) { const part = pieces.slice(cuts[k], cuts[k + 1]); if (part.length * R.each < R.least) continue; const mid = [part[0][0], ...part.map((p) => p[1])], pos = new Float32Array(mid.length * 9);
      mid.forEach((p, r) => { const A = mid[Math.max(0, r - 1)], B = mid[Math.min(mid.length - 1, r + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / l, nz = (B[0] - A[0]) / l; [-R.half, 0, R.half].forEach((o, c) => { const x = p[0] + nx * o, z = p[1] + nz * o; pos.set([x, at(x, z), z], (r * 3 + c) * 3); }); });
      service.push({ cols: 3, rows: mid.length, pos }); }
    await rest(); }

  return { blocks, rails, tyres, boards, posts, beds, service, gates, aprons, footprints, room, why, speed: v };
}
