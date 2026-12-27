// app/home/world/roadside/ring/ranks.js: HOW CLEAN EACH PAVED ROAD IS. 0 the entrance (kept.js says where), 1 the main roads: good dark tar, clear lines, a little sand along
// sides; 2 off them: paler tar, worn lines, a little sand lying in from the sides; 3 far out: weathered, never left behind: pale tar with sealed cracks, lines worn to flakes but there all the
// way, dust, sand short of the wheels, and a whole edge. A road starts out as the one it leaves and changes slowly along its length, so nothing shows where one rank meets the next. A table by name, so that the network
// the land is cut from (outside/network.js) stays as it is.
//
//   RANKS                  { road's name: its rank, or [[m from its first point, rank], ...] }. What comes first in it runs on where two roads meet; the other gives way
//   rankOf(name)           the rank at a place along it: a function of the metres
//   lineOf(points, room)   where a driver would take a road of bends, m to its +v side at each point: a band drawn tight inside it, never more than room off the middle
//   rankRoads(group, roads)     a group from drawRoads, once markEnds has been over it: gives every point aRank and puts the lengths in the order they give way.
//                          aRank: how well the tar is kept, 0..1 | how much sand comes on to it there, 0..1 | m to the edge of the road it gives way to (GIVE: none near) |
//                          0 it has no lines, else how far apart its dashes are drawn, a share of DASH.every (onward.js dashOf). And aSide: how wide the paved strip outside its edge line is, how wide the stones beyond its tar, m (0: it has none). aRoad.w, the metres to an open end, is made OPEN where the end lies on another road, and OPEN and the metres to its last point on a road with a line across there (network.js bar)
//   linesOn(R, middle, rank, inset)    vec3, how white and how dark, as kept.js paintOn, and 1 where the line is the middle one. R its aRoad; middle: 0 no line down the middle, 1 a broken one, 2 a double one. inset: how far in the edge lines lie, m; left out, aSide has it
//   keptBy(r), sandBy(r)   what a rank means: how well the tar is kept, how much sand comes on to it
//   gives(rank)            1 where the road is there, 0 where it has given way
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { WIND } from '../../hub/roads_surface.js';
import { sweptBy } from '../../hub/roads_yards.js';
import { FLATS } from '../../outside/network.js';
import { LINE, DASH } from './kept.js';
import { onwardOf, dashOf } from '../onward.js';
import { TOWN_RANKS } from '../../outside/town_line.js';
import { GOOSE_RANKS } from '../../outside/gooseneck_line.js';
import { GATE_RANKS } from '../../outside/gates_line.js';
import { GATE_RANK as DRIFT_RANK } from '../../outside/drift_line.js';
import { FACE_RANKS } from '../../outside/down_line.js';
import { RANKS as PLANT } from '../../outside/plantgap_line.js';
import { RANKS as SOLAR } from '../../outside/solarback_line.js';
import { RANKS as SHELF } from '../../outside/shelf_line.js';
import { RANKS as SOUTH } from '../../outside/southgap_line.js';
import { RANKS as RIM_NORTH } from '../../outside/rimnorth_line.js';
import { RANKS as RIM_SOUTH } from '../../outside/rimsouth_line.js';
const { float, vec2, abs, floor, max, mix, smoothstep, fwidth, attribute, vec3, step } = TSL;

export const GIVE = 6, OPEN = 1000;   // m
const SEEN = 0.5, CELL = 40, ENDS = 3;       // m: how far a road that gives way still lies on the other's edge, over the line there; the squares roads are looked up in; how near another's tar an end has to be to lie on it
const LEAN = 0.4, LINE_CLEAR = [1.3, 2.6], DECK = 8, SWEPT = 40, MET = 80;   // how much more sand comes in from the side the wind is on; m off the line a driver takes: none, all; m before a bridge where it ends, and before an end cut square, where a bridge's own tar goes on; m before a road's end on another road, where cars wait and turn, over which its sand gives out

