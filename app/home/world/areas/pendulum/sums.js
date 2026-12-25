// app/home/world/areas/pendulum/sums.js: THE PENDULUM'S SUMS: how it is built, where its bob is at a moment, and which way its line lies. Pure, no imports.
// Own metres, own +x and +z the map's. PIVOT is where the line is held, over the middle of the bowl; the bowl is a piece of the ball the tip moves on, so the tip is as near the sand at the end of a
// stroke as in the middle.
export const LINE = 86, REACH = 26, BOWL = 30, CREST = [30, 37], RISE = (r) => LINE - Math.sqrt(LINE * LINE - r * r);   // m: pivot to tip; how far out a stroke goes; the bowl's edge; the bank's top, in and out
export const FEET = 64, HEAD = 91, WAY = Math.atan2(323, 77), LEGS = [1, 3, 5].map((k) => WAY + k * Math.PI / 3);   // m: the legs' feet from the middle; the head over the sand; the bearing the way in comes from; where the legs stand
export const HOURS = 34;   // stakes round the bowl: at this latitude the line goes from one to the next in an hour
const G = 9.81, HEAVY = 81.5, SWING = Math.asin(REACH / LINE);   // m/s2; pivot to the bob's weight, m; the angle at the end of a stroke
export const PERIOD = 2 * Math.PI * Math.sqrt(HEAVY / G) * (1 + SWING * SWING / 16);   // s there and back
export const TURN = (lat) => 2 * Math.PI / 86164.1 * Math.sin(lat * Math.PI / 180);   // rad/s the ground turns under it (a day by the stars), with the sun as seen from above in the north
// at a moment (ms since 1970): out, m from the middle along the line, and line, the line's bearing, 0 to pi. The same for everybody who looks at that moment, whether anybody does or not
export function at(ms, lat) { const t = ms / 1000, a = SWING * Math.cos(2 * Math.PI * (t % PERIOD) / PERIOD), line = ((t * TURN(lat)) % Math.PI + Math.PI) % Math.PI; return { lean: a, line, out: LINE * Math.sin(a), up: LINE * (1 - Math.cos(a)) }; }
// the bank's height over the bowl's lowest point: the ball inside, a level top one can go round on, and down outside; and the way up on to it
export const TOP = RISE(BOWL) + 0.1, SIDE = 1 / 3.4, CLIMB = 0.08, WIDE = 3.4;
export const bank = (r) => (r <= BOWL ? RISE(r) : r <= CREST[1] ? TOP : TOP - (r - CREST[1]) * SIDE);
export const ramp = (along, aside) => TOP - Math.max(0, along - CREST[1]) * CLIMB - Math.max(0, Math.abs(aside) - WIDE) * 0.3;
