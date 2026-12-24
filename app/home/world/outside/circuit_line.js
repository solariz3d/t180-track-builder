// app/home/world/outside/circuit_line.js: THE RACE CIRCUIT'S LINE, the one place it is written down. The track is laid by it (areas/circuit), the ground is shaped to it
// (tools/land/circuit_land.cjs), the pits stand at its start. Its corners and heights are chosen by hand; a bend is changed here and nowhere else, then the land is baked. Pure, no imports.
//
//   CIRCUIT            corners [x, z, radius, lean in degrees (left out: the road's own)], heights [[x, z] or metres, height]; the lap ends where it begins.
//                      Level from 550 m before the start line to the first corner: the pits stand level beside it.
//                      The last corner lies on the line from the first through the start, or the straight has a kink where the grid is
//                      A hairpin is ONE corner, its place far outside the bend where the two straights would meet: laid as two corners it goes nearly straight between them, and is seen to
//   START              the start line: where, how high, and a point further on, so which way the cars race
//   WIDTHS             [metre of the lap, width of the tar], eased from one to the next
//   LINK               the short lap's way from the end of the slow part back to the run home, all on the floor
//   CIRCUIT_ROAD       what the network's row says of it. made: its ground is finished already, to SINK under the tar, so tools/land/earthwork.cjs must leave it alone: it would dig its flat bed through the banks
//   tarAt(Q, i, v)     how high the tar is there, v metres to the right of the middle
//   layCircuit(layRoad)   { p, y, lean, bend, s, w, crest, crown, pits, deck } from roadline.js's layRoad. pits, deck: metres of the lap; the rest one of each for every point. lean and bend as there. crest: how high the earth outside a banked bend goes over the
//                      tar's edge, m, 0 where there is none; the outside is the side the tar rises to
export const CIRCUIT = {
  corners: [
    [-1950, -5940], [-2690, -5843, 52, 3], [-2745, -5600, 170], [-2860, -5425, 72, 6], [-3110, -5450, 160], [-3485, -5446, 21, 3], [-3190, -5540, 120], [-2889, -5573, 21, 8],
    [-3190, -5655, 62, 4], [-3265, -5830, 52], [-3420, -5900, 70, 4], [-3684, -5872, 24.5, 5], [-3450, -5735, 40], [-3520, -5560, 58, 5], [-3690, -5530, 36], [-3705, -5330, 44, 5],
    [-3850, -5290, 60], [-3905, -5110, 80, 7], [-4110, -5082, 125], [-4290, -5330, 170, 5], [-4350, -5790, 330], [-4170, -6230, 300], [-4225, -6630, 68], [-3970, -6520, 110.4],
    [-3790, -6800, 85], [-3520, -6620, 150.4], [-3330, -6730, 81.6], [-3160, -6600, 101.4], [-2980, -6840, 58], [-2800, -6650, 120], [-2350, -6610, 600], [-1960, -6540, 300],
    [-1590, -6640, 101.4], [-1620, -6880, 94], [-2000, -6830, 260], [-2250, -6900, 240], [-2510, -6840, 78], [-2450, -6320, 185], [-2050, -6365, 300], [-1810, -6275, 62, 4],
    [-1640, -6372, 55, 5], [-1440, -6262, 85], [-833, -6086.4, 82, 9], [-1950, -5940]],
  heights: [
    [0, 5], [[-2690, -5840], 5], [[-2745, -5600], 7], [[-2860, -5435], 13], [[-3110, -5450], 8], [[-3350, -5455], 15], [[-3190, -5540], 19], [[-2980, -5590], 25], [[-3185, -5650], 20],
    [[-3265, -5820], 11], [[-3420, -5890], 9], [[-3635, -5850], 17], [[-3460, -5740], 22], [[-3510, -5570], 14], [[-3680, -5520], 18], [[-3705, -5350], 10], [[-3840, -5290], 12], [[-3905, -5125], 19],
    [[-4120, -5095], 11], [[-4275, -5320], 11], [[-4320, -5600], 5], [[-4180, -6230], 27], [[-4210, -6600], 56], [[-3975, -6535], 52], [[-3790, -6790], 70], [[-3640, -6700], 60], [[-3520, -6625], 72],
    [[-3330, -6725], 62], [[-3160, -6610], 68], [[-2980, -6820], 58], [[-2800, -6655], 66], [[-2350, -6610], 64], [[-1960, -6545], 70], [[-1610, -6660], 58], [[-1640, -6860], 66], [[-2000, -6830], 74],
    [[-2250, -6890], 64], [[-2480, -6830], 67], [[-2452, -6420], 10], [[-2350, -6330], 6], [[-2050, -6360], 10], [[-1810, -6280], 6], [[-1640, -6360], 13], [[-1440, -6262], 6], [[-1130, -6140], 9],
    [[-1375, -6010], 5, 40], ['end', 5]],
};
export const START = { x: -1950, y: 5, z: -5940, toward: [-2690, -5843] };
export const WIDTHS = [[0, 15], [790, 15], [870, 12], [1560, 12], [1630, 13], [1765, 13], [1830, 12], [2005, 12], [2065, 13], [2195, 13], [2260, 12], [4060, 12], [4130, 13], [4870, 13], [4950, 12], [7560, 12], [7640, 13], [8540, 13], [8620, 12], [10020, 12], [10110, 14], [10720, 14], [10790, 12], [11340, 12], [11420, 14], [11690, 14], [11820, 15], ['end', 15]];
export const LINK = [[-4335, -5700], [-4180, -5930], [-3850, -6080], [-3350, -6070], [-2850, -6210], [-2380, -6345]];
// where the lap runs over its own way down (areas/circuit_bridge): the middle, the deck's half length, and how far from the middle its walls stand: the tar goes from wall to wall there
export const CROSSING = { x: -2484.9, z: -6622, end: 51, wall: 6.8 };
// the pits' place (areas/circuit_pits/layout.js): so far before the start line and so far past it every floor is level, the tar as well
export const LEVEL = { before: 540, past: 500, ease: 60 };
const CROWN = 0.02;   // roadline.js's own
export const SINK = 0.25;   // m the ground lies under the tar
export const CIRCUIT_ROAD = { w: 12, dark: true, made: true };
// the tar's height v metres to the right of the middle at point i of the lap: leaning, or crowned where it does not lean, or level along the pits. Whatever is laid on the tar or beside it asks here
export const tarAt = (Q, i, v) => Q.y[i] + Q.lean[i] * v - Math.max(0, CROWN * Q.crown[i] - Math.abs(Q.lean[i])) * Math.abs(v);
// a banked corner's earth: a little more than half a metre over the tar's edge where the lean should only feel right, 2.5 m where it is 9 degrees
const crestFor = (deg) => 0.55 + 0.217 * deg;

