// app/home/world/areas/circuit_view/layout.js: WHERE EVERYTHING STANDS at the stand on the shelf's western shoulder that looks at the Needle, the free tower the race circuit winds down
// round. Plain data and a few sums, no imports: the shapes, the ground under them and any check of what a seat sees read the same numbers.
//
// THE FRAME. Metres, the area's own: the origin is the middle of the front row's feet line, +z the way the seats look, +x the south end (nearer the road up to the arch), -x the north end,
// where the way up from the canyon floor comes in. y is up, 0 the floor of the front walk.
// The rows are arcs about the tower's middle, R away, so every seat faces it. A place on them is told as (a, u): a the angle from the middle, u the metres behind the front row's feet line.
export const R = 187, BLOCKS = 5, STEP = 11.4 / R, ROWS = 12, DEEP = 0.86, SEATS = 20, AISLE = 1.24;
export const tread = (i) => 0.9 + 0.36 * i + 0.004 * i * (i - 1);     // the level of row i's feet, 0 the front: each step a little higher than the one before
export const TOP = tread(ROWS - 1), BACK = ROWS * DEEP;               // the last row's level, which the gallery behind it has too, and where the rows end
export const GALLERY = { u1: BACK + 1.9 }, FLOOR = { u0: -2.6, u1: BACK + 4.4, past: 3.4 };   // the walk before the seats, the gallery behind them; the paved floor, and how far it runs on past the last seats at each end
export const END = BLOCKS / 2 * STEP, EDGE = END + FLOOR.past / R;    // the angles where the seats end, and the floor
export const WALL = { deep: 11, thick: 0.5 };                         // the terrace wall under the floor's edge goes so far down: the ground falls away before it
// the roof covers the back half and rises to the front, so the last row sees the tower to its top under it
export const ROOF = { u0: 5, u1: BACK + 3, y0: 10.9, fall: 0.2 }, roofY = (u) => ROOF.y0 - (u - ROOF.u0) * ROOF.fall;
export const spot = (a, u) => [(R + u) * Math.sin(a), R - (R + u) * Math.cos(a)];   // (a, u) as own x, z
export const half = (u) => (R + u) * Math.tan(STEP / 2);              // half a block's width, u behind the front
export const blockAt = (b) => (b - (BLOCKS - 1) / 2) * STEP;          // the angle of block b's middle, 0..4 from the north
// the level ground it asks for, whoever shapes the land: a little under the floor, cut into the rock behind and to the south, held by the terrace wall in front
export const PAD = { x: 0, z: -5.5, w: 66, d: 17, y: 55.7, blend: 4, cut: true };
// THE WAY UP, in the WORLD's metres [x, z, height of the walk]: from the canyon floor to the floor's north end. It crosses no road. Steel stairs on posts, a landing wherever it turns
export const WAY = [[-1622, -6446, 12.4], [-1612, -6470, 20], [-1600, -6503, 30.5], [-1640, -6513, 44]], WAY_WIDE = 2;
// a pair of eyes in row i at the angle a, own frame: seated, 1.2 m over the feet
export const eye = (a, i) => { const [x, z] = spot(a, i * DEEP + 0.55); return [x, tread(i) + 1.2, z]; };
