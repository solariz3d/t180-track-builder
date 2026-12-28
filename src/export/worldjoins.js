// worldjoins.js: WHERE THE WORLD'S ROADS MEET, ONE SURFACE. The hub paints its roads one over the other, in an order, and a shader hides what has given way. The game has neither: two roads at one height win by turns, and scraps of
// the lower one's lines show. Here the roads are made one surface before anything is written. Pure: from the numbers the desert keeps.
//
//   joined(roads)      roads: worldwhole.js openWhole's, [earth, paved], each { beds, lengths }. -> the same shape, plus verge: [{ lengths }, { lengths }], the sand beside each road's tar, for a wheel to stand on; and
//                      met: [{ over, under, area, step, at }], every pair that lay over one another, m2, the most their heights differed there and where. The given roads are not changed
//   clearOfTar(pieces, joined, { over, lift })   a place's pieces, their floors cut at the edge of the tar that lies on them
//   withApron(meshes, square, down)   a road cut in squares, each square's edge inside the road closed downward
//
// WHO IS SEEN. Tar over earth, so that a road's line runs straight past a track; else the one the hub paints last. A road that gives way to another reaches SEEN metres on to it, over the line at its edge, and no farther (ranks.js gives).
// Where a yard of trodden earth comes to the tar, the tar has no edge line (lineStops).
// WHO KEEPS ITS HEIGHT. The road one drives along: the one painted first. What comes on to it is laid at its height there and goes back to its own over EASE metres. Of earth and tar the tar.
// Then what lies under is cut away along the outline of what lies over it, and a point on another's edge becomes that one's point too, so no light comes through.
'use strict';
const SEEN = 0.5, CLEAR = 0.9;      // m: how far a road that gives way still lies on the other; from where on it has its lines (ranks.js linesOn)
const FINE = 1.5;                    // m
const EASE = 8, LEVEL = 0.6;        // m: over which a height goes back to its own; what lies farther over or under is another road's bridge
const CELL = 8, THIN = 1e-5, EPS = 1e-4;   // m, m2, m
const PARTS = [['position', 3], ['normal', 3], ['aRoad', 4], ['aRank', 4], ['aDress', 4], ['aLift', 1]], WIDTH = 19, AT = { across: 6, along: 7, half: 8, rank: 12, middle: 14 }, MISSING = { '3,2': 6, '5,0': 1 };   // a point is one row of numbers
const STRIP = 0.8, ASKED = 0.25;     // the share of a road's half from where on out its edge line lies (worldroads.js INSIDE); m: how close the places are at which its edge is asked for a yard
const CIRCLES = new Set(['round the fountain', 'the round place']), DRIVE = 7, GATE = 0.03;   // m: half the drive's width (outside/network.js DRIVE.w); how much higher than the hub's lane it is laid at its first point, both lifted as worldwrite.js lifts them

// a coordinate as a name: two points are one where they have the same (and 0 has one name, not two)
const same = (v, per) => Math.round(v * per) + 0;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), smooth = (t) => t * t * (3 - 2 * t);
// a polygon cut by a number that is told of each point: what is not under 0, and what is
function part(poly, f) {
  const d = poly.map(f), yes = [], no = []; if (d.every((v) => v >= -EPS)) return [poly, []]; if (d.every((v) => v <= EPS)) return [[], poly];
  poly.forEach((p, i) => { const j = (i + 1) % poly.length, a = d[i], b = d[j]; if (a >= -EPS) yes.push(p); if (a <= EPS) no.push(p); if ((a > EPS && b < -EPS) || (a < -EPS && b > EPS)) { const [lo, hi, t] = i < j ? [p, poly[j], a / (a - b)] : [poly[j], p, b / (b - a)], q = mix(lo, hi, t); yes.push(q); no.push(q); } }); return [yes, no];
}
const areaOf = (p) => { let s = 0; for (let i = 2; i < p.length; i++) s += (p[i - 1][0] - p[0][0]) * (p[i][2] - p[0][2]) - (p[i][0] - p[0][0]) * (p[i - 1][2] - p[0][2]); return Math.abs(s) / 2; };
// the height of a triangle's plane at x, z
const planeAt = ([a, b, c], x, z) => { const ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2], d = ux * vz - vx * uz, px = x - a[0], pz = z - a[2]; return a[1] + ((px * vz - vx * pz) * (b[1] - a[1]) + (ux * pz - px * uz) * (c[1] - a[1])) / d; };
const within = ([a, b, c], x, z, by = 1e-3) => { const w = Math.sign((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])); return [[a, b], [b, c], [c, a]].every(([p, q]) => { const ex = q[0] - p[0], ez = q[2] - p[2]; return w * (ex * (z - p[2]) - ez * (x - p[0])) >= -by * Math.hypot(ex, ez); }); };

