// app/home/world/areas/rim_bridges/bore.js: WHERE THE ROAD OVER THE NOTCH GOES INTO THE ROCK, at both ends of the bridge. Pure; the land's rock goes by it (tools/land/bridges.cjs) and so do the mouths
// (outside/ground.js mouthsHere).
//
//   TUNNEL   true: a bore at each end; false: an open cut. The one switch for both: after a change run tools/hub-land.cjs
//   BED      m from the tar down to the ground under it
//   ENDS     [{ of, s, out }]   s: metres along the bridge (way.js) to the upright face; out: 1 where the way out of the rock runs with the line, -1 against it
//   BORES    the mouths as outside/landdraw.js mouthsOf() takes them; none with an open cut. No road goes on behind them yet, so each runs some way in and ends in the dark
import { NOTCH, straight } from './way.js';

export const TUNNEL = true, BED = 0.7, ENDS = [{ of: 'south', s: -8, out: 1 }, { of: 'north', s: 392, out: -1 }];
const way = straight(NOTCH.A, NOTCH.B, NOTCH.y, NOTCH.w), HIGH = 31;   // HIGH: m the rock stands over the bed at the face
export const BORES = TUNNEL ? ENDS.map(({ of, s, out }) => { const f = way.at(s); return { name: `notch bore ${of}`, x: f.x, z: f.z, y: NOTCH.y - BED, heading: Math.atan2(out * f.t[1], out * f.t[0]) * 180 / Math.PI, opening: { w: 11.4, h: 7.8, depth: 46, arch: 0.62 }, shelf: { w: 32, d: 25, top: NOTCH.y - BED + HIGH } }; }) : [];
