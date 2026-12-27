// worldhide.js: BOXES INSIDE THE ROCK, behind which the game draws nothing. The Shaders Patch asks for each mesh whether a box hides it; a box that stands wholly inside a butte or a canyon wall takes
// away only what the rock hides anyway. Boxes and not a mesh: boxes work with the patch as it is installed, a mesh only for a player who has switched a setting on.
//
//   blockersIn({ at, reach, solid })  -> [{ corners: [[x, z] four, in turn], top }], every box that fits and stands over the ground round it, thousands.     at(x, z): how high the land lies; reach: half the land's width, m; solid(x, z): false where there is a room, a tunnel or a road
//                                     under the land's face; a box is all that lies under its top: the patch lets it down from there
//   chosen(boxes, { eyes, things, most }) -> { boxes, spared, seen }: the ones worth having: each next one spares the most that no earlier one did. eyes: [[x, y, z]]; things: [{ lo, hi, from, to, triangles }], a mesh's two corners and the distances it
//                                     is there between. spared, seen: meshes, summed over the eyes, that a box hides, and that are there at all
//   settled(boxes, at, corners)       -> the same, let down where a crack the search stepped over comes closer than LEFT. corners: every corner point [x, y, z] of the land's own triangles, for between them nothing lies lower; a box's rim is asked every FINE metres
//   blockersIni(boxes)                -> the lines for extension/ext_config.ini
//   hides(boxes, eye, [lo, hi])       -> does one box alone hide all of a thing that lies between those two corners from that eye?
'use strict';
const CELL = 40, SAMPLE = 10, UNDER = 6, INSET = 8, STEP = 20, LEAST = 40, TURNS = [0, 22.5, 45, 67.5], EACH = 24;   // m: a square of the search, the land asked for every SAMPLE of it, how far under the land a top stays, how far a side keeps in, the levels tried, the least a box must stand over the ground round it

// the largest rectangle of ones, by what it is worth: { value, i0, j0, w, h }
function largest(ones, n, worth) {
  const up = new Int32Array(n + 1), stack = []; let best = null;
  for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) up[i] = ones[j * n + i] ? up[i] + 1 : 0; up[n] = 0; stack.length = 0;
    for (let i = 0; i <= n; i++) { while (stack.length && up[stack[stack.length - 1]] >= up[i]) { const h = up[stack.pop()]; if (!h) continue; const from = stack.length ? stack[stack.length - 1] + 1 : 0, w = i - from; if (w < 2 || h < 2) continue; const value = worth(w, h); if (!best || value > best.value) best = { value, i0: from, j0: j - h + 1, w, h }; } stack.push(i); } }
  return best;
}

function blockersIn({ at, reach, solid = () => true }) {
  if (!(reach > 0)) throw new Error('worldhide: a land has a width');
  const n = Math.floor(2 * reach / CELL), found = [];
  for (const turn of TURNS) { const c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), place = (a, b) => [a * c - b * s, a * s + b * c], low = new Float32Array(n * n), ground = new Float32Array(n * n);
    // the lowest the land lies in a square, its rim taken in; a square that is not solid through and through has none
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = Infinity; for (let b = 0; b <= CELL && v > -Infinity; b += SAMPLE) for (let a = 0; a <= CELL; a += SAMPLE) { const [x, z] = place(i * CELL - reach + a, j * CELL - reach + b); if (Math.max(Math.abs(x), Math.abs(z)) > reach || !solid(x, z)) { v = -Infinity; break; } v = Math.min(v, at(x, z)); } low[j * n + i] = v; ground[j * n + i] = v === -Infinity ? Infinity : v; }
    const seen = [...low].filter((v) => v > -Infinity).sort((a, b) => a - b); if (!seen.length) continue; const floor = seen[Math.floor(seen.length * 0.05)], ones = new Uint8Array(n * n);
    for (let top = Math.ceil((floor + LEAST) / STEP) * STEP; top <= seen[seen.length - 1] - UNDER; top += STEP) {
      for (let k = 0; k < n * n; k++) ones[k] = low[k] >= top + UNDER ? 1 : 0;
      for (let k = 0; k < EACH; k++) { const r = largest(ones, n, (w, h) => Math.min(w, h) * CELL > 2 * INSET ? w + h : 0); if (!r || !r.value) break;
        for (let j = r.j0; j < r.j0 + r.h; j++) for (let i = r.i0; i < r.i0 + r.w; i++) ones[j * n + i] = 0;
        // what it can hide goes by how far it stands over the ground beside it
        let round = Infinity; const R = 5; for (let j = Math.max(0, r.j0 - R); j < Math.min(n, r.j0 + r.h + R); j++) for (let i = Math.max(0, r.i0 - R); i < Math.min(n, r.i0 + r.w + R); i++) round = Math.min(round, ground[j * n + i]);
        const over = top - round; if (!(over >= LEAST)) continue; const a0 = r.i0 * CELL - reach + INSET, b0 = r.j0 * CELL - reach + INSET, a1 = a0 + r.w * CELL - 2 * INSET, b1 = b0 + r.h * CELL - 2 * INSET;
        found.push({ corners: [place(a0, b0), place(a1, b0), place(a1, b1), place(a0, b1)], top }); } } }
  return found;
}

