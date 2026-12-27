// app/home/world/areas/solarfarm/layout.js: WHERE EVERYTHING IN THE SOLAR FARM STANDS, and how its trackers turn. Pure: it reads plan.js and no three.js, so node can
// check it (app/test/hub-solarfarm.test.js); index.js and its helpers draw what it says.
//
// THE TWO FRAMES. Own metres (x, z) are the area's (plan.js). The trackers turn about level NORTH-SOUTH axes, so the rows have a frame of their own: u runs along a
// row toward the south (world -z), v across the rows toward the west (world +x), both 0 at the area's middle. The farm faces -12 deg, so a row lies 12 deg off
// own x: the ends of every column of tables are cut on own z and stand in line, and the front and the back step back one table at a time.
//
//   rowOf(x, z) -> [u, v], ownOf(u, v) -> [x, z]
//   TABLES     [{ x, z, k, col, end }]    one tracker each: its middle, its row, its column (-12 to 12, no 0), end: -1 or 1, the side its cable box stands on;
//                                         state: 0 in step, 1 held to the west (HELD), 2 lagging (LAG), 3 lying flat (STOW)
//   ROADSIDE   [{ x, z, k, n, length, state }] the short trackers outside the fence, on the ground's own height; ENTRY the two ways they leave open
//   WAYS       [{ name, w, p: [[x, z], [x, z]], h }]   what stays open: w metres across, straight, h metres of height where something passes over it
//   SOLIDS     [{ name, x, z, w, d, yaw, h }]          everything else that stands, as boxes (yaw a group's rotation.y)
//   tiltOf(dir, el)  the trackers' turn in radians for a sun: + leans the glass west
import { AREAS, toLocal } from '../plan.js';
import { ROADS, LINES, pylons } from '../links.js';

const P = AREAS.solarfarm, D2R = Math.PI / 180, h = P.heading * D2R;
export const A = [Math.cos(h), -Math.sin(h)], B = [Math.sin(h), Math.cos(h)];   // the row frame's u and v in own metres
export const SKEW = Math.atan2(A[1], A[0]);
export const YAW = -SKEW;   // rotation.y that lays a thing's own x along a row
export const rowOf = (x, z) => [x * A[0] + z * A[1], x * B[0] + z * B[1]];
export const ownOf = (u, v) => [u * A[0] + v * B[0], u * A[1] + v * B[1]];
const zAt = (x, v) => (v - x * B[0]) / B[1];   // own z of the row line v at own x

// ---- the tracker: one module high, 52 along, a gap in the middle for the drive ----
export const MODULE = { w: 1.134, l: 2.274, t: 0.035, step: 1.146 };
export const TABLE = { n: 52, gap: 0.4, axis: 1.3, chord: MODULE.l, pitch: 4.7, posts: 9 };
TABLE.length = TABLE.n * MODULE.step + TABLE.gap;
const HALF = TABLE.length / 2 * A[0];   // half a table along own x
export const CANOPY = { x: 0, bay: 15, pier: 10.4, axis: 10.2, n: 24, chord: 2 * MODULE.l + 0.06, pitch: 7.5 * Math.cos(SKEW), clear: { w: 17, h: 7.6 }, beam: 8.55 };
CANOPY.length = CANOPY.n * MODULE.step + TABLE.gap; CANOPY.all = [{ z: 217, bays: 6 }, { z: 561, bays: 2 }];   // the long one over the boulevard, and a short one behind the gate
for (const c of CANOPY.all) c.d = c.bays * CANOPY.bay;

// ---- the plan: a boulevard down the middle, six pairs of columns either side of it with ways between them, and six ways along the rows ----
export const MAIN = 13, CROSS = 10, PAIR_GAP = 0.6, FENCE = { x: 794, z: 590, gate: 16, h: 2.4 };
const PAIR = 4 * HALF + PAIR_GAP;
export const LANES = [97, 61, 25, -11, -47, -83];   // the rows left out (and one either side) for a way along the rows and the pads beside it
const LANE_V = LANES.map((k) => k * TABLE.pitch), LANE_ROAD = -3.5;   // the road's middle, off the lane's; the pads stand on its other side
const pairAt = (j) => MAIN + j * (PAIR + CROSS);   // a pair's inner edge
export const EDGE = pairAt(5) + PAIR;

