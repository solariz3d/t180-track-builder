// flight.js: the car in the air, fitted on his own flights, for an AI driver and for the builder's jump window. A SIDECAR to
// jumps.js: nothing in the checker or the export calls it yet, and jumps.js's rule (a point falling at 3.2 and 6.3 g) is
// unchanged. D693 P5; the fit, the held-out checks and every registered line are in the room's hand-back p-d693-p5-C.
//
// THE MODEL. A point with an attitude. Per unit mass, with s = |v| / vrefMps and alpha = path pitch − body pitch (degrees,
// + = the nose under the path):
//   along the body's down:     Fn = s²·(k0 + k1·alpha)          g
//   along the body's forward:  Ft = thrustG·gas(t − lagS) + forwardG·s²   g
// plus gravity. The body's pitch is the path's minus alpha, and alpha is an INPUT (a number held, or a function of time):
// the attitude is the driver's to set, and the lip's own pitch law could not be fitted (below).
//
// THE FIT (equation error, frame by frame in the air, 15 ms frames): his three flights with no jack on the N2-3 lap, #3, #5
// and #6 (550-598 km/h horizontal; one of them a 76 m drop). The normal law is the strong part: on #6 at −25° it gives the
// horizontal deceleration to 0.01 g, which only a force along the body's normal does. forwardG is the residual along the
// body with the gas off; inferred: the axle line the body pitch is read from is not the aero's reference line, so a
// share of the normal force reads as forward.
//
// HELD OUT (never fitted): his seven TH passes (all jacked), N2-3's other five flights, L-S4's eight passes and L-S2's ten
// samples. With his measured attitude as the input, the time to come down to his landing height is within ±0.012 s on all
// seven TH passes; L-S4 comes down 0.03-0.10 s early (the law is about 0.3 g heavy there); L-S2's fall is within
// ±0.15 g on 8 of 10 samples and +0.01 g on average. The registered lines and their scores are in the hand-back.
//
// NOT MODELLED, each named: (1) the lip's pitch law. Fitted two ways it disagreed 5× in stiffness, and the nose leaves at
// −28 to −32°/s on N2-3's plain lips, −50°/s on L-S4 and +6°/s on a jacked N2-3 lip; three flights do not pin it. (2) The
// brake in the air: no fit flight has it. (3) Yaw. (4) A jack push that goes on past the lip (N2-3 #7 rises 1.5 m/s after
// its lip): the kick is taken as finished at the lip, as P's read of TH found it. (5) The shape of his attitude through
// the flight: held at one attitude, a flight comes down at his air time but tops out higher (N2-3 #3: 11.3 m against his
// 10.1 m), because he flies nose-down early and nose-up late. The window holds one attitude.
'use strict';
const { G, MACH6 } = require('./limits.js');

const FLIGHT = Object.freeze({
  vrefMps: 150,
  k0: 2.254,          // g at 150 m/s with the nose on the path
  k1: 0.350,          // g per degree of nose under the path, at 150 m/s
  thrustG: 0.342,     // the jets at full gas, along the body
  forwardG: 0.182,    // the residual along the body at 150 m/s (see the header)
  lagS: 0.1,          // the gas acts this long after the pedal (the fit's best of 0-0.2 s)
  // his equivalent held attitude (the constant alpha that brings each flight down at his air time from his lip state), over
  // his flights with no brake in the air: 1.77° (TH, 08-27) to 5.81° (L-S4, online 260 s); N2-3 #7 left out (its push
  // goes on past the lip). The jump window lands the car for an attitude in this band.
  alphaBand: Object.freeze([1.8, 5.8]),
  // the jack's kick beyond the ramp at the lip, as P's kickdetect reads it: TH 4.84-6.93 m/s, N2-3 4.84-9.43 m/s
  kickObservedMps: Object.freeze([4.84, 9.43]),
  // the lip speeds (km/h, horizontal) of the flights the model was fitted on or checked against: L-S4's slowest to N2-3's
  // fastest. Outside them the model is extrapolated; at high speed its path tends to one arc (the normal force grows with v²).
  checkedKmh: Object.freeze([386, 606]),
});

// Ruled 12:3x (c′) and (d): a turn within ~150 m of touch-down is landed with the nose yawed toward it; brake in the air when
// the next turn is within ~100 m of touch-down.
const YAW_WITHIN_M = 150, BRAKE_WITHIN_M = 100;

const rad = Math.PI / 180;

/** The fall in g with the path and the body level: 1 + (v/vref)²·(k0 + k1·alpha). */
function fallG(v, alpha, C = FLIGHT) { return 1 + (v / C.vrefMps) ** 2 * (C.k0 + C.k1 * alpha); }

