// app/home/world/idleshots.js: THE SHOWROOM'S IDLE CAMERAS, the one file to edit: the idle time and the table of shots. idlecam.js picks and runs them, in no
// fixed order; idleplace.js works out where each camera stands.
//
// THE FAMILIES
//   'car'       one car, chosen or not. Told by the car itself, its nose and its size, so a shot written once is right for every car in every bay
//   'cars'      many cars in their ring        'inside'  the building from within        'hub'  the building from outside
//   ('world', a place on the map with the hub behind it, still reads, and no shot is of it: the hub holds what is seen from the hub, so a camera stays at it)
//
// EDITING
//   IDLE_S      seconds with no input before the cameras start; 0 turns them off
//   RARE        the families that are a rare sight, and that one shot in how many is of them; null: every shot comes as often as any other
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
const RARE = { families: ['hub', 'world'], every: 100 };   // the outside: one shot in a hundred, some quarter of an hour of idling

// what stands close round the hub: the small round place behind it, on the line of the way out at its back, which moves with the number of cars; and the end of the aqueduct
const BESIDE = [['back', 19], [48.5, 12]];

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
  { name: 'from the roof, down on the ring', family: 'cars', about: 'row', lens: 40, dur: 8, kind: 'wide', ev: 0, evNight: 0.7, least: 3,
    cam: [['ramp', 126, 'rampOut+1.6', 10.2], ['ramp', 122, 'rampOut+1.6', 10.2]], look: [['ramp', 31, 'rr', 1.2], ['ramp', 26, 'rr', 1.2]] },
  { name: 'in at the gate', family: 'cars', about: 'gate', lens: 40, dur: 8, kind: 'mid', ev: -0.4, evNight: 0.3, out: true,
    cam: [['gate', 0, 'edge+30', 1.7], ['gate', 0, 'edge+23', 1.7]], look: [['gate', 0, 'rr', 2.6], ['gate', 0, 'rr', 2.6]] },
  { name: 'the line of light over the cars', family: 'cars', about: 'row', lens: 50, dur: 8, kind: 'mid', ev: 0.3, evNight: 0.4, least: 3,
    cam: [['room', 20, 'rr+6.5', 1.1], ['room', 26, 'rr+6.5', 1.1]], look: [['room', 58, 'rr', 2.5], ['room', 64, 'rr', 2.5]] },
  { name: 'over the ring, under the ceiling', family: 'cars', about: 'row', lens: 28, dur: 8, kind: 'wide', ev: 0.3, evNight: 0.6, least: 3,
    cam: [['room', 200, 'rr+12', 4.2], ['room', 208, 'rr+12', 4.2]], look: [['room', 240, 'rr', 0.8], ['room', 248, 'rr', 0.8]] },
  { name: 'a row of noses, low', family: 'cars', about: 'row', lens: 85, dur: 8, kind: 'close', ev: 0.3, evNight: 0.4, least: 5,
    cam: [['bay', -34, 'rr+6.5', 0.5], ['bay', -30, 'rr+6.5', 0.5]], look: [['bay', 10, 'rr+1', 0.7], ['bay', 14, 'rr+1', 0.7]] },
  { name: 'the first car, from inside the gate', family: 'cars', about: 'gate', lens: 40, dur: 8, kind: 'mid', ev: 0, evNight: 0.3,
    cam: [['gate', -8, 'rr+10', 1.1], ['gate', -2, 'rr+9.2', 1]], look: [['gate', 0, 'rr', 0.9], ['gate', 0, 'rr', 0.9]] },
  { name: 'round the loop, past the cars', family: 'cars', about: 'row', lens: 28, dur: 8, kind: 'wide', ev: 0.5, evNight: 0.5, least: 5,
    cam: [['bay', 16, 'rr+8', 1.1], ['bay', 60, 'rr+8', 1.1]], look: [['bay', 38, 'rr+1', 1], ['bay', 82, 'rr+1', 1]] },
  { name: 'from one car to the next', family: 'cars', about: 'row', lens: 35, dur: 8, kind: 'mid', ev: -0.6, evNight: 0.5, out: true, least: 5,
    cam: [['col', -15, 'rr-9.2', 1.25], ['col', 11, 'rr-9.2', 1.25]], look: [['col', -12, 'rr+6', 1.2], ['col', 14, 'rr+6', 1.2]] },
  { name: 'in under the gate', family: 'cars', about: 'gate', lens: 24, dur: 9, kind: 'wide', ev: 0, evNight: 0.4,
    cam: [['gate', 0, 'edge-1', 1.5], ['gate', 0, 'rr+6.5', 1.4]], look: [['gate', 0, 'ramp', 3], ['gate', 0, 'ramp', 3]] },
  { name: 'one behind the other, from far', family: 'cars', about: 'stack', lens: 135, dur: 8, kind: 'close', ev: 0.2, evNight: 0.4, least: 5,
    cam: [['bay', -38, 'rr+11', 1], ['bay', -36, 'rr+11', 1]], look: [['bay', 0, 'rr', 0.85], ['bay', 0, 'rr', 0.85]] },
  { name: 'only its edge lit, before the gate', family: 'cars', about: 'edgelight', lens: 50, dur: 8, kind: 'mid', ev: -1.5, evNight: -0.3, out: true,
    cam: [['gate', 6, 'rr-10.5', 0.7], ['gate', -4, 'rr-10.5', 0.7]], look: [['gate', 0, 'rr', 0.95], ['gate', 0, 'rr', 0.95]] },
  { name: 'a pillar goes by and uncovers it', family: 'cars', about: 'pillar', lens: 50, dur: 8, kind: 'mid', ev: -0.4, evNight: 0.4,
    cam: [['col', 8.5, 'rr-9.5', 1.1], ['col', -6, 'rr-9.5', 1.1]], look: [['bay', 0, 'rr', 0.95], ['bay', 0, 'rr', 0.95]] },
  { name: 'between the leaves', family: 'cars', about: 'leaves', lens: 85, dur: 8, kind: 'close', ev: 0.2, evNight: 0.4,
    cam: [['room', 27, 'edge+9.5', 2], ['room', 29.5, 'edge+9.5', 2]], look: [['room', 31, 'rr', 1], ['room', 31, 'rr', 1]] },
  { name: 'past one dark flank to the next car', family: 'cars', about: 'next', lens: 50, dur: 8, kind: 'mid', ev: 0, evNight: 0.2, least: 10,
    cam: [['bay', -14, 'rr+8.6', 1.2], ['bay', -10, 'rr+9.6', 1.2]], look: [['bay', 22, 'rr+1.5', 0.8], ['bay', 22, 'rr+1.5', 0.8]] },
  { name: 'down on one, from the spiral', family: 'cars', about: 'spiralview', lens: 85, dur: 8, kind: 'close', ev: 0, evNight: 0.4,
    cam: [['ramp', 146, 'rampOut-0.8', 'deck+1.7'], ['ramp', 151, 'rampOut-0.8', 'deck+1.7']], look: [['ramp', 166, 'rr', 0.8], ['ramp', 166, 'rr', 0.8]] },
  // ---- THE BUILDING FROM INSIDE ----
  { name: 'the foot of the spiral', family: 'inside', about: 'spiral', lens: 28, dur: 8, kind: 'wide', ev: 0, evNight: 0.8,
    cam: [['ramp', -22, 'ramp+7', 1.4], ['ramp', -14, 'ramp+7', 1.6]], look: [['ramp', 60, 'ramp', 3.6], ['ramp', 66, 'ramp', 3.8]] },
  { name: 'up the spiral', family: 'inside', about: 'spiral', lens: 24, dur: 8, kind: 'wide', ev: 0, evNight: 0.7,
    cam: [['ramp', 120, 'ramp', 'deck+1.5'], ['ramp', 146, 'ramp', 'deck+1.5']], look: [['ramp', 178, 'ramp', 'deck+1.9'], ['ramp', 204, 'ramp', 'deck+1.9']] },
  { name: 'the arches in the sun', family: 'inside', about: 'edge', lens: 40, dur: 8, kind: 'mid', ev: -0.8, evNight: 0.6, out: true,
    cam: [['sun', 22, 'rr+8', 1.4], ['sun', 14, 'rr+8', 1.4]], look: [['sun', 4, 'edge+3', 2.8], ['sun', -4, 'edge+3', 2.8]] },
  { name: 'out of the gate, to the Ring', family: 'inside', about: 'ring', lens: 50, dur: 8, kind: 'mid', ev: -1, evNight: 0.5, out: true,
    cam: [['gate', 0, 'edge-2', 1.7], ['gate', 0, 'edge+5', 1.7]], look: [['gate', 0, 190, 15], ['gate', 0, 190, 15]] },
  { name: 'the gate, from the floor', family: 'inside', about: 'gate', lens: 35, dur: 8, kind: 'mid', ev: -0.8, evNight: 0.3, out: true,
    cam: [['gate', 0, 'rr+6', 1.2], ['gate', 0, 'rr+9', 1.2]], look: [['gate', 0, 'edge+7', 2.2], ['gate', 0, 'edge+7', 2.2]] },
  { name: 'up through the opening', family: 'inside', about: 'spiral', lens: 24, dur: 8, kind: 'wide', ev: 0, evNight: 1,
    cam: [['room', -30, 4.7, 1.1], ['room', -8, 4.7, 1.1]], look: [['room', 150, 5, 12], ['room', 172, 5, 12]] },
  { name: 'the roof under its ring', family: 'inside', about: 'roof', lens: 28, dur: 8, kind: 'wide', ev: -0.9, evNight: 0.4, out: true,
    cam: [['room', 40, 'edge-14', 9.4], ['room', 48, 'edge-14', 9.4]], look: [['room', 90, 'edge-9', 10.6], ['room', 98, 'edge-9', 10.6]] },
  { name: 'the panels over the opening', family: 'inside', about: 'roof', lens: 40, dur: 8, kind: 'mid', ev: -0.8, evNight: 0.9, out: true,
    cam: [['room', 130, 'edge-16', 9.2], ['room', 138, 'edge-16', 9.2]], look: [['room', -40, 8, 13.4], ['room', -32, 8, 13.4]] },
  { name: 'up off the spiral, to the sky', family: 'inside', about: 'spiral', lens: 28, dur: 8, kind: 'wide', ev: -0.5, evNight: 0.8,
    cam: [['ramp', 296, 'ramp', 'deck+1.4'], ['ramp', 320, 'ramp', 'deck+1.4']], look: [['ramp', 346, 'ramp+3', 9.4], ['ramp', 366, 'ramp+3', 10]] },
  { name: 'down the spiral, to its trees', family: 'inside', about: 'spiral', lens: 28, dur: 8, kind: 'wide', ev: -0.5, evNight: 0.9,
    cam: [['ramp', 250, 18.3, 11.2], ['ramp', 238, 18.3, 10.9]], look: [['ramp', 78, 5, 1.5], ['ramp', 66, 5, 1.5]] },
  { name: 'the terrace and its pillars', family: 'inside', about: 'roof', lens: 50, dur: 8, kind: 'mid', ev: -0.9, evNight: 0.4, out: true,
    cam: [['room', -30, 'edge-1', 9.5], ['room', -24, 'edge-1', 9.5]], look: [['room', 14, 'edge-2', 10.4], ['room', 20, 'edge-2', 10.4]] },
  { name: 'the butte between the pillars', family: 'inside', about: 'butte', lens: 50, dur: 8, kind: 'mid', ev: -0.9, evNight: 0.4, out: true,
    cam: [['gap', -60, 'rr+5.5', 2.7], ['gap', -60, 'rr+9.5', 2.7]], look: [['gap', -60, 'edge+40', 6.5], ['gap', -60, 'edge+40', 6.5]] },
  // ---- THE HUB FROM OUTSIDE ----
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
    cam: [['gate', 12, 'edge+66', 7], ['gate', 7, 'edge+54', 6]], look: [['gate', 0, 'edge', 3.4], ['gate', 0, 'edge', 3.4]] },];

for (const s of SHOTS) for (const [k, x] of Object.entries({ needs: [], least: 1, air: 1, out: false, dip: false })) if (s[k] === undefined) s[k] = x;   // what a shot does not say

const api = { IDLE_S, ENTRY_S, RETURN_S, DIP_S, CUT_FAR, RARE, SHOTS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180IdleShots = api;
})();
