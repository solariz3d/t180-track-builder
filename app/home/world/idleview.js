// app/home/world/idleview.js: LOOKING THROUGH THE IDLE CAMERAS ONE BY ONE, from a button in Settings, to find what is wrong in one and take a picture of it. No DOM and no
// GPU here: world.js draws the pose, gives the keys and writes the line on the screen. node --test app/test/world-idleview.test.js
//
//   createIdleView({ shots, place, room, cars, stage, sun, night }) -> { on(), open(exposure), close(), frame(dt), key(code), line() }
//     shots    idleshots.js SHOTS; place: idleplace.js { poseOf, measuresOf }; room, cars, stage, sun, night: as idlecam.js takes them
//     open     from here the shots have the camera, and nothing but key() moves on; exposure: the hub's own. close() -> that exposure, to be put back
//     frame    -> null (nothing ready yet: the hub's camera stands), or { pos, dir, fov, exposure }, and near for a shot whose clear air (`air`) is known, as in idlecam.js
//     key      ArrowRight, ArrowLeft: the next shot and the one before, in the table's order. ArrowDown, ArrowUp: the next family, the one before. Space: stands still, and on
//              again. Escape: 'close'. true: it was taken. false: not ours (Print Screen above all)
//     line     which shot, how far into it, and what is being made ready: it stands in the picture, so a picture says by itself which shot it is
//
// A SHOT GOES ROUND AND ROUND until he moves on. A car shot is about the chosen car. No easing, no dip: every shot begins on its first frame. One out on the land is dark till all it is to
// show is there (stage.whole, as in idlecam.js), a second at most: a wall or a place would come in before his eyes. The place in the table is kept, so
// opening it again goes on where he was. Nothing is waited for that the idle run would not wait for: what comes in late there comes in late here.
const NEAR = 0.7;   // of a shot's clear air, how near the camera begins to draw (idlecam.js NEAR)
const SETTLE_S = 1, FEW = 5;   // s: the longest a shot stays dark (idlecam.js SETTLE_S); the frames it is dark at the least: a place's pieces show both their versions for the first four (kit/place.js)
const AGAIN_S = 1;   // s: how often what a waiting shot needs is asked for again
export function createIdleView({ shots, place, room, cars, stage, sun, night }) {
  let open = false, at = 0, cur = null, next = null, t = 0, still = false, base = 1, waited = 0, dark = null, frames = 0;
  const needs = (s) => (Array.isArray(s.needs) ? s.needs : []), can = (s) => needs(s).every((n) => stage.has(n)) && !(s.least > 1 + cars.others().length);
  const pickOf = (i) => ({ index: i, shot: shots[i], car: shots[i].family === 'car' ? cars.chosen() : null, needs: needs(shots[i]) });
  const stand = (p) => { const s = sun(), c = cars.at(p.car === null ? cars.chosen() : p.car, 0); p.ctx = { bay: c.bay, sun: Number.isFinite(s) ? s : -Math.PI / 2, car: c }; p.mid = place.poseOf(p.shot, 0.5, p.ctx, place.measuresOf(room())); return p; };   // mid: its pose half way, which the stage chooses near and far versions by
  const ready = (p) => stage.ready(p) && (stage.stands ? stage.stands(p.shot.name) : !p.shot.out || stage.landIn());
  const ask = (i) => { if (next) stage.drop(next); at = i; next = stand(pickOf(i)); waited = 0; stage.make(next); };
  const step = (d, good = () => true) => { for (let k = 1; k <= shots.length; k++) { const i = (((at + d * k) % shots.length) + shots.length) % shots.length; if (can(shots[i]) && good(i)) { ask(i); return; } } };
  const begins = (i) => i === 0 || shots[i - 1].family !== shots[i].family;
  return {
    on: () => open,
    open: (exposure) => { if (open || !room()) return; open = true; base = exposure; t = 0; still = false; if (can(shots[at])) ask(at); else step(1); },
    close: () => { if (!open) return base; open = false; stage.show(null); for (const p of [next, cur]) if (p) stage.drop(p); cur = next = null; return base; },
    frame: (dt) => {
      const info = open && room(); if (!info) return null;
      if (next && ready(next)) { const was = cur; cur = next; next = null; t = 0; stand(cur); stage.show(cur); if (was) stage.drop(was); dark = cur.shot.out && cur.shot.dip ? 0 : null; frames = 0; }
      else { if (dark !== null) { dark += dt; if ((++frames >= FEW && (!stage.whole || stage.whole())) || dark >= SETTLE_S) dark = null; } else if (cur && !still) t += dt;
        if (next && (waited += dt) >= AGAIN_S) { waited = 0; stage.make(next); } }   // a place that has come in since is asked for its close version too
      if (!cur) return null;
      if (t >= cur.shot.dur) { t = 0; stand(cur); stage.show(cur); }
      const s = cur.shot, near = s.out && s.dip && s.air ? { near: s.air * NEAR } : null; return { ...near, ...place.poseOf(s, t / s.dur, s.ride ? place.ridden(s, t / s.dur, cur.ctx, cars.at(cur.car, 0)) : cur.ctx, place.measuresOf(info)), exposure: dark !== null ? 0 : base * Math.pow(2, (night() ? s.evNight : s.ev) || 0) };
    },
    key: (code) => {
      if (!open) return false;
      if (code === 'Escape') return 'close';
      if (code === 'Space') still = !still; else if (code === 'ArrowRight') step(1); else if (code === 'ArrowLeft') step(-1); else if (code === 'ArrowDown') step(1, begins); else if (code === 'ArrowUp') step(-1, begins); else return false;
      return true;
    },
    line: () => (open ? [cur && `${cur.index + 1} of ${shots.length} · ${cur.shot.name} · ${t.toFixed(1)} s${still ? ' · held' : ''}`, next && `getting ready: ${next.index + 1} · ${next.shot.name}`].filter(Boolean).join('   ') : ''),
  };
}
