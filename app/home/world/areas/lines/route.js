// app/home/world/areas/lines/route.js: WHERE THE PYLONS STAND. links.js draws each line as a few points on the map; this walks it over the real ground. At even
// stations along the line each pylon may step aside, and the cheapest row of steps is taken: wires clear of the land first, then a gentle line, then low ground.
// So a line goes round a rock's foot and never through it. A wire over a low rise is only pulled tighter. Pure: the checks run it in node.
import { AREAS } from '../plan.js';
import { LIVE, SAG, hooks, hang } from './wires.js';

export const ROOM = 11, KEEP = 1505;   // m over the ground, at the least; m from the hub a line that may not cross the clear ground keeps
// from the hub the plant's middle dome stands in its gap: a line must cross that view, but no pylon stands in it. Degrees off it, for a place this side of the plant
export function offView(x, z, a = AREAS.nuclear) { if (Math.hypot(x, z) > a.dist - 700) return Infinity; const d = Math.atan2(z, x) * 180 / Math.PI - a.bearing; return Math.abs(d - 360 * Math.round(d / 360)); }
export const VIEW = 1.3;
const TIGHT = [SAG, 0.026, 0.019, 0.013], SLACK = TIGHT[TIGHT.length - 1], STEP = 20, SIDE = 12;   // m between the places a pylon may take, and how many each side

const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
function faced(s) { return s.map((q, i) => { const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)]; let turn = i && i + 1 < s.length ? yawTo(q, b) - yawTo(a, q) : 0; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI; return { ...q, yaw: yawTo(a, b), turn: turn * 180 / Math.PI }; }); }
// the least room under the live wires of a span, for a sag
export function room(a, b, land, sag = SAG) { const p = hooks(a, LIVE), q = hooks(b, LIVE); let m = Infinity; p.forEach((e, k) => { for (const [x, y, z] of hang(e, q[k], sag, 24)) m = Math.min(m, y - land.at(x, z)); }); return m; }

// line: a row of links.js LINES -> { spots: [{ x, y, z, yaw, turn }], sags: [one for each span] }
export function route(line, land) {
  // even stations, and which way is aside at each
  const p = line.p, far = [0]; for (let i = 1; i < p.length; i++) far.push(far[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const L = far[far.length - 1], n = Math.max(1, Math.round(L / (line.span * 0.92))), at = (s) => { let i = 1; while (i < far.length - 1 && far[i] < s) i++; const t = (s - far[i - 1]) / (far[i] - far[i - 1]); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; };
  const stations = []; for (let i = 0; i <= n; i++) { const s = L * i / n, [x, z] = at(s), a = at(Math.max(0, s - 60)), b = at(Math.min(L, s + 60)), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, nz = (b[0] - a[0]) / d, end = !i || i === n, row = [];
    for (let k = end ? 0 : -SIDE; k <= (end ? 0 : SIDE); k++) { const q = { x: x + nx * k * STEP, z: z + nz * k * STEP, k }; if (!end && !line.crosses && Math.hypot(q.x, q.z) < KEEP) continue; q.y = land.at(q.x, q.z); row.push(q); }
    if (!row.length) row.push({ x, z, k: 0, y: land.at(x, z) }); stations.push(row); }
  // the room under the middle of a span's wires, quickly
  const quick = (a, b) => { let m = Infinity; const d = Math.hypot(b.x - a.x, b.z - a.z); for (let i = 1; i < 12; i++) { const t = i / 12; m = Math.min(m, a.y + (b.y - a.y) * t + LIVE[0][1] - 4 * SLACK * d * t * (1 - t) - land.at(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)); } return m; };
  let best = stations[0].map(() => ({ cost: 0, back: null })), trail = [best];
  for (let i = 1; i < stations.length; i++) { const now = stations[i].map((q) => { let win = null; stations[i - 1].forEach((o, j) => { const short = Math.max(0, ROOM + 2 - quick(o, q)), bend = q.k - o.k, cost = best[j].cost + (short ? 60 + short * 12 : 0) + bend * bend * 0.6; if (!win || cost < win.cost) win = { cost, back: j }; }); return { cost: win.cost + Math.abs(q.k) * 0.25 + Math.max(0, q.y - 10) * 0.35 + (line.crosses || offView(q.x, q.z) > VIEW ? 0 : 60), back: win.back }; }); trail.push(now); best = now; }
  let s = [], j = 0; for (let i = stations.length - 1; i >= 0; i--) { s.unshift(stations[i][j]); j = trail[i][j].back; }
  // a span still too low (a spur right beside a line's end) gets one more pylon, anywhere along it or beside it
  const free = (a, b) => { const yaw = yawTo(a, b); return room({ ...a, yaw }, { ...b, yaw }, land, SLACK); };
  for (let again = 0; again < 3; again++) { const out = [s[0]]; for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i], d = Math.hypot(b.x - a.x, b.z - a.z), was = free(a, b); if (was < ROOM && d > 70) { const nx = -(b.z - a.z) / d, nz = (b.x - a.x) / d; let top = null;
      for (let t = 0.1; t < 0.95; t += 0.1) for (let o = -160; o <= 160; o += 16) { const x = a.x + (b.x - a.x) * t + nx * o, z = a.z + (b.z - a.z) * t + nz * o; if (!line.crosses && Math.hypot(x, z) < KEEP) continue; const c = { x, z, y: land.at(x, z) }, score = Math.min(ROOM + 2, free(a, c), free(c, b)) - Math.abs(o) * 0.03 - Math.max(0, c.y - 20) * 0.2 - (line.crosses || offView(x, z) > VIEW ? 0 : 20); if (!top || score > top.score) top = { ...c, score }; }
      if (top && top.score > was + 1) out.push(top); } out.push(b); } if (out.length === s.length) break; s = out; }
  const spots = faced(s.map(({ x, y, z }) => ({ x, y, z }))), sags = []; for (let i = 1; i < spots.length; i++) sags.push(TIGHT.find((g) => room(spots[i - 1], spots[i], land, g) >= ROOM) ?? SLACK);
  return { spots, sags };
}
