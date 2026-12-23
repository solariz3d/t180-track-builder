// app/home/world/areas/links.js: WHAT RUNS BETWEEN THE AREAS, as routes in the world's metres: the roads, the power lines, the water. Pure, like plan.js, which it
// reads. The roads are cut into the ground by tools/hub-land.cjs (run it after a change here) and drawn by outside/desert.js; the aqueduct is the dam's to
// build, the pylons, wires and the substation the nuclear plant's, the pipe either's.
//
//   ROADS       [{ name, w, kind: 'dirt' or 'paved', p: [[x, z], ...] }]   w: metres across. Heights are the ground's: land.at after the cut
//   AQUEDUCT    { p: [[x, y, z], ...], w }        y: the water's level, falling all the way
//   LINES       [{ name, span, p, crosses }]      pylons(line, land) gives where each stands and which way its arms point
//   SUBSTATION  { x, z, y, w, d, heading }        where the lines meet
//   PIPE        { p, d }                          the lake to the nuclear plant's reservoirs; the first leg is inside the rock
//   crosses     true for what may cross the clear ground round the hub: the gate's track, one power line and the aqueduct
import { AREAS as A, polar, toWorld, DAM_AXIS } from './plan.js';
import { PATH, pathAngle } from '../outside/land.js';

// a line through points, rounded: [[x, z], ...] every `step` metres or so (a Catmull-Rom curve, so it passes through every point given)
export function curve(p, step = 12) {
  const out = [], g = (i) => p[Math.min(p.length - 1, Math.max(0, i))];
  for (let i = 0; i + 1 < p.length; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), n = Math.max(1, Math.round(Math.hypot(...c.map((v, k) => v - b[k])) / step));
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
  out.push([...p[p.length - 1]]); return out;
}
const own = (name, pts) => pts.map(([x, z]) => toWorld(A[name], x, z));
const rimR = 1536, rim = (a, b) => { const n = Math.max(2, Math.ceil(Math.abs(b - a) / 6)), out = []; for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; out.push(polar(t, rimR + 9 * Math.sin(t * 0.13))); } return out; };
const track = []; for (let r = PATH.r0; r <= PATH.r1; r += 14) { const a = pathAngle(r); track.push([r * Math.cos(a), r * Math.sin(a)]); }

export const ROADS = [
  { name: 'gate track', w: 2 * PATH.half, kind: 'dirt', crosses: true, p: track },
  // the rim road: round the edge of the clear ground, from the solar tower's gate past every way out to the east gap
  { name: 'rim road', w: 7, kind: 'dirt', p: curve(rim(-116, 158)) },
  { name: 'to the nuclear plant', w: 8, kind: 'paved', p: curve([polar(19, rimR), polar(21, 1850), polar(23.4, 2350), polar(23.6, 2850), ...own('nuclear', [[-30, 640]])]) },
  { name: 'to the solar farm', w: 7, kind: 'dirt', p: curve([polar(158, rimR), polar(159.5, 1900), polar(160.5, 2450), polar(162.5, 2850), ...own('solarfarm', [[0, 612]])]) },
  { name: 'the narrow way', w: 7, kind: 'paved', p: curve([polar(-60, rimR), polar(-57.5, 1850), [1290, -1800], ...own('cave', [[40, 74], [-150, 92]]), [2330, -2010], [2800, -1990], ...own('base', [[-120, 660]])]) },
  { name: 'to the dam', w: 6, kind: 'dirt', p: curve([polar(DAM_AXIS - 0.4, rimR), ...own('farms', [[14, 300], [16, 0], [10, -300]]), ...own('dam', [[-14, 260], [-20, 170]])]) },
  { name: 'to the dwellings', w: 4.5, kind: 'dirt', p: curve([polar(82, rimR), ...own('cliffs', [[60, 196], [128, 150], [96, 112], [-60, 82], [-138, 56], [-116, 34], [-98, 12], [-84, 10]])]) },
  { name: 'behind the stands', w: 6, kind: 'dirt', p: curve(own('grandstand', [[-300, 190], [-345, 60], [-340, -140], [-240, -272], [0, -292], [240, -272], [340, -140], [345, 60], [300, 190]])) },
];

export const AQUEDUCT = { w: 5.2, crosses: true, p: (() => { const p = curve([...own('dam', [[62, 84], [58, 210]]), ...own('farms', [[44, -290], [40, 0], [40, 300]]), polar(DAM_AXIS + 3.5, 1200), polar(DAM_AXIS + 8, 640), polar(DAM_AXIS + 16, 136)], 24);
  let s = 0; return p.map(([x, z], i) => { if (i) s += Math.hypot(x - p[i - 1][0], z - p[i - 1][1]); return [x, 34 - 0.005 * s, z]; }); })() };

export const SUBSTATION = { ...(([x, z]) => ({ x, z }))(polar(-38, 1600)), y: 5, w: 130, d: 80, heading: 142 };
const arc = (a, b, r) => { const n = Math.max(1, Math.round(Math.abs(b - a) / 9)), out = []; for (let i = 0; i <= n; i++) out.push(polar(a + (b - a) * i / n, r)); return out; };
export const LINES = [
  { name: 'solar farm to solar tower', span: 180, p: [...own('solarfarm', [[120, 600]]), polar(163.5, 2750), polar(163.4, 2350), polar(163, 1640), ...arc(166, 238, 1575), polar(-117.5, 1560)] },
  { name: 'solar tower to substation', span: 180, p: [polar(-114.5, 1560), ...arc(-106, -46, 1575), polar(-40, 1580)] },
  { name: 'nuclear plant to substation', span: 200, p: [...own('nuclear', [[130, 640]]), polar(25, 2850), polar(25.4, 2350), polar(24.6, 1800), polar(18, 1590), ...arc(8, -30, 1575), polar(-36, 1580)] },
  { name: 'substation to hub', span: 170, crosses: true, p: [polar(-38, 1555), polar(-38, 150)] },
];
export const PIPE = { d: 1.8, p: [polar(41, 4200), polar(34.5, 4060), ...own('nuclear', [[560, 380], [520, 420]])] };

export const lengthOf = (p) => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(...p[i].map((v, k) => v - p[i - 1][k])); return s; };
// a pylon at every corner and evenly between them: [{ x, y, z, yaw, turn }], y the ground's, yaw a group's rotation.y with its arms across the line, turn the
// corner's angle in degrees (a big one wants the stouter kind)
export function pylons(line, land) {
  const p = line.p, spots = []; for (let i = 0; i + 1 < p.length; i++) { const L = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), n = Math.max(1, Math.round(L / line.span)); for (let k = 0; k < n; k++) spots.push([p[i][0] + (p[i + 1][0] - p[i][0]) * k / n, p[i][1] + (p[i + 1][1] - p[i][1]) * k / n]); }
  spots.push(p[p.length - 1]);
  return spots.map(([x, z], i) => { const a = spots[Math.max(0, i - 1)], b = spots[Math.min(spots.length - 1, i + 1)], dir = (u, v) => Math.atan2(v[0] - u[0], v[1] - u[1]);
    let turn = i && i + 1 < spots.length ? dir([x, z], b) - dir(a, [x, z]) : 0; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI; return { x, y: land.at(x, z), z, yaw: dir(a, b), turn: turn * 180 / Math.PI }; });
}
