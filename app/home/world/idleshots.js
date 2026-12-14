// app/home/world/idleshots.js: THE SHOWROOM'S IDLE CAMERAS, the one file to edit (L365 B). The idle time and the shot table; idlecam.js runs them.
// His 23:11 (12-13): "camera angles that take over and show the whole car park when idle? like a dozen different angles" / "that cycle through";
// his 00:31 (12-14): the whole showroom, not the chosen car. Shots from exo_memory/research/showroom_idle_cameras_2026-12-13.md, every one fixed in the
// room; the ramp is the centrepiece the loop comes back to (5 and 8); the first and the last frame the chosen car's lit bay.
//
// EDITING
//   IDLE_S      seconds with no input before the loop starts; 0 turns the idle cameras off
//   a shot      { name, lens, dur, kind, out, ev, evNight, dip, cam: [from, to], look: [from, to] }
//     lens      mm on a 36 mm wide frame (24 wide ... 135 long)        dur     seconds on screen
//     kind      'wide' | 'mid' | 'close' (the cut rules: never two wides, two closes or two outward shots in a row)
//     out       true when it looks out through the open sides         dip     true: the cut into it goes through dark (big jumps)
//     ev        exposure in stops by day (-1 is half as bright)        evNight the same at night
//     cam, look a point where the camera starts and ends, and the point it looks at; the camera moves at an even speed from one to the other
//   a point     [from, degrees, distance, height], measured round the room's centre (the middle of the ramp), in metres
//     from      'bay': turned from the chosen car's bay (0 is the bay's own line); 'sun': from the sun's side; 'room': from the room (the ramp
//               starts at -90 and climbs as the degrees grow)
//     distance  metres from the centre, or a measure of the room plus or minus metres: 'rr' the ring the bays stand on, 'half' half the slab's side, 'edge' the open side on that bearing,
//               'ramp' the ramp's middle lane, 'rampOut' its outer edge ('half-3' is 3 m inside the open side)
//     height    metres above the floor, or 'deck+1.5': 1.5 m above the ramp's deck at that point
// The measures are the room's own (W.solar.info()), so the shots follow the room when it grows. node --test app/test/world-idlecam.test.js checks
// an edit: the points read, the cut rules, the pan speeds per lens, and a loop of 60-90 s.
(function () {
'use strict';

const IDLE_S = 30;      // s with no input; 0 turns it off
const ENTRY_S = 1.5;    // s: the ease from the hub's camera into the first shot
const RETURN_S = 0.5;   // s: any input glides back to the hub's camera in this time (and the exposure with it); the input still does what it does
const DIP_S = 0.8;      // s: a dip through dark, half out and half in, on a cut marked dip
const CUT_FAR = 15;     // m: a return from further than this cuts instead of gliding

const SHOTS = [
  { name: 'the lit bay, established', lens: 24, dur: 8, kind: 'wide', ev: 0, evNight: 0,
    cam: [['bay', 0, 'half-3', 1.6], ['bay', 0, 'half-5', 1.6]], look: [['bay', 0, 'rr', 0.9], ['bay', 0, 'rr', 0.9]] },
  { name: 'out through the planting to the city', lens: 50, dur: 7, kind: 'mid', out: true, ev: -1, evNight: 0.5,
    cam: [['room', 71.67, 38.35, 3.2], ['room', 68.88, 39.02, 3.2]], look: [['room', 74.48, 560.45, 24], ['room', 74.28, 560.98, 24]] },   // fixed to the room, between the outer row and the parapet
  { name: 'a capital and the coffers', lens: 85, dur: 6, kind: 'close', ev: 0, evNight: 0,   // a column of the outer grid, 2.6 m in from half (x -16.2, z 27 in the room of seven at 16.13 m)
    cam: [['room', 120.96, 'half-12.6', 1.6], ['room', 120.36, 'half-12.6', 1.6]], look: [['room', 120.96, 'half-2.64', 6.0], ['room', 120.96, 'half-2.64', 6.0]] },
  { name: 'out between the columns', lens: 40, dur: 7, kind: 'mid', out: true, ev: -1, evNight: 0.5,
    cam: [['room', -160.5, 'edge-2.33', 2.6], ['room', -163.3, 'edge-2.33', 2.6]], look: [['room', -160.5, 560, 24], ['room', -163.3, 560, 24]] },   // fixed to the room (C, L365 7a): 2.2 m in from the open side, outside the outer row, clear of columns and planting
  { name: 'the ramp, from the floor', lens: 24, dur: 9, kind: 'wide', ev: 0, evNight: 0,
    cam: [['bay', 160, 'rr-4', 0.6], ['bay', 175, 'rr-4', 0.6]], look: [['room', 0, 0, 4.2], ['room', 0, 0, 4.2]] },
  { name: 'leaves against the sun', lens: 85, dur: 6, kind: 'close', ev: -0.5, evNight: 0,
    cam: [['sun', -20, 'edge-5.5', 1.3], ['sun', -18.5, 'edge-5.5', 1.3]], look: [['sun', -20, 'edge-0.8', 1.7], ['sun', -18.5, 'edge-0.8', 1.7]] },
  { name: 'out: shafts toward the sun', lens: 28, dur: 7, kind: 'wide', out: true, ev: -1, evNight: 0.5,
    cam: [['room', -70.5, 'edge-2.33', 2.2], ['room', -70.5, 'edge-2.33', 3.6]], look: [['room', -76.5, 'edge+300', 22], ['room', -76.5, 'edge+300', 30]] },   // fixed to the room (C, L365 7a): toward the noon sun (-78°), 2.2 m in from the open side, clear of the column row
  { name: 'up the ramp', lens: 40, dur: 9, kind: 'mid', dip: true, ev: 0, evNight: 0,
    cam: [['room', 100, 'ramp', 'deck+1.5'], ['room', 130, 'ramp', 'deck+1.5']], look: [['room', 135, 'ramp', 'deck+1.0'], ['room', 165, 'ramp', 'deck+1.0']] },
  { name: 'crane over the ring', lens: 24, dur: 8, kind: 'wide', ev: 0, evNight: 0,
    cam: [['bay', 150, 'rampOut+2.5', 1.2], ['bay', 150, 'rampOut+2.5', 3.6]], look: [['bay', 150, 'rr+4', 0.6], ['bay', 150, 'rr+4', 0.2]] },
  { name: 'out: the fins, compressed', lens: 135, dur: 7, kind: 'close', out: true, dip: true, ev: -2, evNight: 0.5,
    cam: [['room', -41.51, 18.11, 4], ['room', -40.28, 18.56, 4]], look: [['room', -88.89, 700.13, 20], ['room', -88.84, 700.14, 20]] },   // fixed to the room, down the gap between two outer columns and two fins
  { name: 'the ring, low', lens: 35, dur: 6, kind: 'mid', ev: 0, evNight: 0,
    cam: [['bay', 80, 'rr+5', 0.45], ['bay', 70, 'rr+5', 0.45]], look: [['bay', 20, 'rr', 0.7], ['bay', 10, 'rr', 0.7]] },
  { name: 'the lit bay, face on', lens: 40, dur: 7, kind: 'mid', ev: 0, evNight: 0,
    cam: [['bay', 0, 'rr+7', 0.9], ['bay', 0, 'rr+5.25', 0.9]], look: [['bay', 0, 'rr', 0.7], ['bay', 0, 'rr', 0.7]] },
];

const api = { IDLE_S, ENTRY_S, RETURN_S, DIP_S, CUT_FAR, SHOTS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180IdleShots = api;
})();
