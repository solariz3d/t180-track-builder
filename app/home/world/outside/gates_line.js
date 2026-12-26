// app/home/world/outside/gates_line.js: THE THREE WAYS INTO THE RACE CIRCUIT, off the south loop. The main gate's runs straight at the gatehouse behind the main stand; the lorries' turns in further up and
// goes down into the tunnel under the track; the back one comes over the open ground to a gate in the guardrail at the far bend. Pure; network.js asks for the roads.
//
//   gateRoads()     the three, for network.js ROADS. Level roads with heights of their own: they begin on the loop's middle at the loop's height
//   GATE            the gate in the guardrail: at [x, z] on the lap's middle, side -1 its left, out: m from the tar's edge to where the road ends and the circuit's own paving begins (areas/circuit/edge.js); half: half the road
//   GATE_MOUTHS     their rows for hub/roads_joins.js MOUTHS       GATE_RANKS   for roadside/ring/ranks.js
// The first two end square on the edge of the pits' level place (areas/circuit_pits/layout.js PAD z0), at its height; its own floors go on from there (paddock.js FLOORS).
import { layRoad } from './roadline.js';
import { LOOP, fast } from './loop_line.js';
import { START } from './circuit_line.js';

const l = Math.hypot(START.toward[0] - START.x, START.toward[1] - START.z), T = [(START.toward[0] - START.x) / l, (START.toward[1] - START.z) / l];
const pits = (x, z, ...more) => [START.x + x * T[0] - z * T[1], START.z + x * T[1] + z * T[0], ...more];   // a place in the pits' own frame, in the world
export const GATE = { at: [-3999.3, -5096.9], side: -1, out: 21, half: 3.5 };
const EDGE = -160, OFF = [0.14, 0.99];   // the pits' level place begins there; and the way straight off the loop beside it, in that frame

const WAYS = {
  'race circuit, main gate': { w: 8, corners: [pits(-52, -400), pits(-52 + 80 * OFF[0], -400 + 80 * OFF[1], 80), pits(0, -238, 80), pits(0, EDGE)], heights: [], end: START.y },
  'race circuit, lorry gate': { w: 8, corners: [pits(-408, -346), pits(-408 + 74 * OFF[0], -346 + 74 * OFF[1], 45), pits(-290, -214, 45), pits(-290, EDGE)], heights: [], end: START.y },
  'race circuit, back gate': { w: 7, corners: [[-3750, -4790], [-3766, -4862, 60], [-3985.6, -5000, 60], [GATE.at[0] + 0.14 * (6 + GATE.out), GATE.at[1] + 0.99 * (6 + GATE.out)]], heights: [], end: 15.2 },
};
export function gateRoads() {
  const loop = fast(layRoad(LOOP));
  return Object.entries(WAYS).map(([name, { w, corners, heights, end }]) => {
    const [x, z] = corners[0], i = loop.p.reduce((b, q, k) => (Math.hypot(q[0] - x, q[1] - z) < Math.hypot(loop.p[b][0] - x, loop.p[b][1] - z) ? k : b), 0);
    const { p, y } = layRoad({ corners: [loop.p[i], ...corners.slice(1)], heights: [[0, loop.y[i]], [20, loop.y[i], 20], ...heights, ['end', end]], step: 6 }); return { name, kind: 'paved', w, dark: true, runsOn: true, bar: true, p, y }; });
}
export const GATE_MOUTHS = Object.keys(WAYS).map((road) => ({ road, r: 12 }));
export const GATE_RANKS = { 'race circuit, main gate': 1.2, 'race circuit, lorry gate': 1.5, 'race circuit, back gate': [[0, 1.4], [330, 2]] };
