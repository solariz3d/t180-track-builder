// app/home/world/sound/engine.js: A CAR THAT STARTS, IDLES, REVS AND STOPS, from the layers its own sound bank holds (recipe.js, voice.js). No file is read here.
//
//   makeEngine(ctx, voice, { buffers, level, random })  -> { out, start(), press(down), rev(amount, hold), off(), pump(until), run(), state(), done(), dispose() }
//     voice     voice.js: { layers, spool, range, plan, pops: { catch, cough, light }, ticks }; buffers: await buffersOf(ctx, voice.pcm)
//     press     the foot: held down it goes further down, so longer is more; let go it lifts. rev: a foot of a set depth for so many s
//     out       the node to hand to the room (sources.js); done: it is off, its turbine has run down and the last tick is over
//     heard     { rpm, state, top, kind, foot, burn, bang: { n, loud } } at the moment that reaches the ear, not the one being written; null before the first. foot: how far down it is, 0 to 1;
//               burn: how hard the turbine burns, 0 to 1; bang: how many bangs so far, and how loud the last, so one is new when n has changed (show.js). heardAt(marks, t): the same from [[t, rpm, state, { foot, burn, bang }]]
//               A 'jet' and an 'electric' have nothing in `layers`: their loops run over their own shaft, and rpm is that shaft's
//   revs(range, random, plan)   the engine as sums, no sound: { step(dt), start(), press(), rev(), off(), rpm, throttle, spin, state, ... }
//     plan      start.js planOf: { kind, prime: s the pump runs alone; flare, hold: the foot as it catches, and for how long; and what its kind of start needs;
//               spin: { light, rise, rest }: the turbine's revs as the engine catches, s it takes to climb, and where it stands afterwards; lift: start.js }
//
// THE START: the pump, then what its kind of engine does (start.js), the turbine climbing under it from the first; and it comes down to its idle. THE OFF: the revs fall away, the turbine runs down longer, and then the metal ticks, slower and slower.
// WHAT KEEPS IT FROM SOUNDING LIKE A LOOP: every layer the bank names for these revs sounds at once, each from its own place in its sample; the throttle leads and the
// revs follow with weight, up faster than down and a little under idle before they settle; and the idle never stands quite still.
// All of it is written ahead on the sound's own clock (pump), so a slow frame of the picture is never heard.
import { levelAt } from './recipe.js';
import { begin } from './start.js';
import { makeShow } from './show.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const STEP = 0.02, FINE = 0.008, AHEAD = 0.14, EVERY = 45;   // s between two points of a curve, and while it is turned over; s written ahead; ms between two writings
const KEPT = 0.6;                                  // s of what was written that is kept for the needle: more than any way to the ear takes
const PLAIN = { kind: 'piston', prime: 0, turn: 0.9, rpm: 300, beats: 4, depth: 0, loud: 0.5, coughs: [], flare: 0.3, hold: 0.16, pop: 0, spin: { light: 6000, rise: 0.8, rest: 4000 } };
const PEDAL = 0.7, BLIP = 0.3;                     // s from a touch to the floor; how far a touch goes at once
const IDLES = 0.6, CAUGHT = 0.9;                   // how loud it idles against a full rev, so the start and a rev stand over it; s in which it comes down to that from the catch
const TURNED = { jet: { fall: 0.35, drag: 0.03 }, electric: { fall: 2.2, drag: 0.4 } };   // no cylinders: how it runs down when it is off, of its revs and of its idle a second
const ALONE = { jet: (load) => 1 + 1.9 * load, electric: (load) => 1.8 - 0.8 * load };   // how loud it is made by how hard it pushes, so that it stands beside the others with nothing else sounding: a bank has its turbine under an engine
export const dying = (part) => clamp((part - 0.04) / 0.96, 0, 1) ** 0.8;   // what is left of its sound at this part of its idle as it runs down: nothing by the time it stands still
const SPUN = 90;                                   // revs of the turbine under which it is still

