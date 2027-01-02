// app/home/world/areas/protos/stage_plan.js: THE STAGE in the middle of the small place behind the hub, for the car to start with: two rounds of stone, one on the other, under a ring of light that hangs in
// the roof's opening. Plain numbers, no three.js: node can read it. Metres, heights over the place's floor (P.top) unless said otherwise; stage.js builds it, flight.js flies round it.
//
//   withStage(P) -> P     plan.js's place with one plate more, the last of P.bays: { x: 0, z: 0, stage: true }
//   stageSpot(P)          where its car stands, in the world: { x, y, z, yaw }
//   stageSolids(P)        the two rounds as walk/feet.js has solids, in the world
import { place } from './plan.js';

export const STEPS = [{ r: 5.9, h: 0.5 }, { r: 4.5, h: 1 }], TOP = STEPS[1].h;   // each round: its radius, and its upper side
export const HALO = { r: 5.6, y: 7.4, wide: 0.13 };                             // the ring of light: its radius, how high it hangs and how thick it is
const TURNED = 0.45;                                                            // radians: how far the car stands turned from straight across, as seen from the way in

export const withStage = (P) => ({ ...P, bays: [...P.bays, { t: 0, x: 0, z: 0, stage: true }] });
export const stageSpot = (P) => { const [x, z] = place(P, 0, 0); return { x, y: P.top + TOP, z, yaw: -P.a + TURNED }; };
export const stageSolids = (P) => { const [x, z] = place(P, 0, 0); return STEPS.map(({ r, h }) => ({ kind: 'disc', name: 'stage', x, z, r, y0: 0, y1: P.top + h })); };
