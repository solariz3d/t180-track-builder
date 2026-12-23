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
//     from      'car': round the chosen car itself: degrees from straight out of the ring, and the distance from the car's middle;
//               'bay': turned from the chosen car's bay (0 is the bay's own line); 'sun': from the sun's side; 'room': a bearing on the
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

// The car is in every shot of the hub; the shots of the map stand out on the land with the hub in them, or its canyon
const SHOTS = [
  { name: 'the lit bay, established', lens: 24, dur: 7, kind: 'wide', ev: 0, evNight: 0,
    cam: [['bay', 0, 'half-3', 1.6], ['bay', 0, 'half-5', 1.6]], look: [['bay', 0, 'rr', 0.9], ['bay', 0, 'rr', 0.9]] },
  { name: 'low past a wheel, to the ribs', lens: 28, dur: 7, kind: 'mid', ev: 0, evNight: 0,
    cam: [['car', 62, 4.6, 0.42], ['car', 44, 4.6, 0.55]], look: [['car', 200, 3, 1.9], ['car', 190, 3, 2.1]] },
  { name: 'over a car to the gate', lens: 40, dur: 7, kind: 'mid', out: true, ev: -0.6, evNight: 0.3,
    cam: [['gate', 7, 'rr-9', 2.3], ['gate', 4, 'rr-9', 2.6]], look: [['gate', 0, 'edge', 1.7], ['gate', 0, 'edge', 1.7]] },   // a car stands on the gate's own bearing
  { name: 'along the flank', lens: 85, dur: 6, kind: 'close', ev: 0, evNight: 0,
    cam: [['car', 82, 8.5, 0.9], ['car', 74, 8.5, 0.9]], look: [['car', 0, 0.6, 0.6], ['car', 0, 0.6, 0.6]] },
  { name: 'out: the hub from the canyon floor', lens: 28, dur: 7, kind: 'wide', out: true, dip: true, ev: -1, evNight: 0.5,
    cam: [['room', 134, 138, 2.6], ['room', 126, 132, 2.6]], look: [['room', 0, 0, 13], ['room', 0, 0, 13]] },
  { name: 'the ring against the sun', lens: 50, dur: 7, kind: 'mid', dip: true, ev: 0.2, evNight: 0,
    cam: [['sun', 48, 'rr+7', 0.8], ['sun', 42, 'rr+7', 0.8]], look: [['sun', 14, 'rr+1', 1.2], ['sun', 10, 'rr+1', 1.2]] },
  { name: 'from the roof, down on the ring', lens: 40, dur: 7, kind: 'wide', ev: 0, evNight: 0,
    cam: [['ramp', 126, 'rampOut+1.6', 10.2], ['ramp', 122, 'rampOut+1.6', 10.2]], look: [['ramp', 31, 'rr', 1.2], ['ramp', 26, 'rr', 1.2]] },   // through the opening, past the trees
  { name: 'out: the hub and the aqueduct', lens: 85, dur: 6, kind: 'close', out: true, dip: true, ev: -1, evNight: 0.5,
    cam: [['room', 101, 980, 34], ['room', 100, 980, 36]], look: [['room', 60, 25, 12], ['room', 60, 25, 12]] },
  { name: 'a crane round the car', lens: 35, dur: 7, kind: 'mid', dip: true, ev: 0, evNight: 0,
    cam: [['car', 38, 7.6, 3.0], ['car', 14, 7.0, 2.2]], look: [['car', 0, 0, 0.7], ['car', 0, 0, 0.9]] },
  { name: 'out: over the map', lens: 24, dur: 8, kind: 'wide', out: true, dip: true, ev: -1, evNight: 0.5,
    cam: [['room', 236, 420, 120], ['room', 230, 440, 130]], look: [['room', 60, 700, 0], ['room', 58, 700, 0]] },   // the hub near, the farms, the aqueduct and the dam behind it
  { name: 'the ring, low', lens: 35, dur: 7, kind: 'mid', dip: true, ev: 0, evNight: 0,
    cam: [['bay', 50, 'rr+7', 0.6], ['bay', 42, 'rr+7', 0.6]], look: [['bay', 12, 'rr+1', 1.0], ['bay', 4, 'rr+1', 1.0]] },
  { name: 'the lit bay, face on', lens: 50, dur: 7, kind: 'mid', ev: 0, evNight: 0,
    cam: [['car', 0, 7, 0.9], ['car', 0, 5.6, 0.9]], look: [['car', 0, 0, 0.7], ['car', 0, 0, 0.7]] },
];

const api = { IDLE_S, ENTRY_S, RETURN_S, DIP_S, CUT_FAR, SHOTS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180IdleShots = api;
})();
