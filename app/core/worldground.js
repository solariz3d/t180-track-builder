// worldground.js: THE GROUND UNDER A CLICK, in the world the track is drawn in. Sums over the land's own heights (app/home/world/outside/land.js), no GPU. An ES module, as the
// world's files are: startarrow.js reaches it by import(), and only once a world stands.
//
//   groundOf(land, rows) -> { under(x, y, z), hit(ray), stand(x, y, z, heading) }      land: desert.js's own { at, floorAt, tiles }; rows: its river's, where it is laid already (laying it takes over half a second)
//     under   what a thing at (x, y, z) stands over: { y, kind }
//               'land'    the land as drawn
//               'floor'   inside a mouth in the rock, for a point under its roof: the mouth's own floor. Over the roof it is the land again
//               'water'   the lake's level or the river's, where that stands over the ground: a road begins on the water, not under it
//               'hub'     the hub's floor, 0
//     hit     where a ray { origin, dir } first meets that: { pos, kind }, or null: into the sky, past the land's edge, or from under the ground. Buildings, plants and bridges are
//             not in the land's heights, so a click on one goes through to the ground behind or under it
//     stand   the height a road beginning there is laid at: LIFT over the ground, and over the higher side where the ground leans across it, so the road is not half buried
import { FLAT, HALF } from '../home/world/outside/land.js';
import { AREAS, LAKE, toLocal, archAt } from '../home/world/areas/plan.js';
import { SHORE, HOLES } from '../home/world/outside/lake_shore.js';
import { mouthsOf } from '../home/world/outside/landdraw.js';
import { layRiver, inRiver } from '../home/world/outside/riverwater.js';
import { GATE, through } from '../home/world/outside/rivergate.js';
import { BORES } from '../home/world/areas/rim_bridges/bore.js';

export const LIFT = 0.3, SIDE = 12, LEAN = 4;   // m: over the ground; how far to either side it looks; the most a side may lift the road (past that it is a wall, not a slope)
const FAR = 16000;

const inRing = (r, x, z) => { let on = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) on = !on; return on; };

export function groundOf(land, rows = layRiver(land, through()).rows) {
  if (!land || typeof land.at !== 'function' || !Array.isArray(land.tiles)) throw new Error('worldground: needs the land');
  const mouths = mouthsOf([...Object.values(AREAS), GATE, ...BORES]), wet = inRiver(rows), top = land.tiles.reduce((m, t) => Math.max(m, t.hi), LAKE.level) + 1;
  const riverLevel = (x, z) => { let best = Infinity, level = -Infinity; for (const r of rows) { const d = (r.x - x) ** 2 + (r.z - z) ** 2; if (d < best) { best = d; level = r.level; } } return level; };
  // the roof over the floor of mouth m at (x, z): its arch at the face, the room's own height behind it
  const roof = (m, x, z) => { const o = m.place.opening, [lx, lz] = toLocal(m.place, x, z); return m.y + (lz > -14 ? archAt(o, lx) : m.size(-lz / o.depth)[1]); };
  const under = (x, y, z) => {
    for (const m of mouths) if (m.inside(x, z) && y <= roof(m, x, z)) return { y: m.y, kind: 'floor' };
    const g = land.at(x, z);
    if (g < LAKE.level && inRing(SHORE, x, z) && !HOLES.some((h) => inRing(h, x, z))) return { y: LAKE.level, kind: 'water' };
    if (wet(x, z)) { const w = riverLevel(x, z); if (w > g) return { y: w, kind: 'water' }; }
    return g < 0 && Math.hypot(x, z) <= FLAT.r ? { y: 0, kind: 'hub' } : { y: g, kind: 'land' };
  };
  const hit = ({ origin: o, dir: d }) => {
    const on = (t) => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], over = (p) => p[1] - under(...p).y, inLand = (p) => Math.abs(p[0]) < HALF && Math.abs(p[2]) < HALF;
    let t = 0;
    if (o[1] > top) { if (d[1] >= 0) return null; t = (top - o[1]) / d[1]; }   // nothing stands higher: straight down to there
    if (inLand(on(t)) && over(on(t)) < 0) return null;
    // a step of a metre close by and a four-hundredth of the way farther off, so a thin rock is not stepped over; then halved to a millimetre
    for (let a = t; a < FAR;) {
      const b = a + Math.max(1, a / 400), p = on(b);
      if (p[1] > top && d[1] >= 0) return null;
      if (inLand(p) && over(p) <= 0) {
        let lo = a, hi = b; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (over(on(m)) <= 0) hi = m; else lo = m; }
        const q = on(hi), u = under(...on(lo)); if (Math.abs(u.y - q[1]) < 0.5) return { pos: [q[0], u.y, q[2]], kind: u.kind };
        const g = under(...q); return { pos: [q[0], g.y, q[2]], kind: g.kind };   // a face too steep to say which side: the ground on the far one
      }
      a = b;
    }
    return null;
  };
  const stand = (x, y, z, heading) => {
    const g = under(x, y, z).y, lx = Math.cos(heading), lz = -Math.sin(heading); let h = g;
    for (const k of [-SIDE, -SIDE / 2, SIDE / 2, SIDE]) { const s = under(x + k * lx, g + LEAN, z + k * lz).y; if (s <= g + LEAN) h = Math.max(h, s); }
    return h + LIFT;
  };
  return { under, hit, stand };
}
