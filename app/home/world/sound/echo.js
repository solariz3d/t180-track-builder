// app/home/world/sound/echo.js: THE HUB'S ECHO, made from what is played into it. For the soundscape (sources.js), which sends it every source's sound mixed to
// one channel, and places.js's numbers for where the listener stands.
//
//   makeEcho(sampleRate) -> { set(place), run(inMono, outL, outR) }
//     place     { rt: [s, s, s] at 250, 1000 and 4000 Hz, level, pre: s, bright } (places.js says what each is). A number that is missing or not finite leaves
//               that one as it was. The first set, before any run, holds at once; every later one is reached in about 0.25 s
//     run       Float32Arrays of one length, any length. It writes the echo alone, never the sound itself, and makes no garbage
//   As a worklet it is 'hub-echo': one input (its first channel), one stereo output; port.postMessage(place) sets it, port.postMessage(null) lets the node go.
//
// HOW: eight delay lines fed back through an 8-point Hadamard, which keeps the energy, each losing what its own length should lose in each of the three bands.
// The return is levelled by what the lines hold, so a place that rings longer is not louder for it: `level` alone says how loud a steady sound comes back.
// NO DELAY EVER SLIDES. The lines have one length for every place (their middle is the hall's own mean way between two surfaces, about 13 m), so walking or a
// cut of the camera moves gains only and nothing can bend in pitch. The wait before the echo, `pre`, moves by a fade from one tap to another.
// It imports nothing and registers itself only where there is a registerProcessor, so it loads as a plain file, in a page's worklet or in node.
const LINES = [17.3, 22.9, 28.1, 33.7, 39.1, 45.7, 52.9, 61.3];   // ms, stretched to the next prime number of samples
const THICK = [4.7, 11.9], THICK_G = 0.6;       // ms: two all-pass delays before the lines, so a knock comes back as a wash and not as eight knocks
const BANDS = [250, 1000, 4000], SPLIT = [500, 2000];
const TICK = 32, EASE = 0.05, FADE = 0.12;      // samples between looks at the target; s, each of the ease's two time constants (95 % of the way in 0.24); s, a fade between two taps
const PRE_MAX = 0.6, PRE_STEP = 0.0015;         // s: the longest wait; a change of the wait smaller than this is left
const TINY = 1e-20;

