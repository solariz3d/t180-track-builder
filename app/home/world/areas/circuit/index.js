// app/home/world/areas/circuit/index.js: THE RACE CIRCUIT'S TRACK, 13.5 km of it, a race track and no road: it is no row of the road network, so nothing of the roadside comes near it. What it looks like: laid.js; its
// shape: ribbon.js; its line: ../../outside/circuit_line.js. What stands beside the tar has files of its own here. What build() is given and returns: ../index.js.
//
// The tar is made in the world's metres (the plan's row stands at 0), in pieces; each is drawn while it is within SEEN of the eye, so from the hub, 5 km off, nothing is. The piece along the pits is given up to the
// pits' own place while that shows its near version: there it lies in the stand's shadow and under the lamps.
import { laid, tarOf, meshOf } from './laid.js';
import { besideOf } from './beside.js';

const SEEN = 4200;   // m

export async function build(ctx, place, kit) {
  const { THREE } = ctx, group = new THREE.Group(), stats = { tris: 0, draws: 0, shown: 0 }; if (!kit) return { group, footprints: [], tick: null, dispose() {}, stats };
  // what stands beside the tar (beside.js), and the lamps' light with it. If it cannot be made the tar is laid all the same, and one error names it
  const { pieces, lap } = await laid(), beside = await besideOf(ctx, kit, lap).catch((e) => { console.error(`what stands beside the race circuit's tar is left out: ${e && e.stack || e}`); return null; }), tar = tarOf(kit, beside && beside.tar), parts = []; for (const piece of pieces) { const mesh = meshOf(piece, tar); group.add(mesh); parts.push({ piece, mesh, middle: new THREE.Vector3(...piece.middle) }); stats.tris += piece.index.length / 3; stats.draws++; await ctx.breathe(); }
  if (beside) { group.add(beside.group); stats.beside = beside.stats; }
  const eye = new THREE.Vector3(), pitsLayIt = () => { const pits = ctx.others && ctx.others.circuit_pits; return !!(pits && pits.far && !pits.far.visible); };
  return { group, footprints: beside ? beside.footprints : [], lap, stats,
    tick(dt, { camera }) { eye.setFromMatrixPosition(camera.matrixWorld); const theirs = pitsLayIt(); stats.shown = 0; for (const { piece, mesh, middle } of parts) { mesh.visible = eye.distanceTo(middle) - piece.radius < SEEN && !(piece.pits && theirs); if (mesh.visible) stats.shown++; } if (beside) beside.tick(eye); },
    dispose() { for (const { mesh } of parts) mesh.geometry.dispose(); tar.dispose(); if (beside) beside.dispose(); } };
}
