// app/home/world/outside/turns.js: WHOSE TURN IT IS IN A FRAME, with no DOM.
//
// Out in the desert many chains of work go on side by side: the roads' sides, the Ring, several places. Each hands the frame back and waits for the next, and
// while each waited for a frame by itself they all came back in the same one: two to five pieces on top of the drawing, a frame of 12 to 20 ms made of nothing
// but short ones. Here they wait in one line. Once a frame is drawn they are let go one at a time, the next only when the one before has handed back, until
// `room` ms of the frame are used; who is left waits for the next frame, and goes first there. One is let go in every frame, however late it is, so the work never stands.
//
//   const turns = createTurns({ frame, after, now, room })
//     frame(f)   calls f(t) at the next frame, t its beginning (ms, now()'s clock)
//     after(f)   calls f once what runs now is over, the drawing and all that was let go with it
//     room()     ms of a frame that may be used, from its beginning, when the next is let go
//   await turns.next()     until it is my turn
export function createTurns({ frame, after, now, room }) {
  for (const [k, f] of Object.entries({ frame, after, now, room })) if (typeof f !== 'function') throw new Error(`WORLD_TURNS: needs ${k}()`);
  const line = []; let asked = false;
  const ask = () => { if (asked || !line.length) return; asked = true; frame((t) => after(() => go(t, true))); };
  const go = (t, first) => { if (line.length && (first || now() - t < room())) { line.shift()(); after(() => go(t, false)); return; } asked = false; ask(); };
  return { next: () => new Promise((yes) => { line.push(yes); ask(); }), waiting: () => line.length };
}
