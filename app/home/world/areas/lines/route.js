// app/home/world/areas/lines/route.js: WHERE THE PYLONS STAND. links.js draws each line as a few points on the map; this walks it over the real ground. At even
// stations along the line each pylon may step aside, and the cheapest row of steps is taken: wires clear of the land first, then a gentle line, then low ground.
// So a line goes round a rock's foot and never through it. A wire over a low rise is only pulled tighter. Last, a pylon whose feet stand on a slope, in a road, a
// ditch, the river or on a flat goes to the nearest good footing round it. Pure: the checks run it in node.
import { AREAS, toLocal } from '../plan.js';
import { ROADS, RIVER, DITCHES, FLATS } from '../../outside/network.js';
import { LIVE, SAG, hooks, hang } from './wires.js';

export const ROOM = 11, KEEP = 1505;   // m over the ground, at the least; m from the hub a line that may not cross the clear ground keeps
// from the hub the plant's middle dome stands in its gap: a line must cross that view, but no pylon stands in it. Degrees off it, for a place this side of the plant
export function offView(x, z, a = AREAS.nuclear) { if (Math.hypot(x, z) > a.dist - 700) return Infinity; const d = Math.atan2(z, x) * 180 / Math.PI - a.bearing; return Math.abs(d - 360 * Math.round(d / 360)); }
export const VIEW = 1.3;
const TIGHT = [SAG, 0.026, 0.019, 0.013], SLACK = TIGHT[TIGHT.length - 1], STEP = 20, SIDE = 12;   // m between the places a pylon may take, and how many each side
// a pylon's feet in its own frame (the stouter kind's, which stand wider), and how far one reaches from its middle; m it keeps from what is laid on the land; m its
// feet may differ in height, no more than a foot's concrete stands out of the ground; how far it may go for that along the line and aside, and in what steps;
// what a metre of bad footing or of low wire costs, in metres of way; deg a line may turn at a pylon that moves or beside it, unless it turned more there before
const FEET = [[-9.7, -3], [9.7, -3], [9.7, 3], [-9.7, 3]], FOOT = 1.2, MARGIN = 2, LEVEL = 0.4, ALONG = 80, ASIDE = 60, PACE = 4, PRICE = 150, SHARP = 50;
const TRIES = []; for (let t = -ALONG; t <= ALONG; t += PACE) for (let o = -ASIDE; o <= ASIDE; o += PACE) TRIES.push([t, o, Math.hypot(t, o * 2)]); TRIES.sort((a, b) => a[2] - b[2]);   // the nearest first
const LAID = [...ROADS.map((r) => [r.p, () => r.w / 2]), [RIVER.p.map(([x, , z]) => [x, z]), (i) => RIVER.half[i]], ...DITCHES.map((d) => [d.p.map(([x, , z]) => [x, z]), () => d.w / 2])];

const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
function faced(s) { return s.map((q, i) => { const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)]; let turn = i && i + 1 < s.length ? yawTo(q, b) - yawTo(a, q) : 0; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI; return { ...q, yaw: yawTo(a, b), turn: turn * 180 / Math.PI }; }); }
// the least room under the live wires of a span, for a sag
export function room(a, b, land, sag = SAG) { const p = hooks(a, LIVE), q = hooks(b, LIVE); let m = Infinity; p.forEach((e, k) => { for (const [x, y, z] of hang(e, q[k], sag, 24)) m = Math.min(m, y - land.at(x, z)); }); return m; }

