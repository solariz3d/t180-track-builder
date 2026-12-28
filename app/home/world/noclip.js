// app/home/world/noclip.js: THE HUB'S FREE CAMERA (F7), a dev tool, with no DOM and no GPU. node --test app/test/world-noclip.test.js.
//
// F7 on Drive flies the camera through walls; F7 or Esc again hands the camera back to the hub. The flight's maths is the builder's own free camera
// (app/camera/cameras.js createRig, free mode: move, look), given here as `createRig` so this file needs no loader; world.js loads cameras.js the first
// time F7 is pressed and lays the pose this returns over the hub's each frame. The hub's own camera is never written by this file, so the frame after the
// flight ends is the hub's pose exactly (its world re-places the camera each frame, the idle cameras over it).
//
// Keys (by the physical key, e.code): W A S D move, Space or E up, Ctrl or Q down, Shift faster (SPEED.boost), the wheel the speed (SPEED.step a notch),
// the mouse looks. While flying EVERY key is the flight's (world.js swallows it), so no key changes the car or reaches the hub, Alt and Meta combinations aside.
// IT STAYS BY THE HUB, for the places far off are made only as they show from there (areas/byhub.js): within STAY.r of the line from the hub's middle to the round place at the drive's end, and under
// STAY.top. Over the last STAY.soft metres the way out grows heavy and it never gets there; along the edge and back in it flies as anywhere.
//
// A HELD KEY WHOSE KEY-UP NEVER COMES is let go: as the builder's preview does (preview.js, its safety net), while keys are held and no key was released
// since the last fresh press the OS keeps repeating one, so a quiet of heldNetMs with no keydown at all means the key-up was lost. letGo() (blur, hidden)
// drops every held key at once.
//
//   stayIn(from, to, stay)   where a step from one point to the other ends
//   createNoclip({ createRig, heldNetMs, stay }) -> {      stay: null, and it flies as far as it likes
//     on()                 whether it flies
//     enter(eye, target)   start flying from that pose (the camera on screen); the speed is kept from the last flight
//     exit()               stop; held keys let go
//     down(code, { repeat, shift, alt, meta })   a keydown while flying: 'exit' (F7, Esc), true (the flight's: swallow it), false (not taken: off, or Alt/Meta)
//     up(code, { shift })  a keyup
//     letGo()              every held key let go (the window lost focus or was hidden)
//     look(dx, dy)         a mouse move in pixels (dx + turns right, dy + looks down)
//     wheel(steps)         + faster; returns the speed (m/s)
//     frame(dt)            a frame (s): moves by the held keys and returns { eye, target } to draw, or null when not flying
//     speed()              m/s, before Shift
//   }
(function () {
'use strict';

const KEY = 'F7';
// forward, right, up for each movement key
const MOVE = Object.freeze({ KeyW: [1, 0, 0], KeyS: [-1, 0, 0], KeyD: [0, 1, 0], KeyA: [0, -1, 0], Space: [0, 0, 1], KeyE: [0, 0, 1], KeyQ: [0, 0, -1], ControlLeft: [0, 0, -1], ControlRight: [0, 0, -1] });
const SPEED = Object.freeze({ start: 20, min: 1, max: 1000, step: 1.25, boost: 5 });   // m/s; a wheel notch ×1.25; Shift ×5
const LOOK_RAD_PER_PX = 0.004;   // the preview's mouse look
const STAY = Object.freeze({ to: Object.freeze([-108.34, 404.33]), r: 170, top: 60, soft: 50 });   // m; the numbers of areas/byhub.js, which this file cannot import (app/test/world-byhub.test.js holds the two together)
const HELD_NET_MS = 1500;        // the preview's: Windows' slowest repeat waits 1 s, then 400 ms, so a key really held is never dropped

// s0, s1: metres still to go to an edge, before a step and after it. The last `soft` of them are gone through ever slower. (Outside, where a world before this one may have left him, there is no further out)
const ease = (s0, s1, soft) => { if (s1 >= s0 || s1 >= soft) return s1; if (s0 <= 0) return s0; return s0 > soft ? soft * Math.exp((s1 - soft) / soft) : s0 * Math.exp((s1 - s0) / soft); };
function stayIn(from, to, { to: [tx, tz], r, top, soft } = STAY) {
  const off = ([x, , z]) => { const k = Math.max(0, Math.min(1, (x * tx + z * tz) / (tx * tx + tz * tz))), dx = x - tx * k, dz = z - tz * k; return { dx, dz, d: Math.hypot(dx, dz) }; };
  const a = off(from), b = off(to), back = ease(r - a.d, r - b.d, soft) - (r - b.d), k = b.d > 0 ? back / b.d : 0;
  return [to[0] - b.dx * k, top - ease(top - from[1], top - to[1], soft), to[2] - b.dz * k];
}

function createNoclip({ createRig, heldNetMs = HELD_NET_MS, stay = STAY } = {}) {
  if (typeof createRig !== 'function') throw new TypeError('createNoclip: needs createRig (app/camera/cameras.js)');
  if (!(heldNetMs >= 0)) throw new RangeError(`createNoclip: heldNetMs must be 0 or more, got ${heldNetMs}`);
  let rig = null, flying = false, speed = SPEED.start, boost = false, quietMs = 0, expectRepeat = false;
  const held = new Set();
  const letGo = () => { held.clear(); boost = false; quietMs = 0; expectRepeat = false; };
  const finite3 = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  const nc = {
    on: () => flying,
    speed: () => speed,
    enter(eye, target) {
      if (!finite3(eye) || !finite3(target)) throw new TypeError('noclip.enter: needs an eye and a target, [x, y, z] each');
      rig = createRig({ start: 'free' }); rig.free.lookFrom(eye, target);
      letGo(); flying = true; return true;
    },
    exit() { flying = false; letGo(); return true; },
    down(code, { repeat = false, shift = false, alt = false, meta = false } = {}) {
      if (!flying || alt || meta) return false;
      if (code === KEY || code === 'Escape') { nc.exit(); return 'exit'; }
      quietMs = 0; if (!repeat) expectRepeat = true;   // any keydown re-confirms the held keys
      boost = !!shift;
      if (Object.prototype.hasOwnProperty.call(MOVE, code)) held.add(code);
      return true;
    },
    up(code, { shift = false } = {}) {
      expectRepeat = false;   // the OS stops repeating at a release: the keys still held may now be silent
      held.delete(code); boost = !!shift;
      return flying;
    },
    letGo,
    look(dx, dy) {
      if (!flying || !Number.isFinite(dx) || !Number.isFinite(dy)) return false;
      return rig.free.look(dx * LOOK_RAD_PER_PX, -dy * LOOK_RAD_PER_PX);
    },
    wheel(steps) {
      if (Number.isFinite(steps) && steps !== 0) speed = Math.max(SPEED.min, Math.min(SPEED.max, speed * Math.pow(SPEED.step, steps)));
      return speed;
    },
    frame(dt) {
      if (!flying) return null;
      const s = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;   // a long stall is not a long flight
      if (heldNetMs > 0 && expectRepeat && held.size) { quietMs += s * 1000; if (quietMs > heldNetMs) letGo(); }   // the lost key-up's net
      let f = 0, r = 0, u = 0;
      for (const code of held) { const m = MOVE[code]; f += m[0]; r += m[1]; u += m[2]; }
      const L = Math.hypot(f, r, u);
      if (L > 0 && s > 0) { const k = speed * (boost ? SPEED.boost : 1) * s / L; const was = rig.pose().eye; rig.free.move(f * k, r * k, u * k);
        if (stay) { const { eye, target } = rig.pose(), at = stayIn(was, eye, stay); if (at.some((v, i) => Math.abs(v - eye[i]) > 1e-9)) rig.free.lookFrom(at, target.map((v, i) => at[i] + v - eye[i])); } }   // a combination flies at one key's speed
      const p = rig.pose();
      return { eye: p.eye, target: p.target };
    },
  };
  return nc;
}

const api = { createNoclip, stayIn, STAY, KEY, MOVE, SPEED, LOOK_RAD_PER_PX, HELD_NET_MS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180Noclip = api;
})();
