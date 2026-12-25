// app/home/world/outside/rocks.js: WHICH ROCK LIES WHICH WAY. The desert's stones are copies of a few master rocks, and each master can lie on up to four of its sides. This is the rule
// that deals them out, so that no rock looks like its neighbours. Pure: numbers in, rows out, no GPU, so node can count and check it. The rows are the kit's (kit/list.js).
//
//   rocksOf({ rows, lays, seed, normalAt, yAt, small, large })  ->  { rows, breaks, masters }
//     rows      [{ x, z, h, w, d, yaw, tone, deep? }]   metres: the height it is asked to stand and its footprint; deep: a fallen block, which sits deeper
//     lays      { R1: { size: [x, y, z], lays: [{ turn: [x, y, z, w], box: [w, h, d], sink, low }] } }   size: the master's own box, metres; turn, about its origin, lays it on
//               that side; box: the turned master's box (w along x, h up, d along z); sink: how many metres of it are under the ground at its own size; low: the y of its
//               lowest point as it lies, below 0 (left out: half its box under the origin, as for a master whose origin is the middle of its box)
//     normalAt(x, z) -> [nx, ny, nz]     yAt(x, z) -> the ground's height     small, large   the masters a rock under SMALL m may use, and one of SMALL m and over (all, if not given)
//   returns, one row out for each row in and in the same order,
//     { of, at, turn, size, tone, master, lay, look, i, h, w, d, yaw, ground, gx, gz }   look = master * 4 + lay; h, w, d: its box as it lies, after scaling, w along the lay's own x;
//               yaw: how that box is turned about the upright; ground, gx, gz: the height and slope of the seat it lies on (for a larger stone the plane through the ground under all of it)
//     breaks    how many rocks had no free look and took the cheapest     masters   the ids, in the order `master` counts them
//   laysOf(points, turns, share)  ->  { size, lays }   the form above for a master made in code: points x, y, z, x, y, z ..., a turn for each way to lie, and the share of its
//               lying height that goes under the ground
//
// THE RULE. Largest first. Two rocks are SEEN TOGETHER when they are nearer than SEE times the smaller one's height and one is at most ALIKE times the other's height.
// A rock never takes the look of its NEAR nearest partners, nor of a partner that counts it among its own NEAR nearest. Of the looks left it takes the one least seen round it,
// the nearer the worse, with a little for a box that is far from the shape asked. Where a look has to come back further off, it is turned well away from the first.
import { rng } from './scatter.js';

export const SEE = 32, ALIKE = 2.5, NEAR = 6, SMALL = 0.8;
const FIT = 0.02, CHANCE = 0.02;                                       // what a poor fit weighs against a neighbour (little: with more, a master lay its first way nearly always), and how near two looks must be for the seed to choose
const LOW = Math.log(0.85), HIGH = Math.log(1.15), DEG = Math.PI / 180, LEAN = 8 * DEG, APART = 50 * DEG, TRIES = 12, SIT = 0.1, DEEP = 0.12, MOST = 0.25, SETTLE = 0.15;   // SIT: every stone sits this share of its height deeper than its master's own sink, so that no underside shows at its edge from a standing eye; DEEP: a fallen block more; MOST: metres, the most the two come to, for an edge is a thing of centimetres and a share of a 9 m block buried a fifth of it; SETTLE: the most a larger one sinks to meet ground that falls away
const fail = (why) => { throw new Error(`rocks: ${why}`); }, finite = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite), isTurn = (q) => finite(q, 4) && Math.abs(Math.hypot(...q) - 1) <= 1e-4;
const mul = ([a, b, c, d], [x, y, z, w]) => [d * x + a * w + b * z - c * y, d * y - a * z + b * w + c * x, d * z + a * y - b * x + c * w, d * w - a * x - b * y - c * z];
const unit = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); };
// a turn as three rows: how much of each own axis goes along x, up and along z
const axes = ([x, y, z, w]) => [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]];

// every way every master can lie, in one list, or an error that names the master
function looksOf(lays) {
  const masters = lays && typeof lays === 'object' ? Object.keys(lays) : []; if (!masters.length) fail('no masters in lays');
  const looks = masters.flatMap((of, master) => { const m = lays[of]; if (!m || !finite(m.size, 3) || !m.size.every((s) => s > 0)) fail(`${of}: its size is not three finite numbers above 0`);
    if (!Array.isArray(m.lays) || !m.lays.length || m.lays.length > 4) fail(`${of} needs one to four ways to lie`);
    return m.lays.map((l, lay) => { const who = `${of}, way ${lay}`; if (!l || !isTurn(l.turn)) fail(`${who}: its turn is not four finite numbers of length one`);
      if (!finite(l.box, 3) || !l.box.every((s) => s > 0)) fail(`${who}: its box is not three finite numbers above 0`); if (!(l.sink >= 0 && l.sink < l.box[1])) fail(`${who}: its sink is not metres of its own height (${l.sink})`); if (l.low !== undefined && !(l.low < 0 && l.low >= -l.box[1])) fail(`${who}: its lowest point is not under its origin and inside its box (${l.low})`);
      return { of, master, lay, look: master * 4 + lay, turn: l.turn, box: l.box, sink: l.sink, low: l.low === undefined ? -l.box[1] / 2 : l.low, size: m.size, ax: axes(l.turn), wide: Math.log(l.box[0] / l.box[1]), long: Math.log(l.box[2] / l.box[1]) }; }); });
  return { masters, looks };
}

