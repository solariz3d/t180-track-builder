// app/home/world/areas/protos/plan.js: WHERE THE PROTOS' HUB STANDS and how large it is: a small round place behind the hub, joined to it by a bridge over the pool round the hub's foot.
// Plain numbers, no three.js: node can read it. Metres; angles as hub/sizes.js has them.
//
//   protosPlan({ edge, back, cars }) -> P     edge: how far out the hub reaches (hubEdge); back: the angle its way out at the back lies on (hub/sizes.js back.a); cars: how many bays
//     P.a, P.c                the line from the hub's middle through the bridge, and how far out on it the small place's own middle lies
//     P.bridge                { from, up, pool: [r0, r1], half, side, high, thick }  its lane from the hub's floor, level from `up` on, over the water between the pool's walls
//     P.steps, P.top, P.floorR    three steps up to a round floor
//     P.bays                  [{ t, x, z }]  t from the way in, x out along the line from the place's middle, z across it. As many shares of the circle as bays and one more: the way in is the one left free
//     P.pillars               [{ a, x, z, half, gate }]  where each pillar meets the floor: its angle round the place's middle (the way in lies at Math.PI), its middle, half its depth there; gate: the two broad ones beside the way in
//     P.under, P.open         the roof's underside over the pillars, in the world's metres, and the opening's radius
//   roofAt(P, r)              the roof's underside r metres from the middle, in the world's metres; within P.open there is none
//   ROOF, BEDS, FAN, FLOOR, BLOCK, LIGHTS    the sizes index.js and names.js build by, each told where it stands
//   liftAt(P, along)          the bridge's height
//   place(P, x, z)            the place's own metres to the world's [x, z]
import { footOf } from '../../roadside/ring/pools.js';

export const BRIDGE = { half: 3.6, side: 0.5 };   // its lane, and the parapet beside it
export const MOST = 9;   // cars: with one more, the first and the last plate would stand hard by the lane in
export const R = 29, BAY_R = 3.9, CARS_R = 15.2;
// r: the pillars' circle; n: the shares of it, one of them the way in, whose two pillars stand `gate` to each side; foot: half a pillar's depth at the floor. under: the underside over the pillars, over the floor; up: how much higher it is at the
// opening; bend: from where it rises. in, out: the roof's two edges; deep: how high its outer edge is; gap: half the way in is left open over, rad
export const ROOF = { r: 24.4, n: 21, gate: 0.262, foot: 0.62, under: 5.5, up: 1.3, bend: 20.6, in: 10.9, out: 27.3, deep: 1.25, gap: 0.2 };
// where the soil lies, by its two radii, and how high over the roof's underside at the pillars
export const BEDS = { out: { r0: 25.3, r1: 26.9, y: 0.98 }, in: { r0: 11.25, r1: 12.35, y: 0.48 + ROOF.up } };
// the sun panels: their two ends, how high those stand over the same underside, how much of a share one covers, and where its two posts stand
export const FAN = { r0: 13.6, r1: 24.7, y0: 1 + ROOF.up, y1: 2 + ROOF.up, cover: 0.62, posts: [15, 23.3] };
// rings of paving stones from the middle out, [from, stones]; the last ends where the steps begin
export const FLOOR = [[0.02, 9], [6, 16], [13, 26], [20, 42]];
export const BLOCK = { out: BAY_R + 1, high: 1.05 };   // the block with a car's name: m from its plate's middle, and its height
export const LIGHTS = { low: 22, hung: ROOF.in + 2, way: { off: 3.3, from: 26.2, to: 12, n: 10 } };   // m from the middle: the lamps let into the floor, and those under the roof; way: two rows of small ones from the bridge's end toward the middle, so far to each side
const RISE = 0.3, TREAD = 0.8, CLEAR = 4.5, LEAST = 98;   // m; from: the hub reaches 9.9 m past the inside of the low wall its pillars stand behind

const TAU = 2 * Math.PI, pillars = () => { const { r, n, gate, foot } = ROOF, one = (a, half, atGate) => ({ a, x: r * Math.cos(a), z: r * Math.sin(a), half, gate: atGate });
  return [...Array.from({ length: n - 2 }, (_, i) => one(Math.PI + TAU * (i + 1.5) / n, foot, false)), ...[-1, 1].map((s) => one(Math.PI + s * gate, foot + 0.3, true))]; };
export function protosPlan({ edge, back, cars = 5 }) {
  if (!(edge > 0) || !Number.isFinite(back)) throw new Error(`the protos' hub: it needs the hub's edge and the way out at its back (${edge}, ${back})`);
  const foot = footOf(edge), out = foot.r1 + foot.wall, c = Math.max(LEAST, out + CLEAR + R), n = Math.max(3, Math.round(cars)), top = 3 * RISE;
  const bays = Array.from({ length: n }, (_, i) => { const t = 2 * Math.PI * (i + 1) / (n + 1); return { t, x: -CARS_R * Math.cos(t), z: CARS_R * Math.sin(t) }; });
  return { a: back, c, top, floorR: R - 2 * TREAD, steps: [0, 1, 2].map((i) => ({ r: R - i * TREAD, y: (i + 1) * RISE })), bays, foot, pillars: pillars(), under: top + ROOF.under, open: ROOF.in,
    bridge: { from: edge - 9.9, up: foot.r0 - foot.wall - 0.4, pool: [foot.r0 - foot.wall / 2, foot.r1 + foot.wall / 2], ...BRIDGE, high: 0.5, thick: 0.3 } };
}
export const roofAt = (P, r) => P.under + ROOF.up * Math.max(0, ROOF.bend - r) / (ROOF.bend - ROOF.in);
export const liftAt = (P, r) => { const { from, up } = P.bridge, t = Math.max(0, Math.min(1, (r - from) / (up - from))); return P.top * t * t * (3 - 2 * t); };
export const place = (P, x, z) => { const c = Math.cos(P.a), s = Math.sin(P.a), r = P.c + x; return [r * c - z * s, r * s + z * c]; };
