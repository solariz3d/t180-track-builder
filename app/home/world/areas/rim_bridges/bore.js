// app/home/world/areas/rim_bridges/bore.js: WHERE THE ROAD OVER THE NOTCH GOES INTO THE ROCK, at both ends of the bridge. Pure; the land's rock goes by it (tools/land/bridges.cjs) and so do the mouths
// (outside/ground.js mouthsHere).
//
//   TUNNEL   true: a bore at each end; false: an open cut. The one switch for both: after a change run tools/hub-land.cjs
//   BED      m from the tar down to the ground under it
//   ENDS     [{ of, s, out, deep }]   s: metres along the bridge (way.js) to the upright face; out: 1 where the way out of the rock on to the bridge runs with the line, -1 against it; deep: m of rock the
//            bore goes through. Behind it the road lies open again, and turns (outside/rimsouth_line.js)
//   RUNS     [{ from, face, end, to }]   where the bridge's tar goes on past the deck: from its end, by the bore's face and its far end, to where the road's own tar begins
//   GAP_RUNS the same for the bridge over the gap, which has no bore: over its two end walls
//   BORES    the mouths as outside/landdraw.js mouthsOf() takes them, two to a bore, each with half of it (through: no back wall). None with an open cut
import { NOTCH, GAP, straight } from './way.js';

export const TUNNEL = true, BED = 0.7, ENDS = [{ of: 'south', s: -8, out: 1, deep: 20 }, { of: 'north', s: 392, out: -1, deep: 16 }];
const way = straight(NOTCH.A, NOTCH.B, NOTCH.y, NOTCH.w), HIGH = 31, CLEAR = 2.5;   // m the rock stands over the bed at the face; m past a bore's far end that the bridge's tar still runs, so that no edge of the rock leans over the road's own
export const RUNS = ENDS.map(({ s, out, deep }) => ({ from: out > 0 ? NOTCH.from : NOTCH.to, face: s, end: s - out * deep, to: s - out * (deep + CLEAR) }));
export const GAP_RUNS = [{ from: GAP.from, to: GAP.from - 4 }, { from: GAP.to, to: GAP.to + 4 }];
export const BORES = TUNNEL ? ENDS.flatMap(({ of, s, out, deep }) => [[s, out, 'notch bore ' + of], [s - out * deep, -out, 'notch bore ' + of + ', behind']].map(([at, way_, name]) => { const f = way.at(at);
  return { name, x: f.x, z: f.z, y: NOTCH.y - BED, heading: Math.atan2(way_ * f.t[1], way_ * f.t[0]) * 180 / Math.PI, opening: { w: 11.4, h: 7.8, depth: deep / 2, arch: 0.62, bored: true, through: true }, shelf: { w: 32, d: 25, top: NOTCH.y - BED + HIGH } }; })) : [];
