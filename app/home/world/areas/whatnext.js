// app/home/world/areas/whatnext.js: WHICH PLACE IS MADE NEXT, with no DOM and no three.js. node --test app/test/world-whatnext.test.js
//
// The places come in one after another for the better part of a minute, so the one that is made next should be the one the eye would miss first. Asked anew before each is begun, with the eye as it is then:
//   1. where the eye stands: a place it is in, or, out in the land, near enough to for the close version (from the hub that is also what lies behind it);
//   2. what can be seen from here: from the hub, all that no rock hides; from out in the land, what lies within NEAR m;
//   3. of those, what the eye is turned to, then what it would turn to next, by STEP degrees to either side;
//   4. and where all that is the same, the fixed list the loader was given.
//
//   const next = createNext({ at, plan, stands })   at(x, z): the land's height; plan: { name: { x, y, z, swap, footprint } } (plan.js); stands: { name: { x, z, r } } where one truly stands whose row says
//                                             another place: the round place behind the hub has the hub's own middle there, and was taken to be where every eye stood
//     await next.learn(names, breathe)          what the hub sees of each, looked for along the land once; breathe() awaited between
//     next.pick(names, camera)                  one of names, which stand in the fixed order; camera: { matrixWorld }, three's own, or null where there is none (then the first)
export const HUB = 150, NEAR = 2500, STEP = 15;   // m from the hub's middle within which an eye is at the hub; m; degrees
const EYE = 6, FROM = 140, PACE = 40, TALL = 25, TALLER = { solartower: 200, nuclear: 150, dam: 90, lookout: 60, pendulum: 60 };   // m: an eye on the hub's upper floor; where the land beyond the hub begins; from one height read to the next; how far a place stands up over its ground
const WITH = { circuit: 'circuit_pits' }, ALL_ROUND = 5000;   // made in the world's own metres, so its row says the hub's middle: it is looked for where this one stands; m: what reaches further than this is on every side of every eye, and near to none
const DEG = 180 / Math.PI;

/** does land stand between an eye at the hub and all of a place? Three lines, to its middle and halfway out to each side */
export function seenFromHub(at, { x, y = 0, z, footprint: f = {} }, tall = TALL) {
  const d = Math.hypot(x, z), r = reach(f); if (d - r <= FROM) return true;
  for (const side of [0, -0.5, 0.5]) { const tx = x - z / d * r * side, tz = z + x / d * r * side, far = Math.hypot(tx, tz), top = (y + tall - EYE) / far; let free = true;
    for (let s = FROM; s < far - r && free; s += PACE) free = (at(tx / far * s, tz / far * s) - EYE) / s < top;
    if (free) return true; }
  return false;
}
const reach = (f = {}) => Math.max(f.r || 0, Math.hypot(f.w || 0, f.d || 0) / 2);

export function createNext({ at, plan, stands = {} }) {
  if (typeof at !== 'function' || !plan) throw new Error('WORLD_WHATNEXT: needs at() and plan');
  const hidden = new Set(), rowOf = (name) => (stands[name] ? { ...stands[name], footprint: { r: stands[name].r } } : plan[WITH[name]] || plan[name]);
  const learn = async (names, breathe = async () => {}) => { for (const n of names) { const p = rowOf(n); if (p && !seenFromHub(at, p, TALLER[n])) hidden.add(n); await breathe(); } };
  const rank = (name, [ex, ez, gx, gz]) => { const p = rowOf(name); if (!p) return 0; const x = p.x - ex, z = p.z - ez, d = Math.hypot(x, z), r = reach(p.footprint); if (r > ALL_ROUND) return 1; const hub = Math.hypot(ex, ez) < HUB; if (d <= (hub ? r : Math.max(r, p.swap || 0))) return 0;
    const inSight = hub ? !hidden.has(name) : d - r < NEAR, flat = Math.hypot(gx, gz); if (flat < 1e-6) return inSight ? 1 : 1000;   // straight up or down: turned to nothing
    const off = Math.acos(Math.max(-1, Math.min(1, (x * gx + z * gz) / (d * flat)))) * DEG - Math.asin(Math.min(1, r / d)) * DEG;
    return (inSight ? 1 : 1000) + Math.floor(Math.max(0, off) / STEP); };
  return { learn, hidden: () => [...hidden],
    pick: (names, camera) => { if (!camera) return names[0]; const m = camera.matrixWorld.elements, eye = [m[12], m[14], -m[8], -m[10]]; if (!eye.every(Number.isFinite)) return names[0];
      let best = names[0], least = Infinity; for (const n of names) { const k = rank(n, eye); if (k < least) { least = k; best = n; } } return best; } };
}
