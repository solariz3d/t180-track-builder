// app/home/world/idleshots.js: THE SHOWROOM'S IDLE CAMERAS, the one file to edit: the idle time and the table of shots. idlecam.js picks and runs them, in no
// fixed order; idleplace.js works out where each camera stands.
//
// THE FAMILIES
//   'car'       one car, chosen or not. Told by the car itself, its nose and its size, so a shot written once is right for every car in every bay
//   'cars'      many cars in their ring
//   ('inside', the building from within, 'hub', the building from outside, and 'world', a place on the map with the hub behind it, still read, and no shot is of them)
// EVERY SHOT HAS A CAR IN IT, from its first frame to its last, at least a tenth of the picture wide, in a room of any size (test/world-idleshots.test.js).
//
// EDITING
//   IDLE_S      seconds with no input before the cameras start; 0 turns them off
//   RARE        the families that are a rare sight, and that one shot in how many is of them; null: every shot comes as often as any other
//   FREE        the families whose shots do not wait until what they show far off stands
//   a shot      { name, family, about, lens, dur, kind, ev, evNight, cam: [from, to], look: [from, to] } and, where it has them, out, dip, needs, least, air, off
//     about     one word for what it is a picture of (front, rear, side, wheel, whole, row, gate, spiral, edge, roof, hub, dam and so on), so two of a kind stay apart
//     lens      mm on a 36 mm wide frame: one of 24, 28, 35, 40, 50, 85, 135        dur     seconds on screen
//     kind      'wide' | 'mid' | 'close'            out     true when it looks out of the building (never two wides or two closes in a row)
//     ev        exposure in stops by day (-1 is half as bright)                      evNight the same at night
//     ride      true: the camera goes round with the car's table, so the part it looks at stays in the picture and the hall slides past behind. cam and look are 'own' or 'nose' then. No more than
//               7.5 m from the car's middle: it comes by the bay's two masts, 8.1 m out
//     lensTo    the lens at the end, where it changes: it grows as the camera's distance from what it looks at does, so that keeps its size and what is behind it does not. The number must be what
//               the two distances make of `lens` (a test says so)
//     dip       true: the cut into it goes through dark (big jumps)
//     needs     the areas of the map it shows near to, by name (areas/plan.js): made ready before the cut. A name the world does not have leaves the shot out
//     least     how many cars the ring must hold for it (1 if not given)
//     air       for a shot out on the land: the metres of clear air round its camera, all the way (1 if not given). Nothing nearer is drawn, and the more there is, the finer the
//               card can tell two things far off apart: with too little, a road and the ground under it flicker through each other
//     off       for a shot that goes round the hub with the sun: the bearings its camera keeps out of, each [middle, degrees to either side], the middle a bearing on the map or 'back', the line of the
//               way out at the hub's back; it stands at the nearer edge of one
//     cam, look the point the camera moves from and to, and the point it looks at from and to, both at an even speed
//   a point     [from, degrees, distance, height], in metres. These are measured round the middle of the room (the middle of the ramp):
//     'room'    a bearing on the map (0 west, 90 north, -90 south)         'gate'  from the gateway's middle        'sun'  from the sun's side (the moon's by night)
//     'bay'     from the chosen car's bay (0 is the bay's own line)        'ramp'  from the ramp's start, climbing as the degrees grow
//     'col'     from the first line of columns past the chosen bay         'across' from the line of columns nearest the room's far side from it
//     'gap'     the opening between two of the ring's pillars nearest that bearing on the map, with no tree in it
//               distance: metres, or a measure of the room plus or minus metres: 'rr' the ring the bays stand on, 'edge' (or 'half') the room's open side, 'ramp' the
//               ramp's middle lane, 'rampOut' its outer edge ('edge-3' is 3 m inside the open side). height: metres over the floor, or 'deck+1.5' over the ramp's deck
//   these round the car a car shot is about (in any other shot, 'car' is the chosen one):
//     'car'     degrees from straight out of the ring, metres from the car's middle, metres over the floor
//     'nose'    degrees from where its nose points. distance: metres from its middle, or 'len+2', 2 m past half its length. height: metres, or 'top+0.4' over its roof
//     'own'     ['own', along, across, up], shares of the car: along 1 is the nose's tip and -1 the tail, across 1 its left side, up 1 its roof; each may add
//               metres: '1+2.2' is 2.2 m past the nose, '-1-2' 2 m behind the tail
//   and this one anywhere on the map:
//     'map'     ['map', x, z, y], the world's metres: +x west, +z north, y over the hub's floor
// EVERY CAR TURNS, all the time, through every shot and every cut (turn.js): half a turn in some 8.7 s. A shot of one car is placed by where its nose points at the cut, stays there,
// and has to hold the car all the way round (one that rides turns with it): the camera stands outside the circle the car sweeps, and no way it turns runs far out of the picture.
// HOW CLOSE a car shot may come: at least half the car's length across the picture where it looks, and the camera 1.2 m or more from the car.
// A move stays round one middle: its two ends are both 'map', or both 'own', and so on.
//
// AFTER AN EDIT   node --test app/test/world-idle*.test.js: the points read; the pan is slow enough for the lens; no camera comes near a wall, a leaf, a car or the ground,
// in rooms of 1 to 24 cars; the hub is in sight behind every shot of the world; needs names the right areas.
(function () {
'use strict';

const IDLE_S = 30;      // s with no input; 0 turns it off
const ENTRY_S = 1.5;    // s: the ease from the hub's own camera into the first shot
const RETURN_S = 0.5;   // s: any input glides back to the hub's camera in this time (and the exposure with it); the input still does what it does
const DIP_S = 0.8;      // s: a dip through dark, half out and half in, on a cut marked dip
const CUT_FAR = 15;     // m: a return from further than this cuts instead of gliding
const FREE = ['car', 'cars'];   // these wait for no place out on the land: one that comes in while such a shot runs comes out of its sight, or at the cut (areas/arrive.js). They waited for every place once, some three minutes, and four or five shots went round meanwhile
const RARE = null;   // no family is kept rare: every shot is of cars

const SHOTS = [
  // ---- ONE CAR: told by the car itself, its nose and its size, so each works on any car in any bay ----
  { name: 'low, off the front corner', family: 'car', about: 'front', lens: 35, dur: 8, kind: 'mid', ev: 0, evNight: 0,
    cam: [['nose', -40, 'len+3.8', 0.5], ['nose', -26, 'len+3.5', 0.55]], look: [['own', 0, 0, 0.42], ['own', 0, 0, 0.42]] },
  { name: 'low, off the rear corner', family: 'car', about: 'rear', lens: 35, dur: 8, kind: 'mid', ev: 0, evNight: 0,
    cam: [['nose', 142, 'len+3.8', 0.6], ['nose', 156, 'len+3.5', 0.55]], look: [['own', 0, 0, 0.48], ['own', 0, 0, 0.48]] },
  { name: 'head on', family: 'car', about: 'front', lens: 35, dur: 8, kind: 'mid', ev: 0, evNight: 0,
    cam: [['own', '1+4.2', 0, 0.62], ['own', '1+3.5', 0, 0.58]], look: [['own', 0, 0, 0.48], ['own', 0, 0, 0.48]] },
  { name: 'in profile, sliding by', family: 'car', about: 'side', lens: 28, dur: 8, kind: 'wide', ev: 0, evNight: 0,
    cam: [['own', -0.5, '1+5.1', 0.55], ['own', 0.35, '1+5.1', 0.55]], look: [['own', -0.3, 0, 0.55], ['own', 0.2, 0, 0.55]] },
  { name: 'turning on its table', family: 'car', about: 'whole', lens: 40, dur: 8, kind: 'mid', ev: 0, evNight: 0,
    cam: [['car', 24, 7, 1.9], ['car', 18, 6.8, 1.75]], look: [['car', 0, 0, 0.72], ['car', 0, 0, 0.72]] },
  { name: 'down on it from the lights', family: 'car', about: 'whole', lens: 35, dur: 8, kind: 'mid', ev: 0, evNight: 0,
    cam: [['nose', 62, 'len+3.8', 3.35], ['nose', 44, 'len+3.5', 2.95]], look: [['own', 0, 0, 0.5], ['own', 0, 0, 0.5]] },
  { name: 'dark against the open side', family: 'car', about: 'side', lens: 35, dur: 8, kind: 'mid', ev: -0.8, evNight: 0.5, out: true,
    cam: [['car', 172, 7.3, 0.9], ['car', 186, 7.3, 0.9]], look: [['car', 0, 1.5, 0.95], ['car', 0, 1.5, 0.95]] },
  { name: 'dead astern, drawing back', family: 'car', about: 'rear', lens: 35, dur: 8, kind: 'mid', ev: 0, evNight: 0,
    cam: [['own', '-1-3.5', 0, 0.55], ['own', '-1-4.3', 0, 0.62]], look: [['own', 0, 0, 0.5], ['own', 0, 0, 0.5]] },
  { name: 'low, from its other side', family: 'car', about: 'whole', lens: 40, dur: 8, kind: 'mid', ev: 0, evNight: 0,
    cam: [['car', -30, 6.8, 0.7], ['car', -34, 6.8, 0.7]], look: [['car', 0, 0, 0.6], ['car', 0, 0, 0.6]] },
  { name: 'under the light from the roof', family: 'car', about: 'whole', lens: 28, dur: 8, kind: 'wide', ev: 0, evNight: 0.3,
    cam: [['car', 12, 8.6, 0.5], ['car', 2, 6.9, 0.5]], look: [['car', 0, 0, 1.35], ['car', 0, 0, 1.35]] },
  // ---- RIDING THE TABLE: the camera goes round with the car, so a part of it stays in the picture and the hall slides past behind. At most 7.5 m from its middle: a bay's masts stand at 8.1 ----
  { name: 'the front wheel, down its flank', family: 'car', about: 'wheel', lens: 85, dur: 8, kind: 'close', ev: 0, evNight: 0, ride: true,
    cam: [['own', '0-2.5', '0+6.95', 0.4], ['own', '0-2.9', '0+6.95', 0.4]], look: [['own', 0.62, 0.8, 0.42], ['own', 0.62, 0.8, 0.42]] },
  { name: 'across the nose, to a lamp', family: 'car', about: 'lamp', lens: 50, dur: 8, kind: 'close', ev: 0, evNight: 0, ride: true,
    cam: [['own', '0+4.4', '0+5.6', 0.5], ['own', '0+5.7', '0+4.5', 0.5]], look: [['own', 0.72, 0.4, 0.45], ['own', 0.72, 0.4, 0.45]] },
  { name: 'the haunch, from low behind', family: 'car', about: 'rear', lens: 50, dur: 8, kind: 'close', ev: 0, evNight: 0, ride: true,
    cam: [['own', '0-5.6', '0-4.6', 0.22], ['own', '0-4.8', '0-5.4', 0.22]], look: [['own', -0.55, -0.8, 0.5], ['own', -0.55, -0.8, 0.5]] },
  { name: 'along the roofline', family: 'car', about: 'side', lens: 50, dur: 8, kind: 'mid', ev: 0, evNight: 0, ride: true,
    cam: [['own', '0+1.8', '0-6.6', '1+0.1'], ['own', '0-0.8', '0-6.6', '1+0.1']], look: [['own', 0.15, 0, 0.8], ['own', -0.1, 0, 0.8]] },
  { name: 'over the tail, the way it points', family: 'car', about: 'rear', lens: 35, dur: 8, kind: 'mid', ev: 0, evNight: 0, ride: true,
    cam: [['own', '-1-3.4', 0, '1+0.9'], ['own', '-1-2.9', 0, '1+0.7']], look: [['own', '1+1', 0, 0.5], ['own', '1+1', 0, 0.5]] },
  { name: 'low down its whole side', family: 'car', about: 'side', lens: 35, dur: 8, kind: 'mid', ev: 0, evNight: 0, ride: true,
    cam: [['own', '1+3', '1+2', 0.3], ['own', '1+2.2', '1+2.6', 0.3]], look: [['own', -0.3, 0.4, 0.5], ['own', -0.3, 0.4, 0.5]] },
  { name: 'its nose, slowly nearer', family: 'car', about: 'front', lens: 50, dur: 8, kind: 'mid', ev: 0, evNight: 0, ride: true,
    cam: [['own', '1+4.4', 0, 0.45], ['own', '1+3.7', 0, 0.42]], look: [['own', 0, 0, 0.5], ['own', 0, 0, 0.5]] },
  { name: 'up from a wheel to the whole car', family: 'car', about: 'wheel', lens: 35, dur: 9, kind: 'mid', ev: 0, evNight: 0, ride: true,
    cam: [['own', '0+2.8', '0+5', 0.3], ['own', '0+4.2', '0+6', 1.7]], look: [['own', 0.6, 0.8, 0.42], ['own', 0, 0, 0.55]] },
  // ---- STANDING, the car turning ----
  { name: 'lying on the floor before it', family: 'car', about: 'front', lens: 28, dur: 8, kind: 'wide', ev: 0, evNight: 0.2,
    cam: [['car', -26, 5.9, 0.28], ['car', -18, 5.5, 0.28]], look: [['car', 0, 0, 0.95], ['car', 0, 0, 0.95]] },
  { name: 'from right up under the ceiling', family: 'car', about: 'top', lens: 35, dur: 8, kind: 'mid', ev: 0, evNight: 0,
    cam: [['car', -54, 4.8, 5.1], ['car', -46, 4.8, 6.1]], look: [['car', 0, 0, 0.5], ['car', 0, 0, 0.5]] },
  { name: 'in its black table, then the car', family: 'car', about: 'mirror', lens: 40, dur: 8, kind: 'mid', ev: 0, evNight: 0,
    cam: [['car', 8, 7.4, 1.6], ['car', 4, 7.4, 0.7]], look: [['car', 0, 0, -0.4], ['car', 0, 0, 0.75]] },
  { name: 'back from it, till the ring stands round', family: 'car', about: 'whole', lens: 28, dur: 9, kind: 'wide', ev: 0, evNight: 0.3,
    cam: [['car', -34, 5.4, 0.6], ['car', -34, 10.5, 2.3]], look: [['car', 0, 0, 0.8], ['car', 0, 0, 1.2]] },
  // ---- THE LENS CHANGES: the camera goes one way and the lens the other, so the car keeps its size and the hall behind it does not ----
  { name: 'the hall comes up behind it', family: 'car', about: 'whole', lens: 24, lensTo: 68, dur: 10, kind: 'mid', ev: 0, evNight: 0,
    cam: [['car', 5, 5, 0.7], ['car', 5, 14.1, 1]], look: [['car', 0, 0, 0.75], ['car', 0, 0, 0.75]] },
  { name: 'the hall falls away behind it', family: 'car', about: 'side', lens: 50, lensTo: 24, dur: 9, kind: 'mid', ev: 0, evNight: 0,
    cam: [['car', -38, 11.5, 1.1], ['car', -38, 5.5, 0.9]], look: [['car', 0, 0, 0.75], ['car', 0, 0, 0.75]] },
  // ---- MANY CARS ----
  { name: 'the lit bay from the loop', family: 'cars', about: 'row', lens: 24, dur: 8, kind: 'wide', ev: 0, evNight: 0,
    cam: [['bay', 0, 'rr+10', 0.7], ['bay', 0, 'rr+8.2', 0.7]], look: [['bay', 0, 'rr', 1.7], ['bay', 0, 'rr', 1.7]] },
  { name: 'over a car to the gate', family: 'cars', about: 'gate', lens: 40, dur: 8, kind: 'mid', ev: -0.6, evNight: 0.3, out: true,
    cam: [['gate', 7, 'rr-9', 2.3], ['gate', 4, 'rr-9', 2.6]], look: [['gate', 0, 'edge', 1.7], ['gate', 0, 'edge', 1.7]] },
  { name: 'the ring against the sun', family: 'cars', about: 'row', lens: 50, dur: 8, kind: 'mid', ev: 0.3, evNight: 0.7, least: 5,
    cam: [['sun', 48, 'rr+7', 0.8], ['sun', 42, 'rr+7', 0.8]], look: [['sun', 14, 'rr+1', 1.2], ['sun', 10, 'rr+1', 1.2]] },
  { name: 'the line of light over the cars', family: 'cars', about: 'row', lens: 50, dur: 8, kind: 'mid', ev: 0.3, evNight: 0.4, least: 3,
    cam: [['room', 20, 'rr+6.5', 1.1], ['room', 26, 'rr+6.5', 1.1]], look: [['room', 58, 'rr', 2.5], ['room', 64, 'rr', 2.5]] },
  { name: 'over the ring, under the ceiling', family: 'cars', about: 'row', lens: 28, dur: 8, kind: 'wide', ev: 0.3, evNight: 0.6, least: 5,
    cam: [['room', 200, 'rr+12', 4.2], ['room', 208, 'rr+12', 4.2]], look: [['room', 240, 'rr', 0.8], ['room', 248, 'rr', 0.8]] },
  { name: 'a row of noses, low', family: 'cars', about: 'row', lens: 85, dur: 8, kind: 'close', ev: 0.3, evNight: 0.4, least: 5,
    cam: [['bay', -34, 'rr+6.5', 0.5], ['bay', -30, 'rr+6.5', 0.5]], look: [['bay', 10, 'rr+1', 0.7], ['bay', 14, 'rr+1', 0.7]] },
  { name: 'the first car, from inside the gate', family: 'cars', about: 'gate', lens: 40, dur: 8, kind: 'mid', ev: 0, evNight: 0.3,
    cam: [['gate', -8, 'rr+10', 1.1], ['gate', -2, 'rr+9.2', 1]], look: [['gate', 0, 'rr', 0.9], ['gate', 0, 'rr', 0.9]] },
  { name: 'round the loop, past the cars', family: 'cars', about: 'row', lens: 28, dur: 8, kind: 'wide', ev: 0.5, evNight: 0.5, least: 5,
    cam: [['bay', 16, 'rr+8', 1.1], ['bay', 60, 'rr+8', 1.1]], look: [['bay', 38, 'rr+1', 1], ['bay', 82, 'rr+1', 1]] },
  { name: 'in under the gate', family: 'cars', about: 'gate', lens: 24, dur: 9, kind: 'wide', ev: 0, evNight: 0.4,
    cam: [['gate', 0, 'edge-1', 1.5], ['gate', 0, 'rr+6.5', 1.4]], look: [['gate', 0, 'ramp', 3], ['gate', 0, 'ramp', 3]] },
  { name: 'one behind the other, from far', family: 'cars', about: 'stack', lens: 135, dur: 8, kind: 'close', ev: 0.2, evNight: 0.4, least: 5,
    cam: [['bay', -38, 'rr+11', 1], ['bay', -36, 'rr+11', 1]], look: [['bay', 0, 'rr', 0.85], ['bay', 0, 'rr', 0.85]] },
  { name: 'only its edge lit, before the gate', family: 'cars', about: 'edgelight', lens: 50, dur: 8, kind: 'mid', ev: -1.5, evNight: -0.3, out: true,
    cam: [['gate', 6, 'rr-10.5', 0.7], ['gate', -4, 'rr-10.5', 0.7]], look: [['gate', 0, 'rr', 0.95], ['gate', 0, 'rr', 0.95]] },
  { name: 'a pillar goes by and uncovers it', family: 'cars', about: 'pillar', lens: 50, dur: 8, kind: 'mid', ev: -0.4, evNight: 0.4,
    cam: [['col', 8.5, 'rr-9.5', 1.1], ['col', -6, 'rr-9.5', 1.1]], look: [['bay', 0, 'rr', 0.95], ['bay', 0, 'rr', 0.95]] },
  { name: 'past one dark flank to the next car', family: 'cars', about: 'next', lens: 50, dur: 8, kind: 'mid', ev: 0, evNight: 0.2, least: 10,
    cam: [['bay', -14, 'rr+8.6', 1.2], ['bay', -10, 'rr+9.6', 1.2]], look: [['bay', 22, 'rr+1.5', 0.8], ['bay', 22, 'rr+1.5', 0.8]] },
];

for (const s of SHOTS) for (const [k, x] of Object.entries({ needs: [], least: 1, air: 1, out: false, dip: false })) if (s[k] === undefined) s[k] = x;   // what a shot does not say

const api = { IDLE_S, ENTRY_S, RETURN_S, DIP_S, CUT_FAR, FREE, RARE, SHOTS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180IdleShots = api;
})();
