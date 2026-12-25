// app/home/world/sound/made.js: THE VOICE OF A CAR THAT RUNS LIKE AN ELECTRIC MOTOR, made here and not read from its bank: what the bank holds for it is an engine with cylinders, and
// turbine loops it shares with a jet. For voice.js. No file, no DOM: node --test app/test/hub-sound-cars.test.js.
//
//   electricVoice(says) -> a voice, in voice.js's own shape, with nothing in `layers`: all of it runs over its shaft's own revs
//
// WHAT IT IS MADE OF. A motor hums at whole multiples of its shaft's speed. In the ones people measured the 48th and the 24th are heard most, the 8th under them. All here are multiples of
// the 8th, so nothing in it repeats slower than 160 times a second even at rest, and no beat is heard. With them the rush of the air it moves, and thin and steady the tone of what feeds
// it, which does not climb and so tells the ear that the rest does. How loud each stands to the others is a guess.
import { planOf, idleOf } from './start.js';

const FREQ = 44100, LONG = 4, ROOT = 6000;   // s of each loop, whole turns of the shaft at ROOT revs, so it meets itself with no seam
const tone = (parts) => { const out = new Float32Array(FREQ * LONG), rev = 2 * Math.PI * ROOT / 60 / FREQ; for (const [order, share] of parts) for (let i = 0; i < out.length; i++) out[i] += share * Math.sin(order * rev * i + 0.5 * Math.sin(2 * Math.PI * i / out.length) + order); return out; };
const steady = (hz) => Float32Array.from({ length: FREQ * LONG }, (_, i) => Math.sin(2 * Math.PI * hz * i / FREQ));
// noise between two pitches, the same each time; run through its filter twice, so its end knows its beginning
function rush(low, high) {
  let s = 7; const n = FREQ * LONG, white = Float32Array.from({ length: n }, () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1), out = new Float32Array(n), k = 1 - Math.exp(-2 * Math.PI * high / FREQ), h = 1 - Math.exp(-2 * Math.PI * low / FREQ); let a = 0, b = 0, c = 0, all = 0;
  for (let i = 0; i < 2 * n; i++) { a += (white[i % n] - a) * k; b += (a - b) * k; c += (b - c) * h; out[i % n] = b - c; } for (const v of out) all += v * v / n; const g = 0.25 / Math.sqrt(all); return out.map((v) => v * g);
}
const layer = (sample, root, rpm, throttle) => ({ sample, over: 'rpm', from: 0, to: 30000, gainDb: 0, curves: [{ over: 'rpm', points: rpm }, { over: 'throttle', points: throttle }], root, loop: true });

export function electricVoice(says) {
  const top = says.limit, idle = idleOf('electric', top), at = (points) => points.map(([x, v]) => [x * top, v]);
  const made = [
    [tone([[8, 0.5], [16, 0.12]]), ROOT, [[0, 0], [0.05, 0.35], [0.4, 0.8], [1, 0.75]], [[0, 0.55], [1, 1]]],          // the hum under it
    [tone([[24, 0.42], [48, 0.12]]), ROOT, [[0, 0], [0.05, 0.12], [0.3, 0.5], [0.75, 0.8], [1, 0.62]], [[0, 0.35], [1, 1]]],   // the whine; a little less where it is highest
    [rush(250, 2600), 9000, [[0, 0], [0.1, 0.05], [0.5, 0.35], [1, 1]], [[0, 0.6], [1, 1]]],
    [steady(5200), null, [[0, 0], [0.03, 0.02], [1, 0.03]], [[0, 0.3], [1, 1]]],
  ];
  return { layers: [], spool: made.map(([, root, rpm, throttle], k) => layer(-101 - k, root, at(rpm), throttle)), range: { idle, top }, plan: planOf({ idle, spool: true, says }), pops: {}, ticks: [],
    pcm: made.map(([data], k) => ({ index: -101 - k, freq: FREQ, data })), told: [...says.told, 'it runs like an electric motor: its sound is made, and nothing of its bank is played'] };
}
