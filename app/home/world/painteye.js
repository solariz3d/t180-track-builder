// app/home/world/painteye.js: THE EYE ROUND THE PAINTED CAR, from the whole of it to a hand's breadth off its body. The sums alone: no page and no card, so a test runs it as it is.
//
//   createEye({ middle, bearing }) -> E      all in the car's own metres; middle: what is looked at from afar, bearing: where the eye stands round the car (rad; the car turns, the eye does not)
//     E.sight = { hit, room }          where the body is (src/paint/wrap.js looking), once it is known
//     E.nearer(up, ray)                a step nearer or back. ray: { eye, dir } through the pointer: what is under it stays under it. Back, the car's middle comes to the middle again
//     E.turn(dx, dy)                   the car turned under the eye and the eye tipped (rad, degrees), round what is in the middle of the picture
//     E.step(k)                        a frame: k of the way there       E.still()      E.now, E.goal: { at, dist, pitch, angle }
//     E.eyeOf(pose) -> [x, y, z]       where the eye is, seen from the car
//   top: how high the eye may stand (m, as middle). Tipped over the car it comes nearer instead of going up through what hangs there, and is as far off as before when it is tipped back
//   IT IS NEVER INSIDE THE CAR: where a turn or a step would bring it into the body or too near a part that stands out, it stays as far off as it needs to, and comes back when there is room.
export const NEAR = 0.1, CLEAR = 0.045;   // m from what is looked at, at the nearest; and from anything else
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], RAD = Math.PI / 180;

export function createEye({ middle, bearing, pitch, dist, angle, far, up, down, wheel, top = Infinity }) {
  const goal = { at: middle.slice(), dist, pitch, angle }, now = { ...goal, at: middle.slice() }; let wish = dist;
  const E = { now, goal, sight: null };
  /** From the car to the eye, in the car's own directions. */
  const way = ({ pitch: p, angle: a }) => { const c = Math.cos(p * RAD), b = bearing - a; return [Math.sin(b) * c, Math.sin(p * RAD), Math.cos(b) * c]; };
  E.eyeOf = (p) => add(p.at, way(p), p.dist);
  const inside = (p) => { if (!E.sight || p.dist > 6) return false; const d = way(p), eye = E.eyeOf(p); if (E.sight.room(eye, CLEAR) < CLEAR) return true;
    const out = E.sight.hit(add(p.at, d, 0.004), d); if (!out || out.far > p.dist) return false; const back = E.sight.hit(eye, d.map((v) => -v)); return !back || back.far > p.dist + 0.004; };   // something begins between here and the eye and does not end before it
  /** How far off the eye may be there, under what hangs over the car. */
  const most = (p) => { const s = Math.sin(p.pitch * RAD); return s > 1e-3 ? Math.max(NEAR, (top - p.at[1]) / s) : Infinity; };
  const free = () => { goal.dist = Math.min(wish, most(goal)); for (let k = 0; k < 60 && inside(goal); k++) goal.dist *= 1.07; };
  /** What is in the middle of the picture is what is turned about: the picture does not change by it. */
  function hold() { if (!E.sight) return; const d = way(goal), eye = E.eyeOf(goal), h = E.sight.hit(eye, d.map((v) => -v)); if (h && h.far > 0.02) { goal.at = h.at; goal.dist = wish = h.far; const e = E.eyeOf(now), n = way(now); let s = 0; for (let k = 0; k < 3; k++) s += (e[k] - h.at[k]) * n[k]; if (s > 0.02) { now.at = add(e, n, -s); now.dist = s; } } }
  E.nearer = (closer, ray) => {
    if (closer) { const h = ray && E.sight ? E.sight.hit(ray.eye, ray.dir) : null, p = h ? h.at : goal.at, eye = E.eyeOf(goal), away = Math.hypot(eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]), k = Math.max(1 / wheel, Math.min(1, NEAR / Math.max(away, 1e-6))); goal.at = add(p, add(goal.at, p, -1), k); goal.dist = wish = goal.dist * k; if (goal.dist < 5) hold(); free(); return; }
    const end = Math.min(far, most({ at: middle, pitch: goal.pitch })), to = Math.min(end, goal.dist * wheel), k = clamp((end - to) / Math.max(end - goal.dist, 1e-6), 0, 1); goal.at = add(middle, add(goal.at, middle, -1), k); wish = to < end ? to : Math.max(wish, end); free();
  };
  E.turn = (by, tip) => { goal.angle += by; goal.pitch = clamp(goal.pitch + tip, wish < 2 ? down - 14 : down, up); free(); };
  E.step = (k) => { now.pitch += (goal.pitch - now.pitch) * k; now.angle += (goal.angle - now.angle) * k; now.dist += (goal.dist - now.dist) * k; now.at = add(now.at, add(goal.at, now.at, -1), k); now.dist = Math.min(now.dist, most(now)); };
  E.still = () => Math.abs(goal.angle - now.angle) < 1e-4 && Math.abs(goal.dist - now.dist) < 1e-3 * Math.min(1, goal.dist) && Math.abs(goal.pitch - now.pitch) < 1e-2 && Math.hypot(goal.at[0] - now.at[0], goal.at[1] - now.at[1], goal.at[2] - now.at[2]) < 1e-3 * Math.min(1, goal.dist);
  return E;
}
