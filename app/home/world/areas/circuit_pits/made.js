// app/home/world/areas/circuit_pits/made.js: WHAT IS MADE IN BLENDER at the race circuit (tools/blender/props_pits/): the pit building in bays, the pit wall in lengths, race control, the podium, the
// timing tower, and what a team brings. The place makes itself (index.js) with hands of its own, so all of this is stood in a second set of hands, the props' (props/index.js), one for the whole place:
//
//   const t = openStood()                 its frame is the place's own
//   await layStood(t, kit, S, g, breathe) what was stood and put down in t, into the near version g, and what lies on the floor under it. Returns what is to be freed and how many triangles
//
// The far version is the place's own few shapes (each part's far()): nothing stood here is in it.
import { Works, stand, standing } from '../../props/index.js';
import { marksOf } from '../../props/marks.js';
import { dressSoon } from '../stops/parts.js';

const PITS = { file: 'props_pits/pits.glb', sheet: 'props_pits/pits', at: 75, tile: 48 }, WIRES = { ...PITS, cast: false }, GEAR = { file: 'props_pits/gear.glb', sheet: 'props_pits/gear', at: 34, tile: 36 };
export const bays = (t, node, o) => stand(t, PITS, node, o);          // front, inside, back, roof, shutter, endwall, pitwall
export const wires = (t, node, o) => stand(t, WIRES, node, o);        // pitfence, pitgate
export const SPANS = { file: 'props_spans/spans.glb', sheet: 'props_spans/spans', at: 60, tile: 48 };
export const spans = (t, node, o) => stand(t, SPANS, node, o);        // the drift paddock's: dbay, dclub, dtower, tyreshop, dgate, dshade (tools/blender/props_spans/)
export const gear = (t, node, o) => stand(t, GEAR, node, o);          // control, podium, towertop, towerleg, board, teamstand, chest, workbench, wheel, jack, arm, sheeted, awning, container

// wheels off, n of them on each other
export function pile(t, x, z, n, r) { for (let i = 0; i < n; i++) gear(t, 'wheel', { x: x + (r() - 0.5) * 0.05, y: i * 0.268, z: z + (r() - 0.5) * 0.05, turn: r() * 6.28 }); }

export function openStood() { const t = new Works({ plain: true, later: true }); t.stands = []; t.ground = () => 0; t.foot = 0; t.only = 'near'; return t; }   // foot: every floor here is at 0, so sand lies on what stands there and not on each wheel of a pile
export async function layStood(t, kit, S, g, breathe, name) { await t.settle(breathe); const own = [], stood = await standing(t, kit, breathe); for (const q of stood.near(S, name)) { g.add(q); await breathe(); }
  let tris = stood.tris; for (const l of t.of.values()) for (const q of l) tris += q.attributes.position.count / 3;
  if (t.of.size) { const d = await dressSoon(breathe, t, kit, S, { name: `${name}-things` }); own.push(...d.own); g.add(d.group); await breathe(); }
  const marks = await marksOf(t, kit); if (marks) { own.push(...marks.own); g.add(marks.mesh); await breathe(); } return { own, tris: Math.round(tris) }; }