export const YARD = { x: 73, z: 500, w: 112, d: 172 };        // batteries at the back, the substation in front, the line leaves at (120, 600)
export const COURT = { x: -43, z: 211, w: 58, d: 25 };        // a gravel court off the boulevard, beside the canopy
export const FORECOURT = { x: -43, z: 574, w: 60, d: 24 };
const inRect = (r, x, z, m) => Math.abs(x - r.x) < r.w / 2 + m && Math.abs(z - r.z) < r.d / 2 + m;
export const CAMERAS = [[-30, 560], [0, 690], [40, 300], [620, 1150]];
// corners left out, so the sheet's outline steps: [first column, last column, own z beyond which there is nothing]
const STEPS = [[9, 12, 455], [11, 12, 310], [-12, -11, 505], [-12, -9, -500], [-12, -12, -330], [10, 12, -540], [5, 6, -555], [-4, -3, 548]];

// (most tables stand by none of these, and need no look along their length)
const BESIDE = [...[YARD, COURT, FORECOURT].map((r) => ({ x: r.x, z: r.z, a: r.w / 2 + 1.4 + HALF, b: r.d / 2 + 1.4 + HALF })), ...CAMERAS.map(([x, z]) => ({ x, z, a: 6.5 + HALF, b: 6.5 + HALF }))];
export const TABLES = [];
for (const side of [-1, 1]) for (let j = 0; j < 6; j++) for (let q = 0; q < 2; q++) {
  const col = side * (2 * j + q + 1), x = side * (pairAt(j) + HALF + q * (2 * HALF + PAIR_GAP));
  for (let k = -135; k <= 135; k++) {
    if (LANES.some((l) => Math.abs(k - l) <= 1)) continue;
    const z = zAt(x, k * TABLE.pitch); if (Math.abs(z) > 570) continue;
    if (STEPS.some(([a, b, e]) => col >= a && col <= b && (e > 0 ? z > e : z < e))) continue;
    let ok = true; if (BESIDE.some((q) => Math.abs(x - q.x) <= q.a && Math.abs(z - q.z) <= q.b)) for (let i = -8; i <= 8 && ok; i++) { const t = i / 8 * HALF, px = x + t, pz = z + t * A[1] / A[0]; ok = ![YARD, COURT, FORECOURT].some((r) => inRect(r, px, pz, 1.4)) && CAMERAS.every(([a, b]) => Math.hypot(px - a, pz - b) > 6.5); }
    if (ok) TABLES.push({ x, z, k, col, end: q ? side : -side });
  }
}

// ---- the ways ----
export const WAYS = [{ name: 'main way', kind: 'main', w: 16, p: [[0, FENCE.z], [0, -FENCE.z + 14]] },
  ...CANOPY.all.map((c, i) => ({ name: i ? 'under the gate\'s canopy' : 'under the canopy', kind: 'main', w: CANOPY.clear.w, h: CANOPY.clear.h, p: [[0, c.z - c.d / 2 - 6], [0, c.z + c.d / 2 + 6]] }))];
