// app/home/world/sound/places.js: HOW THE HUB ANSWERS A SOUND, by where one stands in it. For the soundscape, which asks it as the listener moves and hands
// the answer to echo.js. No three.js, no DOM, no import; it takes hub/sizes.js's S as it is given.
//
//   placeAt([x, y, z], S) -> { rt: [s, s, s], level, pre, bright }          y: the ear's height, not the feet's
//     rt       seconds to fall 60 dB at 250, 1000 and 4000 Hz: three times what the first 20 dB take, since here an echo falls fast first and slowly after
//     level    the echo of a steady sound at 1000 Hz, against the same sound heard straight from 1 m away (a plain factor)
//     pre      seconds from the sound itself to the echo's beginning
//     bright   the echo's level at 4000 Hz against 1000 Hz (a plain factor)
//   S.hall, where there is one (hub/speakers_plan.js withHall): the protos' hall behind the hub, a place of its own
//   The sound's own first bounce off the ground is not in it: that belongs to the source.
//
// WHERE THE NUMBERS ARE FROM. Rays walked through hubSizes(1), (14) and (30): the floor, the slab, columns, ramp, rims, both rings and the solar panels, with
// the edge and the opening letting sound out. The usual sum (0.161 x volume / what is taken up) gives the hall's late fall to a few per cent at all three
// sizes, so it stays below as `usual`; but it has one answer for every place. The rays part from it in this: the first 20 dB fall sooner, the more so in a
// bigger hall; the echo close to its source is twice (6 dB) the sum's level under the slab; and the ramp, the roof and the sand each have their own.
// The tables are the rays' answers at the places named, joined by straight lines: values meet everywhere, so nothing steps.
// NOT MEASURED: the angle round the hub (it is taken as round), a camera high over the sand, cars and blades, sound bending round an edge.
//
// The share of sound rough concrete takes up at the three bands, as published tables have it (DataKustik, absorption data, masonry walls), and what air takes in
// 1 km, dB, by ISO 9613-1 at 20 degrees and 50 % damp (dry desert air takes more of the top: about 110 at 4000 Hz). How much each surface scatters is a GUESS.
const CONCRETE = [0.03, 0.03, 0.07], AIR = [1.3, 4.7, 29];
const C = 343, DEEP = 0.6;                      // m/s; s, the longest wait given

const smooth = (x, a, b) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const read = (x, X, Y) => { let i = 1; const n = X.length; if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; while (x > X[i]) i++; return mix(Y[i - 1], Y[i], (x - X[i - 1]) / (X[i] - X[i - 1])); };

// on the ground, from the middle out: m from the centre, then the ring of cars, then m from the room's edge. The slab ends about there and the rim 7 m on
const IN = [4, 7, 10, 16.2, 24], OUT = [-11, -3, 2, 9, 15, 30, 60, 110, 230];
const LOW = {
  dB:     [-20.3, -20.3, -17.6, -14.3, -12.6, -13.3, -13.3, -12.9, -13.8, -20.8, -29.5, -39.8, -47.5, -53, -62],
  rt:     [0.82, 0.88, 0.9, 0.92, 0.93, 1, 0.98, 0.92, 0.78, 0.72, 0.97, 1.07, 1.15, 1.15, 1.15],               // of the hall's
  top:    [1.04, 1.02, 1, 0.98, 0.97, 1, 0.98, 0.92, 0.77, 0.67, 1.07, 1.4, 1.5, 1.5, 1.5],                      // the same at 4000 Hz
  bright: [0.91, 0.91, 0.91, 0.91, 0.87, 0.84, 0.845, 0.85, 0.82, 0.82, 0.78, 0.74, 0.61, 0.5, 0.35],
  pre:    [0.042, 0.022, 0.008, 0.01, 0.008, 0.026, 0.026, 0.014, 0.004, 0.018, 0.046, 0.134, 0.314, DEEP, DEEP] };
// in the opening and on the ramp, by the ear's height: how much of the hall is still in the fall, and dB over the ground's
const RISE = [1.6, 3.1, 4.7, 6.3, 8, 9.45, 12], RISE_HALL = [0.9, 0.61, 0.44, 0.17, 0, 0.15, 0.7], RISE_DB = [0, 0, 0, 0, 1, 0.8, -2], RISE_TOP = [0.91, 0.915, 0.92, 0.935, 0.97, 0.94, 0.9];
const RAMP = [0.48, 0.48, 0.44];                // s: the ramp's own fall, under the open sky beside its walls
// up on the roof: what the planter wall sends back by m from it, what the upper ring does by m inside it, and the fall under the ring and out on the terrace
const WALL_M = [2.4, 8.4, 27], WALL_DB = [-18, -25, -39], RING_M = [0, 6, 25], RING_DB = [-14, -26, -38], EDGE_M = [-12, -7.5, -3, 0.9], EDGE_DB = [-14, -11.4, -13, -16.5], EDGE_RT = [0.58, 0.56, 0.53, 0.48];
// the protos' hall: a roof on pillars, open all round and in the middle. NOT walked by rays: chosen, so that its echo is half as long as the hub's and less than half as loud. Over the bridge the hub's gives way to it
const HALL = { dB: -21, rt: [0.85, 0.8, 0.6], bright: 0.85, pre: 0.012 }, INTO = [2, 14];   // m out from its floor's edge: all of it, none of it
// high over all of it, by m over an ear on the roof
const AIR_M = [0, 6, 12, 25, 50, 100, 300], AIR_DB = [-17, -21, -27, -34, -41, -48, -60], AIR_RT = [0.8, 0.9, 0.75];