// ---- the engine as sums ----
export function revs({ idle, top }, random = Math.random, plan = PLAIN) {
  if (!(idle > 0) || !(top > idle)) throw new Error(`engine: needs an idle over 0 and a top over it (${idle}, ${top})`);
  let state = 'still', rpm = 0, throttle = 0, want = 0, hold = 0, t = 0, wander = 0, drift = 0, spin = 0, down = false, cut = 0, warm = 0, start = null, now = null, load = 0; const show = makeShow(plan, random), turned = TURNED[plan.kind];
  const near = (v, to, tc, dt) => v + (to - v) * (1 - Math.exp(-dt / tc));
  const E = {
    get rpm() { return rpm; }, get throttle() { return cut > 0 ? 0 : throttle; }, get state() { return state; }, get spin() { return spin; }, get warm() { return warm; }, get foot() { return throttle; }, get load() { return load; }, get burn() { return show.burn; }, get bang() { return show.bang; }, get fresh() { return show.fresh; },
    get heard() { return now ? now.heard : 0; }, get knock() { return now ? now.knock : null; },   // of the start, as it goes
    start() { if (state === 'still' || state === 'stopping') { state = plan.prime > 0 ? 'priming' : 'cranking'; t = 0; warm = 0; start = begin(plan, idle); now = null; show.clear(); } },
    press(on) { down = !!on; }, rev(amount = 0.8, s = 0.25) { if (state === 'running') { want = clamp(amount, 0, 1); hold = s; } },
    off() { if (state !== 'still') { state = 'stopping'; want = 0; hold = 0; now = null; show.clear(); } },
    step(dt) { if (turned) spinUp(dt); else turn(dt); show.step(dt, { state, rpm, idle, top, want, foot: throttle, cut: cut > 0 }); return E; },
  };
  // his foot: held it goes on down, let go it lifts
  const pedal = (dt) => { warm += dt; if (down) { want = Math.min(1, Math.max(want, BLIP) + dt * (1 - BLIP) / PEDAL); hold = 0.06; } else if (hold > 0) { hold -= dt; if (hold <= 0) want = 0; } else want = 0; };
  // no cylinders, so no fire to cut and no idle to hunt for. A jet has to move its own air before it can turn faster: slow from the bottom, quicker as it goes, and slower down. A motor
  // follows the foot. load: how hard it pushes, 0 to 1, which is what is heard of the foot
  const spinUp = (dt) => {
    if (state === 'still') { rpm = throttle = load = spin = 0; return; }
    if (state === 'cranking') { const was = rpm - (rpm * turned.fall + idle * turned.drag) * dt; now = start.step(dt); rpm = Math.max(now.rpm, was); throttle = 0; if (now.over) state = 'running'; }   // (started again as it runs down, it climbs from where it is)
    else if (state === 'stopping') { throttle *= Math.exp(-dt / 0.04); rpm -= (rpm * turned.fall + idle * turned.drag) * dt; if (rpm <= idle * 0.04) { rpm = 0; state = 'still'; } }
    else {
      now = null; pedal(dt); throttle = near(throttle, want, want > throttle ? 0.045 : 0.07, dt); let x = (rpm - idle) / (top - idle); const off = throttle - x;
      if (plan.kind === 'electric') x = near(x, throttle, off > 0 ? 0.1 : 0.15, dt); else x += (off > 0 ? Math.min(off / 0.6, 0.18 + 0.6 * Math.max(0, x)) : off / 1.9) * dt;
      rpm = clamp(idle + (top - idle) * x, 0, top);
    }
    load = near(load, state === 'running' ? clamp((rpm - idle) / (top - idle), 0, 1) : 0, plan.kind === 'jet' ? 0.45 : 0.04, dt); spin = rpm;
  };
  const turn = (dt) => {
    const S = plan.spin, goal = state === 'priming' ? S.light * 0.5 : state === 'cranking' ? S.light : state === 'running' ? S.rest + throttle * 7000 : 0; spin = near(spin, goal, goal < spin ? (goal ? 1.4 : 2.1) : state === 'priming' ? S.rise * 0.4 : S.rise, dt); if (!goal && spin < SPUN) spin = 0;
    if (state === 'still') { rpm = 0; throttle = 0; return; } if (state === 'running') now = null;
    if (state === 'priming') { t += dt; rpm = near(rpm, 0, 0.3, dt); throttle = 0; if (t >= plan.prime) { state = 'cranking'; t = 0; } return; }
    if (state === 'cranking') { now = start.step(dt); rpm = now.rpm; throttle = now.foot; if (now.over) { state = 'running'; want = plan.flare; hold = plan.hold; } return; }   // it runs, and flares
    if (state === 'stopping') { throttle *= Math.exp(-dt / 0.04); rpm -= (rpm * 1.7 + idle * 0.5) * dt; if (rpm <= idle * 0.04) { rpm = 0; state = 'still'; } return; }
    pedal(dt);
    if (cut > 0) cut -= dt; else if (rpm > top * 0.985) cut = 0.07;   // at the top the fire is cut for a moment, over and over
    // the idle is held by a hand of its own: slow and a little late, so it dips under and comes back; and it hunts by one or two parts in a hundred
    drift += (random() - 0.5) * 0.9 * Math.sqrt(dt); drift *= Math.exp(-dt / 0.7); wander += (clamp(drift, -1, 1) * 0.02 - wander) * (1 - Math.exp(-dt / 0.12));
    throttle += (want - throttle) * (1 - Math.exp(-dt / (want > throttle ? 0.045 : 0.07)));
    const foot = cut > 0 ? 0.8 * throttle : throttle, aim = idle * (1 + wander) + (top * 1.02 - idle) * foot, up = aim > rpm;
    const pull = up ? (aim - rpm) / (throttle > 0.05 ? 0.17 : 0.3) : (aim - rpm) / 0.42 - idle * 0.12 * clamp((rpm - idle * 0.93) / (idle * 0.2), 0, 1);
    rpm = clamp(rpm + pull * dt, 0, top); };
  return E;
}

