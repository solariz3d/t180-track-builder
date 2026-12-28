// worldhit.js: WHAT OF A PLACE A CAR CAN REACH, out of all its triangles. A heavy place cannot be hit in its full version, and its far one is no stand-in: it is made for the eye, and paves over the ramps and
// cuttings that one is to drive down. So the ground is always the near version's own, and only what no car comes to is left out: seats, roofs, upper floors, what hangs high.
//
//   metOf(near, far, { at, roads, most }) -> { met: [piece], spots, said, other }    all that is hit of a place: its near version, and of one that has more than `most` triangles (and a far version) what the two below leave;
//                                  said, for such a one: { triangles, floors, kept, parted, lost }; other: of its near version, what no car comes to
//   walked(pieces, { at, roads })  -> { floors: [piece], walls: [piece], spots: [x, y, z, ...], levels }     at(x, z): how high the land lies; roads: levelsOf's answer for the roads' points. floors: every floor a car can come to;
//                                  walls: every steep face within TALL over such a floor. spots: points of those floors over which the land itself does not lie: nothing of the coarse land that is hit may stand there
//   sided(levels, walls, far)      -> [piece]: what a car runs into there: the far version's steep faces, few and large, but for those that stand in the way where its floor is not the near one's: there and within SIDE
//                                  of it the near version's own, so that a ramp has its two sides and nothing across it. Its crowns are not hit: under them the near version's own trunks are
//   standing(pieces)               -> those a car can run into. What grows or is blown there gives way, as in the hub: the grass, leaves and paper made in Blender, by the shape's own name, the leaves a place cuts by hand, and whatever moves in the wind (look/wind.js grows): crowns, crops and weeds, never their wood
//   levelsOf(points)               -> a look-up of the heights in [x, y, z, x, y, z, ...], a square of CELL each
//   parted(levels, pieces)         -> { squares, most, at }: over how many squares of those floors other pieces' floors lie elsewhere by more than PART, and the worst of them
//   lost(levels, far, { at, roads }) -> { squares, most, at }: over how many squares a car could stand on the far version and has nothing under it now but land more than ON lower: there it would fall. A ramp is no such place
//
// How it is found: the floors are laid out in squares, each with the heights that lie over one another in it. One starts where a floor lies by the land or by a road, and goes on to every height next to it that is no
// more than STEP higher or lower, and all the way along one slope, for a hillside rises more than that in a metre: a ramp, a kerb and a rock's back are gone over, a stand's rows, a stair and a roof are not. Walls do not stop the search, so a room is held to be reached when its floor is.
'use strict';
const { grows } = require('./look/wind.js');
const CELL = 1, STEP = 0.3, BY = 1.5, ON = 0.6, TALL = 2.4, UP = 0.7, SIDE = 2, SAME = 0.05, PART = 0.05, DUG = 0.3;   // m. BY, ON: so near the land, or a road, a floor can be driven on to. UP: as worldwrite.js has it. DUG: so far the land may stand over a floor and still be open there
const keyOf = (x, z) => (Math.floor(x / CELL) + 32768) * 65536 + Math.floor(z / CELL) + 32768;

const GIVES = /-(tuft|litter|bush|melonleaf|herb|reed|rosette|blooms|fruits|sunflower|climber)(-\d+)?$/, LEAVES = /-plain-leaf(-\d+)?$/;   // (a small tree is not among them: its trunk is one shape with its crown)
const sways = (p) => !p.wood && (p.leafCut !== undefined || grows(String(p.is || p.materialKey || '').replace(/\+.*/, '')));   // (a trunk is a piece of its own: worldplace.js woodOf)
const standing = (pieces) => pieces.filter((p) => !(sways(p) || LEAVES.test(p.what || '') || (/^baked-/.test(p.is || '') && GIVES.test(p.what || ''))));

