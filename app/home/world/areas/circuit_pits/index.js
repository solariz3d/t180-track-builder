// app/home/world/areas/circuit_pits/index.js: THE RACE CIRCUIT'S PITS, MAIN STAND AND PADDOCK: everything that stands along its start straight. What one sees on rolling
// onto the grid: the roofed stand on the left, the pit wall, the lane and thirty-six garages on the right, the start lights ahead, the timing tower over it all.
// Where each thing stands is layout.js; the shapes are made in code by hands.js in three files: pits.js (the pit building, lane, wall, grid and tower), stand.js (the main
// stand, the footbridge, the start gantry) and paddock.js (the ground of the whole place and the paddock). This file sets them down. What build() is given and returns:
// ../index.js. Where it stands: ../plan.js (BESIDE: the land is not cut for it there; layout.js PAD is the level ground it asks for).
//
// A PART is a file with   near(rest, t) -> { w, copies }   what stands once (a Works) and what stands many times ([{ name, w, places, lists }]); built when someone comes near;
//                                                       t: what is made in Blender is stood there, in the place's own frame (made.js)
//                         far() -> a Works             the same masses in a few hundred triangles, for a kilometre and more away: the hub pays for no more than these
//                         live(kit, S) -> { group, tick(dt), own }   optional: what moves, there only near by
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { toWorld } from '../plan.js';
import { Works, dress } from './hands.js';
import * as L from './layout.js';
import { laid, tarOf, meshOf } from '../circuit/laid.js';
import { openStood, layStood } from './made.js';

const PARTS = [() => import('./paddock.js'), () => import('./pits.js'), () => import('./stand.js')];
// THE LIGHT AFTER DUSK that the masts and the stand's roof throw is laid by twelve lamps, the most a place holds: seven in a row over the grid and the pit lane, three over
// the paddock, two, warmer, over the walk and the plaza. They hang high and reach far, so the floor is lit evenly from end to end and not in pools; the masts only glow
const LAMPS = [-255, -190, -125, -60, 5, 70, 135].map((x) => ({ at: [x, 38, 8], power: 52, reach: 170, colour: [1, 0.93, 0.82] })).concat([-150, -20, 110].map((x) => ({ at: [x, 36, 88], power: 40, reach: 150, colour: [1, 0.9, 0.76] })),
  [-70, 50].map((x) => ({ at: [x, 30, -90], power: 30, reach: 130, colour: [1, 0.8, 0.55] })));
// wires, rails and thin posts throw no shadow: theirs is finer than the grain of the place's shadow picture (a quarter of a metre), and comes out as stripes across the track
const THIN = /fence|rail|wall|gate|aerial|bulbs|flag/;
const join = (into, from) => { for (const [s, list] of from.of) { if (!into.of.has(s)) into.of.set(s, []); into.of.get(s).push(...list); } return into; };

export async function build(ctx, place, kit) {
  const group = new THREE.Group(), own = [], moves = [], stats = { tris: 0, near: 0 }; if (!kit) return { group, footprints: [], tick: null, dispose() {}, stats };
  const parts = []; for (const load of PARTS) { parts.push(await load()); await ctx.breathe(); }
  // from afar: every part's few big shapes in one paint, with no shadow of its own
  const wf = new Works(); for (const p of parts) { join(wf, p.far()); await ctx.breathe(); }
  const away = dress(wf, kit, null, { far: true, name: 'circuit' }); own.push(...away.own); stats.tris = wf.tris;
  const world = (x, y, z) => { const q = toWorld(place, x, z); return [q[0], place.y + y, q[1]]; };

  const near = async () => {
    const g = new THREE.Group(), S = kit.shadow({ center: world(L.SHADE.x, L.SHADE.y, L.SHADE.z), radius: L.SHADE.radius, size: 2048, lamps: LAMPS.map(({ at, ...l }) => ({ at: world(...at), ...l })) });
    const w = new Works(), copies = [], lives = [], t = openStood(); S.hold = true;   // till it stands (kit/index.js ready)
    for (const p of parts) { const made = await p.near(ctx.breathe, t); join(w, made.w); copies.push(...(made.copies || [])); if (p.live) lives.push(p.live); await ctx.breathe(); }
    const once = dress(w, kit, S, { name: 'circuit' }); own.push(...once.own); g.add(once.group); stats.near = w.tris; await ctx.breathe();
    for (const c of copies) { if (!c.places.length) continue; const d = dress(c.w, kit, S, { name: `circuit-${c.name}`, places: c.places, lists: c.lists || 1, cast: c.cast ?? !THIN.test(c.name) }); own.push(...d.own); g.add(d.group); stats.near += c.w.tris * c.places.length; await ctx.breathe(); }
    const stood = await layStood(t, kit, S, g, ctx.breathe, 'circuit'); own.push(...stood.own); stats.near += stood.tris;
    for (const live of lives) { const l = await live(kit, S); g.add(l.group); own.push(...(l.own || [])); if (l.tick) moves.push(l.tick); await ctx.breathe(); }
    // the track itself, the same tar as everywhere on the lap, but in this place's shadow and under its lamps. It is made in the world's metres
    const { pieces } = await laid(), tar = tarOf(kit, S), lap = new THREE.Group(); lap.name = 'world-metres'; lap.matrixAutoUpdate = false; lap.matrix.copy(group.matrixWorld).invert(); own.push(tar); for (const p of pieces) if (p.pits) { const m = meshOf(p, tar); own.push(m.geometry); lap.add(m); } g.add(lap);
    g.visible = false; group.add(g); S.hold = false; await kit.ready(); return g; };

  const A = L.PAD;   // the pad and the bank round it: the desert keeps its bushes and stones off them
  return { group, far: away.group, near, swap: L.SWAP, footprints: [{ x: (A.x0 + A.x1) / 2, z: (A.z0 + A.z1) / 2, w: A.x1 - A.x0 + 110, d: A.z1 - A.z0 + 110 }],
    tick: (dt) => { for (const m of moves) m(dt); }, dispose() { own.forEach((o) => o.dispose()); }, stats };
}
