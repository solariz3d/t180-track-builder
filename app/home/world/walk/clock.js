// app/home/world/walk/clock.js: WHOLE TICKS OUT OF FRAME TIMES, so the walker's path is the same whatever the page draws at. Pure.
// node --test app/test/hub-walk.test.js.
//
//   createClock(walker) -> { frame(dt, input) -> { x, y, z, height, ticks } }
// Each frame adds its time (at most MAX_FRAME: a long stall is not a long walk) to a store and runs the whole ticks in it, all with that frame's input.
// The place returned is drawn between the last two ticks by what is left over. A body put somewhere else (further than a tick can carry it) is drawn there at once.
import { HZ } from './walker.js';

export const MAX_FRAME = 0.1;
const FAR = 1;   // metres between two ticks: he was put there, he did not walk

export function createClock(walker) {
  let left = 0, a = walker.state(), b = a;   // left: ticks not yet run; a, b: the last two ticks
  const see = (s) => { a = Math.hypot(s.x - b.x, s.y - b.y, s.z - b.z) > FAR ? s : b; b = s; };
  return {
    frame(dt, input) {
      const now = walker.state();
      if (Math.hypot(now.x - b.x, now.y - b.y, now.z - b.z) > FAR) a = b = now;
      left += (Number.isFinite(dt) && dt > 0 ? Math.min(dt, MAX_FRAME) : 0) * HZ;
      const ticks = Math.floor(left + 1e-9);
      for (let i = 0; i < ticks; i++) { walker.tick(input); see(walker.state()); }
      left = Math.max(0, left - ticks);
      const k = left, mix = (p, q) => p + (q - p) * k;
      return { x: mix(a.x, b.x), y: mix(a.y, b.y), z: mix(a.z, b.z), height: b.height, ticks };
    },
  };
}
