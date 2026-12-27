// app/home/world/hub/roads_meets.js: WHERE TWO ROADS MEET, BUILT AS ONE PIECE. Both roads leave their tar and their paint out from where the meeting's outline leaves their edges, and one
// mesh fills the opening: from the big road's edge round the corner to the small road's edge, the same tar, the same white line a little in from it. The small road keeps its slant, so its
// two corners are never alike: a tight nose where it comes in sharp, a long sweep where it comes in open. Pure: told from the two roads' rows (outside/landdraw.js roadBed).
//
//   MEETS       [{ road, end, on, sharp, wide, ease }]: whose end (0 first, 1 last), the road it comes on to, the two corners' radii, m, and how much longer each eases in than a circle would
//   meetAt(road, end)          the row for that end, or undefined: hub/roads_joins.js lays no patch there
//   meetOf({ spec, road, rows, on, hostRows })     the plan: { sides, inside(x, z, pad), ownCut, hostCut, ... }     ownCut, hostCut: the rows [from, to] each road leaves out
//   meetMesh({ meet, bed, host, land, edge })      { position, normal, index, road, side, dress, from, fresh, clear, track, ... }, a number or more for each point:
//     road      as aRoad: metres off the middle told from the outline, metres along, half the width, 1          side     how far in the edge line lies, and how wide the stones are
//     from      [whose row: 0 the road's, 1 the other's; which row], for its lamps          middle    which middle line: -1 as the road has it, else as aDress has it
//     lies      for the road and for the other: [row, how far on to the next, metres off its middle, half its width], and onOther: whether it is one of the other's own rows; for the lamps' light
//               (roadside/glow.js lampsOver)
//     fresh     0..1 how much of the new tar, clear  0..1 how far the sand is kept off, track  0..1 where wheels turn: the ranks make tar of them (roadside/ring/ranks.js)
export const MEETS = [
  { road: 'the gooseneck', end: 1, on: 'the south loop', sharp: 9, wide: 75, ease: 1.25 },
  { road: 'the south loop', end: 0, on: 'rim road', sharp: 14, wide: 42, ease: 1.35 },
  // the south half of the rim loop, between walls of rock: corners a car takes slowly, as wide as the rock leaves room for
  { road: 'the rim loop, south', end: 0, on: 'the west rim', sharp: 8, wide: 17, ease: 1.3 },
  { road: 'the rim loop, south past the gap', end: 1, on: 'the south face', sharp: 9, wide: 11, ease: 1.3 },
  { road: 'the loop at the edge', end: 0, on: 'the rim loop, south', sharp: 9, wide: 14, ease: 1.3 },
  { road: 'the loop at the edge', end: 1, on: 'the rim loop, south', sharp: 9, wide: 11, ease: 1.3 },
];
export const meetAt = (road, end) => MEETS.find((q) => q.road === road && q.end === (end ? 1 : 0));

const INNER = 2.05, PAST = 0.9, BAND = 1.2, OVER = 0.6;                    // m: in from the edge, as deep as its wear goes, and so far past its line at the least, or the whole floor of the opening would be told it lies on the line; how far a middle line's strip goes to each side; how far the pieces lie over one another
const STOP = { back: 3.2, deep: 0.5, off: 0.35 }, GAP = 0.45;  // m: the stop line from the other road's edge, its width, and its end from the middle; the other's middle line is a broken one for so much of each corner, whatever it is before and after
const EASY = 0.06, DASH = 9;   // m to a metre; m from one dash of a middle line to the next (roadside/ring/kept.js)
const STONES = 1.6, SEAM = 14, ACROSS = 18, TRACK = 1.5;       // m: the stones round a corner; over how much the other road goes over to the new tar; how many points across the opening; how wide turning wheels go
const mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, held = (v, a) => Math.max(-a, Math.min(a, v));
// the nearest place on a line of rows. The line in runs of RUN pieces, each with a circle round it: a run that lies whole beyond the farthest the nearest can be is passed by (as landdraw.js nearest does)
const RUN = 16, footOf = (rows) => { const runs = []; for (let i = 0; i + 1 < rows.length; i += RUN) { const to = Math.min(rows.length - 1, i + RUN), m = rows[(i + to) >> 1]; let r = 0; for (let k = i; k <= to; k++) r = Math.max(r, Math.hypot(rows[k].x - m.x, rows[k].z - m.z)); runs.push({ i, to, x: m.x, z: m.z, r: r + 1e-6 }); }
  return (x, z) => { let best = null, most = Infinity; for (const q of runs) most = Math.min(most, Math.hypot(x - q.x, z - q.z) + q.r);
    for (const q of runs) { if (Math.hypot(x - q.x, z - q.z) - q.r > most) continue; for (let i = q.i; i < q.to; i++) { const a = rows[i], b = rows[i + 1], ux = b.x - a.x, uz = b.z - a.z, l = Math.hypot(ux, uz); if (l < 1e-9) continue; const tx = ux / l, tz = uz / l, d = Math.min(l, Math.max(0, (x - a.x) * tx + (z - a.z) * tz)), off = Math.hypot(x - a.x - tx * d, z - a.z - tz * d); if (!best || off < best.off) best = { off, s: a.s + (b.s - a.s) * d / l, v: (z - a.z) * tx - (x - a.x) * tz, tx, tz }; } } return best; }; };
