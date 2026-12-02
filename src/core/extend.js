// extend.js: grow the track from its open end (the spec's GO §2). The new piece's channels START at the previous piece's
// end value and slope and CONTINUE it (ref 09 §2: v + m·s), so with no handle touched a circle stays a circle and a
// clothoid stays a clothoid (L264: one exception, the WIDTH: with no target, at a head where it is still changing, it is brought to rest at the head's width, holdW
// below; and the height and sideways offsets h and l, which only Sculpt gives a slope, the same way: holdO below). A handle sets a TARGET for one channel, reached over a transition by a blend
// (1 − S(u))·cont(s) + S(u)·T. For the ROUTE channels (kh, kv, w, r, …) S is the Bloss cubic 3u² − 2u³ (ref 02 §4, ref 09 §2): zero slope change at
// both ends. For the CROSS-SECTION channels the car's wheels ride on (the bank phi, the cup c, the edges e and er) S is the C2 quintic 6u⁵ − 15u⁴ + 10u³
// (since 2026-10-25): zero slope AND zero curvature at both ends. The cubic's curvature is 6·Δ/L² at its ends, so under a wheel 8.4 m out a bank of 30° over
// 100 m arrived with a vertical-curvature step of 15 °/100 m (1.8 g at 300 km/h) at both of its joints, the bump the user felt on TEST 10 at every bank, cup and
// edge joint; the quintic arrives with none (test/core_joint_c2.test.js). Its price: the quintic peaks at 1.875·Δ/L against the cubic's 1.5·Δ/L mid-ramp, so
// a roll sized for the roll-rate amber is longer (finish.js ROLL_PEAK_OVER_MEAN).
//
//   extend(doc, { length, transition, targets: { kh, kv, phi, w, r, c, e, s, t }, family, knotM, grip })  -> a new document, one piece longer
// roomSearch: false asks a flowing bank (bankShape 'flow') only whether it lays: a refusal names its mark and searches no room (the panel while a drag runs); left out, as before.
// grip: the new piece's grip, a whole percent 50..150; left out, it is the last road piece's (the road keeps its surface until it is changed), 100 on an empty track.
// second: { phi: { from, target } } (L135, the keeper 2026-11-04: "there is another mark towards the end you can bank again ... instead of having to place it, then flatten it
// with the next piece"): the bank banks AGAIN inside the piece. Over [from, length] it goes from the first target to `target` (rad, absolute) with the bank's own shape (the
// same bankShape the first ramp uses), C2 at `from` and ending with slope 0, so the next piece continues as today. `from` is at or after the first ramp's end and before the
// piece's end; when the first bank eases over the whole piece it keeps that ramp and the second is ADDED on top from `from` (D642; until then it was laid over [0, from]). Bank only for now: any other channel is refused (BAD_TARGET); a `from`
// out of range, or a second bank with no first bank target, is refused (BAD_SECOND). Left out, nothing moves (the bytes are today's). See secondRamp.
//
// (ref 09 §10): e (the EDGE angle, degrees >= 0) and s (where the outer zone starts, 0.5 to 0.95 of the half-width) give a piece an edge; t (the TUBE sweep, degrees 0 to 360)
// makes it a tube. A piece is a cup OR a tube (c and t together are refused, BAD_TARGET); a target c after a tube, or t after a cup, switches the kind, starting at the edge the
// previous piece renders. A piece after an edge piece stays an edge piece while its edge is still active (e or its slope not 0), so "turning the edge off" is a target e = 0.
//
// `transition` is a number (metres, one for every channel, as ever) OR a per-channel map { w: 20, phi: 'start', … }: a channel missing from the
// map uses the piece's length; a value 'start' is the SHORT RAMP AT THE START, startRampM(length, knotM) = the first knot span (≤ 20 m, or the whole
// piece if shorter). A channel with a short ramp reaches its target inside it and HOLDS it for the rest of the piece (the whole piece at the new width,
// with no jump: a later piece's joint is C1). See rampKnots and rampControl for how a short ramp is kept from ringing.
//
// `targets` are ABSOLUTE channel values: kh and kv in rad/m (+ = left, + = nosing up), phi in rad (+ = left side up), w in
// m, r in °/m, c (the CUP) in degrees, 0 to 150. A channel with no target continues. A piece is a CUP piece when a c target is
// given, or when it is extended after a cup piece (the cup then continues like any channel); otherwise it is a LEGACY piece, rendered by
// the old profileAt, unchanged. The first piece of a track takes a cup with first: { c }; a cup that follows a legacy piece starts at the
// edge that piece renders (D.pieceEnd), held. The fit of a short transition can ring past its target (measured: 174.65° for a 150° target
// over 10 m), so the cup's control points are clamped to [0, 150] after the fit: the document never holds a cup outside that range. `transition` (m, default the piece's length) is where each target is
// reached; past it the channel holds the target. On an EMPTY track the first piece starts from `first` (default: level,
// straight, the family's measured width and rate, src/geom/fonts.js), since there is nothing to continue. AFTER A BARE FLIGHT (D677 C1) the landing's
// cross-section starts from `first` the same way (w, c, e, er and s only: landingStart); it still starts level at the flight's bank, and a blank carries the take-off's.
'use strict';

const D = require('./document.js');
const { basis, denseSolve } = require('../../tools/piecewise.cjs');
const { WIDTHS, RATES } = require('../geom/fonts.js');

const bloss = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));   // ref 02 §4, IFC-BLOSS: the route channels' blend (C1 at its ends: S″(0) = 6, S″(1) = −6)
const smoother = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (u * (6 * u - 15) + 10));   // 6u⁵ − 15u⁴ + 10u³ (Perlin's smootherstep): S′ = S″ = 0 at both ends, C2
/**
 * THE BANK'S ROUNDED-LINEAR RAMP (the user, 2026-10-28 15:18 and 15:31, a 100 m piece banking 54° after a straight: "start banking where the red circle is at the start of the
 * next piece vs where it does further down"; "i just want the banking to be more smooth without that bump for shorter turns"). The quintic's S′(0) = S″(0) = 0 makes a ramp's first
 * fifth nearly flat and its middle steep: on his piece 0.46° at 10 m, 2.9° at 20 m, then 1.01 °/m at 50 m. Rounded-linear: the bank's RATE rises from 0 to a plateau over
 * BANK_ROUND_M (or a quarter of the ramp, if that is shorter, so the plateau always exists), holds, and falls the same way at the end; the rate's rise is the Bloss cubic,
 * so the rate is C1 and the bank itself is C2 at both joints, as every cross-section channel must be (test/core_joint_c2.test.js). On his piece: 3.0° at 10 m, 9.0° at 20 m,
 * a plateau of Δ/(L − ℓ) = 0.60 °/m. Only the bank, only when opts.bankShape is 'rounded' (the panel's Extend, app/core/panel.js extendOptions): Close, Finish and every other
 * caller of extend keep the quintic, so their bytes do not move.
 *   roundedLinear(u, a): u the share of the ramp, a = ℓ / ramp; S(0) = 0, S(1) = 1, S′ = S″ = 0 at both ends
 */
const BANK_ROUND_M = 10;
const ROUND_I = (t) => t * t * t - (t * t * t * t) / 2;   // ∫ of the Bloss cubic 3t² − 2t³ from 0 to t; ROUND_I(1) = 1/2
function roundedLinear(u, a) {
  if (u <= 0) return 0; if (u >= 1) return 1;
  const N = 1 - a;
  if (u < a) return (a * ROUND_I(u / a)) / N;
  if (u <= 1 - a) return (a / 2 + (u - a)) / N;
  return 1 - (a * ROUND_I((1 - u) / a)) / N;
}
const roundOf = (Lt) => Math.min(BANK_ROUND_M, Lt / 4);
/**
 * THE SWELL (the user, 2026-10-29, a 41° bank at start still showing a shoulder where its ramp ended: "it should start where it does but not as sharp gradient"): a bank
 * ramp whose rounding is HALF the ramp, roundedLinear(u, ½). The rate rises from 0 at the joint to one peak at the ramp's middle and falls to 0 at its end, a Bloss bump with
 * no plateau, and the bank is C2 at both ends. Its peak rate is 2·Δ/L. Asked for by opts.bankShape 'swell' (the panel's Extend for a bank ticked "at start").
 */
const SWELL_A = 0.5;
/** The bank's rounding (m) for a shape on a ramp Lt long: the swell's is half the ramp, the rounded-linear's roundOf. */
const roundingOf = (shape, Lt) => (shape === 'swell' ? Lt * SWELL_A : roundOf(Lt));
/**
 * THE TWO-SHARE RAMP (the user, 2026-10-29 22:01, on the swell: "without the start its smooth but doesnt bank soon enough, but the other one ramps and just needs more smooth
 * gradient"): the bank's RATE rises from 0 over the first `rise` share of the ramp (the Bloss cubic, as roundedLinear's), holds when rise + fall < 1, and falls to 0 over the
 * last `fall` share. Equal shares are roundedLinear exactly (the same arithmetic), so the rounded ramp and the swell are its special cases; unequal ones lean in quickly and
 * fade slowly (rise 0.1, fall 0.9) or the other way. S(0) = 0, S(1) = 1, S′ = S″ = 0 at both ends: the bank is C2 at the joint and where the ramp ends.
 *   rampShape(u, rise, fall): u the share of the ramp; rise, fall above 0 and at most 1 together
 */
function rampShape(u, rise, fall) {
  if (!(rise > 0 && fall > 0 && rise + fall <= 1 + 1e-12)) throw new D.CoreError('BAD_SHAPE', `a ramp's rise and fall shares are each above 0 and at most 1 together, got ${rise} and ${fall}`);
  if (u <= 0) return 0; if (u >= 1) return 1;
  const N = 1 - (rise + fall) / 2;
  if (u < rise) return (rise * ROUND_I(u / rise)) / N;
  if (u <= 1 - fall) return (rise / 2 + (u - rise)) / N;
  return 1 - (fall * ROUND_I((1 - u) / fall)) / N;
}
/** A bankShape given as shares, { rise, fall }: true; checked by rampShape when the ramp is laid. */
const isShares = (shape) => shape !== null && typeof shape === 'object' && !Array.isArray(shape);
/** The bank ramp's turning points (m from its start) for a shape on a ramp Lt long: half of the rise, the rise's end, the fall's start, half into the fall. */
const turnsOf = (shape, Lt) => {
  if (isShares(shape)) return [(shape.rise * Lt) / 2, shape.rise * Lt, Lt - shape.fall * Lt, Lt - (shape.fall * Lt) / 2];
  const r = roundingOf(shape, Lt); return [r / 2, r, Lt - r, Lt - r / 2];
};
/**
 * THE KNOTS A SHAPED BANK RAMP AT START IS LAID ON (the user's at-start ramps, 2026-10-30): a short ramp is not fitted but read at its knot averages (rampControl), so
 * it follows the asked curve only as closely as its knots are dense, and with knots every ramp/8 a quick rise was smoothed away (a 20 m rise over a 375 m ramp laid
 * 2.4° off its curve, an 11 m one 6.0° off). These are SHAPE_SUB knots across the rise and as many across the fall, each measured on the length the ramp is laid
 * over (Lc, its compressed length); the hold between, a straight line, needs none. Inserted into the piece as laid (document.js insertKnots), so every other channel keeps its curve.
 */
const SHAPE_SUB = 8;
function shapeKnots(shape, Lc) {
  const { rise, fall } = isShares(shape) ? shape : { rise: roundingOf(shape, Lc) / Lc, fall: roundingOf(shape, Lc) / Lc }, out = [];
  for (let j = 1; j <= SHAPE_SUB; j++) { out.push((rise * Lc * j) / SHAPE_SUB); out.push(Lc - (fall * Lc * (j - 1)) / SHAPE_SUB); }
  return out;
}
/** The channels blended by the C2 quintic: what the wheels ride on across the road. The route's own (kh, kv, w, r, s, t, h, l) keep the Bloss cubic. */
const C2_CHANNELS = new Set(['phi', 'c', 'e', 'er']);

/** A channel's function over the new piece: the continuation, blended to the target if there is one (ref 09 §2); `ch` picks the blend (C2_CHANNELS). */
function channelFn({ v, m }, target, Lt, ch, shape = null) {
  const cont = (s) => v + m * s;
  if (target === undefined || target === null) return cont;
  if (!Number.isFinite(target)) throw new D.CoreError('BAD_TARGET', `a target must be a finite number, got ${target}`);
  const a = ch === 'phi' && (shape === 'rounded' || shape === 'swell') ? roundingOf(shape, Lt) / Lt : null;   // the bank's rounded-linear ramp, asked for; the swell's
  const blend = C2_CHANNELS.has(ch) ? smoother : bloss;
  const S0 = (C2_CHANNELS.has(ch) || ch === 'w' || ch === 'wd') && isShares(shape) ? (u) => rampShape(u, shape.rise, shape.fall) : a !== null ? (u) => roundedLinear(u, a) : blend;   // the two-share ramp, asked for by its shares
  return (s) => { const u = s / Lt, S = S0(u); return u >= 1 ? target : (1 - S) * cont(s) + S * target; };
}

/** The ramp 'start' means: the first knot span of a piece of this length, at most KNOT_M (20 m); the whole piece when it is shorter than that. */
function startRampM(length, knotM) { const K = D.evenKnots(length, knotM); return K.length ? K[0] : length; }

/**
 * A short ramp cannot be LEAST-SQUARES fitted by a cubic spline with knots every ~20 m: the Bloss blend has zero slope at both ends but its curvature jumps,
 * which the fit follows by ringing (the C2 quintic of the cross-section channels rings less at its ends and the same in its middle; the ramp is built the same way). Measured on w 31 → 12 over a 100 m piece: a 20 m ramp fits to 1.5 m off the ideal, overshoots the target
 * by 1.05 m and puts control points 5.1 m outside the range; a 10 m or 5 m ramp is worse; extra knots shrink it (0.28 m past the target at 4 subdivisions) but never
 * remove it; and the fitted hold is not flat (still 0.35 m off the target at twice the ramp). So a channel with a short ramp is NOT fitted: its control points
 * are the ideal ramp read at the KNOT AVERAGES ξᵢ = (uᵢ₊₁ + uᵢ₊₂ + uᵢ₊₃)/3, the variation-diminishing approximation (ref 10 §2, SOURCED: LYCHE-MORKEN Definition 5.25,
 * eq. (5.30); exact for a constant or a line). The curve lies in the convex hull of its control points (ref 03 §1b, SOURCED: WIKI-BSPLINE), so control points in
 * [start, target] cannot overshoot; and for a monotone ramp the control points are monotone, so the derivative's control points (the differences of these,
 * scaled by positive spans) are all one sign and the curve is monotone (derived, not sourced; sampled in test/core_ramp.test.js). The price is a slightly
 * smoothed ramp (measured in the tests).
 * The piece gets RAMP_KNOTS subdivisions of the ramp as extra knots, so the smoothing is a few tenths of the change and not more, and the ideal ramp is
 * compressed to R − 2 subdivisions (R/2 at 4) because the curve at s depends on points up to about 2 subdivisions ahead: the CURVE then reaches its target by
 * R and holds it exactly afterwards (the control points from ξ ≥ R/2 ARE the target).
 */
const RAMP_KNOTS = 4;
/** A C2 channel's short ramp is read at twice the subdivisions. With 4, the compressed quintic read at the Greville abscissae (ξ₃ at the ramp's end) and the zero-curvature
 *  start (P₂ = P₀) left the whole change to one span: a 54° roll over 100 m read 1.62 °/m against 0.80 before; with 8 it reads the quintic's shape to a few tenths. */
const RAMP_KNOTS_C2 = 8;
function rampKnots(length, ramps, knotM, sub = RAMP_KNOTS) {
  const extra = []; for (const R of new Set(ramps)) for (let j = 1; j <= sub; j++) extra.push((R * j) / sub);
  const gap = Math.min(...ramps) / (2 * sub), keep = D.evenKnots(length, knotM).filter((k) => extra.every((e) => Math.abs(e - k) > gap));
  const all = [...extra, ...keep].filter((k) => k > 0.5 && k < length - 0.5).map((k) => +k.toFixed(4)).sort((a, b) => a - b);
  return all.filter((k, i) => i === 0 || k - all[i - 1] > 1e-6);
}
/**
 * Overwrite the free control points of channel `ch` (all but a joint's first two, which carry the continued value and slope, so the joint stays C1) with the
 * ideal ramp at the Greville abscissae, clamped into the range the start value, the target and those two points span (a no-op for a monotone ramp; the continued
 * slope of the joint may legitimately carry the first two points past the range and they are not touched).
 */