// what is laid, by squares: which triangles may lie at a place
function squares() {
  const map = new Map(), key = (i, j) => i * 65536 + j, each = (t, f) => { const xs = t.map((p) => p[0]), zs = t.map((p) => p[2]); for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) f(key(i, j)); };
  return { add(t, of) { each(t, (k) => { let l = map.get(k); if (!l) map.set(k, l = []); l.push({ t, of }); }); }, near(t) { const s = new Set(); each(t, (k) => { for (const e of map.get(k) || []) s.add(e); }); return s; }, at: (x, z) => map.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || [] };
}

// a mouth's triangles are long, and the road they come to lie on is not flat: cut until no side is over FINE. A side is cut or not by its own length, so two that share it still do
function finer(tris) { const out = [], todo = [...tris], long = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]); while (todo.length) { const t = todo.pop(), l = [0, 1, 2].map((k) => long(t[k], t[(k + 1) % 3])), k = l.indexOf(Math.max(...l)); if (l[k] <= FINE) { out.push(t); continue; } const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], m = a[0] < b[0] || (a[0] === b[0] && a[2] < b[2]) ? mix(a, b, 0.5) : mix(b, a, 0.5); todo.push([a, m, c], [m, b, c]); } return out; }

// a triangle less the triangles in `can` that lie on it: the polygons that are left. level(d): is one that lies d metres over it at its middle one to give way to
const nearIt = (d) => Math.abs(d) <= LEVEL;
function cutBy(t, mine, can, tell, level = nearIt) { let left = [t]; for (const { t: b, of } of can) { if (of === mine) continue; if (Math.max(b[0][1], b[1][1], b[2][1]) < Math.min(t[0][1], t[1][1], t[2][1]) - LEVEL || Math.min(b[0][1], b[1][1], b[2][1]) > Math.max(t[0][1], t[1][1], t[2][1]) + LEVEL) continue;
      const w = Math.sign((b[1][0] - b[0][0]) * (b[2][2] - b[0][2]) - (b[2][0] - b[0][0]) * (b[1][2] - b[0][2])), edges = [[b[0], b[1]], [b[1], b[2]], [b[2], b[0]]].map(([p, q]) => { const l = Math.hypot(q[0] - p[0], q[2] - p[2]), ex = w * (q[0] - p[0]) / l, ez = w * (q[2] - p[2]) / l; return (v) => ex * (v[2] - p[2]) - ez * (v[0] - p[0]); }), next = [];
      for (const poly of left) { let rest = poly; const out = []; for (const e of edges) { const [inside, outside] = part(rest, e); if (areaOf(outside) > THIN) out.push(outside); rest = inside; if (rest.length < 3 || areaOf(rest) <= THIN) { rest = []; break; } }
        if (!rest.length) { next.push(poly); continue; } const mid = rest.reduce((s, p) => [s[0] + p[0] / rest.length, s[1] + p[1] / rest.length, s[2] + p[2] / rest.length], [0, 0, 0]), d = planeAt(b, mid[0], mid[2]) - mid[1]; if (!level(d)) { next.push(poly); continue; } if (tell) tell(of, areaOf(rest), d, mid); next.push(...out); }
      left = next; if (!left.length) break; } return left; }

function open(length, paved) {   // a length's triangles, cut to what the hub shows of them: { tar, verge, spare }, each [triangle of rows]. spare: tar that has given way. It lies under all, so it shows only where nothing else came to lie
  const src = PARTS.map(([k, w]) => (length.attributes[k] ? [length.attributes[k][0], w] : [null, w])), rows = [], row = (q) => rows[q] || (rows[q] = src.flatMap(([a, w], i) => Array.from({ length: w }, (_, c) => (a ? a[w * q + c] : MISSING[`${i},${c}`] || 0)))), tar = [], verge = [], spare = [], I = length.index;
  const fan = (to, p) => { for (let i = 2; i < p.length; i++) { const t = [p[0], p[i - 1], p[i]]; if (areaOf(t) > THIN) to.push(t); } };
  for (let t = 0; t < I.length; t += 3) { let p = [row(I[t]), row(I[t + 1]), row(I[t + 2])];
    if (p.every((q) => Math.abs(q[AT.across]) <= (q[AT.half] || 1) + EPS)) { /* all of it is tar */ } else for (const side of [1, -1]) { const [on, off] = part(p, (q) => (q[AT.half] || 1) - side * q[AT.across]); fan(verge, off); p = on; if (!p.length) break; }
    if (!p.length) continue; if (!paved) { fan(tar, p); continue; }
    const [seen, gone] = part(p, (q) => q[AT.rank] + SEEN); fan(spare, gone); if (!seen.length) continue; const [clear, bare] = part(seen, (q) => q[AT.rank] - CLEAR); fan(tar, clear); fan(tar, bare); }
  return length.data.mouth ? { tar: finer(tar), verge: finer(verge), spare } : { tar, verge, spare };
}

