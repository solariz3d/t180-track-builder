// worldhide.js: BOXES INSIDE THE ROCK, behind which the game draws nothing. The Shaders Patch asks for each mesh whether a box hides it; a box that stands wholly inside a butte or a canyon wall takes
// away only what the rock hides anyway. Boxes and not a mesh: boxes work with the patch as it is installed, a mesh only for a player who has switched a setting on.
//
//   blockersIn({ at, reach, solid, most })  -> [{ corners: [[x, z] four, in turn], top }]     at(x, z): how high the land lies; reach: half the land's width, m; solid(x, z): false where there is a room, a tunnel or a road
//                                     under the land's face; most: how many boxes at most. A box is all that lies under its top: the patch lets it down from there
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

function blockersIn({ at, reach, solid = () => true, most = 120 }) {
  if (!(reach > 0) || !(most > 0)) throw new Error('worldhide: a land has a width, and a number of boxes is over nothing');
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
        found.push({ corners: [place(a0, b0), place(a1, b0), place(a1, b1), place(a0, b1)], top, worth: (a1 - a0 + b1 - b0) * over }); } } }
  // the best first; one that mostly stands where a better one of its height stands already adds nothing
  found.sort((a, b) => b.worth - a.worth); const out = [];
  for (const f of found) { if (out.length === most) break; let there = 0, all = 0; for (let v = 0.1; v < 1; v += 0.2) for (let u = 0.1; u < 1; u += 0.2) { const [p, q, , r] = f.corners, x = p[0] + (q[0] - p[0]) * u + (r[0] - p[0]) * v, z = p[1] + (q[1] - p[1]) * u + (r[1] - p[1]) * v; all++; if (out.some((o) => o.top >= f.top - STEP && inside(o.corners, x, z))) there++; } if (there <= all * 0.4) out.push(f); }
  return out.map(({ corners, top }) => ({ corners, top }));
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

module.exports = { blockersIn, blockersIni, hides, inside, UNDER };
