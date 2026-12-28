// app/home/world/outside/made.js: WHAT OF THE DESERT COMES OUT THE SAME AT EVERY OPENING, worked out in one place: by made_worker.js, which keeps it on the disk, or by the page where that cannot be had. Pure.
//   firstOf({ land, seed, keep }) -> { kept, beds }     what the desert needs before its first picture. land: parseLand's, with ground.js mouthsHere
//     kept    { river, list, tiles, roads }: riverwater.js layRiver; scatter.js scatter, less the rock that would hang over a road; landdraw.js tileShapes; and [the earth roads, the paved ones] as landdraw.js roadsToKeep
//     beds    a Map, a road's name to its roadBed, for sidesOf
//   wildOf(the same) -> { river, list, tiles, earth }  and  tarOf({ land }) -> { paved, beds }     its two halves, which know nothing of each other, so two threads can have one each; halves.js joins them
//   sidesOf({ land, beds }) -> { halos, dress, casts, bags }     what stands beside the roads (roadside/index.js gather), each bag joined to one
//   apart(bags) -> { now, later }     later: the bags of one square seen from close by, which nobody needs before the eye comes near; the rest is now
//   toldOf(bag) -> what is known of one of the later ones before it is read (roadside/index.js asleep)
import { layRiver } from './riverwater.js';
import { through } from './rivergate.js';
import { scatter } from './scatter.js';
import { plantAt } from './plant.js';
import { PATH, pathOff } from './land.js';
import { tileShapes, drawRoads, roadsToKeep } from './landdraw.js';
import { groundOf, mouthsHere } from './ground.js';
import { ROADS } from '../areas/links.js';
import { JOINS, markEnds } from '../hub/roads_joins.js';
import { gather, join, bare, slimmed } from '../roadside/index.js';
import { whole } from '../roadside/lay.js';
import { markOf } from '../roadside/skins.js';
import { rankRoads, earthGives } from '../roadside/ring/ranks.js';
import { firstFrom } from './halves.js';
import { pointsOf } from './points.js';

export const roadsHere = () => [...ROADS, ...JOINS];
const roadsOf = (land, paved, beds) => { const all = roadsHere(), some = all.filter((r) => (r.kind === 'paved') === paved), g = markEnds(drawRoads({ land, roads: some, all, mat: null, dress: bare })); if (paved) rankRoads(g, some); else earthGives(g, all.filter((r) => r.kind === 'paved')); for (const { userData: u } of g.children) if (u.bed) beds.set(u.road, u.bed); return roadsToKeep(g); };
export function wildOf({ land, seed, keep, mouths = mouthsHere(), beds = new Map() }) {
  const river = layRiver(land, through()), { taken, hangs } = groundOf({ river }), list = scatter({ seed, keep, field: plantAt(), land: { normalAt: land.normalAt, pathOff, pathHalf: PATH.half, pathEnd: PATH.r1, taken } });
  for (const k of ['rubble', 'boulder']) list[k] = list[k].filter((q) => !hangs(q));
  return { river, list, tiles: tileShapes({ land, mouths }), earth: roadsOf(land, false, beds) };
}
export function tarOf({ land, beds = new Map() }) { return { paved: roadsOf(land, true, beds), beds }; }
export function firstOf({ land, seed, keep, mouths = mouthsHere() }) {
  const beds = new Map(), wild = wildOf({ land, seed, keep, mouths, beds }); return { kept: firstFrom(wild, tarOf({ land, beds })), beds };
}
export function sidesOf({ land, beds = null }) {
  const { bags, ...rest } = whole(gather({ land, roads: roadsHere(), mark: markOf, beds }));
  return { ...rest, bags: bags.map((b) => { const slim = b.level !== 'far', m = join(b.list); return { ...b, list: [slim ? slimmed(m) : m], joined: true, slim }; }) };
}
// (what shines and a bridge's shadow are small, and their materials have no piece that is seen from afar: one has to be there for its shader to be made)
export const apart = (bags) => { const waits = (b) => b.slim && b.mat !== 'lens' && b.mat !== 'shade'; return { now: bags.filter((b) => !waits(b)), later: bags.filter(waits) }; };
export function toldOf({ mat, level, key, list: [m] }) {
  const { index, ball, turn = 0, ...rest } = m, position = m.position, count = position.length / 3, noughts = rest.aCover === null ? 4 * count : 0, kinds = {}; for (const k in rest) kinds[k] = rest[k] === null ? 'Uint8Array' : rest[k].constructor.name;
  return { mat, level, key, ball, count, index: index ? index.length : turn, wide: !!index && index.BYTES_PER_ELEMENT === 4, kinds, points: pointsOf({ count, array: position, getComponent: (n, k) => position[3 * n + k] }), size: noughts + Object.values(rest).reduce((s, a) => s + (a ? a.byteLength : 0), index ? index.byteLength : 2 * turn) };
}
