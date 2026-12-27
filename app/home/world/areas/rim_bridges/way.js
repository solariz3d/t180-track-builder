// app/home/world/areas/rim_bridges/way.js: THE LINE OF A CROSSING. The crossing is chosen first, straight from rock to rock, and the road is laid to its two ends. A place on a bridge is told in
// metres along it, `s`, from its first end. Pure: numbers in, numbers out.
//
//   straight(A, B, y, w, y1) -> { at(s) -> { s, x, y, z, t: [x, z], n: [x, z] }, frames(s0, s1, step), w }     from A to B [x, z]; y the tar's height at A and y1 at B (left out: level), t the way it runs, n to its left. World metres; w the tar's width
//   on(frame, side, up)     a place beside and over the line
//   NOTCH                   the bridge over the notch: its line, where its deck begins and ends, and `mid`, the s where its model has its middle (tools/blender/rim_bridges/notch.py builds from the same numbers)
//   SEATS                   the level places the rock has to give it, none of them cut yet: { s: [from, to], v: [from, to], y }, metres along it, to its left, and up
//   GAP, GAP_SEATS          the same for the bridge over the gap (tools/blender/rim_bridges/gap.py, which prints its seats). Its model has the slope in it: it is stood at `mid` and not tilted
//   STAND                   are both of them in the world? Not before the rock has their seats: until then the plan does not know them (areas/plan.js), nor does the order the places come in
//   PLACES                  their rows for the plan
import { roadWide } from '../../outside/widths.js';
export const STAND = true;
export const NOTCH = { A: [-1760, -7218], B: [-2155, -7255], y: 283, w: roadWide(8.6), from: 12, to: 352, mid: 182 };
export const SEATS = [{ of: 'south end', s: [9, 14.6], v: [-7.4, 7.4], y: 270.2 }, { of: 'south columns', s: [30.4, 35.6], v: [-5.6, 5.6], y: 206.8 }, { of: 'south foot', s: [47, 72.5], v: [-12.5, 12.5], y: 200.2 }, { of: 'north foot', s: [324.5, 350], v: [-12.5, 12.5], y: 201.2 }, { of: 'north end', s: [349.4, 355], v: [-7.4, 7.4], y: 270.2 }];

export const GAP = { A: [-5904, -5346], B: [-6115, -5270], y: 321, y1: 316, w: roadWide(8.6), from: -9, to: 226, mid: 110 };
export const GAP_SEATS = [{ of: 'south end', s: [-12, -5.4], v: [-7.4, 7.4], y: 315.9 }, { of: 'south foot', s: [-1.4, 5], v: [-11.8, 11.8], y: 272.8 }, { of: 'north foot', s: [215, 221.4], v: [-11.8, 11.8], y: 268 }, { of: 'north end', s: [222.4, 229], v: [-7.4, 7.4], y: 310.8 }];

export function straight(A, B, y, w, y1 = y) { const D = Math.hypot(B[0] - A[0], B[1] - A[1]), t = [(B[0] - A[0]) / D, (B[1] - A[1]) / D], n = [t[1], -t[0]], at = (s) => ({ s, x: A[0] + t[0] * s, y: y + (y1 - y) * s / D, z: A[1] + t[1] * s, t, n });
  return { at, w, frames: (s0, s1, step) => { const k = Math.max(1, Math.round((s1 - s0) / step)); return Array.from({ length: k + 1 }, (_, i) => at(s0 + (s1 - s0) * i / k)); } }; }
const row = (name, B, swap, r, why) => { const m = straight(B.A, B.B, B.y, B.w, B.y1).at(B.mid); return { name, x: m.x, y: m.y, z: m.z, heading: 90, footprint: { r }, swap, why }; };
export const PLACES = { rim_notch: row('rim_notch', NOTCH, 900, 178, 'Where the rim road crosses the notch in the south rim: a level steel box on slanting legs.'),
  rim_gap: row('rim_gap', GAP, 900, 124, 'Where the rim road crosses the gap: a steel arch from wall to wall, a little under the edge.') };
export const on = (f, side, up) => [f.x + f.n[0] * side, f.y + up, f.z + f.n[1] * side];
