// app/home/world/areas/protos/plan.js: WHERE THE PROTOS' HUB STANDS and how large it is: a small round place behind the hub, joined to it by a bridge over the pool round the hub's foot.
// Plain numbers, no three.js: node can read it. Metres; angles as hub/sizes.js has them.
//
//   protosPlan({ edge, back, cars }) -> P     edge: how far out the hub reaches (hubEdge); back: the angle its way out at the back lies on (hub/sizes.js back.a); cars: how many bays
//     P.a, P.c                the line from the hub's middle through the bridge, and how far out on it the small place's own middle lies
//     P.bridge                { from, up, pool: [r0, r1], half, side, high, thick }  its lane from the hub's floor, level from `up` on, over the water between the pool's walls
//     P.steps, P.top, P.floorR    three steps up to a round floor
//     P.bays                  [{ t, x, z }]  t from the way in, x out along the line from the place's middle, z across it. As many shares of the circle as bays and one more: the way in is the one left free
//   liftAt(P, along)          the bridge's height
//   place(P, x, z)            the place's own metres to the world's [x, z]
import { footOf } from '../../roadside/ring/pools.js';

export const LOOK = 'stones';                    // 'stones': a ring of standing stones; 'first': one storey of old concrete
export const BRIDGE = { half: 3.6, side: 0.5 };   // its lane, and the parapet beside it
export const R = 25, BAY_R = 3.7, CARS_R = 12.6;
const RISE = 0.3, TREAD = 0.8, CLEAR = 4.5, LEAST = 98;   // m; from: the hub reaches 9.9 m past the inside of the low wall its pillars stand behind

export function protosPlan({ edge, back, cars = 5 }) {
  if (!(edge > 0) || !Number.isFinite(back)) throw new Error(`the protos' hub: it needs the hub's edge and the way out at its back (${edge}, ${back})`);
  const foot = footOf(edge), out = foot.r1 + foot.wall, c = Math.max(LEAST, out + CLEAR + R), n = Math.max(3, Math.round(cars)), top = 3 * RISE;
  const bays = Array.from({ length: n }, (_, i) => { const t = 2 * Math.PI * (i + 1) / (n + 1); return { t, x: -CARS_R * Math.cos(t), z: CARS_R * Math.sin(t) }; });
  return { a: back, c, top, floorR: R - 2 * TREAD, steps: [0, 1, 2].map((i) => ({ r: R - i * TREAD, y: (i + 1) * RISE })), bays, foot,
    bridge: { from: edge - 9.9, up: foot.r0 - foot.wall - 0.4, pool: [foot.r0 - foot.wall / 2, foot.r1 + foot.wall / 2], ...BRIDGE, high: 0.5, thick: 0.3 } };
}
export const liftAt = (P, r) => { const { from, up } = P.bridge, t = Math.max(0, Math.min(1, (r - from) / (up - from))); return P.top * t * t * (3 - 2 * t); };
export const place = (P, x, z) => { const c = Math.cos(P.a), s = Math.sin(P.a), r = P.c + x; return [r * c - z * s, r * s + z * c]; };