function levelsOf(points) {
  const cells = new Map(); for (let i = 0; i < points.length; i += 3) { const k = keyOf(points[i], points[i + 2]), y = points[i + 1], l = cells.get(k); if (!l) cells.set(k, [y]); else if (!l.some((v) => Math.abs(v - y) < SAME)) l.push(y); } return cells;
}

// a triangle's points as they lie in the squares: the middle of every square under it, and its own middle and corners, or one smaller than a square would lie in none
function* laid(P, a, b, c) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = [P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2]], mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3; yield [mx, my, mz];
  for (const [x, y, z] of [[ax, ay, az], [bx, by, bz], [cx, cy, cz]]) yield [x + 0.02 * (mx - x), y + 0.02 * (my - y), z + 0.02 * (mz - z)];
  const d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(d) < 1e-9) return;
  for (let i = Math.floor(Math.min(ax, bx, cx) / CELL); i <= Math.floor(Math.max(ax, bx, cx) / CELL); i++) for (let j = Math.floor(Math.min(az, bz, cz) / CELL); j <= Math.floor(Math.max(az, bz, cz) / CELL); j++) { const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL, u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / d, v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / d; if (u >= 0 && v >= 0 && u + v <= 1) yield [x, ay + u * (by - ay) + v * (cy - ay), z]; }
}
// a steep triangle's points, no two further apart than about a square, whichever way it stands
function* strewn(P, a, b, c) {
  const e = (p, q) => Math.hypot(P[p] - P[q], P[p + 1] - P[q + 1], P[p + 2] - P[q + 2]), n = Math.min(400, Math.max(1, Math.ceil(Math.max(e(a, b), e(b, c), e(a, c)) / CELL)));
  for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) { const u = i / n, v = j / n, w = 1 - u - v; yield [0, 1, 2].map((k) => w * P[a + k] + u * P[b + k] + v * P[c + k]); }
}
// 1: it looks up; -1: it looks down and is seen from there too; 0: it is steep, or looks down; null: it has no face
function facing(P, a, b, c, both) {
  const e = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], f = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n); if (!(l > 1e-9)) return null;
  return n[1] / l > UP ? 1 : both && n[1] / l < -UP ? -1 : 0;
}
function* triangles(pieces) { for (const [q, p] of pieces.entries()) for (let t = 0; t < p.indices.length; t += 3) { const v = [3 * p.indices[t], 3 * p.indices[t + 1], 3 * p.indices[t + 2]], up = facing(p.positions, ...v, p.both); if (up !== null) yield { q, p, t, v, up }; } }
// square -> [[height, reached]]
// (tie, when asked for: told of every triangle's squares, as it lies in them)
function floorsOf(pieces, tie) {
  const cells = new Map();
  for (const { p, v, up } of triangles(pieces)) if (up) { const own = tie && []; for (const [x, y, z] of laid(p.positions, ...v)) { const k = keyOf(x, z); let l = cells.get(k); if (!l) cells.set(k, l = []); let q = l.find((o) => Math.abs(o[0] - y) < SAME); if (!q) l.push(q = [y, false]); if (own) own.push(q); } if (own) tie(p.positions, v, own); }
  return cells;
}
// which squares lie on one slope: triangles that share a corner are one, however steep they are as floors go. -> { tie, all(cells) -> (square) -> [square's key, square, ...]: all that are tied to it, once }
function slopes() {
  const corners = new Map(), of = new Map(), root = (n) => { while (n.up) { if (n.up.up) n.up = n.up.up; n = n.up; } return n; }, one = (a, b) => { a = root(a); b = root(b); if (a !== b) b.up = a; return a; };
  const cornerOf = (P, a) => ((Math.round((P[a] + 16384) * 20) * 655360) + Math.round((P[a + 2] + 16384) * 20)) * 16384 + Math.round((P[a + 1] + 500) * 10);   // 5 cm, and 10 up: as whole numbers a double still holds
  const tie = (P, v, own) => { let n = null; for (const a of v) { const k = cornerOf(P, a), c = corners.get(k); if (!c) { n = n || { up: null }; corners.set(k, n); } else n = n ? one(n, c) : root(c); } for (const q of own) { const c = of.get(q); if (c) n = one(n, c); else of.set(q, n); } };
  return { tie, all: (cells) => { const by = new Map(); for (const [k, l] of cells) for (const q of l) { const n = root(of.get(q)); if (!by.has(n)) by.set(n, []); by.get(n).push(k, q); } corners.clear(); return (q) => { const n = root(of.get(q)), l = by.get(n) || []; by.delete(n); return l; }; } };
}

