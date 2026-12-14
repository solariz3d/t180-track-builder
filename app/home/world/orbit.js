// app/home/world/orbit.js: THE LEFT-DRAG ORBIT's state, with no DOM and no GPU. node --test app/test/world-orbit.test.js.
//
// The core (world.js) turns the hub camera round the chosen car by `angle` each frame, after the world has placed it. A drag moves the angle and
// it stays where the drag leaves it. A CAR CHANGE GOES HOME FIRST: when the orbit is off zero, choosing another car eases the angle back to 0
// over HOME_S, and only then is the car change let through, so the world's glide starts from its own camera and the pivot never jumps to the new
// car mid-orbit. Under reduced motion the angle snaps to 0 and the change goes at once. A second choice while going home replaces the first (a
// retarget, never a queue); a drag that starts while going home ends the homing at once (the angle to 0, the change let through; that first step is dropped) and the next
// step turns from 0.
//
//   createOrbit({ reduced, homeS }) -> {
//     angle()          the angle (rad) to turn the camera by this frame
//     drag(dRad)       a drag's step: the angle moves by dRad. Returns a car index to choose now (a homing it ended, its own step dropped), or null
//     choose(i)        a car change asked for. Returns i to let through now (the angle is 0, or reduced motion), or null (it waits for home)
//     step(dt)         a frame. Returns the waiting car index on the frame the angle reaches 0, else null
//     homing()         true while going home
//   }
(function () {
'use strict';

const HOME_S = 0.3;   // s to bring the orbit home before a car change
const ease = (w) => (w <= 0 ? 0 : w >= 1 ? 1 : w * w * (3 - 2 * w));

function createOrbit({ reduced = () => false, homeS = HOME_S } = {}) {
  if (typeof reduced !== 'function') throw new TypeError('createOrbit: reduced must be a function');
  if (!(homeS > 0)) throw new RangeError(`createOrbit: homeS must be a time above 0 s, got ${homeS}`);
  let angle = 0, from = 0, t = -1, waiting = null;
  const land = () => { angle = 0; t = -1; const i = waiting; waiting = null; return i; };
  return {
    angle: () => angle,
    homing: () => t >= 0,
    drag(dRad) {
      if (!Number.isFinite(dRad)) throw new RangeError(`orbit.drag: not an angle (${dRad})`);
      if (t >= 0) return land();   // a drag that starts while going home ends it: this step is dropped, so the change goes from exactly 0
      angle += dRad;
      return null;
    },
    choose(i) {
      if (angle === 0 && t < 0) return i;
      if (reduced()) { waiting = i; return land(); }
      waiting = i;
      if (t < 0) { from = angle; t = 0; }
      return null;
    },
    step(dt) {
      if (t < 0) return null;
      t += dt;
      const w = Math.min(1, t / homeS);
      angle = from * (1 - ease(w));
      return w >= 1 ? land() : null;
    },
  };
}

const api = { createOrbit, HOME_S };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180Orbit = api;
})();