export function layCircuit(layRoad) {
  const corners = CIRCUIT.corners.map((c) => c.slice(0, 3)), flat = layRoad({ corners, heights: [[0, 0], ['end', 0]] });
  // a height given by its place belongs to the metre of the lap nearest to it, looked for past the one before: the lap crosses itself
  let from = 0; const metre = ([x, z]) => { let d = 1e9, at = 0; flat.p.forEach((q, i) => { if (flat.s[i] <= from) return; const e = Math.hypot(q[0] - x, q[1] - z); if (e < d - 1e-6 && (d > 120 || flat.s[i] - at < 400)) { d = e; at = flat.s[i]; } }); from = at + 1; return at; };
  const road = layRoad({ corners, heights: CIRCUIT.heights.map(([where, y, soft]) => [Array.isArray(where) ? metre(where) : where, y, soft]) }), { p, s, bend } = road, n = p.length, all = s[n - 1];
  // the banks: each comes in and goes out with its own bend, and is whole over the middle of it
  const want = new Float64Array(n), rise = new Float64Array(n);
  for (const [x, z, , deg] of CIRCUIT.corners) { if (!deg) continue; let q = 0, d = 1e9; for (let i = 0; i < n; i++) { const e = Math.hypot(p[i][0] - x, p[i][1] - z); if (e < d) { d = e; q = i; } }
    const side = Math.sign(bend[q]); let a = q, b = q, top = 0; while (a > 0 && Math.sign(bend[a - 1]) === side) a--; while (b < n - 1 && Math.sign(bend[b + 1]) === side) b++; for (let i = a; i <= b; i++) top = Math.max(top, Math.abs(bend[i]));
    for (let i = a; i <= b; i++) { const k = Math.min(1, 1.25 * Math.abs(bend[i]) / top); want[i] = Math.max(want[i], Math.tan(deg * Math.PI / 180) * k); rise[i] = Math.max(rise[i], crestFor(deg) * k); } }
  const eased = (v, far) => Array.from(v, (_, i) => { let sum = 0, w = 0; for (let k = -far; k <= far; k++) { const g = far + 1 - Math.abs(k); sum += g * v[Math.min(n - 1, Math.max(0, i + k))]; w += g; } return sum / w; }), bank = eased(want, 8), crest = eased(rise, 8);
  const lean = road.lean.map((v, i) => (bank[i] > Math.abs(v) ? (Math.sign(v) || -Math.sign(bend[i])) * bank[i] : v));
  const w = s.map((m) => { let i = 1; const at = (k) => (WIDTHS[k][0] === 'end' ? all : WIDTHS[k][0]); while (i < WIDTHS.length - 1 && at(i) < m) i++; const t = Math.min(1, Math.max(0, (m - at(i - 1)) / (at(i) - at(i - 1)))); return WIDTHS[i - 1][1] + (WIDTHS[i][1] - WIDTHS[i - 1][1]) * t * t * (3 - 2 * t); });
  const pits = [[0, LEVEL.past], [all - LEVEL.before, all]], crown = s.map((m) => { const off = Math.min(...pits.map(([a, b]) => Math.max(a - m, 0, m - b))), t = Math.min(1, off / LEVEL.ease); return t * t * (3 - 2 * t); });
  let over = 0; for (let i = 0, d = 1e9; i < n; i++) { const e = Math.hypot(p[i][0] - CROSSING.x, p[i][1] - CROSSING.z); if (road.y[i] > 50 && e < d) { d = e; over = s[i]; } }
  return { ...road, lean, w, crest: crest.map((v) => (v < 0.02 ? 0 : v)), crown, pits, deck: { from: over - CROSSING.end, to: over + CROSSING.end, wall: CROSSING.wall } };
}
