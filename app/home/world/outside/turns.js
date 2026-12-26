// app/home/world/outside/turns.js: WHOSE TURN IT IS IN A FRAME, with no DOM.
//
// Out in the desert many chains of work go on side by side: the roads' sides, the Ring, several places. Each hands the frame back and waits for the next, and
// while each waited for a frame by itself they all came back in the same one: two to five pieces on top of the drawing, a frame of 12 to 20 ms made of nothing
// but short ones. Here they wait in one line. Once a frame is drawn they are let go one at a time, the next only when the one before has handed back, until
// `room` ms of the frame are used; who is left waits for the next frame, and goes first there. One is let go in every frame, however late it is, so the work never stands;
// and where the drawing alone uses up the room, more of them until `least` ms of work are done: many pieces take next to nothing, and one of those a frame was thousands of frames of waiting.
//
//   const turns = createTurns({ frame, after, now, room, least })
//     frame(f)   calls f(t) at the next frame, t its beginning (ms, now()'s clock)
//     after(f)   calls f once what runs now is over, the drawing and all that was let go with it
//     room()     ms of a frame that may be used, from its beginning, when the next is let go
//     least()    ms of work a frame does at the least, from the first piece let go in it, if there is as much; none: one piece
//   await turns.next()     until it is my turn
export function createTurns({ frame, after, now, room, least = () => 0 }) {
  for (const [k, f] of Object.entries({ frame, after, now, room, least })) if (typeof f !== 'function') throw new Error(`WORLD_TURNS: needs ${k}()`);
  const line = []; let asked = false;
  const ask = () => { if (asked || !line.length) return; asked = true; frame((t) => after(() => go(t, null))); };
  const go = (t, from) => { const n = now(); if (line.length && (from === null || n - t < room() || n - from < least())) { line.shift()(); after(() => go(t, from === null ? n : from)); return; } asked = false; ask(); };
  return { next: () => new Promise((yes) => { line.push(yes); ask(); }), waiting: () => line.length };
}