/** The lip state: the ramp's speed v (m/s) at thetaRad, plus the jack's kick (m/s, upward, finished at the lip). */
function lipState({ v, thetaRad, kick = 0 }) {
  if (!(v > 0)) throw new Error(`lipState: the take-off speed must be positive, got ${v}`);
  if (!Number.isFinite(thetaRad)) throw new Error(`lipState: the ramp angle must be a number, got ${thetaRad}`);
  if (!(kick >= 0)) throw new Error(`lipState: the kick must be 0 or more, got ${kick}`);
  return { vh: v * Math.cos(thetaRad), vy: v * Math.sin(thetaRad) + kick };
}

/** The acceleration (m/s²) of the car moving at (vx, vy) with the nose alpha degrees under the path and the gas at gas (0 to 1). */
function accel({ vx, vy, alpha, gas = 0 }, C = FLIGHT) {
  const v = Math.hypot(vx, vy), s2 = (v / C.vrefMps) ** 2, th = Math.atan2(vy, vx) - alpha * rad;
  const Fn = s2 * (C.k0 + C.k1 * alpha), Ft = C.thrustG * gas + C.forwardG * s2;
  return { ax: G * (Fn * Math.sin(th) + Ft * Math.cos(th)), ay: G * (-Fn * Math.cos(th) + Ft * Math.sin(th)) - G };
}

function roadY(road, x) {
  for (let i = 1; i < road.length; i++) if (x <= road[i].x) { const a = road[i - 1], b = road[i]; return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x); }
  return null;
}

/**
 * Fly from the lip (horizontal speed vh, vertical speed vy, m/s; the lip at x = 0, y = 0) at attitude alpha (degrees, or a
 * function of t), with gas (a function of t, 0 to 1; none by default). `landingRoad` is [{ x, y }] in order from the landing
 * lip, as in jumps.js. Returns { clear, touchdown, top }:
 *  · clear      the flight is at or above the landing lip when it gets there
 *  · touchdown  { t, x, vh, vy, bodyDeg } where it first comes down onto the road given; null if it falls short of the lip
 *               or carries past the road's end
 *  · top        the highest point over the lip, m
 */