for (const side of [-1, 1]) for (let j = 0; j < 5; j++) { const x = side * (pairAt(j) + PAIR + CROSS / 2); WAYS.push({ name: `cross way ${side * (j + 1)}`, kind: 'dirt', w: 8, p: [[x, -FENCE.z + 14], [x, FENCE.z - 14]] }); }
// (the first one stops at the power yard on that side, and any stops at the perimeter)
LANE_V.forEach((v, i) => { for (const s of [-1, 1]) { const b = i === 0 && s > 0 ? 136 : 9, lim = (x) => Math.max(0, Math.abs(zAt(x, v + LANE_ROAD)) - (FENCE.z - 8)) / (A[1] / A[0]), e = EDGE + 3 - lim(s * (EDGE + 3));
  WAYS.push({ name: `row way ${i + 1}${s < 0 ? ' east' : ' west'}`, kind: 'dirt', w: 8, p: [[s * b, zAt(s * b, v + LANE_ROAD)], [s * e, zAt(s * e, v + LANE_ROAD)]] }); } });
{ const X = FENCE.x - 9, Z = FENCE.z - 7.5; for (const s of [-1, 1]) { WAYS.push({ name: `perimeter ${s < 0 ? 'back' : 'front'}`, kind: 'dirt', w: 7.9, p: [[-X, s * Z], [X, s * Z]] }, { name: `perimeter ${s < 0 ? 'right' : 'left'}`, kind: 'dirt', w: 8, p: [[s * X, -Z], [s * X, Z]] }); } }
WAYS.push({ name: 'yard loop', kind: 'dirt', w: 8, p: [[22, 494], [126, 494]] });

// ---- the huts: concrete niches on the lanes' west side, one to every other pair, and one in the court. number: what is painted on it ----
export const HUT = { w: 11, d: 5.6, h: 4.6 };
export const HUTS = [];
LANE_V.forEach((v, i) => { for (const side of [-1, 1]) for (let j = 0; j < 6; j++) { if ((i + j + (side < 0 ? 1 : 0)) % 2) continue;
  const x = side * (pairAt(j) + PAIR - 16), z = zAt(x, v + 4.7); if (Math.abs(z) > 548 || inRect(YARD, x, z, 14) || inRect(COURT, x, z, 40)) continue;
  if (STEPS.some(([a, b, e]) => side * (2 * j + 2) >= a && side * (2 * j + 2) <= b && (e > 0 ? z > e - 12 : z < e + 12))) continue;
  HUTS.push({ x, z, yaw: YAW + Math.PI, number: 0 }); } });   // its mouth looks east across the lane's road
HUTS.sort((a, b) => b.z - a.z); HUTS.unshift({ x: -58, y: 0.04, z: 209, yaw: Math.PI / 2 - 0.0, number: 0, court: true });   // y: over the gravel round it, which lies at its floor's height
HUTS.forEach((q, i) => { q.number = i + 1; });

// ---- the power yard ----
export const CELLS = []; for (const [z, face] of [[424, -1], [427.1, 1], [441, -1], [444.1, 1], [458, -1], [461.1, 1]]) for (let i = 0; i < 9; i++) CELLS.push({ x: 27 + i * 10.6, z, yaw: face < 0 ? Math.PI : 0 });
export const SUB = { transformers: [{ x: 104, z: 528 }, { x: 82, z: 528 }], gantries: [{ x: 104, z: 549 }, { x: 118, z: 573 }, { x: 82, z: 549 }], bus: [[82, 562], [94, 562], [106, 562], [118, 562]], house: { x: 44, y: 0.04, z: 540, yaw: Math.PI / 2 }, mast: [[66, 572], [126, 520]] };

// ---- what else stands ----
export const ROBOTS = [{ k: 58, col: 1, end: -1, seen: true }, { k: 101, col: -1, end: 1 }, { k: 33, col: -1, end: 1 }, { k: -15, col: 1, end: -1 }]
  .map((r) => { const t = TABLES.find((q) => q.k === r.k && q.col === r.col); if (!t) throw new Error(`solarfarm: no table for the robot at row ${r.k}`); const du = r.end * (TABLE.length / 2 + 1.0); return { ...r, table: TABLES.indexOf(t), x: t.x + du * A[0], z: t.z + du * A[1] }; });
