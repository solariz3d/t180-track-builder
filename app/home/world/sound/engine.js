// app/home/world/sound/engine.js: A CAR THAT STARTS, IDLES, REVS AND STOPS, from the layers its own sound bank holds (recipe.js). No file is read here.
//
//   makeEngine(ctx, { layers, pcm, range, starter, stop, level, random })  -> { out, start(), rev(amount, hold), off(), pump(until), run(), state(), dispose() }
//     layers    recipe.js Layers of the engine's event, each with its trigger box, curves and root
//     pcm       (index) -> { freq, chans: [Float32Array] }, a sample of the bank
//     range     { idle, top }: the revs it stands at and the highest it is taken to
//     starter   a sample's index, or null: without one it catches from still, and the caller says so to whoever asks
//     out       the node to hand to the room (sources.js)
//   revs(range, random)   the engine as sums, no sound: { step(dt), start(), rev(), off(), rpm, throttle, state }
//
// WHAT KEEPS IT FROM SOUNDING LIKE A LOOP: every layer the bank names for these revs sounds at once, each from its own place in its sample; the throttle leads and the
// revs follow with weight, up faster than down and a little under idle before they settle; and the idle never stands quite still.
// All of it is written ahead on the sound's own clock (pump), so a slow frame of the picture is never heard.
import { levelAt } from './recipe.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const STEP = 0.02, AHEAD = 0.14, EVERY = 45;   // s between two points of a curve; s written ahead; ms between two writings
const CRANK = 0.9;                              // s the starter turns where there is no sample of one