function rampControl(piece, ch, from, target, R, held, sub = RAMP_KNOTS, shape = null) {
  const P = piece.channels[ch], U = D.knotVector(piece), free = held ? 2 : 0, dec = D.DEC[ch];
  const f = channelFn(from, target, Math.max(R - (2 * R) / sub, R / sub), ch, shape);
  let lo = Math.min(from.v, target), hi = Math.max(from.v, target); for (let i = 0; i < free; i++) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); }
  for (let i = free; i < P.length; i++) {
    const xi = (U[i + 1] + U[i + 2] + U[i + 3]) / 3, v = Math.min(hi, Math.max(lo, f(xi)));
    P[i] = Number(v.toFixed(dec)) + 0;
  }
}
/**
 * D678, THE WIDTH HOLD LAID LAST (E's read of L268, §5 F4; the librarian's ruling: the path a Turn or a Sharp lays must not depend on whether the width was still
 * changing at the head). `piece` is laid on its own knots, every channel as from a level head; the hold's RAMP_KNOTS (or 8) subdivisions of its ramp `h.R` are
 * INSERTED (document.js insertKnots, Boehm: every other channel keeps its curve, the three points around each new knot re-rounded to their step), and then the width
 * alone is laid on them as L268 laid it: the head's value and slope as the placeholder holds them (kept by the insertion), the rest by rampControl. On a plain piece the ramp's last
 * subdivision is the piece's first knot, so the knots, and the width, are L268's exactly. extend lays it last; turnby.js lays it after its solve (h from
 * extend's widthHold 'plan', the piece from widthHold 'later'), since its ease and the corner list read the knots. Returns a new piece; `piece` is not changed.
 */
function layHold(piece, h) {
  const ts = [];
  for (let j = 1; j <= h.sub; j++) { const k = (h.R * j) / h.sub; if (!(k > 0.5 && k < piece.length - 0.5)) continue; const t = +k.toFixed(4); if (!ts.includes(t) && piece.knots.every((x) => Math.abs(x - t) > 1e-6)) ts.push(t); }
  // the held pair set again on the new first knot, as roadPiece's fitChannel sets it (c2591bf laid it so): the insertion carries the placeholder's pair onto that
  // knot by P0 + (t/K)(P1 − P0) and rounds it a second time, which changed the width in 64 of E's 610 d678 rows (none of ripple268's 110; one step of w at the
  // second point where sampled) and left Sharp ramp 1 off the head's slope by more than the stored width allows (core-width-hold.test.js), D678 pane B
  const P = ts.length ? D.insertKnots(piece, ts) : piece, Q = { ...P, channels: { ...P.channels, w: P.channels.w.slice() } }, w = Q.channels.w, K0 = Q.knots.length ? Q.knots[0] : Q.length;
  if (h.from) {   // the width is held (a hold may carry only the offsets: h.from is then absent)
  w[0] = Number(h.from.v.toFixed(D.DEC.w)) + 0; w[1] = Number((h.from.v + (h.from.m * K0) / 3).toFixed(D.DEC.w)) + 0;
  rampControl(Q, 'w', h.from, h.w, h.R, true, h.sub);
  }
  // each held offset the same way: the head's value and slope set again on the new first knot, then at rest at the head's value by the ramp's end
  for (const o of h.offsets || []) {
    const c = Q.channels[o.ch] = Q.channels[o.ch].slice(), dec = D.DEC[o.ch];
    c[0] = Number(o.from.v.toFixed(dec)) + 0; c[1] = Number((o.from.v + (o.from.m * K0) / 3).toFixed(dec)) + 0;
    rampControl(Q, o.ch, o.from, o.from.v, h.R, true, h.sub);
  }
  return Q;
}

/**
 * The fitted cubic spline does not carry the quintic's zero curvature at the ramp's two ends (a least-squares fit over knots every ~20 m read 0.0034 °/m²
 * at the start of a 30° bank over 100 m and 0.038 at the start of a 35° edge over 50 m, against the cubic's 0.0178 and 0.0823), so after the fit the one free
 * control point at each end is moved to make the channel's second derivative exactly 0 there: P[2] at the start (P[0] and P[1] carry the continued value and
 * slope and are not touched) and P[n − 3] at the end (P[n − 2] and P[n − 1] carry the end value and slope). The second derivative at an end is read exactly from
 * four samples on the end span (one-sided, exact for the cubic the span is), it is linear in those two points, and the 2 × 2 system is solved; with two interior
 * knots the two points reach both ends, with more they are independent. A piece with fewer than six control points has no free point for both ends and is left
 * as fitted; extend gives a piece with a cross-section target at least THREE interior knots (below), so one point stays free for the least-squares shape: with
 * two, the ramp is the one C2 cubic spline through its ends and peaks 1.20–1.24 times the quintic's rate (30° over 50 m); with three, 1.07–1.09 (measured).
 * The next piece continues value and slope by a line (curvature 0), so every joint of a bank, cup or edge ramp is C2 both ways.
 */
function c2Ends(piece, ch) {
  const P = piece.channels[ch], n = P.length, L = piece.length, U = D.knotVector(piece), dec = D.DEC[ch];
  if (n < 6) return;
  const h0 = Math.min(0.5, U[4] / 10), h1 = Math.min(0.5, (L - U[n - 1]) / 10);   // the end spans: U[4] is the first interior knot, U[n − 1] the last (clamped vector)
  const d2 = (arr) => { const Q = { ...piece, channels: { ...piece.channels, [ch]: arr } }, g = (s) => D.valuesAt(Q, s)[ch];
    return [(2 * g(0) - 5 * g(h0) + 4 * g(2 * h0) - g(3 * h0)) / (h0 * h0), (2 * g(L) - 5 * g(L - h1) + 4 * g(L - 2 * h1) - g(L - 3 * h1)) / (h1 * h1)]; };
  const base = d2(P), bump = (i, dv) => { const a = P.slice(); a[i] += dv; return d2(a); };
  const ea = bump(2, 1), eb = bump(n - 3, 1), J = [[ea[0] - base[0], eb[0] - base[0]], [ea[1] - base[1], eb[1] - base[1]]];
  const det = J[0][0] * J[1][1] - J[0][1] * J[1][0]; if (!(Math.abs(det) > 1e-12)) return;
  const x = (-base[0] * J[1][1] + base[1] * J[0][1]) / det, y = (-base[1] * J[0][0] + base[0] * J[1][0]) / det;
  P[2] = Number((P[2] + x).toFixed(dec)) + 0; P[n - 3] = Number((P[n - 3] + y).toFixed(dec)) + 0;
}

/**
 * The least-squares fit of a cross-section ramp with its hold PINNED. document.js fitChannel holds the start pair only; the Bloss cubic needed nothing more (a
 * cubic in s, it was fitted exactly, hold and all), but the fitted quintic rang in the hold and at the piece's end (0.02° on a 17° bank, 0.1° at the transition when
 * the hold alone was overwritten). Here every control point whose Greville abscissa lies past the transition, and the last two, are set to the target, and the
 * remaining free points are refitted to the ideal ramp by least squares with those held (the normal equations over samples every ~0.5 m).
 *
 * BANDED, so a drag tick costs linear time in the length (it was cubic: 141 s for one 10 km extend with bank, cup and edge typed). A cubic B-spline basis
 * function is non-zero over 4 spans, so each sample adds to at most 4 × 4 entries of the normal equations, and two free points more than 3 apart never meet:
 * the matrix has 3 bands either side. Each sample's 4 basis values come from one basisN on the one knot vector (they are the very doubles channelValue gave on a
 * one-hot control point, whose sum adds only zeros to one N), and every entry sums its products in the same sample order, so the system is the same to the
 * last bit. The elimination is the same partial pivoting, kept to the band (with pivoting the upper band widens to 6, as in LAPACK's dgbtrf), so each pivot
 * and the singular return are the same too; a back substitution replaces the Gauss–Jordan sweep above the diagonal, the one step whose rounding differs.
 */
const BAND = 3;   // the basis degree: basisN is cubic
/** The fit's samples and each one's 4 basis values (from basisN) and first control point: a bank, cup and edge typed fit four channels (phi, c, e, er) on
 *  one knot vector, so a drag tick reads the basis once, not four times. Kept by the knot vector's VALUE (the length and every knot), the last few, so
 *  they carry to the next piece wherever its knot vector is the same (a turn drag keeps the length, and the corner's solve extends at one length again and
 *  again). Knots every L/m move with the length, so a stretch carries nothing, and a new set is built by sampleBasis below, not one basisN per sample. */
const SAMPLES = [], SAMPLES_MAX = 4;
function samplesOf(piece, U, L) {
  const kn = piece.knots;
  for (const kept of SAMPLES) if (kept.L === L && kept.kn.length === kn.length && kept.kn.every((x, i) => Object.is(x, kn[i]))) return kept;
  const S = []; const ds = Math.max(0.25, Math.min(0.5, L / 400)); for (let s = 0; s < L; s += ds) S.push(s); S.push(L);
  const { first, N } = sampleBasis(U, S, L);
  const made = { kn: kn.slice(), L, S, first, N };
  SAMPLES.unshift(made); if (SAMPLES.length > SAMPLES_MAX) SAMPLES.pop();
  return made;
}
/** basisN(U, min(max(s, 0), L)) at every s of the ascending S, into flat arrays: the span by a walk (S ascends, so it is the binary search's span:
 *  the last k in [3, nCP − 1] with s ≥ U[k], or nCP − 1 from U[nCP] on) and the Cox–de Boor recursion in basisN's own expressions and order, in two
 *  reused buffers instead of an array a degree and an object a sample. Every value is the same double (test/core_fit_banded.test.js holds the two equal). */
function sampleBasis(U, S, L) {
  const p = 3, nCP = U.length - 1 - p, first = new Int32Array(S.length), N = new Float64Array(4 * S.length), a = new Float64Array(4), b = new Float64Array(4);
  let walk = p;
  for (let q = 0; q < S.length; q++) {
    const s = Math.min(Math.max(S[q], 0), L);
    let k;
    if (s >= U[nCP]) k = nCP - 1; else { while (walk < nCP - 1 && s >= U[walk + 1]) walk++; k = walk; }
    let prev = a, cur = b; prev[0] = 1;
    for (let d = 1; d <= p; d++) {
      for (let j = 0; j <= d; j++) {
        const i = k - d + j, l = U[i + d] - U[i], r = U[i + d + 1] - U[i + 1];
        cur[j] = (l > 0 ? (s - U[i]) / l : 0) * (j >= 1 ? prev[j - 1] : 0) + (r > 0 ? (U[i + d + 1] - s) / r : 0) * (j <= d - 1 ? prev[j] : 0);
      }
      const t = prev; prev = cur; cur = t;
    }
    first[q] = k - p; for (let j = 0; j < 4; j++) N[4 * q + j] = prev[j];
  }
  return { first, N };
}
function fitWithHold(piece, ch, f, Lt, target, keep = null) {
  const C = piece.channels[ch], n = C.length, U = D.knotVector(piece), L = piece.length, dec = D.DEC[ch], t = Number(target.toFixed(dec)) + 0;
  const pinned = new Set([0, 1, n - 2, n - 1]); for (let i = 2; i < n; i++) if ((U[i + 1] + U[i + 2] + U[i + 3]) / 3 >= Lt - 1e-9) pinned.add(i);
  if (keep) for (const i of keep) pinned.add(i);   // L135 secondRamp: points held AS THEY ARE (the first ramp and its hold), not set to the target
  for (const i of pinned) if (i >= 2 && !(keep && keep.has(i))) C[i] = t;
  const free = []; for (let i = 0; i < n; i++) if (!pinned.has(i)) free.push(i);
  if (!free.length) return;
  const { S, first, N } = samplesOf(piece, U, L);
  const held = C.map((v, k) => (pinned.has(k) ? v : 0)), col = new Int32Array(n).fill(-1); free.forEach((i, a) => { col[i] = a; });
  // row r of the band holds columns r − BAND .. r + 2·BAND at slot j − r + BAND
  const m = free.length, W = 3 * BAND + 1, A = Array.from({ length: m }, () => new Float64Array(W)), rhs = new Float64Array(m), at = (r, j) => j - r + BAND;
  for (let q = 0; q < S.length; q++) {
    const f0 = first[q], o = 4 * q;
    let v = 0; for (let k = 0; k < 4; k++) v += held[f0 + k] * N[o + k];   // channelValue of the held points, in its own order
    const rest = f(S[q]) - v;
    for (let k = 0; k < 4; k++) {
      const a = col[f0 + k]; if (a < 0) continue;
      const Na = N[o + k], row = A[a];
      rhs[a] += Na * rest;
      for (let k2 = 0; k2 < 4; k2++) { const c = col[f0 + k2]; if (c >= 0) row[c - a + BAND] += Na * N[o + k2]; }
    }
  }
  for (let c = 0; c < m; c++) {   // Gaussian elimination with partial pivoting, inside the band (below row c + BAND, column c is exactly 0)
    const last = Math.min(m - 1, c + BAND), right = Math.min(m - 1, c + 2 * BAND);
    let p = c; for (let r = c + 1; r <= last; r++) if (Math.abs(A[r][at(r, c)]) > Math.abs(A[p][at(p, c)])) p = r;
    if (p !== c) {   // swap rows c and p, re-slotted: both are zero left of column c and right of c + 2·BAND
      const x = new Float64Array(W), y = new Float64Array(W);
      for (let j = c; j <= right; j++) { x[at(c, j)] = A[p][at(p, j)]; y[at(p, j)] = A[c][at(c, j)]; }
      A[c] = x; A[p] = y; [rhs[c], rhs[p]] = [rhs[p], rhs[c]];
    }
    const piv = A[c][at(c, c)];
    if (!(Math.abs(piv) > 1e-12)) return;   // a singular system: the fit as it was
    for (let r = c + 1; r <= last; r++) { const k = A[r][at(r, c)] / piv; if (k) { for (let j = c; j <= right; j++) A[r][at(r, j)] -= k * A[c][at(c, j)]; rhs[r] -= k * rhs[c]; } }
  }
  const x = new Float64Array(m);
  for (let c = m - 1; c >= 0; c--) { let v = rhs[c]; for (let j = c + 1; j <= Math.min(m - 1, c + 2 * BAND); j++) v -= A[c][at(c, j)] * x[j]; x[c] = v / A[c][at(c, c)]; }
  free.forEach((i, a) => { C[i] = Number(x[a].toFixed(dec)) + 0; });
}

/**
 * THE SECOND BANK (L135): lay the second ramp over [F, L] onto a piece whose bank was already laid with its first ramp and a hold to the end (every path above, unchanged).
 * SECOND_SUB knots are inserted across [F, L] (document.js insertKnots, so every other channel keeps its curve), then the bank alone is refitted to `f` (the first ramp, the
 * hold, then the second ramp) by fitWithHold, with every control point whose support ends at or before F held as laid (so the piece up to F is the first lay's) and the last
 * two set to the target. A cubic B-spline is C2 at its knots, and the ideal is flat at F (a hold, then a ramp starting with S′ = S″ = 0), so the curvature there is ~0
 * (test/core_bank_ramp.test.js 'L135'). Then endC2 makes the end's curvature exactly 0, so the next piece, which continues value and slope by a line, meets it C2.
 */
const SECOND_SUB = 8;
const KNOT_GAP_M = 5;   // a quarter of KNOT_M: the shortest span a change's inserted knot may make (secondRamp)
/**
 * THE SHORTEST SECOND RAMP (L135 row-6 fix; E's review §2c and §2d): K metres × √(the change in degrees). The adapter re-rounds every roll corner past its acceleration bar
 * (src/core/adapter.js bankPlan, BANK_BAR), so a short second ramp is spread back over the hold in the road AS BUILT (the preview, the checker, the export), though the
 * document holds to `from`. Measured on a 1,000 m piece, the built path against the same piece built with no second bank, over the 250 m before `from`: the shortest ramp
 * that keeps it within 0.5° of the hold is about 30 m for a 5° change, 50 m for 15°, 80 m for 30°, 100–130 m for 60–90° (a square root, as an acceleration bound is), and
 * K = 15 kept every one of 2,440 checked cases (Δ 0.5° to 135°, every whole metre to 60 m past the minimum, both shapes, an open head and a following straight) within it,
 * except at a few isolated lengths where bankPlan's own rounding spikes (147 m: about 0.019° per degree of change, while 146.5 m and 147.5 m are clean), which no minimum
 * removes. It also keeps the knot filter of secondRamp (k < L − 0.5) from ever meeting a ramp it would leave without knots (§2c), except for a change under ~0.0015°.
 *
 * RAISED TO 31.5 (L139, the keeper 2026-11-05 07:00Z: "we dont want the bumps, we want the transmutations to be smooth all around the board"; pane E's Amendment B and its
 * smooth-all-around addendum, 711d7d10): the bank's quintic peaks at (10/√3)·Δ/L² in roll acceleration, which is under BANK_BAR (3 g at a wheel 10 m out at 170 m/s) from
 * L = √(5.774·Δ/BANK_BAR) = 31.46·√(Δ in degrees). K = 15 kept the hold but let the change itself roll at up to 4.4 × the bar. ONE constant: the keeper's to move.
 */