export const PIERS = []; CANOPY.all.forEach((c, n) => { for (const s of [-1, 1]) for (let i = 0; i < c.bays; i++) PIERS.push({ x: s * CANOPY.pier, z: c.z - c.d / 2 + (i + 0.5) * CANOPY.bay, gate: n === 1 }); });
export const PLANTERS = []; CANOPY.all.forEach((c, n) => { for (const s of [-1, 1]) for (let i = 0; i < c.bays - 1; i++) PLANTERS.push({ x: s * CANOPY.pier, z: c.z - c.d / 2 + (i + 1) * CANOPY.bay, gate: n === 1 }); });
export const TANK = { x: -62, z: 573 };
export const GATEHOUSE = { x: 15.5, z: 573, yaw: Math.PI };
export const LAMPS = [...HUTS.map((q) => { const s = Math.sin(q.yaw), c = Math.cos(q.yaw), a = 7.6, b = 2.2; return [q.x + a * c + b * s, q.z - a * s + b * c]; }), [18, 416.5], [73, 416.5], [127, 416.5], [18, 452], [127.6, 452], [62, 510], [93, 538], [-10.6, 577.5], [10.6, 577.5], [-20, 218], [-52, 576], [-46, 556.5]];
// the way up from the road below to the gate, outside the fence and off the pad: only loose things stand by it. [x, z] from the gate out
export const APPROACH = { w: 7, p: [[0, 584], [0, 604], [-1, 622], [-1, 650], [0, 690], [1, 735]] };
// what somebody left by the way in, near enough to a driver to be seen: a cone the wind laid down, a glove. How high the ground's own cover lies there, m
export const LEFT = { cone: { x: 5.2, z: 677, y: 0, r: 2.4 }, glove: { x: -2.75, z: 683.4, y: 0.14, r: 0.7 } };
// ---- the rows by the road: short trackers on the slope outside the fence, so a driver comes in between glass. They stand along the slope's own level lines, each row a
// little higher than the last. Each stretch of row is filled from the end by the way; what the approach, the road from the gap and the line's pylons need stays bare.
// half: m, half the way; bank: m beyond it that stay free, the road's cut bank or the approach's marker posts ----
export const SHORT = [{ n: 26, posts: 5 }, { n: 14, posts: 3 }]; for (const s of SHORT) s.length = s.n * MODULE.step + TABLE.gap;   // the half table, and the one that fills what is left
export const ENTRY = [{ name: 'approach', half: APPROACH.w / 2 + 0.9, bank: 3.7, p: APPROACH.p }, ...[['to the solar farm', 'road from the gap', 10.5], ['the east valley', 'road from the east valley', 4]].map(([road, name, bank]) => { const r = ROADS.find((q) => q.name === road); return { name, half: r.w / 2, bank, p: r.p.map(([x, z]) => toLocal(P, x, z)) }; })];
export const offLine = (p, x, z) => { let d = Infinity; for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], u = p[i][0] - a, v = p[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v))); const e = x - a - u * t, f = z - b - v * t; d = Math.min(d, e * e + f * f); } return Math.sqrt(d); };   // no Math.hypot: it is slow, and this runs some million times
export const PYLONS = LINES.filter((l) => l.name.startsWith('solar farm')).flatMap((l) => pylons(l, { at: () => 0 }).map((q) => toLocal(P, q.x, q.z))).filter(([x, z]) => Math.abs(x) < 300 && z < 1000);
// where the ground falls too much along a long tracker, a short one stands at the end of its place by the way, and the rest of the place stays bare: [row, own x of the long one].
// This file does not read the land: when the land or a way changes, the farm's test says which rows are too steep
const STEEP = [[130, 22], [137, 52.4], [138, 52.4], [139, 52.7], [140, 22.5], [141, 22.8]];
export const ROADSIDE = []; { const Z0 = FENCE.z + 12, Z1 = 712, X0 = -104, X1 = 106, STEP = 0.25;
  // only the stretch of each way that comes near this ground: the road from the gap is kilometres long, and it is asked for each quarter metre of every row
  const ways = ENTRY.map(({ p, half, bank }) => { const m = half + bank, by = (i) => Math.max(p[i - 1][0], p[i][0]) > X0 - m && Math.min(p[i - 1][0], p[i][0]) < X1 + m && Math.max(p[i - 1][1], p[i][1]) > Z0 - m && Math.min(p[i - 1][1], p[i][1]) < Z1 + m, on = p.map((_, i) => i).filter((i) => i && by(i)); return { m, p: on.length ? p.slice(on[0] - 1, on[on.length - 1] + 1) : [] }; });
  const near = ways.flatMap(({ m, p }) => p.slice(1).map(([c, d], i) => { const [a, b] = p[i]; return { m, piece: [p[i], p[i + 1]], x0: Math.min(a, c) - m, x1: Math.max(a, c) + m, z0: Math.min(b, d) - m, z1: Math.max(b, d) + m }; }));   // each piece of way with the box it can matter in
  const clear = (x, z) => { for (const q of near) if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && !(offLine(q.piece, x, z) > q.m)) return false; return true; };
  const open = (x, z) => z > Z0 && z < Z1 && clear(x, z) && PYLONS.every(([a, b]) => (x - a) * (x - a) + (z - b) * (z - b) > 100);
  for (let k = Math.floor(Z0 / TABLE.pitch) - 8; k < Z1 / TABLE.pitch + 8; k++) { const v = k * TABLE.pitch, runs = []; let from = null;
    for (let x = X0; x <= X1 + STEP; x += STEP) { const z = zAt(x, v), ok = x <= X1 && open(x, z - 1.2) && open(x, z + 1.2); if (ok && from === null) from = x; if (!ok && from !== null) { runs.push([from, x - STEP]); from = null; } }
    for (const [a, b] of runs) { const right = a > 0; let left = b - a; for (;;) { const s = SHORT.find((q) => q.length * A[0] <= left); if (!s) break; const long = s.length * A[0], x = right ? b - left + long / 2 : a + left - long / 2; const t = STEEP.some(([row, at]) => row === k && Math.abs(at - x) < 2) ? SHORT[1] : s, tx = x + (right ? -1 : 1) * (long - t.length * A[0]) / 2; ROADSIDE.push({ x: tx, z: zAt(tx, v), k, n: t.n, length: t.length, state: 0 }); left -= long + 0.6; } } } }
