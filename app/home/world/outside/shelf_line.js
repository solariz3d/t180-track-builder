// app/home/world/outside/shelf_line.js: THE SHELF ROAD, from the canyon behind the solar farm up on to the east rim, 182 m. That canyon's wall is a cliff with one bench along it, at 180 to
// 190 m, which runs level to the rim road's place; so the road is no ladder of short legs but one long traverse out and one back. It leaves the canyon's east arm, turns back on itself on the floor, climbs
// along the wall's foot to the canyon's mouth and round the corner, turns once more where the wall leans back the most, and comes home over its own first half until the bench takes it. Pure.
//
//   roads(kit) -> [road]     one road of network.js, with `rock` (tools/land/highrock.cjs). kit: high_line.js's own, MEETS, and ROADS with the arm it leaves
//   RANKS, MOUTHS            its rows for roadside/ring/ranks.js and hub/roads_joins.js
// Two legs lie one over the other all the way, so each place of the upper one stands 13.5 m and a third of the height between them away from the lower one, or the rock between would be steeper than 3 up to 1.
import { roadWide } from './widths.js';
const ARM = 'behind the solar farm, east arm';
const ON = 57;   // m: so far its tar and the arm's lie on one another or side by side, for it leaves along that road, and it keeps that one's height; then it climbs
export function roads({ curve, even, runs, highLine, uTurn, MEETS, ROADS }) {
  const arm = ROADS.find((r) => r.name === ARM), rim = ROADS.find((r) => r.name === 'the east rim'), [ex, ez, ey] = MEETS.farmArm, at = [-4522, -1591], i = arm.p.reduce((b, q, k) => (Math.hypot(q[0] - at[0], q[1] - at[1]) < Math.hypot(arm.p[b][0] - at[0], arm.p[b][1] - at[1]) ? k : b), 0), floor = [-4552, -1611], over = [-4579, -1577], north = [-4214, -766], back = [-4251, -770];
  const via = [[...arm.p[i], arm.y[i]], floor, ...uTurn(floor, over, 1), over,
    // out along the wall's foot, and round the corner into the long canyon
    [-4548, -1549], [-4500, -1503], [-4446, -1441], [-4388, -1367], [-4333, -1293], [-4282, -1226.5], [-4234, -1171.5], [-4182, -1138], [-4141, -1084], [-4138, -1020], [-4156, -955], [-4168, -890], [-4184, -822], north, ...uTurn(north, back, -1), back,
    // and back above it
    [-4232, -822], [-4208, -888], [-4194, -950], [-4173, -1020], [-4185, -1068], [-4228, -1097], [-4291, -1141], [-4333, -1204], [-4384, -1270], [-4443, -1345], [-4502, -1411], [-4560, -1470],
    // the bench
    [-4640, -1512], [-4712, -1556], [-4785, -1612], [ex, ez, ey]];
  return [{ name: 'the shelf road', kind: 'paved', w: roadWide(8), wall: true, dark: true, rough: true, ...highLine({ via, joins: [{ road: arm, end: 0, bed: ON }, ...(rim ? [{ road: rim, end: 1 }] : [])] }, { curve, even, runs }), rock: {} }];
}
export const RANKS = { 'the shelf road': [[0, 2.2], [400, 2], [2300, 2.4]] }, MOUTHS = [{ road: 'the shelf road', r: 8 }];
