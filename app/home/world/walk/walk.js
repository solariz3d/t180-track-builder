// app/home/world/walk/walk.js: KEYS, MOUSE AND EYE OF THE ONE WHO WALKS ROUND THE HUB. No page, no three.js. node --test app/test/world-walk.test.js.
//
// The same shape as the free camera (../noclip.js), so world.js holds either one the same way. The body is walker.js, the time clock.js; what there is to stand on
// comes with enter(). While he walks every key is his (world.js swallows it), Alt and Meta combinations aside: W A S D or the arrows walk, Shift jogs, Space jumps,
// Ctrl or C crouches (at a jog: slides), Esc leaves. The hub's own camera is never written here: world.js lays the pose over it, so the frame after is the hub's.
//
// A KEY PRESSED AND LET GO BETWEEN TWO STEPS OF THE BODY counts for the next one: a short tap on a fast screen can fall in a frame that runs none.
// A HELD KEY WHOSE KEY-UP NEVER COMES is let go after heldNetMs without a repeat, as in the free camera.
//
//   createWalk({ heldNetMs }) -> {
//     on(), exit(), down(code, { repeat, alt, meta }), up(code), letGo(), look(dx, dy), wheel()    as the free camera's; down gives 'exit' for Esc
//     enter({ solids, at: { x, y, z, face }, bound })   on his feet there, looking along face (atan2(z, x)); lost, he is put back there
//     frame(dt)   { eye, target, fov, ticks } to draw, or null when he does not walk
//     state()     the body's own (walker.js), or null
//   }
import { createWalker } from './walker.js';
import { createClock, MAX_FRAME } from './clock.js';

export const EYE = Object.freeze({ stand: 1.65, crouch: 0.85, fov: 67.7, settle: 0.04 });   // m over the feet; degrees tall (100 wide on 16:9); s: how quickly a step or a crouch is evened out
export const LOOK_RAD_PER_PX = 0.002, PITCH_MAX = 1.5, HELD_NET_MS = 1500;
const MOVE = Object.freeze({ KeyW: [1, 0], ArrowUp: [1, 0], KeyS: [-1, 0], ArrowDown: [-1, 0], KeyD: [0, 1], ArrowRight: [0, 1], KeyA: [0, -1], ArrowLeft: [0, -1] });   // forward, right
const JUMP = ['Space'], CROUCH = ['ControlLeft', 'ControlRight', 'KeyC'], JOG = ['ShiftLeft', 'ShiftRight'];

export function createWalk({ heldNetMs = HELD_NET_MS } = {}) {
  let body = null, clock = null, walking = false, yaw = 0, pitch = 0, quietMs = 0, expectRepeat = false, lastY = 0, lag = 0, high = EYE.stand;
  const held = new Set(), tapped = new Set(), any = (codes) => codes.some((c) => held.has(c) || tapped.has(c));
  const letGo = () => { held.clear(); tapped.clear(); quietMs = 0; expectRepeat = false; };
  const walk = {
    on: () => walking,
    state: () => (body ? body.state() : null),
    enter({ solids, at, bound = Infinity } = {}) {
      if (!Array.isArray(solids) || !at || ![at.x, at.y, at.z, at.face].every(Number.isFinite)) throw new TypeError('walk.enter: needs { solids, at: { x, y, z, face } }');
      body = createWalker(solids, { back: at, bound }); body.spawn(at); clock = createClock(body);
      yaw = at.face; pitch = 0; lastY = at.y; lag = 0; high = EYE.stand; letGo(); walking = true; return true;
    },
    exit() { walking = false; letGo(); return true; },
    down(code, { repeat = false, alt = false, meta = false } = {}) {
      if (!walking || alt || meta) return false;
      if (code === 'Escape') { walk.exit(); return 'exit'; }
      quietMs = 0; if (!repeat) { expectRepeat = true; tapped.add(code); }
      held.add(code); return true;
    },
    up(code) { expectRepeat = false; held.delete(code); return walking; },
    letGo,
    look(dx, dy) {
      if (!walking || !Number.isFinite(dx) || !Number.isFinite(dy)) return false;
      yaw += dx * LOOK_RAD_PER_PX; pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, pitch - dy * LOOK_RAD_PER_PX)); return true;
    },
    wheel: () => 0,
    frame(dt) {
      if (!walking) return null;
      const s = Number.isFinite(dt) && dt > 0 ? Math.min(dt, MAX_FRAME) : 0;
      if (heldNetMs > 0 && expectRepeat && held.size) { quietMs += s * 1000; if (quietMs > heldNetMs) letGo(); }
      let f = 0, r = 0; for (const code of new Set([...held, ...tapped])) { const m = MOVE[code]; if (m) { f += m[0]; r += m[1]; } }
      const L = Math.hypot(f, r) || 1, c = Math.cos(yaw), n = Math.sin(yaw);
      const p = clock.frame(s, { wx: (f * c - r * n) / L, wz: (f * n + r * c) / L, forward: f > 0, jump: any(JUMP), crouch: any(CROUCH), sprint: any(JOG) });
      if (p.ticks) tapped.clear();
      // on the ground a step up or down is evened out; in the air the eye goes with him
      const now = body.state(), ease = Math.exp(-s / EYE.settle), rise = p.y - lastY; if (now.mode !== 'air' && Math.abs(rise) < 0.5) lag -= rise;
      lag *= ease; lastY = p.y; const goal = now.crouched ? EYE.crouch : EYE.stand; high = goal + (high - goal) * ease;
      const eye = [p.x, p.y + lag + high, p.z], k = Math.cos(pitch);
      return { eye, target: [eye[0] + c * k, eye[1] + Math.sin(pitch), eye[2] + n * k], fov: EYE.fov, ticks: p.ticks };
    },
  };
  return walk;
}
