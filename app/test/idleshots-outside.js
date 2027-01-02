// idleshots-outside.js: shots of the building from outside, for the tests only. None is in the table that ships (app/home/world/idleshots.js): every shot there has a car in it. The director can still
// run such shots, seldom and in through dark, and world-idlecam.test.js holds it to that with these.
'use strict';
const BESIDE = [['back', 19], [48.5, 12]];
const SHOTS = [
  { name: 'down into the opening', family: 'hub', about: 'hub', lens: 40, dur: 8, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 24, 52, 50], ['room', 38, 48, 46]], look: [['room', 24, 3, 6], ['room', 38, 3, 6]] },
  { name: 'the arches, close', family: 'hub', about: 'edge', lens: 50, dur: 8, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true, off: BESIDE,
    cam: [['sun', 30, 'edge+34', 2.5], ['sun', 24, 'edge+34', 2.5]], look: [['sun', 8, 'edge+4', 5], ['sun', 2, 'edge+4', 5]] },
  { name: 'the sun behind its rings', family: 'hub', about: 'hub', lens: 35, dur: 8, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true, off: BESIDE,
    cam: [['sun', 184, 122, 2.9], ['sun', 178, 118, 2.9]], look: [['room', 0, 0, 20], ['room', 0, 0, 20]] },
  { name: 'where the water comes down', family: 'hub', about: 'aqueduct', lens: 40, dur: 8, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 80, 94, 2.6], ['room', 72, 92, 2.8]], look: [['room', 42, 72, 10], ['room', 42, 72, 10]] },
  { name: 'in along the road, low', family: 'hub', about: 'gate', lens: 28, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['gate', 0, 'edge+74', 1.3], ['gate', 0, 'edge+17', 1.4]], look: [['gate', 0, 'rr+8', 3.2], ['gate', 0, 'rr+8', 3.2]] },
  { name: 'along the arches', family: 'hub', about: 'edge', lens: 28, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 150, 'edge+20', 2], ['room', 194, 'edge+20', 2]], look: [['room', 170, 'edge+3', 5.4], ['room', 214, 'edge+3', 5.4]] },
  // ---- close by, and looking in ----
  { name: 'framed by two pillars', family: 'hub', about: 'pillar', lens: 85, dur: 8, kind: 'close', ev: -0.2, evNight: 0.5, out: true, dip: true,
    cam: [['gap', 6.6, 'edge+22', 4.8], ['gap', 6.6, 'edge+17', 4.2]], look: [['gap', 6.6, 'rr', 1], ['gap', 6.6, 'rr', 1]] },
  { name: 'through the arches, at the lit cars', family: 'hub', about: 'row', lens: 85, dur: 9, kind: 'close', ev: -0.3, evNight: 0.6, out: true, dip: true,
    cam: [['room', -164, 'edge+46', 6.4], ['room', -154, 'edge+46', 6.4]], look: [['room', -168, 'rr', 1.6], ['room', -160, 'rr', 1.6]] },
  { name: 'a car in the middle of the gate', family: 'hub', about: 'gate', lens: 135, dur: 9, kind: 'close', ev: -0.7, evNight: 0.5, out: true, dip: true,
    cam: [['gate', 0, 'edge+92', 1.2], ['gate', 0, 'edge+80', 1.2]], look: [['gate', 0, 'rr', 2.2], ['gate', 0, 'rr', 2.2]] },
  { name: 'round the outside, the pillars going by', family: 'hub', about: 'edge', lens: 35, dur: 9, kind: 'mid', ev: -0.3, evNight: 0.6, out: true, dip: true,
    cam: [['room', -34, 'edge+11', 3.9], ['room', -10, 'edge+11', 3.9]], look: [['room', -20, 'rr', 1.2], ['room', 4, 'rr', 1.2]] },
  { name: 'up from the planting to its rings', family: 'hub', about: 'green', lens: 28, dur: 9, kind: 'wide', ev: -0.9, evNight: 0.6, out: true, dip: true,
    cam: [['room', -20, 'edge+8.6', 1.8], ['room', -21, 'edge+9.4', 2]], look: [['room', -30, 'edge+2', 3], ['room', -30, 'edge+2', 9]] },
  { name: 'over the end of the drive, to the open gate', family: 'hub', about: 'drive', lens: 50, dur: 9, kind: 'mid', ev: -0.8, evNight: 0.5, out: true, dip: true,
    cam: [['gate', 12, 'edge+66', 7], ['gate', 7, 'edge+54', 6]], look: [['gate', 0, 'edge', 3.4], ['gate', 0, 'edge', 3.4]] },
];
for (const s of SHOTS) for (const [k, x] of Object.entries({ needs: [], least: 1, air: 1, out: false, dip: false })) if (s[k] === undefined) s[k] = x;
module.exports = { SHOTS, RARE: { families: ['hub', 'world'], every: 100 } };
