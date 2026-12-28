// app/home/world/outside/turns.js: WHOSE TURN IT IS IN A FRAME, with no DOM.
//
// Out in the desert many chains of work go on side by side: the roads' sides, the Ring, several places. Each hands the frame back and waits for the next, and
// while each waited for a frame by itself they all came back in the same one: two to five pieces on top of the drawing, a frame of 12 to 20 ms made of nothing
// but short ones. Here they wait in one line. Once a frame is drawn they are let go one at a time, the next only when the one before has handed back, until
// `room` ms of the frame are used; who is left waits for the next frame, and goes first there. One is let go in every frame, however late it is, so the work never stands;
// and where the drawing alone uses up the room, more of them until `least` ms of work are done: many pieces take next to nothing, and one of those a frame was thousands of frames of waiting.
// WHERE SOMETHING TURNS BEFORE THE EYE a frame that has no room left is let go by with nothing in it, `misses` times on end and no more: most frames then keep the screen's own rate, and the work still goes on.
//
//   const turns = createTurns({ frame, after, now, room, least, misses })
//     frame(f)   calls f(t) at the next frame, t its beginning (ms, now()'s clock)
//     after(f)   calls f once what runs now is over, the drawing and all that was let go with it
//     room()     ms of a frame that may be used, from its beginning, when the next is let go
//     least()    ms of work a frame does at the least, from the first piece let go in it, if there is as much; none: one piece
//     misses()   how many frames on end may be let go by when the drawing alone has used up the room; none: 0, one piece goes in every frame
//   await turns.next()     until it is my turn
export function createTurns({ frame, after, now, room, least = () => 0, misses = () => 0 }) {
  for (const [k, f] of Object.entries({ frame, after, now, room, least, misses })) if (typeof f !== 'function') throw new Error(`WORLD_TURNS: needs ${k}()`);
  const line = []; let asked = false, missed = 0, limit = 0;   // limit: this frame's own room, asked once as its work begins
  const ask = () => { if (asked || !line.length) return; asked = true; frame((t) => after(() => go(t, null))); };
  const go = (t, from) => { const n = now(); if (from === null) limit = room(n - t); if (from === null && line.length && n - t >= limit && missed < misses()) { missed++; asked = false; ask(); return; } if (from === null) missed = 0; if (line.length && (from === null || n - t < limit || n - from < least())) { line.shift()(); after(() => go(t, from === null ? n : from)); return; } asked = false; ask(); };
  return { next: () => new Promise((yes) => { line.push(yes); ask(); }), waiting: () => line.length };
}

// WHAT A FRAME HAS LEFT, ms from its beginning, when `used` of it are gone: up to the screen's next step, for a frame is shown at a step and not before; a frame whose drawing takes two steps has the rest of the second for
// nothing. Never more than MOST after the drawing. Too little left for a piece (SHORT): none at all
export const EDGE = 0.6, SHORT = 1, MOST = 4;
export const roomLeft = (used, step) => { const end = Math.max(1, Math.ceil(used / step)) * step - EDGE; return end - used < SHORT ? 0 : Math.min(end, used + MOST); };

// THE SCREEN'S OWN STEP, ms, from the browser's times of its frames: a late frame is stamped a whole number of steps after the one before it, so of the last LAST gaps nearly the shortest is it
//   const step = createStep()     step.saw(t) each frame's own time     step.ms()   60 a second until enough have been seen
const LAST = 64, ENOUGH = 12, FEWEST = 3;
export function createStep() { const gaps = []; let was = null, ms = 1000 / 60, n = 0; return { ms: () => ms, saw(t) { const gap = was === null ? 0 : t - was; was = t; if (!(gap > 1 && gap < 100)) return; gaps[n++ % LAST] = gap; if (n >= ENOUGH && n % 8 === 0) ms = [...gaps].sort((a, b) => a - b)[FEWEST]; } }; }
