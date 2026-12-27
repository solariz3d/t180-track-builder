// app/home/world/idleshots.js: THE SHOWROOM'S IDLE CAMERAS, the one file to edit: the idle time and the table of shots. idlecam.js picks and runs them, in no
// fixed order; idleplace.js works out where each camera stands.
//
// FIVE FAMILIES
//   'car'       one car, chosen or not. Told by the car itself, its nose and its size, so a shot written once is right for every car in every bay
//   'cars'      many cars in their ring        'inside'  the building from within        'hub'  the building from outside
//   'world'     a place on the map, the hub behind it
//
// EDITING
//   IDLE_S      seconds with no input before the cameras start; 0 turns them off
//   RARE        the families that are a rare sight, and that one shot in how many is of them; null: every shot comes as often as any other
//   a shot      { name, family, about, lens, dur, kind, ev, evNight, cam: [from, to], look: [from, to] } and, where it has them, out, dip, needs, least, air, off
//     about     one word for what it is a picture of (front, rear, side, wheel, whole, row, gate, spiral, edge, roof, hub, dam and so on), so two of a kind stay apart
//     lens      mm on a 36 mm wide frame: one of 24, 28, 35, 40, 50, 85, 135        dur     seconds on screen
//     kind      'wide' | 'mid' | 'close'            out     true when it looks out of the building (never two wides or two closes in a row)
//     ev        exposure in stops by day (-1 is half as bright)                      evNight the same at night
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
// and has to hold the car all the way round: the camera stands outside the circle the car sweeps, and no way it turns runs far out of the picture.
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
  { name: 'the hub from the canyon floor', family: 'hub', about: 'hub', lens: 28, dur: 8, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', -36, 138, 2.6], ['room', -44, 132, 2.6]], look: [['room', 0, 0, 18], ['room', 0, 0, 18]] },
  { name: 'down into the opening', family: 'hub', about: 'hub', lens: 40, dur: 8, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 24, 52, 50], ['room', 38, 48, 46]], look: [['room', 24, 3, 6], ['room', 38, 3, 6]] },
  { name: 'the gate, from far down the road', family: 'hub', about: 'gate', lens: 135, dur: 8, kind: 'close', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 105.6, 330, 3.2], ['room', 105.2, 290, 3]], look: [['room', 105, 40, 5.2], ['room', 105, 40, 5.2]] },
  { name: 'round it, low in the air', family: 'hub', about: 'hub', lens: 35, dur: 9, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', -20, 170, 42], ['room', 2, 165, 38]], look: [['room', 0, 0, 5], ['room', 0, 0, 5]] },
  { name: 'its rings from above', family: 'hub', about: 'hub', lens: 28, dur: 8, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 200, 70, 150], ['room', 216, 60, 140]], look: [['room', 0, 0, 5], ['room', 0, 0, 5]] },
  { name: 'through an arch of the aqueduct', family: 'hub', about: 'aqueduct', lens: 40, dur: 8, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 34.7, 286, 3.4], ['room', 37.25, 283, 4]], look: [['room', 0, 0, 9], ['room', 0, 0, 9]] },
  { name: 'the arches, close', family: 'hub', about: 'edge', lens: 50, dur: 8, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true, off: BESIDE,
    cam: [['sun', 30, 'edge+34', 2.5], ['sun', 24, 'edge+34', 2.5]], look: [['sun', 8, 'edge+4', 5], ['sun', 2, 'edge+4', 5]] },
  { name: 'the green on its rings', family: 'hub', about: 'edge', lens: 85, dur: 8, kind: 'close', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', -100, 190, 16], ['room', -94, 190, 17]], look: [['room', -97, 40, 11.5], ['room', -93, 40, 11.5]] },
  { name: 'the sun behind its rings', family: 'hub', about: 'hub', lens: 35, dur: 8, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true, off: BESIDE,
    cam: [['sun', 184, 122, 2.9], ['sun', 178, 118, 2.9]], look: [['room', 0, 0, 20], ['room', 0, 0, 20]] },
  { name: 'the spire over the hub', family: 'hub', about: 'butte', lens: 135, dur: 8, kind: 'close', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 97.6, 1200, 14], ['room', 96.6, 1200, 16]], look: [['room', -83, 100, 58], ['room', -83, 100, 58]] },
  { name: 'skimming the roof', family: 'hub', about: 'roof', lens: 24, dur: 8, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 60, 'edge+30', 19], ['room', 60, 'edge+14', 18]], look: [['room', -120, 10, 9], ['room', -120, 10, 9]] },
  { name: 'where the water comes down', family: 'hub', about: 'aqueduct', lens: 40, dur: 8, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 80, 94, 2.6], ['room', 72, 92, 2.8]], look: [['room', 42, 72, 10], ['room', 42, 72, 10]] },
  { name: 'in along the road, low', family: 'hub', about: 'gate', lens: 28, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['gate', 0, 'edge+74', 1.3], ['gate', 0, 'edge+17', 1.4]], look: [['gate', 0, 'rr+8', 3.2], ['gate', 0, 'rr+8', 3.2]] },
  { name: 'rising before it', family: 'hub', about: 'hub', lens: 35, dur: 9, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', -100, 150, 4], ['room', -72, 140, 36]], look: [['room', 0, 0, 9], ['room', 0, 0, 9]] },
  { name: 'along the arches', family: 'hub', about: 'edge', lens: 28, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 150, 'edge+20', 2], ['room', 194, 'edge+20', 2]], look: [['room', 170, 'edge+3', 5.4], ['room', 214, 'edge+3', 5.4]] },
  // ---- THE DRIVE AND THE RING ON IT, the hub behind them. The loop's middle is 190 m out from the gate; its long pools end at 299, the bridge begins there, the round place is at 418 ----
  { name: 'up the drive, through the Ring', family: 'hub', about: 'ring', lens: 35, dur: 9, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['gate', 0, 318, 4], ['gate', 0, 284, 3.2]], look: [['gate', 0, 120, 13], ['gate', 0, 120, 14]] },
  { name: 'along the long pool', family: 'hub', about: 'pool', lens: 28, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['gate', 3.5, 304, 2], ['gate', 4, 270, 1.9]], look: [['gate', 0.6, 190, 12], ['gate', 0.6, 190, 13]] },
  { name: 'the three cars in the Ring', family: 'hub', about: 'ring', lens: 50, dur: 9, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['gate', 0, 292, 3.4], ['gate', 0, 276, 3]], look: [['gate', 0, 190, 17], ['gate', 0, 190, 17.5]] },
  { name: 'round the circle, the water coming down', family: 'hub', about: 'ring', lens: 24, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['gate', -6.75, 225.5, 2.2], ['gate', -3.65, 230.9, 2.2]], look: [['gate', 0, 182, 14], ['gate', 0, 182, 14]] },
  { name: 'over the drive', family: 'hub', about: 'drive', lens: 35, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['gate', 14, 404, 64], ['gate', 9, 384, 56]], look: [['gate', 0, 140, 6], ['gate', 0, 140, 6]] },
  { name: 'rising over the round place', family: 'hub', about: 'drive', lens: 40, dur: 9, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['gate', -3, 452, 6], ['gate', -3, 446, 40]], look: [['gate', 0, 170, 10], ['gate', 0, 170, 8]] },
  // ---- THE WORLD, the hub behind it ----
  { name: 'over the map', family: 'world', about: 'hub', lens: 24, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 236, 420, 120], ['room', 230, 440, 130]], look: [['room', 60, 700, 0], ['room', 58, 700, 0]] },
  { name: 'over the crest of the dam', family: 'world', about: 'dam', lens: 35, dur: 9, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true, needs: ['dam'],
    cam: [['map', 1500, 2560, 346], ['map', 1470, 2530, 338]], look: [['room', 60, 1500, 195], ['room', 60, 1500, 195]] },
  { name: 'down the lake', family: 'world', about: 'dam', lens: 35, dur: 9, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true, needs: ['dam'],
    cam: [['room', 59.4, 3420, 396], ['room', 59.6, 3330, 390]], look: [['room', 60, 1000, 270], ['room', 60, 1000, 270]] },
  { name: 'the steps of the farms', family: 'world', about: 'farm', lens: 35, dur: 9, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true, needs: ['dam', 'farms'],
    cam: [['room', 65, 2230, 96], ['room', 64, 2230, 96]], look: [['room', 60, 1300, 8], ['room', 60, 1300, 8]] },
  { name: 'out of the alcove', family: 'world', about: 'cliffs', lens: 28, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true, needs: ['cliffs'],
    cam: [['map', 144, 1797, 40], ['map', 138, 1789, 40]], look: [['room', 0, 0, 24], ['room', 0, 0, 24]] },
  { name: 'the cliff homes over the hub', family: 'world', about: 'cliffs', lens: 135, dur: 9, kind: 'close', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', -94, 900, 40], ['room', -95.5, 900, 44]], look: [['room', 85.5, 900, 36], ['room', 85.5, 900, 36]] },
  { name: 'the stands down the road', family: 'world', about: 'stands', lens: 135, dur: 9, kind: 'close', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', -75, 760, 64], ['room', -73.8, 760, 66]], look: [['room', 105, 1500, -27], ['room', 105, 1500, -27]] },
  { name: 'the solar tower and the hub', family: 'world', about: 'tower', lens: 35, dur: 9, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true, needs: ['solartower'],
    cam: [['map', -1420, -3230, 150], ['map', -1400, -3200, 156]], look: [['room', -112, 1500, 70], ['room', -112, 1500, 70]] },
  { name: 'over the mirrors', family: 'world', about: 'tower', lens: 28, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true, needs: ['solartower'],
    cam: [['room', -106, 2300, 26], ['room', -106, 2210, 24]], look: [['room', 0, 0, 30], ['room', 0, 0, 30]] },
  { name: 'the tower over the hub', family: 'world', about: 'tower', lens: 135, dur: 9, kind: 'close', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 64, 900, 50], ['room', 65, 900, 52]], look: [['room', -116, 1200, 35], ['room', -116, 1200, 35]] },
  { name: 'from the head of the tower', family: 'world', about: 'tower', lens: 28, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true, needs: ['solartower'],
    cam: [['room', -115.2, 3060, 236], ['room', -115.4, 3030, 234]], look: [['room', -116, 1200, 40], ['room', -116, 1200, 40]] },
  { name: 'the reactors and the gap', family: 'world', about: 'plant', lens: 35, dur: 9, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true, needs: ['nuclear'],
    cam: [['room', 26, 4300, 150], ['room', 25.5, 4250, 146]], look: [['room', 21, 1500, 20], ['room', 21, 1500, 20]] },
  { name: 'the reactors behind the hub', family: 'world', about: 'plant', lens: 135, dur: 9, kind: 'close', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', -158, 900, 70], ['room', -157, 900, 72]], look: [['room', 22, 1500, 46], ['room', 22, 1500, 46]] },
  { name: 'down the lane of the farms', family: 'world', about: 'farm', lens: 50, dur: 9, kind: 'mid', ev: -1, evNight: 0.5, out: true, dip: true, needs: ['dam', 'farms'],
    cam: [['room', 60.6, 2120, 19], ['room', 60.6, 2080, 18]], look: [['room', 0, 0, 14], ['room', 0, 0, 14]] },
  { name: 'over the broad butte', family: 'world', about: 'butte', lens: 28, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', -58, 1060, 262], ['room', -57, 1040, 258]], look: [['room', -56, 200, 30], ['room', -56, 200, 30]] },
  { name: 'past the spire', family: 'world', about: 'butte', lens: 28, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', -74, 820, 40], ['room', -72, 800, 44]], look: [['room', -86, 200, 60], ['room', -86, 200, 60]] },
  { name: 'the line of pylons', family: 'world', about: 'pylons', lens: 85, dur: 9, kind: 'close', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', -36.6, 1420, 30], ['room', -36.9, 1380, 30]], look: [['room', 0, 0, 20], ['room', 0, 0, 20]] },
  { name: 'from the rim over the cliff homes', family: 'world', about: 'cliffs', lens: 24, dur: 9, kind: 'wide', ev: -1, evNight: 0.5, out: true, dip: true,
    cam: [['room', 85, 1890, 458], ['room', 84, 1880, 456]], look: [['room', 83, 300, 0], ['room', 83, 300, 0]] },
];

for (const s of SHOTS) for (const [k, x] of Object.entries({ needs: [], least: 1, air: 1, out: false, dip: false })) if (s[k] === undefined) s[k] = x;   // what a shot does not say

const api = { IDLE_S, ENTRY_S, RETURN_S, DIP_S, CUT_FAR, RARE, SHOTS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180IdleShots = api;
})();
