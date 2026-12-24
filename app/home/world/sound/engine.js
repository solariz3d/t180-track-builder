// app/home/world/sound/engine.js: A CAR THAT STARTS, IDLES, REVS AND STOPS, from the layers its own sound bank holds (recipe.js, voice.js). No file is read here.
//
//   makeEngine(ctx, voice, { buffers, level, random })  -> { out, start(), press(down), rev(amount, hold), off(), pump(until), run(), state(), done(), dispose() }
//     voice     voice.js: { layers, spool, range, plan, pops, ticks }; buffers: await buffersOf(ctx, voice.pcm)
//     press     the foot: held down it goes further down, so longer is more; let go it lifts. rev: a foot of a set depth for so many s
//     out       the node to hand to the room (sources.js); done: it is off, its turbine has run down and the last tick is over
//   revs(range, random, plan)   the engine as sums, no sound: { step(dt), start(), press(), rev(), off(), rpm, throttle, spin, state, ... }
//     plan      voice.js planOf: { prime, turn: s the pump runs alone, and s it is turned over; rpm, beats, depth: how fast, how many times a turn it is squeezed, how much that is
//               heard; coughs: [s]; flare, hold, again: the foot at the catch, for how long, and s until a second, smaller one (0 none); pop, pick: the knock at the catch;
//               spin: { light, rise, rest }: the turbine's revs as the engine catches, s it takes to climb, and where it stands afterwards }
//
// THE START: the pump, then the engine's own slowest layers turned at a starter's speed, each squeeze heard; it may cough; it catches with a knock, flares, and comes down
// to its idle, the turbine climbing under it from the first. THE OFF: the revs fall away, the turbine runs down longer, and then the metal ticks, slower and slower.
// WHAT KEEPS IT FROM SOUNDING LIKE A LOOP: every layer the bank names for these revs sounds at once, each from its own place in its sample; the throttle leads and the
// revs follow with weight, up faster than down and a little under idle before they settle; and the idle never stands quite still.
// All of it is written ahead on the sound's own clock (pump), so a slow frame of the picture is never heard.
import { levelAt } from './recipe.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const STEP = 0.02, FINE = 0.008, AHEAD = 0.14, EVERY = 45;   // s between two points of a curve, and while it is turned over; s written ahead; ms between two writings
const PLAIN = { prime: 0, turn: 0.9, rpm: 0, beats: 4, depth: 0, coughs: [], flare: 0.3, hold: 0.16, again: 0, pop: 0, pick: 0, spin: { light: 6000, rise: 0.8, rest: 4000 } };
const PEDAL = 0.7, BLIP = 0.3;                     // s from a touch to the floor; how far a touch goes at once
const COUGH = 0.13, SPUN = 90;                     // s; revs of the turbine under which it is still