const SECOND_MIN_K = 31.5;
function endC2(piece, ch) {   // the end curvature 2(qₑ − q_d)/(L − U[n−1]) set to 0 by P[n−3] alone (continuity.js endDerivatives' closed form): q_d = qₑ
  const P = piece.channels[ch], n = P.length, L = piece.length, U = D.knotVector(piece), dec = D.DEC[ch];
  if (n < 5) return;
  const qe = (3 * (P[n - 1] - P[n - 2])) / (L - U[n - 1]);
  P[n - 3] = Number((P[n - 2] - (qe * (L - U[n - 2])) / 3).toFixed(dec)) + 0;
}
/** A change's shape: EVERY change blends by the C2 quintic, whatever shape the first ramp has (L139 R2, the chair's ruling of 02:30 on pane E's review §2). L135 gave a
 *  second bank the first's shape (rounded for rounded, the swell for "at start"), and the rounded ramp's 10 m corners (BANK_ROUND_M) put the document's roll acceleration
 *  at 6.8 × BANK_BAR whatever K is; on a straight road the adapter re-rounds them (1.03 ×), on a turning one it cannot (BANK_TURN_KEEP): his 11-05 picture read 4.28 × built.
 *  The quintic is what SECOND_MIN_K is sized for. */
const secondShape = () => null;
function secondRamp(piece, plan) {
  const L = piece.length, ts = [];
  for (const ch of CHANGE_CHANNELS) if (plan[ch]) ts.push(...plan[ch].turns.map((k) => +k.toFixed(4)));   // every field's knots in ONE insertion, in one fixed order of the fields
  // L139: a knot is inserted only KNOT_GAP_M or more from the piece's own and from the one before it. A span of millimetres beside a 20 m knot made the cubic's third
  // derivative jump there: a width change at its minimum read 1.22 × ROUTE_BAR on the built edge at one length and 0.84 at the next (scratch wscan.js); with the gap, ≤ 0.90
  const add = [...new Set(ts)].filter((k) => k > 0.5 && k < L - 0.5 && piece.knots.every((h) => Math.abs(h - k) > KNOT_GAP_M)).sort((x, y) => x - y).filter((k, i, a) => i === 0 || k - a[i - 1] > KNOT_GAP_M);
  const out = add.length ? D.insertKnots(piece, add) : piece;
  const U = D.knotVector(out), n = out.channels.kh.length;
  for (const ch of CHANGE_CHANNELS) {
    const p = plan[ch]; if (!p) continue;
    // D642, THE EXTRA ADDS (the keeper, 2026-11-05 19:54Z: "it makes it more sharp and takes the original shape away"): the steps alone are fitted, from 0, with every control
    // point whose basis starts before the first mark held at 0 (basis i lives on [U[i], U[i + 4]]; one that starts at or after the mark starts there as s³, so the joint is C2),
    // and ADDED to the field as laid. The piece before the mark is the first lay's to the last bit, and the first ramp keeps its own shape under the change.
    const keep = new Set(), dec = D.DEC[ch], base = out.channels[ch];
    for (let i = 0; i < n; i++) if (U[i] < p.from - 1e-9) keep.add(i);
    const step = { ...out, channels: { ...out.channels, [ch]: new Array(n).fill(0) } };
    fitWithHold(step, ch, p.g, Infinity, p.step, keep);
    out.channels[ch] = base.map((x, i) => Number((x + step.channels[ch][i]).toFixed(dec)) + 0);
    if (C2_CHANNELS.has(ch)) endC2(out, ch);   // the cross-section ends with curvature 0 too; a route channel ends with slope 0 (fitWithHold's last two points)
    if (ch === 'c') out.channels.c = out.channels.c.map((x) => Math.min(D.CUP_MAX, Math.max(0, x)));   // the fit's ringing never leaves [0, 150], as the first lay's
  }
  return out;
}

/**
 * L139, ANY NUMBER OF CHANGES ON EVERY FIELD (the keeper, 2026-11-05 00:34: "Remember its more than just the banking, its the turns, climb, etc."; 06:49Z: "what if i want
 * the climb to change more than once per piece, the same with turns?"). The fields a change may move, in the ONE order they are laid (so the same `changes` with its keys in
 * any order is the same document: pane E's registration, addendum A1).
 */
// wd (the right side's width less the width, D677 (b)) is last, so a document with no right width lays its changes in the order and bytes it always did
const CHANGE_CHANNELS = ['kh', 'kv', 'phi', 'w', 'c', 'e', 'er', 'wd'];
const FIELD_NAMES = { kh: 'turn', kv: 'climb', phi: 'bank', w: 'width', c: 'cup', e: 'edge', er: 'right edge', wd: 'right width' };
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
/** "change 1 (its second bank)": which change, by its number and by the field's own count (the first is the target). */
const changeName = (ch, k) => `change ${k + 1} (its ${NTH[k + 1] || `${k + 2}th`} ${FIELD_NAMES[ch]})`;
/** The route's change bar (app/core/panel.js ROUTE_BAR, the same expression; the core does not import the panel): 3 g at a wheel 10 m out at 170 m/s, per metre squared. */
const ROUTE_BAR = 29.4 / (10 * 170 * 170);
/** The floor every change is held to, one knot span (document.js KNOT_M; the panel's AT_START_M): the width, cup and edges' minimum, the turn's and climb's least, and the panel's reveal floor. */
const SECOND_FLOOR_M = 20;
/**
 * THE FLOOR OF AN EXTRA WIDTH, CUP OR EDGE CHANGE, measured on the BUILT road (the user, 2026-11-10, after the extra turn was freed: "now the same thing happens when I want
 * to bank the turn that u fixed"; the extra changes had been held to the route's comfort length, smooth all around, where a first change over the whole piece is not). The
 * adapter builds these as the document lays them, so the floor is the fit's: the shortest span from which every span up to 60 m longer reaches the change's value at its end,
 * holds the value before its mark, and never leaves the two, within 0.05 m (the width) and 0.5° (the cup, the edges), on a 300 m and a 1,000 m piece, straight or turning:
 * the width 40 m for every change measured (1 to 25 m; shorter, the fit overshoots the target by up to 0.2 m at 37 to 39 m), the cup and the edges 26 m (20 m for a 1° change;
 * shorter, the fit moves the road before the mark, 0.15° a degree of change at 25 m). Neither grows with the change. test/core_extra_change.test.js row 6 re-reads them.
 */
const CHANGE_FLOOR_M = Object.freeze({ w: 40, c: 26, e: 26, er: 26, wd: 40 });   // wd: the right side's edge line moves as the width's does (half its change), so the width's floor, not measured apart
/** The width's, cup's and edges' comfort length before 2026-11-10 (the change's own peak under the route's bar, a cube: the smooth-all-around law), at least
 *  SECOND_FLOOR_M. A change it passes is never refused: the floor is the shorter of the two, so a tiny change keeps today's 20 m. */
const WHEEL_M = 8.4;
const comfortOf = (ch, d) => Math.max(SECOND_FLOOR_M, ch === 'w' || ch === 'wd' ? Math.cbrt((30 * d) / (0.9 * ROUTE_BAR)) : Math.cbrt((60 * WHEEL_M * d * (Math.PI / 180)) / ROUTE_BAR));
const floorOf = (ch, a, b) => Math.min(CHANGE_FLOOR_M[ch], comfortOf(ch, Math.abs(b - a)));
/** The bank's fit has the same floor as the cup's, read on the document (it is a C2 channel too): 26 m (20 m for 1°, 23 m for 2°; shorter, the fit moves the bank before the
 *  mark, 0.15° a degree of change at 25 m). Its built road is read apart (bankAsBuilt). */
const BANK_FIT_FLOOR_M = 26;
/** How far the built bank may leave the document and still be the change asked for (the floors' measure, and the old K = 15 one's): 0.5°. */
const BUILT_TOL = (0.5 * Math.PI) / 180;
/**
 * The shortest a change of `ch` from `a` to `b` may be laid over, in metres (pane E's registration, Amendment A, fc21dcdd; the panel reads it and copies no number):
 * the bank K·√(the change in degrees), K = SECOND_MIN_K (measured, L135 row 6); the turn and the climb max(20, 3·|Δ| / ROUTE_BAR), the panel's own at-start rule
 * (routeStartM with ROUTE_SPREAD 3): every change blends by the quintic, whose rate of change peaks at 1.875·|Δ|/L, 0.625 of ROUTE_BAR there. SMOOTH ALL AROUND (the keeper's
 * 07:00Z ruling, E's 711d7d10): the width's edge line, at w/2, changes its lateral curvature at up to 30·|Δw|/L³ (the quintic's third derivative peaks at 60/L³), under
 * ROUTE_BAR from L = (30·|Δw|/ROUTE_BAR)^⅓ (143 m for a 10 m change); the cup and the edges move the wheel line 8.4 m out at most 8.4 m·sin per radian of their angle (ψ
 * there is at most the angle, ∂z/∂angle ≤ 8.4 m), so its vertical curvature changes at up to 60·8.4·|Δ rad|/L³, under ROUTE_BAR from L = (60·8.4·|Δ rad|/ROUTE_BAR)^⅓
 * (44.2 m × ∛(Δ in degrees): 138 m for 30°). Never under SECOND_FLOOR_M. Measured on the built road (scratch smooth.js, the hand-back).
 */
function secondMinM(ch, a, b, base = null) {
  if (!CHANGE_CHANNELS.includes(ch)) throw new D.CoreError('BAD_TARGET', `a change moves ${CHANGE_CHANNELS.join(', ')}, got "${ch}"`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) throw new D.CoreError('BAD_TARGET', `a change's minimum needs two finite values, got ${a} and ${b}`);
  if (CHANGE_FLOOR_M[ch] !== undefined) return floorOf(ch, a, b);   // the width, cup and edges: their measured floor (or the comfort length, where shorter), whatever the first ramp under it
  const { own, share, m } = ceilOf(ch, a, b, base);
  // TIGHT, FOR THE BANK (pane E's tip review 9a1a566f §5): the share below, sized on the worst picture, is a ceiling, not the minimum: it refused his own p2 bank-back (88.45° to
  // −88.45° from 500 on 1,000 m: 592.5 m asked, 500 there) though the built road carried it at 0.955 × the bar. So the bank's shortest under a moving first ramp is read off
  // the BUILT road (builtMin: the shortest span from its own minimum up to this ceiling whose built roll stays under the bar).
  if (ch === 'phi' && share > 0) return builtMin(a, b, base, own, m);
  return ch === 'phi' ? m : Math.max(SECOND_FLOOR_M, m);   // the bank has no floor (L135), the rest SECOND_FLOOR_M
}
/** The change's own shortest, the first ramp's share and the CEILING they make (secondMinM's closed form; for the bank, the most builtMin may ask). */
function ceilOf(ch, a, b, base) {
  const d = Math.abs(b - a), [own, p] = minLaw(ch, d);
  // D642, ON TOP OF A FIRST RAMP STILL MOVING: the change ADDS to it, so the first ramp's own peak (its own shortest over its length, to the field's power p) comes out of the
  // change's budget, at most BASE_SHARE_MAX of it. Measured on the built road (test/core_additive.test.js D642 3d): his bank 88.45° over 1,000 m with a change back to −30°
  // read 1.060 × the bar at the change's own minimum. Without base: as before.
  // THE BANK'S OWN SHAPE (C's 35ef2eb6, after the panel passed the base: R2 read 1.174 × the bar at 272.6 m). The panel lays a typed bank as the ROUNDED ramp (roundedLinear),
  // whose rate holds and drops over its last BANK_ROUND_M: its roll acceleration there is 1.5·plateau/ℓ, many times the quintic's whole-piece peak, and it sits inside the
  // change's span. So the bank's share is ITS SHAPE's peak roll acceleration over the bar (baseShare). `base.shape` names it as extend's bankShape does (null: the quintic);
  // left out, it is the rounded ramp, the panel's own bank, so the panel's call (C's 923e0a3, { step, length }) asks for what the core lays.
  let share = 0;
  if (base && Number.isFinite(base.step) && base.length > 0) share = Math.min(BASE_SHARE_MAX, baseShare(ch, base, p));
  return { own, share, m: own / Math.pow(1 - share, 1 / p) };
}
/** Whether a change of `span` metres holds, as secondMinM would say, without searching for the shortest: at or past the ceiling it does; for the bank under a moving
 *  first ramp, between its own minimum and the ceiling, ONE probe of the built road at that span decides (changeLists asks this on every extend, a drag's included). */
function spanHolds(ch, a, b, base, span) {
  if (CHANGE_FLOOR_M[ch] !== undefined) return span >= floorOf(ch, a, b) - 1e-9;
  const { own, share, m } = ceilOf(ch, a, b, base), ceil = ch === 'phi' ? m : Math.max(SECOND_FLOOR_M, m);
  // the bank under a moving first ramp is probed at EVERY span past its own minimum, the ceiling's and past it included (pane E's review 72b9faf4 §2: on the rounded ramp
  // single-metre spikes sit past the closed-form ceiling, and taking those spans unprobed laid his picture's 66.14° back to 0 at a span of 373 m at 1.059 x the bar)
  if (ch === 'phi' && share > 0) return span >= own - 1e-9 && probePeak(0, gridded(a, b), base, span) <= PROBE_BAR;
  return span >= ceil - 1e-9;
}
/**
 * THE PROBES ARE KEPT BY A GRID OF THE CHANGE (D642, pane E's review 48b2ccf3: dragging his bank back built 12-18 probe roads a move, 13 asks a move, 106 ms, because each
 * target was a new key). A change is probed at its size rounded UP to PROBE_GRID_DEG, in its own direction: a bigger change needs as long or longer, so what holds the
 * rounded change holds the asked one (conservative by at most that step), and the targets of a drag that fall in one step share their probe roads and their answer.
 */
const PROBE_GRID_DEG = 1;
const gridded = (a, b) => { const d = (b - a) / (Math.PI / 180); return (Math.sign(d) * Math.ceil(Math.abs(d) / PROBE_GRID_DEG - 1e-9) * PROBE_GRID_DEG * Math.PI) / 180; };
/**
 * THE BANK'S SHORTEST, READ OFF THE BUILT ROAD (D642, E's 9a1a566f §5). A probe track is laid: a held straight, then the piece's bank as asked (the first ramp `base.step`
 * over `base.length` in its own shape, the change by b − a from length − L2), then a straight after it; the adapter builds its bank (src/core/adapter.js bankPlan, the
 * carry and the corners rounded as the road is built), and its roll acceleration is read every 0.5 m over 2 m second differences (as the rows' builtRollPeak reads the
 * path) from 20 m before the change to 20 m into the next piece. The shortest L2 from `own` (the change alone at the bar) up to `cap` (the share's ceiling) whose peak is
 * at most PROBE_BAR of the bar, searched up in PROBE_STEP_M and back down by the metre; `cap` when none is. The probe's own extends skip this check (`probing`). The
 * answers are kept by their inputs (the panel asks during a drag).
 * PROBE_BAR IS THE ADAPTER'S OWN BAR, 1.0 (the librarian's ruling on pane B's §9): bankPlan brings every corner it rounds under that bar (BANK_BAR), and a rounded first ramp
 * keeps a plateau of about 0.97 whatever the span, so a 0.97 margin refused spans for a peak the road has anyway (14 of E's 15 refused marks of his p2, a99775ef §1). The
 * rows read the built path to 1.05.
 */
const PROBE_BAR = 1.0, PROBE_STEP_M = 5, PROBE_MEMO = new Map(), PROBE_MEMO_MAX = 4096;   // each entry a number: a drag across the whole bank keeps its neighbours (gridMin)
let probing = false;
function builtMin(a, b, base, own, cap) {
  return Math.min(cap, gridMin(gridded(a, b), base));   // the asked change's own ceiling stays the most it is asked
}
/** The shortest for the change dG (on the grid, from 0), searched as builtMin's header says and kept. A NEIGHBOUR on the grid already known bounds the search (E's
 *  48b2ccf3, the drag): the step a degree smaller needs no more, so the search starts at its answer, and the step a degree bigger needs no less, so it ends at its. */
