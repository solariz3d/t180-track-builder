// app/home/world/areas/hidden_canyon/index.js: THE HIDDEN CANYON. What stands along its roads: the lots staked out beside the four loops (lots.js), and the one thing at the end of
// each arm (ends.js). Its roads and all its places are outside/hidden_line.js's. No ground is cut for it but the road in, so it is a place beside the nine areas (../plan.js BESIDE).
//
//   build(ctx, place, kit)    what the areas' loader calls (../index.js)
//
// The hub cannot see into it, so nothing of it is made until someone comes within reach, and it is put away again behind him: its far version is empty.
import { buildEnds } from './ends.js';
import { buildLots } from './lots.js';
import { pace } from '../aqueduct/mesh.js';
import { ENDS, LOTS } from '../../outside/hidden_line.js';

export async function build(ctx, place, kit) {
  const { THREE } = ctx, group = new THREE.Group(), stats = { tris: 0, draws: 0 }, parts = []; group.name = 'area-hidden'; group.position.set(place.x, place.y, place.z); group.updateMatrixWorld(true); if (!kit) return { group, footprints: [], dispose() {}, stats };
  const origin = [place.x, place.z], far = new THREE.Group(); far.name = 'hidden-far';
  const near = async () => { const all = new THREE.Group(), rest = pace(ctx.breathe); all.name = 'hidden-near'; all.visible = false; group.add(all);   // standing where it belongs before the kit draws its shadows, and not seen yet
    const held = [], own = { ...kit, shadow: (o) => { const s = kit.shadow(o); s.hold = true; held.push(s); return s; } };   // on hold till all of it stands: another place's kit.ready() may come before (kit/index.js)
    for (const [name, make] of [['lots', buildLots], ['ends', buildEnds]]) { if (!ctx.alive()) return null;
      try { const r = await make({ ctx, kit: own, origin, rest }); parts.push(r); all.add(r.group); stats.tris += r.stats.tris; stats.draws += r.stats.draws; } catch (e) { console.error(`the hidden canyon's ${name} are left out: ${e && e.stack || e}`); } }
    all.updateWorldMatrix(true, true); for (const s of held) s.hold = false; await kit.ready(); return ctx.alive() ? all : null; };
  // known before anything is built, so that the wild plants are off the ground when he gets there
  const footprints = [...LOTS.map((q) => ({ x: q.x - origin[0], z: q.z - origin[1], r: Math.hypot(q.w, q.d) / 2 })), ...Object.entries(ENDS).map(([n, q]) => ({ x: q.x - origin[0], z: q.z - origin[1], r: { pool: 13, shed: 30, dish: 24 }[n] }))];
  return { group, near, far, swap: place.swap, footprints, stats, tick: (dt, s) => { for (const p of parts) if (p.tick) p.tick(dt, s); }, setSun: (sun) => { for (const p of parts) if (p.setSun) p.setSun(sun); }, dispose() { for (const p of parts) p.dispose(); } };
}
