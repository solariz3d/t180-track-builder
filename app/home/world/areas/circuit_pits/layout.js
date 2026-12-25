// app/home/world/areas/circuit_pits/layout.js: WHERE EVERYTHING STANDS along the start straight of the race circuit. Plain data, no imports: every file of this place and
// anything outside it (the track's builder, the land's) reads the same numbers.
//
// THE FRAME. Metres. x runs along the straight the way the cars race, 0 at the start line. z runs across it: + is the pit side (the driver's right, the inside of the lap),
// - is the main stand's side. y is up, 0 the level of the track and of every paved floor here. The plan's row turns this frame into the world (index.js: +x of this frame is
// the area's own +x, +z its +z).
//
// FROM THE STAND TO THE BACK OF THE PADDOCK, across z:
//   -142 plaza -80 | food row -70 | walk -39.5 | MAIN STAND -21.5 | front walk, fence, service road -9.5 | verge -7.5 | TRACK +7.5 | verge 9.5 | wall and platform 12.5 |
//   PIT LANE 27.5 | GARAGES 45.5 | gallery 51.5 | apron 63.5 | lorries 83.5 | road 93.5 | awnings 113.5 | road 121.5 | sheds 141.5 (paving ends 125.5) | loose gravel 211.5 | fence 219.5
export const FLOOR = 0, PAINT_Y = 0.006;                       // every floor's top; the underside of paint laid on one (a line is 0.012 thick)
export const TRACK = { half: 7.5, x0: -520, x1: 480 };         // the straight as it lies in this place: 15 m wide, 1,000 m long
export const LINE = { x: 0, deep: 0.8 };                       // the chequered finish line, its leading edge at x
export const GRID = { first: -8, step: 8, slots: 26, off: 3.4, bar: 2.6 };   // slot n (1 is pole): its front bar at x = first - (n - 1) * step; odd n on z = -off (the stand's side), even on +off
export const GANTRY = { x: 18, clear: 5.6, z0: -9.2, z1: 9.4 };              // the start lights' gantry: its legs in the two verges
export const VERGE = { in: 9.5, out: -9.5 };                   // the track's edge to here is flush verge, both sides
export const WALL = { z0: 9.5, z1: 12.5, x0: -225, x1: 105 };  // the pit wall on the track's side of a platform 0.35 over the lane; gates at the line and every 25 m
export const LANE = { z0: 12.5, z1: 27.5, fast: 3.5, x0: -420, x1: 320, entry: -225, exit: 105 };   // the pit lane: it leaves the track from x0 to entry and joins it from exit to x1
export const PITS = { x0: -200, x1: 80, z0: 27.5, z1: 45.5, back: 51.5, high: 9, bay: 7, door: 6, doorHigh: 4, garages: 36, control: { x0: 52, x1: 80 } };
//   garage n (1 nearest the pit exit) stands from x = control.x0 - n * bay to control.x0 - (n - 1) * bay. Race control is the last 28 m, by the start line; the podium is its
//   first-floor balcony, facing the stand
export const TOWER = { x: 97, z: 39, high: 33 };               // the timing tower, built like a desert water tower: its board faces -z (the stand) and -x (the grid)
export const STAND = { x0: -100, x1: 80, z0: -21.5, z1: -39.5, rows: 22, first: 2.5, top: 11, roof: 15 };   // row 1's feet 2.5 m up at z0, the last row's at 11 m by z1; the roof's edge 15 m up
export const WALK = { z0: -39.5, z1: -69.5 }, FOOD = { z0: -69.5, z1: -79.5 }, PLAZA = { z0: -79.5, z1: -142.5, x0: -180, x1: 160 };
export const BRIDGE = { x: 150, z0: -24, z1: 34, clear: 6, deck: 5.5 };   // the footbridge over track and pit exit, stairs at both ends
export const PADDOCK = { x0: -420, x1: 200, apron: [51.5, 63.5], lorries: [63.5, 83.5], road: [83.5, 93.5], awnings: [93.5, 113.5], road2: [113.5, 121.5], sheds: [121.5, 141.5], paved: 125.5, gravel: 211.5, fence: 219.5 };
export const MEDICAL = { x: -330, z: 104, w: 25, d: 15 }, HELIPAD = { x: -374, z: 104, r: 12.5 }, TUNNEL = { x: -290, in: -88, low: -21.5, z0: 27.5, z1: 93.5, w: 11, clear: 5, deep: 6.5 }, FUEL = { x: -395, z: 160 }, SCREEN = { x: -40, z: 205, w: 26, h: 9 };
// TUNNEL: the way in under the track, open from end to end. On the stand's side a ramp goes down from `in` to a mouth at `low`, `deep` under the floor there; it runs level under the front walk, the
// track and the pit lane to z0, and up to the paddock's road at z1. The land has to be dug for it (w + 1 wide from `in` to z1: tools/land/circuit_land.cjs RAMP), or the level ground fills it.
// WAYS: the floors that lead in from the south loop's roads (outside/gates_line.js), which end on the pad's edge at z = PAD.z0: the lane along the front joins the main gate, both car parks and the tunnel
export const WAYS = { gate: 0, half: 5, lane: [-156, -148], x1: 330, court: 36, hut: -120 };
// the level ground the whole place needs, for whoever shapes the land: this frame's rectangle, its top at the plan row's y
export const PAD = { x0: -540, x1: 500, z0: -160, z1: 224 };
// how far off the full version comes in, and what the place's own shadow covers
export const SWAP = 1100, SHADE = { x: -40, y: 10, z: 6, radius: 262 };
// the masts that light it by night: [x, z], their heads 22 m up. None stands before the crowd: along the stand the lamps hang under its roof's edge. Light on the ground
// is laid by twelve lamps at most (index.js)
export const MASTS = [-325, -270, -215, -160, 115, 170, 225].map((x) => [x, -13]).concat([-245, -165, -85, -5, 75, 155].map((x) => [x, 56]));