function walked(pieces, { at, roads = new Map() }) {
  const sl = slopes(), cells = floorsOf(pieces, sl.tie), slopeOf = sl.all(cells), todo = [], midOf = (k) => [(Math.floor(k / 65536) - 32768 + 0.5) * CELL, (k % 65536 - 32768 + 0.5) * CELL], reach = (k, q) => { if (q[1]) return; q[1] = true; todo.push(k, q[0]); const l = slopeOf(q); for (let i = 0; i < l.length; i += 2) if (!l[i + 1][1]) { l[i + 1][1] = true; todo.push(l[i], l[i + 1][0]); } };
  for (const [k, l] of cells) { const [x, z] = midOf(k), land = at(x, z), road = roads.get(k); for (const q of l) if (Math.abs(q[0] - land) <= BY || (road && road.some((y) => Math.abs(q[0] - y) <= ON))) reach(k, q); }
  while (todo.length) { const y = todo.pop(), k = todo.pop(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const n = k + 65536 * i + j, l = cells.get(n); if (l) for (const q of l) if (!q[1] && Math.abs(q[0] - y) <= STEP) reach(n, q); } }
  const on = (x, y, z) => { const l = cells.get(keyOf(x, z)); return !!l && l.some((q) => q[1] && Math.abs(q[0] - y) < 2 * SAME); };
  const beside = (x, y, z) => { const k = keyOf(x, z); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = cells.get(k + 65536 * i + j); if (l && l.some((q) => q[1] && y > q[0] - CELL && y < q[0] + TALL)) return true; } return false; };
  const stay = pieces.map(() => []), side = pieces.map(() => []), other = pieces.map(() => []); for (const { q, p, t, v, up } of triangles(pieces)) { let is = false; for (const s of (up ? laid : strewn)(p.positions, ...v)) if ((up ? on : beside)(...s)) { is = true; break; } (is ? up ? stay : side : other)[q].push(p.indices[t], p.indices[t + 1], p.indices[t + 2]); }
  const spots = []; for (const [k, l] of cells) { const [x, z] = midOf(k), land = at(x, z); for (const [y, is] of l) if (is && land <= y + DUG) spots.push(x, y, z); }
  const only = (list) => pieces.map((p, i) => ({ ...p, indices: Uint32Array.from(list[i]) })).filter((p) => p.indices.length); return { floors: only(stay), walls: only(side), other: only(other), spots, levels: cells };
}

