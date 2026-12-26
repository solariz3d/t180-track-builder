// app/home/world/hub/cast.js: THE HUB'S CONCRETE, one pattern for all of it: ribs, rings, pillars, the spiral's walls. A colour, no light.
//
//   cast(u, v, P, N, opts) -> vec3     u, v: metres along and across the boards it was cast on; P, N: the place and its normal, for what does not follow the boards
//     lift   m from one pour's top to the next, 0 for none      stand   the boards stand, so down is along them      bay    m along from one upright joint to the next, 0 for none
//
// The eye should find a wall first and its boards only close to: read from across a room, a board with an outline is a plank. So no board has a line round it. Their
// marks are a faint change of tone and the grain they left, and the clear lines are where one pour stood on the last. Then what a pour leaves: a tone of its own, clouds
// where the mix was wet or dry, lime bled under a joint, air holes, a filled crack here and there; and one form tie to a panel, plugged. Every line and hole is filtered
// over the pixel it falls on, so far off it fades to its mean instead of crawling as the camera moves. A mark that does not show at a pixel is not worked out there (noise.js only).
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { noise as mx_noise_float, only } from './noise.js';   // three's, quicker to compile
import { TIE } from './shell_geo.js';
const { Fn, If, float, vec2, vec3, abs, fract, floor, length, smoothstep, mix, max, min, step, hash, dot, fwidth, dFdx, dFdy, normalize, select, cameraPosition } = TSL;
const fallTo = (a, b, x) => float(1).sub(smoothstep(a, b, x));
const line = (d, w, f) => { const h = f.max(1e-4).mul(0.5); return min(d.add(h), w).sub(max(d.sub(h), -w)).max(0).div(h.mul(2)).min(1); };
// A JOINT OR A SEAM that is a soft-sided cut: 0 along its middle out to a metres, 1 from b on. d: how far from the middle; f: how much of d a point of the picture covers. It is never drawn
// narrower than two points: as many times as it is widened, so many times paler it is. Left at its own width, some points hit a joint far off and the next missed it: a whole line of
// it stood for one picture and was gone in the next. over(q, way): f for a line that runs across `way`, a direction in q's own plane, with no jump where an angle comes round
export const groove = (a, b, d, f) => { const wide = max(f.div((a + b) / 2), 1); return float(1).sub(fallTo(wide.mul(a), wide.mul(b), d).div(wide)); };
export const over = (q, way) => abs(dot(dFdx(q), way)).add(abs(dot(dFdy(q), way)));
export const round = (P) => { const q = P.xz; return over(q, vec2(q.y.negate(), q.x).div(length(q).max(1e-3))); };   // the way round the hub's middle, where a joint at every pillar is crossed
// THE TOP OF A WALL SEEN EDGE ON: the way it is lit. The sun lies on it and the wall under it is in the shade, so a top less than a point high from afar flashed along its whole length whenever it
// came by one of a point's four samples. Until it is a point high it is lit as the wall below it is. wide: m across the top; on: where it is
export const edgeOn = (P, N, wide, on) => { const V = cameraPosition.sub(P), high = abs(dot(N, normalize(V))).mul(wide).div(length(dFdx(P)).max(1e-5));
  return select(on, normalize(mix(normalize(vec3(V.x, 0, V.z)), N, smoothstep(0.4, 1.4, high))), N); };
export const LIP_TOP = 0.33;   // m: the top of either ring's outer wall (roof.js, shell_geo.js ringGeo)
const disc = (d, r, f) => r.sub(d).div(f.max(1e-4)).add(0.5).clamp(0, 1).mul(r.mul(r).mul(4).div(f.mul(f).add(r.mul(r).mul(4))));
const WIDE = 0.15, PANEL = [2 * TIE.u, 2 * TIE.v];   // m: a board; a panel of the form, which has one tie