function gridMin(dG, base) {
  const key = memoKey(0, dG, base, [-2]);
  if (PROBE_MEMO.has(key)) return PROBE_MEMO.get(key);
  const { own, m: cap } = ceilOf('phi', 0, dG, base), one = (Math.sign(dG) * PROBE_GRID_DEG * Math.PI) / 180;
  const lo = Math.abs(dG) > Math.abs(one) + 1e-12 ? PROBE_MEMO.get(memoKey(0, dG - one, base, [-2])) : undefined, hi = PROBE_MEMO.get(memoKey(0, dG + one, base, [-2]));
  const ok = (L2) => probePeak(0, dG, base, L2) <= PROBE_BAR, floor = Math.max(Math.ceil(own * 10) / 10, lo === undefined ? 0 : lo), top = Math.min(cap, hi === undefined ? cap : hi);
  let L2;
  if (hi !== undefined) { L2 = top; while (L2 - 1 >= floor && ok(L2 - 1)) L2 -= 1; }   // the bigger step's answer holds here: down from it by the metre
  else if (lo !== undefined) { L2 = floor; while (L2 < top && !ok(L2)) L2 = Math.min(top, L2 + 1); }   // the smaller step's needs no more: up from it by the metre
  else {   // no neighbour: up in PROBE_STEP_M, then back down by the metre
    L2 = floor;
    while (L2 < top && !ok(L2)) L2 = Math.min(top, L2 + PROBE_STEP_M);
    if (L2 < top) while (L2 - 1 >= floor && ok(L2 - 1)) L2 -= 1;
  }
  return remember(key, Math.min(L2, top));
}
const memoKey = (a, b, base, more) => [a, b, base.step, base.length, ...more].map((x) => x.toPrecision(12)).join('|') + '|' + JSON.stringify(shapeOfBase(base));
const remember = (key, v) => { if (PROBE_MEMO.size >= PROBE_MEMO_MAX) PROBE_MEMO.delete(PROBE_MEMO.keys().next().value); PROBE_MEMO.set(key, v); return v; };
/** The built road's peak roll acceleration (÷ the bar) of the probe track for a change of b − a over L2 at the end of the first ramp, base (builtMin's header). Kept. */
function probePeak(a, b, base, L2) {
  const shape = shapeOfBase(base), L = base.length;
  if (L2 >= L) return 0;
  const key = memoKey(a, b, base, [L2, -1]);
  if (PROBE_MEMO.has(key)) return PROBE_MEMO.get(key);
  const A = require('./adapter.js');   // at call time: the adapter never requires this file, and a load-time require would load the geometry for every extend
  const HOLD = 400, AFTER = 200;
  probing = true;
  try {
    // the held straight and the piece with its first ramp alone are laid once for this first ramp (probeBase); the change is laid on a copy of the piece as extend lays it
    // (one plan for secondRamp: the step from 0 by the C2 quintic over [L − L2, L], its SECOND_SUB knots in extend's order), so the road is extend's to the bit, and a probe
    // costs the change and the bank's build, not the piece's whole lay again (pane E's 72b9faf4 §2: probing past the ceiling too, one probe a new 1° step of a drag)
    const pb = probeBase(base, shape, HOLD), F = L - L2, f = channelFn({ v: 0, m: 0 }, b - a, L2, 'phi', null), turns = [];
    for (let j = 0; j < SECOND_SUB; j++) turns.push(F + (L2 * j) / SECOND_SUB);
    const P0 = pb.piece, copy = { ...P0, knots: P0.knots.slice(), channels: Object.fromEntries(Object.entries(P0.channels).map(([k, v]) => [k, v.slice()])) };
    let d = D.appendPiece(pb.hold, secondRamp(copy, { phi: { g: (x) => (x > F ? f(x - F) : 0), from: F, step: b - a, turns } }));
    d = extend(d, { length: AFTER });
    const plan = A.bankPlan(d), ends = [0, HOLD, HOLD + L, HOLD + L + AFTER];
    const r = (s) => { const i = s < ends[1] ? 0 : s < ends[2] ? 1 : 2, t = Math.min(d.pieces[i].length, Math.max(0, s - ends[i])); return plan[i].fn ? plan[i].fn(t) : D.channelValue(d.pieces[i], 'phi', t); };   // L141: the value alone (channelValue, exactly channelAt's .v)
    // L141 (pane B; E's review p-l141-E bar 2, the first drag toward level 2.67-3.45 × the early one): r(s + 2) and r(s − 2) are the samples four steps on and back, so each
    // built roll is read ONCE and reused (kept by the very double s it was asked at, so a step that does not land bit for bit is read afresh: the peak is the same number).
    // The reader was 38 % of a probe (scratch profile of the first rolling drag: 21.9 of 58.1 ms)
    const seen = new Map(), rs = (s) => { let v = seen.get(s); if (v === undefined) { v = r(s); seen.set(s, v); } return v; };
    let m = 0; for (let s = HOLD + L - L2 - 20; s <= HOLD + L + 20; s += 0.5) m = Math.max(m, Math.abs(rs(s + 2) - 2 * rs(s) + rs(s - 2)) / 4);
    return remember(key, m / ROUTE_BAR);
  } finally { probing = false; }
}
/** The probe's held straight and the piece with its first ramp alone (no change), laid once for each first ramp: { hold, piece }. */
const PROBE_BASES = new Map();
function probeBase(base, shape, HOLD) {
  const key = JSON.stringify([base.step, base.length, shape, HOLD]);
  if (PROBE_BASES.has(key)) return PROBE_BASES.get(key);
  const hold = extend(D.createDoc('probe'), { length: HOLD, family: 'bowl' }), piece = extend(hold, { length: base.length, targets: { phi: base.step }, ...(shape ? { bankShape: shape } : {}) }).pieces[1];
  if (PROBE_BASES.size >= 64) PROBE_BASES.delete(PROBE_BASES.keys().next().value);
  PROBE_BASES.set(key, { hold, piece });
  return PROBE_BASES.get(key);
}
/** A change's own shortest for a step d, and the power its peak falls with its length (the peak is under the bar when (own / L)^p ≤ 1): the bank a square, the turn and
 *  climb linear (secondMinM's sources). Not floored. The width, cup and edges have no law: their floor is measured (CHANGE_FLOOR_M). */
function minLaw(ch, d) {
  if (ch === 'phi') return [SECOND_MIN_K * Math.sqrt(d / (Math.PI / 180)), 2];
  return [(3 * d) / ROUTE_BAR, 1];
}
/** The most of a change's budget a first ramp under it may take (turnby.js keeps its own copy for a corner): a first ramp sharper than that is already the user's to judge. */
const BASE_SHARE_MAX = 0.5;
/** A first ramp's peak, as a share of the change's bar: the quintic's (its own shortest over its length, to the field's power p); for the bank, its shape's, its rate's rise
 *  over its rounding ℓ (the Bloss cubic, 1.5·plateau/ℓ) over the bar (ROUTE_BAR, the same 3 g at a wheel 10 m out at 170 m/s as the adapter's BANK_BAR). Uncapped. */
/** The bank's shape a base names (extend's bankShape; null the quintic), or, named none, the rounded ramp: the panel's own bank (C's 923e0a3 call). */
const shapeOfBase = (base) => ('shape' in base ? base.shape : 'rounded');
function baseShare(ch, base, p) {
  const step = Math.abs(base.step), L = base.length, shape = ch === 'phi' ? shapeOfBase(base) : null;
  if (shape === 'rounded' || shape === 'swell') { const l = roundingOf(shape, L); return (1.5 * (step / (L - l))) / l / ROUTE_BAR; }
  if (isShares(shape)) { const N = 1 - (shape.rise + shape.fall) / 2; return (1.5 * (step / (L * N))) / (Math.min(shape.rise, shape.fall) * L) / ROUTE_BAR; }
  return Math.pow(minLaw(ch, step)[0] / L, p);
}
/**
 * The changes asked for, checked: { ch: { items: [{ from, target }], whole } } for each field with at least one. `changes` is { ch: [{ from, target }, ...] }; the L135
 * form `second: { ch: { from, target } }` is a one-item list. Change k runs from its mark to the next (or the piece's end) and ADDS the step from the target before it (the
 * first target, for change 1) to its own on top of the field as already laid (D642, see secondRamp); it is refused by name (BAD_SECOND: the field, which change, the
 * minimum) when shorter than secondMinM. The first mark is at or after the field's first ramp's end, or anywhere inside the piece when that ramp is the whole piece (which
 * keeps its whole-piece shape: until D642 it was squeezed into [0, the first mark]). Changes at the end of the list that add nothing are dropped.
 */
