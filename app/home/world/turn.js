// app/home/world/turn.js: THE CHOSEN CAR's TURN (L361 A), the slow turn, the right-drag and the fling, with no DOM and no GPU.
// node --test app/test/world-turn.test.js
//
// THE DRAG IS SMOOTH TO THE PIXEL (his 14:52, 12-12: "the single pixel move of the right click turn is too jagged"): a drag moves a TARGET angle, and
// each frame the drawn angle follows it by exponential smoothing over TAU_DRAG (about 40 ms), so a one-pixel nudge is spread over a few frames
// instead of a 0.46° snap inside one, and mouse samples landing unevenly on frames no longer make uneven steps. Under reduced motion the drawn angle
// is the target (no easing). The fling on release is read from the DRAWN angle's last 100 ms, so it starts from where the car is drawn: no jump.
// A release after the mouse has held still for 60 ms or more goes back to the slow turn, as before L361.
//
//   const t = createTurn({ reduced, baseAt })   reduced() true under reduced motion; baseAt(now) optional: the slow turn's rate (rad/s) at that
//                                          time, for a world whose car wanders (the Reflection Point, his 18:17); BASE when absent
//   t.down(angle, now)        a right-drag starts at the drawn angle (now in ms)
//   t.move(px, now)           the mouse moved px CSS pixels (the target turns px * RAD_PER_PX)
//   t.up(angle, now)          the drag ends: the fling's speed from the drawn angle's history
//   t.step(angle, dt, now)    one frame (dt in s): -> the new drawn angle
//   t.chose(angle, now)       another car is chosen: the slow turn again, and a drag in progress carries on from that car's angle
//   t.state() -> { dragging, target, v }
//
// THE CARS ON THEIR TABLES. All of them turn at the slow turn's rate, each from its own angle, whatever the camera does, an idle shot too: nothing holds one and nothing sets one.
// The drag and the fling are the chosen car's alone. Under reduced motion all stand (the chosen one still follows the hand).
//   const tables = createTables({ slots, chosen, turner, reduced, all })   slots: [{ angle, turn: { rotation }, sg: { position, rotation }, size: { len, wid, hgt, fwd } }]; chosen() -> a slot; all: false for a world that
//                                turns its other cars itself
//   tables.step(dt, now, stop)   one frame: every car's angle, drawn; stop: they stand (he walks among them)
//   tables.at(i, ahead)          -> { bay, nose, len, wid, hgt }: a car's bay, the way its nose points `ahead` s from now, and its size: for a camera that stands by it
(function () {
'use strict';

// his 13:42 (view.html): the slow turn (rad/s), the fling's ease back to it (s), the drag's rate (rad per CSS pixel); L361: the drag's smoothing (s)
const TURN = Object.freeze({ BASE: 0.36, TAU: 0.9, RAD_PER_PX: 0.008, TAU_DRAG: 0.04 });
const FLING_MS = 100, STILL_MS = 60;   // the fling reads the last 100 ms of the drawn angle; a mouse held still 60 ms before release flings nothing

function createTurn({ reduced = () => false, baseAt = null } = {}) {
  if (typeof reduced !== 'function') throw new Error('WORLD_TURN: reduced must be a function');
  if (baseAt !== null && typeof baseAt !== 'function') throw new Error('WORLD_TURN: baseAt must be a function or null');
  let dragging = false, target = 0, v = reduced() ? 0 : TURN.BASE, hist = [], lastMoveAt = 0;
  const base = (now) => { if (reduced()) return 0; if (!baseAt) return TURN.BASE; const b = baseAt(now); if (!Number.isFinite(b)) throw new Error(`WORLD_TURN: baseAt gave ${b}`); return b; };
  const num = (x, what) => { if (!Number.isFinite(x)) throw new Error(`WORLD_TURN: ${what} must be a finite number, got ${x}`); return x; };
  const note = (now, angle) => { hist.push([now, angle]); while (hist.length > 2 && now - hist[0][0] > FLING_MS) hist.shift(); };
  return {
    down(angle, now) { dragging = true; target = num(angle, 'angle'); hist = [[num(now, 'now'), angle]]; lastMoveAt = now; },
    move(px, now) { if (!dragging) return; target += num(px, 'px') * TURN.RAD_PER_PX; lastMoveAt = num(now, 'now'); },
    up(angle, now) {
      if (!dragging) return; dragging = false; num(angle, 'angle'); num(now, 'now');
      note(now, angle);
      const h0 = hist[0], dt = (now - h0[0]) / 1000;
      v = dt > 0.005 && now - lastMoveAt < STILL_MS ? (angle - h0[1]) / dt : base(now);
    },
    step(angle, dt, now) {
      num(angle, 'angle'); num(dt, 'dt'); num(now, 'now');
      if (dragging) {
        const a = reduced() ? target : angle + (target - angle) * (1 - Math.exp(-dt / TURN.TAU_DRAG));
        note(now, a); return a;
      }
      const b = base(now); v = b + (v - b) * Math.exp(-dt / TURN.TAU);
      return angle + v * dt;
    },
    chose(angle, now) { v = base(now); if (dragging) { target = num(angle, 'angle'); hist = [[num(now, 'now'), angle]]; } },
    state: () => ({ dragging, target, v }),
  };
}

const NO_SIZE = { len: 4.6, wid: 1.9, hgt: 1.3, fwd: 1 };
function createTables({ slots, chosen, turner, reduced = () => false, all = true }) {
  let was = chosen();
  return {
    step(dt, now, stop = false) { const i = chosen(), sl = slots[i];
      if (i !== was) { was = i; turner.chose(sl.angle, now); }
      if (!stop) { sl.angle = turner.step(sl.angle, dt, now); if (all && !reduced()) slots.forEach((o, k) => { if (k !== i) { o.angle += TURN.BASE * dt; o.turn.rotation.y = o.angle; } }); }
      sl.turn.rotation.y = sl.angle; },
    // a turn about y by t takes a bearing a to a - t
    at(i, ahead = 0) { const sl = slots[i], p = sl.sg.position, z = sl.size || NO_SIZE, on = (all || i === chosen()) && !reduced() ? TURN.BASE * ahead : 0;
      return { bay: Math.atan2(p.z, p.x), nose: z.fwd * Math.PI / 2 - (sl.sg.rotation.y + sl.angle + on), len: z.len, wid: z.wid, hgt: z.hgt }; },
  };
}

const api = { createTurn, createTables, TURN, FLING_MS, STILL_MS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180WorldTurn = api;
})();