const out = (m) => [[0, 1], [220, 1], [560, 2], [m, 3]], off = (m) => [[0, 1], [m, 2]];
const street = (cross) => [[0, 2.2], [cross - 70, 2], [cross - 8, 1.1], [cross + 8, 1.1], [cross + 70, 2], [2 * cross, 2.2]];   // a side street, over the main one in its middle
export const RANKS = {
  'the drive': 0, 'round the fountain': 0, 'the round place': 0,
  'rim road': 1, 'up the river': 1, 'down the river': 1, 'the town\'s main street': 1, 'the tower way': [[0, 2.4], [110, 1]],   // at its yard as old as that one's tar, or its colour would change on a line across
  'the hidden canyon': [[0, 1], [250, 1.2], [690, 1.9]], 'canyon, the fork': [[0, 2.9], [110, 2], [230, 2], [360, 2.9]], 'canyon, first loop': [[0, 1.5], [110, 2], [220, 1.5]], 'canyon, second loop': [[0, 1.6], [90, 2.1], [180, 1.6]],
  'the east rim': [[0, 2.4], [2000, 2.6], [7000, 2.3], [11000, 2.3]],   // the road over the river gives way to it at its end
  'the mountain road': [[0, 1], [260, 1], [900, 1.7]], 'lookout, the way back': 1.7, 'over the river': [[0, 1.7], [1000, 1.7], [4300, 2.3]], 'to the west climb': [[0, 1.6], [900, 2]], 'the west climb': [[0, 2], [400, 2], [2300, 2.4]], 'to the east climb': [[0, 1], [300, 1.3], [2600, 2]], 'the east climb': [[0, 2], [400, 2], [2300, 2.4]], 'to the dam': [[0, 1], [220, 1], [560, 2]], 'to the nuclear plant': [...out(1080), [1430, 3], [1590, 1.9]], 'the west valley': [[0, 1], [300, 1.3], [1900, 1.6]], 'the south loop': [[0, 1], [500, 1.15], [13540, 1.15], [14075, 1]], 'the narrow way': out(1150),
  ...Object.fromEntries([1, 2, 3, 4].map((k) => [`town, side street ${k}`, street(340)])), 'town, west lane': 2, 'town, east lane': 2,
  ...TOWN_RANKS, ...GOOSE_RANKS, ...GATE_RANKS, ...DRIFT_RANK,
  'the north-east road': [[0, 1.5], [900, 2], [3300, 2.3]], 'the north-east road, its round': 2.3, 'to the spur road': 2, 'the north-east arm': [[0, 2.3], [300, 2.4]], 'the north-east arm, its round': 2.4,
  'the high canyon': [[0, 2], [700, 2.3]], 'the high canyon, its round': 2.3, 'to the north rim': 2, 'the north rim': [[0, 2], [400, 2], [2300, 2.4]], 'up to the corner': 2.4, 'into the north canyon': [[0, 2.3], [1100, 2.4]], 'the spur road': [[0, 2], [400, 2], [2300, 2.4]], 'the north descent': [[0, 2.4], [2300, 2]],
  'the west rim': [[0, 2.4], [10000, 2.4], [13000, 2]],
  ...PLANT, ...SOLAR, ...SHELF, ...SOUTH, ...RIM_NORTH, ...RIM_SOUTH, ...FACE_RANKS,
};
const ORDER = Object.keys(RANKS), at = (table, x) => { let i = 1; while (i < table.length - 1 && table[i][0] < x) i++; const [a, u] = table[i - 1], [b, v] = table[i], t = Math.min(1, Math.max(0, (x - a) / (b - a))); return u + (v - u) * t * t * (3 - 2 * t); };
export function rankOf(name) { const r = RANKS[name]; if (r === undefined) throw new Error(`ranks: ${name} has none`); return typeof r === 'number' ? () => r : (s) => at(r, s); }
// where a road goes on into a narrower one, its tar, its edge lines and its stones go from that one's to its own over OVER metres, so no line has a step in it. Of two as wide the one that gives way does.
// A street widens as its kerbs do (network.js opens), and its tar goes in UNDER them. A track of earth is no road that goes on, so the network says how wide it is (thins)
const OVER = 40, UNDER = 0.2, HERE = 8, BESIDE = 14, LAP = 0.4;   // m: LAP, so far its tar lies over the next one's, or a slit shows where the two turn a little against each other; BESIDE, over how much the sand comes back past a pavement's end; HERE, so near the joint the road that goes on is no road to give way to
export function wideOf(road, order, ends, length) {
  const [start, over] = road.opens || [0, OVER], kerb = road.kerbs ? UNDER : 0, own = { half: road.w / 2 + kerb, shoulder: road.kerbs ? LINE.at + kerb : road.shoulder || 0, gravel: road.gravel || 0 }, from = ends.map((e, end) => { const to = e && e.to[0].road, thin = road.thins && road.thins[end]; if (!to && thin) return { half: thin / 2 + kerb, shoulder: LINE.at + kerb, gravel: 0 }; if (!to || to.w > road.w || (to.w === road.w && ORDER.indexOf(to.name) > order)) return null; return { half: to.w / 2 + kerb, shoulder: (to.shoulder || LINE.at) + kerb, gravel: to.gravel || 0 }; });
  return (s) => { let it = own; from.forEach((f, end) => { const t = Math.max(0, (end ? length - s : s) - start) / over; if (!f || t >= 1) return; const k = t * t * (3 - 2 * t), was = { ...it, shoulder: Math.max(it.shoulder, LINE.at) }; it = Object.fromEntries(Object.keys(own).map((q) => [q, f[q] + (was[q] - f[q]) * k])); }); return it; };
}
// what a rank means: how well the tar is kept, how much sand comes on to it
const KEPT = [[0, 0], [1, 0.9], [2, 0.71], [3, 0.52]], SAND = [[0, 0], [1, 0.14], [2, 0.26], [3, 0.36]], by = (list, r) => { const i = Math.min(2, Math.floor(r)), t = r - i; return list[i][1] + (list[i + 1][1] - list[i][1]) * t; };