export const SIGNS = [[-15.4, 592.2, 0, 'shock'], [15.4, 592.2, 0, 'slow'], [17.2, 470, -Math.PI / 2, 'shock'], [17.2, 530, -Math.PI / 2, 'shock'], [-11.4, 306, 0, 'slow'], [11.6, 128, 0, 'slow'], [-16, 201.2, Math.PI / 2, 'shock']];

export const SOLIDS = [
  ...TABLES.map((t) => ({ name: 'table', x: t.x, z: t.z, w: TABLE.length, d: TABLE.chord, yaw: YAW, h: 2.6 })),
  ...HUTS.map((q) => ({ name: `hut ${q.number}`, x: q.x, z: q.z, w: HUT.w, d: HUT.d, yaw: q.yaw, h: HUT.h })),
  ...CELLS.map((q) => ({ name: 'battery', x: q.x, z: q.z, w: 8.8, d: 1.65, yaw: q.yaw, h: 2.8 })),
  ...SUB.transformers.map((q) => ({ name: 'transformer', ...q, w: 8.4, d: 6.4, yaw: 0, h: 6 })), ...SUB.gantries.map((g) => ({ name: 'gantry', x: g.x, z: g.z, w: 15, d: 1.6, yaw: 0, h: 12.2 })),
  ...SUB.bus.map(([x, z]) => ({ name: 'busbar', x, z, w: 1, d: 9, yaw: 0, h: 5.4 })), { name: 'control house', ...SUB.house, w: HUT.w, d: HUT.d, h: HUT.h }, ...SUB.mast.map(([x, z]) => ({ name: 'mast', x, z, w: 0.6, d: 0.6, yaw: 0, h: 18 })),
  ...PIERS.map((q) => ({ name: 'pier', x: q.x, z: q.z, w: 1.7, d: 2.8, yaw: 0, h: 8.6 })), ...PLANTERS.map((q) => ({ name: 'planter', x: q.x, z: q.z, w: 1.5, d: 8.4, yaw: 0, h: 0.6 })),
  ...ROBOTS.map((r) => ({ name: 'robot dock', x: r.x, z: r.z, w: 1.3, d: 2.6, yaw: YAW, h: 2.2 })),
  { name: 'tank', ...TANK, w: 9.4, d: 9.4, yaw: 0, h: 6.7 }, { name: 'gatehouse', ...GATEHOUSE, w: 6, d: 4, h: 3.6 },
  ...LAMPS.map(([x, z]) => ({ name: 'lamp', x, z, w: 0.4, d: 0.4, yaw: 0, h: 4.3 })), ...SIGNS.map(([x, z]) => ({ name: 'sign', x, z, w: 0.8, d: 0.2, yaw: 0, h: 2 })),
  ...[[-1, 0], [1, 0]].map(([s]) => ({ name: 'fence side', x: s * FENCE.x, z: 0, w: 0.3, d: 2 * FENCE.z, yaw: 0, h: FENCE.h })), { name: 'fence back', x: 0, z: -FENCE.z, w: 2 * FENCE.x, d: 0.3, yaw: 0, h: FENCE.h },
  ...[-1, 1].map((s) => ({ name: 'fence front', x: s * (FENCE.x + FENCE.gate / 2) / 2, z: FENCE.z, w: FENCE.x - FENCE.gate / 2, d: 0.3, yaw: 0, h: FENCE.h })),
];