// ---- the engine as sums ----
export function revs({ idle, top }, random = Math.random, plan = PLAIN) {
  if (!(idle > 0) || !(top > idle)) throw new Error(`engine: needs an idle over 0 and a top over it (${idle}, ${top})`);
  const slow = plan.rpm || idle * 0.28;
  let state = 'still', rpm = 0, throttle = 0, want = 0, hold = 0, t = 0, wander = 0, drift = 0, spin = 0, phase = 0, down = false, cut = 0, again = 0, warm = 0;
  const near = (v, to, tc, dt) => v + (to - v) * (1 - Math.exp(-dt / tc));
  const E = {
    get rpm() { return rpm; }, get throttle() { return cut > 0 ? 0 : throttle; }, get state() { return state; }, get spin() { return spin; }, get warm() { return warm; },
    get beat() { return Math.abs(Math.cos(Math.PI * phase)); }, get coughing() { return state === 'cranking' && plan.coughs.some((c) => t >= c && t < c + COUGH); },
    start() { if (state === 'still' || state === 'stopping') { state = plan.prime > 0 ? 'priming' : 'cranking'; t = 0; warm = 0; } },
    press(on) { down = !!on; }, rev(amount = 0.8, s = 0.25) { if (state === 'running') { want = clamp(amount, 0, 1); hold = s; } },
    off() { if (state !== 'still') { state = 'stopping'; want = 0; hold = 0; again = 0; } },
    step(dt) {
      const S = plan.spin, goal = state === 'priming' ? S.light * 0.5 : state === 'cranking' ? S.light : state === 'running' ? S.rest + throttle * 7000 : 0; spin = near(spin, goal, goal < spin ? (goal ? 1.4 : 2.1) : state === 'priming' ? S.rise * 0.4 : S.rise, dt); if (!goal && spin < SPUN) spin = 0;
      if (state === 'still') { rpm = 0; throttle = 0; return E; }
      if (state === 'priming') { t += dt; rpm = near(rpm, 0, 0.3, dt); throttle = 0; if (t >= plan.prime) { state = 'cranking'; t = 0; } return E; }
      if (state === 'cranking') { t += dt; phase += rpm / 60 * plan.beats * dt; const c = E.coughing; rpm = near(rpm, c ? idle * 0.7 : slow, c ? 0.06 : 0.08, dt); throttle = near(throttle, c ? 0.2 : 0, 0.05, dt);
        if (t >= plan.turn) { state = 'running'; want = plan.flare; hold = plan.hold; again = plan.again; } return E; }   // it catches, and flares
      if (state === 'stopping') { throttle *= Math.exp(-dt / 0.04); rpm -= (rpm * 1.7 + idle * 0.5) * dt; if (rpm <= idle * 0.04) { rpm = 0; state = 'still'; } return E; }
      warm += dt; if (down) { want = Math.min(1, Math.max(want, BLIP) + dt * (1 - BLIP) / PEDAL); hold = 0.06; }
      else if (hold > 0) { hold -= dt; if (hold <= 0) want = 0; } else want = 0;
      if (again > 0 && (again -= dt) <= 0 && !down) { want = Math.max(want, plan.flare * 0.65); hold = Math.max(hold, plan.hold * 0.7); }
      if (cut > 0) cut -= dt; else if (rpm > top * 0.985) cut = 0.07;   // at the top the fire is cut for a moment, over and over
      // the idle is held by a hand of its own: slow and a little late, so it dips under and comes back; and it hunts by one or two parts in a hundred
      drift += (random() - 0.5) * 0.9 * Math.sqrt(dt); drift *= Math.exp(-dt / 0.7); wander += (clamp(drift, -1, 1) * 0.02 - wander) * (1 - Math.exp(-dt / 0.12));
      throttle += (want - throttle) * (1 - Math.exp(-dt / (want > throttle ? 0.045 : 0.07)));
      const foot = cut > 0 ? 0.8 * throttle : throttle, aim = idle * (1 + wander) + (top * 1.02 - idle) * foot, up = aim > rpm;
      const pull = up ? (aim - rpm) / (throttle > 0.05 ? 0.17 : 0.3) : (aim - rpm) / 0.42 - idle * 0.12 * clamp((rpm - idle * 0.93) / (idle * 0.2), 0, 1);
      rpm = clamp(rpm + pull * dt, 0, top); return E; },
  };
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

// ---- the engine as sound ----
// the samples as the sound card's own, a few at a time: all at once would hold a frame
export async function buffersOf(ctx, pcm, rest = () => new Promise((r) => setTimeout(r, 0))) {
  const out = new Map(); let n = 0; for (const p of pcm) { const b = ctx.createBuffer(1, p.data.length, p.freq); b.copyToChannel(p.data, 0); out.set(p.index, b); n += p.data.length; if (n > 5e5) { n = 0; await rest(); } } return out;
}
export function makeEngine(ctx, { layers, spool = [], range, plan = PLAIN, pops = [], ticks = [] }, { buffers, level = 0.24, spun = 0.45, random = Math.random }) {
  if (!layers || !layers.length) throw new Error('engine: no layers to play');
  const node = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; }, out = node(1), body = node(0), under = node(1), sums = revs(range, random, plan), voices = [], loose = new Set(); body.connect(out); under.connect(out);
  const bufferOf = (i) => { const b = buffers.get(i); if (!b) throw new Error(`engine: sample ${i} did not come`); return b; };
  const loop = (L, into, own) => { const src = ctx.createBufferSource(), g = node(0); src.buffer = bufferOf(L.sample); src.loop = true; src.connect(g); g.connect(into); src.start(0, random() * src.buffer.duration); voices.push({ L, src, g, own }); };
  for (const L of layers) loop(L, body, true); for (const L of spool) loop(L, under, false);
  const shot = (i, t, gain, rate = 1) => { const s = ctx.createBufferSource(), g = node(0); s.buffer = bufferOf(i); s.playbackRate.value = rate; const d = s.buffer.duration / rate, e = Math.min(0.0015, d / 8), f = Math.min(0.03, d / 4); s.connect(g); g.connect(out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + e); g.gain.setValueAtTime(gain, t + d - f); g.gain.linearRampToValueAtTime(0, t + d); s.start(t); s.stop(t + d + 0.01); loose.add(s); s.onended = () => { loose.delete(s); g.disconnect(); }; };
  let cursor = null, timer = null, asked = [], trace = null, was = 'still', cough = false, cooling = null;
  const tick = (t) => { if (!cooling || t < cooling.at) return; shot(ticks[Math.floor(random() * ticks.length)], t, level * 0.5 * cooling.loud * (0.5 + 0.5 * random()), 0.94 + 0.12 * random()); cooling.gap *= 1.2; cooling.loud *= 0.93; cooling.at = t + cooling.gap * (0.6 + 0.8 * random()); if (--cooling.left <= 0) cooling = null; };
  // the curves from where they end now to `until`, a point every STEP; what was asked since is taken at the first of them
  const pump = (until) => {
    if (cursor === null || cursor < ctx.currentTime) { cursor = ctx.currentTime + 0.005; for (const v of voices) { v.g.gain.setValueAtTime(v.last ? v.last.gain : 0, cursor); v.src.playbackRate.setValueAtTime(v.last ? v.last.rate : 1, cursor); } body.gain.setValueAtTime(body.last || 0, cursor); }
    while (cursor < until) { const dt = sums.state === 'cranking' ? FINE : STEP; cursor += dt;
      while (asked.length && (asked[0].at === null || asked[0].at <= cursor)) asked.shift().what(cursor);
      sums.step(dt); const s = sums.state, c = sums.coughing, foot = sums.throttle, heard = Math.max(sums.rpm, range.idle * 0.9), at = { rpms: heard, rpm: heard, throttle: foot, boost: foot, speed: 0, drivetrain_speed: 0, inflation: 1, suspension_damage: 0, air_pressure: 0, 'Event Cone Angle': 90 };   // (heard from the side: which way it points is the room's to say, and from behind the bank's own hiss covers the idle)
      if (pops.length && ((s === 'running' && was === 'cranking') || (c && !cough))) shot(pops[Math.floor(plan.pick * pops.length) % pops.length], cursor, level * 2 * plan.pop * (c ? 0.55 : 1), c ? 0.82 : 1);
      if (s === 'still' && was === 'stopping' && ticks.length) cooling = { at: cursor + 0.7, gap: 0.22, loud: 1, left: Math.round(clamp(4 + sums.warm / 2, 4, 15)) }; if (s !== 'still') cooling = null; tick(cursor); was = s; cough = c;
      const spin = { rpm: sums.spin, throttle: foot, afterburner: 0, damage: 0, 'Event Cone Angle': 90 };
      for (const v of voices) { const a = v.own ? layerAt(v.L, at, sums.rpm) : sums.spin > 0 ? layerAt(v.L, spin) : { gain: 0, rate: v.last ? v.last.rate : 1 }; a.gain *= v.own ? level : level * spun * clamp(sums.spin / 250, 0, 1); const still = v.last && a.gain < 1e-6 && v.last.gain < 1e-6; if (still && !v.moving) { v.last = a; v.slept = true; continue; }
        if (v.slept) { v.slept = false; v.g.gain.setValueAtTime(0, cursor - dt); v.src.playbackRate.setValueAtTime(a.rate, cursor - dt); }   // it was silent and left alone: its curves begin again here
        v.g.gain.linearRampToValueAtTime(a.gain, cursor); v.src.playbackRate.linearRampToValueAtTime(a.rate, cursor); v.moving = !v.last || Math.abs(a.gain - v.last.gain) > 1e-6; v.last = a; }
      // turned over it is heard in its squeezes, and at the end it dies away under its own weight
      const was0 = body.last || 0, b = s === 'still' || s === 'priming' ? Math.max(0, was0 - dt / 0.05) : s === 'cranking' ? (c ? 0.8 : 0.5 * (1 - plan.depth + plan.depth * sums.beat ** 1.5) * clamp(sums.rpm / 100, 0, 1)) : s === 'stopping' ? Math.min(was0 + dt / 0.09, clamp(sums.rpm / (range.idle * 0.8), 0, 1)) : clamp(was0 + dt / 0.09, 0, 1), g = clamp(b, was0 - dt / 0.02, was0 + dt / 0.02);
      body.gain.linearRampToValueAtTime(g, cursor); body.last = g; if (trace) trace.push([cursor, sums.rpm, foot, g, s, sums.spin]); } };
  const ask = (what, at = null) => { asked.push({ what, at }); };
  return { out, pump, state: () => sums.state, trace: () => (trace = trace || []), done: () => sums.state === 'still' && sums.spin === 0 && !cooling && !asked.length && !loose.size && !(body.last > 0),
    start: (at) => ask(() => sums.start(), at), press: (on, at) => ask(() => sums.press(on), at), rev: (amount, hold, at) => ask(() => sums.rev(amount, hold), at), off: (at) => ask(() => { sums.press(false); sums.off(); }, at),
    run: () => { if (timer === null) { const go = () => { if (ctx.state === 'running') pump(ctx.currentTime + AHEAD); }; go(); timer = setInterval(go, EVERY); } },
    dispose: () => { if (timer !== null) clearInterval(timer); timer = null; for (const s of [...voices.map((v) => v.src), ...loose]) { try { s.stop(); } catch (e) { if (e.name !== 'InvalidStateError') throw e; } } voices.forEach((v) => v.g.disconnect()); body.disconnect(); under.disconnect(); out.disconnect(); } };
}
