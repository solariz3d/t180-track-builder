// app/home/world/room.js: WHAT A FRAME HAS LEFT FOR EVERYTHING BUT THE DRAWING, one answer for all who ask, with no DOM. node --test app/test/world-room.test.js
//
// While the hub is shown the places come in, shaders are written, pictures go to the card, and the standing world is painted into its held picture. Each of them kept to a small slice of its own, and three
// small slices on one frame made a late one: at 360 pictures a second the drawing leaves half a millisecond or nothing. So there is one allowance, and it is the frame's: once the picture is drawn, the time
// until the screen's next step belongs to whoever comes first, and when it is used up all of them wait.
//   A FRAME THAT HAS NOTHING LEFT is let go by with nothing in it, MISSES of them on end. Then one is given up on purpose: it is a step late whatever is put on it, so the work gets the whole of that step.
//   MISSES is a trade: with more of them the frames are more even and the places come later. The same work costs about as many late frames either way (a tenth fewer than before).
//   WHO WAS TURNED AWAY GOES FIRST in the next frame with room, or whoever wakes first in a frame would have all of it every time: the places ask right after the drawing, the shaders a task later
//   A world that draws nothing (a mode covers it, the window is hidden) has no frames to spoil: live() is no after STALE ms, and has() is yes
//
//   const room = createRoom({ now, step, misses })     step() the screen's own step, ms (outside/turns.js createStep)
//     begin()     a frame begins      drawn()   its picture is drawn, and what is left is worked out, once
//     has(who)    may a piece of work begin now? Not while the picture is being drawn. who: a name of the asker's own, for the turns
//     left(who)   ms of it that are left for this one
//     spare(ms)   for work that has to go into the drawing itself: is a frame like the last ones likely to have so much left? no, MISSES times on end at the most
//     live()      are frames being drawn?      info()   { frames, by: let go by, late: given up, took: { who: frames it had } }
import { EDGE, MOST, roomLeft } from './outside/turns.js';
export const MISSES = 3, STALE = 100, LIKE = 8;   // frames; ms; frames whose middle one says what a drawing takes
/** the room of a frame that is given up: to the end of the step after the one its drawing ends in */
export const lateRoom = (used, step) => Math.min((Math.max(1, Math.ceil(used / step)) + 1) * step - EDGE, used + MOST);
export function createRoom({ now, step, misses = MISSES }) {
  for (const [k, f] of Object.entries({ now, step })) if (typeof f !== 'function') throw new Error(`WORLD_ROOM: needs ${k}()`);
  let from = -Infinity, end = 0, missed = 0, refused = 0, usual = 0, holder = null, due = null, roomy = false; const took = [], line = [], n = { frames: 0, by: 0, late: 0 }, had = {};
  const live = () => now() - from < STALE, over = () => Math.max(0, end - (now() - from));
  const has = (who = '') => { if (!live()) return true; const open = over() > 0; if (open && who === holder) return true;
    if (!open || (line.length && line[0] !== who)) { if (!line.includes(who)) line.push(who); return false; }
    if (line[0] === who) line.shift(); holder = who; had[who] = (had[who] || 0) + 1; return true; };
  return { live, has, left: (who) => (has(who) ? over() : 0), info: () => ({ ...n, took: { ...had } }),
    begin() { from = now(); end = 0; holder = null; },
    drawn() { if (roomy && line.length && line[0] === due) line.shift();   // it was its turn, and it did not come
      const used = now() - from, s = step(), r = roomLeft(used, s); took[n.frames++ % LIKE] = used; usual = [...took].sort((a, b) => a - b)[took.length >> 1];
      if (r > 0) { end = r; missed = 0; } else if (missed < misses) { missed++; n.by++; } else { end = lateRoom(used, s); missed = 0; n.late++; } roomy = end > 0; due = line[0]; },
    spare(ms) { if (!live() || roomLeft(usual, step()) - usual >= ms || refused >= misses) { refused = 0; return true; } refused++; return false; } };
}