function changeLists(changes, second, targets, typed, length, Lof0, startV = () => null, shapeOf0 = () => null, deferred = []) {
  const given = (v) => v !== undefined && v !== null, raw = {};
  if (given(second)) {
    if (typeof second !== 'object' || Array.isArray(second)) throw new D.CoreError('BAD_SECOND', `second is { field: { from, target } }, got ${second}`);
    for (const [ch, v] of Object.entries(second)) if (given(v)) raw[ch] = [v];
  }
  if (given(changes)) {
    if (typeof changes !== 'object' || Array.isArray(changes)) throw new D.CoreError('BAD_SECOND', `changes is { field: [{ from, target }, ...] }, got ${changes}`);
    for (const [ch, v] of Object.entries(changes)) {
      if (!given(v)) continue;
      if (!Array.isArray(v)) throw new D.CoreError('BAD_SECOND', `the changes of ${ch} are a list [{ from, target }, ...], got ${JSON.stringify(v)}`);
      if (raw[ch]) throw new D.CoreError('BAD_SECOND', `${ch} is given both as second and as changes: give one`);
      raw[ch] = v;
    }
  }
  // an edge typed without a right one sets both sides (as its target does); its changes do too, unless the right edge was typed on its own
  if (raw.e && !raw.er && !(typed && given(typed.er))) raw.er = raw.e;
  const out = {};
  for (const ch of Object.keys(raw)) if (!CHANGE_CHANNELS.includes(ch)) throw new D.CoreError('BAD_TARGET', `a change moves ${CHANGE_CHANNELS.join(', ')} (the turn, climb, bank, width, cup and edges), got "${ch}"`);
  for (const ch of CHANGE_CHANNELS) {
    let items = raw[ch]; if (!items || !items.length) continue;
    const name = `the ${FIELD_NAMES[ch]} (${ch})`;
    if (!given(targets[ch])) throw new D.CoreError('BAD_SECOND', `a change of ${name} follows a first: give it a target too`);
    const R1 = Lof0(ch), whole = R1 >= length - 1e-9, lo = whole ? 0 : R1;
    items.forEach((it, k) => {
      const { from: F, target: T } = it || {};
      if (!Number.isFinite(T)) throw new D.CoreError('BAD_TARGET', `${name} ${changeName(ch, k)}: its target must be a finite number, got ${T}`);
      if (ch === 'c' && !(T >= 0 && T <= D.CUP_MAX)) throw new D.CoreError('BAD_CUP', `${name} ${changeName(ch, k)}: the cup must be from 0 to ${D.CUP_MAX} degrees, got ${T}`);
      if (ch === 'w' && !(T > 0)) throw new D.CoreError('BAD_TARGET', `${name} ${changeName(ch, k)}: the width must be more than 0 m, got ${T}`);
      if (k === 0 && !(Number.isFinite(F) && F > 0 && F >= lo && F < length)) throw new D.CoreError('BAD_SECOND', `${name} ${changeName(ch, 0)} starts ${whole ? 'inside the piece' : `at or after its first ramp's end (${lo} m)`} and before the piece's end (${length} m): from in ${whole ? `(0, ${length})` : `[${lo}, ${length})`}, got ${F}`);
      if (k > 0 && !(Number.isFinite(F) && F > items[k - 1].from && F < length)) throw new D.CoreError('BAD_SECOND', `${name} ${changeName(ch, k)} starts after change ${k} (${items[k - 1].from} m) and before the piece's end (${length} m), got ${F}`);
    });
    // D642: a change that ends where the value before it already is adds nothing; at the end of the list it is not laid at all, so the bytes are the piece's without it
    let n = items.length; for (let p = n ? (n > 1 ? items[n - 2].target : targets[ch]) : 0; n && items[n - 1].target === p; p = n > 1 ? items[n - 2].target : targets[ch]) n--;
    items = items.slice(0, n); if (!items.length) continue;
    // each change, from its mark to the next (or the end), at least the field's minimum (L135 row 6 for the bank; pane E's Amendment A for the rest)
    let prev = targets[ch];
    if (!probing) items.forEach(({ from: F, target: T }, k) => {   // a probe of builtMin is laid at the very length it tests, so it is not held to it
      const v0 = startV(ch), base = Lof0(ch) > F + 1e-9 && Number.isFinite(v0) ? { step: targets[ch] - v0, length: Lof0(ch), shape: shapeOf0(ch) } : null;   // D642: the first ramp still moving under it
      const end = k + 1 < items.length ? items[k + 1].from : length, what = k + 1 < items.length ? `change ${k + 2}'s mark` : "the piece's end";
      // the span is checked, not the shortest searched (E's 9a1a566f §5: one probe at most, so a drag stays quick); the shortest is searched only to name it when refused,
      // and where the built road is not monotone in the span (the search found a shorter one that holds), the refusal names the ceiling, which always does
      let minM = 0;
      // THE BANK IS READ ON THE BUILT ROAD (2026-11-10): a span the comfort length passes is laid as before; a shorter one is not refused here but checked once the piece
      // is laid, on the road as the adapter builds it (bankAsBuilt), so it is refused only where that road rounds it back over the hold
      // Under the bank's fit floor (or under the comfort length where that is shorter, a change of under 0.7°) it is refused here, by name, as before
      if (ch === 'phi' && !spanHolds(ch, prev, T, base, end - F)) {
        const X = secondMinM(ch, prev, T, base), need = Math.min(X, BANK_FIT_FLOOR_M);
        if (end - F >= need - 1e-9) { deferred.push({ k, F, end, what, prev, T, name, X, base }); prev = T; return; }
        // the limit it states, applied, must be laid (test/core_mirror_refusal.test.js): the fit floor is necessary, not enough, since at 26 m the road as built still decides
        // (a change the same way on a straight road is rounded back there), so the mark it names is the comfort length's, which is always laid
        throw Object.assign(new D.CoreError('BAD_SECOND', `${name} ${changeName(ch, k)}, from ${+prev.toPrecision(6)} to ${+T.toPrecision(6)}, needs at least ${need.toFixed(1)} m before ${what} (the built road rounds a shorter one back over the hold${X > need + 1e-9 ? `; ${X.toFixed(1)} m holds` : ''}): from at most ${(end - X).toFixed(1)}, got ${F}`), { channel: ch, change: k, needM: need });
      }
      if (!spanHolds(ch, prev, T, base, end - F)) {
        minM = secondMinM(ch, prev, T, base);
        if (minM <= end - F + 1e-9) {
          // The span asked is OVER the bar though a shorter one holds, so the built road is not monotone in the span (measured on +34.78 to -34.78 on a
          // rounded 1,000 m bank: holds 264 to about 440 m, over the bar from about 450 m). The ceiling named here as "from at most" allowed the very mark it refused (628.5, got 500).
          // The refusal stands, and names the limit that is true: the longest span below the asked one that holds, read by the metre, so the mark must start at or after end minus it.
          let S = Math.floor(end - F); while (S > minM && !spanHolds(ch, prev, T, base, S)) S--;
          if (spanHolds(ch, prev, T, base, S)) throw new D.CoreError('BAD_SECOND', `${name} ${changeName(ch, k)}, from ${+prev.toPrecision(6)} to ${+T.toPrecision(6)}, is laid over the bar by ${+(end - F).toFixed(1)} m before ${what} (the built road rounds a longer one back over the hold; ${S} m still holds): from at least ${(end - S).toFixed(1)}, got ${F}`);
          const c = ceilOf(ch, prev, T, base); minM = ch === 'phi' ? c.m : Math.max(SECOND_FLOOR_M, c.m);
        }
      }
      if (minM > 0) throw Object.assign(new D.CoreError('BAD_SECOND', `${name} ${changeName(ch, k)}, from ${+prev.toPrecision(6)} to ${+T.toPrecision(6)}, needs at least ${minM.toFixed(1)} m before ${what} (the built road rounds a shorter one back over the hold): from at most ${(end - minM).toFixed(1)}, got ${F}`), { channel: ch, change: k, needM: minM });
      prev = T;
    });
    out[ch] = { items: items.map(({ from, target }) => ({ from, target })), whole };
  }
  return out;
}

/**
 * THE FLOWING BANK (bankShape 'flow', with through: { phi: [{ at, target }, …] }; the keeper, 2026-11-24 02:46: "lets try improve the track builder so it can do those type
 * of smooth banked turns"; plan: lighthouse exo_memory/loop/plan_t180_smooth_banked_turns_2026-11-24.md, Part 2). Every other bank this file lays starts and ends each ramp
 * at REST (S′ = S″ = 0 at both ends: the first ramp, each change, each second bank), so a roll laid as a chain of changes halts at every mark, and a car feels each halt as
 * a step in the roll (measured on the flow lap: nine halts on one piece the checker passed clean, since it reads the roll over a 20 m chord). A flowing bank is one curve
 * over the piece: it starts at the piece before it (value, slope, and curvature 0), passes the first target at its transition (or at the piece's end) and each `through`
 * mark exactly, and arrives at the last of them at REST, holding it to the piece's end. Between the marks it is the curve of least bending, ∫ (φ″² + FLOW_TENSION·φ′²) ds,
 * which carries the roll across a mark instead of stopping it there: the least-bending curve through given points is the cubic spline with its knots at those points, so a
 * knot is inserted at each mark that has none within FLOW_SNAP_M (document.js insertKnots, Boehm: every other channel keeps its curve). Solved once, as a KKT system
 * (piecewise.cjs denseSolve: the bending's Gram matrix, read by 3-point Gauss per span, exact for these polynomials, with the marks and the start's curvature as constraints).
 * C2 at both of the piece's ends, so the next piece, which continues value and slope by a line, meets it C2 (test/core_bank_flow.test.js).
 * A mark where the bank turns back (the marks go one way into it and the other way out) is the bank's PEAK, and its roll is held at 0 there. Without that, the least bending
 * rounded the turn past the mark: on the banked S the bank went to -29.1° around a -27° mark (2.10° over). Tension (λ > 0, the plan's first answer) brought it under 0.5°
 * only at λ = 0.03, with the roll acceleration tripled (0.015 to 0.046 °/m²); the peak held at rest brought it to 0.14° with λ = 0 (2026-11-24, the sweep in the hand-back).
 */
const FLOW_SNAP_M = 1;   // a mark with a knot nearer than this is not given its own (marks are KNOT_GAP_M apart, so the knot of the last mark always lies after the mark before it)
const FLOW_TENSION = 0;   // λ in ∫ (φ″² + λ·φ′²), 1/m²: 0 is the least bending alone (see FLOW_PEAK_REST for why no tension)
const FLOW_PEAK_REST = true;   // a turning mark is a peak at rest (flowBank); false is the least bending alone
const GAUSS3 = [[-Math.sqrt(0.6), 5 / 9], [0, 8 / 9], [Math.sqrt(0.6), 5 / 9]];
/** The flowing bank's marks, checked (BAD_SECOND, by name): the first target at its transition, then each through mark, strictly after it by KNOT_GAP_M, inside the piece. */
function flowMarks(list, first, length) {
  if (list === undefined || list === null) return [first];
  if (!Array.isArray(list)) throw new D.CoreError('BAD_SECOND', `through.phi is a list of { at, target }, got ${typeof list}`);
  const out = [first];
  list.forEach((it, k) => {
    const { at, target } = it || {}, prev = out[out.length - 1];
    if (!Number.isFinite(at) || !Number.isFinite(target)) throw new D.CoreError('BAD_SECOND', `the bank's mark ${k + 1}: its at (m) and its target (rad) must each be a finite number, got ${at} and ${target}`);
    if (!(at > prev.at)) throw new D.CoreError('BAD_SECOND', `the bank's mark ${k + 1} at ${at} m must come after the one before it (${prev.at} m)`);
    if (at - prev.at < KNOT_GAP_M - 1e-9) throw new D.CoreError('BAD_SECOND', `the bank's mark ${k + 1} at ${at} m is under ${KNOT_GAP_M} m after the one before it (${prev.at} m)`);
    if (at > length + 1e-9) throw new D.CoreError('BAD_SECOND', `the bank's mark ${k + 1} at ${at} m is past the piece's length (${length} m)`);
    out.push({ at, target });
  });
  return out;
}
/**
 * WHAT A FLOWING BANK MAY DO (LAP 2, the librarian's ruling on a second reader's findings, lighthouse exo_memory/handback/p-smooth-bank-read-C_2026-11-24.md):
 * every list flowMarks accepts lays a bank inside its marks' range plus FLOW_ROOM (the bank it starts from counts as a mark), on the document and on the built
 * road, and never banks the wrong way between two marks of the same sign; a list that cannot is refused by name (BAD_SECOND), naming the mark and the room it
 * needs. The reader drew lists as a hand would and found the least bending alone laid one to −93.8° with every mark under 30°; and a fast rise into a slow one
 * overshoots MORE as the room grows (0 → 20° at 50 m → 21°: 5.3° past at 100 m of room, 13.9° at 200, measured 2026-11-24), so no room cures it and the solve
 * itself must stay inside. It does by rows read on the curve every FLOW_EVERY_M (inside the range, on the marks' side between two of one sign), and the least
 * bending inside them is the curve laid, found by Goldfarb and Idnani's dual method (flowInside). Bounding the control points instead (the convex hull) was
 * tried first and refused 112 of 160 drawn lists at the 5 m floor, most of them lists a curve can meet: near a mark of the other sign the hull asks a point to
 * be on both sides. A list whose least bending is already inside (the banked S) is never touched: it lays the same bytes as before.
 */
const FLOW_ROOM = 0.5 * Math.PI / 180;   // rad: how far past its marks' range a flowing bank may go (the ruling's 0.5°)
const FLOW_BUILT = 0.05 * Math.PI / 180;   // rad: of FLOW_ROOM, what is left to the road as built (the adapter's rounding moved a bank held at the bar 0.0025° past it, measured 2026-11-24)
const FLOW_HOLD = FLOW_ROOM - FLOW_BUILT;   // rad: where the curve is held on the document
const FLOW_EVERY_M = 0.25;   // m: how often the curve is held to the marks (every check reads it every 0.5 m from the piece's start, so each of those points is held)
const FLOW_SIDE = 1e-8;   // rad: how far on its side the curve is held between two marks of one sign (past the bank's 9-place rounding)
const FLOW_GI_MAX = 4000;   // flowInside's rows taken, at most (each step takes one; a few dozen are usual)
const FLOW_SEARCH_M = 5;   // m: the room search's steps past FLOW_NEAR_M, as probePeak's PROBE_STEP_M (then back down by the metre while it lays: flowRoom)
// m: the room search first tries every whole metre up to this, from the smallest (flowRoom). The second reader's finding 2: laying is not monotone in the move, and the
// search stepping back from its first 5 m step told +58 m where +0.5 lays. Measured on the reader's drawn refusals (pane O, LAP 4): every over-ask past 5 m had a whole
// metre within 10 that lays; trying every whole metre below the first step that lays (the least exactly) took 1.2 s a whole ask where a list needs 170 m, against 0.24
const FLOW_NEAR_M = 10;
// m: the knot spans tried, coarse to fine, between the marks either side of a mark the solve refuses, before it is refused (flowBank, flowRefined). The second reader's
// finding 3 (lighthouse exo_memory/handback/p-smooth-bank-read2-C_2026-11-24.md): its refusals were short of free control points, not of metres; knotM 5 laid 43 of 72
// at the 5 m floor. Measured on those 72 (pane O, LAP 4): knots added only there lay 48, a median of 5 knots and 177 saved bytes (max 15 and 527); added over every
// stretch up to the last mark, 49, at 11 and 390 (max 49 and 1775)
const FLOW_REFINE_M = [10, 5, 2.5];
let flowInner = false;   // set while the room search lays a trial (flowRoom): a refusal then is the trial's answer, not a search of its own
/** A flowing bank that is not what the marks ask, read every 0.5 m by v(s) (rad) over [0, L]: past the range of `all` ({ at, target }, the start included) by more
 *  than FLOW_ROOM, or the wrong way between two of them of the same sign. Returns { s, v, why } or null. */
function flowWrong(v, all, L) {
  const hi = Math.max(...all.map((m) => m.target)), lo = Math.min(...all.map((m) => m.target));
  for (let s = 0; s <= L + 1e-9; s += 0.5) {
    const x = v(Math.min(s, L));
    if (x > hi + FLOW_ROOM || x < lo - FLOW_ROOM) return { s, v: x, why: `leaves its marks' range (${+(lo / DEG_).toFixed(2)}° to ${+(hi / DEG_).toFixed(2)}°) by more than ${FLOW_ROOM / DEG_}°` };
    const j = all.findIndex((m) => m.at > s);
    if (j > 0 && all[j - 1].target * all[j].target > 0 && x * all[j - 1].target < -1e-9) return { s, v: x, why: `banks the wrong way between two marks of the same sign` };
  }
  return null;
}
const DEG_ = Math.PI / 180;
/** The flowing bank laid on `piece` (the piece as laid, every other channel final): knots at the marks, then the bank's control points solved. Returns
 *  { piece } or { fail: { kind, k } }: kind 'joint' (the joint's roll acceleration has no free point to carry it), 'mark' (mark k's conditions outnumber the free
 *  points that reach it), 'range' (no curve through the marks stays inside them); k indexes `marks` (0 is the first target). Never throws for what the marks ask. */
function flowSolve(piece, marks, v0, m0, a0 = 0) {   // v0, m0, a0: the bank, its rate and its roll acceleration at the joint (C2)
  const near = (P, s) => P.knots.some((h) => Math.abs(h - s) < FLOW_SNAP_M);
  const ins = [...new Set(marks.map((m) => +m.at.toFixed(4)).filter((s) => s > 0.5 && s < piece.length - 0.5 && !near(piece, s)))].sort((a, b) => a - b);
  const P = D.insertKnots(piece, ins), U = D.knotVector(P), L = P.length, n = P.channels.phi.length, dec = D.DEC.phi;
  const last = marks[marks.length - 1], anchor = last.at >= L - 0.5 ? L : P.knots.reduce((a, h) => (Math.abs(h - last.at) < Math.abs(a - last.at) ? h : a), L);
  // fixed: the joint's two (the head's value and slope continued) and every point whose support reaches past the anchor (the hold), with the last three always
  const fixed = new Map([[0, v0], [1, v0 + (m0 * U[4]) / 3]]);
  for (let i = 2; i < n; i++) if (U[i + 4] > anchor + 1e-9 || i >= n - 3) fixed.set(i, last.target);
  // the bending's Gram matrix over [0, anchor] (the hold adds nothing), 3-point Gauss per span: φ″ is linear and φ′ quadratic on a span, so both squares are read exactly
  const Q = Array.from({ length: n }, () => new Float64Array(n));
  for (let k = 3; k < n; k++) {
    const a = U[k], b = Math.min(U[k + 1], anchor); if (!(b > a)) continue;
    for (const [x, w] of GAUSS3) {
      const s = (a + b) / 2 + ((b - a) / 2) * x, B = basis(U, s), W = (w * (b - a)) / 2;
      for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) Q[B.first + p][B.first + q] += W * (B.D2[p] * B.D2[q] + FLOW_TENSION * B.D1[p] * B.D1[q]);
    }
  }
  // the constraints, each a row over all n points: curvature 0 at the start, and each mark before the last passed exactly; k names whose it is (−1 the joint)
  const rows = [];
  { const B = basis(U, 0), r = new Float64Array(n); for (let p = 0; p < 4; p++) r[B.first + p] = B.D2[p]; rows.push({ r, d: a0, k: -1 }); }
  marks.slice(0, -1).forEach((m, k) => { const B = basis(U, Math.min(m.at, L)), r = new Float64Array(n); for (let p = 0; p < 4; p++) r[B.first + p] = B.N[p]; rows.push({ r, d: m.target, k }); });
  // a mark where the bank turns back (the marks go one way into it and the other way out) is the bank's peak there: its roll is 0 at the mark, so the curve does not
  // round the turn past it (row 5: with the least bending alone the bank went 2.1° past a -27° peak, measured 2026-11-24)
  if (FLOW_PEAK_REST) marks.slice(0, -1).forEach((m, k) => { const before = k ? marks[k - 1].target : v0, after = marks[k + 1].target;
    if ((m.target - before) * (after - m.target) < 0) { const B = basis(U, Math.min(m.at, L)), r = new Float64Array(n); for (let p = 0; p < 4; p++) r[B.first + p] = B.D1[p]; rows.push({ r, d: 0, k }); } });
  // the free points and the rows they carry: a row with no free point is CHECKED against the fixed ones, never dropped (the reader's finding 3: with the transition one
  // number, the joint's row lost its last free point and the joint went C1 without a word); a row whose free part depends on the rows before it is a mark with too
  // little room (finding 2: two conditions on one free point)
  const free = []; for (let i = 0; i < n; i++) if (!fixed.has(i)) free.push(i);
  const pos = new Map(free.map((i, k) => [i, k])), nf = free.length, live = [];
  for (const row of rows) {
    if (free.some((i) => Math.abs(row.r[i]) > 0)) { live.push(row); continue; }
    let res = row.d, size = Math.abs(row.d); for (const [j, x] of fixed) { res -= row.r[j] * x; size += Math.abs(row.r[j] * x); }
    if (Math.abs(res) > 1e-9 * size + 1e-15) return { fail: { kind: row.k < 0 ? 'joint' : 'mark', k: Math.max(0, row.k) } };
  }
  const dep = flowDependent(live, free);
  if (dep) return { fail: { kind: dep.k < 0 ? 'joint' : 'mark', k: Math.max(0, dep.k) } };
  // the least bending through the marks (the KKT system, solved once): the curve laid whenever it already stays inside what the marks ask
  const nc = live.length, A = Array.from({ length: nf + nc }, () => new Array(nf + nc).fill(0)), rhs = new Array(nf + nc).fill(0);
  for (const i of free) {
    const a = pos.get(i); for (const j of free) A[a][pos.get(j)] = Q[i][j];
    for (const [j, c] of fixed) rhs[a] -= Q[i][j] * c;
  }
  live.forEach(({ r, d }, c) => {
    let v = d; for (const [j, x] of fixed) v -= r[j] * x;
    for (const i of free) { A[nf + c][pos.get(i)] = r[i]; A[pos.get(i)][nf + c] = r[i]; }
    rhs[nf + c] = v;
  });
  const x = nf + nc ? denseSolve(A, rhs) : [];
  let y = x.slice(0, nf);
  // what the marks ask of the curve, read every FLOW_EVERY_M: inside their range (the start included) by FLOW_HOLD, and on their side between two of the same sign.
  // Each is a row c·y ≥ b on the free points (the fixed ones moved to b); one with no free point is checked as it stands (the joint or the hold decides it)
  const all = [{ at: 0, target: v0 }, ...marks], top = Math.max(...all.map((m) => m.target)) + FLOW_HOLD, bot = Math.min(...all.map((m) => m.target)) - FLOW_HOLD, ineq = [];
  for (let s = 0; s <= anchor + 1e-9; s += FLOW_EVERY_M) {
    const B = basis(U, Math.min(s, anchor)), j = all.findIndex((m) => m.at > s), same = j > 0 && all[j - 1].target * all[j].target > 0 ? Math.sign(all[j].target) : 0;
    const lo = same > 0 ? Math.max(bot, FLOW_SIDE) : bot, hi = same < 0 ? Math.min(top, -FLOW_SIDE) : top;
    for (const [sg, b] of [[1, lo], [-1, -hi]]) {   // N·P ≥ lo, and −N·P ≥ −hi
      const c = new Float64Array(nf); let bb = b, any = false;
      for (let p = 0; p < 4; p++) { const i = B.first + p, v = sg * B.N[p]; if (pos.has(i)) { c[pos.get(i)] = v; any = any || v !== 0; } else bb -= v * fixed.get(i); }
      if (any) ineq.push({ c, b: bb });
      else if (bb > 1e-12) return { fail: { kind: s <= U[4] + 1e-9 ? 'joint' : 'range', k: flowSteepest(all) } };
    }
  }
  const slack = (q, v) => { let t = -q.b; for (let a = 0; a < nf; a++) t += q.c[a] * v[a]; return t; };
  if (ineq.some((q) => slack(q, y) < -1e-12)) {
    y = flowInside(free.map((i) => Float64Array.from(free, (j) => Q[i][j])), y, live.map(({ r }) => Float64Array.from(free, (i) => r[i])), ineq);
    if (!y) return { fail: { kind: 'range', k: flowSteepest(all) } };
  }
  const C = new Array(n);
  for (let i = 0; i < n; i++) C[i] = Number((fixed.has(i) ? fixed.get(i) : y[pos.get(i)]).toFixed(dec)) + 0;
  const out = { ...P, channels: { ...P.channels, phi: C } };
  // read once more as laid (rounded to the bank's places), every 0.5 m as every check reads it
  const w = flowWrong((s) => D.channelValue(out, 'phi', s), all, L);
  return w ? { fail: { kind: w.s <= U[4] + 1e-9 ? 'joint' : 'range', k: flowSteepest(all) } } : { piece: out };
}
/**
 * The least bending ½yᵀGy (+ the fixed points' part, already in y0's optimum) on the free points y, through the marks (E·y fixed, as y0 meets them) and inside
 * what they ask (each q.c·y ≥ q.b): Goldfarb and Idnani's dual method (Math. Programming 27, 1983, "A numerically stable dual method for solving strictly convex
 * quadratic programs"), dense, for a few dozen points. It starts from y0, the least bending through the marks alone, adds the row most violated, and keeps every
 * multiplier of an inequality ≥ 0 on the way (dropping a row whose multiplier reaches 0), so it ends at the constrained optimum in finitely many steps, or finds
 * that no curve meets every row (null). G is positive definite on the free points (the joint's two are fixed, and so is every point past the anchor).
 */