const gap = (a, b) => Math.hypot(b.x - a.x, b.z - a.z), turnAt = (a, q, b) => { const t = yawTo(q, b) - yawTo(a, q); return Math.abs(t - Math.round(t / (2 * Math.PI)) * 2 * Math.PI) * 180 / Math.PI; };
const footing = ({ x, z, yaw }) => { const c = Math.cos(yaw), s = Math.sin(yaw); return FEET.map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); };
/** the height a pylon is set at: the ground's at its lowest foot, so none floats on a slope */
export const seatY = (q, land) => Math.min(...footing(q).map(([x, z]) => land.at(x, z)));
// what lies within reach of a pylon at q -> how many metres too near to it one at another place there would stand
function keepOff(q) {
  const far = ALONG + ASIDE + 40, legs = LAID.flatMap(([p, half]) => p.slice(1).map((b, i) => [p[i], b, half(i)])).filter(([a]) => Math.hypot(a[0] - q.x, a[1] - q.z) < far), flats = FLATS.filter((f) => Math.hypot(f.x - q.x, f.z - q.z) < far + f.w);
  return (o) => { let m = Infinity; for (const [x, z] of [...footing(o), [o.x, o.z]]) { for (const [a, b, w] of legs) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - w); } for (const f of flats) { const [u, v] = toLocal(f, x, z); m = Math.min(m, Math.max(Math.abs(u) - f.w / 2, Math.abs(v) - f.d / 2)); } } return Math.max(0, FOOT + MARGIN - m); };
}