// ---- the trackers' turn. dir: toward the sun, in the world; el: its height in degrees. The glass faces the sun as near as an axis lying north-south allows, to 60 deg
// at most; when the sun is so low that a row would shade the next, it leans back just so far that its shadow ends at the next row's foot; at night it lies near flat ----
export const MOST = 60 * D2R, STOW = 3 * D2R, HELD = 40 * D2R;   // HELD: turned west for washing, as the two by the forecourt are
export const LAG = -24 * D2R;   // a drive that stopped in the morning
for (const col of [-1, -2]) TABLES.filter((t) => t.col === col).sort((a, b) => b.k - a.k)[0].state = 1;
// out of step: two crews at work, each on a few rows side by side, and here and there one drive that has stopped. Never a table a robot rides
{ const crew = [[7, 8, 78, 84, 1], [-6, -5, 40, 43, 3], [3, 4, 30, 34, 2]], ridden = new Set(ROBOTS.map((r) => r.table));
  TABLES.forEach((t, i) => { if (ridden.has(i)) t.state = 0; if (t.state !== undefined) return; const c = crew.find(([a, b, e, f]) => t.col >= a && t.col <= b && t.k >= e && t.k <= f), r = Math.sin(t.k * 12.9898 + t.col * 78.233) * 43758.5453, u = r - Math.floor(r); t.state = c ? c[4] : u < 0.006 ? 1 + Math.floor(u / 0.002) : 0; }); }
// by the road three rows on either hand are turned to the driver, the water truck's work of the day
ROADSIDE.forEach((t) => { if (t.x > 0 ? t.x < 40 && t.z > 636 && t.z < 651 : t.x > -80 && t.z > 612 && t.z < 634) t.state = 1; });
export const turnOf = (state, tilt) => [tilt, HELD, LAG, STOW][state];   // a table's own turn
export function tiltOf(dir, el) {
  if (!(el > 0.5)) return STOW;
  let t = Math.atan2(dir.x, Math.max(dir.y, 1e-4)); const c = Math.cos(t) * TABLE.pitch / TABLE.chord;
  if (c < 1) t -= Math.sign(t) * Math.acos(c);
  return Math.max(-MOST, Math.min(MOST, t));
}
