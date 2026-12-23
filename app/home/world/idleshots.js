// app/home/world/idleshots.js: THE SHOWROOM'S IDLE CAMERAS, the one file to edit (L365 B). The idle time and the shot table; idlecam.js runs them.
// His 23:11 (12-13): "camera angles that take over and show the whole car park when idle? like a dozen different angles" / "that cycle through";
// his 00:31 (12-14): the whole showroom, not the chosen car. Shots from exo_memory/research/showroom_idle_cameras_2026-12-13.md, every one fixed in the
// room or to a place on the map; the ramp is the centrepiece the loop comes back to (5 and 8); the first and the last frame the chosen car's lit bay.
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
//     from      'bay': turned from the chosen car's bay (0 is the bay's own line); 'sun': from the sun's side; 'room': a bearing on the
//               map (0 west, 90 north, -90 south); 'ramp': from the ramp's start, climbing as the degrees grow; 'gate': from the gateway's middle;
//               'col': from the first line of columns past the chosen bay; 'across': from the line of columns
//               nearest the room's far side from it;
//               'gap': the opening between two of the ring's pillars nearest that bearing on the map, with no tree in it
//     distance  metres from the centre, or a measure of the room plus or minus metres: 'rr' the ring the bays stand on, 'edge' (or 'half') the room's open side,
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
  { name: 'out through the planting to the dam', lens: 40, dur: 7, kind: 'mid', out: true, ev: -1, evNight: 0.5,
    cam: [['gap', 60, 'edge-1.8', 3.0], ['gap', 60, 'edge-1.8', 3.5]], look: [['room', 60, 2750, 70], ['room', 60, 2750, 70]] },   // the dam closes the canyon on this bearing (areas/plan.js)
  { name: 'a column\'s head and the ribs', lens: 85, dur: 6, kind: 'close', ev: 0, evNight: 0,
    cam: [['col', -19, 'edge-9', 1.6], ['col', -17.5, 'edge-9', 1.6]], look: [['col', 0, 'edge-4.5', 5.3], ['col', 0, 'edge-4.5', 5.3]] },   // the outer column, from the loop
  { name: 'out between the columns', lens: 40, dur: 7, kind: 'mid', out: true, ev: -1, evNight: 0.5,
    cam: [['gap', 22, 'edge-1.8', 2.2], ['gap', 22, 'edge-1.8', 2.8]], look: [['room', 21, 3750, 60], ['room', 23, 3750, 60]] },   // toward the west gap
  { name: 'the ramp, from the floor', lens: 24, dur: 9, kind: 'wide', ev: 0, evNight: 0,
    cam: [['across', 3.5, 'rr+4.5', 1.5], ['across', 1.5, 'rr+4.5', 1.5]], look: [['room', 0, 0, 4.2], ['room', 0, 0, 4.2]] },
  { name: 'leaves against the sun', lens: 85, dur: 6, kind: 'close', ev: -0.5, evNight: 0,
    cam: [['sun', -20, 'edge-5.5', 1.3], ['sun', -18.5, 'edge-5.5', 1.3]], look: [['sun', -20, 'edge-0.8', 1.7], ['sun', -18.5, 'edge-0.8', 1.7]] },
  { name: 'out: shafts toward the sun', lens: 28, dur: 7, kind: 'wide', out: true, ev: -1, evNight: 0.5,
    cam: [['gap', -94, 'edge-1.8', 2.2], ['gap', -94, 'edge-1.8', 3.6]], look: [['room', -100, 'edge+300', 22], ['room', -100, 'edge+300', 30]] },   // toward the noon sun (-90)
  { name: 'up the ramp', lens: 40, dur: 9, kind: 'mid', dip: true, ev: 0, evNight: 0,
    cam: [['ramp', 190, 'ramp', 'deck+1.5'], ['ramp', 220, 'ramp', 'deck+1.5']], look: [['ramp', 225, 'ramp', 'deck+1.0'], ['ramp', 255, 'ramp', 'deck+1.0']] },
  { name: 'crane over the ring', lens: 24, dur: 8, kind: 'wide', ev: 0, evNight: 0,
    cam: [['bay', 150, 'rampOut+1.1', 1.2], ['bay', 150, 'rampOut+1.1', 3.6]], look: [['bay', 150, 'rr+4', 0.6], ['bay', 150, 'rr+4', 0.2]] },
  { name: 'out: down the road from the gate', lens: 135, dur: 7, kind: 'close', out: true, dip: true, ev: -1, evNight: 0.5,
    cam: [['gate', 1.5, 'rr+7', 2.4], ['gate', -1.5, 'rr+7', 2.4]], look: [['gate', 0, 3600, 40], ['gate', 0, 3600, 40]] },   // the gate's piers, the road, and the stands at its end
  { name: 'the ring, low', lens: 35, dur: 6, kind: 'mid', ev: 0, evNight: 0,
    cam: [['bay', 50, 'rr+7', 0.6], ['bay', 42, 'rr+7', 0.6]], look: [['bay', 12, 'rr+1', 1.0], ['bay', 4, 'rr+1', 1.0]] },
  { name: 'the lit bay, face on', lens: 40, dur: 7, kind: 'mid', ev: 0, evNight: 0,
    cam: [['bay', 0, 'rr+7', 0.9], ['bay', 0, 'rr+5.25', 0.9]], look: [['bay', 0, 'rr', 0.7], ['bay', 0, 'rr', 0.7]] },
];

const api = { IDLE_S, ENTRY_S, RETURN_S, DIP_S, CUT_FAR, SHOTS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180IdleShots = api;
})();