function shut(tris, { name, order, data }, paved) {   // rows back to a length; one point where two are the same
  const ids = new Map(), out = [], index = []; for (const t of tris) for (const p of t) { const k = p.map((v) => Math.fround(v)).join(); let id = ids.get(k); if (id === undefined) { ids.set(k, id = out.length); out.push(p); } index.push(id); }
  let at = 0; const attributes = {}; for (const [k, w] of PARTS) { if ((paved || k !== 'aRank') && (k !== 'aLift' || data.yard)) { const a = new Float32Array(out.length * w); out.forEach((p, i) => { for (let c = 0; c < w; c++) a[w * i + c] = p[at + c]; }); attributes[k] = [a, w]; } at += w; }
  return { name, order, data, attributes, index: Uint32Array.from(index), joined: true };
}

// TRODDEN EARTH AT A ROAD. The hub lays such a yard over the tar's edge and its line; here tar lies over earth and the line would run on across the mouth. So where the yard comes to the edge the strip with the line in it has none
function lineStops(all) {
  const net = squares(); let any = false; for (const l of all) if (!l.paved && l.length.data.yard) for (const t of l.tar) { net.add(t, l); any = true; } if (!any) return;
  const roads = all.filter((l) => l.paved && !l.length.data.yard), lies = (p) => net.at(p[0], p[2]).some(({ t }) => within(t, p[0], p[2]) && Math.abs(planeAt(t, p[0], p[2]) - p[1]) < LEVEL), found = new Map();
  for (const l of roads) for (const t of l.tar) if (net.near(t).size) for (let k = 0; k < 3; k++) for (const side of [1, -1]) { const a = t[k], b = t[(k + 1) % 3]; if ([a, b].some((q) => Math.abs(side * q[AT.across] - (q[AT.half] || 1)) > 1e-3)) continue;
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / ASKED)), id = `${side}|${l.road}`; for (let i = 0; i <= n; i++) { const p = mix(a, b, i / n); if (!lies(p)) continue; if (!found.has(id)) found.set(id, []); found.get(id).push(p[AT.along]); } }
  // from where to where along the road
  const mouths = new Map(); for (const [id, l] of found) { l.sort((a, b) => a - b); const out = []; for (const s of l) { const e = out[out.length - 1]; if (e && s - e[1] <= 4 * ASKED) e[1] = s; else out.push([s, s]); } mouths.set(id, out.filter(([a, b]) => b > a)); }
  for (const l of roads) for (const side of [1, -1]) for (const [from, to] of mouths.get(`${side}|${l.road}`) || []) l.tar = l.tar.flatMap((t) => {
    const [strip, inner] = part(t, (q) => side * q[AT.across] - STRIP * (q[AT.half] || 1)), [past, before] = part(strip, (q) => q[AT.along] - from), [mouth, after] = part(past, (q) => to - q[AT.along]); if (mouth.length < 3 || areaOf(mouth) <= THIN) return [t];
    return [inner, before, after, mouth.map((p) => { const q = p.slice(); q[AT.rank] = 0; return q; })].flatMap((p) => p.flatMap((_, i) => (i > 1 && areaOf([p[0], p[i - 1], p[i]]) > THIN ? [[p[0], p[i - 1], p[i]]] : []))); });
}

