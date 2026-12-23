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
//   checkShots(shots) -> problems (strings); pointAt, poseOf, vfov: for the tests
(function () {
'use strict';

const D2R = Math.PI / 180;
const REFS = new Set(['car', 'bay', 'sun', 'room', 'ramp', 'gate', 'col', 'across', 'gap']), KINDS = new Set(['wide', 'mid', 'close']), NAMES = ['rampOut', 'ramp', 'half', 'edge', 'rr'];
const DIST = /^(rampOut|ramp|half|edge|rr)\s*(?:([+-])\s*(\d+(?:\.\d+)?))?$/, DECK = /^deck\s*(?:([+-])\s*(\d+(?:\.\d+)?))?$/;

// the room's measures, from W.solar.info(): rr; edge, the open side; ramp { rc, rout, a0, rise } (rc its lane's middle, a0 the bearing it starts at, rise metres in its one
// turn; its eased ends put the deck within about 0.2 m of an even climb); gate, the gateway's bearing; gapStep, from one opening between the ring's
// pillars to the next (the gateway's middle is one); trees, the bearings of the trees on the planted edge; cols, the bearings of the lines of columns
function measuresOf(info) {
  const r = info.ramp, m = { rr: +info.rr, half: +info.edge, rampOut: +r.rout, ramp: +r.rc, a0: +r.a0, rise: +r.rise, gate: +info.gate, gapStep: +info.gapStep, trees: [...info.trees], cols: [...info.cols] };
  for (const [k, v] of Object.entries(m)) if (Array.isArray(v) ? !v.every(Number.isFinite) || (k === 'cols' && !v.length) : !Number.isFinite(v)) throw new Error(`the idle cameras: the room does not give its ${k}`);
  return m;
}
// a distance at bearing a: metres, or a measure plus or minus metres; the room is round, so edge and half are the same open side on every bearing
const distOf = (v, m) => { if (typeof v === 'number') return v; const x = DIST.exec(String(v).trim()); if (!x) throw new Error(`"${v}" is not a distance`);
  const base = m[x[1] === 'edge' ? 'half' : x[1]];
  return base + (x[2] ? (x[2] === '-' ? -1 : 1) * +x[3] : 0); };
const deckAt = (a, m) => ((((a - m.a0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * m.rise;
// a height: metres, or 'deck+n' (n m above the ramp's deck at angle a); -> { deck: bool, h }
const heightOf = (v) => { if (typeof v === 'number') return { deck: false, h: v }; const x = DECK.exec(String(v).trim()); if (!x) throw new Error(`"${v}" is not a height`);
  return { deck: true, h: x[1] ? (x[1] === '-' ? -1 : 1) * +x[2] : 0 }; };
const on = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
// the middle of the opening between two pillars nearest bearing a that has no tree standing in it
const TREE_R = 1.7, apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const gapAt = (a, m) => { const k0 = Math.round((a - m.gate) / m.gapStep), open = (g) => m.trees.every((t) => apart(t, g) * m.half > TREE_R);
  for (let j = 0; j < 12; j++) for (const k of [k0 + j, k0 - j]) { const g = m.gate + k * m.gapStep; if (open(g)) return g; }
  return m.gate + k0 * m.gapStep; };
const refOf = (ref, ctx, m) => (ref === 'bay' ? ctx.bay : ref === 'sun' ? ctx.sun : ref === 'ramp' ? m.a0 : ref === 'gate' ? m.gate
  : ref === 'col' ? m.cols.reduce((b, c) => (on(c - ctx.bay) < on(b - ctx.bay) ? c : b))
  : ref === 'across' ? m.cols.reduce((b, c) => (apart(c, ctx.bay + Math.PI) < apart(b, ctx.bay + Math.PI) ? c : b)) : 0);   // col: the first line of columns past the chosen bay; across: the one nearest its far side

// a point of the table, resolved in the room's polar terms: { a (rad), r, h: { deck, h } }
const polar = (p, ctx, m) => { const a = p[0] === 'gap' ? gapAt(p[1] * D2R, m) : refOf(p[0], ctx, m) + p[1] * D2R; return { a, r: distOf(p[2], m), h: heightOf(p[3]) }; };
// the two ends of a move, at u in [0, 1], evenly round the centre (an orbit stays an orbit, a push along a line stays on it)
function pointAt(pair, u, ctx, m) {
  // round the chosen car itself: its bearing 0 runs straight out of the ring, and an orbit is an orbit of the car
  if (pair[0][0] === 'car') { const [a, b] = pair.map((p) => ({ a: ctx.bay + p[1] * D2R, r: distOf(p[2], m), h: heightOf(p[3]).h })), t = lerp(a.a, b.a, u), r = lerp(a.r, b.r, u);
    return [m.rr * Math.cos(ctx.bay) + r * Math.cos(t), lerp(a.h, b.h, u), m.rr * Math.sin(ctx.bay) + r * Math.sin(t)]; }
  const p = polar(pair[0], ctx, m), q = polar(pair[1], ctx, m), a = p.a + (q.a - p.a) * u, r = p.r + (q.r - p.r) * u;
  const h = p.h.h + (q.h.h - p.h.h) * u + (p.h.deck || q.h.deck ? deckAt(a, m) : 0);
  return [r * Math.cos(a), h, r * Math.sin(a)];
}
const vfov = (lens) => 2 * Math.atan(10.125 / lens) / D2R;   // a 36 x 20.25 mm frame (the research's table)
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
function poseOf(shot, u, ctx, m) {
  const pos = pointAt(shot.cam, u, ctx, m), at = pointAt(shot.look, u, ctx, m);
  return { pos, dir: unit([at[0] - pos[0], at[1] - pos[1], at[2] - pos[2]]), fov: vfov(shot.lens) };
}
const lerp = (a, b, w) => a + (b - a) * w;
const blend = (p, q, w) => ({ pos: p.pos.map((x, i) => lerp(x, q.pos[i], w)), dir: unit(p.dir.map((x, i) => lerp(x, q.dir[i], w))), fov: lerp(p.fov, q.fov, w) });
const ease = (w) => (w <= 0 ? 0 : w >= 1 ? 1 : w * w * (3 - 2 * w));

// what is wrong with a table, one line each (an empty list: it runs)
function checkShots(shots) {
  const bad = [], dummy = { rr: 30, half: 48, rampOut: 19.65, ramp: 16.2, a0: 0, rise: 7.85, gate: 0, gapStep: 0.1, trees: [], cols: [0] };
  if (!Array.isArray(shots) || !shots.length) return ['SHOTS is not a list of shots'];
  shots.forEach((s, i) => {
    const at = `shot ${i + 1} (${(s && s.name) || 'no name'})`;
    if (!s || typeof s !== 'object') { bad.push(`${at}: not a shot`); return; }
    if (!(s.lens > 0)) bad.push(`${at}: lens ${s.lens} is not a length in mm`);
    if (!(s.dur > 0)) bad.push(`${at}: dur ${s.dur} is not a time in s`);
    if (!KINDS.has(s.kind)) bad.push(`${at}: kind "${s.kind}" is not wide, mid or close`);
    for (const k of ['ev', 'evNight']) if (s[k] !== undefined && !Number.isFinite(s[k])) bad.push(`${at}: ${k} ${s[k]} is not a number of stops`);
    for (const k of ['cam', 'look']) {
      if (!Array.isArray(s[k]) || s[k].length !== 2) { bad.push(`${at}: ${k} is not [from, to]`); continue; }
      s[k].forEach((p, e) => {
        const where = `${at}: ${k} ${e ? 'to' : 'from'}`;
        if (!Array.isArray(p) || p.length !== 4) { bad.push(`${where} is not [from, degrees, distance, height]`); return; }
        if (!REFS.has(p[0])) bad.push(`${where}: "${p[0]}" is not ${[...REFS].join(', ')}`);
        if (!Number.isFinite(p[1])) bad.push(`${where}: ${p[1]} is not degrees`);
        try { distOf(p[2], dummy); } catch (e) { bad.push(`${where}: ${e.message} (a number, or ${NAMES.join(', ')} plus or minus metres)`); }
        try { heightOf(p[3]); } catch (e) { bad.push(`${where}: ${e.message} (a number, or deck plus or minus metres)`); }
      });
      if (s[k].filter((p) => Array.isArray(p) && p[0] === 'car').length === 1) bad.push(`${at}: ${k} goes from the car to a place that is not the car's`);
    }
  });
  return bad;
}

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

const api = { createIdle, checkShots, pointAt, poseOf, measuresOf, vfov, deckAt };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180IdleCam = api;
})();