// line: a row of links.js LINES -> { spots: [{ x, y, z, yaw, turn }], sags: [one for each span] }
export function route(line, land) { const way = finding(line, land); for (;;) { const s = way.next(); if (s.done) return s.value; } }
// the same as steps to be run one by one: a long line takes tens of milliseconds, and the hub is drawing while it is found
export function* finding(line, land) {
  // even stations, and which way is aside at each
  const p = line.p, far = [0]; for (let i = 1; i < p.length; i++) far.push(far[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const L = far[far.length - 1], n = Math.max(1, Math.round(L / (line.span * 0.92))), at = (s) => { let i = 1; while (i < far.length - 1 && far[i] < s) i++; const t = (s - far[i - 1]) / (far[i] - far[i - 1]); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; };
  const stations = []; for (let i = 0; i <= n; i++) { const s = L * i / n, [x, z] = at(s), a = at(Math.max(0, s - 60)), b = at(Math.min(L, s + 60)), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, nz = (b[0] - a[0]) / d, end = !i || i === n, row = [];
    for (let k = end ? 0 : -SIDE; k <= (end ? 0 : SIDE); k++) { const q = { x: x + nx * k * STEP, z: z + nz * k * STEP, k }; if (!end && !line.crosses && Math.hypot(q.x, q.z) < KEEP) continue; q.y = land.at(q.x, q.z); row.push(q); }
    if (!row.length) row.push({ x, z, k: 0, y: land.at(x, z) }); stations.push(row); yield; }
  // the room under the middle of a span's wires, quickly
  const quick = (a, b) => { let m = Infinity; const d = Math.hypot(b.x - a.x, b.z - a.z); for (let i = 1; i < 12; i++) { const t = i / 12; m = Math.min(m, a.y + (b.y - a.y) * t + LIVE[0][1] - 4 * SLACK * d * t * (1 - t) - land.at(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)); } return m; };
  let best = stations[0].map(() => ({ cost: 0, back: null })), trail = [best];
  for (let i = 1; i < stations.length; i++) { const now = stations[i].map((q) => { let win = null; stations[i - 1].forEach((o, j) => { const short = Math.max(0, ROOM + 2 - quick(o, q)), bend = q.k - o.k, cost = best[j].cost + (short ? 60 + short * 12 : 0) + bend * bend * 0.6; if (!win || cost < win.cost) win = { cost, back: j }; }); return { cost: win.cost + Math.abs(q.k) * 0.25 + Math.max(0, q.y - 10) * 0.35 + (line.crosses || offView(q.x, q.z) > VIEW ? 0 : 60), back: win.back }; }); trail.push(now); best = now; yield; }
  let s = [], j = 0; for (let i = stations.length - 1; i >= 0; i--) { s.unshift(stations[i][j]); j = trail[i][j].back; }
  // a span still too low (a spur right beside a line's end) gets one more pylon, anywhere along it or beside it
  const free = (a, b) => { const yaw = yawTo(a, b); return room({ ...a, yaw }, { ...b, yaw }, land, SLACK); };
  for (let again = 0; again < 3; again++) { const out = [s[0]]; for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i], d = Math.hypot(b.x - a.x, b.z - a.z), was = free(a, b); if (was < ROOM && d > 70) { const nx = -(b.z - a.z) / d, nz = (b.x - a.x) / d; let top = null;
      for (let t = 0.1; t < 0.95; t += 0.1) for (let o = -160; o <= 160; o += 16) { yield; const x = a.x + (b.x - a.x) * t + nx * o, z = a.z + (b.z - a.z) * t + nz * o; if (!line.crosses && Math.hypot(x, z) < KEEP) continue; const c = { x, z, y: land.at(x, z) }, score = Math.min(ROOM + 2, free(a, c), free(c, b)) - Math.abs(o) * 0.03 - Math.max(0, c.y - 20) * 0.2 - (line.crosses || offView(x, z) > VIEW ? 0 : 20); if (!top || score > top.score) top = { ...c, score }; }
      if (top && top.score > was + 1) out.push(top); } out.push(b); } if (out.length === s.length) break; s = out; }
  // the footing. Its neighbours give a pylon its yaw, so when one has moved they are looked at again, each from where it first stood
  s = faced(s).map((q) => ({ ...q, y: seatY(q, land) })); const home = s.map((q) => ({ q, off: null })), poor = (q, off) => { const h = footing(q).map(([x, z]) => land.at(x, z)); return Math.max(0, Math.max(...h) - Math.min(...h) - LEVEL) + off(q); };
  for (let again = 0, moved = true; again < 4 && moved; again++) { moved = false; for (let i = 1; i < s.length - 1; i++) { yield; const a = s[i - 1], b = s[i + 1], { q } = home[i], yaw = yawTo(a, b), off = home[i].off ||= keepOff(q); if (!poor({ ...s[i], yaw }, off)) continue;
      const c = Math.cos(yaw), n = Math.sin(yaw), low = (d) => Math.max(0, ROOM + 0.5 - Math.min(room({ ...a, yaw: yawTo(s[i - 2] || a, d) }, d, land, SLACK), room(d, { ...b, yaw: yawTo(d, s[i + 2] || b) }, land, SLACK))), long = [gap(a, q), gap(q, b)], longest = Math.max(line.span * 1.35, ...long), shortest = Math.min(line.span * 0.3, ...long), turns = (d) => [[s[i - 2], a, d], [a, d, b], [d, b, s[i + 2]]].map(([u, v, w]) => (u && w ? turnAt(u, v, w) : 0)), was = turns({ ...q, yaw }), lowest = low({ ...q, yaw }); let top = null;
      for (const [t, o, way] of TRIES) { if (top && way >= top.cost) break; yield; const x = q.x + t * n + o * c, z = q.z + t * c - o * n, d = { x, z, yaw }; if (!line.crosses && Math.hypot(x, z) < KEEP || !line.crosses && offView(x, z) <= VIEW || Math.max(gap(a, d), gap(d, b)) > longest || Math.min(gap(a, d), gap(d, b)) < shortest) continue;
        const turn = turns(d); if (turn.some((v, k) => v > Math.max(SHARP, was[k]))) continue; let cost = way + turn.reduce((m, v) => m + Math.max(0, v - 12), 0); if (top && cost >= top.cost) continue; cost += poor(d, off) * PRICE; if (top && cost >= top.cost) continue; d.y = seatY(d, land); const short = low(d); cost += short * PRICE; if (short <= lowest && (!top || cost < top.cost)) top = { x, y: d.y, z, cost }; }
      if (top && Math.hypot(top.x - s[i].x, top.z - s[i].z) > 1) { s[i] = top; moved = true; } } }
  const spots = faced(s.map(({ x, y, z }) => ({ x, y, z }))).map((q) => ({ ...q, y: seatY(q, land) })), sags = []; for (let i = 1; i < spots.length; i++) sags.push(TIGHT.find((g) => room(spots[i - 1], spots[i], land, g) >= ROOM) ?? SLACK);
  return { spots, sags };
}