export const cast = (...all) => Fn(() => poured(...all))();   // its own function: a mark is left out by a branch, and a branch stands in one
function poured(u, v, P, N, { lift = 1.85, stand = false, bay = 0 } = {}) {
  const fv = fwidth(v), fu = fwidth(u), f = max(fu, fv), near = fallTo(0.04, 0.22, f).toVar(), close = fallTo(0.003, 0.018, f).toVar(), wall = float(1).sub(abs(N.y)).toVar(), seen = close.greaterThan(0);
  const big = mx_noise_float(P.mul(0.3).add(3.3)).toVar(), mid = mx_noise_float(P.mul(1.15).add(11)).toVar(), cloud = mx_noise_float(P.mul(5.7).add(5)).toVar(), fleck = only(seen, () => mx_noise_float(P.mul(41)).mul(close));
  // the boards: a tone each, close to none, and their grain. The seam shows in short lengths, where the grout ran
  const q = v.div(WIDE), id = floor(q).add(500), si = floor(q.add(0.5)).add(500);
  const tone = hash(id.mul(7)).sub(0.5).mul(0.05).mul(near), grain = only(seen, () => mx_noise_float(vec3(u.mul(1.6), v.mul(30), 2)).mul(0.03).mul(close));
  const grout = line(abs(fract(q.add(0.5)).sub(0.5)).mul(WIDE), 0.002, fv).toVar(), seam = only(grout.greaterThan(0), () => grout.mul(smoothstep(0.12, 0.6, mx_noise_float(vec3(u.mul(0.5), si.mul(3.7), 1.3)))).mul(0.3));
  // the ties
  const tu = fract(u.div(PANEL[0])).sub(0.5).mul(PANEL[0]), tv = fract(v.sub(TIE.at).div(PANEL[1]).add(0.5)).sub(0.5).mul(PANEL[1]), tr = length(vec2(tu, tv)), ti = floor(u.div(PANEL[0])).add(400).mul(211).add(floor(v.sub(TIE.at).div(PANEL[1]).add(0.5)).add(40));
  const down = (stand ? tu : tv).negate(), off = abs(stand ? tv : tu), plug = disc(tr, float(0.018), f), hole = disc(tr, float(0.022), f), shade = smoothstep(0.012, -0.016, down).mul(0.2).add(0.05);
  const run = step(0.6, hash(ti)).mul(step(0, down)).mul(fallTo(0.05, 0.6, down)).mul(fallTo(0.004, 0.03, off.add(mid.mul(0.006)))).mul(wall).mul(near).mul(0.1);
  // the pours: a joint that is never quite level, the first concrete over it a little darker and rougher, the last under it washed pale
  const ly = lift ? P.y.add(mid.mul(0.03)).div(lift) : float(0.5), lf = fract(ly), up = lf.mul(lift || 1), under = float(1).sub(lf).mul(lift || 1).toVar();
  const ld = lift ? line(min(lf, float(1).sub(lf)).mul(lift), 0.004, fwidth(P.y)).mul(wall).mul(smoothstep(-0.6, 0.3, big.add(mid)).mul(0.6).add(0.4)) : float(0);
  const pour = lift ? hash(floor(ly).add(31)).sub(0.5).mul(0.15).mul(wall).sub(fallTo(0, 0.3, up.add(cloud.mul(0.12))).mul(0.07).mul(wall)) : float(0);
  const lime = lift ? only(under.lessThan(1.4).and(wall.greaterThan(0)), () => under.div(-0.3).exp().mul(smoothstep(-0.1, 0.5, mx_noise_float(vec3(P.x.mul(4), P.y.mul(0.5), P.z.mul(4))))).mul(wall).mul(0.14)) : float(0);   // (further down it is under a thousandth)
  const stop = bay ? line(abs(fract(u.div(bay).add(0.5)).sub(0.5)).mul(bay), 0.005, fu).mul(wall) : float(0), part = bay ? hash(floor(u.div(bay)).add(77)).sub(0.5).mul(0.07) : float(0);
  // air caught against the form: small dark pits, more of them in some places
  const c = 0.05, a = vec2(u, v).div(c), ci = floor(a).add(8192), h = hash(ci.x.mod(512).mul(1024).add(ci.y.mod(1024))), h2 = fract(h.mul(173)), h3 = fract(h.mul(977));
  const pit = disc(length(fract(a).sub(vec2(h2.mul(0.6).add(0.2), h3.mul(0.6).add(0.2)))).mul(c), h2.mul(h3).mul(h3).mul(0.004).add(0.001), f).mul(step(float(0.8).sub(mid.mul(0.4)), h)).mul(0.5);
  // cracks, in the few torn places. How far their line goes in a pixel is asked of the noise a pixel on each way: inside a branch the card cannot tell
  const torn = smoothstep(0.34, 0.5, big.negate()).mul(near).toVar(), px = [dFdx(P).toVar(), dFdy(P).toVar()], pm = [dFdx(mid).toVar(), dFdy(mid).toVar()], crack = float(0).toVar(), fill = float(0).toVar();
  If(torn.greaterThan(0), () => { const at = (d) => mx_noise_float(P.add(d).mul(0.62).add(27)), n = at(vec3(0)).toVar(), way = abs(n.add(mid.mul(0.12))).toVar(), wide = px.map((d, i) => abs(at(d).sub(n).add(pm[i].mul(0.12)))).reduce((a, b) => a.add(b));
    crack.assign(line(way, 0.0022, wide).mul(torn).mul(0.2)); fill.assign(fallTo(0.006, 0.016, way).mul(torn).mul(0.06)); });
  // wet and dry of the mix: broad clouds with a soft edge, not an even noise
  const wet = smoothstep(0.02, 0.42, big.add(mid.mul(0.55)).add(cloud.mul(0.2))).mul(0.15), k = float(1).add(tone).add(grain).add(big.mul(0.1)).add(mid.mul(0.08)).add(cloud.mul(0.05)).add(fleck.mul(0.05)).add(pour).add(part).add(lime).add(fill).sub(wet);
  return mix(vec3(0.40, 0.391, 0.374), vec3(0.385, 0.372, 0.35), wet.mul(5)).mul(k)
    .mul(float(1).sub(seam)).mul(float(1).sub(max(ld, stop).mul(0.5))).mul(float(1).sub(pit)).mul(float(1).sub(crack)).mul(float(1).sub(run)).mul(float(1).sub(max(hole.sub(plug).max(0).mul(0.45), plug.mul(shade))));
}
