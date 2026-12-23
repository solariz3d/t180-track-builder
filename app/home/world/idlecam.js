// app/home/world/idlecam.js: THE IDLE DIRECTOR (L365 B), the Showroom's idle cameras run over the hub's camera, with no DOM and no GPU.
// node --test app/test/world-idlecam.test.js. The shot table and the idle time are idleshots.js, the one file to edit.
//
// The core (world.js) hears every input on window, in the capture phase and passive, so it swallows nothing (O's L365 read, §3), and calls
// input(); its go() calls it too, so a car chosen anywhere ends the loop. Each frame, after the world has placed its own camera, the core hands
// frame() that pose; frame() returns null while the hub's camera stands, or the pose to draw in its place:
//   wait   the idle clock runs (only while the world is drawn: the core's tick); at IDLE_S it starts, unless the world has no room measures
//          (W.solar: the Showroom alone has the shots) or reduced motion is asked for
//   run    an ease from the hub's camera into the first shot over ENTRY_S, then the shots in turn, hard cuts, a dip through dark where a shot asks
//   back   any input: from the pose drawn to the hub's camera over RETURN_S, the exposure with it (a cut when more than CUT_FAR away), then wait
// A pose is { pos: [x, y, z], dir: [x, y, z] (unit), fov (vertical, deg) }, plus the exposure (the renderer's toneMappingExposure).
//
//   const idle = createIdle({ room, bay, sun, night, reduced, table })
//     room()     the room's measures (W.solar.info()) or null       bay()  the chosen car's bay angle (rad)    sun()  the sun's azimuth (rad) or null
//     night()    true at night (the shots' evNight)                   reduced() true under reduced motion       table  idleshots.js's api (default)
//   idle.input()                     an input: the clock starts again, or the loop glides back
//   idle.frame(dt, hub, exposure)    -> null, or { pos, dir, fov, exposure }
//   idle.start()                     the harness's: the loop starts on the next frame, whatever the clock says
//   idle.state()                     { state, shot, t, clock }
// Where a shot's camera stands (the measures, the points, poseOf, checkShots) is idleplace.js.
(function () {
'use strict';

const { checkShots, poseOf, measuresOf } = typeof module !== 'undefined' && module.exports ? require('./idleplace.js') : window.T180IdlePlace;
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const lerp = (a, b, w) => a + (b - a) * w;
const blend = (p, q, w) => ({ pos: p.pos.map((x, i) => lerp(x, q.pos[i], w)), dir: unit(p.dir.map((x, i) => lerp(x, q.dir[i], w))), fov: lerp(p.fov, q.fov, w) });
const ease = (w) => (w <= 0 ? 0 : w >= 1 ? 1 : w * w * (3 - 2 * w));

function createIdle({ room, bay, sun, night = () => false, reduced = () => false, table } = {}) {
  const T = table || (typeof module !== 'undefined' && module.exports ? require('./idleshots.js') : window.T180IdleShots);
  const shots = T.SHOTS, problems = checkShots(shots);
  if (problems.length) console.error(`the idle cameras are off: idleshots.js has ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
  const on = !problems.length && T.IDLE_S > 0;
  let state = 'wait', clock = 0, k = 0, t = 0, tRun = 0, from = null, last = null, base = 1, m = null, cut = false, forced = false;
  const ctxNow = () => { const s = sun(); return { bay: bay(), sun: Number.isFinite(s) ? s : -Math.PI / 2 }; };
  const evOf = (s) => ((night() ? s.evNight : s.ev) || 0);
  const dipOf = (i, tt) => {   // the dip's factor at time tt into shot i: down over the last DIP_S/2 before a dip cut, up over its first DIP_S/2
    const half = T.DIP_S / 2, nx = shots[(i + 1) % shots.length]; let f = 1;
    if (shots[i].dip && tt < half && tRun > T.ENTRY_S) f = Math.min(f, ease(tt / half));
    if (nx.dip && shots[i].dur - tt < half) f = Math.min(f, ease((shots[i].dur - tt) / half));
    return f;
  };
  const input = () => {
    if (state === 'wait') { clock = 0; forced = false; return; }
    if (state === 'run') { state = 'back'; t = 0; cut = false; }
  };
  const frame = (dt, hub, exposure) => {
    if (state === 'wait') {
      clock += dt;
      if (!on || !(forced || clock >= T.IDLE_S) || reduced()) return null;
      const info = room(); if (!info) return null;
      m = measuresOf(info); base = exposure; from = hub; k = 0; t = 0; tRun = 0; state = 'run'; forced = false; dt = 0;
    }
    if (state === 'run') {
      t += dt; tRun += dt;
      while (t >= shots[k].dur) { t -= shots[k].dur; k = (k + 1) % shots.length; }
      const s = shots[k]; let pose = poseOf(s, t / s.dur, ctxNow(), m), ex = base * Math.pow(2, evOf(s)) * dipOf(k, t);
      if (tRun < T.ENTRY_S) { const w = ease(tRun / T.ENTRY_S); pose = blend(from, pose, w); ex = lerp(base, ex, w); }
      last = { ...pose, exposure: ex }; return last;
    }
    // back
    if (t === 0) cut = Math.hypot(...last.pos.map((x, i) => x - hub.pos[i])) > T.CUT_FAR;
    t += dt; const w = cut ? 1 : ease(t / T.RETURN_S), pose = blend(last, hub, w);
    if (w >= 1) { state = 'wait'; clock = 0; return { ...hub, exposure: base }; }
    return { ...pose, exposure: lerp(last.exposure, base, w) };
  };
  return { input, frame, start: () => { if (state === 'wait') forced = true; }, state: () => ({ state, shot: k, t: +t.toFixed(3), clock: +clock.toFixed(3) }), on };
}

const api = { createIdle };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180IdleCam = api;
})();
