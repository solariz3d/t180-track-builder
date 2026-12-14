// framing.cjs (L365 part 7a, C, scratch): THE FOUR OUTWARD SHOTS RE-AIMED to see out, in B's own table shape (idleshots.js), for B to take into
// idleshots.js on b-l365-idlecam (one table edit; this branch draws no camera). The librarian's read of B's contact sheet: at 0.6-2.4 m the outward
// shots are mostly planting and parapet, the city a strip of sky behind the leaves. Here every one stands 3.2-5 m up (over the planting and the
// 1.1 m parapet, under the 6.5 m edge beam) and aims a few degrees up. Two are fixed in the ROOM, not to the sun, so they always stand between the
// columns whatever the hour: the planting shot between the outer row and the parapet (x 12-14, z 36.4: the rail's planting is its foreground), the
// 135 mm down the gap between two outer columns and two fins (x 13.6-14.2 from z -12, 4 m up, so the edge beam is only its top edge). The other two keep B's sun bearing. From deep in the room the
// edge beam hides what stands more than about 4 deg up, so the deep shots see the far and the low ribbons. Lens, time, kind and exposure as B's.
'use strict';
const SHOTS = {
  'out through the planting to the city': { lens: 50, dur: 7, kind: 'mid', out: true, ev: -1, evNight: 0.5,
    cam: [['room', 71.67, 38.35, 3.2], ['room', 68.88, 39.02, 3.2]], look: [['room', 74.48, 560.45, 24], ['room', 74.28, 560.98, 24]] },
  'out between the columns': { lens: 50, dur: 7, kind: 'mid', out: true, ev: -1, evNight: 0.5,
    cam: [['sun', 90, 'edge-7', 3.4], ['sun', 95, 'edge-7', 3.4]], look: [['sun', 90, 'edge+600', 40], ['sun', 95, 'edge+600', 40]] },
  'out: shafts toward the sun': { lens: 28, dur: 7, kind: 'wide', out: true, ev: -1, evNight: 0.5,
    cam: [['sun', 0, 'edge-10', 2.2], ['sun', 0, 'edge-10', 3.6]], look: [['sun', 0, 'edge+300', 22], ['sun', 0, 'edge+300', 30]] },
  'out: the fins, compressed': { lens: 135, dur: 7, kind: 'close', out: true, dip: true, ev: -2, evNight: 0.5,
    cam: [['room', -41.51, 18.11, 4], ['room', -40.28, 18.56, 4]], look: [['room', -88.89, 700.13, 20], ['room', -88.84, 700.14, 20]] },
};
module.exports = { SHOTS };