const DRAW = 20000;   // triangles that weigh as much as one more draw
function chosen(boxes, { eyes, things, most = 120 }) {
  if (!(most > 0) || !eyes.length) throw new Error('worldhide: some boxes, and from somewhere'); const mids = things.map((t) => t.lo.map((v, k) => (v + t.hi[k]) / 2)), saves = boxes.map(() => []), turn = (v) => Math.atan2(Math.sin(v), Math.cos(v)); let seen = 0;
  eyes.forEach((e, n) => {
    const there = []; things.forEach((t, i) => { const m = mids[i], d = Math.hypot(...m.map((v, k) => v - e[k])); if (d >= t.from && (!t.to || d < t.to)) there.push({ i, a: Math.atan2(m[2] - e[2], m[0] - e[0]), d }); }); seen += there.length; there.sort((p, q) => p.a - q.a);
    boxes.forEach((b, j) => { if (e[1] <= b.top && inside(b.corners, e[0], e[2])) return; const c = b.corners.map(([x, z]) => ({ a: Math.atan2(z - e[2], x - e[0]), d: Math.hypot(x - e[0], z - e[2]) })), side = c.map((q) => turn(q.a - c[0].a)), from = c[0].a + Math.min(...side), wide = Math.max(...side) - Math.min(...side), near = Math.min(...c.map((q) => q.d)) * 0.7;
      // only what lies in the box's own share of the round, looked up in the list that goes by the way it lies
      for (const shift of [-2 * Math.PI, 0, 2 * Math.PI]) { let lo = 0, hi = there.length; while (lo < hi) { const m = (lo + hi) >> 1; if (there[m].a < from + shift) lo = m + 1; else hi = m; } for (let k = lo; k < there.length && there[k].a <= from + shift + wide; k++) { const q = there[k]; if (q.d > near && through(b, e, mids[q.i]) && hides([b], e, [things[q.i].lo, things[q.i].hi])) saves[j].push(n * things.length + q.i); } } });
  });
  const got = new Set(), out = [], worth = (id) => 1 + things[id % things.length].triangles / DRAW, sum = (l) => l.reduce((s, id) => (got.has(id) ? s : s + worth(id)), 0), left = saves.map((l, j) => ({ j, v: sum(l) })).filter((q) => q.v > 0).sort((p, q) => q.v - p.v);
  // what a box still adds only ever falls, so the first whose worth stands after it is asked anew is the best
  while (out.length < most && left.length) { const q = left.shift(); q.v = sum(saves[q.j]); if (!(q.v > 0)) continue; if (left.length && q.v < left[0].v) { let k = left.findIndex((o) => o.v <= q.v); if (k < 0) k = left.length; left.splice(k, 0, q); continue; } out.push(boxes[q.j]); for (const id of saves[q.j]) got.add(id); }
  return { boxes: out, spared: got.size, seen };
}
const FINE = 0.25, LEFT = 1;   // m
function settled(boxes, at, corners) {
  const low = boxes.map(() => Infinity), wide = boxes.map(({ corners: c }) => [0, 1].flatMap((k) => [Math.min(...c.map((p) => p[k])), Math.max(...c.map((p) => p[k]))]));
  for (const [x, y, z] of corners) for (let i = 0; i < boxes.length; i++) if (y < low[i] && x >= wide[i][0] && x <= wide[i][1] && z >= wide[i][2] && z <= wide[i][3] && inside(boxes[i].corners, x, z)) low[i] = y;
  return boxes.map(({ corners: c, top }, i) => { let least = low[i]; c.forEach((p, k) => { const q = c[(k + 1) % 4], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / FINE); for (let j = 0; j <= n; j++) least = Math.min(least, at(p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n)); }); return { corners: c, top: Math.min(top, Math.floor(least - LEFT)) }; });
}
function inside(c, x, z) { let side = 0; for (let k = 0; k < 4; k++) { const a = c[k], b = c[(k + 1) % 4], v = Math.sign((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])); if (!v) continue; if (side && v !== side) return false; side = v; } return true; }

const n2 = (v) => +v.toFixed(2);
const blockersIni = (boxes) => boxes.map(({ corners, top }, i) => `[TRACK_OCCLUDER_BOX_${i}]\r\nDESCRIPTION = rock ${i}\r\n${corners.map(([x, z], k) => `POINT_${k} = ${n2(x)}, ${n2(top)}, ${n2(z)}`).join('\r\n')}\r\n`).join('\r\n');

// from outside a box, a thing is hidden when the way to each of its corners goes through the box: a box has no hollows
function through({ corners, top }, e, p) {
  let t0 = 0, t1 = 1; const clip = (from, to) => { if (from > 0 && to > 0) return false; if (from > 0) t0 = Math.max(t0, from / (from - to)); else if (to > 0) t1 = Math.min(t1, from / (from - to)); return t0 < t1; };   // over 0 is outside
  if (!clip(e[1] - top, p[1] - top)) return false; const [a, b, , d] = corners;
  for (const [o, q, w] of [[a, b, d], [corners[2], b, d]]) for (const to of [q, w]) { const l = Math.hypot(to[0] - o[0], to[1] - o[1]), ux = (to[0] - o[0]) / l, uz = (to[1] - o[1]) / l, away = (v) => (o[0] - v[0]) * ux + (o[1] - v[2]) * uz; if (!clip(away(e), away(p))) return false; }
  return t1 - t0 > 1e-6;
}
function hides(boxes, eye, [lo, hi]) { const corners = Array.from({ length: 8 }, (_, k) => [k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]]); return boxes.some((b) => (eye[1] > b.top || !inside(b.corners, eye[0], eye[2])) && corners.every((p) => through(b, eye, p))); }

module.exports = { blockersIn, chosen, settled, blockersIni, hides, inside, UNDER };