export const keptBy = (r) => by(KEPT, r), sandBy = (r) => by(SAND, r);

export function lineOf(points, room, rounds = 600) {
  const n = points.length, at = new Float64Array(n), nor = points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  for (let k = 0; k < rounds; k++) for (let i = 1; i + 1 < n; i++) { const x = (j, c) => points[j][c] + nor[j][c] * at[j], mx = (x(i - 1, 0) + x(i + 1, 0)) / 2 - points[i][0], mz = (x(i - 1, 1) + x(i + 1, 1)) / 2 - points[i][1]; at[i] = Math.min(room, Math.max(-room, mx * nor[i][0] + mz * nor[i][1])); }
  return at;
}

// the tar of the roads that run on, in squares: m from a place to its edge, less than 0 on it. A road's open end is cut square
function tarOf(roads) {
  const map = new Map(), key = (i, j) => i * 4096 + j;
  for (const r of roads) for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], l = Math.hypot(bx - ax, bz - az); if (l < 1e-9) continue;
    const q = { name: r.name, order: ORDER.indexOf(r.name), h: r.w / 2, ax, az, l, ux: (bx - ax) / l, uz: (bz - az) / l, first: i === 1 && !r.closed, last: i === r.p.length - 1 && !r.closed }, m = q.h + GIVE;
    for (let a = Math.floor((Math.min(ax, bx) - m) / CELL); a <= Math.floor((Math.max(ax, bx) + m) / CELL); a++) for (let b = Math.floor((Math.min(az, bz) - m) / CELL); b <= Math.floor((Math.max(az, bz) + m) / CELL); b++) { const k = key(a, b); if (!map.has(k)) map.set(k, []); map.get(k).push(q); } }
  return (x, z, wants) => { let best = GIVE; for (const q of map.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []) { if (!wants(q)) continue; const d = (x - q.ax) * q.ux + (z - q.az) * q.uz, v = Math.abs((z - q.az) * q.ux - (x - q.ax) * q.uz);
    const past = Math.max(-d, d - q.l), m = past <= 0 ? v - q.h : (d < 0 ? q.first : q.last) ? Math.hypot(past, Math.max(0, v - q.h)) : Math.hypot(past, v) - q.h; if (m < best) best = m; } return best; };
}

const lengthOf = ({ p }) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
const NEW = 0.66, TURNED = 0.24;   // how well the tar is kept where two roads meet as one piece (hub/roads_meets.js), and how much darker it is where wheels turn
// an earth road ends where tar begins: over the last EASY metres before it, as at an open end, and never on it. group: the earth roads', once markEnds has been over it; paved: every road of tar
const EASY = 2.5;
export function earthGives(group, paved) {
  const tar = tarOf(paved.filter((r) => RANKS[r.name] !== undefined));
  for (const o of group.children) { const pos = o.geometry.attributes.position, R = o.geometry.attributes.aRoad; for (let i = 0; i < pos.count; i++) { const off = tar(pos.getX(i), pos.getZ(i), () => true); if (off < EASY) R.setW(i, Math.min(R.getW(i), Math.max(0, off) * OPENS / EASY)); } R.needsUpdate = true; }
  return group;
}
const OPENS = 5;   // m: over so much a road's open end runs out into the sand (outside/desert.js)

