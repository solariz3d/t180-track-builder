// app/home/world/areas/links.js: WHAT RUNS BETWEEN THE AREAS, as routes in the world's metres: the roads, the power lines, the water. Pure, like plan.js, which it
// reads. The roads are cut into the ground by tools/hub-land.cjs (run it after a change here) and drawn by outside/desert.js; the aqueduct is the dam's to
// build, the pylons, wires and the substation the nuclear plant's, the pipe either's.
//
//   ROADS       the network's own (outside/network.js), handed on; so is curve, a rounded line through points
//   AQUEDUCT    { p: [[x, y, z], ...], w }        y: the water's level, falling all the way. Its last pier stands where the pool round the hub's foot leaves room (aqueduct/fall.js fallPlan)
//   LINES       [{ name, span, p, crosses }]      pylons(line, land) gives where each stands and which way its arms point
//   SUBSTATION  { x, z, y, w, d, heading }        where the lines meet
//   TOWN_YARD   the same for the small yard by the town, where the dam's line is brought down to what the wooden poles carry (lines/poles.js)
//   PIPE        { p, d }                          the lake to the nuclear plant's reservoirs; the first leg is inside the rock
//   crosses     true for what may cross the clear ground round the hub: the gate's track, one power line and the aqueduct
import { AREAS as A, polar, toWorld, DAM_AXIS } from './plan.js';
import { ROADS, curve } from '../outside/network.js';

export { ROADS, curve };
const own = (name, pts) => pts.map(([x, z]) => toWorld(A[name], x, z));

export const PICK = 'now';   // for the pictures only: now | a | b (none) | c (round to the hub's other side, so that the dam is open from the gate as well)
export const AQUEDUCT = { w: 5.2, crosses: true, p: (() => { const p = curve(PICK === 'a' ? [...own('dam', [[-56, 263]]), ...own('farms', [[-41, -290], [-40, 0], [-40, 300]]), polar(DAM_AXIS - 5, 1200), polar(DAM_AXIS - 11, 640), polar(DAM_AXIS - 15, 136)] : [...own('dam', [[56, 263]]), ...own('farms', [[44, -290], [40, 0], [40, 300]]), polar(DAM_AXIS + 3.5, 1200), ...(PICK === 'c' ? [polar(DAM_AXIS - 7.5, 690), polar(DAM_AXIS - 14, 136), polar(DAM_AXIS - 18, 74)] : [polar(DAM_AXIS + 8, 640), polar(DAM_AXIS + 16, 136), polar(DAM_AXIS + 20, 74)])], 24);
  let s = 0; return p.map(([x, z], i) => { if (i) s += Math.hypot(x - p[i - 1][0], z - p[i - 1][1]); return [x, 33.1 - 0.005 * s, z]; }); })() };

export const SUBSTATION = { ...(([x, z]) => ({ x, z }))(polar(-38, 1600)), y: 5, w: 130, d: 80, heading: 142 };
const arc = (a, b, r) => { const n = Math.max(1, Math.round(Math.abs(b - a) / 9)), out = []; for (let i = 0; i <= n; i++) out.push(polar(a + (b - a) * i / n, r)); return out; };
export const LINES = [
  { name: 'solar farm to solar tower', span: 180, p: [...own('solarfarm', [[120, 600]]), polar(163.5, 2750), polar(163.4, 2350), polar(163, 1640), ...arc(166, 238, 1575), polar(-117.5, 1560)] },
  { name: 'solar tower to substation', span: 180, p: [polar(-114.5, 1560), ...arc(-106, -46, 1575), polar(-40, 1580)] },
  { name: 'nuclear plant to substation', span: 200, p: [...own('nuclear', [[130, 640]]), polar(25, 2850), polar(25.4, 2350), polar(24.6, 1800), polar(18, 1590), ...arc(8, -30, 1575), polar(-36, 1580)] },
  { name: 'substation to hub', span: 170, crosses: true, p: [polar(-38, 1555), polar(-38, 150)] },
  // from the dam's own floor over the river to the bench above the farms' steps, along it, and down its end
  { name: 'dam to town', span: 190, p: [...own('dam', [[-58, 310]]), [930, 2135], [760, 2065], [648, 1950], [610, 1860], [580, 1760], [604, 1640], [648, 1512]] },
];
export const TOWN_YARD = { x: 625, z: 1462, y: 4, w: 46, d: 42, heading: 64 };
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
