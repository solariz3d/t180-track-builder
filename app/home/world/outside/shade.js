// app/home/world/outside/shade.js: WHEN THE ROCK'S SHADOW IS WORKED OUT AGAIN, AND HOW MUCH OF IT IN ONE FRAME. land.js has the sum itself (shadowField),
// landdraw.js the picture it is read from. No three here, so it runs in a test as it does in the hub.
//
//   makeShadeWork({ grid, write, send, show, casters, clock })
//     write    (j0, j1, S) puts rows j0..j1 of the new heights S into the picture's own numbers; it has grid.N rows
//     send     (j0, j1) those rows go to the card, where they are not seen yet          show   () the whole new picture is seen, in one go
//     .set(dir, { now, dark })  the sun is here. True: it was worked out at once, whole (the first time, after a jump, or now). dark: this new light is
//                               next to nothing, so even a jump (to a moon that has just come up) may take its time. Not for dawn: the sun would light
//                               slopes by the moon's shadows until it was done
//     .step()                   a frame's share of the work, if there is any
//     .cast(list)               more tall things; those that come close together are worked out in one go
import { shadowField } from './land.js';

const TIP = 300, SEEN = 10;       // m: worked out again once the tip of a rock TIP high throws its shadow SEEN from where it is drawn, one point of the grid
const REACH = 6000;               // m: a shadow is not followed farther than this; a sun on the horizon would throw it without end
const JUMP = Math.cos(2 * Math.PI / 180);
const MS = 0.7, LINES = 16;       // ms of a frame the sum may take, looked at every LINES lines
export const ROWS = 32;                  // rows of the picture made ready and sent in one frame
const QUIET = 5000;               // ms after the last cast before its work starts

const tipOf = (d) => { const h = Math.hypot(d[0], d[2]) || 1, l = Math.min(REACH, TIP * h / d[1]); return [d[0] / h * l, d[2] / h * l]; };
// how far the shadow's tip lies between two suns, metres
export const tipMoved = (a, b) => { const p = tipOf(a), q = tipOf(b); return Math.hypot(p[0] - q[0], p[1] - q[1]); };

export function makeShadeWork({ grid, write, send, show, casters = [], clock = () => performance.now() }) {
  const { N } = grid, S = new Float32Array(N * N);
  let all = [...casters], done = null, want = null, job = null, castAt = null;
  const whole = () => { job = null; castAt = null; for (const _ of shadowField(grid, want, S, Infinity, all)); write(0, N, S); done = want; };
  const set = (d, { now = false, dark = false } = {}) => {
    want = [d.x, Math.max(d.y, 0.004), d.z];
    const jump = !done || (!dark && done[0] * want[0] + done[1] * want[1] + done[2] * want[2] < JUMP);
    if (jump || now) { whole(); return true; } return false; };
  const start = () => { castAt = null; job = { dir: want, it: shadowField(grid, want, S, LINES, all), row: -1 }; };
  // a job that runs is let end, and only then is the sun looked at again: a new one at every move would never finish on a slow machine
  const step = () => {
    if (!job) { if (done && (tipMoved(done, want) > SEEN || (castAt !== null && clock() - castAt > QUIET))) start(); else return; }
    if (job.row < 0) { const t0 = clock(); do { if (job.it.next().done) { job.row = 0; return; } } while (clock() - t0 < MS); return; }
    if (job.row < N) { const a = job.row, b = Math.min(N, a + ROWS); write(a, b, S); send(a, b); job.row = b; return; }
    show(); done = job.dir; job = null; };
  const cast = (list) => { all = all.concat(list); castAt = clock(); };
  return { set, step, cast, busy: () => !!job };
}