export function rankRoads(group, roads) {
  const swept = sweptBy(FLATS);
  const tar = tarOf(roads), onward = onwardOf(roads), of = new Map(roads.map((r) => [r.name, r])), known = new Map();
  const about = (name, bed) => { if (known.has(name)) return known.get(name); const road = of.get(name); if (!road) throw new Error(`ranks: ${name} is not among the roads`);
    const rows = bed.rows, order = ORDER.indexOf(name), last = rows[rows.length - 1], lies = (r) => !!road.closed || !RANKS[name] || tar(r.x, r.z, (q) => q.name !== name) < ENDS;
    const every = 4, line = road.wall ? lineOf(rows.filter((_, i) => i % every === 0).map((r) => [r.x, r.z]), road.w / 2 - 1.7) : null;
    const decks = rows.filter((r) => r.deck).map((r) => r.s), ends = onward(name), it = { ends, road, order, rank: rankOf(name), long: last.s, dash: dashOf(last.s), wide: wideOf(road, order, ends, last.s), next: (s) => [s < HERE && ends[0], last.s - s < HERE && ends[1]].flatMap((e) => (e ? e.to.map((q) => q.road.name) : [])), on: [!!(road.square && road.square[0]) || lies(rows[0]), !!(road.runsOn || road.onto || (road.square && road.square[1])) || lies(last)], line: line && ((i) => { const k = Math.min(line.length - 1, i / every), a = Math.floor(k), b = Math.min(line.length - 1, a + 1); return line[a] + (line[b] - line[a]) * (k - a); }),
      dry: (s) => { let d = DECK; for (const q of decks) d = Math.min(d, Math.abs(q - s)); const e = Math.min(road.square && road.square[0] ? s - rows[0].s : SWEPT, road.square && road.square[1] ? last.s - s : SWEPT) / SWEPT; const [w0, w1] = road.swept || [0, 0], met = Math.min(1, ...[0, 1].filter((k) => it.on[k] && !ends[k] && !road.closed && RANKS[name]).map((k) => (k ? last.s - s : s) / MET)), paved = road.kerbs || s < w0 || last.s - s < w1 ? 0 : Math.min(1, w0 ? (s - w0) / BESIDE : 1, w1 ? (last.s - s - w1) / BESIDE : 1); return paved * met * met * (3 - 2 * met) * Math.min(d / DECK, Math.max(0.1, e * e * (3 - 2 * e))); } }; known.set(name, it); return it; };
  for (const o of group.children) {
    // a mouth goes over from the one road's tar to the other's round its corners, and lies on both
    if (o.userData.mouth && o.userData.mouth.meet) { const { road: name, mouth: { on, meet } } = o.userData, n = meet.middle.length, a = new Float32Array(4 * n), R = o.geometry.attributes.aRoad, ranks = [rankOf(name), rankOf(on)], dashes = [name, on].map((q) => dashOf(lengthOf(of.get(q))));
      for (let i = 0; i < n; i++) { const r = ranks[meet.from[i][0]](R.getY(i)), old = by(KEPT, r); a.set([Math.min(0.95, old + (Math.max(old, NEW) - old) * meet.fresh[i] + TURNED * meet.track[i] * meet.fresh[i]), meet.from[i][0] ? by(SAND, r) * (1 - meet.clear[i]) : 0, GIVE, dashes[meet.from[i][0]]], 4 * i); R.setW(i, OPEN); }
      R.needsUpdate = true; o.geometry.setAttribute('aRank', new THREE.BufferAttribute(a, 4)); o.renderOrder = -0.9 + ORDER.length * 0.01; continue; }
    if (o.userData.mouth) { const { road: name, mouth: { on, s, at: there, share } } = o.userData, R = o.geometry.attributes.aRoad, a = new Float32Array(R.count * 4), side = new Float32Array(R.count * 2), one = of.get(name), two = of.get(on), k = rankOf(name)(s), dash = dashOf(lengthOf(one)), l = two && RANKS[on] !== undefined ? rankOf(on)(there) : k, go = (x, y, t) => x + (y - x) * t;
      share.forEach((t, i) => { a.set([go(by(KEPT, k), by(KEPT, l), t), (one.kerbs || one.swept || (two && two.kerbs) ? 0 : by(SAND, l) * t), GIVE, dash], 4 * i); side.set([go(one.shoulder || LINE.at, (two && two.shoulder) || LINE.at, t), go(one.gravel || 0, (two && two.gravel) || 0, t)], 2 * i); R.setW(i, OPEN); });
      R.needsUpdate = true; o.geometry.setAttribute('aRank', new THREE.BufferAttribute(a, 4)); o.geometry.setAttribute('aSide', new THREE.BufferAttribute(side, 2)); o.renderOrder = -0.9 + ORDER.length * 0.01; continue; }
    const { road: name, row, across, bed } = o.userData, { ends, road, order, rank, long, on, line, dry, dash, wide, next } = about(name, bed), pos = o.geometry.attributes.position, R = o.geometry.attributes.aRoad, a = new Float32Array(pos.count * 4), beside = new Float32Array(pos.count * 2), half = road.w / 2;
    for (let i = 0; i < pos.count; i++) { const w = wide(R.getY(i)); beside.set([w.shoulder, w.gravel], 2 * i); if (w.half !== half) R.setZ(i, w.half); }
    ends.forEach((e, end) => { const i = end ? pos.count / across - 1 : 0, r = bed.rows[row + i]; if (e && r === bed.rows[end ? bed.rows.length - 1 : 0]) { for (let j = i * across; j < (i + 1) * across; j++) pos.setXYZ(j, pos.getX(j) + r.tx * LAP * (end ? 1 : -1), pos.getY(j), pos.getZ(j) + r.tz * LAP * (end ? 1 : -1)); pos.needsUpdate = true; } });
    for (let i = 0; i < pos.count; i += across) {
      const r = bed.rows[row + i / across], goesOn = next(r.s), k = rank(r.s), kept = by(KEPT, k), lean = -LEAN * (-r.tz * WIND[0] + r.tx * WIND[1]), sand = by(SAND, k) * dry(r.s) * (road.sand === undefined ? 1 : road.sand) * swept(name, r.x, r.z), mid = line ? line(row + i / across) : 0;
      for (let c = 0; c < across; c++) { const j = i + c, v = R.getX(j); let g = sand * (1 + lean * Math.max(-1, Math.min(1, v / half)));
        if (line) { const t = Math.min(1, Math.max(0, (Math.abs(v - mid) - LINE_CLEAR[0]) / (LINE_CLEAR[1] - LINE_CLEAR[0]))); g *= 1.5 * t; }   // what the wheels throw off the line lies beside it
        a.set([kept, Math.min(1, g), RANKS[name] ? tar(pos.getX(j), pos.getZ(j), (q) => q.order < order && !goesOn.includes(q.name)) : GIVE, RANKS[name] ? dash : 0], 4 * j); R.setW(j, road.bar ? OPEN + long - r.s : on[R.getY(j) < long / 2 ? 0 : 1] ? OPEN : Math.min(OPEN, R.getW(j))); }
    }
    R.needsUpdate = true; o.geometry.setAttribute('aRank', new THREE.BufferAttribute(a, 4)); o.geometry.setAttribute('aSide', new THREE.BufferAttribute(beside, 2)); o.renderOrder = -0.9 + order * 0.01;   // who gives way lies over the other's edge, and over the line there
  }
  return group;
}

