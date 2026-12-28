// app/home/world/roadside/ring/kept.js: WHERE THE ROAD IS KEPT: the drive from the hub's gate through the loop and over the bridge, the circle round the pools and the round place at its end.
// There the tar is fresh and whole, its lines are painted and its kerbs are marble. Out along the other roads the desert's own wear comes in over FADE metres.
//
//   keptAt(P)              nodes, all from the place alone, so that every road and kerb there gives the same answer and nothing shows where two of them meet:
//                          { d, v     metres out from the hub along the drive, and across it
//                            edge     metres in from the edge of all the kept tar taken as one: a line laid along it turns the corners where the circle meets the drive
//                            open     less than 0 where the drive runs alone, off the circle and the round place
//                            kept }   1 on it and on its kerbs, 0 out in the desert
//   paintOn(K, hubEdge)    vec3: how white, how dark, and 1 where it is the middle line. The lines at both edges, the dark gutter beside the kerb, the broken line down the middle, the chequers before the gate
//   lightOn(K)             after dusk, how much light the tar has from the small lamps set low in the drive's kerbs, a pair every LIGHTS.every metres: no post stands between the eye and the
//                          loop. 1 in the middle of a pool of light. lampIn(K, y): 1 on such a lamp itself, y its height over the tar's edge. Both times GLOW, for the drive only
//   clearOfGate(P, hubEdge)   false where the drive runs in between the gate's posts: there they are its edge, and it has no kerb and no gutter
//   startsAt(hubEdge)      m out: where the drive's tar begins, inside the gate. hubEdge: as desert.js has it. comesIn(d, hubEdge): how much of it lies over the hub's own lane there, 0..1, all of it BLEND m farther on, where that lane ends
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { DRIVE } from '../../outside/network.js';
const { float, vec2, vec3, abs, floor, length, max, min, mix, mod, smoothstep, step, fwidth } = TSL;

export const FADE = 30, LINE = { at: 0.35, half: 0.09 }, GUTTER = 0.2, DASH = { every: 9, long: 3 }, CHEQUER = { from: 5, rows: 3, half: 6 }, LIGHTS = { every: 10, in: 2.0, long: 2.7, wide: 2.2 };   // m
export const GLOW = [4.4, 2.8, 1.42];
const AT = Math.hypot(...DRIVE.fountain.at), [AX, AZ] = DRIVE.fountain.at.map((q) => q / AT), ROUND = Math.hypot(...DRIVE.round.at), HALF = DRIVE.w / 2, REACH = DRIVE.round.r + DRIVE.round.w / 2;
export const startsAt = (hubEdge = 0) => Math.max(DRIVE.from + 0.3, hubEdge - 9.7), BLEND = 6;
export const comesIn = (d, hubEdge) => smoothstep(startsAt(hubEdge), startsAt(hubEdge) + BLEND, d);
const POSTS = 1.53;   // m inside hubEdge that the posts' outer face stands, and a few cm more, so a kerb ends in the concrete and not before it
export const clearOfGate = (P, hubEdge) => { const d = P.x.mul(AX).add(P.z.mul(AZ)), v = P.z.mul(AX).sub(P.x.mul(AZ)); return d.greaterThan(hubEdge - POSTS).or(d.lessThan(0)).or(abs(v).greaterThan(HALF + 1)); };
export const alongDrive = (P) => P.x.mul(AX).add(P.z.mul(AZ));

export function keptAt(P) {
  const d = alongDrive(P), v = P.z.mul(AX).sub(P.x.mul(AZ)), band = (at, { r, w }) => float(w / 2).sub(abs(length(vec2(d.sub(at), v)).sub(r)));
  const straight = min(float(HALF).sub(abs(v)), min(d.sub(DRIVE.from - 8), float(ROUND - DRIVE.round.r).sub(d))), open = max(band(AT, DRIVE.circle), band(ROUND, DRIVE.round)), edge = max(straight, open);
  return { d, v, edge, open, kept: max(smoothstep(-1.5, -0.7, edge), smoothstep(REACH + FADE, REACH, length(vec2(d.sub(ROUND), v)))) };
}

