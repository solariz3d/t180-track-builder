// app/home/world/areas/town_streets/lots.js: THE LOTS, the main street's built on, front street's with its houses (row.js), those where more will stand staked out and numbered. Pure.
//   LOTS   [{ n, s: [from, to], d: [from, to], faces }]   in the town's metres (outside/town_line.js at). faces: 'w' | 'e' | 's' | 'n', the side its street is on
// 1 to 8 the main street's east side and 9 to 16 its west side, from south to north, for shops: 19 m wide, 34 deep. Then from the main street eastward, 20 to 22 m wide and 40 deep:
// 17 to 30 front street, 31 to 44 middle street's south side, 45 to 58 its north side, 59 to 72 back street. A lane's width is left behind each row.
import { LONG, CROSS } from '../../outside/town_line.js';

const row = (from, to, n) => Array.from({ length: n }, (_, i) => [from + (to - from) * i / n, from + (to - from) * (i + 1) / n]), list = [];
for (const [k, faces] of [[1, 'w'], [-1, 'e']]) for (const from of [LONG.front, LONG.middle]) for (const d of row(from + 12, from + 88, 4)) list.push({ s: k > 0 ? [12.4, 46.4] : [-46.4, -12.4], d, faces });
const along = [...row(54, CROSS[0] - 6, 2), ...CROSS.slice(0, -1).flatMap((c) => row(c + 6, c + 94, 4))];
for (const [d, faces] of [[[LONG.front + 7, LONG.front + 47], 's'], [[LONG.middle - 47, LONG.middle - 7], 'n'], [[LONG.middle + 7, LONG.middle + 47], 's'], [[LONG.back - 47, LONG.back - 7], 'n']]) for (const s of along) list.push({ s, d, faces });
export const SHOPS = 16;   // the first so many are the main street's, and built on (fronts.js)
export const HOUSED = new Set(Array.from({ length: 14 }, (_, i) => 17 + i));   // the lots a house stands on (row.js), front street's: nobody stakes them out any more
export const LOTS = list.map((l, i) => ({ n: i + 1, ...l }));
