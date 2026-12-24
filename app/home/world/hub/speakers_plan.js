// app/home/world/hub/speakers_plan.js: WHERE THE HUB'S SPEAKERS STAND, for a ring of any number of cars. No three.js and no DOM: what is drawn (speakers.js), what a body bumps
// into (walk/feet.js) and what is heard (sound/music.js) all ask here.
//
//   speakerSpots(S) -> [{ a, r, x, z, at: [x, y, z], forward: [x, y, z] }]    S: hubSizes(N). a, r: its middle; at: where it sounds from; forward: into the hall
//   CAB             its size, m: tall, half its width, half its depth; the foot under it
//
// They stand on the floor with their backs to the wall round the hall, each in the gap the planters leave opposite a car, so none is in a lane or before a car: one to about
// 75 m of wall, never fewer than four, the same on both sides of the gate. Further apart than one hears two of them alike: what lies between them is the hall's.
import { TAU, wrap } from './sizes.js';
export const CAB = Object.freeze({ h: 2.06, half: 0.48, deep: 0.3, foot: { h: 0.1, out: 0.04 } });
const APART = 75, FROM_WALL = 0.06, WALL_IN = 1.2, HORN = 1.62;   // m; behind it; the wall's own face, in from the room's edge (shell_geo.js ringGeo); where it is loudest, m up

export function speakerSpots(S) {
  const r = S.edge - WALL_IN - FROM_WALL - CAB.foot.out - CAB.deep, k = Math.max(4, 2 * Math.round(TAU * r / APART / 2)), step = TAU / k, clear = (S.gate.clear / 2 + S.gate.pierW + 1.5) / r;
  const off = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), bays = S.bays.filter((a) => Math.abs(off(a, S.gate.a)) > clear), taken = new Set();
  return Array.from({ length: k }, (_, i) => { let a = S.gate.a + (i + 0.5) * step;
    const near = bays.filter((b) => !taken.has(b)).sort((p, q) => Math.abs(off(p, a)) - Math.abs(off(q, a)))[0]; if (near !== undefined && Math.abs(off(near, a)) < step / 3) { taken.add(near); a = near; }
    a = wrap(a); const c = Math.cos(a), s = Math.sin(a), f = r - CAB.deep; return { a, r, x: r * c, z: r * s, at: [f * c, HORN, f * s], forward: [-c, 0, -s] }; });
}
