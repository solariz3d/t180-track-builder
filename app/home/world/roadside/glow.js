// app/home/world/roadside/glow.js: WHAT THE STREET LAMPS' LIGHT DOES, with no real lamp in it: the numbers each road carries of its own lamps, and one draw
// that holds a small round glow for every lamp there is, so that a road can be read by its lamps from the hub. The light on whatever lies near a lamp is street.js's.
//
//   headsOf(lamps) -> [{ shape: 'halo', x, y, z, power }]      the lamps' heads, of lamps.js copies
//   halos(copies) -> { position, corner, power, index }   all of them, of all the roads, as ONE mesh: four points at each head
//   beside(line, lamps, sv) -> Float32Array      for any strip of any part: metres along to the nearest lamp, and that lamp's side times its power
//   toned(line, lamps, dress)    dressOf's numbers with the lamp's side times its power in the fourth, so the road is lit by the same lamps
// for shaders, on nodes; all they are given is nodes, half too, and they ask nothing but the nodes' own sums, so a test can work out the same lines:
//   lampLight(ds, v, half, tone)      0 to about 1.2: a lamp's light at ds metres along, v across. ds and tone are the two numbers above. Times COLOUR, times the surface's own colour
//   haloNodes(TSL) -> { vertex, shape }   vertex: for vertexNode; shape: how bright, 0 to 1 and over in the core, to be multiplied by COLOUR, the dusk and what the haze leaves
import { OUT, LAMP } from './place.js';
import { LEAST } from './lamps.js';
import { whole } from './lay.js';

export const COLOUR = [1, 0.66, 0.33];
export const HALO = { size: 0.95, pixels: 2.8 };                             // m, and never less than this many pixels: its half width
export const HEAD = OUT.lamp - LAMP.arm;                                             // a head hangs this far out from the tar's edge

const near = (line, lamps, s) => { let ds = 1000, tone = 0; const L = line.length; for (const l of lamps) { let d = Math.abs(l.s - s); if (line.closed) { d %= L; d = Math.min(d, L - d); } if (d < ds) { ds = d; tone = l.side * l.power; } } return [ds, tone]; };
export const beside = (...a) => whole(besides(...a)), toned = (...a) => whole(toning(...a));
export function* besides(line, lamps, sv) { const out = new Float32Array(sv.length); let last = NaN, got = null, n = 0; for (let i = 0; i < sv.length; i += 2) { if (i % 4096 === 4094) yield 'the lamps by a strip'; if (sv[i] !== last) { if (++n % 64 === 0) yield 'the lamps by a strip'; last = sv[i]; got = near(line, lamps, last); } out.set(got, i); } return out; }
export function* toning(line, lamps, dress) { const out = Float32Array.from(dress), st = line.stations; for (let i = 0; i < st.length; i++) { if (i % 64 === 63) yield 'the lamps by a road'; out[4 * i + 3] = near(line, lamps, st[i].s)[1]; } return out; }

// where one lamp stands to the right and the next to the left, tone runs through nothing between two rows: never under LEAST, or a black line would cross the road there
export const lampLight = (ds, v, half, tone) => { const h = LAMP.height, dv = v.sub(tone.sign().mul(HEAD)).sub(tone.sign().mul(half)); return ds.mul(ds).add(dv.mul(dv)).add(h * h).pow(-1.5).mul(h ** 3).mul(tone.abs().clamp(LEAST, 2)); };
// Where two roads meet as one piece (hub/roads_meets.js) a point's metres off the middle are told from the outline, for the paint's sake, and are not how far it is from a lamp. So its
// metres along are made such that lampLight has the true distance after all: to the lamp of either road that is the brighter there. made: meetMesh's; dress(k): four numbers a row of the
// road (0) and the other (1); d: the mesh's aDress, written over
export function lampsOver(made, dress, d) { const h = LAMP.height, lists = [dress(0), dress(1)]; for (let i = 0; i < made.from.length; i++) { const v = made.road[4 * i], half = made.road[4 * i + 2]; let best = null;
  for (const k of [0, 1]) { const [row, t, off, wide] = made.lies[k][i], q = lists[k], at = (n) => q[4 * row + n] + (q[4 * row + 4 + n] - q[4 * row + n]) * t, ds = at(1), tone = at(3), dv = off - Math.sign(tone) * (HEAD + wide), far = ds * ds + dv * dv, light = (far + h * h) ** -1.5 * Math.min(2, Math.max(LEAST, Math.abs(tone))); if (!best || light > best.light) best = { light, far, tone }; }
  const sign = made.onOther[i] ? Math.sign(lists[1][4 * made.lies[1][i][0] + 3]) || 1 : 1, dv = v - sign * (HEAD + half); d[4 * i + 1] = Math.min(1000, Math.sqrt(Math.max(0, best.far - dv * dv))); d[4 * i + 3] = sign * Math.abs(best.tone); } }
// a glow stands 0.4 m nearer than its lamp, so the head does not cut it, but never past the eye: one behind stays behind and the card drops it. Drawn nearer all the same, it was turned over through the eye and hung in the sky
const CLOSE = [1.2, 5];   // m before the eye over which a glow goes out: an eye that flew by a lamp's head had the whole picture white for a moment
export function haloNodes({ attribute, vec4, positionLocal, modelViewMatrix, cameraProjectionMatrix, screenSize, length, exp, max }) {
  const corner = attribute('corner', 'vec2'), eye = modelViewMatrix.mul(vec4(positionLocal, 1)), ahead = eye.z.negate(), away = ahead.max(0.1), pixel = away.mul(2).div(cameraProjectionMatrix.element(1).element(1).mul(screenSize.y));
  const wide = max(pixel.mul(HALO.pixels), HALO.size), at = eye.xyz.mul(away.sub(ahead.clamp(0, 0.4)).div(away)), vertex = cameraProjectionMatrix.mul(vec4(at.x.add(corner.x.mul(wide)), at.y.add(corner.y.mul(wide)), at.z, 1));
  const d = length(corner), rim = d.mul(-1).add(1).clamp(0, 1), shape = exp(d.mul(d).mul(-16)).mul(1.4).add(rim.mul(rim).mul(0.16)).mul(rim.mul(4).clamp(0, 1)).mul(attribute('power', 'float')).mul(ahead.sub(CLOSE[0]).div(CLOSE[1] - CLOSE[0]).clamp(0, 1));
  return { vertex, shape };
}
export function halos(copies) {
  const n = copies.length, position = new Float32Array(12 * n), corner = new Float32Array(8 * n), power = new Float32Array(4 * n), index = new Uint32Array(6 * n);
  copies.forEach((c, i) => { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((q, k) => { position.set([c.x, c.y, c.z], 12 * i + 3 * k); corner.set(q, 8 * i + 2 * k); power[4 * i + k] = c.power; }); index.set([0, 1, 2, 0, 2, 3].map((k) => 4 * i + k), 6 * i); });
  return { position, corner, power, index };
}

export const headsOf = (lamps) => lamps.map((l) => ({ shape: 'halo', x: l.head[0], y: l.head[1], z: l.head[2], power: l.power }));
