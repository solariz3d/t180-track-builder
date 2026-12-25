// app/home/world/areas/well/sums.js: THE WELL'S SUMS, pure. All in metres from its middle, x west and z north, heights over the sea. The bake digs with cut() (tools/hub-land.cjs); what stands in it asks the rest.
export const AT = [-5672, -3965];          // its middle in the world, as areas/plan.js has it
export const SCALE = 100;                  // the small desert is so many times smaller
export const IN = 66;                      // how far out it reaches: 6.6 km of the large one
export const WALL = 79;                    // the foot of the pit's wall. Between the two runs a level way
export const FLOOR = -7;                   // that way's height, and the small desert's sea
export const OPEN = 0.8;                   // the open place in the middle, on the level ground where the hub stands: there one comes up
export const DOWN = { way: -20 * Math.PI / 180, half: 5, grade: 0.08 };   // the way down for a car, out of the valley: its bearing from the middle, half its width, metres of fall a metre
export const UNDER = { way: 75 * Math.PI / 180, half: 2.2, floor: -9.7, from: 73.4, foot: 68.4 };   // the passage under the small desert to the middle: steps go down to it off the level way between from and foot
const LOWER = 0.8, STEEP = 7;              // m the ground lies under the small desert, whose own lowest places must not touch it; metres up for a metre out in the pit's wall
const rise = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// metres along a bearing from the middle, and to its side
export const along = (way, x, z) => [x * Math.cos(way) + z * Math.sin(way), Math.abs(-x * Math.sin(way) + z * Math.cos(way))];

// the ground there once it is dug, from h as it is. x, z from the middle
export function cut(x, z, h) { const r = Math.hypot(x, z); if (r > 420) return h;
  let y = r < WALL ? FLOOR - LOWER * rise(IN - 0.6, IN - 2.4, r) : FLOOR + (r - WALL) * STEEP;
  const [a, b] = along(DOWN.way, x, z); if (a > WALL - 8) y = Math.min(y, FLOOR + Math.max(0, a - WALL) * DOWN.grade + Math.max(0, b - DOWN.half) * 2.2);
  const [u, v] = along(UNDER.way, x, z); if (u > -UNDER.half && u < UNDER.from + 0.6) y = Math.min(y, UNDER.floor - 0.35 + Math.max(0, v - UNDER.half) * 9);
  return Math.min(h, y); }
// where the finest grid is wanted: the pit's wall, both sides of the way down, and the passage
export const FINE = (() => { const o = [], ray = (way, a, b) => [a * Math.cos(way) - b * Math.sin(way), a * Math.sin(way) + b * Math.cos(way)]; for (let i = 0; i < 48; i++) { const t = i * Math.PI / 24; o.push([WALL * Math.cos(t), WALL * Math.sin(t)]); }
  for (let a = WALL; a < 270; a += 10) o.push(ray(DOWN.way, a, 0)); for (let a = 0; a < UNDER.from; a += 10) o.push(ray(UNDER.way, a, 0)); return o.map(([x, z]) => [x + AT[0], z + AT[1]]); })();
