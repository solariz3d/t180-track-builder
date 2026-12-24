// app/home/world/areas/drift/index.js: THE DRIFT TRACK'S TAR, in the bowl of cliffs north of the solar farm: the lap, the ways off it and the service lanes, one surface. Its lines: ../../outside/drift_line.js; its shape:
// ribbon.js; what it looks like is the race circuit's tar (../circuit/laid.js). What build() is given and returns: ../index.js. Each piece is drawn while it is within SEEN of the eye.
import { WAYS } from '../../outside/drift_line.js';
import { tarOf } from '../circuit/laid.js';

const SEEN = 3200;   // m
const pieces = (from) => new Promise((done, fail) => { const w = new Worker(new URL('./lay_worker.js', import.meta.url), { type: 'module' }); w.onmessage = (e) => { w.terminate(); done(e.data); }; w.onerror = (e) => { w.terminate(); fail(new Error(`the drift track's tar was not worked out: ${e.message || 'its worker did not start'}`)); }; w.postMessage(from); });

export async function build(ctx, place, kit) {
  const { THREE } = ctx, group = new THREE.Group(), stats = { tris: 0, draws: 0, shown: 0 }; if (!kit) return { group, footprints: [], tick: null, dispose() {}, stats };
  const from = [place.x, place.y, place.z], laid = await pieces(from); if (!ctx.alive()) return { group, footprints: [], tick: null, dispose() {}, stats };
  const tar = tarOf(kit), parts = [];
  for (const q of laid) { const g = new THREE.BufferGeometry(); for (const [name, a, n] of [['position', q.pos, 3], ['normal', q.nor, 3], ['aLap', q.lap, 4], ['aWear', q.wear, 4], ['aSide', q.side, 2]]) g.setAttribute(name, new THREE.BufferAttribute(a, n));
    g.setIndex(new THREE.BufferAttribute(q.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...q.middle), q.radius); const mesh = new THREE.Mesh(g, tar); mesh.name = `drift-tar-${q.way}`; mesh.userData.noShadow = true; group.add(mesh); parts.push({ mesh, middle: new THREE.Vector3(q.middle[0] + from[0], q.middle[1] + from[1], q.middle[2] + from[2]), radius: q.radius }); stats.tris += q.index.length / 3; stats.draws++; await ctx.breathe(); }
  const footprints = WAYS.flatMap((W) => { const out = []; let last = -1e9; W.p.forEach(([x, z], i) => { const r = W.half[i] + 3; if (W.s[i] - last < r) return; last = W.s[i]; out.push({ x: x - from[0], z: z - from[2], r }); }); return out; }), eye = new THREE.Vector3();
  return { group, footprints, stats, tick(dt, { camera }) { eye.setFromMatrixPosition(camera.matrixWorld); stats.shown = 0; for (const { mesh, middle, radius } of parts) { mesh.visible = eye.distanceTo(middle) - radius < SEEN; if (mesh.visible) stats.shown++; } }, dispose() { for (const { mesh } of parts) mesh.geometry.dispose(); tar.dispose(); } };
}