function flowInside(G, y0, E, ineq) {
  const nf = y0.length, dot = (a, b) => { let s = 0; for (let k = 0; k < nf; k++) s += a[k] * b[k]; return s; };
  const Gi = flowInverse(G), mul = (v) => Gi.map((row) => dot(row, v));   // G⁻¹ is symmetric, as G is
  const slack = (q, v) => dot(q.c, v) - q.b;
  const GE = E.map(mul), act = [], GA = [], u = [], on = new Uint8Array(ineq.length);
  let y = Float64Array.from(y0);
  for (let it = 0; it < FLOW_GI_MAX; it++) {
    let p = -1, worst = -1e-12; ineq.forEach((q, k) => { if (!on[k]) { const s = slack(q, y); if (s < worst) { worst = s; p = k; } } });
    if (p < 0) return y;
    const np = ineq[p].c, Gn = mul(np); let up = 0;
    for (let inner = 0; ; inner++) {
      if (inner > ineq.length + nf) return null;   // a guard against a cycle the theory rules out (rounding)
      const N = [...E, ...act.map((k) => ineq[k].c)], GN = [...GE, ...GA], ne = E.length;
      let r = [], z = Gn;
      if (N.length) {
        const M = N.map((ci) => GN.map((g) => dot(ci, g)));
        r = denseSolve(M, N.map((ci) => dot(ci, Gn)));
        z = Gn.map((v, a) => { let s = v; for (let j = 0; j < GN.length; j++) s -= GN[j][a] * r[j]; return s; });
      }
      let t1 = Infinity, l = -1;
      for (let j = 0; j < act.length; j++) { const rj = r[ne + j]; if (rj > 1e-14) { const t = u[j] / rj; if (t < t1) { t1 = t; l = j; } } }
      const zn = dot(z, np), t2 = zn > 1e-10 * dot(np, Gn) ? -slack(ineq[p], y) / zn : Infinity;
      if (t1 === Infinity && t2 === Infinity) return null;   // no curve meets the rows taken so far and this one
      const t = Math.min(t1, t2);
      if (t2 !== Infinity) for (let a = 0; a < nf; a++) y[a] += t * z[a];
      for (let j = 0; j < act.length; j++) u[j] -= t * r[ne + j];
      up += t;
      if (t === t2) { act.push(p); GA.push(Gn); u.push(up); on[p] = 1; break; }
      on[act[l]] = 0; act.splice(l, 1); GA.splice(l, 1); u.splice(l, 1);
    }
  }
  return null;
}
/** The inverse of a symmetric positive definite matrix (rows of Float64Array), Gauss–Jordan with partial pivoting. */
function flowInverse(G) {
  const n = G.length, M = G.map((row, i) => { const r = new Float64Array(2 * n); r.set(row); r[n + i] = 1; return r; });
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c]; if (!(Math.abs(d) > 1e-300)) throw new D.CoreError('BAD_SECOND', 'a flowing bank: the bending is singular on its free points');
    for (let j = 0; j < 2 * n; j++) M[c][j] /= d;
    for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c]; if (k) for (let j = 0; j < 2 * n; j++) M[r][j] -= k * M[c][j]; }
  }
  return M.map((r) => r.slice(n));
}
/** The first of `rows` (in their order: the joint, then each mark and its peak) whose free part depends on the rows before it (Gaussian elimination, partial
 *  pivoting, relative to the row's own size); null when every row has a free point of its own. */
function flowDependent(rows, free) {
  const basisRows = [];
  for (const row of [...rows].sort((a, b) => a.k - b.k)) {
    const v = free.map((i) => row.r[i]), size = Math.max(...v.map(Math.abs));
    for (const { v: b, p } of basisRows) { const f = v[p] / b[p]; if (f) for (let j = 0; j < v.length; j++) v[j] -= f * b[j]; }
    let p = 0; for (let j = 1; j < v.length; j++) if (Math.abs(v[j]) > Math.abs(v[p])) p = j;
    if (!(Math.abs(v[p]) > 1e-9 * size)) return row;
    basisRows.push({ v, p });
  }
  return null;
}
/** The mark ending the steepest stretch of the list (the change per metre from the mark before), where a refusal for range looks first: index into the list without the start. */
function flowSteepest(all) {
  let k = 0, top = -1;
  for (let j = 1; j < all.length; j++) { const r = Math.abs(all[j].target - all[j - 1].target) / (all[j].at - all[j - 1].at); if (r > top) { top = r; k = j - 1; } }
  return k;
}
/** The flowing bank on `piece`, or its refusal by name: flowSolve, and when it fails, the room it needs (flowRoom with `trial`, which lays the list with the marks
 *  moved and says whether it lays). Returns the piece. */
function flowBank(piece, marks, v0, m0, a0, trial) {
  const r = flowSolve(piece, marks, v0, m0, a0);
  if (r.piece) return r.piece;
  // refused: tried again with knots added around the mark it refused, coarse to fine (FLOW_REFINE_M); a list that lays as it is never gets them, so its bytes are
  // today's. A refusal that stands is the last try's (what is still wrong once the knots are there)
  let fail = r.fail;
  for (const h of FLOW_REFINE_M) {
    const P = flowRefined(piece, marks, h, r.fail.k); if (!P) continue;   // around the mark first refused at every span (measured: 48 of the reader's 72 lay so, 46 following each try's own)
    const r2 = flowSolve(P, marks, v0, m0, a0);
    if (r2.piece) return r2.piece;
    fail = r2.fail;
  }
  throw flowRefusal(fail, marks, piece.length, trial);
}
/** `piece` with knots added between the marks either side of mark k (0 the first target; from the joint for the first), so no span there is longer than h m: each span
 *  between the piece's knots and the marks split evenly (insertKnots, Boehm: every other channel keeps its curve). null when no span there is longer than h. */
function flowRefined(piece, marks, h, k) {
  const last = marks[marks.length - 1].at, lo = k ? marks[k - 1].at : 0, hi = k + 1 < marks.length ? marks[k + 1].at : last;
  const B = [...new Set([0, ...piece.knots.filter((x) => x > 0 && x < last), ...marks.map((m) => m.at), last].map((x) => +x.toFixed(4)))].sort((x, y) => x - y), add = [];
  for (let i = 1; i < B.length; i++) {
    const x0 = B[i - 1], x1 = B[i]; if (x1 <= lo + 1e-9 || x0 >= hi - 1e-9) continue;
    const n = Math.ceil((x1 - x0) / h - 1e-9); for (let j = 1; j < n; j++) add.push(+(x0 + ((x1 - x0) * j) / n).toFixed(4));
  }
  const ins = add.filter((x) => x > 0.5 && x < piece.length - 0.5);
  return ins.length ? D.insertKnots(piece, ins) : null;
}
const FLOW_WHY = {
  joint: 'the joint has no free control point to carry the roll the road before it ends with',
  mark: 'it has fewer free control points to meet it than it has conditions there',
  range: `no curve through the marks stays inside their range (plus ${FLOW_ROOM / DEG_}°) and on their side between marks of one sign`,
  built: `the road as built leaves the marks' range (plus ${FLOW_ROOM / DEG_}°) or banks the wrong way there`,
};
/** The refusal for `fail` ({ kind, k }), by name, with the room it needs: the first stretch, from the mark before, that lays the list when it is that long. */
function flowRefusal(fail, marks, L, trial) {
  if (flowInner || !trial) return new D.CoreError('BAD_SECOND', `a flowing bank ${FLOW_WHY[fail.kind]} (mark ${fail.k})`);   // a trial's answer: the search reads only that it failed
  if (fail.kind === 'joint') return new D.CoreError('BAD_SECOND', `a flowing bank: ${FLOW_WHY.joint}: the joint needs a knot of the bank's own inside its first target's ${+marks[0].at.toFixed(1)} m (give the transition for the bank alone, transition: { phi: … }, which lays one)`);
  const room = flowRoom(marks, L, trial, fail.k);
  const name = (k) => (k ? `the bank's mark ${k} at ${+marks[k].at.toFixed(1)} m` : `the first target at ${+marks[0].at.toFixed(1)} m`);
  if (!room) return new D.CoreError('BAD_SECOND', `${name(fail.k)}: ${FLOW_WHY[fail.kind]}; it needs more room than the piece's ${L} m leaves after the mark before it`);
  const gap = +(marks[room.k].at - (room.k ? marks[room.k - 1].at : 0)).toFixed(1);
  // not "at least": laying is not monotone in the move, so a smaller move than the one found can lay (the second reader's finding 2; flowRoom)
  return new D.CoreError('BAD_SECOND', `${name(room.k)} needs ${room.need} m after ${room.k ? 'the mark before it' : 'the joint'} (it has ${gap} m): ${FLOW_WHY[fail.kind]}`);
}
/** The room a refusal names: for the stretch ending at mark k (and, failing that, every other stretch, the steepest first), a stretch that lays the list with that
 *  mark and every mark after it moved on by the same metres: the least whole metre up to FLOW_NEAR_M that lays, else up in FLOW_SEARCH_M steps to the first that lays
 *  and back down by the metre while it lays (as probePeak searches). Laying is not monotone in the move (the second reader's finding 2: a list laid at +27, +65..+67
 *  and +72 on), so past FLOW_NEAR_M a smaller move than the one named can lay, and the refusal does not say "at least". The first target moves only when `trial`
 *  can move it (trial.first). null when no stretch inside the piece lays it at a step tried. */
function flowRoom(marks, L, trial, k0) {
  const order = [k0, ...marks.map((_, k) => k).filter((k) => k !== k0).sort((a, b) => Math.abs(marks[b].target - (b ? marks[b - 1].target : 0)) / (marks[b].at - (b ? marks[b - 1].at : 0)) - Math.abs(marks[a].target - (a ? marks[a - 1].target : 0)) / (marks[a].at - (a ? marks[a - 1].at : 0)))];
  for (const k of order) {
    if (k === 0 && !trial.first) continue;
    const top = L - marks[marks.length - 1].at, ok = (dm) => { flowInner = true; try { return trial.lays(marks.map((m, j) => (j >= k ? { at: +(m.at + dm).toFixed(4), target: m.target } : m))); } finally { flowInner = false; } };
    const near = Math.min(FLOW_NEAR_M, Math.floor(top));
    let dm = null;
    for (let d = 1; d <= near && dm === null; d++) if (ok(d)) dm = d;
    if (dm === null) {
      let d = near, lays = false;
      while (d < top) { d = Math.min(top, d + FLOW_SEARCH_M); if (ok(d)) { lays = true; break; } }
      if (!lays) continue;
      while (d - 1 > near && ok(d - 1)) d -= 1;
      dm = d;
    }
    return { k, need: +(marks[k].at + dm - (k ? marks[k - 1].at : 0)).toFixed(1) };
  }
  return null;
}
/** `opts` with the flowing bank's marks replaced by `m` (m[0] the first target, at its transition; the rest the through list). */
function flowMoved(opts, m) {
  const t = opts.transition && typeof opts.transition === 'object' ? { ...opts.transition, phi: m[0].at } : opts.transition;
  return { ...opts, transition: t, through: { ...(opts.through || {}), phi: m.slice(1) } };
}
/** Whether `lay` lays: true, or false for the core's own refusal; anything else is thrown on (a trial never hides a fault). */
function flowLays(lay) {
  try { lay(); return true; } catch (e) { if (e instanceof D.CoreError) return false; throw e; }
}
/** A flowing piece on the road as built: the adapter's bank of `piece` after the piece before it (as bankAsBuilt reads it), held to the marks as the document is.
 *  Returns the refusal's fail ({ kind: 'built', k }) or null. */
function flowBuiltWrong(doc, piece, marks, v0) {
  const A = require('./adapter.js');   // at call time, as bankAsBuilt
  const before = doc.pieces.length ? doc.pieces[doc.pieces.length - 1] : null, mini = { ...doc, closed: false, pieces: before && before.type === 'road' ? [before, { ...piece, id: before.id + '+' }] : [{ ...piece, id: 'flow' }] };   // its id is appendPiece's to give; the path checks the document, so it is given one no other piece has
  if (!A.bankPlan(mini)[mini.pieces.length - 1].fn) return null;   // built as the document lays it, and the document is held FLOW_BUILT inside (flowSolve)
  // re-rounded: read on the road the adapter builds (its path, every 0.5 m), the piece's own metres measured from its start
  const off = mini.pieces.length - 1 ? before.length : 0, S = A.toPath(mini, { step: 0.5 }).path.samples;
  const at = (s) => { let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m].s <= off + s) lo = m; else hi = m; } return (Math.abs(S[hi].s - off - s) < Math.abs(S[lo].s - off - s) ? S[hi] : S[lo]).roll; };
  const all = [{ at: 0, target: v0 }, ...marks];
  return flowWrong(at, all, piece.length) ? { kind: 'built', k: flowSteepest(all) } : null;
}

// D677 C1, THE LANDING'S CROSS-SECTION (the plan: lighthouse exo_memory/loop/plan_t180_cross_section_2026-11-26.md (c)): when the track ends in a flight, the
// cross-section typed in `first` is the landing's START, as on an empty track; nothing morphs across the air (src/core/adapter.js) and the document asks the landing
// only to start level at the flight's bank (document.js landingProblem), so the format already holds it. Only these channels: a turn, climb, offset or bank in
// `first` would break that level start, so they are not read here (the start is endState's, document.js afterFlight). A blank channel carries the take-off's, as before.
const LANDING_FIRST = Object.freeze(['w', 'c', 'e', 'er', 's', 'wd']);
const endsInFlight = (doc) => doc.pieces.length > 0 && doc.pieces[doc.pieces.length - 1].type === 'flight';
/** The state a new piece starts from (D.endState), with the typed cross-section as the start of a landing after a bare flight (null on an empty track, as endState). */
function landingStart(doc, first) {
  const e = D.endState(doc);
  if (!e || !first || !endsInFlight(doc)) return e;
  const typed = LANDING_FIRST.filter((ch) => first[ch] !== undefined && first[ch] !== null);
  return typed.length ? { ...e, ...Object.fromEntries(typed.map((ch) => [ch, { v: first[ch], m: 0 }])) } : e;
}
/** The KIND a new piece with no cup or tube target starts as on a track that is not empty: a cup when a cup is typed as a landing's start after a bare flight,
 *  else the head's (D.endKind). It is extend's own rule below (`kind`, startTyped && given(f0.c)), for a reader that builds the same start elsewhere (sharp.js probe; A's read, F1). */
function landingKind(doc, first) {
  return endsInFlight(doc) && first && first.c !== undefined && first.c !== null ? 'cup' : D.endKind(doc);
}