const placeOn = (rows) => (s, v) => { let i = 0; while (i < rows.length - 2 && rows[i + 1].s <= s) i++; const a = rows[i], b = rows[i + 1], t = (s - a.s) / (b.s - a.s), tx = mix(a.tx, b.tx, t), tz = mix(a.tz, b.tz, t), l = Math.hypot(tx, tz); return [mix(a.x, b.x, t) - tz / l * v, mix(a.z, b.z, t) + tx / l * v, tx / l, tz / l]; };
const cubic = (a, b, c, d, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map((k) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]); });

export function meetOf({ spec, road, rows, on, hostRows }) {
  const h = road.w / 2, H = on.w / 2, q = spec.end ? rows[rows.length - 1] : rows[0], back = spec.end ? -1 : 1, far = 4 * spec.wide + 40;   // back: which way along the road leads away from the meeting
  const cutOut = (list) => { const i = list.findIndex((e) => Math.hypot(e.x - q.x, e.z - q.z) < far); let j = i; while (j + 1 < list.length && Math.hypot(list[j + 1].x - q.x, list[j + 1].z - q.z) < far) j++; return [i, j]; };
  const [o0, o1] = cutOut(rows), own = rows.slice(o0, o1 + 1), [h0, h1] = (() => { let i = 0; hostRows.forEach((e, k) => { if (Math.hypot(e.x - q.x, e.z - q.z) < Math.hypot(hostRows[i].x - q.x, hostRows[i].z - q.z)) i = k; }); let a = i, b = i; while (a > 0 && hostRows[i].s - hostRows[a].s < far) a--; while (b + 1 < hostRows.length && hostRows[b].s - hostRows[i].s < far) b++; return [a, b]; })(), theirs = hostRows.slice(h0, h1 + 1);
  const mine = footOf(own), its = footOf(theirs), onOwn = placeOn(own), onHost = placeOn(theirs), away = onOwn(q.s + back * 25, 0), out = Math.sign(its(away[0], away[1]).v), here = its(q.x, q.z), dir = [away[2] * back, away[3] * back];
  const solve = (x, z, a, b) => { for (let k = 0; k < 40; k++) { const m = mine(x, z), t = its(x, z), p = a - m.v, w = b - out * t.v, n = [-m.tz, m.tx], o = [-t.tz * out, t.tx * out], det = n[0] * o[1] - n[1] * o[0]; x += held((p * o[1] - w * n[1]) / det, 8); z += held((n[0] * w - o[0] * p) / det, 8); } return [x, z]; };
  const corners = [1, -1].map((w) => { const way = [here.tx * w, here.tz * w], e = Math.sign(-dir[1] * back * way[0] + dir[0] * back * way[1]), inner = Math.acos(held(way[0] * dir[0] + way[1] * dir[1], 1)), turn = Math.PI - inner, R = inner < Math.PI / 2 ? spec.sharp : spec.wide, T = R * Math.tan(turn / 2) * spec.ease, c = Math.min(0.72, 4 / 3 * Math.tan(turn / 4) / Math.tan(turn / 2) * 1.08);
    const X = solve(q.x + dir[0] * H + way[0] * h, q.z + dir[1] * H + way[1] * h, e * h, H); if (!X.every(Number.isFinite) || Math.abs(mine(...X).v - e * h) > 0.05) throw new Error(`${road.name}: no corner where it meets ${on.name}`);
    return { w, e, inner, R, T, c, sOwn: mine(...X).s + back * T, sHost: its(...X).s + w * T }; });
  // both roads stop at a row of their own, so the piece begins on that row's very points
  const reach = Math.max(...corners.map((c) => (c.sOwn - q.s) * back)) + 0.5, iOwn = (() => { let i = spec.end ? rows.length - 1 : 0; while ((rows[i].s - q.s) * back < reach || Math.abs(rows[i].s / DASH - Math.floor(rows[i].s / DASH) - 0.5) > 0.2) i += back; return i; })();   // and between two dashes
  const iHost = corners.map((c) => { let i = hostRows.findIndex((e) => e.s >= c.sHost); if (c.w < 0) i--; if (Math.abs(hostRows[i].s - c.sHost) < 0.5) i += c.w; return i; });
  const sides = corners.map((c, k) => { const line = [], put = (x, z, nx, nz, share, row) => line.push({ x, z, into: [nx, nz], share, row }), sHost = (d) => c.sHost - c.w * d;
    for (let i = iOwn; (rows[i].s - c.sOwn) * back > 0.2; i -= back) { const r = rows[i]; put(r.x - r.tz * c.e * h, r.z + r.tx * c.e * h, r.tz * c.e, -r.tx * c.e, 0, i); }
    const A = onOwn(c.sOwn, c.e * h), B = onHost(c.sHost, out * H), X = Math.hypot(...solve(A[0], A[1], c.e * h, H).map((v, i) => v - A[i])), Y = c.T, arc = cubic(A, [A[0] - A[2] * back * X * c.c, A[1] - A[3] * back * X * c.c], [B[0] - B[2] * c.w * Y * c.c, B[1] - B[3] * c.w * Y * c.c], B, Math.ceil(c.T * 1.6)), n = arc.length - 1;
    arc.forEach((p, i) => { const a = i ? arc[i - 1] : [2 * p[0] - arc[1][0], 2 * p[1] - arc[1][1]], b = i < n ? arc[i + 1] : [2 * p[0] - arc[n - 1][0], 2 * p[1] - arc[n - 1][1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], z = c.e * back; put(p[0], p[1], -t[1] * z, t[0] * z, ss(0, 1, i / n)); });
    for (let i = hostRows.findIndex((e) => e.s >= c.sHost) - (c.w < 0 ? 1 : 0); c.w > 0 ? i <= iHost[k] : i >= iHost[k]; i += c.w) { const r = hostRows[i]; if (Math.abs(r.s - c.sHost) > 0.2 || i === iHost[k]) put(r.x - r.tz * out * H, r.z + r.tx * out * H, r.tz * out, -r.tx * out, 1, i); }
    return line; });
  // toward the tar: checked once, on the first point, whose way in must lead to the road's own middle
  sides.forEach((line, k) => { const at = line.find((e) => e.share > 0.4 && e.share < 0.6), heart = onHost(here.s, out * H); if ((heart[0] - at.x) * at.into[0] + (heart[1] - at.z) * at.into[1] < 0) line.forEach((e) => { if (e.row === undefined) e.into = e.into.map((v) => -v); }); corners[k].line = line; });
  // the outline: down the one corner, along the other road's middle and up the other. Straight across, where that road bends, a strip of the opening lay outside it, and marker posts stood there on the tar
  const across = []; for (let i = iHost[0]; i !== iHost[1]; i += Math.sign(iHost[1] - iHost[0])) across.push(hostRows[i]);
  const ring = [...sides[0], ...across, ...[...sides[1]].reverse()], off = (x, z) => { let d = Infinity; for (const l of sides) for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], ux = b.x - a.x, uz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz || 1))); d = Math.min(d, Math.hypot(x - a.x - ux * t, z - a.z - uz * t)); } return d; };
  const box = [Math.min(...ring.map((e) => e.x)), Math.max(...ring.map((e) => e.x)), Math.min(...ring.map((e) => e.z)), Math.max(...ring.map((e) => e.z))];
  const inside = (x, z, pad = 0) => { if (x < box[0] - pad || x > box[1] + pad || z < box[2] - pad || z > box[3] + pad) return false; let is = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) is = !is; } return is || (pad > 0 && off(x, z) < pad); };
  let stop = q.s; while (out * its(...onOwn(stop, 0)).v < H + STOP.back) stop += back * 0.1;
  const gap = corners.map((c) => (Math.floor((c.sHost - c.w * c.T * (1 - GAP)) / DASH) + 0.5) * DASH).sort((a, b) => a - b);
  // where wheels turn: between each lane of the road and the lane of the other it turns into or out of, both ways
  const tracks = corners.flatMap((c) => [1, -1].map((z) => { const s = onOwn(stop + back * 22, z * h * 0.5), m = onHost(its(...onOwn(stop, 0)).s + c.w * (c.T + 8), z * out * c.w * H * 0.4), x = onOwn(stop - back * 2, z * h * 0.4); return cubic(s, s.slice(0, 2).map((v, i) => mix(v, x[i], 0.75)), m.slice(0, 2).map((v, i) => mix(v, x[i], 0.6)), m, 24); }));
  return { spec, road, on, h, H, back, out, corners, sides, ring, inside, mine, its, onOwn, onHost, stop, gap, tracks, ownCut: spec.end ? [iOwn, rows.length - 1] : [0, iOwn], hostCut: [Math.min(...iHost), Math.max(...iHost)], iOwn, rows, hostRows };
}