// a curve of the bank: straight between its points, flat outside them
export function curveAt(points, x) {
  const n = points.length; if (!n) return 1; if (x <= points[0][0]) return points[0][1]; if (x >= points[n - 1][0]) return points[n - 1][1];
  for (let i = 1; i < n; i++) if (x <= points[i][0]) { const [a, p] = points[i - 1], [b, q] = points[i]; return p + (q - p) * (x - a) / Math.max(1e-9, b - a); }
  return points[n - 1][1];
}
// what the bank asks of one layer at these revs: how loud (its own curves and its group's: the foot on the throttle is there), and how fast its sample runs. The way in and out of its box is a short slope: a gate would be a click
// `turning`: the revs it is really at, where they are under any the bank was made for: it is as loud as at its lowest, and as slow as it turns
export function layerAt(L, at, turning = null) {
  const x = at[L.over]; if (!Number.isFinite(x)) return { gain: 0, rate: 1 };
  const span = Math.max(1, (L.to - L.from) * 0.015), box = clamp((x - L.from) / span + 1, 0, 1) * clamp((L.to - x) / span + 1, 0, 1);
  let shift = L.semitones || 0; for (const c of L.pitch || []) if (Number.isFinite(at[c.over])) shift += curveAt(c.points, at[c.over]);
  return { gain: box > 0 ? box * levelAt(L, { ...at, [L.over]: clamp(x, L.from, L.to) }) : 0, rate: (L.root > 1 ? clamp((turning === null ? x : turning) / L.root, 0.12, 4) : 1) * Math.pow(2, shift / 12) };
}

// where the engine is at t, between the points it was written at: outside them, the nearest
export function heardAt(marks, t) {
  if (!marks.length) return null; let i = 0; while (i < marks.length - 1 && marks[i + 1][0] <= t) i++; const [a, p, s] = marks[i], next = marks[i + 1]; if (!next || t <= a) return { rpm: p, state: s, ...marks[i][3] };
  const k = (t - a) / (next[0] - a), m = marks[i][3], n = next[3], at = (x, y) => x + (y - x) * k; return { rpm: at(p, next[1]), state: s, ...(m && { ...m, foot: at(m.foot, n.foot), burn: at(m.burn, n.burn) }) };
}