function extend(doc, opts = {}) {
  let { length, transition, targets = {}, family, knotM, first, grip, bankShape, startShapes, second, changes } = opts;
  if (bankShape !== undefined && bankShape !== null && bankShape !== 'rounded' && bankShape !== 'swell' && bankShape !== 'flow' && !isShares(bankShape)) throw new D.CoreError('BAD_SHAPE', `bankShape is 'rounded', 'swell', 'flow', { rise, fall } or left out, got ${bankShape}`);
  // THE FLOWING BANK (flowBank, above): through marks only on the bank, only with bankShape 'flow', never with the bank's changes, and after a first target
  const through = opts.through === undefined || opts.through === null ? null : opts.through, flow = bankShape === 'flow';
  if (through !== null) {
    if (typeof through !== 'object' || Array.isArray(through)) throw new D.CoreError('BAD_TARGET', `through maps the bank (phi) to its marks, got ${through}`);
    const other = Object.keys(through).find((k) => k !== 'phi'); if (other) throw new D.CoreError('BAD_TARGET', `through is for the bank only (phi), got "${other}"`);
    if (through.phi !== undefined && !flow) throw new D.CoreError('BAD_TARGET', `through marks the bank's flowing curve: it needs bankShape 'flow', got ${bankShape}`);
  }
  if (flow) {
    if (!(targets && Number.isFinite(targets.phi))) throw new D.CoreError('BAD_TARGET', "bankShape 'flow' passes the bank through its marks from a first target: give targets.phi (and its transition)");
    if ((changes && changes.phi !== undefined && changes.phi !== null) || (second && second.phi !== undefined && second.phi !== null)) throw new D.CoreError('BAD_TARGET', "a flowing bank's marks are its through list: give through or the bank's changes, one or the other");
  }
  if (isShares(bankShape)) rampShape(0.5, bankShape.rise, bankShape.fall);   // the shares are checked before anything is laid
  const shape = bankShape === 'rounded' || bankShape === 'swell' || isShares(bankShape) ? bankShape : null;   // 'flow' is laid as a plain bank first, then solved (flowBank)
  // THE CUP AND EDGE AT START TAKE A SHAPE TOO (the user, 2026-10-30, choosing candidate F: "F looks good we can try it"), AND THE WIDTH (22:23: "the start should work
  // the same for the width as well, so it gradually comes in"): opts.startShapes { c, e, er, w }, each
  // { rise, fall }, is laid as a shaped bank at start is (rampShape, knots across its rise and fall), but ONLY where that channel's ramp is short; a whole-piece
  // ramp keeps the quintic. Left out, nothing moves. A right edge with no shape of its own follows the edge's, as its ramp does.
  if (startShapes !== undefined && startShapes !== null) {
    if (typeof startShapes !== 'object' || Array.isArray(startShapes)) throw new D.CoreError('BAD_SHAPE', `startShapes maps c, e, er and w to { rise, fall }, got ${startShapes}`);
    for (const [ch, sh] of Object.entries(startShapes)) {
      if (!['c', 'e', 'er', 'w', 'wd'].includes(ch)) throw new D.CoreError('BAD_SHAPE', `startShapes takes c, e, er, w and wd (the bank's is bankShape), got "${ch}"`);
      if (!isShares(sh)) throw new D.CoreError('BAD_SHAPE', `the start shape of ${ch} is { rise, fall }, got ${sh}`);
      rampShape(0.5, sh.rise, sh.fall);   // the shares are checked before anything is laid
    }
    if (startShapes.e && !startShapes.er) startShapes = { ...startShapes, er: startShapes.e };
    if (startShapes.w && !startShapes.wd) startShapes = { ...startShapes, wd: startShapes.w };   // a right width with no shape of its own follows the width's
  }
  if (!(length > 0)) throw new D.CoreError('BAD_LENGTH', `extend needs a positive length, got ${length}`);
  // er, the RIGHT edge angle (document.js): an edge angle typed without a right one sets both sides, as before er existed; a right one typed alone
  // splits them. Its ramp follows e's unless it has its own.
  const set = (v) => v !== undefined && v !== null;
  if (set(targets.e) && !set(targets.er)) targets = { ...targets, er: targets.e };
  if (first && set(first.e) && !set(first.er)) first = { ...first, er: first.e };
  if (transition !== null && typeof transition === 'object' && !Array.isArray(transition) && transition.e !== undefined && transition.er === undefined) transition = { ...transition, er: transition.e };
  for (const k of Object.keys(targets)) if (!D.CHANNELS.includes(k)) throw new D.CoreError('BAD_TARGET', `no channel "${k}" (known: ${D.CHANNELS.join(', ')})`);
  if (targets.c !== undefined && targets.c !== null && !(Number.isFinite(targets.c) && targets.c >= 0 && targets.c <= D.CUP_MAX)) throw new D.CoreError('BAD_CUP', 'the cup target must be from 0 to ' + D.CUP_MAX + ' degrees, got ' + targets.c);
  if (first && first.c !== undefined && !(Number.isFinite(first.c) && first.c >= 0 && first.c <= D.CUP_MAX)) throw new D.CoreError('BAD_CUP', 'the first piece cup must be from 0 to ' + D.CUP_MAX + ' degrees, got ' + first.c);
  const given = (v) => v !== undefined && v !== null;
  for (const [where, o] of [['target', targets], ['first-piece', first || {}]]) {
    // an edge may be below 0 (the zone turns down); how far is the floor's, against the profile it sits on, below
    if (given(o.e) && !Number.isFinite(o.e)) throw new D.CoreError('BAD_EDGE', `the ${where} edge angle e must be a number of degrees, got ${o.e}`);
    if (given(o.er) && !Number.isFinite(o.er)) throw new D.CoreError('BAD_EDGE', `the ${where} right edge angle er must be a number of degrees, got ${o.er}`);
    if (given(o.s) && !(Number.isFinite(o.s) && o.s >= D.S_MIN && o.s <= D.S_MAX)) throw new D.CoreError('BAD_EDGE', `the ${where} edge start s must be from ${D.S_MIN} to ${D.S_MAX} of the half-width, got ${o.s}`);
    if (given(o.t) && !(Number.isFinite(o.t) && o.t >= 0 && o.t <= D.TUBE_MAX)) throw new D.CoreError('BAD_TUBE', `the ${where} tube sweep t must be from 0 to ${D.TUBE_MAX} degrees, got ${o.t}`);
    if (given(o.c) && given(o.t)) throw new D.CoreError('BAD_TARGET', `a piece is a cup or a tube, not both: the ${where} gives a cup c and a tube sweep t`);
  }
  // one ramp length per channel: a number is the same for all (as before); a map gives some channels their own, the rest use the piece's length
  const perChannel = transition !== null && typeof transition === 'object' && !Array.isArray(transition), ramp = {};
  if (perChannel) {
    for (const [ch, v] of Object.entries(transition)) {
      if (!D.CHANNELS.includes(ch)) throw new D.CoreError('BAD_TRANSITION', `the transition map has no channel "${ch}" (known: ${D.CHANNELS.join(', ')})`);
      const R = v === 'start' ? startRampM(length, knotM) : v;
      if (!(Number.isFinite(R) && R > 0 && R <= length)) throw new D.CoreError('BAD_TRANSITION', `the transition of ${ch} must be in (0, length] or 'start', got ${v}`);
      ramp[ch] = R;
    }
  } else {
    const Lt = transition === undefined ? length : transition;
    if (!(Lt > 0 && Lt <= length)) throw new D.CoreError('BAD_TRANSITION', `the transition must be in (0, length], got ${Lt}`);
  }
  const Lof0 = (ch) => (perChannel ? (ramp[ch] === undefined ? length : ramp[ch]) : transition === undefined ? length : transition);
  // L135 THE SECOND BANK, L139 ANY NUMBER OF CHANGES ON EVERY FIELD: checked here, where each first ramp's end is known. D642: every first ramp keeps its own length (a
  // whole-piece one is no longer squeezed into [0, its first mark]: the keeper, 19:54Z, "it makes it more sharp and takes the original shape away"). See changeLists.
  const deferred = [], head0 = landingStart(doc, first), lists = changeLists(changes, second, targets, opts.targets, length, Lof0, (ch) => (head0 && head0[ch] ? head0[ch].v : first && Number.isFinite(first[ch]) ? first[ch] : null), (ch) => (ch === 'phi' ? shape : null), deferred);   // the bank's own shape, named (null: the quintic)
  if (opts.bankCheck === 'list') return deferred;   // checkBankAsBuilt's question: which bank changes the built road must decide
  const Lof = Lof0;
  const shortRamps = Object.keys(ramp).filter((ch) => ramp[ch] < length - 1e-9 && targets[ch] !== undefined && targets[ch] !== null);
  const shapeOf = (ch) => (ch === 'phi' ? shape : (startShapes && shortRamps.includes(ch) && startShapes[ch]) || null);   // the bank's shape, or a cup's or edge's at start
  const last = [...doc.pieces].reverse().find((P) => P.type === 'road');
  const fam = family || (last ? last.family : 'bowl');
  let from = landingStart(doc, first), held = true; const from0 = from;   // from0: null on an empty track (the at-start `first` applies)
  const startTyped = !from0 || endsInFlight(doc);   // `first` starts the piece: on an empty track, and (its cross-section) after a bare flight (D677 C1)
  const f0 = first || {}, kind = given(targets.c) ? 'cup' : given(targets.t) ? 'tube' : startTyped && given(f0.c) ? 'cup' : !from && given(f0.t) ? 'tube' : D.endKind(doc), cup = kind === 'cup', tube = kind === 'tube';
  if (cup && from && from.c.v > D.CUP_MAX + 1e-6) throw new D.CoreError('BAD_CUP', `a cup cannot start where the tube before it ends: its edge is ${from.c.v.toFixed(2)}° (t/2), past the cup's ${D.CUP_MAX}°; open the tube to a sweep of ${2 * D.CUP_MAX}° or less first (t <= ${2 * D.CUP_MAX}), then switch to a cup`);
  const lastEnd = last && last.edge ? D.pieceEnd(last) : null, lastE = lastEnd && lastEnd.e, lastER = lastEnd && lastEnd.er;
  const live = (x) => !!(x && (Math.abs(x.v) > 1e-9 || Math.abs(x.m) > 1e-9));   // a side still turning its edge
  const edge = given(targets.e) || given(targets.er) || given(targets.s) || (startTyped && (given(f0.e) || given(f0.er) || given(f0.s))) || live(lastE) || live(lastER);
  // D677 (b): the right side has its own width on this piece when one is typed (the target, the at-start first, a change) or the road before still has one; a track
  // that never had one lays a piece with none, so its bytes do not move
  const lastWd = last && last.split ? D.pieceEnd(last).wd : null;
  const split = given(targets.wd) || (startTyped && given(f0.wd)) || !!(changes && changes.wd) || live(lastWd);
  if (split && tube) throw new D.CoreError('BAD_TUBE', "a tube's sides are one width (its section is one circle): the right side's own width is for a road that is not a tube");
  if (!from) {   // an empty track: the start state, and nothing held
    const f = { kh: 0, kv: 0, phi: 0, w: WIDTHS[fam], r: RATES[fam], h: 0, l: 0, ...(first || {}) };
    if (f.c === undefined) f.c = D.legacyEdgeDeg(fam, f.w, f.r);   // a cup asked for on an empty track starts at the edge the family renders
    if (f.e === undefined) f.e = 0;
    if (f.er === undefined) f.er = f.e;
    if (f.s === undefined) f.s = D.S_DEFAULT;
    if (f.wd === undefined) f.wd = 0;
    if (f.t === undefined) f.t = 2 * f.c;   // a tube asked for on an empty track starts at twice that edge (its own edge is t/2)
    from = Object.fromEntries(D.CHANNELS.map((ch) => [ch, { v: f[ch], m: 0 }])); held = false;
  }
  if (from.tNext) from = { ...from, t: from.tNext };   // the tube this piece may start continues from tNext (endState reports t only at a tube head)
  // L264, THE WIDTH HOLDS (his choice, 2026-11-27: after Sculpt's width brush, Extend with the width left as shown holds the width, as the width field says): a
  // width with no target, at a head where the width is still changing (a brush ends the open end on its falloff; a piece Extend lays ends level), is brought to
  // rest at the head's own width (laid as a typed width's short ramp is, since L268, below: the head's value and slope at the joint, so it is C1; level at its end), and the pieces
  // after it keep it. The width only: the turn and climb keep going as they go (ref 09 §2), and the bank, cup, edges and right width are as before (L264 measured
  // them, and changed none). A level head is not touched, so every Extend from one lays as before, to the byte.
  // L268 (E's read of L264, §2): FITTED by least squares the hold rang, as rampControl's comment says a short ramp does: the width swung about 3.7 × the head's
  // slope past the head's and stayed over 1 mm off until 88 to 96 m of a 100 m piece after a steep head. So the hold is LAID as a typed width's short ramp is: by
  // rampControl on RAMP_KNOTS extra knots in its ramp (holdR, the first knot span), at rest at the head's width by the ramp's end and exactly there after it. Its
  // first two control points are the head's value and slope (rampControl leaves them), so the joint stays C1 and the width still goes past the head's before it
  // comes back (the overshoot a smooth joint from a head still changing needs), at most the second control point's way.
  // D678 (E's read of L268, §5 F4): the extra knots were the whole piece's, and the turn of Turn by, the corner list and Sharp was laid on them, so after a width
  // brush the road ended up to 31.7 cm from where it ends from a level head. So every channel is laid on the piece's own knots, as from a level head (the width there
  // is a placeholder, L264's fitted hold), and the hold's knots are inserted and the width alone laid on them LAST (layHold, below the flowing bank): the path no
  // longer depends on whether the width was still changing. A level head adds none.
  const holdW = held && !given(targets.w) && from.w.m !== 0 ? from.w.v : undefined, holdR = holdW === undefined ? undefined : startRampM(length, knotM);
  const channels = Object.fromEntries(D.CHANNELS.map((ch) => [ch, ch === 'w' && holdW !== undefined ? channelFn(from.w, holdW, holdR, 'w') : channelFn(from[ch], targets[ch], Lof(ch), ch, shapeOf(ch))]));
  const c2Targets = [...C2_CHANNELS].filter((ch) => given(targets[ch]));
  // a shaped width at start is laid as the cross-section's are, in three quarters of its ramp (8 subdivisions), so F's 20 m rise is 20 m as laid
  const sub = shortRamps.some((ch) => C2_CHANNELS.has(ch) || ((ch === 'w' || ch === 'wd') && shapeOf(ch))) ? RAMP_KNOTS_C2 : RAMP_KNOTS;   // the short-ramp subdivisions, 8 when a cross-section channel ramps short
  const holdWidth = holdR === undefined ? null : { from: from.w, w: holdW, R: holdR, sub };
  // THE OFFSETS HOLD TOO: the height and sideways offsets (h, l) are what Sculpt lays on top of the road's own line (src/core/README.md, the offset channels; no
  // panel field and no other core module gives them a slope), so an offset still changing at the head is what a grab, a nudge or Even left there. With no target
  // it is brought to rest at the head's own value, as the width is: over the same ramp, on the same inserted knots, laid last by layHold. Before, it went on as
  // v + m*s, so one sideways grab at the head carried the new piece 42 m sideways over 1,000 m. The turn and climb (kh, kv) are the road's own line and go on as
  // ever (a circle stays a circle), and a level head adds nothing, so every Extend from one lays as before, to the byte.
  const holdO = held ? D.OFFSETS.filter((ch) => !given(targets[ch]) && from[ch].m !== 0) : [];
  const hold = holdO.length ? { ...(holdWidth || { R: startRampM(length, knotM), sub }), offsets: holdO.map((ch) => ({ ch, from: from[ch] })) } : holdWidth;
  if (opts.widthHold === 'plan') return hold;   // turnby.js's question: the hold it lays after its solve (layHold), or null
  // extra knots only where a ramp is short; a piece with a bank, cup or edge target has at least three interior knots, so c2Ends has a free point at each end and one is left for the shape
  const knots = shortRamps.length ? rampKnots(length, shortRamps.map((ch) => ramp[ch]), knotM, sub) : c2Targets.length && D.evenKnots(length, knotM === undefined ? D.KNOT_M : knotM).length < 3 ? D.evenKnots(length, length / 4) : undefined;
  const piece = D.roadPiece({ length, family: fam, from: held ? from : null, channels, knotM, knots, cup, edge, tube, split, grip: grip === undefined ? D.gripOf(last) : grip });
  for (const ch of shortRamps) rampControl(piece, ch, from[ch], targets[ch], ramp[ch], held, sub, shapeOf(ch));   // not fitted: see rampControl
  for (const ch of c2Targets) if (!shortRamps.includes(ch)) fitWithHold(piece, ch, channels[ch], Lof(ch), targets[ch]);   // the fitted quintic, its hold and end pinned (fitWithHold)
  // the clamps below may move a channel's last two points ("an edge that ends at 0 ends flat"), so the ends are pinned to zero curvature AFTER them (c2Ends moves
  // only P[2] and P[n − 3]) and the clamps run once more on what it moved: a point pushed past a cap or the floor is held there, and that one end stays C1 (a ramp from
  // rest at the cap: P[2] = P[0], inside; a continued slope at the cap can go past it: rare, and the sweep says where)
  const clamps = () => {
  if (cup) {
    const c = piece.channels.c = piece.channels.c.map((x) => Math.min(D.CUP_MAX, Math.max(0, x))), n = c.length;   // the fit's ringing never leaves [0, 150]
    // a cup that ends AT a limit ends flat, so the piece after it can continue C1 without a control point past the limit (its end slope was a rounding away from 0)
    if (c[n - 1] <= 1e-3 || c[n - 1] >= D.CUP_MAX - 1e-3) c[n - 2] = c[n - 1];
  }
  if (tube) {
    const t = piece.channels.t = piece.channels.t.map((x) => Math.min(D.TUBE_MAX, Math.max(0, x))), n = t.length;   // the fit's ringing never leaves [0, 360]
    if (t[n - 1] <= 1e-3 || t[n - 1] >= D.TUBE_MAX - 1e-3) t[n - 2] = t[n - 1];   // a tube that ends at open or closed ends flat, so the piece after it can continue C1
  }
  if (edge) {
    const C = piece.channels, legacyMid = !cup && !tube ? D.legacyEdgeDeg(fam, Math.max(...C.w), Math.max(...C.r)) : 0;
    const cap = (i) => (tube ? D.TUBE_EDGE_MAX - C.t[i] / 2 : cup ? D.CUP_MAX - C.c[i] : D.CUP_MAX - legacyMid);   // the total edge angle's cap, per control point (the convex hull, ref 03 §1b)
    // and its floor (document.js EDGE_FLOOR): the least a side may add to the profile's own rim angle there (a legacy road's least is at its least width and rise)
    const legacyLeast = !cup && !tube ? D.legacyEdgeDeg(fam, Math.min(...C.w), Math.min(...C.r)) : 0;
    const floor = (i) => D.EDGE_FLOOR - (tube ? C.t[i] / 2 : cup ? C.c[i] : legacyLeast);
    // a TARGET the cap cannot hold is refused by name (only the fit's ringing is clamped, below): the typed e, or the at-start first.e, against what the total cap leaves there
    const what = tube ? 'tube (180°, t/2 + e)' : 'cup/bowl (150°, c + e)';
    if (given(targets.e) && targets.e > cap(C.e.length - 1) + 1e-6) throw new D.CoreError('BAD_EDGE', `the edge target ${targets.e}° is past what the ${what} cap leaves at the end of this piece (${Math.max(0, cap(C.e.length - 1)).toFixed(3)}°)`);
    if (startTyped && given(f0.e) && f0.e > cap(0) + 1e-6) throw new D.CoreError('BAD_EDGE', `the first piece's edge ${f0.e}° is past what the ${what} cap leaves at its start (${Math.max(0, cap(0)).toFixed(3)}°)`);
    if (given(targets.er) && targets.er > cap(C.er.length - 1) + 1e-6) throw new D.CoreError('BAD_EDGE', `the right edge target ${targets.er}° is past what the ${what} cap leaves at the end of this piece (${Math.max(0, cap(C.er.length - 1)).toFixed(3)}°)`);
    if (startTyped && given(f0.er) && f0.er > cap(0) + 1e-6) throw new D.CoreError('BAD_EDGE', `the first piece's right edge ${f0.er}° is past what the ${what} cap leaves at its start (${Math.max(0, cap(0)).toFixed(3)}°)`);
    const under = (side, v, i, where) => { if (given(v) && v < floor(i) - 1e-6) throw new D.CoreError('BAD_EDGE', `the ${side} ${v}° ${where} takes the rim to ${+(v - floor(i) + D.EDGE_FLOOR).toFixed(6)}°, under the floor of ${D.EDGE_FLOOR}° (30° past flat, a lip): the least it may be there is ${+floor(i).toFixed(6)}°`); };
    under('edge target', targets.e, C.e.length - 1, 'at the end of this piece'); under('right edge target', targets.er, C.er.length - 1, 'at the end of this piece');
    if (startTyped) { under("first piece's edge", f0.e, 0, 'at its start'); under("first piece's right edge", f0.er, 0, 'at its start'); }
    for (const ch of ['e', 'er']) {
      // the fit's ringing never leaves [0, cap], as before, unless the side is asked below 0: then it may ring down to the lower of the value it starts at and its target,
      // never under the floor. The asked values, not the fitted end: a fit to a target of 0 can end a hair under it (-0.0069 measured), which must still clamp to 0
      // and the mirror of that above: a side asked only at or below 0, with some of it below, rings no higher than the higher of its two asked
      // values, so a side brought back up to 0 lands at 0 and ends flat (a numeric transition rang -45.5 -> 0 up to +8.28 and ended at +0.67). A side asked above 0
      // keeps the cap, so its bytes do not move. The ceiling never falls under the floor: a side that only carries on while the floor rises
      // under it (a cup narrowing under e -45) is lifted to the floor, as the low end always did, not refused
      const lo = Math.min(0, C[ch][0], given(targets[ch]) ? targets[ch] : 0), top = Math.max(C[ch][0], given(targets[ch]) ? targets[ch] : C[ch][0]);
      const hi = (i) => (lo < 0 && top <= 0 ? Math.max(top, floor(i)) : Math.max(0, cap(i)));
      // the joint's own two points, the head's value and slope continued, are the head's and not the fit's: a tail still sloping at a limit
      // took P₁ past lo or hi, the clamp moved it, and the piece was refused with the document's raw JOINT error. They are left to checkDoc, which refuses a point
      // past the cap or under the floor BY NAME (a tail still rising at the cap cannot be continued inside it: BAD_EDGE, as it should be)
      C[ch] = C[ch].map((x, i) => (held && i < 2 ? x : Math.min(hi(i), Math.max(Math.max(lo, floor(i)), x))));
      const ne = C[ch].length; if (C[ch][ne - 1] <= 1e-3) C[ch][ne - 2] = C[ch][ne - 1];   // an edge that ends at 0 ends flat, so the piece after it starts clean
    }
    C.s = C.s.map((x) => Math.min(D.S_MAX, Math.max(D.S_MIN, x)));
  }
  };
  clamps();
  for (const ch of c2Targets) c2Ends(piece, ch);   // zero curvature at both ends of a bank, cup or edge ramp
  if (c2Targets.length) clamps();
  // a rounded bank over the fitted path needs knots where its rate turns (ℓ/2 and ℓ in from each end of the ramp): with knots every 20 m its first span is one cubic, which
  // a C2 joint makes a·s³ whatever the ramp asks (1.41° at 10 m on his piece against 3.00). They are INSERTED (document.js insertKnots, Boehm) into the piece laid as today, so every
  // other channel keeps its curve (the turn, the width, a cup: the same curve, three points around each new knot re-quantised to their step); then the bank alone is refitted on them
  // a SHAPED bank at start (a short ramp): knots across its rise and its fall (shapeKnots), inserted into the piece as laid, then the bank alone read again on them;
  // a box-off ramp, a whole-piece one (below) and a bank at start with no shape never come here, so their bytes do not move
  // and a SHAPED cup or edge at start the same way (startShapes): the knots of every shaped short ramp in one insertion, then each of those channels read again
  let laid = piece;
  const shapedShort = shortRamps.filter((ch) => (C2_CHANNELS.has(ch) || ch === 'w' || ch === 'wd') && shapeOf(ch));
  if (shapedShort.length) {
    const ts = shapedShort.flatMap((ch) => shapeKnots(shapeOf(ch), Math.max(ramp[ch] - (2 * ramp[ch]) / sub, ramp[ch] / sub))).map((k) => +k.toFixed(4))
      .filter((k) => k > 0.5 && k < length - 0.5 && piece.knots.every((h) => Math.abs(h - k) > 1e-3));
    laid = D.insertKnots(piece, [...new Set(ts)].sort((a, b) => a - b));
    for (const ch of shapedShort) { rampControl(laid, ch, from[ch], targets[ch], ramp[ch], held, sub, shapeOf(ch)); if (C2_CHANNELS.has(ch)) c2Ends(laid, ch); }   // the width is a route channel: no C2 pin
  }
  if (shape && given(targets.phi) && !shortRamps.includes('phi')) {
    const Lt = Lof('phi'), ts = turnsOf(shape, Lt).map((k) => +k.toFixed(4)).filter((k) => k > 0.5 && k < length - 0.5 && laid.knots.every((h) => Math.abs(h - k) > 1e-3));
    const refined = D.insertKnots(laid, [...new Set(ts)]);
    fitWithHold(refined, 'phi', channels.phi, Lt, targets.phi); c2Ends(refined, 'phi');
    laid = refined;
  }
  if (Object.keys(lists).length) {   // L135 / L139: each field's changes, over [its marks, length], on the piece as laid above (secondRamp)
    const plan = {};
    for (const ch of CHANGE_CHANNELS) {
      const li = lists[ch]; if (!li) continue;
      const shape2 = ch === 'phi' ? secondShape(shape) : null, segs = [], turns = [];
      li.items.forEach(({ from: F, target: T }, k) => {
        const end = k + 1 < li.items.length ? li.items[k + 1].from : length, prev = k ? li.items[k - 1].target : targets[ch], L2 = end - F;
        // every change blends by the C2 quintic, the route's too (read as the cup's: no shape), so the rate meets each mark with no curvature step: measured on five lists
        // (scratch slopes.js), the cubic left the turn 1.2e-6 /m off its first value and sloping 1.2e-6 /m² at a mark, the quintic 2e-8 and 1e-10; its peak, 1.875·Δ/L, is 0.625 of the
        // route's bar at the turn's and climb's minimum (secondMinM). D642: each is the STEP T − prev, from 0, added on top of the field as laid
        segs.push({ F, f: channelFn({ v: 0, m: 0 }, T - prev, L2, C2_CHANNELS.has(ch) ? ch : 'c', shape2) });
        if (shape2) turns.push(...turnsOf(shape2, L2).map((x) => F + x));   // a rounded or swell bank ramp gets knots where its rate turns, as the first does
        for (let j = 0; j < SECOND_SUB; j++) turns.push(F + (L2 * j) / SECOND_SUB);   // in L135's order, the turns then the even knots: the insertion order is in the bytes
      });
      const g = (s) => segs.reduce((a, x) => (s > x.F ? a + x.f(s - x.F) : a), 0);   // the steps added: 0 before the first mark, each one held once it is made
      plan[ch] = { g, from: segs[0].F, step: li.items[li.items.length - 1].target - targets[ch], turns };
    }
    laid = secondRamp(laid, plan);
  }
  if (flow) {   // the first target's mark is its transition (the piece's end when it has none); the marks are checked before anything is solved
    const marks = flowMarks(through && through.phi, { at: Lof('phi'), target: targets.phi }, length);
    // the joint's roll acceleration is carried too, so the joint is C2 whatever the road before ends with (every route ends a bank at rest; a sculpted or older one may not):
    // read on the last piece when it is road; a flight lands at its bank with no roll, as endState says
    const last = held ? doc.pieces[doc.pieces.length - 1] : null, a0 = last && last.type !== 'flight' ? D.channelAt(last, 'phi', last.length).d2 : 0;
    if (opts.bankCheck === 'flow') return { marks, v0: from.phi.v };   // checkBankAsBuilt's question for a corner: what the built road is held to
    // a list the solve refuses names the room it needs: the search lays the list again with marks moved (flowRoom), through extend itself, so the built road is read too
    // roomSearch: false (the panel while a drag runs; the second reader's finding 5: the search costs 30-61 ms a refused list, up to 549) asks only whether the list lays:
    // no trial, so a refusal names its mark and no room (flowRefusal), and a list that lays is the same piece
    const trial = opts.roomSearch === false ? null : { first: !!(transition && typeof transition === 'object' && Number.isFinite(transition.phi)), lays: (m) => flowLays(() => extend(doc, flowMoved(opts, m))) };
    laid = flowBank(laid, marks, from.phi.v, held ? from.phi.m : 0, a0, trial);
    // and on the road as built: the adapter re-rounds what rolls faster than its bar, so the built bank is held to the marks as the document is (a caller that reshapes the
    // piece after, turnby.js, checks the piece it returns instead: checkBankAsBuilt)
    const w = opts.bankCheck !== false && flowBuiltWrong(doc, laid, marks, from.phi.v);
    if (w) throw flowRefusal(w, marks, length, trial);
  }
  // D677 (b): a right width brought back to the width ENDS there, flat (its last two control points 0), as an edge that ends at 0 does: the width's fit ends a hair off
  // its target (-0.0109 m measured on a 40 m ramp), and a right width left that far off would split every piece after it, and write wd and core/7, for good
  if (split) {
    const li = lists.wd, endAsked = li && li.items.length ? li.items[li.items.length - 1].target : targets.wd, wd = laid.channels.wd, n = wd.length;
    if (endAsked === 0 && (wd[n - 1] !== 0 || wd[n - 2] !== 0)) { const z = wd.slice(); z[n - 1] = 0; z[n - 2] = 0; laid = { ...laid, channels: { ...laid.channels, wd: z } }; }
  }
  // (L264 pinned a held width's last two control points here: the FITTED hold could not end level on a piece with no inner knot. Laid by rampControl since L268,
  // every control point from half its ramp on is the head's width, the last two included: the pin is gone.)
  // D678: the held width, laid last on its own inserted knots (layHold), so nothing above was laid on them; widthHold 'later' (turnby.js) leaves it to the caller
  if (hold && opts.widthHold !== 'later') laid = layHold(laid, hold);
  if (opts.bankCheck !== false) bankAsBuilt(doc, laid, deferred);   // a caller that reshapes the piece after (turnby.js) checks the piece it returns instead
  return D.appendPiece(doc, laid);
}

