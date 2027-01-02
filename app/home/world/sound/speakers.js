// app/home/world/sound/speakers.js: WHAT THE HUB'S SPEAKERS MAKE OF A TUNE (they stand where ../hub/speakers_plan.js puts them). For music.js, and for the page to listen on.
//
//   speakersOf(ctx, scape, S) -> { into, dip(on), hear(eye), dispose() }     scape: sources.js makeSoundscape with `hides` below; S.hall (withHall): those in the protos' hall with them, in the same breath; into: the node a tune is played to; dip: the cars are revving; hear: where the listener is
//   fromHall(a, b, S)         how much stands between one in the hub and a place in the hall, 0..1: bays and blades, more the further in
//   behindSpiral(a, b, S)     how much of the spiral stands between two points, 0..1
//
// ONE TUNE FROM SEVERAL PLACES: the straight sound of each carries no delay for its way (sources.js), and the two bounces near a speaker keep theirs fixed: a wait that changes
// as one walks is a swirl. The hall gets the tune once, not once from each speaker.
import { speakerSpots } from '../hub/speakers_plan.js';
import { blocked } from './sources.js';
const REACH = 4;   // m inside which one is not louder
const OPEN = 5.5;  // the same for the four in the protos' hall, which is open: with little echo to help them they fill it from some 24 m, about as loud as it is in the hub
const HALL = 3;    // the hall's share. Its table (places.js) counts from the sound 1 m off, and these are as loud 4 m off, and several: so straight and echo are equal about 12 m from one
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// how much of the spiral stands between two points, 0..1: where the line between them crosses its lane, the lane's wall and what is solid under it. Nothing of it starts at once
export function behindSpiral(a, b, S) {
  const P = S.spiral, dx = b[0] - a[0], dz = b[2] - a[2], q = dx * dx + dz * dz; if (q < 1e-6) return 0;
  const m = -(a[0] * dx + a[2] * dz) / q, d = Math.hypot(a[0] + m * dx, a[2] + m * dz); if (d >= P.rc) return 0;
  const w = Math.sqrt((P.rc * P.rc - d * d) / q); let open = 1;
  for (const t of [m - w, m + w]) { if (t <= 0 || t >= 1) continue; const h = a[1] + (b[1] - a[1]) * t, s = ((Math.atan2(a[2] + t * dz, a[0] + t * dx) - P.a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) * P.rc, y = P.y(s);
    open *= 1 - smooth(-0.3, 0.3, y + 1 - h) * (1 - smooth(1.9, 2.5, y) * smooth(-0.3, 0.3, y - 0.45 - h)); }
  return (1 - open) * smooth(0, 2, P.rc - d);
}
// how much of the hall's sound comes up to one on the roof, and how much of its top: all of it under the slab; over it only what the opening lets out, less the further from it
export function upFrom(eye, S) {
  const r = Math.hypot(eye[0], eye[2]), over = smooth(S.ceil - 1.5, S.deckY + 1.2, eye[1]) * (1 - smooth(S.edge + 2, S.edge + 12, r)), out = 0.36 * 8 / (8 + Math.max(0, r - S.openR));
  return { gain: 1 - (1 - out) * over, hz: 14000 * (2400 / 14000) ** over };
}
export function fromHall(a, b, S) {
  const H = S.hall; if (!H) return 0; const there = (p) => Math.hypot(p[0] - H.x, p[2] - H.z) < H.r, far = there(a) ? b : there(b) ? a : null; return far ? 1 - smooth(S.edge - 8, S.edge + 4, Math.hypot(far[0], far[2])) : 0;
}
export const hides = (a, b, S) => 1 - (1 - blocked(a, b, S)) * (1 - behindSpiral(a, b, S)) * (1 - fromHall(a, b, S));

// the speakers fed by one node: the box they all are, the dip under the cars' revs, the one share the hall gets.
export function speakersOf(ctx, scape, S) {
  const filt = (type, hz, q, gain = 0) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; n.gain.value = gain; return n; };
  const into = ctx.createGain(), low = filt('highpass', 55, 0.7), high = filt('lowpass', 13000, 0.6), push = ctx.createWaveShaper(), body = filt('peaking', 210, 0.6), dip = ctx.createGain(), thin = filt('highpass', 130, 0.5), tone = filt('lowpass', 14000, 0.5), hall = ctx.createGain(); hall.gain.value = HALL;
  into.channelCount = 1; into.channelCountMode = 'explicit'; into.channelInterpretation = 'speakers';
  push.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1; return Math.tanh(1.1 * x) / 1.1; }); push.oversample = '2x';   // a big box pressed a little: soft at the top, never a rasp
  into.connect(low); low.connect(high); high.connect(push); push.connect(body); body.connect(dip); dip.connect(thin); thin.connect(tone); tone.connect(hall); hall.connect(scape.hall);
  const on = speakerSpots(S).map((q, i) => scape.add({ at: q.at, forward: q.forward, out: dip, reach: REACH, share: 0, early: [0.0083 + 0.0011 * i, 0.0171 + 0.0017 * i] }));
  if (S.hall) S.hall.spots.forEach((q, i) => on.push(scape.add({ at: q.at, forward: q.forward, out: dip, reach: OPEN, share: 0, early: [0.0091 + 0.0011 * i, 0.0179 + 0.0017 * i] })));
  let down = false;
  return { into, dip: (yes, t = ctx.currentTime) => { if (yes === down) return; down = yes; const tc = yes ? 0.05 : 0.45; body.gain.setTargetAtTime(yes ? -4.5 : 0, t, tc); dip.gain.setTargetAtTime(yes ? 0.8 : 1, t, tc); },
    hear: (eye, t = ctx.currentTime) => { const u = upFrom(eye, S); hall.gain.setTargetAtTime(HALL * u.gain, t, 0.08); tone.frequency.setTargetAtTime(u.hz, t, 0.08); },
    dispose: () => { for (const s of on) s.remove(); for (const n of [into, low, high, push, body, dip, thin, tone, hall]) n.disconnect(); } };
}