// ---- the engine as sound ----
// the samples as the sound card's own, a few at a time: all at once would hold a frame
export async function buffersOf(ctx, pcm, rest = () => new Promise((r) => setTimeout(r, 0))) {
  const out = new Map(); let n = 0; for (const p of pcm) { const b = ctx.createBuffer(1, p.data.length, p.freq); b.copyToChannel(p.data, 0); out.set(p.index, b); n += p.data.length; if (n > 5e5) { n = 0; await rest(); } } return out;
}
export function makeEngine(ctx, { layers, spool = [], range, plan = PLAIN, pops = {}, ticks = [] }, { buffers, level = 0.24, spun = 0.45, random = Math.random }) {
  if (!layers || !(layers.length + spool.length)) throw new Error('engine: no layers to play');
  const node = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; }, out = node(1), body = node(0), under = node(1), sums = revs(range, random, plan), voices = [], loose = new Set(); body.connect(out); under.connect(out);
  const bufferOf = (i) => { const b = buffers.get(i); if (!b) throw new Error(`engine: sample ${i} did not come`); return b; };
  const loop = (L, into, own) => { const src = ctx.createBufferSource(), g = node(0); src.buffer = bufferOf(L.sample); src.loop = true; src.connect(g); g.connect(into); src.start(0, random() * src.buffer.duration); voices.push({ L, src, g, own }); };
  for (const L of layers) loop(L, body, true); for (const L of spool) loop(L, under, false);
  const shot = (i, t, gain, rate = 1, soft = 0.0015) => { const s = ctx.createBufferSource(), g = node(0); s.buffer = bufferOf(i); s.playbackRate.value = rate; const d = s.buffer.duration / rate, e = Math.min(soft, d / 2), f = Math.min(0.03, d / 4); s.connect(g); g.connect(out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + e); g.gain.setValueAtTime(gain, t + d - f); g.gain.linearRampToValueAtTime(0, t + d); s.start(t); s.stop(t + d + 0.01); loose.add(s); s.onended = () => { loose.delete(s); g.disconnect(); }; };
  let cursor = null, timer = null, asked = [], trace = null, was = 'still', cooling = null, lift = 1, rise = IDLES, burst = 0, lit = false, last = -1; const marks = [], turned = plan.kind in TURNED, alone = ALONE[plan.kind] || (() => spun);
  // a bang: one of the bank's own, never the same twice running, the small ones higher and shorter; under a big one a second, lower
  const bang = (loud, t) => { const own = [pops.light, pops.cough, pops.catch].find((l) => l && l.length); if (!own) return; const one = (gain, rate) => { let k = Math.floor(random() * own.length); if (k === last) k = (k + 1) % own.length; last = k; shot(own[k], t, gain, rate); };
    one(level * 1.5 * loud, (1.55 - 0.6 * loud) * (0.9 + 0.2 * random())); if (loud > 0.5) one(level * 0.9 * loud, 0.6 + 0.12 * random()); };
  const tick = (t) => { if (!cooling || t < cooling.at) return; shot(ticks[Math.floor(random() * ticks.length)], t, level * 0.5 * cooling.loud * (0.5 + 0.5 * random()), 0.94 + 0.12 * random()); cooling.gap *= 1.2; cooling.loud *= 0.93; cooling.at = t + cooling.gap * (0.6 + 0.8 * random()); if (--cooling.left <= 0) cooling = null; };
  // the curves from where they end now to `until`, a point every STEP; what was asked since is taken at the first of them
  const pump = (until) => {
    while (marks.length > 2 && marks[1][0] < ctx.currentTime - KEPT) marks.shift();
    if (cursor === null || cursor < ctx.currentTime) { cursor = ctx.currentTime + 0.005; for (const v of voices) { v.g.gain.setValueAtTime(v.last ? v.last.gain : 0, cursor); v.src.playbackRate.setValueAtTime(v.last ? v.last.rate : 1, cursor); } body.gain.setValueAtTime(body.last || 0, cursor); }
    while (cursor < until) { const dt = sums.state === 'cranking' ? FINE : STEP; cursor += dt;
      while (asked.length && (asked[0].at === null || asked[0].at <= cursor)) asked.shift().what(cursor);
      sums.step(dt); const s = sums.state, hit = sums.knock, foot = turned ? sums.load : sums.throttle, heard = Math.max(sums.rpm, range.idle * 0.9), at = { rpms: heard, rpm: heard, throttle: foot, boost: foot, speed: 0, drivetrain_speed: 0, inflation: 1, suspension_damage: 0, air_pressure: 0, 'Event Cone Angle': 90 };   // (heard from the side: which way it points is the room's to say, and from behind the bank's own hiss covers the idle)
      if (hit) { const own = pops[hit.of] && pops[hit.of].length ? pops[hit.of] : pops.catch || []; if (own.length) shot(own[hit.n % own.length], cursor, level * 2 * hit.loud, hit.rate, hit.soft); if (hit.of !== 'cough' && !turned) burst = 1; }   // the car's own short sounds, one after another
      if (sums.fresh) bang(sums.bang.loud, cursor);
      if (!turned && sums.burn > 0.2 && !lit && pops.light && pops.light.length) shot(pops.light[Math.floor(random() * pops.light.length)], cursor, level * 1.2, 0.7, 0.03); lit = sums.burn > (lit ? 0.1 : 0.2);   // the turbine beside an engine lights with a thump
      if (s === 'still' && was === 'stopping' && ticks.length) cooling = { at: cursor + 0.7, gap: 0.22, loud: 1, left: Math.round(clamp(4 + sums.warm / 2, 4, 15)) }; if (s !== 'still') cooling = null; tick(cursor); was = s;
      lift += (((s === 'cranking' || (turned && s === 'stopping')) && plan.spin.lift ? clamp((plan.spin.rest / Math.max(1, sums.spin)) ** 1.7, 1, plan.spin.lift) : 1) - lift) * (1 - Math.exp(-dt / 0.1));
      burst *= Math.exp(-dt / CAUGHT); const up = turned ? sums.load : s === 'cranking' ? 1 : Math.max(foot, burst, clamp((sums.rpm - range.idle * 1.1) / (range.top - range.idle), 0, 1)), full = IDLES + (1 - IDLES) * up; rise += (full - rise) * (1 - Math.exp(-dt / (full > rise ? 0.04 : 0.3)));   // up at once, and slowly back
      const own = alone(sums.load) * (turned && s === 'stopping' ? dying(sums.spin / range.idle) : 1), spin = { rpm: sums.spin, throttle: foot, afterburner: sums.burn, damage: 0, 'Event Cone Angle': 90 };
      for (const v of voices) { const a = v.own ? layerAt(v.L, at, sums.rpm) : sums.spin > 0 ? layerAt(v.L, spin) : { gain: 0, rate: v.last ? v.last.rate : 1 }; a.gain *= v.own ? level * rise : level * rise * own * lift * clamp(sums.spin / 250, 0, 1); const still = v.last && a.gain < 1e-6 && v.last.gain < 1e-6; if (still && !v.moving) { v.last = a; v.slept = true; continue; }
        if (v.slept) { v.slept = false; v.g.gain.setValueAtTime(0, cursor - dt); v.src.playbackRate.setValueAtTime(a.rate, cursor - dt); }   // it was silent and left alone: its curves begin again here
        v.g.gain.linearRampToValueAtTime(a.gain, cursor); v.src.playbackRate.linearRampToValueAtTime(a.rate, cursor); v.moving = !v.last || Math.abs(a.gain - v.last.gain) > 1e-6; v.last = a; }
      // turned over it is heard in its squeezes, and at the end it dies away under its own weight
      const was0 = body.last || 0, b = s === 'still' || s === 'priming' ? Math.max(0, was0 - dt / 0.05) : s === 'cranking' ? sums.heard : s === 'stopping' ? Math.min(was0 + dt / 0.09, clamp(sums.rpm / (range.idle * 0.8), 0, 1)) : clamp(was0 + dt / 0.09, 0, 1), g = clamp(b, was0 - dt / 0.02, was0 + dt / 0.02);
      body.gain.linearRampToValueAtTime(g, cursor); body.last = g; marks.push([cursor, sums.rpm, s, { foot: sums.foot, burn: sums.burn, bang: sums.bang }]); if (trace) trace.push([cursor, sums.rpm, foot, g, s, sums.spin]); } };
  const ask = (what, at = null) => { asked.push({ what, at }); };
  const heard = () => { const h = heardAt(marks, ctx.currentTime - (ctx.outputLatency || 0)); return h && { ...h, top: range.top, kind: plan.kind }; };
  return { out, pump, heard, state: () => sums.state, trace: () => (trace = trace || []), done: () => sums.state === 'still' && sums.spin === 0 && !cooling && !asked.length && !loose.size && !(body.last > 0),
    start: (at) => ask(() => sums.start(), at), press: (on, at) => ask(() => sums.press(on), at), rev: (amount, hold, at) => ask(() => sums.rev(amount, hold), at), off: (at) => ask(() => { sums.press(false); sums.off(); }, at),
    run: () => { if (timer === null) { const go = () => { if (ctx.state === 'running') pump(ctx.currentTime + AHEAD); }; go(); timer = setInterval(go, EVERY); } },
    dispose: () => { if (timer !== null) clearInterval(timer); timer = null; for (const s of [...voices.map((v) => v.src), ...loose]) { try { s.stop(); } catch (e) { if (e.name !== 'InvalidStateError') throw e; } } voices.forEach((v) => v.g.disconnect()); body.disconnect(); under.disconnect(); out.disconnect(); } };
}
