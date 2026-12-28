// app/home/world/hub/novice_plan.js: WHERE THE CAR FOR BEGINNERS STANDS. Plain numbers, no three.js: node can read it.
// On a podium under the spiral, a little beside the first bay's line. The hub opens on that bay, and the car there turns across the whole middle of the picture, up to a metre or so over the floor behind it; past
// its blades stand the next bays'. So this one stands a metre up: car and name are over the other's back, between the blades, whichever way that one is turned.
//
//   noviceSpot(S) -> { a, r, x, z, top, yaw, swing, ceil, under, block, via }      S: hubSizes(N)
//     a, r, x, z    its middle, by angle and distance and on the floor; it is looked at from outside, along a      top    where the car stands      yaw    where its nose points: along the ring
//     swing         how far the camera swings to each side        ceil    the lowest of the spiral over it        under(z)    the spiral's underside z m along the ring from its middle        block   { r, along, half, deep, high }  the panel behind the car that carries its name, on the podium: along, toward the car's nose, where it is low
//     via           [x, z] the camera's way passes behind the cars of the ring
import { COL_R, BAY, wrap } from './sizes.js';
import { SLAB } from './roads_shape.js';

export const PLATE_R = 3, STEP = { r: 3.7, h: 0.5 }, TOP = 1, EYE = 6.5;        // m: the podium, the step round it, and how far off the camera looks at the car (areas/protos/flight.js)
const R = 16.9, BESIDE = 0.17, HEAD = 1.95, AIR = 0.36, FINE = 0.01, NEAR = 0.2;   // m from the hub's middle; radians from the first bay's line; m kept free over the podium, and round it and the eye; how finely a place is looked for, and how far before the swing is made less
const SWINGS = [0.45, 0.25, 0.1], LOOK = Array.from({ length: 9 }, (_, i) => i / 4 - 1);   // radians: the less, the closer the columns stand
export const GAP = 7;                                                           // m along the ring from the first bay to where the camera goes in between two

const polar = (a, r) => [r * Math.cos(a), r * Math.sin(a)], near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function noviceSpot(S) {
  const { rr, bays, spiral: P } = S, along = rr - BAY.bladeIn, over = PLATE_R / R, first = bays[0] + BESIDE;
  const stood = [...S.columns.map((c) => [c.x, c.z, COL_R]), ...bays.flatMap((b) => [-1, 1].map((s) => [along * Math.cos(b) - s * BAY.bladeSide * Math.sin(b), along * Math.sin(b) + s * BAY.bladeSide * Math.cos(b), BAY.foot]))];
  const room = (a) => Math.min(...[-1, 0, 1].map((k) => P.y(Math.min(wrap(a + k * over - P.a0) * P.rc, P.turn)) - SLAB)), free = (x, z, m) => stood.every(([p, q, r]) => Math.hypot(x - p, z - q) > m + r + AIR);
  const ok = (a, w) => { const [x, z] = polar(a, R); return room(a) >= TOP + HEAD && free(x, z, STEP.r) && LOOK.every((t) => free(x + EYE * Math.cos(a + t * w), z + EYE * Math.sin(a + t * w), 0)); };
  for (const [w, far] of [...SWINGS.map((v) => [v, NEAR]), [SWINGS[2], Math.PI]]) for (let k = 0; k * FINE < far; k++) for (const s of [1, -1]) { const a = first + s * k * FINE; if (!ok(a, w)) continue;
    const [x, z] = polar(a, R), way = Math.sign(near(a - bays[0])) || 1, gap = bays[0] + way * GAP / rr;
    return { a, r: R, x, z, top: TOP, yaw: -a, swing: w, ceil: room(a), under: (z) => P.y(Math.min(wrap(a + Math.atan2(z, R) - P.a0) * P.rc, P.turn)) - SLAB, block: { r: R - PLATE_R + 0.45, along: 1.15, half: 1.5, deep: 0.08, high: 1.78 }, way, gap, via: polar(gap + (Math.sign(near(a - gap)) || 1) * 4.1 / rr, rr - 4.4) }; }
  throw new Error(`the beginners' car: no free floor for it with ${S.N} cars`);
}

/** the podium and its block as walk/feet.js has solids */
export const noviceSolids = (S) => { const q = noviceSpot(S), B = q.block, c = Math.cos(q.a), s = Math.sin(q.a), bx = B.r * c - B.along * s, bz = B.r * s + B.along * c, disc = (r, y1) => ({ kind: 'disc', name: 'beginners\' podium', x: q.x, z: q.z, r, y0: 0, y1 }); return [disc(STEP.r, STEP.h), disc(PLATE_R, q.top), { kind: 'box', name: 'beginners\' block', x: bx, z: bz, hx: B.deep, hz: B.half, a: q.a, y0: 0, y1: q.top + B.high, stand: false }]; };
