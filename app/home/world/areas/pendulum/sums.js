// app/home/world/areas/pendulum/sums.js: THE PENDULUM'S SUMS: how it is built, where its bob is at a moment, and which way its line lies. Pure, no imports.
// Own metres, own +x and +z the map's. PIVOT is where the line is held, over the middle of the bowl; the bowl is a piece of the ball the tip moves on, so the tip is as near the sand at the end of a
// stroke as in the middle.
export const LINE = 86, REACH = 26, BOWL = 30, CREST = [30, 37], RISE = (r) => LINE - Math.sqrt(LINE * LINE - r * r);   // m: pivot to tip; how far out a stroke goes; the bowl's edge; the bank's top, in and out
export const FEET = 64, HEAD = 91, WAY = Math.atan2(323, 77), LEGS = [1, 3, 5].map((k) => WAY + k * Math.PI / 3);   // m: the legs' feet from the middle; the head over the sand; the bearing the way in comes from; where the legs stand
export const HOURS = 34;   // stakes round the bowl: at this latitude the line goes from one to the next in an hour
const G = 9.81, HEAVY = 81.5, SWING = Math.asin(REACH / LINE);   // m/s2; pivot to the bob's weight, m; the angle at the end of a stroke
export const PERIOD = 2 * Math.PI * Math.sqrt(HEAVY / G) * (1 + SWING * SWING / 16);   // s there and back
export const TURN = (lat) => 2 * Math.PI / 86164.1 * Math.sin(lat * Math.PI / 180);   // rad/s the ground turns under it (a day by the stars), with the sun as seen from above in the north
// at a moment (ms since 1970): out, m from the middle along the line, and line, the line's bearing, 0 to pi. The same for everybody who looks at that moment, whether anybody does or not.
// swing: the moment the swing itself goes by, where the world's clock is held at an hour: the line lies as it does at that hour, and the bob swings on
export function at(ms, lat, swing = ms) { const t = ms / 1000, a = SWING * Math.cos(2 * Math.PI * ((swing / 1000) % PERIOD) / PERIOD), line = ((t * TURN(lat)) % Math.PI + Math.PI) % Math.PI; return { lean: a, line, out: LINE * Math.sin(a), up: LINE * (1 - Math.cos(a)) }; }
// the bank's height over the bowl's lowest point: the ball inside, a level top one can go round on, and down outside; and the way up on to it
export const TOP = RISE(BOWL) + 0.1, SIDE = 1 / 3.4, CLIMB = 0.08, WIDE = 3.4;
const less = (a, b, k) => -k * Math.log(Math.exp(-a / k) + Math.exp(-b / k)), more = (a, b, k) => Math.max(a, b) + k * Math.log(1 + Math.exp(-Math.abs(a - b) / k)), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const KEPT = REACH + 0.4;   // m: to here the bowl is the ball itself; from here on the wind has had it
export const bank = (r, a = 0) => { if (r <= KEPT) return RISE(r); const w = ss(KEPT, BOWL + 1, r), side = SIDE * (1 + 0.16 * Math.sin(3 * a + 1) + 0.09 * Math.sin(7 * a + 2)), top = TOP + w * (0.13 * Math.sin(5 * a + 0.7) + 0.08 * Math.sin(11 * a)); return less(less(RISE(Math.min(r, 60)), top, 0.35), top - (r - CREST[1]) * side, 0.5); };
export const ramp = (along, aside) => (along < CREST[0] + 2 ? -99 : less(TOP + 0.1, TOP + 0.35 - (along - CREST[1]) * CLIMB, 0.3) - 0.7 * (Math.sqrt(1 + (Math.max(0, Math.abs(aside) - WIDE) / 3) ** 2) - 1) * 1.5);
// THE HEAP: how high the sand lies at a place, over the bowl's lowest point; ground is the land's height there, over the same. It runs out into the land without an edge. What a bake would dig
export function heap(x, z, ground) { const r = Math.hypot(x, z); if (r <= KEPT) return RISE(r); const a = Math.atan2(z, x), c = Math.cos(WAY), s = Math.sin(WAY), up = r <= CREST[0] + 2 ? bank(r, a) : more(bank(r, a), ramp(x * c + z * s, z * c - x * s), 0.4); return more(up, ground, 0.45); }