// ---- the engine as sums ----
export function revs({ idle, top }, random = Math.random) {
  if (!(idle > 0) || !(top > idle)) throw new Error(`engine: needs an idle over 0 and a top over it (${idle}, ${top})`);
  let state = 'still', rpm = 0, throttle = 0, want = 0, hold = 0, crank = 0, wander = 0, drift = 0;
  const E = {
    get rpm() { return rpm; }, get throttle() { return throttle; }, get state() { return state; },
    start(turns = CRANK) { if (state === 'still' || state === 'stopping') { state = 'cranking'; crank = turns; } },
    rev(amount = 0.8, s = 0.25) { if (state === 'running') { want = clamp(amount, 0, 1); hold = s; } },
    off() { if (state !== 'still') { state = 'stopping'; want = 0; hold = 0; } },
    step(dt) {
      if (state === 'still') { rpm = 0; throttle = 0; return E; }
      if (state === 'cranking') { crank -= dt; rpm += (idle * 0.28 - rpm) * (1 - Math.exp(-dt / 0.08)); if (crank <= 0) { state = 'running'; want = 0.3; hold = 0.16; } return E; }   // it catches, and flares
      if (state === 'stopping') { throttle *= Math.exp(-dt / 0.04); rpm -= (rpm * 1.7 + idle * 0.5) * dt; if (rpm <= idle * 0.04) { rpm = 0; state = 'still'; } return E; }
      if (hold > 0) { hold -= dt; if (hold <= 0) want = 0; }
      // the idle is held by a hand of its own: slow and a little late, so it dips under and comes back; and it hunts by one or two parts in a hundred
      drift += (random() - 0.5) * 0.9 * Math.sqrt(dt); drift *= Math.exp(-dt / 0.7); wander += (clamp(drift, -1, 1) * 0.02 - wander) * (1 - Math.exp(-dt / 0.12));
      throttle += (want - throttle) * (1 - Math.exp(-dt / (want > throttle ? 0.045 : 0.07)));
      const aim = idle * (1 + wander) + (top - idle) * throttle, up = aim > rpm;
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
export function layerAt(L, at) {
  const x = at[L.over]; if (!Number.isFinite(x)) return { gain: 0, rate: 1 };
  const span = Math.max(1, (L.to - L.from) * 0.015), box = clamp((x - L.from) / span + 1, 0, 1) * clamp((L.to - x) / span + 1, 0, 1);
  let shift = L.semitones || 0; for (const c of L.pitch || []) if (Number.isFinite(at[c.over])) shift += curveAt(c.points, at[c.over]);
  return { gain: box > 0 ? box * levelAt(L, { ...at, [L.over]: clamp(x, L.from, L.to) }) : 0, rate: (L.root > 1 ? clamp(x / L.root, 0.15, 4) : 1) * Math.pow(2, shift / 12) };
}

// ---- the engine as sound ----
export function makeEngine(ctx, { layers, pcm, range, starter = null, stop = null, level = 0.24, random = Math.random }) {
  if (!layers || !layers.length) throw new Error('engine: no layers to play');
  const out = ctx.createGain(), body = ctx.createGain(), sums = revs(range, random), voices = [], loose = new Set(); body.gain.value = 0; body.connect(out);
  const bufferOf = (i) => { const s = pcm(i), b = ctx.createBuffer(s.chans.length, s.chans[0].length, s.freq); s.chans.forEach((c, k) => b.copyToChannel(c, k)); return b; };
  for (const L of layers) { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = bufferOf(L.sample); src.loop = true; g.gain.value = 0; src.connect(g); g.connect(body); src.start(0, random() * src.buffer.duration); voices.push({ L, src, g }); }
  const shot = (i, t, gain) => { const s = ctx.createBufferSource(), g = ctx.createGain(), d = (s.buffer = bufferOf(i)).duration, e = Math.min(0.03, d / 4); s.connect(g); g.connect(out);
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + e); g.gain.setValueAtTime(gain, Math.max(t + e, t + d - e)); g.gain.linearRampToValueAtTime(0, t + d); s.start(t); s.stop(t + d + 0.01); loose.add(s); s.onended = () => { loose.delete(s); g.disconnect(); }; return d; };
  let cursor = null, timer = null, asked = [], trace = null;
  // the curves from where they end now to `until`, a point every STEP; what was asked since is taken at the first of them
  const pump = (until) => {
    if (cursor === null || cursor < ctx.currentTime) { cursor = ctx.currentTime + 0.005; for (const v of voices) { v.g.gain.setValueAtTime(v.last ? v.last.gain : 0, cursor); v.src.playbackRate.setValueAtTime(v.last ? v.last.rate : 1, cursor); } body.gain.setValueAtTime(body.last || 0, cursor); }
    while (cursor < until) { cursor += STEP;
      while (asked.length && (asked[0].at === null || asked[0].at <= cursor)) asked.shift().what(cursor);
      sums.step(STEP); const at = { rpms: sums.rpm, rpm: sums.rpm, throttle: sums.throttle, boost: sums.throttle, speed: 0, drivetrain_speed: 0, inflation: 1, suspension_damage: 0, air_pressure: 0, 'Event Cone Angle': 90 };   // (heard from the side: which way it points is the room's to say, and from behind the bank's own hiss covers the idle)
      for (const v of voices) { const a = layerAt(v.L, at); a.gain *= level; if (!v.last || Math.abs(a.gain - v.last.gain) > 1e-6 || v.moving) v.g.gain.linearRampToValueAtTime(a.gain, cursor); v.moving = !v.last || Math.abs(a.gain - v.last.gain) > 1e-6; v.src.playbackRate.linearRampToValueAtTime(a.rate, cursor); v.last = a; }
      // an engine that turns without firing is quiet: the starter covers it, and at the end it dies away under its own weight
      const b = sums.state === 'still' ? 0 : sums.state === 'cranking' ? 0.12 : sums.state === 'stopping' ? clamp(sums.rpm / (range.idle * 0.8), 0, 1) : clamp((body.last || 0) + STEP / 0.09, 0, 1);
      body.gain.linearRampToValueAtTime(b, cursor); body.last = b; if (trace) trace.push([cursor, sums.rpm, sums.throttle, b]); } };
  const ask = (what, at = null) => { asked.push({ what, at }); };
  return { out, pump, state: () => sums.state, trace: () => (trace = trace || []),
    start: (at) => ask((t) => { if (sums.state !== 'still' && sums.state !== 'stopping') return; sums.start(starter === null ? CRANK : clamp(shot(starter, t, level * 3) * 0.8, 0.4, 3)); }, at),
    rev: (amount, hold, at) => ask(() => sums.rev(amount, hold), at),
    off: (at) => ask((t) => { if (sums.state === 'still') return; sums.off(); if (stop !== null) shot(stop, t, level * 3); }, at),
    run: () => { if (timer === null) { const go = () => { if (ctx.state === 'running') pump(ctx.currentTime + AHEAD); }; go(); timer = setInterval(go, EVERY); } },
    dispose: () => { if (timer !== null) clearInterval(timer); timer = null; for (const s of [...voices.map((v) => v.src), ...loose]) { try { s.stop(); } catch (e) { if (e.name !== 'InvalidStateError') throw e; } } voices.forEach((v) => v.g.disconnect()); body.disconnect(); out.disconnect(); } };
}