function fly({ vh, vy, alpha, gas = null, landingRoad, constants = FLIGHT, h = 0.002, tMax = 8 }) {
  if (!(vh > 0)) throw new Error(`fly: the horizontal speed must be positive, got ${vh}`);
  if (!Number.isFinite(vy)) throw new Error(`fly: the vertical speed must be a number, got ${vy}`);
  const alphaAt = typeof alpha === 'function' ? alpha : () => alpha;
  if (!Number.isFinite(alphaAt(0))) throw new Error(`fly: the attitude must be a number of degrees, got ${alpha}`);
  if (!Array.isArray(landingRoad) || landingRoad.length < 2) throw new Error('fly: the landing road needs at least two points');
  const C = constants, gasAt = gas || (() => 0), D = landingRoad[0].x;
  const acc = (s, t) => accel({ vx: s.vx, vy: s.vy, alpha: alphaAt(t), gas: t - C.lagS >= 0 ? gasAt(t - C.lagS) : 0 }, C);
  const step = (s, t) => {
    const d = (q, tt) => { const a = acc(q, tt); return [q.vx, q.vy, a.ax, a.ay]; };
    const at = (q, k, f) => ({ x: q.x + k[0] * f, y: q.y + k[1] * f, vx: q.vx + k[2] * f, vy: q.vy + k[3] * f });
    const k1 = d(s, t), k2 = d(at(s, k1, h / 2), t + h / 2), k3 = d(at(s, k2, h / 2), t + h / 2), k4 = d(at(s, k3, h), t + h);
    const m = (i) => (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6;
    return { x: s.x + h * m(0), y: s.y + h * m(1), vx: s.vx + h * m(2), vy: s.vy + h * m(3) };
  };
  let s = { x: 0, y: 0, vx: vh, vy }, t = 0, top = 0, clear = null;
  while (t < tMax) {
    const n = step(s, t);
    if (clear === null && n.x >= D) {
      const u = (D - s.x) / (n.x - s.x), yD = s.y + u * (n.y - s.y);
      clear = yD >= landingRoad[0].y;
      if (!clear) return { clear, touchdown: null, top };
    }
    if (clear) {
      const ry = roadY(landingRoad, n.x);
      if (ry === null) return { clear, touchdown: null, top };   // carried past the road given
      if (n.y <= ry) {
        const ps = Math.max(D, s.x), py = s.y - (roadY(landingRoad, ps) ?? landingRoad[0].y), ny = n.y - ry, u = py === ny ? 1 : py / (py - ny);
        const tt = t + u * h, vy1 = s.vy + u * (n.vy - s.vy), vh1 = s.vx + u * (n.vx - s.vx);
        return { clear, top, touchdown: { t: tt, x: s.x + u * (n.x - s.x), vh: vh1, vy: vy1, bodyDeg: Math.atan2(vy1, vh1) / rad - alphaAt(tt) } };
      }
    }
    s = n; t += h; top = Math.max(top, s.y);
  }
  return { clear: !!clear, touchdown: null, top };
}

/**
 * The jump window from this model: the take-off speeds (m/s, along the ramp at thetaRad) at which the car, kicked by `kick` at
 * the lip and held at an attitude in `band`, comes down on `landingRoad` (which starts at the landing lip, D ahead and dh
 * above). Returns { reachable, robust, why }:
 *  · reachable  { min, max }: some attitude in the band lands it (the driver chooses the attitude); null if none does
 *  · robust     { min, max }: every attitude in the band lands it (the attitude is not trusted); null if none does
 * The band is sampled at `samples` attitudes; each attitude's window is found on a 1 m/s scan up to the car's top speed, then
 * bisected to 0.01 m/s. `beyondChecked` is true when the reachable window reaches outside FLIGHT.checkedKmh.
 */
function jumpWindow({ D, dh, thetaRad, landingRoad, kick = 0, band = FLIGHT.alphaBand, samples = 5, vLo = 20, vHi = MACH6.vmaxKmh / 3.6, constants = FLIGHT }) {
  if (!(D > 0)) throw new Error(`jumpWindow: the gap must be positive, got ${D}`);
  if (!(Array.isArray(landingRoad) && landingRoad.length >= 2)) throw new Error('jumpWindow: the landing road needs at least two points');
  if (Math.abs(landingRoad[0].x - D) > 1e-6 || Math.abs(landingRoad[0].y - dh) > 1e-6) throw new Error('jumpWindow: the landing road must start at the landing lip (D, dh)');
  const lands = (v, a) => fly({ ...lipState({ v, thetaRad, kick }), alpha: a, landingRoad, constants, h: 0.004 }).touchdown !== null;
  const edge = (a, lo, hi, want) => { for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (lands(m, a) === want) hi = m; else lo = m; } return hi; };
  const alphas = Array.from({ length: samples }, (_, i) => band[0] + (band[1] - band[0]) * i / Math.max(1, samples - 1));
  const per = alphas.map((a) => {
    let first = null, last = null;
    for (let v = vLo; v <= vHi; v += 1) if (lands(v, a)) { if (first === null) first = v; last = v; } else if (first !== null) break;
    if (first === null) return null;
    return { min: first > vLo ? edge(a, first - 1, first, true) : first, max: last + 1 <= vHi ? edge(a, Math.min(last + 1, vHi), last, true) : (lands(vHi, a) ? vHi : last) };
  });
  const got = per.filter(Boolean);
  const reachable = got.length ? { min: Math.min(...got.map((w) => w.min)), max: Math.max(...got.map((w) => w.max)) } : null;
  let robust = null;
  if (got.length === per.length) { const min = Math.max(...got.map((w) => w.min)), max = Math.min(...got.map((w) => w.max)); if (min < max) robust = { min, max }; }
  const why = !reachable ? 'no take-off speed lands on the landing road at any attitude in the band'
    : !robust ? 'no take-off speed lands on the landing road at every attitude in the band' : null;
  const beyondChecked = !!reachable && (reachable.min * 3.6 < constants.checkedKmh[0] || reachable.max * 3.6 > constants.checkedKmh[1]);
  return { reachable, robust, why, beyondChecked, perAttitude: alphas.map((a, i) => ({ alpha: a, window: per[i] })) };
}

/** The plan in the air from the next turn after touch-down (m along the road; null when there is none) and its side. */
function airPlan({ turnAfterTouchdownM, turnDir }) {
  if (turnAfterTouchdownM == null) return { yaw: null, brakeInAir: false };
  if (!(Number.isFinite(turnAfterTouchdownM) && turnAfterTouchdownM >= 0)) throw new Error(`airPlan: the turn's distance must be 0 or more, got ${turnAfterTouchdownM}`);
  if (turnDir !== 'left' && turnDir !== 'right') throw new Error(`airPlan: the turn's side must be 'left' or 'right', got ${turnDir}`);
  return { yaw: turnAfterTouchdownM <= YAW_WITHIN_M ? turnDir : null, brakeInAir: turnAfterTouchdownM <= BRAKE_WITHIN_M };
}

module.exports = { FLIGHT, YAW_WITHIN_M, BRAKE_WITHIN_M, fallG, accel, lipState, fly, jumpWindow, airPlan };