function joined(roads) {
  const all = roads.flatMap(({ lengths }, paved) => lengths.map((length, i) => ({ length, i, paved: !!paved, road: `${paved}:${length.data.mouth ? length.name : length.data.road}`, order: length.order, ...open(length, !!paved) })));
  // the kept roads' line runs along the edge of all of them taken as one (kept.js `edge`): a circle has none where the drive comes in. And no line down its middle
  const drive = roads[1].beds && roads[1].beds.get('the drive'); if (drive) for (const l of all) if (l.paved && CIRCLES.has(l.length.data.road)) l.tar = l.tar.flatMap((t) => {
    const bare = (p) => { let d = Infinity; for (let i = 1; i < drive.x.length; i++) { const ux = drive.x[i] - drive.x[i - 1], uz = drive.z[i] - drive.z[i - 1], s = Math.max(0, Math.min(1, ((p[0] - drive.x[i - 1]) * ux + (p[2] - drive.z[i - 1]) * uz) / (ux * ux + uz * uz || 1))); d = Math.min(d, Math.hypot(p[0] - drive.x[i - 1] - s * ux, p[2] - drive.z[i - 1] - s * uz)); } return d - DRIVE; };
    return part(t, bare).flatMap((poly, inside) => poly.map((p) => { const q = p.slice(); q[AT.rank] = inside ? 0 : q[AT.rank]; q[AT.middle] = 0; return q; }).flatMap((_, i, p) => (i > 1 && areaOf([p[0], p[i - 1], p[i]]) > THIN ? [[p[0], p[i - 1], p[i]]] : []))); });
  lineStops(all);
  // seen: from what lies under all to what lies over all. held: from who keeps its height to who takes the other's
  const seen = [...all].sort((a, b) => a.paved - b.paved || a.order - b.order || a.i - b.i), held = [...all].sort((a, b) => b.paved - a.paved || a.order - b.order || a.i - b.i), rank = new Map(seen.map((l, i) => [l, i])), met = new Map();

  // ---- the heights ----
  const laid = squares(), byRoad = new Map(); for (const l of held) { if (!byRoad.has(l.road)) byRoad.set(l.road, []); byRoad.get(l.road).push(l); }
  for (const [road, list] of byRoad) { const points = new Map(), key = (p) => `${same(p[0], 1e4)},${same(p[2], 1e4)},${same(p[1], 1e3)}`, on = squares(), done = [];
    for (const l of list) for (const kind of ['tar', 'verge', 'spare']) for (const t of l[kind]) for (const p of t) { const k = key(p); let e = points.get(k); if (!e) points.set(k, e = { x: p[0], y: p[1], z: p[2], of: [], tar: false }); e.of.push(p); if (kind === 'tar') e.tar = true; }
    for (const e of points.values()) { let by = null; for (const q of laid.at(e.x, e.z)) if (within(q.t, e.x, e.z)) { const d = planeAt(q.t, e.x, e.z) - e.y; if (Math.abs(d) < LEVEL && (by === null || Math.abs(d) < Math.abs(by))) by = d; } if (by !== null) { e.by = by; done.push(e); } }
    if (done.length) { const S = EASE, map = new Map(), k2 = (i, j) => i * 65536 + j; for (const e of done) { const k = k2(Math.floor(e.x / S), Math.floor(e.z / S)); if (!map.has(k)) map.set(k, []); map.get(k).push(e); }
      for (const e of points.values()) { let by = e.by; if (by === undefined) { let near = EASE, d = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of map.get(k2(Math.floor(e.x / S) + i, Math.floor(e.z / S) + j)) || []) { const m = Math.hypot(q.x - e.x, q.z - e.z); if (m < near && Math.abs(q.y - e.y) < 2) { near = m; d = q.by; } } by = d * smooth(1 - near / EASE); }
        if (by) for (const p of new Set(e.of)) p[1] = e.y + by; } }
    for (const l of list) for (const t of l.tar) laid.add(t, l); }

  // the drive begins on the hub's own lane, which lies GATE metres lower: it goes down to it
  if (drive) { const x = drive.x[0], z = drive.z[0], seenOne = new Set(); for (const l of all) if (l.length.data.road === 'the drive') for (const kind of ['tar', 'verge', 'spare']) for (const t of l[kind]) for (const p of t) { const d = Math.max(0, ((p[0] - x) * (drive.x[1] - x) + (p[2] - z) * (drive.z[1] - z)) / Math.hypot(drive.x[1] - x, drive.z[1] - z)); if (d < EASE && !seenOne.has(p)) { seenOne.add(p); p[1] -= GATE * smooth(1 - d / EASE); } } }

  // ---- what lies under is cut away ----
  const over = squares(), top = [...seen].reverse();
  // a mouth folds over itself: its corners are fans that cross. Of its own triangles too the one painted last is seen
  const cutAll = (l, kind) => { const out = [], folds = !!l.length.data.mouth, mine = folds ? null : l, lay = (t) => { out.push(t); over.add(t, l); }; for (const t of folds ? [...l[kind]].reverse() : l[kind]) { const can = over.near(t); if (!can.size) { lay(t); continue; } const left = cutBy(t, mine, can, kind === 'tar' && ((of, area, d, at) => { if (of === l) return; const k = `${of.road}|${l.road}`; let m = met.get(k); if (!m) met.set(k, m = { over: of.road, under: l.road, area: 0, step: 0, at: at.map((v) => +v.toFixed(1)) }); m.area += area; m.step = Math.max(m.step, Math.abs(d)); }));
      if (left.length === 1 && left[0] === t) { lay(t); continue; }
      for (const poly of left) for (let i = 2; i < poly.length; i++) { const q = [poly[0], poly[i - 1], poly[i]]; if (areaOf(q) > THIN) lay(q.map((p) => { for (const e of can) if (e.of !== mine && within(e.t, p[0], p[2])) { const y = planeAt(e.t, p[0], p[2]); if (Math.abs(y - p[1]) < LEVEL) { const r = p.slice(); r[1] = y; return r; } } return p; })); } }
    l[kind] = out; };
  for (const l of top) cutAll(l, 'tar');
  for (const l of top) { cutAll(l, 'spare'); l.tar.push(...l.spare); }
  for (const l of top) cutAll(l, 'verge');
  stitch(all, over);
  const give = (kind) => [0, 1].map((k) => ({ beds: roads[k].beds, lengths: all.filter((l) => +l.paved === k && l[kind].length).map((l) => shut(l[kind], l.length, l.paved)) }));
  return Object.assign(give('tar'), { verge: give('verge'), met: [...met.values()].sort((a, b) => b.area - a.area), rank });
}