/**
 * THE BANK CHANGE, READ ON THE ROAD AS BUILT (2026-11-10). The adapter (src/core/adapter.js bankPlan) re-rounds a bank wherever it rolls faster than its bar, and a change
 * shorter than the comfort length (SECOND_MIN_K·√degrees, where the change's own quintic reaches that bar) is spread back over the value it held before its mark, EXCEPT
 * where the road turns (bankPlan moves a turning road's bank by at most 4°) and where the change turns the bank back the other way (bankPlan pins a bank's turning point, so
 * its rounding stays after the mark). Measured: on a straight road's end, a change carrying on from a bank held still holds from 58 m for 5° and from 136 m for 20° (the
 * comfort length 70 and 141); on the user's 125 m piece it holds and reaches every change tried, to −90° over 77.5 m, both because the piece turns (−90° and back) and,
 * on a straight piece too, because its extra bank goes back the other way from its first 0.13°; the same way as the first bank, a straight piece rounds it back. So a change the
 * comfort length does not pass is laid when, on THIS piece as built (with the piece before it, whose bank the joint carries), the built bank stays within BUILT_TOL of the
 * document from 250 m before its mark to its end and never leaves the document's range there, and refused otherwise, by name, with the length the comfort length finds that
 * holds (or, where a longer span than that is refused, the longest shorter one that holds: the built road is not monotone in the span).
 */
function bankAsBuilt(doc, piece, deferred) {
  if (!deferred.length) return;
  const A = require('./adapter.js');   // at call time, as probePeak
  const before = doc.pieces.length ? doc.pieces[doc.pieces.length - 1] : null, mini = { closed: false, start: doc.start, pieces: before && before.type === 'road' ? [before, piece] : [piece] };
  const i = mini.pieces.length - 1, fn = A.bankPlan(mini)[i].fn;
  if (!fn) return;   // the bank is built as the document lays it
  for (const c of deferred) {
    const v = (t) => D.channelValue(piece, 'phi', t);
    let lo = Infinity, hi = -Infinity; for (let t = c.F; t <= c.end + 1e-9; t += 0.5) { const x = v(Math.min(t, c.end)); lo = Math.min(lo, x); hi = Math.max(hi, x); }
    let ok = true;
    for (let t = Math.max(0, c.F - 250); ok && t <= c.end + 1e-9; t += 0.5) {
      const s = Math.min(t, c.end), b = fn(s);
      if (s <= c.F) ok = Math.abs(b - v(s)) <= BUILT_TOL; else ok = b >= lo - BUILT_TOL && b <= hi + BUILT_TOL;
    }
    if (ok) ok = Math.abs(fn(c.end) - v(c.end)) <= BUILT_TOL;
    if (ok) continue;
    const span = c.end - c.F, head = `${c.name} ${changeName('phi', c.k)}, from ${+c.prev.toPrecision(6)} to ${+c.T.toPrecision(6)}`;
    // at or past the length named as holding, the built road is not monotone in the span (a single-span spike of the bank's rounding): name the longest shorter span that the
    // comfort length passes, as before (a refusal that names a span that holds is not naming a bound unless the property is monotone)
    if (span >= c.X - 1e-9) {
      let S = Math.floor(span); while (S > c.X && !spanHolds('phi', c.prev, c.T, c.base, S)) S--;
      throw Object.assign(new D.CoreError('BAD_SECOND', `${head}, is rounded back over the hold by the built road at ${+span.toFixed(1)} m before ${c.what} (the built road rounds a longer one back over the hold; ${S} m still holds): from at least ${(c.end - S).toFixed(1)}, got ${c.F}`), { channel: 'phi', change: c.k, needM: S, built: true, longer: true });
    }
    throw Object.assign(new D.CoreError('BAD_SECOND', `${head}, needs more than ${+span.toFixed(1)} m before ${c.what} on this road (the built road rounds a shorter one back over the hold; ${c.X.toFixed(1)} m holds): from at most ${(c.end - c.X).toFixed(1)}, got ${c.F}`), { channel: 'phi', change: c.k, needM: c.X, built: true });
  }
}
/** For a caller that lays the piece through extend with { bankCheck: false } and reshapes it after (turnby.js, the corners): the bank changes of `opts` the comfort length
 *  does not pass, checked on the piece `out` ends with, as extend checks its own. */
function checkBankAsBuilt(doc, opts, out, relay) {
  // a flowing bank (it lays no bank changes, so nothing below applies): its built road held to its marks as extend holds a plain piece's, and a refusal names the room it
  // needs, found by laying the corner again through `relay` (turnby.js: extendCorner with the marks moved) when the caller gives one
  if (opts && opts.bankShape === 'flow') {
    const f = extend(doc, { ...opts, bankCheck: 'flow' }), w = flowBuiltWrong(doc, out.pieces[out.pieces.length - 1], f.marks, f.v0);
    const t = opts.transition, trial = opts.roomSearch !== false && relay && { first: !!(t && typeof t === 'object' && Number.isFinite(t.phi)), lays: (m) => flowLays(() => relay(flowMoved(opts, m))) };
    if (w) throw flowRefusal(w, f.marks, opts.length, trial);
    return;
  }
  if (!opts || !opts.changes || !opts.changes.phi) { if (!opts || !opts.second || !opts.second.phi) return; }
  bankAsBuilt(doc, out.pieces[out.pieces.length - 1], extend(doc, { ...opts, bankCheck: 'list' }));
}

module.exports = { extend, landingStart, landingKind, checkBankAsBuilt, flowInside, secondMinM, spanHolds, CHANGE_FLOOR_M, BANK_FIT_FLOOR_M, SECOND_MIN_K, SECOND_FLOOR_M, CHANGE_CHANNELS, roundedLinear, rampShape, BANK_ROUND_M, channelFn, bloss, smoother, C2_CHANNELS, c2Ends, fitWithHold, sampleBasis, startRampM, rampKnots, layHold, RAMP_KNOTS, RAMP_KNOTS_C2 };