const prime = (n) => { for (n = Math.max(2, Math.ceil(n)); ; n++) { let q = 2; while (q * q <= n && n % q) q++; if (q * q > n) return n; } };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export function makeEcho(sampleRate) {
  const fs = sampleRate; if (!(fs >= 8000)) throw new Error(`makeEcho: not a sample rate (${sampleRate})`);
  const len = LINES.map((ms) => prime(ms * fs / 1000)), line = len.map((n) => new Float32Array(n)), at = new Int32Array(8);
  const thick = THICK.map((ms) => new Float32Array(prime(ms * fs / 1000))), tAt = [0, 0];
  const pole = SPLIT.map((f) => 1 - Math.exp(-2 * Math.PI * f / fs)), [aLow, aTop] = pole;
  // each split filter's answer at the three bands, [real, imaginary]: a line's gain anywhere is gLow A + gMid (B - A) + gTop (1 - B)
  const answer = BANDS.map((f) => pole.map((a) => { const w = 2 * Math.PI * Math.min(f, fs * 0.45) / fs, p = 1 - a, x = 1 - p * Math.cos(w), y = p * Math.sin(w), q = x * x + y * y; return [a * x / q, -a * y / q]; }));
  const size = ([A, B], l, m, h) => Math.hypot(l * A[0] + m * (B[0] - A[0]) + h * (1 - B[0]), l * A[1] + m * (B[1] - A[1]) - h * B[1]);

  // what the sound is made with: 24 gains of the lines (low, mid, top by line), the level out, the top's share out
  const G = 26, want = new Float64Array(G), half = new Float64Array(G), now = new Float64Array(G), by = new Float64Array(G), low = new Float64Array(8), top = new Float64Array(8), v = new Float64Array(8);
  const place = { rt: [0.3, 0.3, 0.3], level: 0, pre: 0, bright: 1 };
  let begun = false, left = 0, tiltL = 0, tiltR = 0;
  const wait = new Float32Array(Math.ceil(PRE_MAX * fs) + 2); let wAt = 0, tapA = 0, tapB = 0, tapTo = 0, fade = 0; const fadeBy = 1 / Math.round(FADE * fs);
  const ease = 1 - Math.exp(-TICK / (EASE * fs));

  function aim() {
    const hold = [0, 0, 0];
    for (let i = 0; i < 8; i++) {
      const t = place.rt.map((rt) => Math.min(0.9999, 10 ** (-3 * len[i] / (rt * fs)))), g = t.slice();
      for (let k = 0; k < 12; k++) for (let b = 0; b < 3; b++) g[b] = clamp(g[b] * t[b] / Math.max(1e-9, size(answer[b], g[0], g[1], g[2])), 0, 0.9999);   // under 1 in all three: it dies away whatever it is given
      for (let b = 0; b < 3; b++) { want[b * 8 + i] = g[b]; hold[b] += t[b] * t[b] / 8; }
    }
    // the top's share: what the lines give of themselves, turned to what was asked
    const ask = place.bright / Math.sqrt((1 - hold[1]) / (1 - hold[2])); let k = ask;
    for (let j = 0; j < 12; j++) k = clamp(k * ask * size(answer[1], 1, 1, k) / Math.max(1e-9, size(answer[2], 1, 1, k)), 0, 4);
    want[24] = place.level * Math.sqrt(1 - hold[1]) / size(answer[1], 1, 1, k) / Math.SQRT2; want[25] = k;
    tapTo = Math.round(Math.max(0, place.pre * fs - len[0]));   // the shortest line is a wait already
    if (!begun) { half.set(want); now.set(want); by.fill(0); tapA = tapB = tapTo; }
  }
  function set(p) {
    if (!p) return; const ok = Number.isFinite;
    if (p.rt) for (let b = 0; b < 3; b++) if (ok(p.rt[b])) place.rt[b] = clamp(p.rt[b], 0.05, 10);
    if (ok(p.level)) place.level = clamp(p.level, 0, 2); if (ok(p.pre)) place.pre = clamp(p.pre, 0, PRE_MAX); if (ok(p.bright)) place.bright = clamp(p.bright, 0, 4);
    aim();
  }
  function tick() {
    for (let i = 0; i < G; i++) { half[i] += (want[i] - half[i]) * ease; by[i] = (half[i] - now[i]) * ease / TICK; }   // eased twice, so a move sets off gently too: eased once, its first corner could be heard
    for (let i = 0; i < 8; i++) { if (Math.abs(low[i]) < TINY) low[i] = 0; if (Math.abs(top[i]) < TINY) top[i] = 0; }
    if (Math.abs(tiltL) < TINY) tiltL = 0; if (Math.abs(tiltR) < TINY) tiltR = 0;
    if (fade === 0 && Math.abs(tapTo - tapA) > PRE_STEP * fs) { tapB = tapTo; fade = fadeBy; }
    left = TICK;
  }
  function run(inMono, outL, outR) {
    begun = true; const n = inMono.length, W = wait.length, T0 = thick[0], T1 = thick[1];
    for (let s = 0; s < n; s++) {
      if (left === 0) tick(); left--;
      for (let i = 0; i < G; i++) now[i] += by[i];
      let x = inMono[s]; if (!(x > -1e6 && x < 1e6)) x = 0;         // a sound that is not a number is no sound
      wait[wAt] = x; let a = wAt - tapA; if (a < 0) a += W; x = wait[a];
      if (fade > 0) { let b = wAt - tapB; if (b < 0) b += W; const c = fade * fade * (3 - 2 * fade); x += (wait[b] - x) * c; fade += fadeBy; if (fade >= 1) { fade = 0; tapA = tapB; } }
      if (++wAt === W) wAt = 0;
      let d = T0[tAt[0]], q = x - THICK_G * d; T0[tAt[0]] = q < TINY && q > -TINY ? 0 : q; if (++tAt[0] === T0.length) tAt[0] = 0; x = d + THICK_G * q;
      d = T1[tAt[1]]; q = x - THICK_G * d; T1[tAt[1]] = q < TINY && q > -TINY ? 0 : q; if (++tAt[1] === T1.length) tAt[1] = 0; x = (d + THICK_G * q) * 0.35355339059327373;
      for (let i = 0; i < 8; i++) { const y = line[i][at[i]]; low[i] += aLow * (y - low[i]); top[i] += aTop * (y - top[i]); v[i] = y; }
      const l = (v[0] - v[1] + v[2] - v[3] + v[4] - v[5] + v[6] - v[7]) * now[24], r = (v[0] + v[1] - v[2] - v[3] + v[4] + v[5] - v[6] - v[7]) * now[24], k = now[25];
      tiltL += aTop * (l - tiltL); tiltR += aTop * (r - tiltR); outL[s] = tiltL + (l - tiltL) * k; outR[s] = tiltR + (r - tiltR) * k;
      for (let i = 0; i < 8; i++) v[i] = now[i] * low[i] + now[8 + i] * (top[i] - low[i]) + now[16 + i] * (v[i] - top[i]);
      for (let h = 1; h < 8; h <<= 1) for (let i = 0; i < 8; i++) if (!(i & h)) { const p = v[i], m = v[i | h]; v[i] = p + m; v[i | h] = p - m; }
      for (let i = 0; i < 8; i++) { const y = v[i] * 0.35355339059327373 + x; line[i][at[i]] = y < TINY && y > -TINY ? 0 : y; if (++at[i] === len[i]) at[i] = 0; }
    }
  }
  aim();
  return { set, run };
}

if (typeof registerProcessor === 'function') {
  registerProcessor('hub-echo', class extends AudioWorkletProcessor {
    constructor() { super(); this.echo = makeEcho(globalThis.sampleRate); this.on = true; this.none = new Float32Array(128); this.spare = new Float32Array(128);
      this.port.onmessage = (e) => { if (e.data === null) this.on = false; else this.echo.set(e.data); }; }
    process(inputs, outputs) { const [l, r] = outputs[0], n = l.length; if (this.none.length < n) { this.none = new Float32Array(n); this.spare = new Float32Array(n); }
      this.echo.run((inputs[0] && inputs[0][0]) || this.none.subarray(0, n), l, r || this.spare.subarray(0, n)); return this.on; }
  });
}