// who is seen together with whom: near[i] = [[distance, j], ...], nearest first. `order` is largest first, so whoever is already in the grid is the larger of the two.
// One grid for each step of ALIKE in height, its squares as wide as such rocks are seen: a pebble never walks through the squares of the great blocks, nor they through its
function partnersOf(rows, order) {
  const near = rows.map(() => []), grids = new Map(), step = (h) => Math.floor(Math.log(h) / Math.log(ALIKE)), key = (a, b) => a * 67108864 + b;
  for (const i of order) { const { x, z, h } = rows[i], see = SEE * h, own = step(h);
    for (let s = own; s <= own + 2; s++) { const g = grids.get(s); if (!g) continue; const c = SEE * ALIKE ** s, x1 = Math.floor((x + see) / c), z1 = Math.floor((z + see) / c);   // two steps up, as a rounded edge can fall either side
      for (let a = Math.floor((x - see) / c); a <= x1; a++) for (let b = Math.floor((z - see) / c); b <= z1; b++) for (const j of g.get(key(a, b)) || []) { const o = rows[j], far = Math.hypot(o.x - x, o.z - z);
        if (far < see && o.h <= ALIKE * h) { near[i].push([far, j]); near[j].push([far, i]); } } }
    if (!grids.has(own)) grids.set(own, new Map()); const g = grids.get(own), c = SEE * ALIKE ** own, k = key(Math.floor(x / c), Math.floor(z / c)); if (!g.has(k)) g.set(k, []); g.get(k).push(i); }
  for (const l of near) l.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  return near;
}

// the scale along the master's own axes, and the box it then lies in. ask: the box asked, in the lay's own frame
function sized(l, ask) {
  const k = Math.cbrt(ask[0] * ask[1] * ask[2] / (l.box[0] * l.box[1] * l.box[2])), want = ask.map((s, a) => Math.log(s / (k * l.box[a])));
  // what is wanted along the ground's axes, handed to the own axes that lie along them. The three add up to nothing and are eased by one share, so the rock keeps its mass
  const own = [0, 1, 2].map((i) => l.ax[0][i] ** 2 * want[0] + l.ax[1][i] ** 2 * want[1] + l.ax[2][i] ** 2 * want[2]), ease = Math.min(1, ...own.map((s) => (s > 0 ? HIGH / s : s < 0 ? LOW / s : 1)));
  const part = own.map((s) => Math.exp(s * ease)), reach = (row, by) => Math.hypot(...row.map((r, i) => r * l.size[i] * by[i]));
  // exact for a lay that puts an own axis upright; between two axes it is what a rounded stone's box would do
  return { size: part.map((s) => s * k), box: l.box.map((s, a) => s * k * reach(l.ax[a], part) / reach(l.ax[a], [1, 1, 1])) };
}