// metres along to the nearest pair of lamps; they stand half way between the jets of the long pools
// All that lies along the drive ends at ROUND, or it comes again on every road that crosses its line farther out
const toPair = (d) => { const q = d.sub(AT + LIGHTS.every / 2).div(LIGHTS.every); return q.sub(floor(q.add(0.5))).mul(LIGHTS.every); };
export const lightOn = ({ d, v, open }) => { const x = toPair(d).div(LIGHTS.long), y = abs(v).sub(HALF - LIGHTS.in).div(LIGHTS.wide), far = x.mul(x).add(y.mul(y)).add(1); return float(0.86).div(far.mul(far)).add(float(0.14).div(far.sqrt())).mul(smoothstep(-1, -4, open)).mul(smoothstep(DRIVE.from + 8, DRIVE.from + 14, d)).mul(step(d, ROUND)).mul(smoothstep(HALF + 1, HALF, abs(v))); };
// their light on what stands beside the drive, the pools' walls and the kerbs. y: height over the tar; n: the face's direction [along, up, across]
export const washOn = ({ d, v }, y, n) => { const s = TSL.sign(v), to = TSL.vec3(toPair(d).negate(), float(0.5).sub(y), s.mul(HALF - 1.1).sub(v)), r2 = TSL.dot(to, to), nl = TSL.dot(n, to).div(TSL.sqrt(r2.add(0.05))).max(0); return TSL.vec3(...GLOW).mul(nl.mul(0.62).add(0.05).div(r2.add(2.2)).mul(1.25)).mul(smoothstep(HALF + 7, HALF + 4, abs(v))).mul(smoothstep(DRIVE.from + 8, DRIVE.from + 14, d)).mul(step(d, ROUND)); };
export const lampIn = ({ d, v, edge }, y) => smoothstep(0.28, 0.24, abs(toPair(d))).mul(smoothstep(0.045, 0.03, abs(edge))).mul(smoothstep(0.03, 0.04, y)).mul(smoothstep(0.115, 0.105, y)).mul(step(abs(v), HALF + 0.2)).mul(step(DRIVE.from + 10, d)).mul(step(d, ROUND));

export function paintOn({ d, v, edge, open }, hubEdge = 0) {
  // 1 within `half` of x = 0, its rim over a pixel, and as faint as it is thin where it is thinner than one
  const band = (x, half) => { const f = fwidth(x).add(0.003); return smoothstep(f.mul(0.6).add(half), f.mul(-0.6).add(half), abs(x)).mul(float(2 * half).div(f).min(1)); };
  const from = startsAt(hubEdge) + 9.7 + CHEQUER.from, to = from + CHEQUER.rows, q = d.sub(AT).div(DASH.every), dash = band(v, LINE.half).mul(band(q.sub(floor(q.add(0.5))).mul(DASH.every), DASH.long / 2)).mul(step(open, -1.5)).mul(step(to + 2, d)).mul(step(d, ROUND));
  const odd = mod(floor(d.sub(from)).add(floor(v.add(CHEQUER.half))), 2), inside = step(from, d).mul(step(d, to)).mul(step(abs(v), CHEQUER.half)), chequer = mix(odd, float(0.5), smoothstep(0.3, 1, fwidth(d)));
  const white = max(band(edge.sub(LINE.at), LINE.half), dash), dark = band(edge.sub(GUTTER / 2 - 0.02), GUTTER / 2).mul(0.8).mul(step(hubEdge - POSTS, d));
  return vec3(max(white, inside.mul(chequer)), max(dark, inside.mul(float(1).sub(chequer))), step(0.001, dash));   // the third: 1 on the line down the middle, which is yellow (hub/roads_surface.js)
}
