// app/home/world/outside/ring_line.js: THE MAIN ROAD ROUND THE HUB, laid to the land and not to a compass: straight past every stop, and each bend turned by what stands
// there: a nose of rock it goes round, a gap it swings out into, the river it turns to meet. network.js names it and asks ringAt where every other road meets it;
// hidden_line.js begins on it. Pure.
//
//   RING              { p, y, lean, bend, s, closed } as roadline.js gives them, its last point its first: begun on the middle of its longest straight
//   ringAt(bearing)   the point of the road on that bearing, degrees: [x, z]. The road passes each bearing once
import { layRoad } from './roadline.js';

const D2R = Math.PI / 180, polar = (deg, r) => [r * Math.cos(deg * D2R), r * Math.sin(deg * D2R)];

// where the straights would meet: [bearing, metres out, the bend's radius]. From the north straight round by the east
const CORNERS = [
  [103, 1790, 185],      // out into the north gap at the end of the long straight, with the stands ahead: the one real corner
  [111, 1552, 230],      // back beside the wall, and straight past the motel
  [127, 1559, 300],      // round the first of the loose rocks
  [148, 1437, 230],      // in front of the long nose
  [159, 1578, 260],      // out into the solar farm's gap, and straight past the station
  [-171, 1582, 250],     // the mountain road's valley
  [-161, 1480, 230],     // round the mesa's foot
  [-152, 1554, 260],     // straight past the drive-in
  [-138, 1541, 260],
  [-127.5, 1445, 240],   // off the river's bank
  [-106.4, 1594, 420],   // the long bend by the south gap: the river inside it, the mirrors outside, the tower's gate at its end; then square over the bridge
  [-72, 1592, 300],      // before the south wall, and straight past the station
  [-45, 1559, 260],
  [-35, 1440, 220],      // round the nose by the hidden canyon
  [-23, 1570, 240],
  [-12, 1465, 230],      // round the next one
  [4, 1583, 260],        // the west valley's mouth, and straight past the station
  [27, 1566, 260],
  [44, 1410, 240],       // round the farms' long nose
  [54, 1515, 240],       // and out on the north straight: the bridge, the dwellings, the town
].map(([a, r, R]) => [...polar(a, r), R]);
const [FIRST, LAST] = [CORNERS[0], CORNERS[CORNERS.length - 1]], BEGIN = [0, 1].map((k) => LAST[k] * 0.55 + FIRST[k] * 0.45);

// the heights: [metres along, height, over how many metres the grade changes]
const HEIGHTS = [
  [0,3.7], [180,6.3,110], [360,8.9,110], [540,7.2,110], [720,5.9,110], [900,4.8,110], [1080,4.4,110], [1260,4.5,110], [1440,5.4,110],
  [1620,4.6,110], [1800,5.4,110], [1980,5.4,110], [2160,5.2,110], [2340,5,110], [2520,5.4,110], [2700,4.9,110], [2880,5.1,110], [3060,5.7,110],
  [3231,5.8,110], [3420,5.9,110], [3600,5.7,110], [3780,5.1,110], [3979,5.1,110], [4140,5.2,110], [4320,4.7,110], [4422,3.1,110], [4507,3.1,110],
  [4619,0.3,110], [4860,0.3,110], [5040,1.4,110], [5319,0.8,110], [5580,4,110], [5760,6.7,110], [5940,5.8,110], [6120,4.7,110], [6300,5.6,110],
  [6480,6.8,110], [6660,6.3,110], [6840,5.3,110], [7074,6.8,110], [7200,8.5,110], [7380,5.4,110], [7560,4,110], [7838,3.8,110], [8100,4.4,110],
  [8280,5.4,110], [8460,6.3,110], [8640,5.5,110], [8820,4.7,110], [9000,5.1,110], [9180,4.9,110], [9360,5.4,110], [9479,5.5,110], [9552,5.5,110],
  [9720,3.8,110], ['end',3.7],
];

// A MAIN ROAD'S LEAN: more than roadline.js gives a valley road's wide bends, as this one is driven faster; MOST at 220 m of radius and under
const MOST = 0.06, FULL = 220, RUN = 30;   // RUN: m each way the lean is the mean over
const line = layRoad({ corners: [BEGIN, ...CORNERS, BEGIN], heights: HEIGHTS });
line.p[line.p.length - 1] = [...line.p[0]];
const n = line.s.length - 1, far = Math.round(RUN * n / line.s[n]), want = line.bend.map((b) => -Math.sign(b) * MOST * Math.min(1, Math.abs(b) * FULL) ** 0.8);
const lean = line.s.map((_, i) => { let sum = 0, w = 0; for (let k = -far; k <= far; k++) { const g = far + 1 - Math.abs(k); sum += g * want[(((i + k) % n) + n) % n]; w += g; } return sum / w; });
export const RING = { ...line, lean, closed: true };

const turn = (a) => a - 360 * Math.round(a / 360), bearing = RING.p.map(([x, z]) => Math.atan2(z, x) / D2R);
export function ringAt(deg) {
  for (let i = 1; i <= n; i++) { const a = turn(bearing[i - 1] - deg), b = turn(bearing[i] - deg); if (Math.abs(a) > 90 || a * b > 0) continue;
    // on that bearing to the last digit: where the ray meets the piece
    const [p, q] = [RING.p[i - 1], RING.p[i]], [c, s] = polar(deg, 1), off = (v) => v[0] * s - v[1] * c, t = off(p) / (off(p) - off(q) || 1); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
  throw new Error(`ring_line: nothing on bearing ${deg}`);
}
