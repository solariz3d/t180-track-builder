// app/home/world/areas/protos/stage_plan.js: THE STAGE in the middle of the small place behind the hub, for the car to start with: two rounds of stone, one on the other, under a ring of light that hangs in
// the roof's opening. Plain numbers, no three.js: node can read it. Metres, heights over the place's floor (P.top) unless said otherwise; stage.js builds it, flight.js flies round it.
//
//   withStage(P) -> P     plan.js's place with one plate more, the last of P.bays: { x: 0, z: 0, stage: true }
//   stageSpot(P)          where its car stands, in the world: { x, y, z, yaw }
//   stageSolids(P)        the two rounds and their steps as walk/feet.js has solids, in the world
import { place } from './plan.js';

export const STEPS = [{ r: 5.9, h: 0.5 }, { r: 4.5, h: 1 }], TOP = STEPS[1].h;   // each round: its radius, and its upper side
export const STAIR = { at: [0.25, 0.75, 1.25, 1.75].map((t) => t * Math.PI), half: 0.8, deep: 0.42, foot: 0.08 };   // a low step before each round, between the names, as one walks up no more than 0.4 m: where (radians), half its width, how far it stands out, how far its foot stands back
export const HALO = { r: 5.6, y: 7.4, wide: 0.13 };                             // the ring of light: its radius, how high it hangs and how thick it is
const TURNED = 0.45;                                                            // radians: how far the car stands turned from straight across, as seen from the way in

export const stairTop = (i) => ((i ? STEPS[i - 1].h : 0) + STEPS[i].h) / 2;      // half way up its round

export const withStage = (P) => ({ ...P, bays: [...P.bays, { t: 0, x: 0, z: 0, stage: true }] });
export const stageSpot = (P) => { const [x, z] = place(P, 0, 0); return { x, y: P.top + TOP, z, yaw: -P.a + TURNED }; };
export const stageSolids = (P) => { const [x, z] = place(P, 0, 0); return STEPS.flatMap(({ r, h }, i) => [{ kind: 'disc', name: 'stage', x, z, r, y0: 0, y1: P.top + h },
  ...STAIR.at.map((t) => { const m = r + STAIR.deep / 2 - 0.1, [X, Z] = place(P, m * Math.cos(t), m * Math.sin(t)); return { kind: 'box', name: 'stage step', x: X, z: Z, hx: STAIR.deep / 2 + 0.1, hz: STAIR.half, a: P.a + t, y0: 0, y1: P.top + stairTop(i) }; })]); };