// a far version's plants, in the kit's paint for leaves (app/home/world/areas/stops/parts.js PAINT leaf): balls, ribbons and whole small trees. Leaves stop no car, and what does of them, a trunk, is the near version's
const LEAFY = /^tinted-546c3c(\+|$)/, crown = (p) => p.is === 'painted' && LEAFY.test(p.materialKey || '');
function sided(levels, walls, far) {
  const theirs = floorsOf(far), apart = new Map(), set = (k, y) => { const l = apart.get(k); if (!l) apart.set(k, [y]); else if (!l.includes(y)) l.push(y); };
  for (const [k, l] of levels) { const o = theirs.get(k); for (const [y, is] of l) if (is && !(o && o.some((q) => Math.abs(q[0] - y) <= PART))) set(k, y); }
  // which faces have a point within `by` squares of a floor that parts, at a height a car has there
  const near = (list, by, then) => { for (const { q, p, t, v, up } of triangles(list)) { if (up) continue; let is = false; for (const [x, y, z] of strewn(p.positions, ...v)) { const k = keyOf(x, z); for (let i = -by; i <= by && !is; i++) for (let j = -by; j <= by && !is; j++) { const l = apart.get(k + 65536 * i + j); is = !!l && l.some((h) => y > h - (by ? CELL : -STEP) && y < h + TALL); } if (is) break; } then(is, q, p, t, v); } };
  const out = (list) => { const l = list.map(() => []); return [l, () => list.map((p, i) => ({ ...p, indices: Uint32Array.from(l[i]) })).filter((p) => p.indices.length)]; }, [a, farLeft] = out(far), [b, ownKept] = out(walls), gone = [], crowns = [];
  near(far, 0, (is, q, p, t, v) => { if (crown(p)) crowns.push([p, v]); else if (is) gone.push([p, v]); else a[q].push(p.indices[t], p.indices[t + 1], p.indices[t + 2]); });
  // where a far face was taken away the near version's stands for all of it
  for (const [p, v] of gone) for (const [x, y, z] of strewn(p.positions, ...v)) { const l = levels.get(keyOf(x, z)); if (l) for (const [h, is] of l) if (is && y > h - CELL && y < h + TALL) set(keyOf(x, z), h); }
  // under a crown that was taken away, on the floor below it, its own trunk
  for (const [p, v] of crowns) for (const [x, y, z] of strewn(p.positions, ...v)) { const l = levels.get(keyOf(x, z)); let under = -Infinity; if (l) for (const [h, is] of l) if (is && h <= y + CELL && h > under) under = h; if (under > -Infinity) set(keyOf(x, z), under); }
  near(walls, SIDE, (is, q, p, t) => { if (is) b[q].push(p.indices[t], p.indices[t + 1], p.indices[t + 2]); }); return [...farLeft(), ...ownKept()];
}

function parted(levels, pieces) {
  const other = floorsOf(pieces), r = { squares: 0, most: 0, at: null };
  for (const [k, l] of levels) { const o = other.get(k); if (o) for (const [y, is] of l) { if (!is) continue; const off = Math.min(...o.map((q) => Math.abs(q[0] - y))); if (off <= PART) continue; r.squares++; if (off > r.most) { r.most = off; r.at = [(Math.floor(k / 65536) - 32768 + 0.5) * CELL, y, (k % 65536 - 32768 + 0.5) * CELL]; } } }
  return r;
}

function lost(levels, far, { at, roads }) {
  const r = { squares: 0, most: 0, at: null };
  for (const [k, l] of walked(far, { at, roads }).levels) { const x = (Math.floor(k / 65536) - 32768 + 0.5) * CELL, z = (k % 65536 - 32768 + 0.5) * CELL, own = levels.get(k), land = at(x, z);
    for (const [y, is] of l) { if (!is || land >= y - ON || (own && own.some((q) => q[1] && q[0] <= y + ON))) continue; r.squares++; if (y - land > r.most) { r.most = y - land; r.at = [x, y, z]; } } }
  return r;
}

const count = (l) => l.reduce((s, p) => s + p.indices.length / 3, 0);
function metOf(near, far, { at, roads, most }) {
  const { floors, walls, other, spots, levels } = walked(near, { at, roads }); if (!far || count(near) <= most) return { met: near, spots, said: null, other: [] };
  const met = [...floors, ...sided(levels, walls, far)], bare = far.filter((p) => !crown(p)); return { met, spots, other, said: { triangles: count(near), floors: count(floors), kept: count(met), parted: parted(levels, bare), lost: lost(levels, bare, { at, roads }) } };
}

module.exports = { LEAFY, metOf, standing, walked, sided, levelsOf, parted, lost, STEP, TALL };
