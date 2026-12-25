// app/home/world/hub/hidden.js: IS A CAR BEHIND THE BUILDING? The spiral stands in the middle of the ring, and from most places the cars across from the eye are behind its
// walls and its lane; from the roof and from outside all of them are under the slab. A car nobody can see need not be drawn.
//
//   hiddenBy(S) -> (eye, at, box, near) -> true only when no part of the car can be seen       S: sizes.js hubSizes(N)
//     eye   [x, y, z]      at { x, z }: the middle of the car      near: the camera's near side, m
//     box   { len, wid, y0, y1, turn }: what the car stays inside, its length along z before it is turned by `turn` about the upright (three's rotation.y)
//
// WORKED OUT, NOT ASKED OF THE CARD. The card can say whether a thing was hidden, but its answer comes a frame or more later, for the eye of that frame, and a car would then
// come in late on a cut. The spiral and the slab never move and are known in numbers, so the answer here is this frame's own.
//
// HOW. The box, seen from the eye, fits in a rectangle standing at its middle. Lines go from the eye to the middles of that rectangle's squares, and each has to be stopped,
// before it reaches the box, by a wall of the spiral, by its lane or by the slab. A stop counts only if it lies so far inside the solid that every other line of the same
// square is stopped by it too (`spare`), so nothing shows between two lines. The first line that gets through ends it: a car in sight costs a line or two.
// IN DOUBT THE CAR IS DRAWN: columns, trees, planters and the fins under the spiral are left out; so is a wall met at a slant, and an eye that is in the concrete itself.
// No three.js and no DOM: node --test app/test/hub-hidden.test.js holds it to the building's own triangles.
import { TAU, wrap } from './sizes.js';
import { SLAB, WALL_H } from './roads_shape.js';

const SQUARE = 0.5, SLANT = 0.2, SPARE = 0.04, MOST = 40;   // m, the rectangle's squares; the least a line's way may turn into a wall (a cosine); m kept clear of every edge besides; squares to a side at most
const STEEP = 0.1;                          // more than the lane climbs for each metre along either wall (about 0.08, and 0.1 at the inner)

