// app/home/world/sound/thunder.js: WHAT MAKES A CAR FILL THE HUB: weight under it, what the far side of the room and the rocks outside send back, and an idle that leaves room above it.
// For hand.js, which asks for it only where THUNDER is on, and for the page to listen on. Off, nothing of it is made and a car sounds as without it.
//
//   makeThunder(ctx, scape, S) -> { car({ at, forward }) -> { asks, join(out), move(at), remove() }, hear(eye), dispose() }
//     scape    sources.js; S: hubSizes(N); asks: for makeEngine's `thunder` (engine.js): { band, deep, swing, thump }; join: the engine's own sound; hear: where the listener is
//
// WEIGHT is the car's own low end and nothing else: what it holds under `band`, which the engine keeps a little over its own rate of firing, so a V12 and a radial are not
// given one rumble. It is pressed through a soft curve that adds the notes above it, for ears and small speakers that hear nothing at 50 Hz, and the curve is its hard limit too. It
// stands beside the car's plain sound as a source with no front that reaches further, as low sound does.
// WHAT COMES BACK: one from the room's far side, and one from each of the two broad rocks outside, late by its real way there and back. No wait changes as one walks, so nothing
// bends in pitch. The canyon's walls are 1.6 km off and more: over 9 s, and nobody would know it for theirs. The levels are a GUESS made for the ear: by the sum the rocks' would not be heard.
import { BUTTES } from '../outside/land.js';
export const THUNDER = false;
const C = 343, WEIGHT = 0.55, PRESS = 2.6, DEEP_REACH = 14, DEEP_HALL = 5;      // m/s; how loud the weight is at most, about; what it is pressed with; m; its share of the hall
const SWING = 0.42, THUMP = 1.5;                                                // how much of its level an idle keeps back; the knock at the catch, an octave down, against the knock itself
const RIM = 0.3, RIM_HZ = 1400, ROCK = 0.16, ROCK_HZ = 420, BROAD = 60;         // what comes back, and what of its top is left; m, the radius from which a rock is broad enough to send anything back
const OUT = [150, 420];                                                         // m from the hub between which the rocks' answer fades: past that one is not in the middle of it

// how late a thing comes back to one who stands about the middle of the hub
export const backFrom = (car, at) => (Math.hypot(at[0] - car[0], at[1] - car[1], at[2] - car[2]) + Math.hypot(...at)) / C;
export const farSide = (at, S) => { const r = Math.hypot(at[0], at[2]) || 1; return [-at[0] / r * (S.edge + 1), 3, -at[2] / r * (S.edge + 1)]; };
export const rocks = () => BUTTES.filter((b) => b.r >= BROAD).map((b) => { const a = b.a * Math.PI / 180, d = b.d - b.r; return [d * Math.cos(a), 20, d * Math.sin(a)]; });
// the soft curve: straight for a small sound, never over 1, and a little lopsided, which is what adds the octave
export const press = (x) => { const lean = 0.35, t = Math.tanh(lean); return (Math.tanh(PRESS * x + lean) - t) / (1 + t); };

export function makeThunder(ctx, scape, S) {
  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; }, filt = (type, hz, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; return n; }, wait = (s) => { const d = ctx.createDelay(8); d.delayTime.value = s; return d; };
  const curve = Float32Array.from({ length: 2049 }, (_, i) => press(i / 1024 - 1)), far = gain(1), dull = filt('lowpass', ROCK_HZ, 0.5); far.connect(dull);
  // the rocks answer for whichever car it is: their way is hundreds of metres, and a car's place in the ring is a few of them
  const back = rocks().map((at) => { const d = wait(backFrom([0, 0, 0], at)), g = gain(ROCK); dull.connect(d); d.connect(g); return { d, g, s: scape.add({ at, out: g, reach: 2 * Math.hypot(...at), share: 0.5 }) }; });
  return {
    car({ at }) {
      const into = gain(1), floor = filt('highpass', 34), low = filt('lowpass', 90), low2 = filt('lowpass', 90, 0.6), push = ctx.createWaveShaper(), still = filt('highpass', 30), top = filt('lowpass', 520, 0.5), out = gain(WEIGHT); push.curve = curve; push.oversample = '2x';
      into.connect(floor); floor.connect(low); low.connect(low2); low2.connect(push); push.connect(still); still.connect(top); top.connect(out);   // (`still` takes out the standing part a lopsided curve leaves)
      const send = gain(1), over = filt('lowpass', RIM_HZ, 0.5), late = wait(backFrom(at, farSide(at, S))), rim = gain(RIM); send.connect(over); over.connect(late); late.connect(rim); send.connect(far);
      const weight = scape.add({ at, out, reach: DEEP_REACH, share: DEEP_HALL }), side = scape.add({ at: farSide(at, S), out: rim, reach: 2 * S.edge, share: 1 }), nodes = [into, floor, low, low2, push, still, top, out, send, over, late, rim];
      return { asks: { band: [low.frequency, low2.frequency], deep: into, swing: SWING, thump: THUMP }, join: (from) => { from.connect(into); from.connect(send); }, move: (p) => weight.move(p, null), remove: () => { weight.remove(); side.remove(); for (const n of nodes) n.disconnect(); } };
    },
    hear: (eye, t = ctx.currentTime) => { const x = Math.min(1, Math.max(0, (Math.hypot(eye[0], eye[2]) - OUT[0]) / (OUT[1] - OUT[0]))); far.gain.setTargetAtTime(1 - x * x * (3 - 2 * x), t, 0.1); },
    dispose: () => { for (const b of back) { b.s.remove(); b.d.disconnect(); b.g.disconnect(); } far.disconnect(); dull.disconnect(); },
  };
}
