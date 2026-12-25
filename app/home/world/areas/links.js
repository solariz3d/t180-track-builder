// app/home/world/areas/links.js: WHAT RUNS BETWEEN THE AREAS, as routes in the world's metres: the roads, the power lines, the water. Pure, like plan.js, which it
// reads. The roads are cut into the ground by tools/hub-land.cjs (run it after a change here) and drawn by outside/desert.js; the aqueduct is the dam's to
// build, the pylons, wires and the substation the nuclear plant's, the pipe either's.
//
//   ROADS       the network's own (outside/network.js), handed on; so is curve, a rounded line through points
//   AQUEDUCT    { p: [[x, y, z], ...], w, head, rock, slot, rib }    y: the water's level, falling all the way. p: its arches over the open ground, from the cliff to the hub; before
//               them, in the water's order, the channel from the dam into the cliff, the way under the rock, the one over the slot, the way through the rib. Its last pier stands where the pool round the hub's foot leaves room (aqueduct/fall.js fallPlan)
//   LINES       [{ name, span, p, crosses }]      pylons(line, land) gives where each stands and which way its arms point
//   SUBSTATION  { x, z, y, w, d, heading }        where the lines meet
//   TOWN_YARD   the same for the small yard by the town, where the dam's line is brought down to what the wooden poles carry (lines/poles.js)
//   PIPE        { p, d }                          the lake to the nuclear plant's reservoirs; the first leg is inside the rock
//   crosses     true for what may cross the clear ground round the hub: the gate's track, one power line and the aqueduct
import { AREAS as A, polar, toWorld, DAM_AXIS } from './plan.js';
import { ROADS, curve } from '../outside/network.js';

export { ROADS, curve };
const own = (name, pts) => pts.map(([x, z]) => toWorld(A[name], x, z));

// it never crosses the view to the dam. From the west power house it goes into the cliff beside it, runs under the mesa, crosses the slot behind the low rib on arches, and
// comes out of the rib's far face, from where the arches cross the open sand. The mouths (aqueduct/mouth.js) stand where one piece ends and the next begins
export const AQUEDUCT = (() => {
  const way = { head: own('dam', [[-123, 245], [-171.5, 276.8]]), rock: curve([...own('dam', [[-171.5, 276.8]]), [1440, 2015], [1510, 1950], [1590, 1870], [1655, 1760], [1655, 1640], [1615, 1520], [1570, 1380], [1545, 1240], [1520, 1090], [1472.4, 946.8]], 24),
    slot: [[1472.4, 946.8], [1438.5, 907.2]], rib: [[1438.5, 907.2], [1359, 853]], p: curve([[1359, 853], [1245, 781], [960, 625], [620, 440], polar(DAM_AXIS - 21.5, 386), polar(DAM_AXIS - 17.6, 136), polar(DAM_AXIS - 20, 74)], 24) };
  const all = Object.values(way).flat(), runs = [0]; for (let i = 1; i < all.length; i++) runs.push(runs[i - 1] + Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]));
  let k = 0; const fall = (33.1 - 20.82) / runs[runs.length - 1]; return { w: 5.2, crosses: true, ...Object.fromEntries(Object.entries(way).map(([name, q]) => [name, q.map(([x, z]) => [x, 33.1 - fall * runs[k++], z])])) }; })();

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