// a point that lies on another triangle's edge is made a point of that edge
function stitch(all, laid) {
  const NEAR = 5e-3, squaresOf = new Map(), key = (x, z) => Math.floor(x) * 65536 + Math.floor(z), put = new Set();
  // only where two roads are near one another: a square of the net with triangles of two in it
  const busy = (t) => { let one = null; for (const e of laid.near(t)) { if (one && e.of !== one) return true; one = e.of; } return false; };
  const lists = []; for (const l of all) for (const kind of ['tar', 'verge']) { const flags = l[kind].map(busy); if (flags.some(Boolean)) lists.push([l, kind, flags]); l[kind].forEach((t, i) => { if (flags[i]) for (const p of t) { const id = `${same(p[0], 1e4)},${same(p[1], 1e3)},${same(p[2], 1e4)}`; if (put.has(id)) continue; put.add(id); const k = key(p[0], p[2]); if (!squaresOf.has(k)) squaresOf.set(k, []); squaresOf.get(k).push(p); } }); }
  const onEdge = (a, b) => { const l = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / l, uz = (b[2] - a[2]) / l, out = []; if (!(l > 2 * NEAR)) return out; const seen = new Set(); for (let i = Math.floor(Math.min(a[0], b[0]) - NEAR); i <= Math.floor(Math.max(a[0], b[0]) + NEAR); i++) for (let j = Math.floor(Math.min(a[2], b[2]) - NEAR); j <= Math.floor(Math.max(a[2], b[2]) + NEAR); j++) for (const p of squaresOf.get(i * 65536 + j) || []) { const s = (p[0] - a[0]) * ux + (p[2] - a[2]) * uz; if (s < NEAR || s > l - NEAR || Math.abs((p[0] - a[0]) * uz - (p[2] - a[2]) * ux) > 1e-3 || Math.abs(p[1] - a[1] - (b[1] - a[1]) * s / l) > 0.05) continue; const k = Math.round(s / NEAR); if (seen.has(k)) continue; seen.add(k); out.push({ t: s / l, p }); } return out.sort((x, y) => x.t - y.t); };
  for (const [l, kind, flags] of lists) l[kind] = l[kind].flatMap((t, i) => { if (!flags[i]) return [t]; const ring = [], sides = t.map((p, k) => onEdge(p, t[(k + 1) % 3])); if (sides.every((s) => !s.length)) return [t];
    // from one corner to the opposite side, then side by side: no triangle has all its points on one line
    const put1 = (a, b, { t: s, p }) => { const q = mix(a, b, s); q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; return q; }, runs = t.map((p, k) => [p, ...sides[k].map((e) => put1(p, t[(k + 1) % 3], e))]);
    let tris = [t]; runs.forEach((run, k) => { if (run.length < 2) return; const a = t[k], b = t[(k + 1) % 3], line = [...run, b]; tris = tris.flatMap((q) => { const i0 = q.indexOf(a), i1 = q.indexOf(b); if (i0 < 0 || i1 < 0) return [q]; const c = q.find((p) => p !== a && p !== b), turned = (i0 + 1) % 3 === i1; ring.length = 0; for (let n = 1; n < line.length; n++) ring.push(turned ? [line[n - 1], line[n], c] : [line[n], line[n - 1], c]); return ring.slice(); }); });
    return tris; });
}