export function rocksOf({ rows, lays, seed = 51, normalAt, yAt, small = null, large = null } = {}) {
  const { masters, looks } = looksOf(lays); if (!Array.isArray(rows)) fail('rows is not a list');
  for (const [name, ids] of [['small', small], ['large', large]]) if (ids !== null) { if (!Array.isArray(ids) || !ids.length) fail(`${name} names no masters`); for (const id of ids) if (!masters.includes(id)) fail(`${name} names ${id}, which is no master in lays`); }
  rows.forEach((r, i) => { if (!r || ![r.x, r.z, r.h, r.w, r.d, r.yaw].every(Number.isFinite) || !(Math.min(r.h, r.w, r.d) > 0)) fail(`row ${i} needs a finite x, z and yaw, and h, w, d above 0`); });
  const R = rng(seed), few = small ? looks.filter((l) => small.includes(l.of)) : looks, many = large ? looks.filter((l) => large.includes(l.of)) : looks, order = rows.map((_, i) => i).sort((a, b) => rows[b].h - rows[a].h || a - b), near = partnersOf(rows, order);
  const out = new Array(rows.length), yaws = new Float64Array(rows.length), same = new Float64Array(masters.length * 4), kin = new Float64Array(masters.length); let breaks = 0;
  for (const i of order) { const r = rows[i], placed = near[i].filter(([, j]) => out[j]), taken = new Set(); same.fill(0); kin.fill(0);
    placed.forEach(([far, j], n) => { const o = out[j], w = Math.min(r.h, rows[j].h) / Math.max(far, 1e-6); same[o.look] += w; kin[o.master] += w;
      if (n < NEAR || near[j].slice(0, NEAR).some(([, k]) => k === i)) taken.add(o.look); });
    // the cheapest look, free ones first. A look seen again costs 4 (3 and the 1 of its master), the same master lying another way 1
    const wide = Math.log(r.w / r.h), long = Math.log(r.d / r.h); let best = null;
    for (const l of r.h < SMALL ? few : many) { const straight = Math.abs(l.wide - wide) + Math.abs(l.long - long), across = Math.abs(l.wide - long) + Math.abs(l.long - wide), free = !taken.has(l.look);
      const cost = 3 * same[l.look] + kin[l.master] + FIT * Math.min(straight, across) + CHANCE * R(); if (!best || (free && !best.free) || (free === best.free && cost < best.cost)) best = { l, cost, free, quarter: across < straight }; }
    if (!best.free) breaks++;
    const { l, quarter } = best, { size, box } = sized(l, quarter ? [r.d, r.h, r.w] : [r.w, r.h, r.d]);
    // its yaw: the row's own (a quarter on, where the box fits better so), or the first of the tries either side of it that is well turned from every partner of this look
    const others = placed.filter(([, j]) => out[j].look === l.look).map(([, j]) => yaws[j]), from = r.yaw + (quarter ? Math.PI / 2 : 0); let yaw = from, gap = -1;
    for (let t = 0; t < TRIES && gap < APART; t++) { const y = from + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 2 * Math.PI / TRIES, g = Math.min(Math.PI, ...others.map((o) => Math.abs(Math.atan2(Math.sin(y - o), Math.cos(y - o))))); if (g > gap) { gap = g; yaw = y; } }
    yaws[i] = yaw;
    const n = normalAt(r.x, r.z), g0 = yAt(r.x, r.z); if (!n || ![n[0], n[1], n[2], g0].every(Number.isFinite) || !(n[1] > 0)) fail(`row ${i}: the ground at ${r.x}, ${r.z} has no height, or a normal that does not point up`);
    // THE SEAT. A small stone lies by the ground at its middle. A larger one is carried by the ground under all of it: the ground is read on two rings round its
    // middle, out to its rim, and it lies on the plane through those heights, not on the slope of the one spot it was dealt. Where the ground still lies lower than
    // that plane under some part of it, it sits deeper by as much, up to SETTLE of its height, so that no end of it is left in the air
    const [w, h, d] = box; let ground = g0, gx = -n[0] / n[1], gz = -n[2] / n[1], sag = 0;
    if (h >= SMALL) { const reach = Math.max(w, d) / 2, at = []; for (const f of [0.5, 0.95]) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + f, dx = Math.cos(a) * reach * f, dz = Math.sin(a) * reach * f, g = yAt(r.x + dx, r.z + dz); if (Number.isFinite(g)) at.push([dx, dz, g]); }
      if (at.length === 16) { let sy = g0, sxx = 0, szz = 0, sxy = 0, szy = 0; for (const [dx, dz, g] of at) { sy += g; sxx += dx * dx; szz += dz * dz; sxy += dx * g; szy += dz * g; }   // the rings are even, so each term of the plane stands alone
        ground = sy / 17; gx = sxy / sxx; gz = szy / szz; for (const [dx, dz, g] of [[0, 0, g0], ...at]) sag = Math.max(sag, ground + gx * dx + gz * dz - g); } }
    const [nx, ny, nz] = unit([-gx, 1, -gz]), lean = R() * LEAN / 2, way = R() * 2 * Math.PI, tilt = unit([nz, 0, -nx, 1 + ny]);   // tilt: the shortest turn from straight up to the seat's normal
    const turn = unit(mul(mul(mul(tilt, [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]), [Math.sin(lean) * Math.cos(way), 0, Math.sin(lean) * Math.sin(way), Math.cos(lean)]), l.turn));
    const up = (-l.low - l.sink) * h / l.box[1] - Math.min((SIT + (r.deep ? DEEP : 0)) * h, MOST) - Math.min(SETTLE * h, sag);   // the origin over the seat: its lowest point, less what is sunk, at this stone's size
    out[i] = { of: l.of, at: [r.x + nx * up, ground + ny * up, r.z + nz * up], turn, size, tone: r.tone, master: l.master, lay: l.lay, look: l.look, i, h, w, d, yaw, ground, gx, gz };
  }
  return { rows: out, breaks, masters };
}

export function laysOf(points, turns, share = 0.2) {
  if (!points || !points.length || points.length % 3 || !Array.prototype.every.call(points, Number.isFinite)) fail('laysOf: points is not a flat list of finite x, y, z'); if (!Array.isArray(turns) || !turns.length || !turns.every(isTurn)) fail('laysOf: turns is not a list of turns of length one');
  const span = (ax) => ax.map(([a, b, c]) => { let lo = Infinity, hi = -Infinity; for (let p = 0; p < points.length; p += 3) { const v = a * points[p] + b * points[p + 1] + c * points[p + 2]; if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; }), boxOf = (ax) => span(ax).map(([lo, hi]) => hi - lo);
  return { size: boxOf(axes([0, 0, 0, 1])), lays: turns.map((turn) => { const s = span(axes(turn)), box = s.map(([lo, hi]) => hi - lo); return { turn: [...turn], box, sink: share * box[1], low: s[1][0] }; }) };
}
