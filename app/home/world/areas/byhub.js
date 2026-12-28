// app/home/world/areas/byhub.js: WHAT THE HUB NEEDS OF A PLACE KILOMETRES OFF. No DOM, no GPU. node --test app/test/world-byhub.test.js
//
// Every eye the hub has stays by it: his own (the glide, on foot, F7: noclip.js) and the idle cameras. So how near an eye can ever come to a thing is known before the thing is made, and what is only for
// somebody nearer than that is never sent to the card: the close version of a place, the near one of a piece, a shadow picture finer than a pixel is wide out there. What shows is the same.
// Whoever flies the land for his work (the track builder) asks for the places whole, and the loader makes them again (index.js whole()).
//
//   STAY                          where the eyes stay: within r m of the line from the hub's middle to the round place at the drive's end, and no higher than top. noclip.js holds F7 to the same numbers
//   nearest(p)                    m: how near an eye may come to a point of the world { x, y, z }; 0 inside
//   closeFor(p, swap)             may a version shown nearer than swap m ever be shown?
//   shadowSize({ center, radius, size })   texels a side: what a pixel can show from there, never more than size
//   kitFor(kit, made)             the kit for such a place: its shadow pictures by shadowSize, each put in `made`
//   thin(root, { empty })         takes the near level off every piece no eye comes near enough to; the far one is its only one then. Returns how many. A piece with nothing for a far version keeps its near one until
//                                 empty is true: its shadow is thrown by it, so that is asked for once the shadows are drawn
//   retire(made)                  the shadows of a place that is taken out of the world: freed, and the kit draws them no more
import { DRIVE } from '../outside/network.js';

export const STAY = Object.freeze({ to: DRIVE.round.at, r: 170, top: 60 });
export const LONG = Math.tan(8.03 * Math.PI / 180);   // half the view of the longest lens an idle camera by the hub looks out with, 85 mm
const PIXEL = 2 * LONG / 1440, LEAST = 128, HYST = 1.08;   // rad a pixel; texels; a piece comes back nearer than it went

export function nearest({ x, y, z }, { to: [tx, tz], r, top } = STAY) {
  const k = Math.max(0, Math.min(1, (x * tx + z * tz) / (tx * tx + tz * tz))), flat = Math.max(0, Math.hypot(x - tx * k, z - tz * k) - r);
  return Math.hypot(flat, Math.max(0, y - top, -y));
}
export const closeFor = (p, swap) => nearest(p) < swap * HYST;

export function shadowSize({ center, radius, size = 2048 }) {
  const [x, y, z] = Array.isArray(center) ? center : [center.x, center.y, center.z], off = nearest({ x, y, z }) - radius; if (!(off > 0)) return size;
  let n = LEAST; while (n < size && 2 * radius / n > off * PIXEL) n *= 2; return Math.min(n, size);
}
export const kitFor = (kit, made) => ({ ...kit, shadow: (o) => { const s = kit.shadow(o.add ? o : { ...o, size: shadowSize(o) }); made.push(s); return s; } });

const bare = (o) => { let none = true; o.traverse((q) => { if (q.isMesh) none = false; }); return none; };
export function thin(root, { empty = false } = {}) {
  const all = []; let n = 0; root.traverse((o) => { if (o.isLOD && o.levels.length === 2) all.push(o); });
  for (const l of all) { const [near, far] = l.levels, e = l.matrixWorld.elements; if (closeFor({ x: e[12], y: e[13], z: e[14] }, far.distance) || (!empty && bare(far.object))) continue;
    l.remove(near.object); l.levels.shift(); far.distance = 0; far.object.visible = true; n++; }
  return n;
}
export function retire(made) { for (const s of made.splice(0)) { s.dispose(); s.later = []; s.drawn = { angleTo: () => 0 }; s.fresh = () => false; } }
