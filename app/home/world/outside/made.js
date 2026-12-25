// app/home/world/outside/made.js: WHAT OF THE DESERT COMES OUT THE SAME AT EVERY OPENING, worked out in one place: by made_worker.js, which keeps it on the disk, or by the page where that cannot be had. Pure.
//   firstOf({ land, seed, keep }) -> { kept, beds }     what the desert needs before its first picture. land: parseLand's, with ground.js mouthsHere
//     kept    { river, list, tiles, roads }: riverwater.js layRiver; scatter.js scatter, less the rock that would hang over a road; landdraw.js tileShapes; and [the earth roads, the paved ones] as landdraw.js roadsToKeep
//     beds    a Map, a road's name to its roadBed, for sidesOf
//   sidesOf({ land, beds }) -> { halos, dress, casts, bags }     what stands beside the roads (roadside/index.js gather), each bag joined to one
import { layRiver } from './riverwater.js';
import { through } from './rivergate.js';
import { scatter } from './scatter.js';
import { plantAt } from './plant.js';
import { PATH, pathOff } from './land.js';
import { tileShapes, drawRoads, roadsToKeep } from './landdraw.js';
import { groundOf, mouthsHere } from './ground.js';
import { ROADS } from '../areas/links.js';
import { JOINS, markEnds } from '../hub/roads_joins.js';
import { gather, join, bare } from '../roadside/index.js';
import { whole } from '../roadside/lay.js';
import { markOf } from '../roadside/skins.js';
import { rankRoads } from '../roadside/ring/ranks.js';

export const roadsHere = () => [...ROADS, ...JOINS];
export function firstOf({ land, seed, keep, mouths = mouthsHere() }) {
  const river = layRiver(land, through()), { taken, hangs } = groundOf({ river }), list = scatter({ seed, keep, field: plantAt(), land: { normalAt: land.normalAt, pathOff, pathHalf: PATH.half, pathEnd: PATH.r1, taken } });
  for (const k of ['rubble', 'boulder']) list[k] = list[k].filter((q) => !hangs(q));
  const all = roadsHere(), beds = new Map(), roads = [false, true].map((paved) => { const some = all.filter((r) => (r.kind === 'paved') === paved), g = markEnds(drawRoads({ land, roads: some, all, mat: null, dress: bare })); if (paved) rankRoads(g, some); for (const { userData: u } of g.children) if (u.bed) beds.set(u.road, u.bed); return roadsToKeep(g); });
  return { kept: { river, list, tiles: tileShapes({ land, mouths }), roads }, beds };
}
export function sidesOf({ land, beds = null }) {
  const { bags, ...rest } = whole(gather({ land, roads: roadsHere(), mark: markOf, beds }));
  return { ...rest, bags: bags.map((b) => ({ ...b, list: [join(b.list)], joined: true })) };
}
