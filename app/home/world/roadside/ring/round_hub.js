// app/home/world/roadside/ring/round_hub.js: THE GREEN ROUND THE HUB'S FOOT, outside the pool that lies round it: palms at even distances where they stand in nobody's way, and low
// shrubs in drifts between them. Open before the gate, and low wherever the dam is looked at from the hub.
//
//   roundHubPlaces({ land, from, seed }) -> { palm, tree, shrub, grass }, as beds.js gives them. from: how far out the pool's outer wall ends, m (pools.js footOf(edge): r1 + wall)
//   makeRoundHub({ kit, TSL, land, breathe, shadow, from }) -> { group, places, dispose }       awaited; touches no scene. Beside the drive's beds, give
//                     its places to makeBeds() as `more` instead: the same draws then do for both
import { AREAS } from '../../areas/plan.js';
import { PATH } from '../../outside/land.js';
import { clump, feet, hung, rng, stand, frame, opens, KEEP } from './beds.js';

export const STRIP = { from: 67, clear: 1.3, wide: 9, palms: 30, gate: 21 * Math.PI / 180, dam: 24 * Math.PI / 180 };   // m: the pool as drawn; bare ground beside its wall; how wide the strip is; and the angles kept open to each side of the gate, and kept low to each side of the dam
const TAU = 2 * Math.PI, off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), GATE = PATH.gate * Math.PI / 180, DAM = Math.atan2(AREAS.dam.z, AREAS.dam.x);

export function roundHubPlaces({ land, from = STRIP.from, seed = 29, fall = null } = {}) {   // fall: aqueduct/fall.js fallPlan: nothing grows under it
  if (!land || typeof land.at !== 'function') throw new Error('round_hub: needs the land'); if (!(from > 0)) throw new Error(`round_hub: the pool cannot end at ${from} m`);
  const R = rng(seed), out = { palm: [], tree: [], shrub: [], grass: [] }, r0 = from + STRIP.clear, r1 = r0 + STRIP.wide;
  // put() is asked in metres round and out, so a clump lies along the strip
  const put = (kind, s, r, scale) => { const a = s / r0, tall = kind === 'palm' || kind === 'tree', x = r * Math.cos(a), z = r * Math.sin(a), [d, v] = frame.local(x, z); if (r < r0 || r > r1 + 2 || off(a, GATE) < STRIP.gate || (d > 0 && Math.abs(v) < KEEP.drive)) return;
    if (fall) { const [a1, b1] = fall.side(x, z); if (Math.abs(a1) < (tall ? 12 : 8.6) && b1 > -3.4) return; }
    if (tall && (r < r0 + 2.4 || off(a, DAM) < STRIP.dam || !opens(d, v))) return; out[kind].push({ x, y: land.at(x, z), z, yaw: R() * TAU, scale, tone: kind === 'palm' ? [0.86 + 0.14 * R(), hung(x, z)] : [R(), R()] }); };
  for (let i = 0; i < STRIP.palms; i++) put('palm', TAU * r0 * i / STRIP.palms, r0 + 2.8, 0.84 + R() * 0.2);
  for (let s = R() * 8; s < TAU * r0; s += 6 + R() * 10) { if (R() < 0.14) continue; const r = r0 + 1.5 + R() * (STRIP.wide - 3), k = R();
    clump(R, put, [s, r], k < 0.14 ? { tall: 'tree', shrubs: 6, grass: 2, wide: 4 } : { shrubs: 7 + Math.floor(R() * 4), grass: 3 }); }
  return feet(out, land, (x, z) => { const [d, v] = frame.local(x, z); return Math.hypot(x, z) > r0 && !(d > 0 && Math.abs(v) < KEEP.drive) && !(fall && Math.abs(fall.side(x, z)[0]) < 8.6); });
}

export const makeRoundHub = (tools) => stand(roundHubPlaces(tools), tools, { name: 'hub-green' });