// WHAT IS PAVED BESIDE A ROAD, and goes on under it: a yard, the hub's floor. The road is seen there, so the floor is cut at its edge. pieces: worldplace.js piecesOf's. over(piece): how far over its own numbers it is laid; lift: how far a road is (of a yard only what its aLift says).
// Left as it is: what stands ABOVE m or more over the road (a pavement, what lies about), what is UNDER m below it (a bridge's deck), whatever does not face up, and paint
// Where the tar stands higher than the floor that is cut at it, the floor goes straight up to the tar's edge: one would look in under the tar there, at the sand
// A SHEET LAID ON THE GROUND (worldplace.js `sheet`: worn earth, a track, a dry lake's bed) is see-through in the hub, and a road shows under it. Here it is whole: it ends at the edge of a road, of earth too, though it lies as much as OVER over it or under it, and comes to the road's own height there: it hangs over the land by its own corners, up to 20 cm. It comes down over the last BESIDE metres,
// in flat pieces of PIECE there: by its cut corners alone a wide triangle would sink under the land for tens of metres, and a thin one stand on edge
const ABOVE = 0.015, OVER = 0.3, UNDER = 0.1, PAINT = /paint|mark|line|white|yellow|stripe/i;
const PIECE = 0.75, HELD = 1.5 * PIECE, BESIDE = HELD + 1.5, BLOCK = 128 * PIECE;   // m. HELD: so far from a road a sheet has the road's height, for the square its edge runs through is then level with it; from there to BESIDE it goes over into its own
// the road nearest to a place, looked at from above -> [how far, its height there], or null past `reach`
function roadBy(net, x, z, reach = BESIDE) {
  let best = null; for (const { t } of net.near([[x - reach, 0, z - reach], [x + reach, 0, z + reach], [x - reach, 0, z + reach]])) { if (within(t, x, z)) return [0, planeAt(t, x, z)];
    for (let k = 0; k < 3; k++) { const p = t[k], q = t[(k + 1) % 3], ex = q[0] - p[0], ez = q[2] - p[2], l = ex * ex + ez * ez, s = l ? Math.min(1, Math.max(0, ((x - p[0]) * ex + (z - p[2]) * ez) / l)) : 0, d = Math.hypot(p[0] + s * ex - x, p[2] + s * ez - z); if (d < reach && (!best || d < best[0])) best = [d, p[1] + s * (q[1] - p[1])]; } }
  return best;
}
// what of a polygon lies where f is over nought (over), or under it. The point on the line is the same from whichever side it is asked
function sideOf(poly, f, over) {
  const out = [], v = poly.map(f); poly.forEach((p, i) => { const k = (i + 1) % poly.length, q = poly[k]; if (over ? v[i] >= 0 : v[i] <= 0) out.push(p); if (v[i] * v[k] < 0) out.push(v[i] < v[k] ? mix(p, q, v[i] / (v[i] - v[k])) : mix(q, p, v[k] / (v[k] - v[i]))); });
  return out;
}
const inX = (x) => (p) => p[0] - x, inZ = (z) => (p) => p[2] - z;
// a sheet's triangle beside a road -> its polygons, cut at the road and brought down to it. It is cut along squares that lie fixed in the world, small only beside a road and halved cornerwise there, so two triangles side by side are cut alike and
// nothing opens between them; how much of the road's height it takes is told at the squares' corners and runs straight between, so no piece of it is bent
function sheetBy(tri, net, asked) {
  const once = (id, ask) => { if (!asked.has(id)) asked.set(id, ask()); return asked.get(id); }, isNear = (x, z, size) => once(`${x},${z},${size}`, () => !!roadBy(net, x + size / 2, z + size / 2, BESIDE + size * Math.SQRT1_2)), parts = [], add = (poly) => { for (let i = 2; i < poly.length; i++) parts.push([poly[0], poly[i - 1], poly[i]]); };
  const corner = (i, j) => once(`${i}|${j}`, () => { const r = roadBy(net, i * PIECE, j * PIECE); if (!r) return [0, 0]; const k = 1 - smooth(Math.max(0, (r[0] - HELD) / (BESIDE - HELD))); return [k, k * r[1]]; });
  const divide = (poly, x, z, size) => { if (poly.length < 3 || areaOf(poly) <= THIN) return; if (!isNear(x, z, size)) return add(poly); if (size <= PIECE) { const f = (p) => p[0] - x - p[2] + z; add(sideOf(poly, f, true)); add(sideOf(poly, f, false)); return; }
    const h = size / 2; for (const over of [false, true]) { const half = sideOf(poly, inX(x + h), over); for (const far of [false, true]) divide(sideOf(half, inZ(z + h), far), over ? x + h : x, far ? z + h : z, h); } };
  const xs = tri.map((p) => p[0]), zs = tri.map((p) => p[2]); for (let i = Math.floor(Math.min(...xs) / BLOCK); i * BLOCK < Math.max(...xs); i++) { const strip = sideOf(sideOf(tri, inX(i * BLOCK), true), inX((i + 1) * BLOCK), false); for (let j = Math.floor(Math.min(...zs) / BLOCK); j * BLOCK < Math.max(...zs); j++) divide(sideOf(sideOf(strip, inZ(j * BLOCK), true), inZ((j + 1) * BLOCK), false), i * BLOCK, j * BLOCK, BLOCK); }
  const down = (q) => { const i = Math.floor(q[0] / PIECE), j = Math.floor(q[2] / PIECE), u = q[0] / PIECE - i, v = q[2] / PIECE - j, a = corner(i, j), b = u >= v ? corner(i + 1, j) : corner(i, j + 1), c = corner(i + 1, j + 1), [most, least] = u >= v ? [u, v] : [v, u], at = (k) => a[k] * (1 - most) + b[k] * (most - least) + c[k] * least, k = at(0); if (!(k > 0)) return q;
    const by = at(1) / k - q[1], w = q.slice(); w[1] += by * k * Math.min(1, Math.max(0, (OVER + 0.1 - Math.abs(by)) / 0.1)); return w; };
  return parts.flatMap((t) => { const can = net.near(t), left = can.size ? cutBy(t, null, can, null, (d) => Math.abs(d) <= OVER) : [t]; if (left.length !== 1 || left[0] !== t) asked.met = true; return left; }).map((poly) => poly.map(down));
}
function rimOf(poly, net) {
  const mid = poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[2] / poly.length], [0, 0]), out = [];
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], l = Math.hypot(q[0] - p[0], q[2] - p[2]); if (l < 0.01) return; let nx = (q[2] - p[2]) / l, nz = (p[0] - q[0]) / l; const mx = (p[0] + q[0]) / 2, mz = (p[2] + q[2]) / 2; if ((mid[0] - mx) * nx + (mid[1] - mz) * nz > 0) { nx = -nx; nz = -nz; }   // out of the floor
    const x = mx + nx * 0.02, z = mz + nz * 0.02, e = net.at(x, z).find(({ t }) => within(t, x, z) && planeAt(t, x, z) - (p[1] + q[1]) / 2 > 0.003 && planeAt(t, x, z) - (p[1] + q[1]) / 2 <= UNDER); if (!e) return;
    const up = (v) => { const w = v.slice(); w[1] = Math.max(v[1], planeAt(e.t, v[0], v[2])); return w; }, P = up(p), Q = up(q), faces = (q[2] - p[2]) * nx - (q[0] - p[0]) * nz > 0;   // it looks at the floor
    out.push(...(faces ? [p, q, Q, p, Q, P] : [q, p, P, q, P, Q])); });
  return out;
}
// sheets: only those are cut
function netOf(lists, lift) { const net = squares(); for (const { lengths } of lists) for (const l of lengths) { const P = l.attributes.position[0], L = l.attributes.aLift, I = l.index, p = (i) => [P[3 * i], P[3 * i + 1] - (L ? lift * (1 - L[0][i]) : 0), P[3 * i + 2]]; for (let t = 0; t < I.length; t += 3) net.add([p(I[t]), p(I[t + 1]), p(I[t + 2])], l); } return net; }
function clearOfTar(pieces, roads, { over = () => 0, lift = 0, sheets = false } = {}) {
  const nets = roads.nets || (roads.nets = new Map()), netAt = (all) => { const k = `${lift}|${all}`; if (!nets.has(k)) nets.set(k, netOf(all ? roads : roads.slice(1), lift)); return nets.get(k); };
  return pieces.flatMap((piece) => { if (piece.leafy || (sheets && !piece.sheet) || PAINT.test(piece.materialKey) || (piece.sheet && PAINT.test(piece.what || ''))) return [piece]; const net = netAt(!!piece.sheet), asked = new Map(); const { positions: P, indices: I } = piece, up = over(piece) - lift, more = ['normals', 'uvs', 'lap', 'wear', 'homeL', 'homeT', 'hue', 'up'].filter((k) => piece[k]).map((k) => [k, piece[k], piece[k].length / (P.length / 3)]), kept = [], news = []; let cut = false;
    const row = (i) => [P[3 * i], P[3 * i + 1] + up, P[3 * i + 2], ...more.flatMap(([, v, w]) => Array.from({ length: w }, (_, c) => v[w * i + c]))];
    for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], ny = uz * vx - ux * vz, l = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx);
      if (!(Math.abs(ny) > 0.97 * l)) { kept.push(I[t], I[t + 1], I[t + 2]); continue; } const by = piece.sheet ? BESIDE : 0, xs = [P[a], P[b], P[c]], zs = [P[a + 2], P[b + 2], P[c + 2]], flat = by ? [[Math.min(...xs) - by, 0, Math.min(...zs) - by], [Math.max(...xs) + by, 0, Math.max(...zs) + by], [Math.min(...xs) - by, 0, Math.max(...zs) + by]] : [[P[a], 0, P[a + 2]], [P[b], 0, P[b + 2]], [P[c], 0, P[c + 2]]], can = net.near(flat); if (!can.size) { kept.push(I[t], I[t + 1], I[t + 2]); continue; }
      const own = [row(I[t]), row(I[t + 1]), row(I[t + 2])]; const left = piece.sheet ? sheetBy(own, net, asked) : cutBy(own, null, can, null, (d) => d >= -ABOVE && d <= UNDER), whole = left.length === 1 && left[0] === own, rim = piece.sheet ? [] : left.flatMap((poly) => rimOf(poly, net)); news.push(...rim); if (rim.length) cut = true; if (whole) { kept.push(I[t], I[t + 1], I[t + 2]); continue; }
      cut = true; for (const poly of left) for (let i = 2; i < poly.length; i++) if (areaOf([poly[0], poly[i - 1], poly[i]]) > THIN) news.push(poly[0], poly[i - 1], poly[i]); }
    if (!cut || (piece.sheet && !asked.met)) return [piece];   // (a sheet no road goes through has nothing to come down to)
    if (!kept.length && !news.length) return []; const n = P.length / 3, join = (old, at, w, by = 0) => { const v = new Float32Array(old.length + news.length * w); v.set(old); news.forEach((q, i) => { for (let c = 0; c < w; c++) v[old.length + w * i + c] = q[at + c] - (by && c === 1 ? by : 0); }); return v; };
    let at = 3; const out = { ...piece, positions: join(P, 0, 3, up) }; for (const [k, v, w] of more) { out[k] = join(v, at, w); at += w; } out.indices = Uint32Array.from([...kept, ...news.map((_, i) => n + i)]); return [out]; });
}

