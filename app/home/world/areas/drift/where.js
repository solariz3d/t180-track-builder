// app/home/world/areas/drift/where.js: WHAT STANDS BESIDE THE DRIFT TRACK'S TAR, AND WHERE: tyres and walls where a car would run on, rails where the ground falls away, lamps on masts, the fields of panels, the judges' tower and two
// huts. The shapes, their paint and the lamps' light are the race circuit's (../circuit/parts.js, beside.js, lights.js); beside.js here draws them. Sums only, node runs it. The paddock is ../drift_paddock.
//
//   placesOf(at)     at(x, z): the land's height  ->  { blocks, rails, tyres, masts, lamps, tables, left }    places in the world's metres; left: how many tables the ground would not carry
//
// The hills between the roads stay bare, so one sees the next corner, and nothing at all stands along the big sweep.
import { WAYS, nearest } from '../../outside/drift_line.js';
import { HEAD } from '../circuit/parts.js';
import { TABLES } from './tables.js';

const LAP = WAYS[0], RACED = WAYS.filter((W) => !/^lane/.test(W.name)), LANES = WAYS.filter((W) => /^lane/.test(W.name)), END = LAP.s[LAP.s.length - 1];
// along the lap: [from, to, side (1 its right, -1 its left), m past the tar's edge]
const TYRES = [[1282, 1330, 1, 6], [1772, 1834, 1, 6], [1972, 2040, -1, 6], [2108, 2176, 1, 6], [2538, 2604, -1, 7], [2896, 2984, 1, 6]];
const RAILS = [[8, 330, 1, 5], [1200, 1282, 1, 6]];
const MASTS = [[60, 1], [190, 1], [1306, 1], [1468, -1], [1604, -1], [1800, 1], [2006, -1], [2142, 1], [2268, 1], [2566, -1], [2934, 1], [3040, 1]];   // [m along the lap, side]
const PIECE = 4, PACK = 2, BEHIND = 0.95, CLEAR = { tar: 9, lane: 3 }, GROUND = { along: 0.2, across: 0.36, bump: 0.55 };   // m; a table's room to any raced tar and to a lane; how the ground under it may lie: slopes, and m off them
export const TABLE = { long: 12.6, wide: 3.8, low: 0.95, high: 2.55 };   // m; it leans to the south
export const TOWER = { x: -4073.3, z: 1816.7 }, HUTS = [{ x: -4241.3, z: 1855.3 }, { x: -3682, z: 1676 }];

const tarFrom = (ways, x, z) => ways.reduce((m, W) => { const q = nearest(W, x, z, 20); return q ? Math.min(m, q.e) : m; }, 99);
// the place `past` metres off the lap's edge at metre s, and the way the lap runs there
function off(s, g, past) { let i = LAP.s.findIndex((v) => v > s) - 1; if (i < 0) i = 0; const a = LAP.p[i], b = LAP.p[i + 1], t = (s - LAP.s[i]) / (LAP.s[i + 1] - LAP.s[i]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], v = g * (LAP.half[i] + past); return { x: a[0] + (b[0] - a[0]) * t - u[1] * v, z: a[1] + (b[1] - a[1]) * t + u[0] * v, yaw: g > 0 ? Math.atan2(-u[1], u[0]) : Math.atan2(u[1], -u[0]) }; }

export function placesOf(at) {
  // a foot 2a by 2b goes 0.6 m into the ground (../circuit/parts.js DOWN): does the land carry all of it, no corner in the air and none of the thing under a bank
  const seated = ({ x, y, z, yaw, rise = 0 }, a, b, bank) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [[-a, -b], [a, -b], [a, b], [-a, b]].every(([u, v]) => { const d = at(x + u * c + v * s, z - u * s + v * c) - y - rise * u; return d > -0.55 && d < bank; }); };
  const line = (list, len, back, stands = () => true) => list.flatMap(([from, to, g, past]) => { const pts = []; for (let s = from; s <= Math.min(to, END); s += 1) { const q = off(s, g, past + back); pts.push([q.x, q.z]); }
    // walked in even pieces, however the lap bends; a piece is left out where another way comes by
    const out = []; let a = pts[0]; for (const p of pts) { const l = Math.hypot(p[0] - a[0], p[1] - a[1]); if (l < len - 0.02) continue; const b = [a[0] + (p[0] - a[0]) * len / l, a[1] + (p[1] - a[1]) * len / l], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, ya = at(...a), yb = at(...b), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
      const put = { x, y: (ya + yb) / 2, z, yaw: g > 0 ? Math.atan2(-uz, ux) : Math.atan2(uz, -ux), rise: g * (yb - ya) / len }; if (tarFrom(WAYS, x, z) > 3.4 && Math.abs(yb - ya) < 0.45 * len && stands(put)) out.push(put); a = b; } return out; });
  const masts = MASTS.map(([s, g]) => { for (const by of [0, 8, -8, 16, -16, 24, -24]) for (const past of [8.4, 9.6, 11, 7]) { const q = off(s + by, g, past), put = { ...q, y: at(q.x, q.z) }; if (tarFrom(WAYS, q.x, q.z) > 3 && seated(put, 0.3, 0.3, 0.6)) return put; } throw new Error(`the drift track: no room for a mast at metre ${s}`); }), [, up, arm] = HEAD.mast;
  const tables = []; let left = 0;
  for (const { x, z, yaw } of TABLES) { const c = Math.cos(yaw), n = Math.sin(yaw), P = (u, v) => [x + u * c + v * n, z - u * n + v * c], h = (u, v) => at(...P(u, v)), L = TABLE.long / 2, W = TABLE.wide / 2, corners = [[-L, -W], [L, -W], [L, W], [-L, W], [0, W], [0, -W]].map((q) => P(...q));
    const a = h(-6, 0), b = h(6, 0), y = (a + b) / 2, rise = (b - a) / 12, lean = (h(0, W) - h(0, -W)) / TABLE.wide, bump = Math.max(...[-6, -3, 0, 3, 6].map((u) => Math.abs(h(u, 0) - y - rise * u)));
    if (Math.abs(rise) > GROUND.along || Math.abs(lean) > GROUND.across || bump > GROUND.bump || corners.some((q) => tarFrom(RACED, ...q) < CLEAR.tar || tarFrom(LANES, ...q) < CLEAR.lane)) { left++; continue; }
    tables.push({ x, y, z, yaw, rise, lean }); }
  return { tyres: line(TYRES, PACK, 0, (q) => seated(q, 1, 0.65, 0.8)), blocks: line(TYRES, PIECE, BEHIND), rails: line(RAILS, PIECE, 0), masts, lamps: masts.map((q) => ({ x: q.x + arm * Math.sin(q.yaw), y: q.y + up, z: q.z + arm * Math.cos(q.yaw), small: false })), tables, left };
}