// the usual sum for the hall: seconds in the three bands
const kept = new WeakMap();
export function usual(S) {
  let u = kept.get(S); if (u) return u;
  const R = S.edge, plan = Math.PI * R * R, hole = Math.PI * S.openR ** 2, V = plan * S.ceil;
  u = CONCRETE.map((a, b) => 0.161 * V / ((2 * plan - hole + S.columns.length * 2 * Math.PI * 0.45 * S.ceil) * a + hole + 2 * Math.PI * R * S.ceil + 4 * V * AIR[b] / 4343));
  kept.set(S, u); return u;
}
// the hall's fall at the ring of cars: the usual sum bent to the rays, which lose the first 20 dB sooner, the more so in a bigger hall
const FIT = [[1.02, 0.704], [0.974, 0.715], [0.868, 0.52]];
const knots = new WeakMap(), halls = new WeakMap();
const hallOf = (S) => { let h = halls.get(S); if (!h) halls.set(S, h = usual(S).map((t, b) => FIT[b][0] * t ** FIT[b][1])); return h; };
const knotsOf = (S) => { let k = knots.get(S); if (!k) knots.set(S, k = [...IN, S.rr, ...OUT.map((m) => S.edge + m)]); return k; };

export function placeAt(at, S) {
  const r = Math.hypot(at[0], at[2]), y = at[1], e = S.edge, H = hallOf(S), K = knotsOf(S), ear = S.deckY + 1.6, over = Math.max(0, y - ear);
  // out past the rim one is as far off as the straight way back to it, up as well as out
  const far = Math.min(r, e + 7) + Math.hypot(Math.max(0, r - e - 7), Math.max(0, y - S.lower.y0 - S.lower.h) * smooth(r, e + 2, e + 7));
  let dB = read(far, K, LOW.dB), bright = read(far, K, LOW.bright), pre = read(far, K, LOW.pre);
  const f = read(far, K, LOW.rt), rt = [Math.log(H[0] * f), Math.log(H[1] * f), Math.log(H[2] * read(far, K, LOW.top))];
  const into = (w, d, t0, t1, t2, b, p) => { if (w <= 0) return; dB = mix(dB, d, w); rt[0] = mix(rt[0], Math.log(t0), w); rt[1] = mix(rt[1], Math.log(t1), w); rt[2] = mix(rt[2], Math.log(t2), w); bright = mix(bright, b, w); pre = mix(pre, p, w); };

  const inside = 1 - smooth(r, e + 2, e + 14), up = smooth(y, mix(S.ceil - 0.5, 3, smooth(r, e + 2, e + 7)), S.deckY + 1) * inside;   // over the slab, and not yet out past the rim
  if (up > 0) {
    const x = r - e, s = Math.max(0, r - S.openR - 1.6), u = Math.max(0, -12 - x);
    const d = 10 * Math.log10(10 ** (read(s, WALL_M, WALL_DB) / 10) + 10 ** ((x < -12 ? read(u, RING_M, RING_DB) : read(x, EDGE_M, EDGE_DB)) / 10));
    const q = Math.min(1, Math.max(0, (-18 - d) / 17)), hall = q * (2 - q), t = read(x, EDGE_M, EDGE_RT);   // far from both, what is left is the hall's sound out of the opening
    const to = (a, b) => a * (0.68 * b / a) ** hall; into(up, d, to(t, H[0]), to(t, H[1]), to(0.9 * t, H[2]), 0.92, x < -12 ? Math.min(2 * s, 2 * u + 1.5) / C : read(x, EDGE_M, [0.0044, 0.004, 0.006, 0.014]));
  }
  const hole = 1 - smooth(r, S.openR - 1.5, S.openR + 3.5);
  if (hole > 0) {
    const g = Math.min(far, 24), v = mix(0.87, read(y, RISE, RISE_HALL), smooth(r, 8, 13)), t = (b) => mix(RAMP[b], H[b], v);
    into(hole, read(g, K, LOW.dB) + read(y, RISE, RISE_DB), t(0), t(1), t(2), read(y, RISE, RISE_TOP), mix(read(g, K, LOW.pre), 0.03, smooth(y, 9.5, 14)));
  }
  if (over > 0) { dB = mix(dB, read(over, AIR_M, AIR_DB), smooth(over, 0, 12) * inside);   // the level first; how it falls is still the roof's 6 m up
    into(smooth(over, 6, 12) * inside, dB, ...AIR_RT, 0.89, Math.min(DEEP, 0.058 + 2 * Math.max(0, over - 12) / C)); }
  if (S.hall) { const h = S.hall; into((1 - smooth(Math.hypot(at[0] - h.x, at[2] - h.z), h.r + INTO[0], h.r + INTO[1])) * (1 - smooth(y, h.under, h.under + 6)), HALL.dB, ...HALL.rt, HALL.bright, HALL.pre); }
  return { rt: rt.map(Math.exp), level: 10 ** (dB / 20), pre, bright };
}
