// app/home/world/hub/roads_joins.js: WHERE THE CANYON'S ROADS MEET AND STOP: short pieces laid over the gaps areas/links.js leaves, and each road's own ends.
//   JOINS          more roads, as links.js has them: { name, w, kind, p }. They are drawn on the ground as it lies; the ground is not cut for them
//   markEnds(g)    a group from drawRoads: puts in aRoad.w how many metres a point is from its road's nearer end, so the surface can let it run out there
import { AREAS as A, toWorld } from '../areas/plan.js';
import { curve } from '../areas/links.js';
export { openRoads } from './roads_surface.js';

const own = (name, pts) => pts.map(([x, z]) => toWorld(A[name], x, z));
export const JOINS = [
  // the tar from the solar tower's gate swings into the rim road, and the ground before the gate is worn where trucks wait
  { name: 'out of the tower gate', w: 8.4, kind: 'paved', p: curve(own('solartower', [[0, 1432], [0, 1450], [6, 1464], [22, 1471], [52, 1473.5], [96, 1475.5]]), 4) },
  { name: 'through the tower gate', w: 11, kind: 'paved', p: curve(own('solartower', [[0, 1424], [0, 1455], [-0.5, 1486]]), 4) },
  { name: 'before the tower gate', w: 11, kind: 'dirt', p: curve(own('solartower', [[60, 1476], [30, 1481], [2, 1483], [-22, 1478], [-34, 1464], [-30, 1448]]), 4) },
];

export function markEnds(group) {
  const of = new Map(); for (const m of group.children) { const a = m.geometry.attributes.aRoad; let top = of.get(m.name) || 0; for (let i = 0; i < a.count; i++) top = Math.max(top, a.getY(i)); of.set(m.name, top); }
  for (const m of group.children) { const a = m.geometry.attributes.aRoad, L = of.get(m.name); for (let i = 0; i < a.count; i++) a.setW(i, Math.min(a.getY(i), L - a.getY(i))); a.needsUpdate = true; }
  return group;
}