const BAR = { at: 0.45, half: 0.2, clear: 1.1 };   // m from the end of a road with a line across it: that line's middle, half its width, and where the middle line stops before it
export function linesOn(R, middle, rank, inset = attribute('aSide', 'vec2').x) {
  // 1 within `half` of x = 0, its rim over a pixel, and as faint as it is thin where it is thinner than one
  const band = (x, half) => { const f = fwidth(x).add(0.003); return smoothstep(f.mul(0.6).add(half), f.mul(-0.6).add(half), abs(x)).mul(float(2 * half).div(f).min(1)); };
  const v = R.x, q = R.y.div(DASH.every).div(max(rank.w, 0.25)), dash = band(v, LINE.half).mul(band(q.sub(floor(q.add(0.5))).mul(DASH.every), DASH.long / 2)), twin = band(abs(v).sub(0.16), 0.06), side = band(R.z.sub(max(inset, LINE.at)).sub(abs(v)), LINE.half), left = R.w.sub(OPEN);
  const across = band(left.sub(BAR.at), BAR.half).mul(step(abs(v), R.z.sub(max(inset, LINE.at)))).mul(step(0.001, left)), down = step(BAR.clear, left).max(step(left, 0.001)).mul(mix(dash.mul(smoothstep(0.4, 0.6, middle)), twin, smoothstep(1.4, 1.6, middle)));
  return vec3(max(max(side, across), down).mul(step(0.25, rank.w)).mul(smoothstep(0.7, 1.1, rank.z)), 0, step(max(side, across), down));   // how white, how dark, and 1 where it is the middle line, which is yellow
}
export const gives = (rank) => smoothstep(-SEEN - 0.03, -SEEN + 0.03, rank.z);