// A SQUARE OF ROAD FARTHER OFF IS LAID HIGHER than the nearer one beside it (worldwrite.js ROAD), and under its edge the sand would show, right across the road. So where a square ends inside a road its edge goes `down` metres
// straight down, in the road's own colour. meshes: worldplace.js meshesOf's, the squares cut already, for their border runs in and out along the triangles; square(mesh): which one it is
function withApron(meshes, square, down) {
  const sides = new Map(), at = ({ positions: P }, i) => `${same(P[3 * i], 1e3)},${same(P[3 * i + 1], 1e3)},${same(P[3 * i + 2], 1e3)}`;
  meshes.forEach((m, n) => { const names = Array.from({ length: m.positions.length / 3 }, (_, i) => at(m, i)), sq = square(m); for (let t = 0; t < m.indices.length; t += 3) for (let k = 0; k < 3; k++) { const a = m.indices[t + k], b = m.indices[t + (k + 1) % 3], id = names[a] < names[b] ? `${names[a]}|${names[b]}` : `${names[b]}|${names[a]}`; let e = sides.get(id); if (!e) sides.set(id, e = { sq, two: false, of: [] }); if (e.sq !== sq) e.two = true; e.of.push(n, a, b); } });
  const mine = meshes.map(() => []); for (const e of sides.values()) if (e.two) for (let i = 0; i < e.of.length; i += 3) mine[e.of[i]].push([e.of[i + 1], e.of[i + 2]]);
  return meshes.map((m, n) => { if (!mine[n].length) return m; const count = m.positions.length / 3, feet = new Map(), add = [], foot = (i) => { let k = feet.get(i); if (k === undefined) feet.set(i, k = count + feet.size); return k; }; for (const [a, b] of mine[n]) add.push(a, foot(a), b, b, foot(a), foot(b)); if (count + feet.size > 65535) throw new Error(`worldjoins: ${m.what} is too full for its apron`);
    const from = [...feet.keys()], grown = (old, w, by = 0) => { const v = new Float32Array(old.length + from.length * w); v.set(old); from.forEach((i, q) => { for (let c = 0; c < w; c++) v[old.length + w * q + c] = old[w * i + c] - (by && c === 1 ? by : 0); }); return v; };
    return { ...m, positions: grown(m.positions, 3, down), normals: grown(m.normals, 3), uvs: grown(m.uvs, 2), indices: Uint16Array.from([...m.indices, ...add]) }; });
}

module.exports = { joined, clearOfTar, withApron, SEEN, CLEAR, EASE, LEVEL };