export function hiddenBy(S) {
  const P = S.spiral, out = P.wallR, inn = P.r0 - P.wallT, start = 7.5 / P.rc, foot = 2.19;   // start: past the turn's first metres, where the walls still rise from kerbs; foot: a lane lower than this stands on solid concrete down to the floor (roads_shape.js FOOT, less a little)
  const from = S.openR + 0.6, to = S.edge - 1, over = S.deckY, under = S.ceil;
  let ex = 0, ey = 0, ez = 0, dx = 0, dy = 0, dz = 0, l2 = 0, l = 0, hu = 0, hv = 0;   // this line: the eye, the way to the rectangle's plane (t = 1 there), its level length; half a square
  // the lane's height over (x, z), or NaN by the seam where the turn begins and ends
  const lane = (x, z) => { const a = wrap(Math.atan2(z, x) - P.a0); return a < start || a > TAU - 0.1 ? NaN : P.y(a * P.rc); };
  const spare = (t, cos) => SPARE + t * (hv + hu * (STEEP + Math.abs(dy) / l) / cos);
  // the wall of radius R at t: true when it stops the line and its neighbours
  const wall = (t, R) => { const x = ex + dx * t, z = ez + dz * t, cos = Math.abs(x * dx + z * dz) / (R * l); if (cos < SLANT) return false;
    const y = lane(x, z), h = ey + dy * t, m = spare(t, cos); return h < y + WALL_H - m && (y + STEEP * t * hu / cos < foot ? h > m - 0.02 : h > y - SLAB + m); };
  // over the lane at one end of its width and under it at the other: the lane is between. 1 over, -1 under, 0 too near to say
  const side = (t, R) => { const x = ex + dx * t, z = ez + dz * t, cos = Math.max(SLANT, Math.abs(x * dx + z * dz) / (R * l)), y = lane(x, z), h = ey + dy * t, m = spare(t, cos); return h > y + m ? 1 : h < y - SLAB - m ? -1 : 0; };
  const apart = (t, u, near, far) => { if (t < near || u > far) return false; const a = Math.atan2(ez + dz * t, ex + dx * t), b = Math.atan2(ez + dz * u, ex + dx * u), turn = wrap(b - a), at = wrap(a - P.a0);   // the way between the two must not pass the seam
    const end = turn < Math.PI ? at + turn : at + turn - TAU; if (end < 0 || end > TAU) return false; const p = side(t, out), q = side(u, out); return p * q < 0; };
  // t0, t1: where the line goes into and out of the circle R; false if it misses it
  let t0 = 0, t1 = 0; const meets = (R) => { const b = ex * dx + ez * dz, q = b * b - l2 * (ex * ex + ez * ez - R * R); if (q <= 0) return false; const s = Math.sqrt(q); t0 = (-b - s) / l2; t1 = (-b + s) / l2; return true; };
  const stopped = (near, far) => {
    const on = (t) => t > near && t < far;
    // the slab: over it at one place and under it at another not far on, both well inside its ring
    if (dy !== 0) { const a = (over - ey) / dy, b = (under - ey) / dy; if (on(a) && on(b) && Math.abs(a - b) * l < 3) { const m = SPARE + (hu + hv * l / Math.abs(dy)) * Math.max(a, b), r = Math.hypot(ex + dx * a, ez + dz * a), q = Math.hypot(ex + dx * b, ez + dz * b); if (Math.min(r, q) > from + m + 0.1 && Math.max(r, q) < to - m) return true; } }
    if (!meets(out)) return false; const a = t0, d = t1; if ((on(a) && wall(a, out)) || (on(d) && wall(d, out))) return true;
    const past = Math.abs(ex * dz - ez * dx) / l; if (past > inn + SPARE + hu) return apart(a, d, near, far);   // it passes the well by, and so do its neighbours
    if (!meets(inn)) return false; const b = t0, c = t1; if ((on(b) && wall(b, inn)) || (on(c) && wall(c, inn))) return true;
    return apart(a, b, near, far) || apart(c, d, near, far); };
  // an eye in the concrete, or a hand's breadth from it, sees through its faces from behind
  const inside = () => { const r = Math.hypot(ex, ez); if (r > S.openR - 0.3 && ey > under - 0.3 && ey < over + 0.3) return true; if (r < inn - 0.3 || r > out + 0.3) return false;
    const y = lane(ex, ez); return !(ey > y + 0.3 || (y >= foot && ey < y - SLAB - 0.3)) || ((r < inn + 0.6 || r > out - 0.6) && ey < y + WALL_H + 0.3 && ey > y - SLAB - 0.3); };

  return (eye, at, box, near = 0) => {
    ex = eye[0]; ey = eye[1]; ez = eye[2]; const ax = at.x - ex, az = at.z - ez, D = Math.hypot(ax, az), sx = -az / D, sz = ax / D, sin = Math.sin(box.turn), cos = Math.cos(box.turn); if (D < box.len + box.wid + 1 || inside()) return false;
    // the rectangle: as wide as the box's corners seen from the eye, as tall as its near and far ends reach there. R: how far its corners come toward the eye
    let half = 0, R = 0; for (const e of [-1, 1]) { const x = e * box.wid / 2 * cos + box.len / 2 * sin, z = box.len / 2 * cos - e * box.wid / 2 * sin, deep = Math.abs(x * ax + z * az) / D; R = Math.max(R, deep); half = Math.max(half, Math.abs(x * sx + z * sz) * D / (D - deep)); }
    const k = [D / (D - R), D / (D + R)], ys = k.flatMap((q) => [ey + (box.y0 - ey) * q, ey + (box.y1 - ey) * q]), lo = Math.min(...ys), hi = Math.max(...ys);
    const n = Math.ceil(2 * half / SQUARE), m = Math.ceil((hi - lo) / SQUARE); if (n > MOST || m > MOST) return false;
    hu = half / n; hv = (hi - lo) / m / 2;
    for (let j = m - 1; j >= 0; j--) for (let i = 0; i < n; i++) { const u = -half + (2 * i + 1) * hu;   // the top row first: it is what shows over a wall
      dx = ax + sx * u; dz = az + sz * u; dy = lo + (2 * j + 1) * hv - ey; l2 = dx * dx + dz * dz; l = Math.sqrt(l2);
      if (!stopped(1.5 * near / l, (D - R) / D)) return false; }
    return true; };
}