export function meetMesh({ meet, bed, host, land, edge }) {
  const { road, on, h, H, back, out, sides, mine, its, onOwn, stop, gap, tracks, ownCut, hostCut, iOwn, rows, hostRows } = meet, g = road.gravel || 0, G = on.gravel || 0, sh = road.shoulder || 0.35, SH = on.shoulder || 0.35;
  const P = [], N = [], lies = [[], []], onOther = [], roadAt = [], side = [], middle = [], from = [], fresh = [], clear = [], track = [], index = [], low = new Set(), sEnds = hostCut.map((i) => hostRows[i].s), sOwn = rows[iOwn].s;
  // on either road its own height; between them the nearer edge counts for more
  const top = (x, z) => { const m = mine(x, z), t = its(x, z), a = Math.max(0, Math.abs(m.v) - h), b = Math.max(0, out * t.v - H), y = host.height(t.s, held(t.v, H)); return b === 0 ? y : a === 0 ? bed.height(m.s, m.v) : (bed.height(m.s, held(m.v, h)) * b + y * a) / (a + b); };
  const slope = (x, z) => { const k = 0.5; return [top(x - k, z) - top(x + k, z), 2 * k, top(x, z - k) - top(x, z + k)]; }, rowNear = (list, s) => { let a = 0, b = list.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (list[m].s <= s) a = m; else b = m; } return s - list[a].s < list[b].s - s ? a : b; };
  const turned = (x, z) => { let d = Infinity; for (const l of tracks) for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))); d = Math.min(d, Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t)); } return ss(TRACK, 0.2, d); };
  const rowAt = (list, s) => { let a = 0, b = list.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (list[m].s <= s) a = m; else b = m; } return [a, Math.min(1, Math.max(0, (s - list[a].s) / (list[b].s - list[a].s)))]; };
  // one point. v: metres off the middle as the look reads them; half: the half width it is told against
  const put = ({ x, z, y, n, v, half, shoulder, stones, mid = 0, whose = null }) => { const t = its(x, z), m = mine(x, z), l = Math.hypot(...n), past = Math.min(t.s - sEnds[0], sEnds[1] - t.s), nearHost = ss(H + 1, H - 1, Math.abs(t.v)), k = whose === null ? (nearHost > 0.5 ? 1 : 0) : whose;
    P.push(x, y, z); N.push(n[0] / l, n[1] / l, n[2] / l); roadAt.push(v, k ? t.s : m.s, half, 1); lies[0].push([...rowAt(rows, m.s), m.v, h]); lies[1].push([...rowAt(hostRows, t.s), t.v, H]); onOther.push(whose === 1); side.push(shoulder, stones); middle.push(mid); from.push([k, k ? rowNear(hostRows, t.s) : rowNear(rows, m.s)]);
    // on the other road the new tar comes in from its ends and thins out toward its far side; on the small road it begins at a joint
    fresh.push(mix(1, ss(0, SEAM, past) * ss(-H, H, out * t.v), nearHost)); clear.push(Math.min(mix(1, ss(0, SEAM, past), nearHost), mix(ss(0, SEAM, Math.abs(m.s - sOwn)), 1, nearHost))); track.push(turned(x, z)); return P.length / 3 - 1; };
  const face = (a, b, c) => { const up = (P[3 * b + 2] - P[3 * a + 2]) * (P[3 * c] - P[3 * a]) - (P[3 * b] - P[3 * a]) * (P[3 * c + 2] - P[3 * a + 2]); if (Math.abs(up) > 1e-9) index.push(...(up > 0 ? [a, b, c] : [a, c, b])); }, sheet = (first, n, many) => { for (let i = 0; i + 1 < many; i++) for (let c = 0; c + 1 < n; c++) { const a = first + i * n + c; face(a, a + 1, a + n); face(a + 1, a + n + 1, a + n); } };

  // 1. the opening: from the outline in to the two middles. Rays from an outline that bulges toward the tar never cross. One goes to where the middles meet, or a wedge is left open there
  sides.forEach((line, k) => { const e = meet.corners[k].e, ends = (p, deep) => { let d = deep; for (; d < 90; d += 0.2) { const x = p.x + p.into[0] * d, z = p.z + p.into[1] * d; if (out * its(x, z).v < OVER || e * mine(x, z).v < -2 * OVER) break; } return d; }, COLS = 4 + ACROSS, first = P.length / 3;
    for (const p of line) { const shoulder = mix(sh, SH, p.share), deep = Math.max(INNER, shoulder + PAST), most = ends(p, deep), half = mix(h, H, p.share), stones = p.row === undefined ? mix(mix(g, G, p.share), STONES, Math.min(1, 6 * Math.min(p.share, 1 - p.share))) : p.share ? G : g;
      for (let c = 0; c < COLS; c++) { const d = c < 4 ? [-edge, -stones, 0, deep][c] : deep + (most - deep) * (c - 3) / ACROSS, x = p.x + p.into[0] * d, z = p.z + p.into[1] * d, rim = c === 0, y = rim ? land.at(x, z) : top(x, z) + Math.min(0, d) / 10; const i = put({ x, z, y, n: rim ? land.normalAt(x, z, 4) : slope(x, z), v: half - Math.min(deep, d), half, shoulder, stones }); if (rim) low.add(i); } }
    sheet(first, COLS, line.length); });
  // each road has its own surface over its own width, to within the edge line of the corner beside it: how far it has one at a place along it, on that corner's side. At a joint the meeting is as wide as the road and no wider
  const open = (foot, sign, wide, joints, own) => (d) => { if (joints.some((s) => Math.abs(s - d) < 0.01)) return 0; let best = Infinity; for (const [k, line] of sides.entries()) { if (own && meet.corners[k].e !== sign) continue; for (let i = 0; i + 1 < line.length; i++) { const a = foot(line[i].x, line[i].z), b = foot(line[i + 1].x, line[i + 1].z); if ((a.s - d) * (b.s - d) > 0 || a.s === b.s) continue; const u = (d - a.s) / (b.s - a.s); best = Math.min(best, mix(a.v, b.v, u) * sign - wide); } } return best; };
  const deepOf = (line) => Math.max(INNER, line + PAST), DEEP = deepOf(SH), deepOwn = deepOf(sh), hostOpen = open(its, out, H, sEnds, false), ownOpen = [1, -1].map((e) => open(mine, e, h, [sOwn], true)), limit = (o, wide, deep) => wide + Math.min(0, o - deep);
  // 2. the other road's far side, its middle line and its near side, on its own rows; the line runs on past the opening, broken, so it may be crossed
  { const cols = [-H - edge, -H - G, -H, -H + INNER, -BAND, 0, BAND, Infinity], first = P.length / 3; for (let i = hostCut[0]; i <= hostCut[1]; i++) { const r = hostRows[i], most = limit(hostOpen(r.s), H, DEEP); for (const c of cols) { const v = Math.min(c, most) * out, x = r.x - r.tz * v, z = r.z + r.tx * v, y = host.height(r.s, held(v, H + edge)); put({ x, z, y, n: slope(x, z), v: Math.min(v * out, H - DEEP) * out, half: H, shoulder: SH, stones: G, mid: r.s > gap[0] && r.s < gap[1] ? 1 : -1, whose: 1 }); } } sheet(first, cols.length, hostCut[1] - hostCut[0] + 1); }
  // 3. the road's own width, and its middle line, two lines side by side and unbroken, from the joint to where one stops
  const strip = (s0, s1, cols, how) => { const n = Math.max(1, Math.ceil(Math.abs(s1 - s0) / 2)), first = P.length / 3; for (let i = 0; i <= n; i++) for (const v of cols) { const [x, z] = onOwn(mix(s0, s1, i / n), v); put({ x, z, y: top(x, z), n: slope(x, z), v, half: h, shoulder: sh, stones: g, whose: 0, ...how }); } sheet(first, cols.length, n + 1); };
  { const n = Math.max(1, Math.ceil(Math.abs(sOwn - stop) / 2)), first = P.length / 3; for (let i = 0; i <= n; i++) { const d = mix(sOwn, stop, i / n), [right, left] = ownOpen.map((f) => limit(f(d), h, deepOwn)); for (const v of [-left, -BAND, 0, BAND, right]) { const [x, z] = onOwn(d, v); put({ x, z, y: top(x, z), n: slope(x, z), v: held(v, h - deepOwn), half: h, shoulder: sh, stones: g, whose: 0, mid: 2 }); } } sheet(first, 5, n + 1); }
  // 4. the stop line, over the lane that waits: they drive on the right. It lies where the look has the middle of an edge line, so it is white all over
  strip(stop, stop + back * STOP.deep, back < 0 ? [STOP.off, h - sh] : [sh - h, -STOP.off], { v: h - sh });

  // where the land stands over the tar, its points are raised by as much, as a road's are, and the tar round them with them: laid over a hump at so little a slope that no wheel feels an
  // edge. Not for the stones beside it: sand may lie on those
  const tarred = (j) => Math.abs(roadAt[4 * j]) <= roadAt[4 * j + 2] + 1e-6, lift = new Float32Array(P.length / 3); for (let i = 0; i < index.length; i += 3) { const t = [index[i], index[i + 1], index[i + 2]]; let most = 0; if (!t.every(tarred)) continue;
    for (const w of [[1 / 3, 1 / 3, 1 / 3], [0.7, 0.15, 0.15], [0.15, 0.7, 0.15], [0.15, 0.15, 0.7]]) { const at = (k) => t.reduce((a, j, m) => a + w[m] * P[3 * j + k], 0); most = Math.max(most, land.at(at(0), at(2)) - at(1)); } for (const j of t) lift[j] = Math.max(lift[j], most); }
  const flat = Float32Array.from(P), humps = [...lift.keys()].filter((i) => lift[i] > 0.02); for (let i = 0; i < lift.length; i++) if (!low.has(i)) for (const j of humps) lift[i] = Math.max(lift[i], lift[j] - EASY * Math.hypot(P[3 * i] - P[3 * j], P[3 * i + 2] - P[3 * j + 2])); lift.forEach((d, i) => { P[3 * i + 1] += d; });
  return { position: new Float32Array(P), normal: new Float32Array(N), index, road: new Float32Array(roadAt), side: new Float32Array(side), middle, from, lies, onOther, fresh, clear, track, lift, flat };
}

// (x, z, pad) -> whether a meeting's tar lies there or within pad m: nothing stands or grows in one. From the lines alone
const lineRows = (road) => { let s = 0; const p = road.p; return p.map(([x, z], i) => { if (i) s += Math.hypot(x - p[i - 1][0], z - p[i - 1][1]); const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { s, x, z, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l }; }); }, told = new WeakMap();
export function meetsIn(roads) {
  if (told.has(roads)) return told.get(roads); const by = (name) => roads.find((r) => r.name === name), all = MEETS.flatMap((spec) => { const road = by(spec.road), on = by(spec.on); return road && on ? [meetOf({ spec, road, rows: lineRows(road), on, hostRows: lineRows(on) })] : []; });
  const inside = (x, z, pad = 0) => all.some((m) => m.inside(x, z, pad)); told.set(roads, inside); return inside;
}
