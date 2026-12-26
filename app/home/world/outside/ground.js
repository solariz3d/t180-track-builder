// app/home/world/outside/ground.js: WHERE IN THE DESERT SOMETHING STANDS ALREADY, for whatever grows or lies about. Pure.
//   mouthsHere()                  every mouth in the rock (landdraw.js mouthsOf): the plan's, the river's gate, and the bores at the bridge over the notch. parseLand takes them
//   groundOf({ river }) -> { taken(x, z), hangs(row) }     river: riverwater.js layRiver's
//     taken   is the place wet, on a road or by one, where two meet, or on ground levelled for something        hangs   would this fallen rock hang over a road's cut face or lie in its ditch: how far off it keeps goes by its own size
import { ROADS, SUBSTATION } from '../areas/links.js';
import { AREAS, toLocal, outside } from '../areas/plan.js';
import { meetsIn } from '../hub/roads_meets.js';
import { nearRoads } from './roadline.js';
import { mouthsOf } from './landdraw.js';
import { inRiver } from './riverwater.js';
import { GATE } from './rivergate.js';
import { BORES } from '../areas/rim_bridges/bore.js';

export const mouthsHere = () => mouthsOf([...Object.values(AREAS), GATE, ...BORES]);
export function groundOf({ river }) {
  const byRoad = nearRoads(ROADS), byDug = nearRoads(ROADS.filter((r) => r.lean)), met = meetsIn(ROADS), wet = inRiver(river.rows), built = Object.values(AREAS).filter((p) => p.name !== 'solartower');
  const taken = (x, z) => { if (wet(x, z) || byRoad(x, z, 7) || met(x, z, 4)) return true;
    for (const p of built) { if (Math.abs(x - p.x) > 1600 || Math.abs(z - p.z) > 1600) continue; const a = toLocal(p, x, z); if (p.pads.some((q) => outside(q, ...a) < 3) || (p.terraces && outside(p.footprint, ...a) < 4) || (p.rake && Math.abs(a[0]) < p.rake.w / 2 + 6 && a[1] > -20 && a[1] < 180) || (p.opening && Math.abs(a[0]) < p.opening.w / 2 + 10 && a[1] < 6 && a[1] > -p.opening.depth - 10)) return true; }
    return Math.hypot(x - SUBSTATION.x, z - SUBSTATION.z) < 90; };
  return { taken, hangs: ([x, z, , wide, deep]) => byDug(x, z, 18 + Math.max(wide, deep)) };
}
