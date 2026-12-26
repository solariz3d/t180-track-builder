// app/home/world/outside/clearing.js: WHICH PLANTS AND STONES STAND UNDER WHAT IS BUILT, with no DOM and no three. Every place that comes in is asked about every tile of plants in the
// desert, and hardly any of them lie near it: so a tile is asked once how far it reaches, and only one that a footprint can touch is looked through, against the footprints that touch it.
//
//   const under = openClearing()
//   under(place, footprints, m, count) -> null where nothing of the tile can lie under it, else (j) -> whether its j-th thing does
//     place        { x, z, heading } the footprints stand by     footprints   plan.js outside's shapes, in the place's own metres
//     m, count     the tile's matrices, sixteen numbers each, and how many. They are read for the tile's reach the first time it is asked about, before anything is taken out of it
import { toLocal, toWorld, outside } from '../areas/plan.js';

const CLEAR = 0.6;   // metres kept clear round a footprint
export function openClearing() {
  const reach = new WeakMap();
  const boxOf = (m, count) => { let b = reach.get(m); if (b) return b; b = [Infinity, -Infinity, Infinity, -Infinity];
    for (let j = 0; j < count; j++) { const x = m[16 * j + 12], z = m[16 * j + 14]; if (x < b[0]) b[0] = x; if (x > b[1]) b[1] = x; if (z < b[2]) b[2] = z; if (z > b[3]) b[3] = z; } reach.set(m, b); return b; };
  let last = null, round = [];
  return (place, footprints, m, count) => {
    // each footprint as a circle round it in the world: worked out once for a place
    if (last !== footprints) { last = footprints; round = footprints.map((f) => { const [x, z] = toWorld(place, f.cx ?? f.x ?? 0, f.cz ?? f.z ?? 0); return { f, x, z, r: (f.r || Math.hypot(f.w, f.d) / 2) + CLEAR + 0.4 }; }); }
    const [x0, x1, z0, z1] = boxOf(m, count), near = round.filter((c) => c.x + c.r >= x0 && c.x - c.r <= x1 && c.z + c.r >= z0 && c.z - c.r <= z1); if (!near.length) return null;
    return (j) => { const x = m[16 * j + 12], z = m[16 * j + 14]; let at = null; for (const c of near) { if (Math.abs(x - c.x) > c.r || Math.abs(z - c.z) > c.r) continue; at = at || toLocal(place, x, z); if (outside(c.f, at[0], at[1]) < CLEAR) return true; } return false; };
  };
}
